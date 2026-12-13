'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { SECURITY_GROUPS, buildActorFromUser, deny } = require('./rbac');
const { COOKIE_NAME, hashPassword, verifyPassword, signSessionToken, verifySessionToken, parseCookies } = require('./auth');
const { putObject, getObject, getStorageStatus } = require('./storage');
const { runScheduledCycle, dispatchNotification, getChannelConfigStatus } = require('./scheduler');
const { SSO_TX_COOKIE, resolveEffectiveIssuer, fetchOidcDiscovery, startOidcLogin, completeOidcCallback } = require('./sso');

const PUBLIC_DIR = fs.existsSync(path.join(__dirname, '..', 'public'))
  ? path.join(__dirname, '..', 'public')
  : path.join(process.cwd(), 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

const VALID_WO_STATUSES = ['WAPPR', 'APPR', 'INPRG', 'WMATL', 'COMP', 'CLOSE'];
const ALLOWED_UPLOAD_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf']);

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function sendCsv(res, filename, headers, rows) {
  const escCsv = (val) => {
    const str = val == null ? '' : String(val);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escCsv).join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\r\n');
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': Buffer.byteLength(csv)
  });
  res.end(csv);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 8 * 1024 * 1024) {
        reject(Object.assign(new Error('Body too large (max 8 MB)'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

async function nextCode(db, table, col, prefix, start = 1000) {
  const rows = await db.all(`SELECT ${col} AS code FROM ${table} ORDER BY id DESC LIMIT 30`);
  let maxNum = start;
  for (const r of rows) {
    const m = String(r.code || '').match(/(\d+)$/);
    if (m && Number(m[1]) > maxNum) maxNum = Number(m[1]);
  }
  return `${prefix}-${maxNum + 1}`;
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath);
  const extra = safePath === '/sw.js' ? { 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' } : {};
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': content.length,
    ...extra
  });
  res.end(content);
}

function advancePmDate(dateStr, freq, unit) {
  const d = new Date(dateStr || Date.now());
  if (unit === 'MONTHS') d.setUTCMonth(d.getUTCMonth() + Number(freq || 1));
  else d.setUTCDate(d.getUTCDate() + Number(freq || 30));
  return d.toISOString().slice(0, 10);
}

async function applyJobPlanToWorkOrder(db, woId, jpId) {
  const jp = await db.get('SELECT * FROM job_plans WHERE id = ?', [jpId]);
  if (!jp) return;
  const tasks = JSON.parse(jp.tasks_json || '[]');
  const labor = JSON.parse(jp.planned_labor_json || '[]');
  const mats = JSON.parse(jp.planned_materials_json || '[]');

  for (const t of tasks) {
    await db.run('INSERT INTO wo_tasks (wo_id, task_seq, description, craft, est_hrs, status) VALUES (?, ?, ?, ?, ?, ?)',
      [woId, t.seq, t.description, t.craft || 'MECH', Number(t.est_hrs) || 1, 'WAPPR']);
  }

  let estLabHrs = 0;
  let estLabCost = 0;
  for (const l of labor) {
    estLabHrs += Number(l.hrs || 0);
    estLabCost += Number(l.hrs || 0) * Number(l.rate || 85);
  }
  let estMatCost = 0;
  for (const m of mats) {
    const item = await db.get('SELECT unit_cost FROM item_master WHERE id = ?', [m.item_id]);
    if (item) estMatCost += Number(m.qty || 1) * item.unit_cost;
  }
  await db.run('UPDATE work_orders SET est_labor_hrs = ?, est_labor_cost = ?, est_mat_cost = ? WHERE id = ?', [estLabHrs, estLabCost, estMatCost, woId]);
}

async function resolveAuthenticatedActor(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload || !payload.uid) return null;
  const userRow = await db.get('SELECT * FROM users WHERE id = ? AND active = 1', [payload.uid]);
  if (!userRow) return null;
  return buildActorFromUser(userRow);
}

function effectiveSite(actor, querySiteId) {
  if (actor.siteScope) return actor.siteScope;
  return querySiteId || '';
}

async function getStartCenterData(db, siteId) {
  const whereSite = siteId ? 'WHERE site_id = ?' : '';
  const whereW = siteId ? 'WHERE w.site_id = ?' : '';
  const whereA = siteId ? 'WHERE a.site_id = ?' : '';
  const p = siteId ? [siteId] : [];

  const wos = await db.all(`
    SELECT w.*, a.asset_num, a.description AS asset_desc, l.location_code
    FROM work_orders w
    LEFT JOIN assets a ON a.id = w.asset_id
    JOIN locations l ON l.id = w.location_id
    ${whereW}
    ORDER BY w.priority ASC, w.id DESC
  `, p);
  const assets = await db.all(`
    SELECT a.*, l.location_code
    FROM assets a
    JOIN locations l ON l.id = a.location_id
    ${whereA}
    ORDER BY a.health_score ASC
  `, p);
  const srs = await db.all(`SELECT * FROM service_requests ${whereSite}`, p);
  const pms = await db.all(`SELECT * FROM pm_schedules ${siteId ? 'WHERE site_id = ? AND status = ?' : 'WHERE status = ?'}`, siteId ? [siteId, 'ACTIVE'] : ['ACTIVE']);
  const items = await db.all('SELECT * FROM item_master');
  const pos = await db.all(`SELECT * FROM purchase_orders ${whereSite}`, p);
  const leases = await db.all(`SELECT * FROM leases ${whereSite}`, p);
  const reservations = await db.all(`SELECT * FROM reservations ${siteId ? 'WHERE site_id = ? AND status != ?' : 'WHERE status != ?'}`, siteId ? [siteId, 'CANCELLED'] : ['CANCELLED']);
  const meters = await db.all(`
    SELECT m.*, a.asset_num, a.description AS asset_desc
    FROM asset_meters m
    JOIN assets a ON a.id = m.asset_id
    ${whereA}
  `, p);
  const recentAudit = await db.all(`SELECT al.*, w.wo_num FROM wo_audit_logs al JOIN work_orders w ON w.id = al.wo_id ${whereW} ORDER BY al.id DESC LIMIT 10`, p);

  const today = new Date().toISOString().slice(0, 10);
  const openStatuses = new Set(['WAPPR', 'APPR', 'INPRG', 'WMATL']);
  const openWos = wos.filter((w) => openStatuses.has(w.status));
  const openSrs = srs.filter((s) => !['RESOLVED', 'CLOSED'].includes(s.status));
  const avgHealth = assets.length ? Math.round(assets.reduce((a, x) => a + x.health_score, 0) / assets.length) : 100;
  const totalYtdCost = assets.reduce((a, x) => a + (x.ytd_cost || 0), 0);
  const lowStockItems = items.filter((i) => i.cur_bal <= i.min_level);
  const overduePms = pms.filter((pm) => pm.next_due_date < today);
  const openPos = pos.filter((po) => !['CLOSE', 'CANCEL'].includes(po.status));
  const monthlyLeaseSpend = leases.reduce((a, l) => a + (l.monthly_rent || 0), 0);

  const failurePareto = {};
  for (const w of wos) {
    if (w.problem_code) failurePareto[w.problem_code] = (failurePareto[w.problem_code] || 0) + 1;
  }

  return {
    kpis: {
      openWos: openWos.length,
      openSrs: openSrs.length,
      wapprCount: wos.filter((w) => w.status === 'WAPPR').length,
      inprgCount: wos.filter((w) => w.status === 'INPRG').length,
      wmatlCount: wos.filter((w) => w.status === 'WMATL').length,
      overduePmCount: overduePms.length,
      avgAssetHealth: avgHealth,
      notReadyAssets: assets.filter((a) => a.status === 'NOT READY').length,
      lowStockCount: lowStockItems.length,
      openPoCount: openPos.length,
      openPoValue: openPos.reduce((a, po) => a + po.total_cost, 0),
      totalYtdCost,
      monthlyLeaseSpend,
      activeReservations: reservations.length
    },
    workQueue: openWos.slice(0, 8),
    lowestHealthAssets: assets.slice(0, 5),
    meterAlerts: meters.filter((m) => m.warning_threshold != null && m.last_reading >= m.warning_threshold),
    lowStockItems,
    failurePareto,
    recentAudit
  };
}

function createRequestHandler(db) {
  return async (req, res) => {
    try {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const baseOrigin = `${proto}://${req.headers.host || 'localhost'}`;
      const url = new URL(req.url, baseOrigin);
      const pathname = url.pathname;
      const method = req.method.toUpperCase();

      if (!pathname.startsWith('/api/')) {
        serveStatic(req, res, pathname);
        return;
      }

      // Public endpoints (no session required)
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          status: 'ok',
          suite: 'Farhan Main CAFM',
          auth: 'session-cookie+oidc',
          dbDialect: db.dialect,
          storage: getStorageStatus().activeDriver,
          timestamp: new Date().toISOString()
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/auth/session') {
        const actor = await resolveAuthenticatedActor(db, req);
        sendJson(res, 200, { authenticated: Boolean(actor), actor });
        return;
      }

      if (method === 'GET' && pathname === '/api/auth/demo-accounts') {
        if (process.env.ENABLE_DEMO_DIRECTORY === 'false') {
          sendJson(res, 200, { enabled: false, accounts: [] });
          return;
        }
        const accounts = await db.all(
          'SELECT username, email, full_name, job_title, maxgroup, site_scope FROM users WHERE active = 1 ORDER BY maxgroup ASC, id ASC'
        );
        sendJson(res, 200, { enabled: true, accounts });
        return;
      }

      if (method === 'GET' && pathname === '/api/auth/sso/status') {
        const cfg = await db.get("SELECT provider, display_name, enabled, issuer_url, tenant_id, client_id FROM sso_configs WHERE provider = 'entra_id'");
        sendJson(res, 200, {
          enabled: Boolean(cfg && cfg.enabled && cfg.client_id && (cfg.issuer_url || cfg.tenant_id)),
          provider: cfg?.provider || 'entra_id',
          display_name: cfg?.display_name || 'Microsoft Entra ID (OIDC)'
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/auth/sso/login') {
        const cfg = await db.get("SELECT * FROM sso_configs WHERE provider = 'entra_id'");
        try {
          const { authorizationUrl, txCookie } = await startOidcLogin(cfg || {}, baseOrigin);
          res.writeHead(302, { Location: authorizationUrl, 'Set-Cookie': txCookie });
          res.end();
        } catch (err) {
          sendJson(res, 400, { error: err.message });
        }
        return;
      }

      if (method === 'GET' && pathname === '/api/auth/sso/callback') {
        const errParam = url.searchParams.get('error_description') || url.searchParams.get('error');
        if (errParam) { sendJson(res, 400, { error: `SSO Error: ${errParam}` }); return; }
        const code = url.searchParams.get('code') || '';
        const state = url.searchParams.get('state') || '';
        const cookies = parseCookies(req);
        const cfg = await db.get("SELECT * FROM sso_configs WHERE provider = 'entra_id'");
        if (!cfg || !cfg.enabled) { sendJson(res, 400, { error: 'SSO not enabled.' }); return; }
        const actor = await completeOidcCallback(db, cfg, { code, state, txCookieToken: cookies[SSO_TX_COOKIE] });
        const token = signSessionToken({ uid: actor.id, group: actor.group });
        const sessCookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`;
        const clearTx = `${SSO_TX_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
        res.writeHead(302, { Location: '/', 'Set-Cookie': [sessCookie, clearTx] });
        res.end();
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        const ident = String(body.username || '').trim().toLowerCase();
        const pass = String(body.password || '');
        const userRow = await db.get('SELECT * FROM users WHERE (LOWER(username) = ? OR LOWER(email) = ?) AND active = 1', [ident, ident]);
        if (!userRow || !verifyPassword(pass, userRow.password_hash)) {
          sendJson(res, 401, { error: 'Invalid username or password.' });
          return;
        }
        const token = signSessionToken({ uid: userRow.id, group: userRow.maxgroup });
        const actor = buildActorFromUser(userRow);
        const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`;
        sendJson(res, 200, { actor }, { 'Set-Cookie': cookie });
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
        return;
      }

      // No-login QR public service request intake
      if (method === 'POST' && pathname === '/api/public/qr-sr') {
        const body = await readJsonBody(req);
        if (!body.description || !body.location_id) {
          sendJson(res, 400, { error: 'description and location_id are required.' });
          return;
        }
        const loc = await db.get('SELECT site_id FROM locations WHERE id = ?', [Number(body.location_id)]);
        if (!loc) { sendJson(res, 404, { error: 'Location not found.' }); return; }
        const pri = Number(body.priority) || 2;
        const sla = (await db.get('SELECT * FROM sla_rules WHERE priority = ?', [pri])) || { sla_num: 'SLA-HIGH-8H', response_hrs: 1, resolve_hrs: 8 };
        const now = Date.now();
        const srNum = await nextCode(db, 'service_requests', 'sr_num', 'SR', 7003);
        const r = await db.run(`
          INSERT INTO service_requests (sr_num, description, long_description, status, priority, site_id, location_id, reported_by, affected_person, sla_num, target_response, target_resolve, created_at)
          VALUES (?, ?, ?, 'NEW', ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          srNum, String(body.description).trim(), String(body.long_description || '').trim(), pri,
          loc.site_id, Number(body.location_id), String(body.reported_by || 'QR Guest'), String(body.reported_by || 'QR Guest'),
          sla.sla_num, new Date(now + sla.response_hrs * 3600000).toISOString(), new Date(now + sla.resolve_hrs * 3600000).toISOString(), new Date(now).toISOString()
        ]);
        sendJson(res, 201, { serviceRequest: await db.get('SELECT * FROM service_requests WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      // Authenticated Session Gate
      const actor = await resolveAuthenticatedActor(db, req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
        return;
      }
      const siteId = effectiveSite(actor, url.searchParams.get('siteId'));

      if (method === 'GET' && pathname === '/api/me') {
        const sites = actor.siteScope
          ? await db.all('SELECT * FROM sites WHERE site_id = ?', [actor.siteScope])
          : await db.all('SELECT * FROM sites ORDER BY id ASC');
        const groups = Object.values(SECURITY_GROUPS).map((g) => ({ group: g.group, label: g.label }));
        sendJson(res, 200, {
          actor,
          groups,
          sites,
          platform: {
            dbDialect: db.dialect,
            storageDriver: getStorageStatus().activeDriver
          }
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/start-center') {
        if (!actor.permissions.viewStartCenter) return deny(res, sendJson, actor.group);
        sendJson(res, 200, await getStartCenterData(db, siteId));
        return;
      }

      // PHOTO / S3 ATTACHMENTS
      if (method === 'GET' && pathname === '/api/attachments') {
        const entityType = String(url.searchParams.get('entityType') || '').toUpperCase();
        const entityId = Number(url.searchParams.get('entityId'));
        const rows = entityType && entityId
          ? await db.all('SELECT * FROM attachments WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC', [entityType, entityId])
          : await db.all('SELECT * FROM attachments ORDER BY id DESC LIMIT 50');
        sendJson(res, 200, { attachments: rows, storage: getStorageStatus() });
        return;
      }

      if (method === 'POST' && pathname === '/api/attachments') {
        if (!actor.permissions.uploadAttachments) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        const entityType = String(body.entity_type || '').toUpperCase();
        const entityId = Number(body.entity_id);
        const fileName = path.basename(String(body.file_name || 'photo.png')).replace(/[^a-zA-Z0-9._-]/g, '_');
        let mimeType = String(body.mime_type || 'image/png').toLowerCase();
        let rawB64 = String(body.data_base64 || '');
        const dataUriMatch = rawB64.match(/^data:([^;]+);base64,(.+)$/);
        if (dataUriMatch) {
          mimeType = dataUriMatch[1].toLowerCase();
          rawB64 = dataUriMatch[2];
        }
        if (!['WO', 'ASSET', 'SR'].includes(entityType) || !entityId || !rawB64) {
          sendJson(res, 400, { error: 'entity_type (WO|ASSET|SR), entity_id, and data_base64 are required.' });
          return;
        }
        if (!ALLOWED_UPLOAD_MIMES.has(mimeType)) {
          sendJson(res, 400, { error: `Unsupported attachment MIME type: ${mimeType}` });
          return;
        }
        const buffer = Buffer.from(rawB64, 'base64');
        if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
          sendJson(res, 400, { error: 'Attachment must be between 1 byte and 5 MB.' });
          return;
        }
        const storageKey = `${entityType.toLowerCase()}-${entityId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${fileName}`;
        const stored = await putObject({ key: storageKey, buffer, contentType: mimeType });
        const r = await db.run(
          'INSERT INTO attachments (entity_type, entity_id, file_name, mime_type, byte_size, storage_driver, storage_key, caption, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [entityType, entityId, fileName, mimeType, buffer.length, stored.driver, stored.key, String(body.caption || '').trim(), actor.user, new Date().toISOString()]
        );
        sendJson(res, 201, { attachment: await db.get('SELECT * FROM attachments WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const attFileMatch = pathname.match(/^\/api\/attachments\/(\d+)\/file$/);
      if (attFileMatch && method === 'GET') {
        const row = await db.get('SELECT * FROM attachments WHERE id = ?', [Number(attFileMatch[1])]);
        if (!row) { sendJson(res, 404, { error: 'Attachment not found.' }); return; }
        const data = await getObject(row.storage_driver, row.storage_key);
        res.writeHead(200, {
          'Content-Type': row.mime_type,
          'Content-Disposition': `inline; filename="${row.file_name}"`,
          'Content-Length': data.length
        });
        res.end(data);
        return;
      }

      // AUTOMATION, CRON SCHEDULER, EMAIL & WHATSAPP OUTBOX
      if (method === 'GET' && pathname === '/api/automation/status') {
        if (!actor.permissions.manageAutomation) return deny(res, sendJson, actor.group);
        const logs = await db.all('SELECT * FROM notification_logs ORDER BY id DESC LIMIT 40');
        sendJson(res, 200, {
          channels: getChannelConfigStatus(),
          storage: getStorageStatus(),
          dbDialect: db.dialect,
          logs
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/run') {
        if (!actor.permissions.manageAutomation) return deny(res, sendJson, actor.group);
        const result = await runScheduledCycle(db, actor.user);
        const logs = await db.all('SELECT * FROM notification_logs ORDER BY id DESC LIMIT 40');
        sendJson(res, 200, { ...result, logs });
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/test') {
        if (!actor.permissions.manageAutomation) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        const channel = String(body.channel || 'EMAIL').toUpperCase() === 'WHATSAPP' ? 'WHATSAPP' : 'EMAIL';
        const recipient = String(body.recipient || (channel === 'EMAIL' ? 'planner@farhan.corp' : '+966500000000'));
        const log = await dispatchNotification(db, {
          channel,
          eventType: 'TEST',
          recipient,
          subject: String(body.subject || 'Farhan Main CAFM Alert Test'),
          body: String(body.body || 'Verification test from Automation & SLA Outbox.'),
          refEntity: `TEST-${Date.now()}`
        });
        sendJson(res, 201, { log });
        return;
      }

      // ADMIN: USERS, SITES & SSO SETTINGS
      if (method === 'GET' && pathname === '/api/admin/users') {
        if (!actor.permissions.manageAdmin) return deny(res, sendJson, actor.group);
        const users = await db.all('SELECT id, username, email, full_name, job_title, maxgroup, site_scope, auth_provider, active, created_at FROM users ORDER BY id ASC');
        sendJson(res, 200, { users });
        return;
      }

      if (method === 'POST' && pathname === '/api/admin/users') {
        if (!actor.permissions.manageAdmin) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.username || !body.email || !body.full_name || !body.password) {
          sendJson(res, 400, { error: 'username, email, full_name, and password are required.' });
          return;
        }
        const group = SECURITY_GROUPS[String(body.maxgroup || '').toUpperCase()] ? String(body.maxgroup).toUpperCase() : 'REQUESTER';
        const r = await db.run(`
          INSERT INTO users (username, email, full_name, job_title, maxgroup, site_scope, password_hash, active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        `, [
          String(body.username).trim().toLowerCase(),
          String(body.email).trim().toLowerCase(),
          String(body.full_name).trim(),
          String(body.job_title || 'Facility Staff').trim(),
          group,
          body.site_scope ? String(body.site_scope).trim() : null,
          hashPassword(body.password)
        ]);
        sendJson(res, 201, { user: await db.get('SELECT id, username, email, full_name, job_title, maxgroup, site_scope, auth_provider, active FROM users WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      if (method === 'POST' && pathname === '/api/admin/sites') {
        if (!actor.permissions.manageAdmin) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.site_id || !body.description || !body.city) {
          sendJson(res, 400, { error: 'site_id, description, and city are required.' });
          return;
        }
        const sid = String(body.site_id).trim().toUpperCase();
        const r = await db.run('INSERT INTO sites (org_id, site_id, description, city, gl_prefix) VALUES (?, ?, ?, ?, ?)', [
          'FARHAN-CORP', sid, String(body.description).trim(), String(body.city).trim(), String(body.gl_prefix || '6500')
        ]);
        await db.run('INSERT INTO locations (location_code, description, parent_id, type, site_id, status, floor_label, gl_account, area_sqm, capacity, occupied, is_bookable, map_x, map_y, map_w, map_h) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, 2000, 50, 10, 1, 40, 40, 400, 220)', [
          `${sid}-MAIN`, `${body.description} — Main Floor`, 'OPERATING', sid, 'OPERATING', 'Level 1', `${body.gl_prefix || '6500'}-OPS`
        ]);
        sendJson(res, 201, { site: await db.get('SELECT * FROM sites WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      if (method === 'GET' && pathname === '/api/admin/sso') {
        if (!actor.permissions.manageSso) return deny(res, sendJson, actor.group);
        const cfg = await db.get("SELECT id, provider, display_name, issuer_url, tenant_id, client_id, redirect_uri, default_maxgroup, enabled, updated_at, (CASE WHEN client_secret != '' THEN 1 ELSE 0 END) AS has_secret FROM sso_configs WHERE provider = 'entra_id'");
        sendJson(res, 200, { sso: cfg, defaultRedirectUri: `${baseOrigin}/api/auth/sso/callback` });
        return;
      }

      if (method === 'PUT' && pathname === '/api/admin/sso') {
        if (!actor.permissions.manageSso) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        const existing = await db.get("SELECT * FROM sso_configs WHERE provider = 'entra_id'");
        const nextSecret = body.client_secret ? String(body.client_secret).trim() : (existing?.client_secret || '');
        const group = SECURITY_GROUPS[String(body.default_maxgroup || '').toUpperCase()] ? String(body.default_maxgroup).toUpperCase() : 'REQUESTER';
        await db.run(
          "UPDATE sso_configs SET display_name = ?, issuer_url = ?, tenant_id = ?, client_id = ?, client_secret = ?, redirect_uri = ?, default_maxgroup = ?, enabled = ?, updated_at = ? WHERE provider = 'entra_id'",
          [
            String(body.display_name || 'Microsoft Entra ID (OIDC)').trim(),
            String(body.issuer_url || '').trim(),
            String(body.tenant_id || '').trim(),
            String(body.client_id || '').trim(),
            nextSecret,
            String(body.redirect_uri || '').trim(),
            group,
            body.enabled ? 1 : 0,
            new Date().toISOString()
          ]
        );
        const updated = await db.get("SELECT id, provider, display_name, issuer_url, tenant_id, client_id, redirect_uri, default_maxgroup, enabled, updated_at, (CASE WHEN client_secret != '' THEN 1 ELSE 0 END) AS has_secret FROM sso_configs WHERE provider = 'entra_id'");
        sendJson(res, 200, { sso: updated });
        return;
      }

      if (method === 'POST' && pathname === '/api/admin/sso/test') {
        if (!actor.permissions.manageSso) return deny(res, sendJson, actor.group);
        const cfg = await db.get("SELECT * FROM sso_configs WHERE provider = 'entra_id'");
        const issuer = resolveEffectiveIssuer(cfg || {});
        if (!issuer) { sendJson(res, 400, { error: 'Configure Tenant ID or Issuer URL first.' }); return; }
        const disc = await fetchOidcDiscovery(issuer);
        sendJson(res, 200, {
          ok: true,
          issuer: disc.issuer,
          authorization_endpoint: disc.authorization_endpoint,
          token_endpoint: disc.token_endpoint,
          jwks_uri: disc.jwks_uri
        });
        return;
      }

      // LEASES (REAL ESTATE)
      if (method === 'GET' && pathname === '/api/leases') {
        if (!actor.permissions.viewLeases) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        sendJson(res, 200, { leases: await db.all(`SELECT * FROM leases ${where} ORDER BY end_date ASC`, params) });
        return;
      }

      if (method === 'POST' && pathname === '/api/leases') {
        if (!actor.permissions.manageLeases) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.site_id || !body.landlord || !body.contract_title) {
          sendJson(res, 400, { error: 'site_id, landlord, and contract_title are required.' });
          return;
        }
        const leaseNum = await nextCode(db, 'leases', 'lease_num', 'LSE', 100);
        const today = new Date().toISOString().slice(0, 10);
        const nextYr = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
        const r = await db.run(`
          INSERT INTO leases (lease_num, site_id, landlord, contract_title, area_sqm, monthly_rent, escalation_pct, start_date, end_date, notice_date, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
        `, [
          leaseNum, String(body.site_id), String(body.landlord).trim(), String(body.contract_title).trim(),
          Number(body.area_sqm) || 1000, Number(body.monthly_rent) || 25000, Number(body.escalation_pct) || 3.0,
          String(body.start_date || today), String(body.end_date || nextYr), String(body.notice_date || nextYr)
        ]);
        sendJson(res, 201, { lease: await db.get('SELECT * FROM leases WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      // ROOM & DESK RESERVATIONS (CONFLICT DETECTION)
      if (method === 'GET' && pathname === '/api/reservations') {
        if (!actor.permissions.viewReservations) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE r.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        const reservations = await db.all(`
          SELECT r.*, l.location_code, l.description AS location_desc
          FROM reservations r
          JOIN locations l ON l.id = r.location_id
          ${where}
          ORDER BY r.res_date DESC, r.start_time ASC
        `, params);
        sendJson(res, 200, { reservations });
        return;
      }

      if (method === 'POST' && pathname === '/api/reservations') {
        if (!actor.permissions.manageReservations) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.location_id || !body.title || !body.res_date || !body.start_time || !body.end_time) {
          sendJson(res, 400, { error: 'location_id, title, res_date, start_time, and end_time are required.' });
          return;
        }
        if (body.end_time <= body.start_time) {
          sendJson(res, 400, { error: 'end_time must be after start_time.' });
          return;
        }
        const loc = await db.get('SELECT * FROM locations WHERE id = ?', [Number(body.location_id)]);
        if (!loc) { sendJson(res, 404, { error: 'Location not found.' }); return; }
        if (actor.siteScope && loc.site_id !== actor.siteScope) return deny(res, sendJson, actor.group);

        const conflict = await db.get(`
          SELECT res_num, start_time, end_time FROM reservations
          WHERE location_id = ? AND res_date = ? AND status != 'CANCELLED'
            AND start_time < ? AND end_time > ?
        `, [loc.id, String(body.res_date), String(body.end_time), String(body.start_time)]);
        if (conflict) {
          sendJson(res, 409, { error: `Booking conflict with ${conflict.res_num} (${conflict.start_time}-${conflict.end_time}).` });
          return;
        }

        const resNum = await nextCode(db, 'reservations', 'res_num', 'RES', 5002);
        const r = await db.run(`
          INSERT INTO reservations (res_num, site_id, location_id, title, reserved_by, res_date, start_time, end_time, attendees, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)
        `, [
          resNum, loc.site_id, loc.id, String(body.title).trim(), actor.user,
          String(body.res_date), String(body.start_time), String(body.end_time), Number(body.attendees) || 4, new Date().toISOString()
        ]);
        sendJson(res, 201, { reservation: await db.get('SELECT * FROM reservations WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const resPatchMatch = pathname.match(/^\/api\/reservations\/(\d+)$/);
      if (resPatchMatch && method === 'PATCH') {
        if (!actor.permissions.manageReservations) return deny(res, sendJson, actor.group);
        const id = Number(resPatchMatch[1]);
        const body = await readJsonBody(req);
        if (body.status) await db.run('UPDATE reservations SET status = ? WHERE id = ?', [String(body.status), id]);
        sendJson(res, 200, { reservation: await db.get('SELECT * FROM reservations WHERE id = ?', [id]) });
        return;
      }

      // SLA RULES
      if (method === 'GET' && pathname === '/api/sla-rules') {
        sendJson(res, 200, { slaRules: await db.all('SELECT * FROM sla_rules ORDER BY priority ASC') });
        return;
      }

      // SERVICE REQUESTS
      if (method === 'GET' && pathname === '/api/service-requests') {
        if (!actor.permissions.viewSr) return deny(res, sendJson, actor.group);
        const conds = [];
        const params = [];
        if (siteId) { conds.push('sr.site_id = ?'); params.push(siteId); }
        if (actor.group === 'REQUESTER') { conds.push('LOWER(sr.reported_by) = ?'); params.push(actor.user.toLowerCase()); }
        const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
        const serviceRequests = await db.all(`
          SELECT sr.*, l.location_code, l.description AS location_desc, a.asset_num, w.wo_num AS linked_wo_num,
            (SELECT COUNT(*) FROM attachments att WHERE att.entity_type = 'SR' AND att.entity_id = sr.id) AS attachment_count
          FROM service_requests sr
          JOIN locations l ON l.id = sr.location_id
          LEFT JOIN assets a ON a.id = sr.asset_id
          LEFT JOIN work_orders w ON w.id = sr.linked_wo_id
          ${where}
          ORDER BY sr.priority ASC, sr.id DESC
        `, params);
        sendJson(res, 200, { serviceRequests });
        return;
      }

      if (method === 'POST' && pathname === '/api/service-requests') {
        if (!actor.permissions.createSr) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.description || !body.location_id) {
          sendJson(res, 400, { error: 'description and location_id are required.' });
          return;
        }
        const loc = await db.get('SELECT site_id FROM locations WHERE id = ?', [Number(body.location_id)]);
        if (!loc) { sendJson(res, 404, { error: 'Location not found.' }); return; }
        if (actor.siteScope && loc.site_id !== actor.siteScope) return deny(res, sendJson, actor.group);

        const pri = Number(body.priority) || 2;
        const sla = (await db.get('SELECT * FROM sla_rules WHERE priority = ?', [pri])) || { sla_num: 'SLA-HIGH-8H', response_hrs: 1, resolve_hrs: 8 };
        const now = Date.now();
        const srNum = await nextCode(db, 'service_requests', 'sr_num', 'SR', 7003);
        const r = await db.run(`
          INSERT INTO service_requests (sr_num, description, long_description, status, priority, site_id, location_id, asset_id, reported_by, affected_person, sla_num, target_response, target_resolve, created_at)
          VALUES (?, ?, ?, 'NEW', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          srNum, String(body.description).trim(), String(body.long_description || '').trim(), pri,
          loc.site_id, Number(body.location_id), body.asset_id ? Number(body.asset_id) : null,
          actor.group === 'REQUESTER' ? actor.user : String(body.reported_by || actor.user),
          String(body.affected_person || actor.user), sla.sla_num,
          new Date(now + sla.response_hrs * 3600000).toISOString(), new Date(now + sla.resolve_hrs * 3600000).toISOString(), new Date(now).toISOString()
        ]);
        sendJson(res, 201, { serviceRequest: await db.get('SELECT * FROM service_requests WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const srConvertMatch = pathname.match(/^\/api\/service-requests\/(\d+)\/convert$/);
      if (srConvertMatch && method === 'POST') {
        if (!actor.permissions.convertSr) return deny(res, sendJson, actor.group);
        const srId = Number(srConvertMatch[1]);
        const sr = await db.get('SELECT * FROM service_requests WHERE id = ?', [srId]);
        if (!sr) { sendJson(res, 404, { error: 'SR not found.' }); return; }
        if (sr.linked_wo_id) { sendJson(res, 409, { error: 'Already converted.' }); return; }

        const woNum = await nextCode(db, 'work_orders', 'wo_num', 'WO', 4006);
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        const loc = await db.get('SELECT gl_account FROM locations WHERE id = ?', [sr.location_id]);
        const r = await db.run(`
          INSERT INTO work_orders (
            wo_num, description, long_description, work_type, status, priority, site_id,
            asset_id, location_id, lead_craft, assigned_tech, supervisor, reported_by, gl_account,
            target_start, target_finish, loto_required, created_at
          ) VALUES (?, ?, ?, 'CM', 'APPR', ?, ?, ?, ?, 'MECH', 'Bilal Raza', ?, ?, ?, ?, ?, 0, ?)
        `, [woNum, `[${sr.sr_num}] ${sr.description}`, sr.long_description || sr.description, sr.priority, sr.site_id, sr.asset_id, sr.location_id, actor.user, sr.reported_by, loc?.gl_account || '6100-OPS', today, today, nowIso]);
        const woId = Number(r.lastInsertRowid);
        await db.run('UPDATE service_requests SET status = ?, linked_wo_id = ? WHERE id = ?', ['INPROG', woId, srId]);
        await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actor.user, 'SR -> WO', `Converted from ${sr.sr_num}`, nowIso]);
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]), serviceRequest: await db.get('SELECT * FROM service_requests WHERE id = ?', [srId]) });
        return;
      }

      // LOCATIONS & SPATIAL
      if (method === 'GET' && pathname === '/api/locations') {
        const where = siteId ? 'WHERE l.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        const locations = await db.all(`
          SELECT l.*, p.location_code AS parent_code,
            (SELECT COUNT(*) FROM assets a WHERE a.location_id = l.id) AS asset_count,
            (SELECT COUNT(*) FROM work_orders w WHERE w.location_id = l.id AND w.status NOT IN ('COMP','CLOSE')) AS open_wo_count,
            (SELECT COUNT(*) FROM service_requests sr WHERE sr.location_id = l.id AND sr.status NOT IN ('RESOLVED','CLOSED')) AS open_sr_count
          FROM locations l
          LEFT JOIN locations p ON p.id = l.parent_id
          ${where}
          ORDER BY COALESCE(l.parent_id, 0) ASC, l.id ASC
        `, params);
        sendJson(res, 200, { locations });
        return;
      }

      if (method === 'POST' && pathname === '/api/locations') {
        if (!actor.permissions.manageLocations) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.location_code || !body.description || !body.site_id) {
          sendJson(res, 400, { error: 'location_code, description, and site_id are required.' });
          return;
        }
        const r = await db.run(`
          INSERT INTO locations (location_code, description, parent_id, type, site_id, status, floor_label, gl_account, area_sqm, capacity, occupied, is_bookable, map_x, map_y, map_w, map_h)
          VALUES (?, ?, ?, ?, ?, 'OPERATING', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
        `, [
          String(body.location_code).trim().toUpperCase(), String(body.description).trim(),
          body.parent_id ? Number(body.parent_id) : null, String(body.type || 'OPERATING'),
          String(body.site_id), String(body.floor_label || 'Level 1'), String(body.gl_account || '6100-OPS'),
          Number(body.area_sqm) || 350, Number(body.capacity) || 20, body.is_bookable ? 1 : 0,
          Number(body.map_x) || 60, Number(body.map_y) || 60, Number(body.map_w) || 220, Number(body.map_h) || 150
        ]);
        sendJson(res, 201, { location: await db.get('SELECT * FROM locations WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const locPatchMatch = pathname.match(/^\/api\/locations\/(\d+)$/);
      if (locPatchMatch && method === 'PATCH') {
        if (!actor.permissions.manageLocations) return deny(res, sendJson, actor.group);
        const id = Number(locPatchMatch[1]);
        const existing = await db.get('SELECT * FROM locations WHERE id = ?', [id]);
        if (!existing) { sendJson(res, 404, { error: 'Location not found.' }); return; }
        const body = await readJsonBody(req);
        await db.run('UPDATE locations SET occupied = ?, status = ? WHERE id = ?', [
          body.occupied !== undefined ? Math.max(0, Number(body.occupied)) : existing.occupied,
          body.status || existing.status, id
        ]);
        sendJson(res, 200, { location: await db.get('SELECT * FROM locations WHERE id = ?', [id]) });
        return;
      }

      // ASSETS
      if (method === 'GET' && pathname === '/api/assets') {
        if (!actor.permissions.viewStartCenter && !actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE a.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        const assets = await db.all(`
          SELECT a.*, l.location_code, l.description AS location_desc, p.asset_num AS parent_asset_num
          FROM assets a
          JOIN locations l ON l.id = a.location_id
          LEFT JOIN assets p ON p.id = a.parent_asset_id
          ${where}
          ORDER BY a.asset_num ASC
        `, params);
        sendJson(res, 200, { assets });
        return;
      }

      if (method === 'POST' && pathname === '/api/assets') {
        if (!actor.permissions.manageAssets) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.description || !body.location_id) {
          sendJson(res, 400, { error: 'description and location_id are required.' });
          return;
        }
        const loc = await db.get('SELECT site_id, gl_account FROM locations WHERE id = ?', [Number(body.location_id)]);
        const assetNum = body.asset_num ? String(body.asset_num).trim().toUpperCase() : await nextCode(db, 'assets', 'asset_num', 'AST', 2002);
        const r = await db.run(`
          INSERT INTO assets (asset_num, description, parent_asset_id, location_id, site_id, asset_type, manufacturer, model, serial_num, status, priority, health_score, failure_class, gl_account, purchase_price, ytd_cost, install_date, specs_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPERATING', ?, 95, ?, ?, ?, 0, ?, '{}')
        `, [
          assetNum, String(body.description).trim(), body.parent_asset_id ? Number(body.parent_asset_id) : null,
          Number(body.location_id), loc?.site_id || 'JUBAIL-01', String(body.asset_type || 'ROTATING').toUpperCase(),
          String(body.manufacturer || 'Siemens'), String(body.model || 'Industrial'), `SN-${Date.now().toString().slice(-6)}`,
          Number(body.priority) || 2, String(body.failure_class || 'ROTATING'), loc?.gl_account || '6100-OPS',
          Number(body.purchase_price) || 25000, new Date().toISOString().slice(0, 10)
        ]);
        sendJson(res, 201, { asset: await db.get('SELECT * FROM assets WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const assetDetailMatch = pathname.match(/^\/api\/assets\/(\d+)$/);
      if (assetDetailMatch) {
        if (!actor.permissions.viewStartCenter) return deny(res, sendJson, actor.group);
        const id = Number(assetDetailMatch[1]);
        const asset = await db.get('SELECT a.*, l.location_code, l.description AS location_desc, p.asset_num AS parent_asset_num FROM assets a JOIN locations l ON l.id = a.location_id LEFT JOIN assets p ON p.id = a.parent_asset_id WHERE a.id = ?', [id]);
        if (!asset) { sendJson(res, 404, { error: 'Asset not found.' }); return; }
        sendJson(res, 200, {
          asset,
          children: await db.all('SELECT id, asset_num, description, asset_type, status, health_score FROM assets WHERE parent_asset_id = ?', [id]),
          meters: await db.all('SELECT * FROM asset_meters WHERE asset_id = ?', [id]),
          readings: await db.all('SELECT mr.*, am.meter_name, am.unit FROM meter_readings mr JOIN asset_meters am ON am.id = mr.meter_id WHERE am.asset_id = ? ORDER BY mr.id DESC LIMIT 12', [id]),
          spareParts: await db.all('SELECT asp.*, im.item_num, im.description, im.cur_bal, im.unit_cost, im.bin_num FROM asset_spare_parts asp JOIN item_master im ON im.id = asp.item_id WHERE asp.asset_id = ?', [id]),
          workHistory: await db.all('SELECT id, wo_num, description, work_type, status, priority, act_labor_cost, act_mat_cost, created_at FROM work_orders WHERE asset_id = ? ORDER BY id DESC', [id]),
          attachments: await db.all("SELECT * FROM attachments WHERE entity_type = 'ASSET' AND entity_id = ? ORDER BY id DESC", [id])
        });
        return;
      }

      // METERS
      if (method === 'GET' && pathname === '/api/meters') {
        if (!actor.permissions.viewStartCenter) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE a.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        sendJson(res, 200, { meters: await db.all(`SELECT m.*, a.asset_num, a.description AS asset_desc, a.health_score, a.site_id, l.location_code FROM asset_meters m JOIN assets a ON a.id = m.asset_id JOIN locations l ON l.id = a.location_id ${where} ORDER BY m.id ASC`, params) });
        return;
      }

      const meterReadingMatch = pathname.match(/^\/api\/meters\/(\d+)\/readings$/);
      if (meterReadingMatch && method === 'POST') {
        if (!actor.permissions.recordMeters) return deny(res, sendJson, actor.group);
        const meterId = Number(meterReadingMatch[1]);
        const meter = await db.get('SELECT m.*, a.location_id, a.site_id, a.asset_num, a.health_score, a.failure_class, a.gl_account FROM asset_meters m JOIN assets a ON a.id = m.asset_id WHERE m.id = ?', [meterId]);
        if (!meter) { sendJson(res, 404, { error: 'Meter not found.' }); return; }
        const body = await readJsonBody(req);
        const val = Number(body.reading_value);
        if (Number.isNaN(val)) { sendJson(res, 400, { error: 'Valid reading_value required.' }); return; }
        const delta = Number((val - meter.last_reading).toFixed(2));
        const nowIso = new Date().toISOString();
        await db.run('INSERT INTO meter_readings (meter_id, reading_value, delta_value, inspector, note, recorded_at) VALUES (?, ?, ?, ?, ?, ?)', [meterId, val, delta, actor.user, String(body.note || ''), nowIso]);
        await db.run('UPDATE asset_meters SET last_reading = ?, last_read_at = ? WHERE id = ?', [val, nowIso, meterId]);

        let alertWorkOrder = null;
        if (meter.critical_threshold != null && val >= meter.critical_threshold) {
          await db.run('UPDATE assets SET health_score = ? WHERE id = ?', [Math.max(25, meter.health_score - 20), meter.asset_id]);
          const woNum = await nextCode(db, 'work_orders', 'wo_num', 'WO', 4006);
          const today = nowIso.slice(0, 10);
          const r = await db.run("INSERT INTO work_orders (wo_num, description, long_description, work_type, status, priority, site_id, asset_id, location_id, lead_craft, assigned_tech, supervisor, reported_by, gl_account, target_start, target_finish, failure_class, loto_required, created_at) VALUES (?, ?, ?, 'CM', 'WAPPR', 1, ?, ?, ?, 'REL', 'Bilal Raza', 'Farhan Karim', 'Condition Monitor', ?, ?, ?, ?, 1, ?)", [
            woNum, `[CBM ALERT] ${meter.asset_num} ${meter.meter_name} = ${val} ${meter.unit}`, 'Auto-generated from critical meter breach', meter.site_id, meter.asset_id, meter.location_id, meter.gl_account, today, today, meter.failure_class, nowIso
          ]);
          alertWorkOrder = await db.get('SELECT * FROM work_orders WHERE id = ?', [r.lastInsertRowid]);
        }
        sendJson(res, 201, { meter: await db.get('SELECT * FROM asset_meters WHERE id = ?', [meterId]), alertWorkOrder });
        return;
      }

      // ROUTES
      if (method === 'GET' && pathname === '/api/routes') {
        if (!actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE r.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        sendJson(res, 200, {
          routes: await db.all(`SELECT r.*, jp.jp_num FROM routes r LEFT JOIN job_plans jp ON jp.id = r.jp_id ${where} ORDER BY r.route_num ASC`, params),
          stops: await db.all('SELECT rs.*, l.location_code, a.asset_num, a.description AS asset_desc FROM route_stops rs JOIN locations l ON l.id = rs.location_id LEFT JOIN assets a ON a.id = rs.asset_id ORDER BY rs.route_id ASC, rs.stop_seq ASC')
        });
        return;
      }

      const routeGenMatch = pathname.match(/^\/api\/routes\/(\d+)\/generate$/);
      if (routeGenMatch && method === 'POST') {
        if (!actor.permissions.manageRoutes) return deny(res, sendJson, actor.group);
        const routeId = Number(routeGenMatch[1]);
        const route = await db.get('SELECT * FROM routes WHERE id = ?', [routeId]);
        if (!route) { sendJson(res, 404, { error: 'Route not found.' }); return; }
        const stops = await db.all('SELECT rs.*, l.location_code, a.asset_num FROM route_stops rs JOIN locations l ON l.id = rs.location_id LEFT JOIN assets a ON a.id = rs.asset_id WHERE rs.route_id = ? ORDER BY rs.stop_seq ASC', [routeId]);
        const woNum = await nextCode(db, 'work_orders', 'wo_num', 'WO', 4006);
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        const r = await db.run("INSERT INTO work_orders (wo_num, description, long_description, work_type, status, priority, site_id, asset_id, location_id, jp_id, route_id, lead_craft, assigned_tech, supervisor, reported_by, target_start, target_finish, loto_required, created_at) VALUES (?, ?, ?, 'PM', 'APPR', 2, ?, ?, ?, ?, ?, ?, 'Bilal Raza', ?, 'Route Gen', ?, ?, 0, ?)", [
          woNum, `[${route.route_num}] ${route.description}`, `Multi-stop route with ${stops.length} stops.`, route.site_id, stops[0]?.asset_id || null, stops[0]?.location_id || 1, route.jp_id, route.id, route.lead_craft, actor.user, today, today, nowIso
        ]);
        const woId = Number(r.lastInsertRowid);
        for (const s of stops) {
          await db.run('INSERT INTO wo_tasks (wo_id, task_seq, description, craft, est_hrs, status) VALUES (?, ?, ?, ?, 0.5, ?)',
            [woId, s.stop_seq, `[Stop ${s.stop_seq} · ${s.location_code}${s.asset_num ? ' / ' + s.asset_num : ''}] ${s.description}`, route.lead_craft, 'WAPPR']);
        }
        await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actor.user, 'ROUTEWOGEN', `Generated from ${route.route_num}`, nowIso]);
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]) });
        return;
      }

      // WORK ORDERS
      if (method === 'GET' && pathname === '/api/work-orders') {
        if (!actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE w.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        sendJson(res, 200, {
          workOrders: await db.all(`SELECT w.*, a.asset_num, a.description AS asset_desc, l.location_code, jp.jp_num FROM work_orders w LEFT JOIN assets a ON a.id = w.asset_id JOIN locations l ON l.id = w.location_id LEFT JOIN job_plans jp ON jp.id = w.jp_id ${where} ORDER BY w.priority ASC, w.id DESC`, params)
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/work-orders') {
        if (!actor.permissions.createWo) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.description || !body.location_id) { sendJson(res, 400, { error: 'description and location_id are required.' }); return; }
        const loc = await db.get('SELECT site_id, gl_account FROM locations WHERE id = ?', [Number(body.location_id)]);
        const woNum = await nextCode(db, 'work_orders', 'wo_num', 'WO', 4006);
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        const jpId = body.jp_id ? Number(body.jp_id) : null;
        const r = await db.run("INSERT INTO work_orders (wo_num, description, long_description, work_type, status, priority, site_id, asset_id, location_id, jp_id, lead_craft, assigned_tech, supervisor, reported_by, gl_account, target_start, target_finish, failure_class, loto_required, loto_verified, created_at) VALUES (?, ?, ?, ?, 'WAPPR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)", [
          woNum, String(body.description).trim(), String(body.long_description || '').trim(), String(body.work_type || 'CM'), Number(body.priority) || 2,
          loc?.site_id || 'JUBAIL-01', body.asset_id ? Number(body.asset_id) : null, Number(body.location_id), jpId,
          String(body.lead_craft || 'MECH'), String(body.assigned_tech || 'Unassigned'), actor.user, actor.user, loc?.gl_account || '6100-OPS',
          String(body.target_start || today), String(body.target_finish || today), body.failure_class ? String(body.failure_class) : null, body.loto_required ? 1 : 0, nowIso
        ]);
        const woId = Number(r.lastInsertRowid);
        if (jpId) await applyJobPlanToWorkOrder(db, woId, jpId);
        await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actor.user, 'CREATED', `Created ${woNum}`, nowIso]);
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]) });
        return;
      }

      const woDetailMatch = pathname.match(/^\/api\/work-orders\/(\d+)$/);
      if (woDetailMatch) {
        if (!actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        const id = Number(woDetailMatch[1]);
        const wo = await db.get('SELECT w.*, a.asset_num, a.description AS asset_desc, l.location_code, l.description AS location_desc, jp.jp_num FROM work_orders w LEFT JOIN assets a ON a.id = w.asset_id JOIN locations l ON l.id = w.location_id LEFT JOIN job_plans jp ON jp.id = w.jp_id WHERE w.id = ?', [id]);
        if (!wo) { sendJson(res, 404, { error: 'WO not found.' }); return; }
        if (method === 'GET') {
          sendJson(res, 200, {
            workOrder: wo,
            tasks: await db.all('SELECT * FROM wo_tasks WHERE wo_id = ? ORDER BY task_seq ASC', [id]),
            laborActuals: await db.all('SELECT * FROM wo_labor_actuals WHERE wo_id = ? ORDER BY id DESC', [id]),
            materialActuals: await db.all('SELECT wma.*, im.item_num, im.description, im.issue_unit FROM wo_material_actuals wma JOIN item_master im ON im.id = wma.item_id WHERE wma.wo_id = ? ORDER BY wma.id DESC', [id]),
            auditLogs: await db.all('SELECT * FROM wo_audit_logs WHERE wo_id = ? ORDER BY id DESC', [id]),
            attachments: await db.all("SELECT * FROM attachments WHERE entity_type = 'WO' AND entity_id = ? ORDER BY id DESC", [id])
          });
          return;
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const isSched = body.assigned_tech !== undefined || body.target_start !== undefined || body.target_finish !== undefined;
          if (isSched && !actor.permissions.manageScheduler && !actor.permissions.updateWo) return deny(res, sendJson, actor.group);
          if (!isSched && !actor.permissions.updateWo) return deny(res, sendJson, actor.group);

          const nextStatus = body.status && VALID_WO_STATUSES.includes(body.status) ? body.status : wo.status;
          if (nextStatus === 'APPR' && wo.status === 'WAPPR' && !actor.permissions.approveWo) return deny(res, sendJson, `${actor.group} cannot approve WOs`);
          const nextLoto = body.loto_verified !== undefined ? (body.loto_verified ? 1 : 0) : wo.loto_verified;
          if (nextStatus === 'INPRG' && wo.loto_required === 1 && nextLoto !== 1) {
            sendJson(res, 409, { error: 'LOTO Safety Gate: Verify Lockout/Tagout before INPRG.' });
            return;
          }
          await db.run('UPDATE work_orders SET status = ?, priority = ?, loto_verified = ?, assigned_tech = ?, target_start = ?, target_finish = ?, failure_class = ?, problem_code = ?, cause_code = ?, remedy_code = ? WHERE id = ?', [
            nextStatus, body.priority !== undefined ? Number(body.priority) : wo.priority, nextLoto,
            body.assigned_tech !== undefined ? String(body.assigned_tech) : wo.assigned_tech,
            body.target_start !== undefined ? String(body.target_start) : wo.target_start,
            body.target_finish !== undefined ? String(body.target_finish) : wo.target_finish,
            body.failure_class !== undefined ? body.failure_class : wo.failure_class,
            body.problem_code !== undefined ? body.problem_code : wo.problem_code,
            body.cause_code !== undefined ? body.cause_code : wo.cause_code,
            body.remedy_code !== undefined ? body.remedy_code : wo.remedy_code, id
          ]);
          await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [
            id, actor.user, nextStatus !== wo.status ? `${wo.status} -> ${nextStatus}` : 'UPDATED', String(body.memo || 'Updated'), new Date().toISOString()
          ]);
          sendJson(res, 200, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [id]) });
          return;
        }
      }

      const woLaborMatch = pathname.match(/^\/api\/work-orders\/(\d+)\/labor$/);
      if (woLaborMatch && method === 'POST') {
        if (!actor.permissions.postActuals) return deny(res, sendJson, actor.group);
        const woId = Number(woLaborMatch[1]);
        const wo = await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]);
        if (!wo) { sendJson(res, 404, { error: 'WO not found.' }); return; }
        const body = await readJsonBody(req);
        const hrs = Number(body.regular_hrs);
        const rate = Number(body.hourly_rate) || 85;
        if (!hrs || hrs <= 0) { sendJson(res, 400, { error: 'Positive regular_hrs required.' }); return; }
        const cost = Number((hrs * rate).toFixed(2));
        await db.run('INSERT INTO wo_labor_actuals (wo_id, craft, technician, regular_hrs, hourly_rate, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?, ?)', [woId, String(body.craft || wo.lead_craft), String(body.technician || actor.user), hrs, rate, cost, new Date().toISOString().slice(0, 10)]);
        await db.run('UPDATE work_orders SET act_labor_hrs = act_labor_hrs + ?, act_labor_cost = act_labor_cost + ? WHERE id = ?', [hrs, cost, woId]);
        if (wo.asset_id) await db.run('UPDATE assets SET ytd_cost = ytd_cost + ? WHERE id = ?', [cost, wo.asset_id]);
        await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actor.user, 'LABTRANS', `Logged ${hrs}h ($${cost})`, new Date().toISOString()]);
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]) });
        return;
      }

      const woMatMatch = pathname.match(/^\/api\/work-orders\/(\d+)\/materials$/);
      if (woMatMatch && method === 'POST') {
        if (!actor.permissions.postActuals) return deny(res, sendJson, actor.group);
        const woId = Number(woMatMatch[1]);
        const wo = await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]);
        if (!wo) { sendJson(res, 404, { error: 'WO not found.' }); return; }
        const body = await readJsonBody(req);
        const itemId = Number(body.item_id);
        const qty = Number(body.quantity);
        const item = await db.get('SELECT * FROM item_master WHERE id = ?', [itemId]);
        if (!item) { sendJson(res, 404, { error: 'Item not found.' }); return; }
        if (!qty || qty <= 0 || item.cur_bal < qty) { sendJson(res, 409, { error: `Insufficient balance (${item.cur_bal}).` }); return; }
        const cost = Number((qty * item.unit_cost).toFixed(2));
        await db.transaction(async (tx) => {
          await tx.run('UPDATE item_master SET cur_bal = cur_bal - ? WHERE id = ?', [qty, itemId]);
          await tx.run('INSERT INTO wo_material_actuals (wo_id, item_id, quantity, unit_cost, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?)', [woId, itemId, qty, item.unit_cost, cost, new Date().toISOString().slice(0, 10)]);
          await tx.run('UPDATE work_orders SET act_mat_cost = act_mat_cost + ? WHERE id = ?', [cost, woId]);
          if (wo.asset_id) await tx.run('UPDATE assets SET ytd_cost = ytd_cost + ? WHERE id = ?', [cost, wo.asset_id]);
          await tx.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actor.user, 'MATUSETRANS', `Issued ${qty}x ${item.item_num}`, new Date().toISOString()]);
        });
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]), item: await db.get('SELECT * FROM item_master WHERE id = ?', [itemId]) });
        return;
      }

      const taskMatch = pathname.match(/^\/api\/wo-tasks\/(\d+)$/);
      if (taskMatch && method === 'PATCH') {
        if (!actor.permissions.updateWo) return deny(res, sendJson, actor.group);
        const id = Number(taskMatch[1]);
        const body = await readJsonBody(req);
        if (body.status) await db.run('UPDATE wo_tasks SET status = ? WHERE id = ?', [String(body.status), id]);
        sendJson(res, 200, { task: await db.get('SELECT * FROM wo_tasks WHERE id = ?', [id]) });
        return;
      }

      // JOB PLANS & PM
      if (method === 'GET' && pathname === '/api/job-plans') {
        if (!actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        sendJson(res, 200, { jobPlans: await db.all('SELECT * FROM job_plans ORDER BY jp_num ASC') });
        return;
      }

      if (method === 'POST' && pathname === '/api/job-plans') {
        if (!actor.permissions.managePm) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.jp_num || !body.description) { sendJson(res, 400, { error: 'jp_num and description required.' }); return; }
        const tasks = body.task_desc ? [{ seq: 10, description: String(body.task_desc), craft: String(body.craft || 'MECH'), est_hrs: Number(body.est_duration_hrs) || 2 }] : [];
        const r = await db.run("INSERT INTO job_plans (jp_num, description, work_type, est_duration_hrs, tasks_json, planned_labor_json, planned_materials_json) VALUES (?, ?, ?, ?, ?, '[]', '[]')", [
          String(body.jp_num).trim().toUpperCase(), String(body.description).trim(), String(body.work_type || 'PM'), Number(body.est_duration_hrs) || 2, JSON.stringify(tasks)
        ]);
        sendJson(res, 201, { jobPlan: await db.get('SELECT * FROM job_plans WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      if (method === 'GET' && pathname === '/api/pm') {
        if (!actor.permissions.viewWo) return deny(res, sendJson, actor.group);
        const where = siteId ? 'WHERE pm.site_id = ?' : '';
        const params = siteId ? [siteId] : [];
        sendJson(res, 200, { pms: await db.all(`SELECT pm.*, a.asset_num, a.description AS asset_desc, l.location_code, jp.jp_num FROM pm_schedules pm JOIN assets a ON a.id = pm.asset_id JOIN locations l ON l.id = pm.location_id LEFT JOIN job_plans jp ON jp.id = pm.jp_id ${where} ORDER BY pm.next_due_date ASC`, params) });
        return;
      }

      if (method === 'POST' && pathname === '/api/pm') {
        if (!actor.permissions.managePm) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.description || !body.asset_id) { sendJson(res, 400, { error: 'description and asset_id required.' }); return; }
        const asset = await db.get('SELECT location_id, site_id FROM assets WHERE id = ?', [Number(body.asset_id)]);
        if (!asset) { sendJson(res, 404, { error: 'Asset not found.' }); return; }
        const pmNum = await nextCode(db, 'pm_schedules', 'pm_num', 'PM', 2001);
        const r = await db.run("INSERT INTO pm_schedules (pm_num, description, asset_id, location_id, site_id, jp_id, frequency, freq_unit, next_due_date, priority, lead_craft, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')", [
          pmNum, String(body.description).trim(), Number(body.asset_id), asset.location_id, asset.site_id,
          body.jp_id ? Number(body.jp_id) : null, Number(body.frequency) || 30, String(body.freq_unit || 'DAYS'),
          String(body.next_due_date || new Date().toISOString().slice(0, 10)), Number(body.priority) || 2, String(body.lead_craft || 'MECH')
        ]);
        sendJson(res, 201, { pm: await db.get('SELECT * FROM pm_schedules WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const pmGenMatch = pathname.match(/^\/api\/pm\/(\d+)\/generate$/);
      if (pmGenMatch && method === 'POST') {
        if (!actor.permissions.managePm) return deny(res, sendJson, actor.group);
        const pmId = Number(pmGenMatch[1]);
        const pm = await db.get('SELECT * FROM pm_schedules WHERE id = ?', [pmId]);
        if (!pm) { sendJson(res, 404, { error: 'PM not found.' }); return; }
        const woNum = await nextCode(db, 'work_orders', 'wo_num', 'WO', 4006);
        const nowIso = new Date().toISOString();
        const today = nowIso.slice(0, 10);
        const r = await db.run("INSERT INTO work_orders (wo_num, description, long_description, work_type, status, priority, site_id, asset_id, location_id, jp_id, pm_id, lead_craft, assigned_tech, supervisor, reported_by, target_start, target_finish, loto_required, created_at) VALUES (?, ?, ?, 'PM', 'APPR', ?, ?, ?, ?, ?, ?, ?, 'Sami Al-Harbi', ?, 'PM Batch Gen', ?, ?, 1, ?)", [
          woNum, `[${pm.pm_num}] ${pm.description}`, `Generated from ${pm.pm_num}`, pm.priority, pm.site_id, pm.asset_id, pm.location_id, pm.jp_id, pm.id, pm.lead_craft, actor.user, today, today, nowIso
        ]);
        const woId = Number(r.lastInsertRowid);
        if (pm.jp_id) await applyJobPlanToWorkOrder(db, woId, pm.jp_id);
        const nextDue = advancePmDate(pm.next_due_date < today ? today : pm.next_due_date, pm.frequency, pm.freq_unit);
        await db.run('UPDATE pm_schedules SET next_due_date = ? WHERE id = ?', [nextDue, pmId]);
        sendJson(res, 201, { workOrder: await db.get('SELECT * FROM work_orders WHERE id = ?', [woId]), pm: await db.get('SELECT * FROM pm_schedules WHERE id = ?', [pmId]) });
        return;
      }

      // INVENTORY & PURCHASING
      if (method === 'GET' && pathname === '/api/inventory') {
        if (!actor.permissions.viewStartCenter) return deny(res, sendJson, actor.group);
        sendJson(res, 200, { items: await db.all('SELECT im.*, l.location_code AS storeroom_code FROM item_master im LEFT JOIN locations l ON l.id = im.storeroom_location_id ORDER BY CASE WHEN im.cur_bal <= im.min_level THEN 1 ELSE 0 END DESC, im.item_num ASC') });
        return;
      }

      if (method === 'POST' && pathname === '/api/inventory') {
        if (!actor.permissions.manageInventory) return deny(res, sendJson, actor.group);
        const body = await readJsonBody(req);
        if (!body.item_num || !body.description) { sendJson(res, 400, { error: 'item_num and description required.' }); return; }
        const r = await db.run('INSERT INTO item_master (item_num, description, commodity_group, issue_unit, storeroom_location_id, bin_num, cur_bal, min_level, reorder_qty, unit_cost) VALUES (?, ?, ?, ?, 7, ?, ?, ?, ?, ?)', [
          String(body.item_num).trim().toUpperCase(), String(body.description).trim(), String(body.commodity_group || 'GENERAL'),
          String(body.issue_unit || 'EA'), String(body.bin_num || 'A-01'), Number(body.cur_bal) || 0, Number(body.min_level) || 4,
          Number(body.reorder_qty) || 10, Number(body.unit_cost) || 100
        ]);
        sendJson(res, 201, { item: await db.get('SELECT * FROM item_master WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      const reorderMatch = pathname.match(/^\/api\/inventory\/(\d+)\/reorder$/);
      if (reorderMatch && method === 'POST') {
        if (!actor.permissions.managePo) return deny(res, sendJson, actor.group);
        const itemId = Number(reorderMatch[1]);
        const item = await db.get('SELECT * FROM item_master WHERE id = ?', [itemId]);
        if (!item) { sendJson(res, 404, { error: 'Item not found.' }); return; }
        const poNum = await nextCode(db, 'purchase_orders', 'po_num', 'PO', 9002);
        const today = new Date().toISOString().slice(0, 10);
        const reqDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
        const cost = Number((item.reorder_qty * item.unit_cost).toFixed(2));
        const r = await db.run('INSERT INTO purchase_orders (po_num, vendor_name, vendor_code, status, site_id, storeroom_id, order_date, required_date, total_cost, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
          poNum, 'Approved OEM Supply Co.', 'VND-OEM', 'WAPPR', 'JUBAIL-01', item.storeroom_location_id || 7, today, reqDate, cost, `Min/Max ROP Reorder for ${item.item_num}`
        ]);
        await db.run('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 1, ?, ?, 0, ?, ?)', [r.lastInsertRowid, item.id, item.reorder_qty, item.unit_cost, cost]);
        sendJson(res, 201, { purchaseOrder: await db.get('SELECT * FROM purchase_orders WHERE id = ?', [r.lastInsertRowid]) });
        return;
      }

      if (method === 'GET' && pathname === '/api/purchase-orders') {
        if (!actor.permissions.viewStartCenter) return deny(res, sendJson, actor.group);
        sendJson(res, 200, {
          purchaseOrders: await db.all('SELECT po.*, l.location_code AS storeroom_code FROM purchase_orders po LEFT JOIN locations l ON l.id = po.storeroom_id ORDER BY po.id DESC'),
          lines: await db.all('SELECT pl.*, im.item_num, im.description FROM po_lines pl JOIN item_master im ON im.id = pl.item_id ORDER BY pl.po_id DESC, pl.line_num ASC')
        });
        return;
      }

      const poApproveMatch = pathname.match(/^\/api\/purchase-orders\/(\d+)\/approve$/);
      if (poApproveMatch && method === 'POST') {
        if (!actor.permissions.managePo) return deny(res, sendJson, actor.group);
        const poId = Number(poApproveMatch[1]);
        await db.run('UPDATE purchase_orders SET status = ? WHERE id = ?', ['APPR', poId]);
        sendJson(res, 200, { purchaseOrder: await db.get('SELECT * FROM purchase_orders WHERE id = ?', [poId]) });
        return;
      }

      const poReceiveMatch = pathname.match(/^\/api\/purchase-orders\/(\d+)\/receive$/);
      if (poReceiveMatch && method === 'POST') {
        if (!actor.permissions.managePo) return deny(res, sendJson, actor.group);
        const poId = Number(poReceiveMatch[1]);
        const po = await db.get('SELECT * FROM purchase_orders WHERE id = ?', [poId]);
        if (!po) { sendJson(res, 404, { error: 'PO not found.' }); return; }
        if (po.status === 'CLOSE') { sendJson(res, 409, { error: 'PO already closed.' }); return; }
        const lines = await db.all('SELECT * FROM po_lines WHERE po_id = ?', [poId]);
        await db.transaction(async (tx) => {
          for (const line of lines) {
            const rem = line.order_qty - line.received_qty;
            if (rem > 0) {
              await tx.run('UPDATE item_master SET cur_bal = cur_bal + ? WHERE id = ?', [rem, line.item_id]);
              await tx.run('UPDATE po_lines SET received_qty = order_qty WHERE id = ?', [line.id]);
            }
          }
          await tx.run('UPDATE purchase_orders SET status = ? WHERE id = ?', ['CLOSE', poId]);
        });
        sendJson(res, 200, { purchaseOrder: await db.get('SELECT * FROM purchase_orders WHERE id = ?', [poId]) });
        return;
      }

      if (method === 'GET' && pathname === '/api/failure-codes') {
        sendJson(res, 200, { failureCodes: await db.all('SELECT * FROM failure_codes ORDER BY failure_class, problem_code') });
        return;
      }

      // CSV EXPORTS
      if (method === 'GET' && pathname === '/api/export/work-orders.csv') {
        if (!actor.permissions.exportCsv) return deny(res, sendJson, actor.group);
        const rows = await db.all('SELECT wo_num, description, work_type, status, priority, site_id, assigned_tech, gl_account, act_labor_cost, act_mat_cost, target_start FROM work_orders ORDER BY id DESC');
        sendCsv(res, 'farhan-work-orders.csv', ['WO #', 'Description', 'Type', 'Status', 'Priority', 'Site', 'Assigned', 'GL Account', 'Labor Cost', 'Material Cost', 'Target Start'],
          rows.map((r) => [r.wo_num, r.description, r.work_type, r.status, r.priority, r.site_id, r.assigned_tech, r.gl_account, r.act_labor_cost, r.act_mat_cost, r.target_start]));
        return;
      }

      if (method === 'GET' && pathname === '/api/export/assets.csv') {
        if (!actor.permissions.exportCsv) return deny(res, sendJson, actor.group);
        const rows = await db.all('SELECT asset_num, description, site_id, asset_type, manufacturer, model, status, health_score, purchase_price, ytd_cost FROM assets ORDER BY asset_num ASC');
        sendCsv(res, 'farhan-assets.csv', ['Asset #', 'Description', 'Site', 'Type', 'Manufacturer', 'Model', 'Status', 'Health', 'Purchase Price', 'YTD Cost'],
          rows.map((r) => [r.asset_num, r.description, r.site_id, r.asset_type, r.manufacturer, r.model, r.status, r.health_score, r.purchase_price, r.ytd_cost]));
        return;
      }

      sendJson(res, 404, { error: 'Endpoint not found.' });
    } catch (err) {
      sendJson(res, err.statusCode || 500, { error: err.message || 'Internal Server Error' });
    }
  };
}

function createApp(db) {
  return http.createServer(createRequestHandler(db));
}

module.exports = { createApp, createRequestHandler };

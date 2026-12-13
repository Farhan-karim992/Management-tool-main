'use strict';

const net = require('node:net');
const tls = require('node:tls');

function getChannelConfigStatus() {
  return {
    emailConfigured: Boolean((process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY),
    emailProvider: process.env.RESEND_API_KEY ? 'Resend API' : (process.env.SMTP_HOST ? `SMTP (${process.env.SMTP_HOST})` : 'Outbox Simulation'),
    whatsappConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    whatsappProvider: process.env.WHATSAPP_TOKEN ? 'Meta WhatsApp Cloud API' : 'Outbox Simulation',
    webhookConfigured: Boolean(process.env.ALERT_WEBHOOK_URL),
    cronIntervalSec: Math.round((Number(process.env.PM_SCHEDULER_INTERVAL_MS) || 300000) / 1000)
  };
}

async function sendSmtpEmail({ to, subject, text }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    let buffer = '';
    let step = 0;

    const cleanup = (err) => {
      try { socket.destroy(); } catch { /* ignore */ }
      if (err) reject(err);
    };

    const write = (cmd) => socket.write(`${cmd}\r\n`);

    socket.setTimeout(10000, () => cleanup(new Error('SMTP timeout')));
    socket.on('error', cleanup);
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      if (!buffer.endsWith('\n')) return;
      const lines = buffer.trim().split('\r\n');
      const last = lines[lines.length - 1] || '';
      if (!/^\d{3}\s/.test(last)) return;
      const code = Number(last.slice(0, 3));
      buffer = '';
      if (code >= 400) { cleanup(new Error(`SMTP ${code}: ${last}`)); return; }

      if (step === 0) { step = 1; write('EHLO farhan-eam.local'); }
      else if (step === 1) { step = 2; write('AUTH LOGIN'); }
      else if (step === 2) { step = 3; write(Buffer.from(user).toString('base64')); }
      else if (step === 3) { step = 4; write(Buffer.from(pass).toString('base64')); }
      else if (step === 4) { step = 5; write(`MAIL FROM:<${from}>`); }
      else if (step === 5) { step = 6; write(`RCPT TO:<${to}>`); }
      else if (step === 6) { step = 7; write('DATA'); }
      else if (step === 7) {
        step = 8;
        write(`From: ${from}\r\nTo: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${text}\r\n.`);
      } else if (step === 8) {
        step = 9;
        write('QUIT');
        socket.end();
        resolve({ delivered: true });
      }
    });
  });
}

async function dispatchNotification(db, { channel, eventType, recipient, subject, body, refEntity = '' }) {
  const nowIso = new Date().toISOString();
  let status = 'SIMULATED';
  let errorMsg = '';

  try {
    if (channel === 'EMAIL') {
      if (process.env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: process.env.SMTP_FROM || 'alerts@farhan-eam.corp',
            to: [recipient],
            subject,
            text: body
          })
        });
        if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
        status = 'SENT';
      } else if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        await sendSmtpEmail({ to: recipient, subject, text: body });
        status = 'SENT';
      }
    } else if (channel === 'WHATSAPP') {
      if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
        const url = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: recipient.replace(/[^\d]/g, '') || process.env.WHATSAPP_DEFAULT_TO || '966500000000',
            type: 'text',
            text: { body: `*${subject}*\n${body}` }
          })
        });
        if (!res.ok) throw new Error(`WhatsApp API HTTP ${res.status}`);
        status = 'SENT';
      } else if (process.env.ALERT_WEBHOOK_URL) {
        const res = await fetch(process.env.ALERT_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channel, eventType, recipient, subject, body, refEntity })
        });
        if (!res.ok) throw new Error(`Webhook HTTP ${res.status}`);
        status = 'SENT';
      }
    }
  } catch (err) {
    status = 'FAILED';
    errorMsg = err.message;
  }

  const r = await db.run(
    'INSERT INTO notification_logs (channel, event_type, recipient, subject, body, status, error_msg, ref_entity, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [channel, eventType, recipient, subject, body, status, errorMsg, refEntity, nowIso]
  );
  return db.get('SELECT * FROM notification_logs WHERE id = ?', [r.lastInsertRowid]);
}

function advanceDate(dateStr, freq, unit) {
  const d = new Date(dateStr || Date.now());
  if (unit === 'MONTHS') d.setUTCMonth(d.getUTCMonth() + Number(freq || 1));
  else d.setUTCDate(d.getUTCDate() + Number(freq || 30));
  return d.toISOString().slice(0, 10);
}

async function nextCodeAsync(db, table, col, prefix, start = 1000) {
  const rows = await db.all(`SELECT ${col} AS code FROM ${table} ORDER BY id DESC LIMIT 30`);
  let maxNum = start;
  for (const r of rows) {
    const m = String(r.code || '').match(/(\d+)$/);
    if (m && Number(m[1]) > maxNum) maxNum = Number(m[1]);
  }
  return `${prefix}-${maxNum + 1}`;
}

async function runScheduledCycle(db, actorName = 'Cron Scheduler') {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = nowIso.slice(0, 10);
  const in30mIso = new Date(now.getTime() + 30 * 60000).toISOString();

  const generatedWos = [];
  const slaAlerts = [];

  // 1. Auto-generate Work Orders for due ACTIVE PM schedules
  const duePms = await db.all("SELECT * FROM pm_schedules WHERE status = 'ACTIVE' AND next_due_date <= ?", [today]);
  for (const pm of duePms) {
    const existingOpen = await db.get("SELECT id FROM work_orders WHERE pm_id = ? AND status NOT IN ('COMP', 'CLOSE')", [pm.id]);
    if (existingOpen) continue;

    const woNum = await nextCodeAsync(db, 'work_orders', 'wo_num', 'WO', 4006);
    const ins = await db.run(
      `INSERT INTO work_orders (
        wo_num, description, long_description, work_type, status, priority, site_id,
        asset_id, location_id, jp_id, pm_id, lead_craft, assigned_tech, supervisor, reported_by,
        target_start, target_finish, loto_required, created_at
      ) VALUES (?, ?, ?, 'PM', 'APPR', ?, ?, ?, ?, ?, ?, ?, 'Sami Al-Harbi', 'Farhan Karim', ?, ?, ?, 1, ?)`,
      [woNum, `[${pm.pm_num}] ${pm.description}`, `Scheduled automatically by ${actorName}`, pm.priority, pm.site_id, pm.asset_id, pm.location_id, pm.jp_id, pm.id, pm.lead_craft, actorName, today, today, nowIso]
    );
    const woId = ins.lastInsertRowid;
    if (pm.jp_id) {
      const jp = await db.get('SELECT * FROM job_plans WHERE id = ?', [pm.jp_id]);
      if (jp) {
        const tasks = JSON.parse(jp.tasks_json || '[]');
        for (const t of tasks) {
          await db.run('INSERT INTO wo_tasks (wo_id, task_seq, description, craft, est_hrs, status) VALUES (?, ?, ?, ?, ?, ?)',
            [woId, t.seq, t.description, t.craft || 'MECH', Number(t.est_hrs) || 1, 'WAPPR']);
        }
      }
    }
    await db.run('UPDATE pm_schedules SET next_due_date = ? WHERE id = ?', [advanceDate(today, pm.frequency, pm.freq_unit), pm.id]);
    await db.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [woId, actorName, 'CRON_PM_GEN', `Auto-generated from ${pm.pm_num}`, nowIso]);
    generatedWos.push(woNum);

    await dispatchNotification(db, {
      channel: 'EMAIL',
      eventType: 'PM_GEN',
      recipient: process.env.DEFAULT_ALERT_EMAIL || 'planner@farhan.corp',
      subject: `[PM Generated] ${woNum} — ${pm.pm_num}`,
      body: `Automated scheduler generated ${woNum} for ${pm.description} (${pm.site_id}).`,
      refEntity: `${pm.pm_num}:${today}`
    });
  }

  // 2. Check open Service Requests for SLA warning / breach escalations
  const openSrs = await db.all("SELECT * FROM service_requests WHERE status NOT IN ('RESOLVED', 'CLOSED')");
  for (const sr of openSrs) {
    let eventType = null;
    if (sr.target_resolve <= nowIso) eventType = 'SLA_BREACHED';
    else if (sr.target_resolve <= in30mIso || sr.target_response <= in30mIso) eventType = 'SLA_WARNING';
    if (!eventType) continue;

    const refKey = `${sr.sr_num}:${eventType}`;
    const alreadySent = await db.get('SELECT id FROM notification_logs WHERE ref_entity = ?', [refKey]);
    if (alreadySent) continue;

    if (eventType === 'SLA_BREACHED' && sr.priority > 1) {
      await db.run('UPDATE service_requests SET priority = 1 WHERE id = ?', [sr.id]);
    }

    const subj = `[${eventType}] ${sr.sr_num} (${sr.site_id})`;
    const msg = `${sr.description} | SLA: ${sr.sla_num} | Target Resolve: ${sr.target_resolve}`;
    await dispatchNotification(db, {
      channel: 'EMAIL',
      eventType,
      recipient: process.env.DEFAULT_ALERT_EMAIL || 'admin@farhan.corp',
      subject: subj,
      body: msg,
      refEntity: refKey
    });
    await dispatchNotification(db, {
      channel: 'WHATSAPP',
      eventType,
      recipient: process.env.WHATSAPP_DEFAULT_TO || '+966500000000',
      subject: subj,
      body: msg,
      refEntity: `${refKey}:WA`
    });
    slaAlerts.push(refKey);
  }

  return { ranAt: nowIso, generatedWos, slaAlerts };
}

function startScheduler(db) {
  const intervalMs = Math.max(15000, Number(process.env.PM_SCHEDULER_INTERVAL_MS) || 300000);
  const timer = setInterval(() => {
    runScheduledCycle(db, 'Background Cron').catch((err) => {
      console.error('Scheduler cycle failed:', err.message);
    });
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

module.exports = { runScheduledCycle, dispatchNotification, startScheduler, getChannelConfigStatus };

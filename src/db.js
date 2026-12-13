'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');

const isServerless = Boolean(process.env.VERCEL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DEFAULT_DB_PATH = isServerless
  ? path.join(os.tmpdir(), 'farhan_eam_v3.db')
  : path.join(__dirname, '..', 'data', 'farhan_eam_v3.db');

function translateSqlToPostgres(sql) {
  let out = '';
  let idx = 1;
  let inSingle = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingle && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingle = !inSingle;
      out += ch;
      continue;
    }
    if (!inSingle && ch === '?') {
      out += `$${idx}`;
      idx += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

function getSchemaDdl(dialect) {
  const isPg = dialect === 'postgres';
  const pk = isPg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const real = isPg ? 'DOUBLE PRECISION' : 'REAL';
  const nowDefault = isPg ? 'CURRENT_TIMESTAMP' : "(datetime('now'))";

  return `
    ${isPg ? '' : 'PRAGMA foreign_keys = ON;'}

    CREATE TABLE IF NOT EXISTS users (
      id ${pk},
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      job_title TEXT NOT NULL,
      maxgroup TEXT NOT NULL DEFAULT 'REQUESTER',
      site_scope TEXT,
      password_hash TEXT NOT NULL,
      auth_provider TEXT NOT NULL DEFAULT 'local',
      external_sub TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    );

    CREATE TABLE IF NOT EXISTS sites (
      id ${pk},
      org_id TEXT NOT NULL DEFAULT 'FARHAN-CORP',
      site_id TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      city TEXT NOT NULL,
      gl_prefix TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      id ${pk},
      location_code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      parent_id INTEGER REFERENCES locations(id) ON DELETE CASCADE,
      type TEXT NOT NULL DEFAULT 'OPERATING',
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      status TEXT NOT NULL DEFAULT 'OPERATING',
      floor_label TEXT NOT NULL DEFAULT 'Level 1',
      gl_account TEXT NOT NULL DEFAULT '6100-OPS',
      area_sqm INTEGER NOT NULL DEFAULT 400,
      capacity INTEGER NOT NULL DEFAULT 20,
      occupied INTEGER NOT NULL DEFAULT 10,
      is_bookable INTEGER NOT NULL DEFAULT 0,
      map_x INTEGER NOT NULL DEFAULT 0,
      map_y INTEGER NOT NULL DEFAULT 0,
      map_w INTEGER NOT NULL DEFAULT 0,
      map_h INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS leases (
      id ${pk},
      lease_num TEXT NOT NULL UNIQUE,
      site_id TEXT NOT NULL,
      landlord TEXT NOT NULL,
      contract_title TEXT NOT NULL,
      area_sqm INTEGER NOT NULL DEFAULT 0,
      monthly_rent ${real} NOT NULL DEFAULT 0,
      escalation_pct ${real} NOT NULL DEFAULT 3.0,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      notice_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id ${pk},
      res_num TEXT NOT NULL UNIQUE,
      site_id TEXT NOT NULL,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      reserved_by TEXT NOT NULL,
      res_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      attendees INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS failure_codes (
      id ${pk},
      failure_class TEXT NOT NULL,
      problem_code TEXT NOT NULL,
      cause_code TEXT NOT NULL,
      remedy_code TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sla_rules (
      id ${pk},
      sla_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      priority INTEGER NOT NULL,
      response_hrs ${real} NOT NULL,
      resolve_hrs ${real} NOT NULL,
      escalation_group TEXT NOT NULL DEFAULT 'PLANNER'
    );

    CREATE TABLE IF NOT EXISTS assets (
      id ${pk},
      asset_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      parent_asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      asset_type TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      model TEXT NOT NULL,
      serial_num TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPERATING',
      priority INTEGER NOT NULL DEFAULT 3,
      health_score INTEGER NOT NULL DEFAULT 92,
      failure_class TEXT NOT NULL DEFAULT 'ROTATING',
      gl_account TEXT NOT NULL DEFAULT '6100-OPS',
      purchase_price ${real} NOT NULL DEFAULT 0,
      ytd_cost ${real} NOT NULL DEFAULT 0,
      install_date TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS asset_meters (
      id ${pk},
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      meter_name TEXT NOT NULL,
      meter_type TEXT NOT NULL DEFAULT 'CONTINUOUS',
      unit TEXT NOT NULL,
      last_reading ${real} NOT NULL DEFAULT 0,
      warning_threshold ${real},
      critical_threshold ${real},
      last_read_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meter_readings (
      id ${pk},
      meter_id INTEGER NOT NULL REFERENCES asset_meters(id) ON DELETE CASCADE,
      reading_value ${real} NOT NULL,
      delta_value ${real} NOT NULL DEFAULT 0,
      inspector TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS item_master (
      id ${pk},
      item_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      commodity_group TEXT NOT NULL,
      issue_unit TEXT NOT NULL DEFAULT 'EA',
      storeroom_location_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
      bin_num TEXT NOT NULL DEFAULT 'A-01',
      cur_bal INTEGER NOT NULL DEFAULT 0 CHECK (cur_bal >= 0),
      min_level INTEGER NOT NULL DEFAULT 4,
      reorder_qty INTEGER NOT NULL DEFAULT 10,
      unit_cost ${real} NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS asset_spare_parts (
      id ${pk},
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE CASCADE,
      qty_required INTEGER NOT NULL DEFAULT 1,
      remarks TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS job_plans (
      id ${pk},
      jp_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      work_type TEXT NOT NULL DEFAULT 'PM',
      est_duration_hrs ${real} NOT NULL DEFAULT 2.0,
      tasks_json TEXT NOT NULL DEFAULT '[]',
      planned_labor_json TEXT NOT NULL DEFAULT '[]',
      planned_materials_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS pm_schedules (
      id ${pk},
      pm_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      jp_id INTEGER REFERENCES job_plans(id) ON DELETE SET NULL,
      frequency INTEGER NOT NULL DEFAULT 30,
      freq_unit TEXT NOT NULL DEFAULT 'DAYS',
      meter_name TEXT,
      meter_interval ${real},
      next_due_date TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 3,
      lead_craft TEXT NOT NULL DEFAULT 'MECH',
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS routes (
      id ${pk},
      route_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      jp_id INTEGER REFERENCES job_plans(id) ON DELETE SET NULL,
      lead_craft TEXT NOT NULL DEFAULT 'REL',
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS route_stops (
      id ${pk},
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      stop_seq INTEGER NOT NULL,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id ${pk},
      wo_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      long_description TEXT NOT NULL DEFAULT '',
      work_type TEXT NOT NULL DEFAULT 'CM',
      status TEXT NOT NULL DEFAULT 'WAPPR',
      priority INTEGER NOT NULL DEFAULT 2,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      jp_id INTEGER REFERENCES job_plans(id) ON DELETE SET NULL,
      pm_id INTEGER REFERENCES pm_schedules(id) ON DELETE SET NULL,
      route_id INTEGER REFERENCES routes(id) ON DELETE SET NULL,
      lead_craft TEXT NOT NULL DEFAULT 'MECH',
      assigned_tech TEXT NOT NULL DEFAULT 'Unassigned',
      supervisor TEXT NOT NULL DEFAULT 'Farhan Karim',
      reported_by TEXT NOT NULL DEFAULT 'Operations',
      gl_account TEXT NOT NULL DEFAULT '6100-OPS',
      target_start TEXT NOT NULL,
      target_finish TEXT NOT NULL,
      est_labor_hrs ${real} NOT NULL DEFAULT 0,
      est_labor_cost ${real} NOT NULL DEFAULT 0,
      est_mat_cost ${real} NOT NULL DEFAULT 0,
      act_labor_hrs ${real} NOT NULL DEFAULT 0,
      act_labor_cost ${real} NOT NULL DEFAULT 0,
      act_mat_cost ${real} NOT NULL DEFAULT 0,
      failure_class TEXT,
      problem_code TEXT,
      cause_code TEXT,
      remedy_code TEXT,
      loto_required INTEGER NOT NULL DEFAULT 0,
      loto_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id ${pk},
      sr_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      long_description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'NEW',
      priority INTEGER NOT NULL DEFAULT 2,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
      reported_by TEXT NOT NULL,
      affected_person TEXT NOT NULL,
      sla_num TEXT NOT NULL DEFAULT 'SLA-HIGH-8H',
      target_response TEXT NOT NULL,
      target_resolve TEXT NOT NULL,
      linked_wo_id INTEGER REFERENCES work_orders(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wo_tasks (
      id ${pk},
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      task_seq INTEGER NOT NULL,
      description TEXT NOT NULL,
      craft TEXT NOT NULL DEFAULT 'MECH',
      est_hrs ${real} NOT NULL DEFAULT 1.0,
      status TEXT NOT NULL DEFAULT 'WAPPR'
    );

    CREATE TABLE IF NOT EXISTS wo_labor_actuals (
      id ${pk},
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      craft TEXT NOT NULL,
      technician TEXT NOT NULL,
      regular_hrs ${real} NOT NULL,
      hourly_rate ${real} NOT NULL,
      line_cost ${real} NOT NULL,
      trans_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wo_material_actuals (
      id ${pk},
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE RESTRICT,
      quantity INTEGER NOT NULL,
      unit_cost ${real} NOT NULL,
      line_cost ${real} NOT NULL,
      trans_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id ${pk},
      po_num TEXT NOT NULL UNIQUE,
      vendor_name TEXT NOT NULL,
      vendor_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'WAPPR',
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      storeroom_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
      order_date TEXT NOT NULL,
      required_date TEXT NOT NULL,
      total_cost ${real} NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS po_lines (
      id ${pk},
      po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      line_num INTEGER NOT NULL,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE RESTRICT,
      order_qty INTEGER NOT NULL,
      received_qty INTEGER NOT NULL DEFAULT 0,
      unit_cost ${real} NOT NULL,
      line_cost ${real} NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wo_audit_logs (
      id ${pk},
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      memo TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id ${pk},
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      byte_size INTEGER NOT NULL DEFAULT 0,
      storage_driver TEXT NOT NULL DEFAULT 'local',
      storage_key TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_logs (
      id ${pk},
      channel TEXT NOT NULL,
      event_type TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SIMULATED',
      error_msg TEXT NOT NULL DEFAULT '',
      ref_entity TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sso_configs (
      id ${pk},
      provider TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      issuer_url TEXT NOT NULL DEFAULT '',
      tenant_id TEXT NOT NULL DEFAULT '',
      client_id TEXT NOT NULL DEFAULT '',
      client_secret TEXT NOT NULL DEFAULT '',
      redirect_uri TEXT NOT NULL DEFAULT '',
      default_maxgroup TEXT NOT NULL DEFAULT 'REQUESTER',
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `;
}

function wrapSqliteConnection(rawDb) {
  const api = {
    dialect: 'sqlite',
    raw: rawDb,
    async get(sql, params = []) {
      return rawDb.prepare(sql).get(...params);
    },
    async all(sql, params = []) {
      return rawDb.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      const info = rawDb.prepare(sql).run(...params);
      return { lastInsertRowid: Number(info.lastInsertRowid || 0), changes: Number(info.changes || 0) };
    },
    async exec(sql) {
      rawDb.exec(sql);
    },
    async transaction(fn) {
      rawDb.exec('BEGIN');
      try {
        const res = await fn(api);
        rawDb.exec('COMMIT');
        return res;
      } catch (err) {
        try { rawDb.exec('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      }
    },
    async close() {
      rawDb.close();
    }
  };
  return api;
}

function makePgExecutor(client) {
  return {
    dialect: 'postgres',
    async get(sql, params = []) {
      const res = await client.query(translateSqlToPostgres(sql), params);
      return res.rows[0];
    },
    async all(sql, params = []) {
      const res = await client.query(translateSqlToPostgres(sql), params);
      return res.rows;
    },
    async run(sql, params = []) {
      let pgSql = translateSqlToPostgres(sql).trim();
      const isInsert = /^\s*INSERT\b/i.test(pgSql) && !/\bRETURNING\b/i.test(pgSql);
      if (isInsert) pgSql = `${pgSql.replace(/;+$/, '')} RETURNING id`;
      const res = await client.query(pgSql, params);
      return {
        lastInsertRowid: res.rows?.[0]?.id ? Number(res.rows[0].id) : 0,
        changes: Number(res.rowCount || 0)
      };
    }
  };
}

function wrapPgPool(pool) {
  const base = makePgExecutor(pool);
  return {
    dialect: 'postgres',
    pool,
    ...base,
    async exec(sql) {
      await pool.query(sql);
    },
    async transaction(fn) {
      const client = await pool.connect();
      const tx = makePgExecutor(client);
      try {
        await client.query('BEGIN');
        const res = await fn(tx);
        await client.query('COMMIT');
        return res;
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    }
  };
}

async function seedDatabase(db) {
  const countRow = await db.get('SELECT COUNT(*) AS c FROM sites');
  if (Number(countRow?.c || 0) > 0) return;

  const now = Date.now();
  const hrsAgo = (h) => new Date(now - h * 3600000).toISOString();
  const hrsAhead = (h) => new Date(now + h * 3600000).toISOString();
  const daysAgo = (d) => new Date(now - d * 86400000).toISOString().slice(0, 10);
  const daysAhead = (d) => new Date(now + d * 86400000).toISOString().slice(0, 10);

  const defaultPass = process.env.ADMIN_PASSWORD || 'Farhan@2026';
  const passHash = hashPassword(defaultPass);

  await db.transaction(async (tx) => {
    const insUserSql = `
      INSERT INTO users (username, email, full_name, job_title, maxgroup, site_scope, password_hash, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `;
    await tx.run(insUserSql, ['admin', 'admin@farhan.corp', 'Farhan Karim', 'EAM & CAFM System Administrator', 'MAXADMIN', null, passHash]);
    await tx.run(insUserSql, ['planner', 'planner@farhan.corp', 'Nadia Al-Harbi', 'Senior Maintenance & Space Planner', 'PLANNER', null, passHash]);
    await tx.run(insUserSql, ['tech', 'tech@farhan.corp', 'Bilal Raza', 'Lead Mechanical & Reliability Tech', 'TECHNICIAN', 'JUBAIL-01', passHash]);
    await tx.run(insUserSql, ['storeroom', 'storeroom@farhan.corp', 'Tariq Mahmood', 'Materials & Procurement Lead', 'STOREROOM', null, passHash]);
    await tx.run(insUserSql, ['occupant', 'occupant@farhan.corp', 'Sarah Jenkins', 'Client Site Liaison · RIYADH-HQ', 'REQUESTER', 'RIYADH-HQ', passHash]);

    const insSiteSql = 'INSERT INTO sites (org_id, site_id, description, city, gl_prefix) VALUES (?, ?, ?, ?, ?)';
    await tx.run(insSiteSql, ['FARHAN-CORP', 'JUBAIL-01', 'Al-Jubail Industrial Utility & Process Complex', 'Jubail', '6100']);
    await tx.run(insSiteSql, ['FARHAN-CORP', 'RIYADH-HQ', 'Riyadh KAFD Corporate & Data Campus', 'Riyadh', '6400']);

    const insLocSql = `
      INSERT INTO locations (location_code, description, parent_id, type, site_id, status, floor_label, gl_account, area_sqm, capacity, occupied, is_bookable, map_x, map_y, map_w, map_h)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insLocSql, ['SITE-IND-01', 'Al-Jubail Complex Root', null, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-PLT', 18500, 120, 74, 0, 0, 0, 0, 0]);
    await tx.run(insLocSql, ['UTIL-PLANT', 'Central Utilities & Chiller Plant', 1, 'SYSTEM', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-UTL', 4200, 24, 14, 0, 0, 0, 0, 0]);
    await tx.run(insLocSql, ['BAY-CHW-01', 'Chiller Bay #1 (1200T Centrifugal)', 2, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-HVAC', 1200, 8, 5, 0, 40, 40, 280, 200]);
    await tx.run(insLocSql, ['BAY-BOIL-02', 'Steam Boiler & Deaerator Skid', 2, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-STM', 950, 6, 3, 0, 340, 40, 260, 200]);
    await tx.run(insLocSql, ['PWR-SUB-A', 'Main 33kV Substation & Switchyard', 1, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6200-ELEC', 1400, 10, 4, 0, 620, 40, 240, 200]);
    await tx.run(insLocSql, ['LINE-COMP-01', 'Process Gas Compression Train #1', 1, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6300-ROT', 2800, 16, 11, 0, 40, 265, 560, 210]);
    await tx.run(insLocSql, ['STR-MAIN-01', 'Central Spare Parts Storeroom A', 1, 'STOREROOM', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-INV', 850, 12, 6, 0, 620, 265, 240, 210]);

    await tx.run(insLocSql, ['SITE-RYD-01', 'Riyadh Corporate Campus Root', null, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-FAC', 9200, 180, 132, 0, 0, 0, 0, 0]);
    await tx.run(insLocSql, ['RYD-12-EXEC', 'Operations Boardroom & Command Suite', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-EXC', 420, 28, 19, 1, 40, 40, 270, 200]);
    await tx.run(insLocSql, ['RYD-12-DC', 'Tier-3 Server & CRAC Cooling Hall', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-IT', 310, 8, 3, 0, 330, 40, 260, 200]);
    await tx.run(insLocSql, ['RYD-12-MECH', 'North Mechanical AHU & Riser Room', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-MEP', 240, 6, 2, 0, 610, 40, 250, 200]);
    await tx.run(insLocSql, ['RYD-12-WORK', 'Engineering & Operations Open Floor', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-OPS', 1650, 96, 78, 1, 40, 265, 820, 210]);

    const insLeaseSql = `
      INSERT INTO leases (lease_num, site_id, landlord, contract_title, area_sqm, monthly_rent, escalation_pct, start_date, end_date, notice_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insLeaseSql, ['LSE-JUB-01', 'JUBAIL-01', 'Royal Commission Industrial Properties', 'Jubail Plot 42 Utility Complex Ground Lease', 18500, 42500, 2.5, daysAgo(620), daysAhead(475), daysAhead(110), 'ACTIVE']);
    await tx.run(insLeaseSql, ['LSE-RYD-12', 'RIYADH-HQ', 'KAFD Development & Management Co.', 'Tower 4 Level 12 & Data Hall Corporate Lease', 9200, 88000, 4.0, daysAgo(300), daysAhead(65), daysAhead(15), 'NOTICE_WINDOW']);

    const insResSql = `
      INSERT INTO reservations (res_num, site_id, location_id, title, reserved_by, res_date, start_time, end_time, attendees, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insResSql, ['RES-5001', 'RIYADH-HQ', 9, 'Q4 Portfolio & Reliability Review', 'Farhan Karim', daysAhead(0), '10:00', '11:30', 14, 'CONFIRMED', hrsAgo(4)]);
    await tx.run(insResSql, ['RES-5002', 'RIYADH-HQ', 12, 'Engineering Hot-Desk Pod B', 'Sarah Jenkins', daysAhead(0), '09:00', '17:00', 1, 'CHECKED_IN', hrsAgo(3)]);

    const insFcSql = 'INSERT INTO failure_codes (failure_class, problem_code, cause_code, remedy_code, description) VALUES (?, ?, ?, ?, ?)';
    await tx.run(insFcSql, ['ROTATING', 'VIBRATION', 'BEARING-WEAR', 'REPLACE-BRG', 'High radial vibration caused by rolling-element bearing spalling']);
    await tx.run(insFcSql, ['ROTATING', 'SEAL-LEAK', 'MECH-SEAL', 'REBUILD-SEAL', 'Process fluid weeping past mechanical shaft seal face']);
    await tx.run(insFcSql, ['HVAC', 'HI-HEAD-P', 'FOULED-TUBE', 'DESCALE-COND', 'High condenser head pressure due to scale fouling']);
    await tx.run(insFcSql, ['ELECTRICAL', 'HOTSPOT', 'LOOSE-LUG', 'TORQUE-TERM', 'Infrared hotspot from loose busbar termination']);
    await tx.run(insFcSql, ['VALVES', 'PASSING', 'SEAT-EROSION', 'LAP-VALVE', 'Control valve passing when commanded closed']);

    const insSlaSql = 'INSERT INTO sla_rules (sla_num, description, priority, response_hrs, resolve_hrs, escalation_group) VALUES (?, ?, ?, ?, ?, ?)';
    await tx.run(insSlaSql, ['SLA-CRIT-2H', 'Critical Safety / Production Outage (30m resp / 2h res)', 1, 0.5, 2.0, 'MAXADMIN']);
    await tx.run(insSlaSql, ['SLA-HIGH-8H', 'High Operational Impact (1h resp / 8h res)', 2, 1.0, 8.0, 'PLANNER']);
    await tx.run(insSlaSql, ['SLA-MED-24H', 'Standard Facility / Preventive (4h resp / 24h res)', 3, 4.0, 24.0, 'PLANNER']);

    const insAssetSql = `
      INSERT INTO assets (asset_num, description, parent_asset_id, location_id, site_id, asset_type, manufacturer, model, serial_num, status, priority, health_score, failure_class, gl_account, purchase_price, ytd_cost, install_date, specs_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insAssetSql, ['AST-1000', 'Centrifugal Chiller Train #1 (1200 Ton)', null, 3, 'JUBAIL-01', 'CHILLER', 'Trane', 'CVHF-1200', 'TRN-2021-8801', 'OPERATING', 1, 68, 'HVAC', '6100-HVAC', 420000, 14850, '2021-04-12', '{"Capacity":"1200 TR","Voltage":"4160V"}']);
    await tx.run(insAssetSql, ['AST-1001', 'Chiller #1 Compressor Drive Motor (900kW)', 1, 3, 'JUBAIL-01', 'MOTOR', 'Siemens', 'SIMOTICS HV 900', 'SIE-2021-4412', 'OPERATING', 1, 58, 'ROTATING', '6100-HVAC', 95000, 6200, '2021-04-12', '{"Power":"900 kW","RPM":"3580"}']);
    await tx.run(insAssetSql, ['AST-1002', 'Chilled Water Primary Pump P-101A', 1, 3, 'JUBAIL-01', 'PUMP', 'Flowserve', 'Durco Mark 3', 'FLS-2022-1190', 'OPERATING', 2, 84, 'ROTATING', '6100-HVAC', 28000, 1950, '2022-01-20', '{"Flow":"450 m3/h"}']);
    await tx.run(insAssetSql, ['AST-1003', 'Process Gas Compressor K-201', null, 6, 'JUBAIL-01', 'COMPRESSOR', 'Atlas Copco', 'ZH-7000', 'ATC-2020-3309', 'OPERATING', 1, 88, 'ROTATING', '6300-ROT', 680000, 9400, '2020-09-05', '{"Stages":"3","Bar":"28"}']);
    await tx.run(insAssetSql, ['AST-1004', '33kV Main Switchgear Lineup SWG-A', null, 5, 'JUBAIL-01', 'SWITCHGEAR', 'ABB', 'UniGear ZS2', 'ABB-2019-7710', 'OPERATING', 1, 94, 'ELECTRICAL', '6200-ELEC', 510000, 2200, '2019-11-15', '{"Voltage":"33 kV"}']);
    await tx.run(insAssetSql, ['AST-1005', 'Package Water-Tube Steam Boiler BLR-02', null, 4, 'JUBAIL-01', 'BOILER', 'Cleaver-Brooks', 'CBEX-800', 'CLB-2021-5520', 'NOT READY', 1, 44, 'VALVES', '6100-STM', 310000, 11350, '2021-07-02', '{"Steam":"12 TPH"}']);
    await tx.run(insAssetSql, ['AST-2001', 'Riyadh Rooftop VRF Chiller Plant #1', null, 11, 'RIYADH-HQ', 'CHILLER', 'Carrier', '30XA-0352', 'CAR-2023-9901', 'OPERATING', 1, 91, 'HVAC', '6400-MEP', 185000, 1400, '2023-02-18', '{"Capacity":"350 TR"}']);
    await tx.run(insAssetSql, ['AST-2002', 'Tier-3 Data Hall Precision CRAC Unit A', null, 10, 'RIYADH-HQ', 'CRAC', 'Vertiv', 'Liebert DS 105', 'VRT-2023-4421', 'OPERATING', 1, 79, 'HVAC', '6400-IT', 76000, 3100, '2023-05-11', '{"Cooling":"105 kW"}']);
    await tx.run(insAssetSql, ['AST-2003', 'Operations Boardroom Dedicated FAHU-12', null, 9, 'RIYADH-HQ', 'AHU', 'York', 'YMA-400', 'YRK-2023-1022', 'OPERATING', 2, 74, 'HVAC', '6400-EXC', 42000, 900, '2023-03-04', '{"Airflow":"6500 CFM"}']);

    const insMeterSql = 'INSERT INTO asset_meters (asset_id, meter_name, meter_type, unit, last_reading, warning_threshold, critical_threshold, last_read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    await tx.run(insMeterSql, [1, 'RUNHRS', 'CONTINUOUS', 'hrs', 14820, 15000, 16000, hrsAgo(2)]);
    await tx.run(insMeterSql, [2, 'VIBRATION', 'GAUGE', 'mm/s', 6.4, 4.5, 7.1, hrsAgo(1)]);
    await tx.run(insMeterSql, [4, 'TEMP_DISCH', 'GAUGE', '°C', 112, 120, 135, hrsAgo(3)]);
    await tx.run(insMeterSql, [8, 'SUPPLY_TEMP', 'GAUGE', '°C', 17.8, 17.0, 20.0, hrsAgo(1)]);

    const insItemSql = 'INSERT INTO item_master (item_num, description, commodity_group, issue_unit, storeroom_location_id, bin_num, cur_bal, min_level, reorder_qty, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    await tx.run(insItemSql, ['ITM-BRG-6318', 'SKF 6318-2Z/C3 Deep Groove Ball Bearing', 'BEARINGS', 'EA', 7, 'B-04-02', 2, 4, 8, 485]);
    await tx.run(insItemSql, ['ITM-SEAL-220', 'John Crane Type 2100 Mechanical Seal 65mm', 'SEALS', 'EA', 7, 'S-01-05', 3, 2, 4, 1240]);
    await tx.run(insItemSql, ['ITM-FLT-HEP', 'AHU Bag Filter F7 (592x592x600mm)', 'FILTERS', 'EA', 7, 'F-03-01', 18, 8, 24, 65]);
    await tx.run(insItemSql, ['ITM-OIL-626', 'Mobil SHC 626 Synthetic Gear Oil (20L)', 'LUBRICANTS', 'PAIL', 7, 'L-02-01', 3, 4, 6, 340]);
    await tx.run(insItemSql, ['ITM-VLV-3IN', 'Fisher 3" High-Temp Steam Isolation Kit', 'VALVES', 'KIT', 7, 'V-01-03', 1, 2, 3, 890]);

    await tx.run('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)', [2, 1, 2, 'DE & NDE rotor bearings']);
    await tx.run('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)', [3, 2, 1, 'Wet end shaft seal']);
    await tx.run('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)', [4, 4, 2, 'Gearbox flush charge']);

    const insJpSql = 'INSERT INTO job_plans (jp_num, description, work_type, est_duration_hrs, tasks_json, planned_labor_json, planned_materials_json) VALUES (?, ?, ?, ?, ?, ?, ?)';
    await tx.run(insJpSql, [
      'JP-MOTOR-BRG', 'HV Motor Bearing Replacement & Laser Alignment', 'CM', 4.5,
      JSON.stringify([
        { seq: 10, description: 'Apply LOTO isolation & zero-energy verification on 4.16kV feeder', craft: 'ELEC', est_hrs: 0.5 },
        { seq: 20, description: 'Decouple motor, extract worn SKF 6318 bearings & induction-heat new set', craft: 'MECH', est_hrs: 2.5 },
        { seq: 30, description: 'Perform laser shaft alignment (< 0.05 mm offset) & record baseline vibration', craft: 'REL', est_hrs: 1.5 }
      ]),
      JSON.stringify([{ craft: 'ELEC', hrs: 0.5, rate: 95 }, { craft: 'MECH', hrs: 2.5, rate: 85 }, { craft: 'REL', hrs: 1.5, rate: 105 }]),
      JSON.stringify([{ item_id: 1, qty: 2 }, { item_id: 4, qty: 1 }])
    ]);
    await tx.run(insJpSql, [
      'JP-CHILLER-PM', 'Centrifugal Chiller 90-Day Tube & Oil Analysis PM', 'PM', 6.0,
      JSON.stringify([
        { seq: 10, description: 'Inspect condenser approach delta-T and perform rotary tube brushing', craft: 'HVAC', est_hrs: 4.0 },
        { seq: 20, description: 'Draw compressor oil sample and inspect purge unit operation', craft: 'MECH', est_hrs: 2.0 }
      ]),
      JSON.stringify([{ craft: 'HVAC', hrs: 4.0, rate: 90 }, { craft: 'MECH', hrs: 2.0, rate: 85 }]),
      JSON.stringify([])
    ]);

    const insPmSql = 'INSERT INTO pm_schedules (pm_num, description, asset_id, location_id, site_id, jp_id, frequency, freq_unit, next_due_date, priority, lead_craft, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    await tx.run(insPmSql, ['PM-2001', '90-Day Chiller #1 Condenser & Oil PM', 1, 3, 'JUBAIL-01', 2, 90, 'DAYS', daysAgo(2), 2, 'HVAC', 'ACTIVE']);
    await tx.run(insPmSql, ['PM-2002', '30-Day Riyadh CRAC Unit A Filter & Coil Check', 8, 10, 'RIYADH-HQ', 2, 30, 'DAYS', daysAhead(3), 2, 'HVAC', 'ACTIVE']);

    await tx.run('INSERT INTO routes (route_num, description, site_id, jp_id, lead_craft, status) VALUES (?, ?, ?, ?, ?, ?)', [
      'RTE-JUB-MECH', 'Jubail Plant Daily Vibration & Thermography Patrol', 'JUBAIL-01', null, 'REL', 'ACTIVE'
    ]);
    const insStopSql = 'INSERT INTO route_stops (route_id, stop_seq, location_id, asset_id, description) VALUES (?, ?, ?, ?, ?)';
    await tx.run(insStopSql, [1, 10, 3, 1, 'Check Chiller #1 evaporator/condenser approach temps']);
    await tx.run(insStopSql, [1, 20, 3, 2, 'Measure 900kW Motor DE/NDE RMS velocity (< 4.5 mm/s)']);
    await tx.run(insStopSql, [1, 30, 5, 5, 'IR scan 33kV Switchgear SWG-A rear cable terminations']);
    await tx.run(insStopSql, [1, 40, 6, 4, 'Check Compressor K-201 interstage pressures & oil sightglass']);

    const insWoSql = `
      INSERT INTO work_orders (
        wo_num, description, long_description, work_type, status, priority, site_id,
        asset_id, location_id, jp_id, pm_id, lead_craft, assigned_tech, supervisor, reported_by, gl_account,
        target_start, target_finish, est_labor_hrs, est_labor_cost, est_mat_cost,
        act_labor_hrs, act_labor_cost, act_mat_cost, failure_class, problem_code, cause_code, remedy_code,
        loto_required, loto_verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insWoSql, ['WO-4001', '900kW Chiller Motor DE Bearing High Vibration (6.4 mm/s)', 'Execute LOTO and replace SKF 6318 bearings.', 'CM', 'INPRG', 1, 'JUBAIL-01', 2, 3, 1, null, 'MECH', 'Bilal Raza', 'Farhan Karim', 'Reliability Team', '6100-HVAC', daysAhead(0), daysAhead(1), 4.0, 382.5, 1310, 2.5, 212.5, 485, 'ROTATING', 'VIBRATION', 'BEARING-WEAR', 'REPLACE-BRG', 1, 1, hrsAgo(14)]);
    await tx.run(insWoSql, ['WO-4002', 'Steam Boiler BLR-02 Main Isolation Valve Passing', 'Boiler 800HP taken to NOT READY due to 3" steam valve passing.', 'EM', 'WMATL', 1, 'JUBAIL-01', 6, 4, null, null, 'MECH', 'Tariq Mahmood', 'Farhan Karim', 'Shift Supervisor', '6100-STM', daysAhead(0), daysAhead(2), 5.0, 425, 890, 0, 0, 0, 'VALVES', 'PASSING', 'SEAT-EROSION', null, 1, 0, hrsAgo(28)]);
    await tx.run(insWoSql, ['WO-4003', 'Chiller #1 Condenser Fouling Approach Temp > 3.5°C', 'Schedule rotary tube brushing.', 'PM', 'APPR', 2, 'JUBAIL-01', 1, 3, 2, 1, 'HVAC', 'Sami Al-Harbi', 'Farhan Karim', 'PM Batch Gen', '6100-HVAC', daysAhead(1), daysAhead(3), 6.0, 520, 0, 0, 0, 0, 'HVAC', 'HI-HEAD-P', null, null, 1, 0, hrsAgo(6)]);
    await tx.run(insWoSql, ['WO-4004', 'Pump P-101A Mechanical Seal Weeping', 'Minor condensate drip at John Crane seal gland.', 'CM', 'WAPPR', 3, 'JUBAIL-01', 3, 3, null, null, 'MECH', 'Unassigned', 'Farhan Karim', 'Plant Operator', '6100-HVAC', daysAhead(2), daysAhead(4), 3.5, 297.5, 1240, 0, 0, 0, 'ROTATING', 'SEAL-LEAK', null, null, 1, 0, hrsAgo(4)]);
    await tx.run(insWoSql, ['WO-4005', 'Switchgear SWG-A Busbar Torque & IR Check', 'Completed scheduled thermography inspection.', 'PM', 'COMP', 2, 'JUBAIL-01', 5, 5, null, null, 'ELEC', 'Sami Al-Harbi', 'Farhan Karim', 'PM Batch Gen', '6200-ELEC', daysAgo(3), daysAgo(2), 3.0, 285, 0, 3.0, 285, 0, 'ELECTRICAL', 'HOTSPOT', 'LOOSE-LUG', 'TORQUE-TERM', 1, 1, hrsAgo(110)]);
    await tx.run(insWoSql, ['WO-4006', 'Riyadh Tier-3 CRAC Unit A Supply Temp Drift (17.8°C)', 'Inspect 3-way modulating actuator in Riyadh Level 12.', 'CM', 'APPR', 1, 'RIYADH-HQ', 8, 10, null, null, 'HVAC', 'Bilal Raza', 'Nadia Al-Harbi', 'BMS Alert', '6400-IT', daysAhead(1), daysAhead(2), 3.0, 285, 0, 0, 0, 0, 'HVAC', null, null, null, 0, 0, hrsAgo(3)]);

    const insSrSql = `
      INSERT INTO service_requests (sr_num, description, long_description, status, priority, site_id, location_id, asset_id, reported_by, affected_person, sla_num, target_response, target_resolve, linked_wo_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await tx.run(insSrSql, ['SR-7001', 'Operations Boardroom AC blowing warm air before shift handover', 'Room temperature reached 26.5°C in RYD-12-EXEC.', 'NEW', 1, 'RIYADH-HQ', 9, 9, 'Sarah Jenkins', 'Shift Operations', 'SLA-CRIT-2H', hrsAhead(0.4), hrsAhead(1.8), null, hrsAgo(0.3)]);
    await tx.run(insSrSql, ['SR-7002', 'Open Floor Row 4 lighting dimming module flickering', 'DALI zone B4 flickering in RYD-12-WORK.', 'QUEUED', 3, 'RIYADH-HQ', 12, null, 'Sarah Jenkins', 'Engineering Team', 'SLA-MED-24H', hrsAhead(3), hrsAhead(22), null, hrsAgo(2)]);
    await tx.run(insSrSql, ['SR-7003', 'Vibration & abnormal hum near Chiller Bay #1 walkway', 'Operator reported audible vibration near AST-1001.', 'INPROG', 1, 'JUBAIL-01', 3, 2, 'Shift Operator', 'Plant Operations', 'SLA-CRIT-2H', hrsAgo(13), hrsAgo(11), 1, hrsAgo(14)]);

    const insTaskSql = 'INSERT INTO wo_tasks (wo_id, task_seq, description, craft, est_hrs, status) VALUES (?, ?, ?, ?, ?, ?)';
    await tx.run(insTaskSql, [1, 10, 'Apply LOTO isolation on 4.16kV feeder breaker', 'ELEC', 0.5, 'COMP']);
    await tx.run(insTaskSql, [1, 20, 'Replace DE/NDE SKF 6318-2Z/C3 bearings', 'MECH', 2.0, 'INPRG']);
    await tx.run(insTaskSql, [1, 30, 'Restore breaker and verify RMS vibration < 2.8 mm/s', 'REL', 1.5, 'WAPPR']);

    await tx.run('INSERT INTO wo_labor_actuals (wo_id, craft, technician, regular_hrs, hourly_rate, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?, ?)', [1, 'MECH', 'Bilal Raza', 2.5, 85, 212.5, daysAgo(0)]);
    await tx.run('INSERT INTO wo_material_actuals (wo_id, item_id, quantity, unit_cost, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?)', [1, 1, 1, 485, 485, daysAgo(0)]);
    await tx.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [1, 'Farhan Karim', 'APPR -> INPRG', 'LOTO verified on 4.16kV feeder.', hrsAgo(8)]);
    await tx.run('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)', [1, 'Bilal Raza', 'MATUSETRANS', 'Issued 1x ITM-BRG-6318 ($485) from STR-MAIN-01.', hrsAgo(3)]);

    const insPoSql = 'INSERT INTO purchase_orders (po_num, vendor_name, vendor_code, status, site_id, storeroom_id, order_date, required_date, total_cost, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    await tx.run(insPoSql, ['PO-9001', 'SKF Industrial Bearings Arabia', 'VND-SKF', 'APPR', 'JUBAIL-01', 7, daysAgo(2), daysAhead(3), 4270, 'Replenish low-stock 6318 bearings and Mobil SHC 626 oil']);
    await tx.run(insPoSql, ['PO-9002', 'Emerson Process Valves', 'VND-EMR', 'WAPPR', 'JUBAIL-01', 7, daysAgo(1), daysAhead(4), 1780, 'Emergency Fisher valve rebuild kits for Boiler BLR-02']);
    await tx.run('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 1, ?, ?, 0, ?, ?)', [1, 1, 6, 485, 2910]);
    await tx.run('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 2, ?, ?, 0, ?, ?)', [1, 4, 4, 340, 1360]);
    await tx.run('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 1, ?, ?, 0, ?, ?)', [2, 5, 2, 890, 1780]);
  });
}

async function ensureMigrations(db) {
  if (db.dialect === 'postgres') {
    await db.exec("ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';");
    await db.exec('ALTER TABLE users ADD COLUMN IF NOT EXISTS external_sub TEXT;');
  } else {
    const cols = (await db.all('PRAGMA table_info(users)')).map((c) => c.name);
    if (!cols.includes('auth_provider')) {
      await db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local';");
    }
    if (!cols.includes('external_sub')) {
      await db.exec('ALTER TABLE users ADD COLUMN external_sub TEXT;');
    }
  }

  const ssoCount = await db.get('SELECT COUNT(*) AS c FROM sso_configs');
  if (Number(ssoCount?.c || 0) === 0) {
    await db.run(
      'INSERT INTO sso_configs (provider, display_name, issuer_url, tenant_id, client_id, client_secret, redirect_uri, default_maxgroup, enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        'entra_id',
        'Microsoft Entra ID (OIDC)',
        process.env.OIDC_ISSUER || '',
        process.env.ENTRA_TENANT_ID || '',
        process.env.OIDC_CLIENT_ID || '',
        process.env.OIDC_CLIENT_SECRET || '',
        process.env.OIDC_REDIRECT_URI || '',
        'REQUESTER',
        process.env.OIDC_CLIENT_ID ? 1 : 0,
        new Date().toISOString()
      ]
    );
  }
}

const MIDSIZE_COMPANY_USERS = [
  // Maintenance Leadership & System Administrators (MAXADMIN)
  ['ops.dir', 'ops.dir@farhan.corp', 'Khalid Al-Mansoor', 'Director of Maintenance Operations', 'MAXADMIN', null],
  ['hse.mgr', 'hse.mgr@farhan.corp', 'Tariq Al-Zahrani', 'HSE & LOTO Compliance Manager', 'MAXADMIN', null],
  ['contract.dir', 'contract.dir@farhan.corp', 'Reem Al-Saud', 'O&M Contracts & SLA Director', 'MAXADMIN', null],

  // Maintenance Planners, Site Supervisors & Reliability Engineers (PLANNER)
  ['supv.mech', 'supv.mech@farhan.corp', 'Faisal Al-Ghamdi', 'Mechanical Maintenance Supervisor · JUBAIL-01', 'PLANNER', 'JUBAIL-01'],
  ['supv.mep', 'supv.mep@farhan.corp', 'Layla Al-Otaibi', 'HVAC & MEP Site Supervisor · RIYADH-HQ', 'PLANNER', 'RIYADH-HQ'],
  ['rel.eng', 'rel.eng@farhan.corp', 'Omar Hassan', 'Reliability & Vibration Engineer', 'PLANNER', null],
  ['turnaround', 'turnaround@farhan.corp', 'Youssef Nasser', 'Shutdown & Preventive Maint. Lead', 'PLANNER', 'JUBAIL-01'],
  ['qa.insp', 'qa.insp@farhan.corp', 'Majid Al-Enazi', 'QA/QC Maintenance Inspector', 'PLANNER', null],

  // Field Maintenance Technicians & Trade Specialists (TECHNICIAN)
  ['tech.hvac', 'tech.hvac@farhan.corp', 'Sami Al-Harbi', 'Senior Chiller & HVAC Technician', 'TECHNICIAN', 'JUBAIL-01'],
  ['tech.elec', 'tech.elec@farhan.corp', 'Ahmed Al-Qahtani', 'MV/LV Electrical & Switchgear Tech', 'TECHNICIAN', 'JUBAIL-01'],
  ['tech.boiler', 'tech.boiler@farhan.corp', 'Mansoor Ali', 'Boiler, Steam & Pipefitting Tech', 'TECHNICIAN', 'JUBAIL-01'],
  ['tech.weld', 'tech.weld@farhan.corp', 'Adel Al-Sharif', 'Fabrication & Mechanical Fitter', 'TECHNICIAN', 'JUBAIL-01'],
  ['tech.crac', 'tech.crac@farhan.corp', 'Hassan Al-Mutairi', 'Precision CRAC & Chilled Water Tech', 'TECHNICIAN', 'RIYADH-HQ'],
  ['tech.bms', 'tech.bms@farhan.corp', 'Kareem Darwish', 'BMS, Controls & Instrumentation Tech', 'TECHNICIAN', 'RIYADH-HQ'],
  ['tech.gen', 'tech.gen@farhan.corp', 'Waleed Al-Harthy', 'Standby Generator & UPS Technician', 'TECHNICIAN', 'RIYADH-HQ'],

  // MRO Spare Parts Storeroom, Tool Crib & Procurement (STOREROOM)
  ['buyer.parts', 'buyer.parts@farhan.corp', 'Huda Al-Dosari', 'MRO Spare Parts Buyer', 'STOREROOM', null],
  ['clerk.tool', 'clerk.tool@farhan.corp', 'Ziad Al-Shammari', 'Jubail Tool Crib & Material Clerk', 'STOREROOM', 'JUBAIL-01'],

  // Control Room Operators, Watch Leads & PTW Coordinators (REQUESTER)
  ['ops.control', 'ops.control@farhan.corp', 'Fahad Al-Dossary', 'Plant Control Room Operator', 'REQUESTER', 'JUBAIL-01'],
  ['shift.lead', 'shift.lead@farhan.corp', 'Nasser Al-Ajmi', 'Night Shift Maintenance Watch Lead', 'REQUESTER', 'JUBAIL-01'],
  ['client.ryd', 'client.ryd@farhan.corp', 'Rania Khoury', 'Client Facility Representative · RIYADH-HQ', 'REQUESTER', 'RIYADH-HQ'],
  ['safety.off', 'safety.off@farhan.corp', 'Amal Al-Farsi', 'Site Permit-to-Work (PTW) Coordinator', 'REQUESTER', 'RIYADH-HQ']
];

const OBSOLETE_DEMO_USERNAMES = [
  'vp.ops', 'it.admin', 'hse.director', 'fm.jubail', 'fm.riyadh', 'proj.lead',
  'tech.riyadh', 'tech.plumb', 'buyer.corp', 'clerk.jubail',
  'hr.coord', 'fin.lead', 'it.support', 'ops.shift', 'reception'
];

async function ensureCompanyDirectory(db) {
  const defaultPass = process.env.ADMIN_PASSWORD || 'Farhan@2026';
  const passHash = hashPassword(defaultPass);

  // Clean up any legacy office/hospitality demo usernames from prior local seeds
  for (const oldUser of OBSOLETE_DEMO_USERNAMES) {
    await db.run('DELETE FROM users WHERE LOWER(username) = ?', [oldUser]);
  }
  await db.run("UPDATE users SET job_title = 'Client Site Liaison · RIYADH-HQ' WHERE username = 'occupant'");
  await db.run("UPDATE locations SET description = 'Operations Boardroom & Command Suite' WHERE location_code = 'RYD-12-EXEC'");
  await db.run("UPDATE assets SET description = 'Operations Boardroom Dedicated FAHU-12' WHERE asset_num = 'AST-2003'");

  const existing = new Set((await db.all('SELECT LOWER(username) AS u FROM users')).map((r) => r.u));
  const missing = MIDSIZE_COMPANY_USERS.filter(([u]) => !existing.has(u));
  if (!missing.length) return;

  await db.transaction(async (tx) => {
    const sql = `
      INSERT INTO users (username, email, full_name, job_title, maxgroup, site_scope, password_hash, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `;
    for (const [username, email, fullName, jobTitle, maxgroup, siteScope] of missing) {
      await tx.run(sql, [username, email, fullName, jobTitle, maxgroup, siteScope, passHash]);
    }
  });
}

async function createDatabase(target = process.env.DATABASE_URL || DEFAULT_DB_PATH) {
  const isPg = typeof target === 'string' && /^postgres(ql)?:\/\//i.test(target);
  let db;
  if (isPg) {
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: target,
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : undefined
    });
    db = wrapPgPool(pool);
  } else {
    const dbPath = typeof target === 'string' ? target : DEFAULT_DB_PATH;
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    }
    const raw = new DatabaseSync(dbPath);
    if (dbPath !== ':memory:') raw.exec('PRAGMA journal_mode = WAL;');
    db = wrapSqliteConnection(raw);
  }

  await db.exec(getSchemaDdl(db.dialect));
  await ensureMigrations(db);
  await seedDatabase(db);
  await ensureCompanyDirectory(db);
  return db;
}

module.exports = { createDatabase, translateSqlToPostgres };

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');

const isServerless = Boolean(process.env.VERCEL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DEFAULT_DB_PATH = isServerless
  ? path.join(os.tmpdir(), 'farhan_maximo_v3.db')
  : path.join(__dirname, '..', 'data', 'farhan_maximo_v3.db');

function initSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      job_title TEXT NOT NULL,
      maxgroup TEXT NOT NULL DEFAULT 'REQUESTER',
      site_scope TEXT,
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      org_id TEXT NOT NULL DEFAULT 'FARHAN-CORP',
      site_id TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      city TEXT NOT NULL,
      gl_prefix TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lease_num TEXT NOT NULL UNIQUE,
      site_id TEXT NOT NULL,
      landlord TEXT NOT NULL,
      contract_title TEXT NOT NULL,
      area_sqm INTEGER NOT NULL DEFAULT 0,
      monthly_rent REAL NOT NULL DEFAULT 0,
      escalation_pct REAL NOT NULL DEFAULT 3.0,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      notice_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      failure_class TEXT NOT NULL,
      problem_code TEXT NOT NULL,
      cause_code TEXT NOT NULL,
      remedy_code TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sla_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sla_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      priority INTEGER NOT NULL,
      response_hrs REAL NOT NULL,
      resolve_hrs REAL NOT NULL,
      escalation_group TEXT NOT NULL DEFAULT 'PLANNER'
    );

    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      purchase_price REAL NOT NULL DEFAULT 0,
      ytd_cost REAL NOT NULL DEFAULT 0,
      install_date TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS asset_meters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      meter_name TEXT NOT NULL,
      meter_type TEXT NOT NULL DEFAULT 'CONTINUOUS',
      unit TEXT NOT NULL,
      last_reading REAL NOT NULL DEFAULT 0,
      warning_threshold REAL,
      critical_threshold REAL,
      last_read_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meter_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meter_id INTEGER NOT NULL REFERENCES asset_meters(id) ON DELETE CASCADE,
      reading_value REAL NOT NULL,
      delta_value REAL NOT NULL DEFAULT 0,
      inspector TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS item_master (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      commodity_group TEXT NOT NULL,
      issue_unit TEXT NOT NULL DEFAULT 'EA',
      storeroom_location_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
      bin_num TEXT NOT NULL DEFAULT 'A-01',
      cur_bal INTEGER NOT NULL DEFAULT 0 CHECK (cur_bal >= 0),
      min_level INTEGER NOT NULL DEFAULT 4,
      reorder_qty INTEGER NOT NULL DEFAULT 10,
      unit_cost REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS asset_spare_parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE CASCADE,
      qty_required INTEGER NOT NULL DEFAULT 1,
      remarks TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS job_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jp_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      work_type TEXT NOT NULL DEFAULT 'PM',
      est_duration_hrs REAL NOT NULL DEFAULT 2.0,
      tasks_json TEXT NOT NULL DEFAULT '[]',
      planned_labor_json TEXT NOT NULL DEFAULT '[]',
      planned_materials_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS pm_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pm_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      jp_id INTEGER REFERENCES job_plans(id) ON DELETE SET NULL,
      frequency INTEGER NOT NULL DEFAULT 30,
      freq_unit TEXT NOT NULL DEFAULT 'DAYS',
      meter_name TEXT,
      meter_interval REAL,
      next_due_date TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 3,
      lead_craft TEXT NOT NULL DEFAULT 'MECH',
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_num TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      jp_id INTEGER REFERENCES job_plans(id) ON DELETE SET NULL,
      lead_craft TEXT NOT NULL DEFAULT 'REL',
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS route_stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
      stop_seq INTEGER NOT NULL,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      est_labor_hrs REAL NOT NULL DEFAULT 0,
      est_labor_cost REAL NOT NULL DEFAULT 0,
      est_mat_cost REAL NOT NULL DEFAULT 0,
      act_labor_hrs REAL NOT NULL DEFAULT 0,
      act_labor_cost REAL NOT NULL DEFAULT 0,
      act_mat_cost REAL NOT NULL DEFAULT 0,
      failure_class TEXT,
      problem_code TEXT,
      cause_code TEXT,
      remedy_code TEXT,
      loto_required INTEGER NOT NULL DEFAULT 0,
      loto_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      task_seq INTEGER NOT NULL,
      description TEXT NOT NULL,
      craft TEXT NOT NULL DEFAULT 'MECH',
      est_hrs REAL NOT NULL DEFAULT 1.0,
      status TEXT NOT NULL DEFAULT 'WAPPR'
    );

    CREATE TABLE IF NOT EXISTS wo_labor_actuals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      craft TEXT NOT NULL,
      technician TEXT NOT NULL,
      regular_hrs REAL NOT NULL,
      hourly_rate REAL NOT NULL,
      line_cost REAL NOT NULL,
      trans_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wo_material_actuals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE RESTRICT,
      quantity INTEGER NOT NULL,
      unit_cost REAL NOT NULL,
      line_cost REAL NOT NULL,
      trans_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_num TEXT NOT NULL UNIQUE,
      vendor_name TEXT NOT NULL,
      vendor_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'WAPPR',
      site_id TEXT NOT NULL DEFAULT 'JUBAIL-01',
      storeroom_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
      order_date TEXT NOT NULL,
      required_date TEXT NOT NULL,
      total_cost REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS po_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      line_num INTEGER NOT NULL,
      item_id INTEGER NOT NULL REFERENCES item_master(id) ON DELETE RESTRICT,
      order_qty INTEGER NOT NULL,
      received_qty INTEGER NOT NULL DEFAULT 0,
      unit_cost REAL NOT NULL,
      line_cost REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wo_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wo_id INTEGER NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      memo TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function seedDatabase(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM sites').get().c;
  if (count > 0) return;

  const now = Date.now();
  const hrsAgo = (h) => new Date(now - h * 3600000).toISOString();
  const hrsAhead = (h) => new Date(now + h * 3600000).toISOString();
  const daysAgo = (d) => new Date(now - d * 86400000).toISOString().slice(0, 10);
  const daysAhead = (d) => new Date(now + d * 86400000).toISOString().slice(0, 10);

  const defaultPass = process.env.ADMIN_PASSWORD || 'Maximo@2026';
  const passHash = hashPassword(defaultPass);

  db.exec('BEGIN');
  try {
    // Company Users
    const insUser = db.prepare(`
      INSERT INTO users (username, email, full_name, job_title, maxgroup, site_scope, password_hash, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insUser.run('admin', 'admin@farhan.corp', 'Farhan Karim', 'EAM & CAFM System Administrator', 'MAXADMIN', null, passHash);
    insUser.run('planner', 'planner@farhan.corp', 'Nadia Al-Harbi', 'Senior Maintenance & Space Planner', 'PLANNER', null, passHash);
    insUser.run('tech', 'tech@farhan.corp', 'Bilal Raza', 'Lead Mechanical & Reliability Tech', 'TECHNICIAN', 'JUBAIL-01', passHash);
    insUser.run('storeroom', 'storeroom@farhan.corp', 'Tariq Mahmood', 'Materials & Procurement Lead', 'STOREROOM', null, passHash);
    insUser.run('occupant', 'occupant@farhan.corp', 'Sarah Jenkins', 'Building Occupant · RIYADH-HQ', 'REQUESTER', 'RIYADH-HQ', passHash);

    // Sites
    const insSite = db.prepare('INSERT INTO sites (org_id, site_id, description, city, gl_prefix) VALUES (?, ?, ?, ?, ?)');
    insSite.run('FARHAN-CORP', 'JUBAIL-01', 'Al-Jubail Industrial Utility & Process Complex', 'Jubail', '6100');
    insSite.run('FARHAN-CORP', 'RIYADH-HQ', 'Riyadh KAFD Corporate & Data Campus', 'Riyadh', '6400');

    // Locations
    const insLoc = db.prepare(`
      INSERT INTO locations (location_code, description, parent_id, type, site_id, status, floor_label, gl_account, area_sqm, capacity, occupied, is_bookable, map_x, map_y, map_w, map_h)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insLoc.run('SITE-IND-01', 'Al-Jubail Complex Root', null, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-PLT', 18500, 120, 74, 0, 0, 0, 0, 0); // 1
    insLoc.run('UTIL-PLANT', 'Central Utilities & Chiller Plant', 1, 'SYSTEM', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-UTL', 4200, 24, 14, 0, 0, 0, 0, 0); // 2
    insLoc.run('BAY-CHW-01', 'Chiller Bay #1 (1200T Centrifugal)', 2, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-HVAC', 1200, 8, 5, 0, 40, 40, 280, 200); // 3
    insLoc.run('BAY-BOIL-02', 'Steam Boiler & Deaerator Skid', 2, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-STM', 950, 6, 3, 0, 340, 40, 260, 200); // 4
    insLoc.run('PWR-SUB-A', 'Main 33kV Substation & Switchyard', 1, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6200-ELEC', 1400, 10, 4, 0, 620, 40, 240, 200); // 5
    insLoc.run('LINE-COMP-01', 'Process Gas Compression Train #1', 1, 'OPERATING', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6300-ROT', 2800, 16, 11, 0, 40, 265, 560, 210); // 6
    insLoc.run('STR-MAIN-01', 'Central Spare Parts Storeroom A', 1, 'STOREROOM', 'JUBAIL-01', 'OPERATING', 'Plant Map', '6100-INV', 850, 12, 6, 0, 620, 265, 240, 210); // 7

    insLoc.run('SITE-RYD-01', 'Riyadh Corporate Campus Root', null, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-FAC', 9200, 180, 132, 0, 0, 0, 0, 0); // 8
    insLoc.run('RYD-12-EXEC', 'Executive Suite & Command Majlis', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-EXC', 420, 28, 19, 1, 40, 40, 270, 200); // 9 (bookable)
    insLoc.run('RYD-12-DC', 'Tier-3 Server & CRAC Cooling Hall', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-IT', 310, 8, 3, 0, 330, 40, 260, 200); // 10
    insLoc.run('RYD-12-MECH', 'North Mechanical AHU & Riser Room', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-MEP', 240, 6, 2, 0, 610, 40, 250, 200); // 11
    insLoc.run('RYD-12-WORK', 'Engineering & Operations Open Floor', 8, 'OPERATING', 'RIYADH-HQ', 'OPERATING', 'Level 12', '6400-OPS', 1650, 96, 78, 1, 40, 265, 820, 210); // 12 (bookable)

    // Real Estate Leases
    const insLease = db.prepare(`
      INSERT INTO leases (lease_num, site_id, landlord, contract_title, area_sqm, monthly_rent, escalation_pct, start_date, end_date, notice_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insLease.run('LSE-JUB-01', 'JUBAIL-01', 'Royal Commission Industrial Properties', 'Jubail Plot 42 Utility Complex Ground Lease', 18500, 42500, 2.5, daysAgo(620), daysAhead(475), daysAhead(110), 'ACTIVE');
    insLease.run('LSE-RYD-12', 'RIYADH-HQ', 'KAFD Development & Management Co.', 'Tower 4 Level 12 & Data Hall Corporate Lease', 9200, 88000, 4.0, daysAgo(300), daysAhead(65), daysAhead(15), 'NOTICE_WINDOW');

    // Room & Desk Reservations
    const insRes = db.prepare(`
      INSERT INTO reservations (res_num, site_id, location_id, title, reserved_by, res_date, start_time, end_time, attendees, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insRes.run('RES-5001', 'RIYADH-HQ', 9, 'Q4 Portfolio & Reliability Review', 'Farhan Karim', daysAhead(0), '10:00', '11:30', 14, 'CONFIRMED', hrsAgo(4));
    insRes.run('RES-5002', 'RIYADH-HQ', 12, 'Engineering Hot-Desk Pod B', 'Sarah Jenkins', daysAhead(0), '09:00', '17:00', 1, 'CHECKED_IN', hrsAgo(3));

    // Failure Codes & SLA Rules
    const insFc = db.prepare('INSERT INTO failure_codes (failure_class, problem_code, cause_code, remedy_code, description) VALUES (?, ?, ?, ?, ?)');
    insFc.run('ROTATING', 'VIBRATION', 'BEARING-WEAR', 'REPLACE-BRG', 'High radial vibration caused by rolling-element bearing spalling');
    insFc.run('ROTATING', 'SEAL-LEAK', 'MECH-SEAL', 'REBUILD-SEAL', 'Process fluid weeping past mechanical shaft seal face');
    insFc.run('HVAC', 'HI-HEAD-P', 'FOULED-TUBE', 'DESCALE-COND', 'High condenser head pressure due to scale fouling');
    insFc.run('ELECTRICAL', 'HOTSPOT', 'LOOSE-LUG', 'TORQUE-TERM', 'Infrared hotspot from loose busbar termination');
    insFc.run('VALVES', 'PASSING', 'SEAT-EROSION', 'LAP-VALVE', 'Control valve passing when commanded closed');

    const insSla = db.prepare('INSERT INTO sla_rules (sla_num, description, priority, response_hrs, resolve_hrs, escalation_group) VALUES (?, ?, ?, ?, ?, ?)');
    insSla.run('SLA-CRIT-2H', 'Critical Safety / Production Outage (30m resp / 2h res)', 1, 0.5, 2.0, 'MAXADMIN');
    insSla.run('SLA-HIGH-8H', 'High Operational Impact (1h resp / 8h res)', 2, 1.0, 8.0, 'PLANNER');
    insSla.run('SLA-MED-24H', 'Standard Facility / Preventive (4h resp / 24h res)', 3, 4.0, 24.0, 'PLANNER');

    // Assets
    const insAsset = db.prepare(`
      INSERT INTO assets (asset_num, description, parent_asset_id, location_id, site_id, asset_type, manufacturer, model, serial_num, status, priority, health_score, failure_class, gl_account, purchase_price, ytd_cost, install_date, specs_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAsset.run('AST-1000', 'Centrifugal Chiller Train #1 (1200 Ton)', null, 3, 'JUBAIL-01', 'CHILLER', 'Trane', 'CVHF-1200', 'TRN-2021-8801', 'OPERATING', 1, 68, 'HVAC', '6100-HVAC', 420000, 14850, '2021-04-12', '{"Capacity":"1200 TR","Voltage":"4160V"}');
    insAsset.run('AST-1001', 'Chiller #1 Compressor Drive Motor (900kW)', 1, 3, 'JUBAIL-01', 'MOTOR', 'Siemens', 'SIMOTICS HV 900', 'SIE-2021-4412', 'OPERATING', 1, 58, 'ROTATING', '6100-HVAC', 95000, 6200, '2021-04-12', '{"Power":"900 kW","RPM":"3580"}');
    insAsset.run('AST-1002', 'Primary Chilled Water Pump P-101A', null, 3, 'JUBAIL-01', 'PUMP', 'Sulzer', 'CPT 150-315', 'SLZ-2022-1190', 'OPERATING', 1, 74, 'ROTATING', '6100-HVAC', 38000, 3400, '2022-01-19', '{"Flow":"420 m3/h","Head":"48 m"}');
    insAsset.run('AST-1003', '33kV/4.16kV Step-Down Transformer TX-01', null, 5, 'JUBAIL-01', 'TRANSFORMER', 'ABB', 'Resibloc 15MVA', 'ABB-2020-7721', 'OPERATING', 1, 94, 'ELECTRICAL', '6200-ELEC', 310000, 2100, '2020-08-05', '{"Rating":"15 MVA"}');
    insAsset.run('AST-1004', 'Main 4.16kV Metal-Clad Switchgear SWG-A', null, 5, 'JUBAIL-01', 'SWITCHGEAR', 'Schneider Electric', 'Masterclad 40kA', 'SCH-2020-3302', 'OPERATING', 1, 89, 'ELECTRICAL', '6200-ELEC', 185000, 1750, '2020-08-05', '{"BusRating":"3000 A"}');
    insAsset.run('AST-1005', 'High-Pressure Steam Boiler BLR-02', null, 4, 'JUBAIL-01', 'BOILER', 'Cleaver-Brooks', 'CBEX Elite 800HP', 'CB-2021-9910', 'NOT READY', 1, 52, 'VALVES', '6100-STM', 275000, 11400, '2021-11-01', '{"Pressure":"17.2 bar"}');
    insAsset.run('AST-1006', 'Process Gas Screw Compressor C-201', null, 6, 'JUBAIL-01', 'COMPRESSOR', 'Atlas Copco', 'GA 315 VSD+', 'AC-2023-5520', 'OPERATING', 2, 86, 'ROTATING', '6300-ROT', 165000, 2900, '2023-02-14', '{"Flow":"52 m3/min"}');
    insAsset.run('AST-2001', 'Data Center Precision CRAC Unit A', null, 10, 'RIYADH-HQ', 'HVAC', 'Vertiv', 'Liebert DS 105kW', 'VRT-2024-1102', 'OPERATING', 1, 71, 'HVAC', '6400-IT', 68000, 2400, '2024-01-10', '{"Cooling":"105 kW"}');
    insAsset.run('AST-2002', 'North Mechanical Floor AHU-12', null, 11, 'RIYADH-HQ', 'HVAC', 'Carrier', '39HQ Aero', 'CRR-2023-4421', 'OPERATING', 2, 88, 'HVAC', '6400-MEP', 44000, 950, '2023-06-15', '{"CFM":"18000"}');

    // Meters
    const insMeter = db.prepare('INSERT INTO asset_meters (asset_id, meter_name, meter_type, unit, last_reading, warning_threshold, critical_threshold, last_read_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insMeter.run(1, 'RUNHRS', 'CONTINUOUS', 'hrs', 18420, 19000, 20000, hrsAgo(4));
    insMeter.run(2, 'VIBRATION', 'GAUGE', 'mm/s', 6.4, 4.5, 7.1, hrsAgo(2));
    insMeter.run(3, 'RUNHRS', 'CONTINUOUS', 'hrs', 11250, 12000, 13000, hrsAgo(6));
    insMeter.run(4, 'OIL-TEMP', 'GAUGE', '°C', 61.5, 75, 85, hrsAgo(1));
    insMeter.run(6, 'STEAM-PRESS', 'GAUGE', 'bar', 16.8, 17.5, 18.2, hrsAgo(8));
    insMeter.run(8, 'SUPPLY-TEMP', 'GAUGE', '°C', 17.8, 19.0, 21.0, hrsAgo(1));

    db.prepare('INSERT INTO meter_readings (meter_id, reading_value, delta_value, inspector, note, recorded_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      2, 6.4, 2.3, 'Bilal Raza', 'DE bearing vibration rising — monitor closely', hrsAgo(2)
    );

    // Inventory & BOM
    const insItem = db.prepare('INSERT INTO item_master (item_num, description, commodity_group, issue_unit, storeroom_location_id, bin_num, cur_bal, min_level, reorder_qty, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insItem.run('ITM-BRG-6318', 'SKF 6318-2Z/C3 Deep Groove Ball Bearing', 'BEARINGS', 'EA', 7, 'B-12-04', 3, 4, 6, 485);
    insItem.run('ITM-SEAL-2100', 'John Crane Type 2100 Mechanical Seal 65mm', 'SEALS', 'EA', 7, 'S-04-02', 5, 2, 4, 1240);
    insItem.run('ITM-FLT-AIR4', 'Atlas Copco Heavy-Duty Intake Filter Element', 'FILTERS', 'EA', 7, 'F-01-08', 14, 6, 12, 195);
    insItem.run('ITM-OIL-VG46', 'Mobil SHC 626 Synthetic Bearing Oil (20L)', 'LUBRICANTS', 'PAIL', 7, 'L-02-01', 2, 4, 8, 340);
    insItem.run('ITM-VLV-KIT8', 'Fisher 3" Control Valve Packing Rebuild Kit', 'VALVES', 'KIT', 7, 'V-08-03', 4, 2, 4, 890);
    insItem.run('ITM-MERV-14', 'MERV-14 High-Capacity Bag Filter 24x24x12', 'FILTERS', 'EA', 7, 'F-04-01', 18, 10, 12, 110);

    db.prepare('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)').run(2, 1, 2, 'DE & NDE bearings');
    db.prepare('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)').run(2, 4, 1, 'Bearing oil');
    db.prepare('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)').run(3, 2, 1, 'Mechanical seal');
    db.prepare('INSERT INTO asset_spare_parts (asset_id, item_id, qty_required, remarks) VALUES (?, ?, ?, ?)').run(6, 5, 1, 'Steam valve kit');

    // Job Plans, PMs, Routes
    const insJp = db.prepare('INSERT INTO job_plans (jp_num, description, work_type, est_duration_hrs, tasks_json, planned_labor_json, planned_materials_json) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insJp.run('JP-MOTOR-BRG', 'HV Motor Bearing Inspection, Vibration & Lubrication', 'PM', 4.0,
      JSON.stringify([
        { seq: 10, description: 'Apply LOTO isolation on 4.16kV feeder breaker & verify zero energy', craft: 'ELEC', est_hrs: 0.5 },
        { seq: 20, description: 'Inspect DE/NDE bearings, sample oil, and check shaft runout', craft: 'MECH', est_hrs: 2.0 },
        { seq: 30, description: 'Restore breaker and log RMS vibration spectrum', craft: 'REL', est_hrs: 1.5 }
      ]),
      JSON.stringify([{ craft: 'MECH', hrs: 2.0, rate: 85 }, { craft: 'ELEC', hrs: 0.5, rate: 95 }, { craft: 'REL', hrs: 1.5, rate: 110 }]),
      JSON.stringify([{ item_id: 1, qty: 2 }, { item_id: 4, qty: 1 }])
    );
    insJp.run('JP-CHILLER-TUBE', 'Centrifugal Chiller Condenser Eddy-Current & Tube Descale', 'PM', 6.0,
      JSON.stringify([
        { seq: 10, description: 'Isolate condenser water valves and drain end bells', craft: 'MECH', est_hrs: 1.5 },
        { seq: 20, description: 'Rotary tube brush all condenser passes and flush debris', craft: 'MECH', est_hrs: 3.5 },
        { seq: 30, description: 'Hydro-test end bells and verify approach temp < 1.8°C', craft: 'HVAC', est_hrs: 1.0 }
      ]),
      JSON.stringify([{ craft: 'MECH', hrs: 5.0, rate: 85 }, { craft: 'HVAC', hrs: 1.0, rate: 95 }]),
      JSON.stringify([])
    );
    insJp.run('JP-DAILY-ROUND', 'Daily Chiller & Substation Reliability Inspection Route', 'PM', 2.5,
      JSON.stringify([
        { seq: 10, description: 'Verify chiller approach temp and purge cycle', craft: 'REL', est_hrs: 1.0 },
        { seq: 20, description: 'Record 900kW motor vibration & bearing temp', craft: 'REL', est_hrs: 0.75 },
        { seq: 30, description: 'Inspect primary chilled water pump seal & suction pressure', craft: 'REL', est_hrs: 0.75 }
      ]),
      JSON.stringify([{ craft: 'REL', hrs: 2.5, rate: 110 }]),
      JSON.stringify([])
    );

    const insPm = db.prepare('INSERT INTO pm_schedules (pm_num, description, asset_id, location_id, site_id, jp_id, frequency, freq_unit, meter_name, meter_interval, next_due_date, priority, lead_craft, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insPm.run('PM-1001', '90-Day Chiller #1 Condenser Tube Cleaning', 1, 3, 'JUBAIL-01', 2, 90, 'DAYS', 'RUNHRS', 2000, daysAgo(3), 1, 'HVAC', 'ACTIVE');
    insPm.run('PM-1002', 'Motor 900kW Bearing Vibration & Lube PM', 2, 3, 'JUBAIL-01', 1, 30, 'DAYS', 'VIBRATION', null, daysAhead(2), 1, 'MECH', 'ACTIVE');
    insPm.run('PM-2001', 'Monthly Tier-3 CRAC Filter & Coil Inspection', 8, 10, 'RIYADH-HQ', 2, 30, 'DAYS', null, null, daysAhead(5), 2, 'HVAC', 'ACTIVE');

    const insRoute = db.prepare('INSERT INTO routes (route_num, description, site_id, jp_id, lead_craft, status) VALUES (?, ?, ?, ?, ?, ?)');
    insRoute.run('RTE-CHW-DAILY', 'Chiller Bay #1 & Substation Daily Reliability Round', 'JUBAIL-01', 3, 'REL', 'ACTIVE');
    insRoute.run('RTE-RYD-MEP', 'Riyadh Level 12 Critical IT & AHU Inspection Route', 'RIYADH-HQ', 3, 'HVAC', 'ACTIVE');

    const insStop = db.prepare('INSERT INTO route_stops (route_id, stop_seq, location_id, asset_id, description) VALUES (?, ?, ?, ?, ?)');
    insStop.run(1, 10, 3, 1, 'Chiller Train #1 condenser approach & oil sump check');
    insStop.run(1, 20, 3, 2, '900kW Compressor Motor DE/NDE vibration scan');
    insStop.run(1, 30, 3, 3, 'Pump P-101A mechanical seal & discharge pressure check');
    insStop.run(1, 40, 5, 4, 'Transformer TX-01 oil temperature & silica breather check');
    insStop.run(2, 10, 10, 8, 'CRAC Unit A supply air & humidity setpoint audit');
    insStop.run(2, 20, 11, 9, 'AHU-12 VFD frequency & filter differential pressure');

    // Work Orders
    const insWo = db.prepare(`
      INSERT INTO work_orders (
        wo_num, description, long_description, work_type, status, priority, site_id,
        asset_id, location_id, jp_id, pm_id, lead_craft, assigned_tech, supervisor, reported_by, gl_account,
        target_start, target_finish, est_labor_hrs, est_labor_cost, est_mat_cost,
        act_labor_hrs, act_labor_cost, act_mat_cost, failure_class, problem_code, cause_code, remedy_code,
        loto_required, loto_verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insWo.run('WO-4001', '900kW Chiller Motor DE Bearing High Vibration (6.4 mm/s)', 'Execute LOTO and replace SKF 6318 bearings.', 'CM', 'INPRG', 1, 'JUBAIL-01', 2, 3, 1, null, 'MECH', 'Bilal Raza', 'Farhan Karim', 'Reliability Team', '6100-HVAC', daysAhead(0), daysAhead(1), 4.0, 382.5, 1310, 2.5, 212.5, 485, 'ROTATING', 'VIBRATION', 'BEARING-WEAR', 'REPLACE-BRG', 1, 1, hrsAgo(14));
    insWo.run('WO-4002', 'Steam Boiler BLR-02 Main Isolation Valve Passing', 'Boiler 800HP taken to NOT READY due to 3" steam valve passing.', 'EM', 'WMATL', 1, 'JUBAIL-01', 6, 4, null, null, 'MECH', 'Tariq Mahmood', 'Farhan Karim', 'Shift Supervisor', '6100-STM', daysAhead(0), daysAhead(2), 5.0, 425, 890, 0, 0, 0, 'VALVES', 'PASSING', 'SEAT-EROSION', null, 1, 0, hrsAgo(28));
    insWo.run('WO-4003', 'Chiller #1 Condenser Fouling Approach Temp > 3.5°C', 'Schedule rotary tube brushing.', 'PM', 'APPR', 2, 'JUBAIL-01', 1, 3, 2, 1, 'HVAC', 'Sami Al-Harbi', 'Farhan Karim', 'PM Batch Gen', '6100-HVAC', daysAhead(1), daysAhead(3), 6.0, 520, 0, 0, 0, 0, 'HVAC', 'HI-HEAD-P', null, null, 1, 0, hrsAgo(6));
    insWo.run('WO-4004', 'Pump P-101A Mechanical Seal Weeping', 'Minor condensate drip at John Crane seal gland.', 'CM', 'WAPPR', 3, 'JUBAIL-01', 3, 3, null, null, 'MECH', 'Unassigned', 'Farhan Karim', 'Plant Operator', '6100-HVAC', daysAhead(2), daysAhead(4), 3.5, 297.5, 1240, 0, 0, 0, 'ROTATING', 'SEAL-LEAK', null, null, 1, 0, hrsAgo(4));
    insWo.run('WO-4005', 'Switchgear SWG-A Busbar Torque & IR Check', 'Completed scheduled thermography inspection.', 'PM', 'COMP', 2, 'JUBAIL-01', 5, 5, null, null, 'ELEC', 'Sami Al-Harbi', 'Farhan Karim', 'PM Batch Gen', '6200-ELEC', daysAgo(3), daysAgo(2), 3.0, 285, 0, 3.0, 285, 0, 'ELECTRICAL', 'HOTSPOT', 'LOOSE-LUG', 'TORQUE-TERM', 1, 1, hrsAgo(110));
    insWo.run('WO-4006', 'Riyadh Tier-3 CRAC Unit A Supply Temp Drift (17.8°C)', 'Inspect 3-way modulating actuator in Riyadh Level 12.', 'CM', 'APPR', 1, 'RIYADH-HQ', 8, 10, null, null, 'HVAC', 'Bilal Raza', 'Nadia Al-Harbi', 'BMS Alert', '6400-IT', daysAhead(1), daysAhead(2), 3.0, 285, 0, 0, 0, 0, 'HVAC', null, null, null, 0, 0, hrsAgo(3));

    // Service Requests
    const insSr = db.prepare(`
      INSERT INTO service_requests (sr_num, description, long_description, status, priority, site_id, location_id, asset_id, reported_by, affected_person, sla_num, target_response, target_resolve, linked_wo_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insSr.run('SR-7001', 'Executive Majlis AC blowing warm air before board meeting', 'Room temperature reached 26.5°C in RYD-12-EXEC.', 'NEW', 1, 'RIYADH-HQ', 9, 9, 'Sarah Jenkins', 'Executive Admin', 'SLA-CRIT-2H', hrsAhead(0.5), hrsAhead(2), null, hrsAgo(0.3));
    insSr.run('SR-7002', 'Open Floor Row 4 lighting dimming module flickering', 'DALI zone B4 flickering in RYD-12-WORK.', 'QUEUED', 3, 'RIYADH-HQ', 12, null, 'Sarah Jenkins', 'Engineering Team', 'SLA-MED-24H', hrsAhead(3), hrsAhead(22), null, hrsAgo(2));
    insSr.run('SR-7003', 'Vibration & abnormal hum near Chiller Bay #1 walkway', 'Operator reported audible vibration near AST-1001.', 'INPROG', 1, 'JUBAIL-01', 3, 2, 'Shift Operator', 'Plant Operations', 'SLA-CRIT-2H', hrsAgo(13), hrsAgo(11), 1, hrsAgo(14));

    const insTask = db.prepare('INSERT INTO wo_tasks (wo_id, task_seq, description, craft, est_hrs, status) VALUES (?, ?, ?, ?, ?, ?)');
    insTask.run(1, 10, 'Apply LOTO isolation on 4.16kV feeder breaker', 'ELEC', 0.5, 'COMP');
    insTask.run(1, 20, 'Replace DE/NDE SKF 6318-2Z/C3 bearings', 'MECH', 2.0, 'INPRG');
    insTask.run(1, 30, 'Restore breaker and verify RMS vibration < 2.8 mm/s', 'REL', 1.5, 'WAPPR');

    db.prepare('INSERT INTO wo_labor_actuals (wo_id, craft, technician, regular_hrs, hourly_rate, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?, ?)').run(1, 'MECH', 'Bilal Raza', 2.5, 85, 212.5, daysAgo(0));
    db.prepare('INSERT INTO wo_material_actuals (wo_id, item_id, quantity, unit_cost, line_cost, trans_date) VALUES (?, ?, ?, ?, ?, ?)').run(1, 1, 1, 485, 485, daysAgo(0));
    db.prepare('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 'Farhan Karim', 'APPR -> INPRG', 'LOTO verified on 4.16kV feeder.', hrsAgo(8));
    db.prepare('INSERT INTO wo_audit_logs (wo_id, actor, action, memo, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 'Bilal Raza', 'MATUSETRANS', 'Issued 1x ITM-BRG-6318 ($485) from STR-MAIN-01.', hrsAgo(3));

    const insPo = db.prepare('INSERT INTO purchase_orders (po_num, vendor_name, vendor_code, status, site_id, storeroom_id, order_date, required_date, total_cost, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insPo.run('PO-9001', 'SKF Industrial Bearings Arabia', 'VND-SKF', 'APPR', 'JUBAIL-01', 7, daysAgo(2), daysAhead(3), 4270, 'Replenish low-stock 6318 bearings and Mobil SHC 626 oil');
    insPo.run('PO-9002', 'Emerson Process Valves', 'VND-EMR', 'WAPPR', 'JUBAIL-01', 7, daysAgo(1), daysAhead(4), 1780, 'Emergency Fisher valve rebuild kits for Boiler BLR-02');
    db.prepare('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 1, ?, ?, 0, ?, ?)').run(1, 1, 6, 485, 2910);
    db.prepare('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 2, ?, ?, 0, ?, ?)').run(1, 4, 4, 340, 1360);
    db.prepare('INSERT INTO po_lines (po_id, line_num, item_id, order_qty, received_qty, unit_cost, line_cost) VALUES (?, 1, ?, ?, 0, ?, ?)').run(2, 5, 2, 890, 1780);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function createDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  initSchema(db);
  seedDatabase(db);
  return db;
}

module.exports = { createDatabase };

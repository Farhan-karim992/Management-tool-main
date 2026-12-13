'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/db');
const { createApp } = require('../src/app');

async function startTestServer() {
  const db = createDatabase(':memory:');
  const server = createApp(db);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      db.close();
    }
  };
}

async function loginAs(baseUrl, username, password = process.env.ADMIN_PASSWORD || 'Maximo@2026') {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  return { status: res.status, cookie, body: await res.json().catch(() => ({})) };
}

async function reqWithCookie(baseUrl, cookie, path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(options.headers || {})
    }
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return { status: res.status, text: await res.text(), contentType };
  }
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test('Session Auth Gate & Public QR Intake work end-to-end', async () => {
  const srv = await startTestServer();
  try {
    // Unauthenticated protected call returns 401
    const unauth = await reqWithCookie(srv.baseUrl, '', '/api/start-center');
    assert.equal(unauth.status, 401);

    // Public no-login QR complaint endpoint succeeds
    const qr = await reqWithCookie(srv.baseUrl, '', '/api/public/qr-sr', {
      method: 'POST',
      body: JSON.stringify({ description: 'Lobby AC dripping near Gate 2', location_id: 9, priority: 2, reported_by: 'Visitor #42' })
    });
    assert.equal(qr.status, 201);
    assert.equal(qr.body.serviceRequest.sla_num, 'SLA-HIGH-8H');

    // Invalid login rejected
    const bad = await loginAs(srv.baseUrl, 'admin', 'WrongPass!');
    assert.equal(bad.status, 401);

    // Valid login sets HttpOnly session cookie
    const good = await loginAs(srv.baseUrl, 'admin');
    assert.equal(good.status, 200);
    assert.ok(good.cookie.startsWith('fm_session='));
    assert.equal(good.body.actor.group, 'MAXADMIN');

    const sess = await reqWithCookie(srv.baseUrl, good.cookie, '/api/auth/session');
    assert.equal(sess.status, 200);
    assert.equal(sess.body.authenticated, true);
  } finally {
    await srv.close();
  }
});

test('Multi-Site Start Center, Spatial Occupancy, Routes & Graphical Scheduler work', async () => {
  const srv = await startTestServer();
  try {
    const admin = await loginAs(srv.baseUrl, 'admin');
    const planner = await loginAs(srv.baseUrl, 'planner');

    const ryd = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/start-center?siteId=RIYADH-HQ');
    assert.equal(ryd.status, 200);
    assert.ok(ryd.body.workQueue.every((w) => w.site_id === 'RIYADH-HQ'));

    const sp = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/locations/9', {
      method: 'PATCH',
      body: JSON.stringify({ occupied: 22 })
    });
    assert.equal(sp.status, 200);
    assert.equal(sp.body.location.occupied, 22);

    const routeWo = await reqWithCookie(srv.baseUrl, planner.cookie, '/api/routes/1/generate', { method: 'POST', body: '{}' });
    assert.equal(routeWo.status, 201);
    const woDetail = await reqWithCookie(srv.baseUrl, planner.cookie, `/api/work-orders/${routeWo.body.workOrder.id}`);
    assert.equal(woDetail.body.tasks.length, 4);

    const sched = await reqWithCookie(srv.baseUrl, planner.cookie, `/api/work-orders/${routeWo.body.workOrder.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ assigned_tech: 'Sami Al-Harbi' })
    });
    assert.equal(sched.status, 200);
    assert.equal(sched.body.workOrder.assigned_tech, 'Sami Al-Harbi');
  } finally {
    await srv.close();
  }
});

test('Service Request (SR) SLA rules & SR -> Work Order conversion work', async () => {
  const srv = await startTestServer();
  try {
    const occupant = await loginAs(srv.baseUrl, 'occupant');
    const planner = await loginAs(srv.baseUrl, 'planner');

    const sr = await reqWithCookie(srv.baseUrl, occupant.cookie, '/api/service-requests', {
      method: 'POST',
      body: JSON.stringify({ description: 'Server hall hot spot', location_id: 10, priority: 1 })
    });
    assert.equal(sr.status, 201);
    assert.equal(sr.body.serviceRequest.sla_num, 'SLA-CRIT-2H');

    // Requester cannot convert SR -> WO
    assert.equal((await reqWithCookie(srv.baseUrl, occupant.cookie, `/api/service-requests/${sr.body.serviceRequest.id}/convert`, { method: 'POST', body: '{}' })).status, 403);

    // Planner converts SR -> WO
    const conv = await reqWithCookie(srv.baseUrl, planner.cookie, `/api/service-requests/${sr.body.serviceRequest.id}/convert`, { method: 'POST', body: '{}' });
    assert.equal(conv.status, 201);
    assert.equal(conv.body.serviceRequest.status, 'INPROG');
    assert.ok(conv.body.workOrder.wo_num.startsWith('WO-'));
  } finally {
    await srv.close();
  }
});

test('Security Groups (MAXGROUP) enforce LOTO, Storeroom, and CBM Meter boundaries', async () => {
  const srv = await startTestServer();
  try {
    const tech = await loginAs(srv.baseUrl, 'tech');
    const storeroom = await loginAs(srv.baseUrl, 'storeroom');

    // LOTO gate
    assert.equal((await reqWithCookie(srv.baseUrl, tech.cookie, '/api/work-orders/3', {
      method: 'PATCH', body: JSON.stringify({ status: 'INPRG' })
    })).status, 409);

    assert.equal((await reqWithCookie(srv.baseUrl, tech.cookie, '/api/work-orders/3', {
      method: 'PATCH', body: JSON.stringify({ status: 'INPRG', loto_verified: 1 })
    })).status, 200);

    // Technician cannot approve/receive PO; Storeroom can
    assert.equal((await reqWithCookie(srv.baseUrl, tech.cookie, '/api/purchase-orders/1/receive', { method: 'POST', body: '{}' })).status, 403);
    assert.equal((await reqWithCookie(srv.baseUrl, storeroom.cookie, '/api/purchase-orders/1/receive', { method: 'POST', body: '{}' })).status, 200);

    // Meter critical threshold triggers CBM WO
    const mRes = await reqWithCookie(srv.baseUrl, tech.cookie, '/api/meters/2/readings', {
      method: 'POST', body: JSON.stringify({ reading_value: 8.5 })
    });
    assert.equal(mRes.status, 201);
    assert.ok(mRes.body.alertWorkOrder);
  } finally {
    await srv.close();
  }
});

test('CAFM Reservations conflict detection, Real Estate Leases, Company Admin & CSV Export work', async () => {
  const srv = await startTestServer();
  try {
    const admin = await loginAs(srv.baseUrl, 'admin');
    const occupant = await loginAs(srv.baseUrl, 'occupant');
    const today = new Date().toISOString().slice(0, 10);

    // Overlapping reservation with seeded RES-5001 (location 9, today 10:00-11:30) returns 409
    const conflict = await reqWithCookie(srv.baseUrl, occupant.cookie, '/api/reservations', {
      method: 'POST',
      body: JSON.stringify({ location_id: 9, title: 'Conflicting Standup', res_date: today, start_time: '10:30', end_time: '11:00', attendees: 6 })
    });
    assert.equal(conflict.status, 409);

    // Non-overlapping booking succeeds
    const booked = await reqWithCookie(srv.baseUrl, occupant.cookie, '/api/reservations', {
      method: 'POST',
      body: JSON.stringify({ location_id: 9, title: 'Facilities Sync', res_date: today, start_time: '14:00', end_time: '15:00', attendees: 8 })
    });
    assert.equal(booked.status, 201);

    // Real Estate Lease creation (admin only)
    const leaseDenied = await reqWithCookie(srv.baseUrl, occupant.cookie, '/api/leases', {
      method: 'POST',
      body: JSON.stringify({ site_id: 'RIYADH-HQ', landlord: 'Diriyah Co', contract_title: 'Annex Office' })
    });
    assert.equal(leaseDenied.status, 403);

    const leaseOk = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/leases', {
      method: 'POST',
      body: JSON.stringify({ site_id: 'RIYADH-HQ', landlord: 'Diriyah Real Estate', contract_title: 'Annex Logistics Hub', area_sqm: 1200, monthly_rent: 19500 })
    });
    assert.equal(leaseOk.status, 201);

    // Company Admin creates site + user, then logs in as new user
    const newSite = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/admin/sites', {
      method: 'POST',
      body: JSON.stringify({ site_id: 'DAMMAM-01', description: 'Dammam Port Terminal', city: 'Dammam', gl_prefix: '6600' })
    });
    assert.equal(newSite.status, 201);

    const newUser = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username: 'dammam_mgr', email: 'mgr@farhan.corp', full_name: 'Omar Al-Qahtani', maxgroup: 'PLANNER', site_scope: 'DAMMAM-01', password: 'NewUser@2026' })
    });
    assert.equal(newUser.status, 201);

    const newLogin = await loginAs(srv.baseUrl, 'dammam_mgr', 'NewUser@2026');
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.body.actor.group, 'PLANNER');

    // CSV exports
    const woCsv = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/export/work-orders.csv');
    assert.equal(woCsv.status, 200);
    assert.ok(woCsv.text.includes('WO #,Description,Type,Status,Priority,Site'));

    const astCsv = await reqWithCookie(srv.baseUrl, admin.cookie, '/api/export/assets.csv');
    assert.equal(astCsv.status, 200);
    assert.ok(astCsv.text.includes('Asset #,Description,Site,Type,Manufacturer,Model'));
  } finally {
    await srv.close();
  }
});

(() => {
  'use strict';

  const ICONS = {
    grid: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
    inbox: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    map: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>',
    wrench: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    calendar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    route: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
    clipboard: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
    cpu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/></svg>',
    layers: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    activity: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    alert: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    box: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
    cart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
    shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  };

  const state = {
    siteId: localStorage.getItem('farhan_eam_site') || '',
    app: 'start-center',
    search: '',
    selectedWoId: null,
    woTab: 'main',
    woStatusFilter: '',
    selectedAssetId: null,
    assetTab: 'main',
    spatialSiteId: 'JUBAIL-01',
    selectedSpatialId: null,
    actor: null,
    sites: [],
    platform: { dbDialect: 'sqlite', storageDriver: 'local' },
    data: {
      startCenter: null,
      serviceRequests: [],
      slaRules: [],
      leases: [],
      reservations: [],
      locations: [],
      assets: [],
      meters: [],
      workOrders: [],
      pms: [],
      routes: [],
      routeStops: [],
      jobPlans: [],
      inventory: [],
      purchaseOrders: [],
      poLines: [],
      failureCodes: [],
      users: [],
      automation: null,
      sso: null,
      defaultRedirectUri: ''
    },
    woDetail: null,
    assetDetail: null
  };

  function hydrateNavIcons() {
    document.querySelectorAll('.nav-ico[data-icon]').forEach((el) => { el.innerHTML = ICONS[el.dataset.icon] || ''; });
  }

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtMoney(v) {
    return '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function tagCls(v) {
    return 'tag-' + String(v || 'neutral').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }

  function hasPerm(k) { return Boolean(state.actor?.permissions?.[k]); }

  function toast(msg, isError = false) {
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  async function refreshSyncStatus() {
    const badge = document.getElementById('pwa-sync-badge');
    const btn = document.getElementById('pwa-sync-btn');
    if (!badge || !btn) return;
    const queued = window.FarhanOffline ? await window.FarhanOffline.count() : 0;
    const online = navigator.onLine;
    if (!online) {
      badge.textContent = `Offline · ${queued} queued`;
      badge.className = 'tag tag-crit';
      btn.classList.add('hidden');
    } else if (queued > 0) {
      badge.textContent = `Online · ${queued} queued`;
      badge.className = 'tag tag-wappr';
      btn.classList.remove('hidden');
    } else {
      const dbTag = state.platform?.dbDialect === 'postgres' ? 'PG' : 'SQLite';
      const stTag = state.platform?.storageDriver === 's3' ? 'S3' : 'Disk';
      badge.textContent = `Online · ${dbTag} · ${stTag} · PWA`;
      badge.className = 'tag tag-neutral';
      btn.classList.add('hidden');
    }
  }

  async function api(url, options = {}) {
    const method = String(options.method || 'GET').toUpperCase();
    const isMutation = method !== 'GET' && method !== 'HEAD';
    if (!navigator.onLine && isMutation && window.FarhanOffline) {
      await window.FarhanOffline.enqueue(url, options);
      await refreshSyncStatus();
      return { offlineQueued: true };
    }
    let res;
    try {
      res = await fetch(url, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
      });
    } catch (netErr) {
      if (isMutation && window.FarhanOffline) {
        await window.FarhanOffline.enqueue(url, options);
        await refreshSyncStatus();
        return { offlineQueued: true };
      }
      throw netErr;
    }
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
      showAuthScreen();
      throw new Error(body.error || 'Session expired');
    }
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    return body;
  }

  function showAuthScreen() {
    state.actor = null;
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
  }

  function showAppShell() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
  }

  function qsSite() { return state.siteId ? `?siteId=${encodeURIComponent(state.siteId)}` : ''; }

  async function refreshSsoButton() {
    const btn = document.getElementById('sso-login-btn');
    if (!btn) return;
    try {
      const s = await fetch('/api/auth/sso/status').then((r) => r.json());
      btn.textContent = `Sign in with ${s.display_name || 'Microsoft Entra ID (OIDC)'}`;
      btn.classList.toggle('hidden', !s.enabled);
    } catch {
      btn.classList.add('hidden');
    }
  }

  async function refreshDemoDirectory() {
    const wrap = document.getElementById('demo-dir-wrap');
    const sel = document.getElementById('demo-account-select');
    const cnt = document.getElementById('demo-account-count');
    if (!wrap || !sel) return;
    try {
      const data = await fetch('/api/auth/demo-accounts').then((r) => r.json());
      if (!data.enabled || !data.accounts?.length) {
        wrap.classList.add('hidden');
        return;
      }
      if (cnt) cnt.textContent = String(data.accounts.length);
      sel.innerHTML = data.accounts.map((u) =>
        `<option value="${esc(u.username)}">[${esc(u.maxgroup)} · ${esc(u.site_scope || 'ALL')}] ${esc(u.full_name)} — ${esc(u.job_title)} (${esc(u.username)})</option>`
      ).join('');
      wrap.classList.remove('hidden');
    } catch {
      wrap.classList.add('hidden');
    }
  }

  async function bootstrapSession() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    refreshSsoButton();
    refreshDemoDirectory();
    try {
      const sess = await fetch('/api/auth/session').then((r) => r.json());
      if (!sess.authenticated) {
        showAuthScreen();
        return;
      }
      showAppShell();
      await refreshAll();
    } catch {
      const snap = window.FarhanOffline ? await window.FarhanOffline.loadSnapshot('workspace') : null;
      if (snap && snap.actor) {
        Object.assign(state, snap);
        showAppShell();
        syncChrome();
        renderApp();
        toast('Loaded cached offline snapshot', true);
      } else {
        showAuthScreen();
      }
    }
  }

  async function refreshAll() {
    const me = await api('/api/me');
    state.actor = me.actor;
    state.sites = me.sites || [];
    if (me.platform) state.platform = me.platform;
    if (state.actor.siteScope) state.siteId = state.actor.siteScope;
    const p = state.actor.permissions;
    const q = qsSite();

    const [sc, srs, slas, leases, resvs, locs, assets, meters, wos, pms, rtes, jps, inv, pos, fcs, users, auto, ssoInfo] = await Promise.all([
      p.viewStartCenter ? api(`/api/start-center${q}`) : Promise.resolve(null),
      p.viewSr ? api(`/api/service-requests${q}`) : Promise.resolve({ serviceRequests: [] }),
      api('/api/sla-rules'),
      p.viewLeases ? api(`/api/leases${q}`) : Promise.resolve({ leases: [] }),
      p.viewReservations ? api(`/api/reservations${q}`) : Promise.resolve({ reservations: [] }),
      api(`/api/locations${q}`),
      (p.viewStartCenter || p.viewWo) ? api(`/api/assets${q}`) : Promise.resolve({ assets: [] }),
      p.viewStartCenter ? api(`/api/meters${q}`) : Promise.resolve({ meters: [] }),
      p.viewWo ? api(`/api/work-orders${q}`) : Promise.resolve({ workOrders: [] }),
      p.viewWo ? api(`/api/pm${q}`) : Promise.resolve({ pms: [] }),
      p.viewWo ? api(`/api/routes${q}`) : Promise.resolve({ routes: [], stops: [] }),
      p.viewWo ? api('/api/job-plans') : Promise.resolve({ jobPlans: [] }),
      p.viewStartCenter ? api('/api/inventory') : Promise.resolve({ items: [] }),
      p.viewStartCenter ? api('/api/purchase-orders') : Promise.resolve({ purchaseOrders: [], lines: [] }),
      api('/api/failure-codes'),
      p.manageAdmin ? api('/api/admin/users') : Promise.resolve({ users: [] }),
      p.manageAutomation ? api('/api/automation/status') : Promise.resolve(null),
      p.manageSso ? api('/api/admin/sso') : Promise.resolve({ sso: null, defaultRedirectUri: '' })
    ]);

    state.data.startCenter = sc;
    state.data.serviceRequests = srs.serviceRequests || [];
    state.data.slaRules = slas.slaRules || [];
    state.data.leases = leases.leases || [];
    state.data.reservations = resvs.reservations || [];
    state.data.locations = locs.locations || [];
    state.data.assets = assets.assets || [];
    state.data.meters = meters.meters || [];
    state.data.workOrders = wos.workOrders || [];
    state.data.pms = pms.pms || [];
    state.data.routes = rtes.routes || [];
    state.data.routeStops = rtes.stops || [];
    state.data.jobPlans = jps.jobPlans || [];
    state.data.inventory = inv.items || [];
    state.data.purchaseOrders = pos.purchaseOrders || [];
    state.data.poLines = pos.lines || [];
    state.data.failureCodes = fcs.failureCodes || [];
    state.data.users = users.users || [];
    state.data.automation = auto;
    state.data.sso = ssoInfo?.sso || null;
    state.data.defaultRedirectUri = ssoInfo?.defaultRedirectUri || '';

    if (window.FarhanOffline) {
      window.FarhanOffline.saveSnapshot('workspace', { actor: state.actor, sites: state.sites, platform: state.platform, data: state.data });
    }

    if (state.siteId) state.spatialSiteId = state.siteId;
    syncChrome();
    refreshSyncStatus();

    if (state.selectedWoId && p.viewWo) await loadWoDetail(state.selectedWoId);
    if (state.selectedAssetId && p.viewStartCenter) await loadAssetDetail(state.selectedAssetId);

    const allowedMap = {
      'start-center': p.viewStartCenter,
      'service-requests': p.viewSr,
      spatial: true,
      reservations: p.viewReservations,
      leases: p.viewLeases,
      'work-orders': p.viewWo,
      scheduler: p.viewWo,
      pm: p.viewWo,
      routes: p.viewWo,
      'job-plans': p.viewWo,
      assets: p.viewStartCenter,
      locations: true,
      meters: p.viewStartCenter,
      'failure-codes': true,
      inventory: p.viewStartCenter,
      'purchase-orders': p.viewStartCenter,
      automation: p.manageAutomation,
      admin: p.manageAdmin
    };
    if (!allowedMap[state.app]) {
      state.app = p.viewStartCenter ? 'start-center' : 'service-requests';
    }
    switchApp(state.app, true);
  }

  function syncChrome() {
    const a = state.actor;
    const p = a.permissions;
    const siteSel = document.getElementById('site-selector');
    siteSel.innerHTML = (a.siteScope ? '' : '<option value="">All Sites (FARHAN-CORP)</option>') +
      state.sites.map((s) => `<option value="${s.site_id}" ${state.siteId === s.site_id ? 'selected' : ''}>${esc(s.site_id)} — ${esc(s.city)}</option>`).join('');
    siteSel.disabled = Boolean(a.siteScope);

    document.getElementById('actor-avatar').textContent = a.initials;
    document.getElementById('actor-name').textContent = a.user;
    document.getElementById('actor-title').textContent = `${a.group} · ${a.username}`;
    document.getElementById('strip-group').textContent = a.group;
    document.getElementById('strip-summary').textContent = a.summary;

    document.getElementById('new-sr-btn').classList.toggle('hidden', !p.createSr);
    document.getElementById('new-wo-btn').classList.toggle('hidden', !p.createWo);

    const openSrs = state.data.serviceRequests.filter((s) => !['RESOLVED', 'CLOSED'].includes(s.status)).length;
    document.getElementById('nav-sr-count').textContent = openSrs;
    document.getElementById('nav-sr-count').classList.toggle('hidden', openSrs === 0);
    document.getElementById('nav-wo-count').textContent = state.data.startCenter?.kpis?.openWos || 0;
    const low = state.data.startCenter?.kpis?.lowStockCount || 0;
    document.getElementById('nav-low-count').textContent = low;
    document.getElementById('nav-low-count').classList.toggle('hidden', low === 0);

    const navVis = {
      'start-center': p.viewStartCenter,
      'service-requests': p.viewSr,
      spatial: true,
      reservations: p.viewReservations,
      leases: p.viewLeases,
      'work-orders': p.viewWo,
      scheduler: p.viewWo,
      pm: p.viewWo,
      routes: p.viewWo,
      'job-plans': p.viewWo,
      assets: p.viewStartCenter,
      locations: true,
      meters: p.viewStartCenter,
      'failure-codes': true,
      inventory: p.viewStartCenter,
      'purchase-orders': p.viewStartCenter,
      automation: p.manageAutomation,
      admin: p.manageAdmin
    };
    document.querySelectorAll('.nav-link').forEach((btn) => btn.classList.toggle('hidden', !navVis[btn.dataset.app]));
  }

  async function loadWoDetail(id) { state.woDetail = await api(`/api/work-orders/${id}`); }
  async function loadAssetDetail(id) { state.assetDetail = await api(`/api/assets/${id}`); }

  function switchApp(app, skipClear = false) {
    state.app = app;
    if (!skipClear) { state.selectedWoId = null; state.selectedAssetId = null; }
    document.querySelectorAll('.nav-link').forEach((b) => b.classList.toggle('active', b.dataset.app === app));
    document.getElementById('nav-rail').classList.remove('open');
    renderApp();
  }

  function matchSearch(item, fields) {
    if (!state.search) return true;
    const q = state.search.toLowerCase();
    return fields.some((f) => String(item[f] || '').toLowerCase().includes(q));
  }

  function renderHealthRing(score) {
    const r = 34, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(100, Number(score) || 0));
    const dash = (pct / 100) * c, stroke = pct >= 80 ? '#10b981' : pct >= 65 ? '#f59e0b' : '#ef4444';
    return `<svg width="88" height="88" viewBox="0 0 88 88"><circle cx="44" cy="44" r="${r}" fill="none" stroke="var(--border)" stroke-width="8"/><circle cx="44" cy="44" r="${r}" fill="none" stroke="${stroke}" stroke-width="8" stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 44 44)"/><text x="44" y="48" text-anchor="middle" fill="var(--text)" font-size="16" font-weight="800">${pct}</text></svg>`;
  }

  function renderWoDonut(wos) {
    const statuses = [['WAPPR', '#f59e0b'], ['APPR', '#2563eb'], ['INPRG', '#0d9488'], ['WMATL', '#ea580c'], ['COMP', '#10b981']];
    const counts = statuses.map(([st, col]) => ({ st, col, n: wos.filter((w) => w.status === st).length }));
    const total = Math.max(1, counts.reduce((a, c) => a + c.n, 0)), r = 42, circ = 2 * Math.PI * r;
    let offset = 0;
    const segs = counts.map((seg) => {
      const len = (seg.n / total) * circ;
      const out = `<circle cx="56" cy="56" r="${r}" fill="none" stroke="${seg.col}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 56 56)"/>`;
      offset += len;
      return out;
    }).join('');
    return `<div class="chart-row"><svg width="112" height="112" viewBox="0 0 112 112"><circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--border)" stroke-width="14"/>${segs}<text x="56" y="60" text-anchor="middle" fill="var(--text)" font-size="17" font-weight="800">${wos.length}</text></svg><div class="legend-list">${counts.map((c) => `<div class="legend-item"><span class="legend-left"><span class="swatch" style="background:${c.col};"></span>${c.st}</span><span class="tabular"><strong>${c.n}</strong></span></div>`).join('')}</div></div>`;
  }

  function renderApp() {
    const root = document.getElementById('main-canvas');
    switch (state.app) {
      case 'start-center': return renderStartCenter(root);
      case 'service-requests': return renderServiceRequests(root);
      case 'spatial': return renderSpatial(root);
      case 'reservations': return renderReservations(root);
      case 'leases': return renderLeases(root);
      case 'work-orders': return state.selectedWoId ? renderWoRecord(root) : renderWoList(root);
      case 'scheduler': return renderScheduler(root);
      case 'pm': return renderPmList(root);
      case 'routes': return renderRoutes(root);
      case 'job-plans': return renderJobPlans(root);
      case 'assets': return state.selectedAssetId ? renderAssetRecord(root) : renderAssetsList(root);
      case 'locations': return renderLocations(root);
      case 'meters': return renderMeters(root);
      case 'failure-codes': return renderFailureCodes(root);
      case 'inventory': return renderInventory(root);
      case 'purchase-orders': return renderPurchaseOrders(root);
      case 'automation': return renderAutomation(root);
      case 'admin': return renderAdmin(root);
      default: return renderStartCenter(root);
    }
  }

  // ==================== START CENTER ====================
  function renderStartCenter(root) {
    const sc = state.data.startCenter;
    if (!sc) return;
    const k = sc.kpis;
    const pareto = Object.entries(sc.failurePareto || {});
    const maxP = Math.max(1, ...pareto.map((x) => x[1]));
    root.innerHTML = `
      <div class="app-bar">
        <div>
          <h1>Operations Start Center</h1>
          <div class="sub">Enterprise CAFM &amp; EAM · Scope: <strong>${esc(state.siteId || 'ALL SITES (FARHAN-CORP)')}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${hasPerm('exportCsv') ? '<a class="btn btn-secondary" href="/api/export/work-orders.csv">Export WOs CSV</a>' : ''}
          <button class="btn btn-secondary" id="sc-spatial">${ICONS.map} Spatial Maps</button>
          <button class="btn btn-primary" id="sc-wos">${ICONS.wrench} Work Orders</button>
        </div>
      </div>

      <div class="portlet-grid">
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Service Requests</span><span class="kpi-ico amber">${ICONS.inbox}</span></div><div class="val tabular">${k.openSrs}</div><div class="foot">SLA-monitored intake</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Open Work Orders</span><span class="kpi-ico">${ICONS.wrench}</span></div><div class="val tabular">${k.openWos}</div><div class="foot">WAPPR: ${k.wapprCount} · INPRG: ${k.inprgCount}</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Fleet Health Index</span><span class="kpi-ico ok">${ICONS.activity}</span></div><div class="val tabular">${k.avgAssetHealth}/100</div><div class="foot">${k.notReadyAssets} asset(s) NOT READY</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Monthly Lease Rent</span><span class="kpi-ico">${ICONS.clipboard}</span></div><div class="val tabular">${fmtMoney(k.monthlyLeaseSpend)}</div><div class="foot">${k.activeReservations} active room bookings</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Storeroom &amp; YTD</span><span class="kpi-ico warn">${ICONS.box}</span></div><div class="val tabular">${k.lowStockCount} ROP</div><div class="foot">YTD Maint: ${fmtMoney(k.totalYtdCost)}</div></div>
      </div>

      <div class="grid-3">
        <div class="panel"><div class="panel-head"><h3>Work Order Lifecycle</h3></div><div class="panel-body">${renderWoDonut(state.data.workOrders)}</div></div>
        <div class="panel"><div class="panel-head"><h3>Fleet Reliability</h3></div><div class="panel-body" style="display:flex;align-items:center;gap:16px;">${renderHealthRing(k.avgAssetHealth)}<div><strong>Condition Telemetry</strong><div class="sub">${sc.meterAlerts.length} meter alert(s) across ${state.data.assets.length} assets.</div></div></div></div>
        <div class="panel"><div class="panel-head"><h3>Failure Code Pareto</h3></div><div class="panel-body">${pareto.map(([c, n]) => `<div class="hbar-row"><div class="hbar-meta"><span class="mono">${esc(c)}</span><span>${n}</span></div><div class="hbar-track"><div class="hbar-fill" style="width:${Math.round((n / maxP) * 100)}%;"></div></div></div>`).join('') || 'None'}</div></div>
      </div>

      <div class="grid-2">
        <div class="panel"><div class="panel-head"><h3>Priority Work Queue</h3></div><div class="table-wrap"><table>
          <thead><tr><th>WO</th><th>Description</th><th>Site / Tech</th><th>Pri</th><th>Status</th></tr></thead>
          <tbody>${sc.workQueue.map((w) => `<tr class="row-link" data-open-wo="${w.id}"><td class="mono"><strong>${esc(w.wo_num)}</strong></td><td>${esc(w.description)}</td><td>${esc(w.site_id)} · ${esc(w.assigned_tech)}</td><td>P${w.priority}</td><td><span class="tag ${tagCls(w.status)}">${esc(w.status)}</span></td></tr>`).join('')}</tbody>
        </table></div></div>
        <div class="panel"><div class="panel-head"><h3>Lowest Health Assets</h3></div><div class="table-wrap"><table>
          <thead><tr><th>Asset</th><th>Description</th><th>Site</th><th>Status</th><th>Health</th></tr></thead>
          <tbody>${sc.lowestHealthAssets.map((a) => `<tr class="row-link" data-open-asset="${a.id}"><td class="mono"><strong>${esc(a.asset_num)}</strong></td><td>${esc(a.description)}</td><td class="mono">${esc(a.site_id)}</td><td><span class="tag ${tagCls(a.status)}">${esc(a.status)}</span></td><td><span class="tag ${a.health_score < 70 ? 'tag-crit' : 'tag-operating'}">${a.health_score}/100</span></td></tr>`).join('')}</tbody>
        </table></div></div>
      </div>
    `;
    document.getElementById('sc-spatial').addEventListener('click', () => switchApp('spatial'));
    document.getElementById('sc-wos').addEventListener('click', () => switchApp('work-orders'));
    root.querySelectorAll('[data-open-wo]').forEach((el) => el.addEventListener('click', async () => {
      state.app = 'work-orders'; state.selectedWoId = Number(el.dataset.openWo); state.woTab = 'main';
      await loadWoDetail(state.selectedWoId); switchApp('work-orders', true);
    }));
    root.querySelectorAll('[data-open-asset]').forEach((el) => el.addEventListener('click', async () => {
      state.app = 'assets'; state.selectedAssetId = Number(el.dataset.openAsset); state.assetTab = 'main';
      await loadAssetDetail(state.selectedAssetId); switchApp('assets', true);
    }));
  }

  // ==================== RESERVATIONS & LEASES (NEW CAFM) ====================
  function renderReservations(root) {
    const items = state.data.reservations.filter((r) => matchSearch(r, ['res_num', 'title', 'reserved_by', 'location_code']));
    root.innerHTML = `
      <div class="app-bar">
        <div><h1>Room &amp; Desk Reservations</h1><div class="sub">Book conference rooms &amp; workspaces with automated double-booking conflict detection</div></div>
        ${hasPerm('manageReservations') ? '<button class="btn btn-primary" id="res-new">+ Book Room / Desk</button>' : ''}
      </div>
      <div class="panel"><div class="table-wrap"><table>
        <thead><tr><th>Res #</th><th>Title</th><th>Site / Room</th><th>Reserved By</th><th>Date &amp; Time</th><th>Attendees</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${items.map((r) => `
          <tr>
            <td class="mono"><strong>${esc(r.res_num)}</strong></td>
            <td>${esc(r.title)}</td>
            <td class="mono">${esc(r.site_id)} · ${esc(r.location_code)}</td>
            <td>${esc(r.reserved_by)}</td>
            <td class="tabular">${esc(r.res_date)} · ${esc(r.start_time)}-${esc(r.end_time)}</td>
            <td class="tabular">${r.attendees}</td>
            <td><span class="tag ${tagCls(r.status)}">${esc(r.status)}</span></td>
            <td>
              ${(hasPerm('manageReservations') && r.status === 'CONFIRMED') ? `<button class="btn btn-sm btn-success" data-res-st="${r.id}" data-v="CHECKED_IN">Check In</button> <button class="btn btn-sm btn-secondary" data-res-st="${r.id}" data-v="CANCELLED">Cancel</button>` : '—'}
            </td>
          </tr>
        `).join('')}</tbody>
      </table></div></div>
    `;
    document.getElementById('res-new')?.addEventListener('click', openNewReservationModal);
    root.querySelectorAll('[data-res-st]').forEach((b) => b.addEventListener('click', async () => {
      await api(`/api/reservations/${b.dataset.resSt}`, { method: 'PATCH', body: JSON.stringify({ status: b.dataset.v }) });
      toast(`Reservation ${b.dataset.v}`); await refreshAll();
    }));
  }

  function renderLeases(root) {
    const leases = state.data.leases.filter((l) => matchSearch(l, ['lease_num', 'landlord', 'contract_title', 'site_id']));
    root.innerHTML = `
      <div class="app-bar">
        <div><h1>Real Estate Leases &amp; Occupancy Contracts</h1><div class="sub">Track rent, annual escalations, leased area (m²), and critical renewal notice deadlines</div></div>
        ${hasPerm('manageLeases') ? '<button class="btn btn-primary" id="lse-new">+ Add Lease</button>' : ''}
      </div>
      <div class="panel"><div class="table-wrap"><table>
        <thead><tr><th>Lease #</th><th>Site &amp; Landlord</th><th>Contract</th><th>Area</th><th>Monthly Rent</th><th>Esc %</th><th>Notice Date</th><th>End Date</th><th>Status</th></tr></thead>
        <tbody>${leases.map((l) => `
          <tr>
            <td class="mono"><strong>${esc(l.lease_num)}</strong></td>
            <td><strong>${esc(l.site_id)}</strong><div class="sub">${esc(l.landlord)}</div></td>
            <td>${esc(l.contract_title)}</td>
            <td class="tabular">${l.area_sqm.toLocaleString()} m²</td>
            <td class="tabular"><strong>${fmtMoney(l.monthly_rent)}</strong></td>
            <td class="tabular">${l.escalation_pct}%</td>
            <td class="tabular">${esc(l.notice_date)}</td>
            <td class="tabular">${esc(l.end_date)}</td>
            <td><span class="tag ${l.status === 'NOTICE_WINDOW' ? 'tag-crit' : 'tag-operating'}">${esc(l.status)}</span></td>
          </tr>
        `).join('')}</tbody>
      </table></div></div>
    `;
    document.getElementById('lse-new')?.addEventListener('click', openNewLeaseModal);
  }

  // ==================== ADMIN (COMPANY, USERS & ENTRA SSO) ====================
  function renderAdmin(root) {
    const sso = state.data.sso || {};
    root.innerHTML = `
      <div class="app-bar">
        <div><h1>Company Administration, Users &amp; SSO</h1><div class="sub">Onboard sites, assign MAXGROUP roles &amp; configure Microsoft Entra ID (OIDC)</div></div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary" id="adm-new-site">+ New Company Site</button>
          <button class="btn btn-primary" id="adm-new-user">+ Add User</button>
        </div>
      </div>
      <div class="grid-2">
        <div class="panel"><div class="panel-head"><h3>Organization Sites (FARHAN-CORP)</h3></div><div class="table-wrap"><table>
          <thead><tr><th>Site ID</th><th>City</th><th>Description</th><th>GL Prefix</th></tr></thead>
          <tbody>${state.sites.map((s) => `<tr><td class="mono"><strong>${esc(s.site_id)}</strong></td><td>${esc(s.city)}</td><td>${esc(s.description)}</td><td class="mono">${esc(s.gl_prefix)}</td></tr>`).join('')}</tbody>
        </table></div></div>
        <div class="panel"><div class="panel-head"><h3>Company Users (${state.data.users.length})</h3></div><div class="table-wrap"><table>
          <thead><tr><th>Username</th><th>Full Name</th><th>MAXGROUP</th><th>Auth</th><th>Scope</th></tr></thead>
          <tbody>${state.data.users.map((u) => `<tr><td class="mono">${esc(u.username)}</td><td>${esc(u.full_name)}</td><td><span class="tag tag-appr">${esc(u.maxgroup)}</span></td><td class="mono">${esc(u.auth_provider || 'local')}</td><td class="mono">${esc(u.site_scope || 'ALL')}</td></tr>`).join('')}</tbody>
        </table></div></div>
      </div>

      ${hasPerm('manageSso') ? `
      <div class="panel">
        <div class="panel-head">
          <h3>Enterprise SSO — Microsoft Entra ID / OpenID Connect (OIDC PKCE)</h3>
          <span class="tag ${sso.enabled ? 'tag-operating' : 'tag-neutral'}">${sso.enabled ? 'ENABLED' : 'DISABLED'}</span>
        </div>
        <div class="panel-body">
          <form id="adm-sso-form" class="field-grid">
            <div class="field"><label for="sso-disp">Button Label</label><input id="sso-disp" class="input" name="display_name" value="${esc(sso.display_name || 'Microsoft Entra ID (OIDC)')}" /></div>
            <div class="field"><label for="sso-ten">Entra Tenant ID</label><input id="sso-ten" class="input mono" name="tenant_id" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value="${esc(sso.tenant_id || '')}" /></div>
            <div class="field"><label for="sso-iss">Or Custom OIDC Issuer URL</label><input id="sso-iss" class="input mono" name="issuer_url" placeholder="https://login.microsoftonline.com/<tenant>/v2.0" value="${esc(sso.issuer_url || '')}" /></div>
            <div class="field"><label for="sso-cid">Application (Client) ID</label><input id="sso-cid" class="input mono" name="client_id" value="${esc(sso.client_id || '')}" /></div>
            <div class="field"><label for="sso-sec">Client Secret ${sso.has_secret ? '(Stored)' : ''}</label><input id="sso-sec" type="password" class="input" name="client_secret" placeholder="Leave blank to keep existing" /></div>
            <div class="field"><label for="sso-grp">Default Group (JIT User)</label><select id="sso-grp" class="select" name="default_maxgroup">${['REQUESTER', 'TECHNICIAN', 'PLANNER', 'STOREROOM'].map((g) => `<option ${sso.default_maxgroup === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
            <div class="field full"><label for="sso-red">Callback / Redirect URI</label><input id="sso-red" class="input mono" name="redirect_uri" value="${esc(sso.redirect_uri || state.data.defaultRedirectUri)}" /></div>
            <div class="field full" style="flex-direction:row;align-items:center;gap:12px;">
              <label style="display:flex;align-items:center;gap:6px;text-transform:none;font-size:13px;"><input type="checkbox" name="enabled" ${sso.enabled ? 'checked' : ''} /> Enable SSO Sign-In on Login Screen</label>
              <button type="submit" class="btn btn-primary">Save SSO Settings</button>
              <button type="button" class="btn btn-secondary" id="adm-sso-test">Verify OIDC Discovery</button>
            </div>
          </form>
        </div>
      </div>` : ''}
    `;
    document.getElementById('adm-new-site').addEventListener('click', openNewSiteModal);
    document.getElementById('adm-new-user').addEventListener('click', openNewUserModal);
    document.getElementById('adm-sso-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      payload.enabled = Boolean(fd.get('enabled'));
      await api('/api/admin/sso', { method: 'PUT', body: JSON.stringify(payload) });
      refreshSsoButton();
      toast('OIDC SSO configuration saved');
      await refreshAll();
    });
    document.getElementById('adm-sso-test')?.addEventListener('click', async () => {
      try {
        const res = await api('/api/admin/sso/test', { method: 'POST', body: '{}' });
        toast(`Verified OIDC Issuer: ${res.issuer}`);
      } catch (err) {
        toast(err.message, true);
      }
    });
  }

  // ==================== AUTOMATION, CRON & ALERTS OUTBOX ====================
  function renderAutomation(root) {
    const auto = state.data.automation || { channels: {}, storage: {}, logs: [], dbDialect: 'sqlite' };
    const ch = auto.channels || {};
    const st = auto.storage || {};
    root.innerHTML = `
      <div class="app-bar">
        <div>
          <h1>Automation, Cron Scheduler &amp; Omnichannel Alerts</h1>
          <div class="sub">Background PM Work Order generation, SLA Warning/Breach escalations, SMTP Email &amp; WhatsApp Cloud API</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-secondary" id="auto-test-email">Send Test Email</button>
          <button class="btn btn-secondary" id="auto-test-wa">Send Test WhatsApp</button>
          <button class="btn btn-primary" id="auto-run-now">Run PM &amp; SLA Scheduler Now</button>
        </div>
      </div>

      <div class="portlet-grid">
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Database Engine</span><span class="kpi-ico">${ICONS.layers}</span></div><div class="val">${esc((auto.dbDialect || 'sqlite').toUpperCase())}</div><div class="foot">Dual SQLite / PostgreSQL Pool</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Object Storage</span><span class="kpi-ico ok">${ICONS.box}</span></div><div class="val">${esc((st.activeDriver || 'local').toUpperCase())}</div><div class="foot">${st.s3Configured ? esc(st.s3Bucket) : 'Local disk / SigV4 S3 ready'}</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">Email Connector</span><span class="kpi-ico">${ICONS.inbox}</span></div><div class="val">${ch.emailConfigured ? 'LIVE' : 'SIM'}</div><div class="foot">${esc(ch.emailProvider || 'Outbox Simulation')}</div></div>
        <div class="portlet-kpi"><div class="kpi-top"><span class="lbl">WhatsApp &amp; Cron</span><span class="kpi-ico amber">${ICONS.clock}</span></div><div class="val">${ch.whatsappConfigured ? 'LIVE' : `${ch.cronIntervalSec || 300}s`}</div><div class="foot">${esc(ch.whatsappProvider || 'Outbox Simulation')}</div></div>
      </div>

      <div class="panel">
        <div class="panel-head"><h3>Notification &amp; Escalation Outbox (${(auto.logs || []).length})</h3></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Channel</th><th>Event</th><th>Recipient</th><th>Subject / Message</th><th>Status</th><th>Time</th></tr></thead>
          <tbody>${(auto.logs || []).map((l) => `
            <tr>
              <td class="mono"><strong>${esc(l.channel)}</strong></td>
              <td class="mono">${esc(l.event_type)}</td>
              <td class="mono">${esc(l.recipient)}</td>
              <td><strong>${esc(l.subject)}</strong><div class="sub">${esc(l.body)}</div></td>
              <td><span class="tag ${tagCls(l.status)}">${esc(l.status)}</span></td>
              <td class="tabular">${esc(String(l.created_at).slice(0, 19).replace('T', ' '))}</td>
            </tr>
          `).join('') || '<tr><td colspan="6">Click "Run PM &amp; SLA Scheduler Now" or send a test alert.</td></tr>'}</tbody>
        </table></div>
      </div>
    `;

    document.getElementById('auto-run-now').addEventListener('click', async () => {
      const r = await api('/api/automation/run', { method: 'POST', body: '{}' });
      toast(`Scheduler ran: ${r.generatedWos.length} PM WOs, ${r.slaAlerts.length} SLA alerts`);
      await refreshAll();
    });
    document.getElementById('auto-test-email').addEventListener('click', async () => {
      await api('/api/automation/test', { method: 'POST', body: JSON.stringify({ channel: 'EMAIL', recipient: 'admin@farhan.corp', subject: 'Farhan Main CAFM Email Test' }) });
      toast('Email alert dispatched to outbox');
      await refreshAll();
    });
    document.getElementById('auto-test-wa').addEventListener('click', async () => {
      await api('/api/automation/test', { method: 'POST', body: JSON.stringify({ channel: 'WHATSAPP', recipient: '+966500000000', subject: 'Farhan Main CAFM WhatsApp Test' }) });
      toast('WhatsApp alert dispatched to outbox');
      await refreshAll();
    });
  }

  // ==================== SERVICE REQUESTS, SPATIAL, SCHEDULER, ROUTES, WO, ASSETS, ETC. ====================
  function renderServiceRequests(root) {
    const srs = state.data.serviceRequests.filter((s) => matchSearch(s, ['sr_num', 'description', 'location_code', 'reported_by']));
    root.innerHTML = `
      <div class="app-bar"><div><h1>Service Requests (SR) &amp; SLA Engine</h1><div class="sub">Automatic SLA rules and 1-click conversion to Work Orders</div></div>${hasPerm('createSr') ? '<button class="btn btn-primary" id="sr-new-btn">+ Submit SR</button>' : ''}</div>
      <div class="panel"><div class="table-wrap"><table>
        <thead><tr><th>SR #</th><th>Description</th><th>Site / Loc</th><th>Reporter</th><th>SLA</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${srs.map((s) => `<tr><td class="mono"><strong>${esc(s.sr_num)}</strong></td><td>${esc(s.description)}</td><td class="mono">${esc(s.site_id)} · ${esc(s.location_code)}</td><td>${esc(s.reported_by)}</td><td class="mono">${esc(s.sla_num)}</td><td><span class="tag ${tagCls(s.status)}">${esc(s.status)}</span></td><td>${s.linked_wo_num ? `<span class="tag tag-appr">${esc(s.linked_wo_num)}</span>` : (hasPerm('convertSr') ? `<button class="btn btn-sm btn-primary" data-conv-sr="${s.id}">Convert &rarr; WO</button>` : 'Queued')}</td></tr>`).join('')}</tbody>
      </table></div></div>`;
    document.getElementById('sr-new-btn')?.addEventListener('click', () => openNewSrModal());
    root.querySelectorAll('[data-conv-sr]').forEach((b) => b.addEventListener('click', async () => {
      const res = await api(`/api/service-requests/${b.dataset.convSr}/convert`, { method: 'POST', body: '{}' });
      toast(`Converted -> ${res.workOrder.wo_num}`); await refreshAll();
    }));
  }

  function renderSpatial(root) {
    const sites = state.sites;
    const activeSite = state.siteId || state.spatialSiteId || sites[0]?.site_id || 'JUBAIL-01';
    const spatialLocs = state.data.locations.filter((l) => l.site_id === activeSite && l.map_w > 0);
    if (!state.selectedSpatialId || !spatialLocs.some((l) => l.id === state.selectedSpatialId)) state.selectedSpatialId = spatialLocs[0]?.id || null;
    const sel = spatialLocs.find((l) => l.id === state.selectedSpatialId);
    const selAssets = sel ? state.data.assets.filter((a) => a.location_id === sel.id) : [];

    root.innerHTML = `
      <div class="app-bar">
        <div><h1>Spatial &amp; CAD Maps — Interactive Floor &amp; Plant Views</h1><div class="sub">Occupancy bars, GL accounts, asset pins &amp; room booking/SR links</div></div>
        <div style="display:flex;gap:8px;">
          <select class="select" id="sp-site-sel" aria-label="Spatial Site" ${state.actor?.siteScope ? 'disabled' : ''}>${sites.map((s) => `<option value="${s.site_id}" ${s.site_id === activeSite ? 'selected' : ''}>${esc(s.site_id)} — ${esc(s.city)}</option>`).join('')}</select>
          ${hasPerm('manageLocations') ? '<button class="btn btn-primary" id="sp-add-room">+ Add Zone</button>' : ''}
        </div>
      </div>
      <div class="spatial-layout">
        <div class="blueprint-box">
          <svg class="blueprint-svg" viewBox="0 0 900 520" xmlns="http://www.w3.org/2000/svg">
            <rect x="20" y="20" width="860" height="480" fill="none" stroke="rgba(148,163,184,0.3)" stroke-width="2" stroke-dasharray="6 4"/>
            ${spatialLocs.map((l) => {
              const hasAlert = (l.open_wo_count + l.open_sr_count) > 0;
              const cls = ['sp-room', hasAlert ? 'has-wo' : '', l.id === state.selectedSpatialId ? 'selected' : ''].filter(Boolean).join(' ');
              const occPct = l.capacity ? Math.round((l.occupied / l.capacity) * 100) : 0;
              const barW = Math.max(0, Math.min(l.map_w - 28, Math.round(((l.map_w - 28) * occPct) / 100)));
              return `<g class="${cls}" data-sp-id="${l.id}"><rect class="sp-rect" x="${l.map_x}" y="${l.map_y}" width="${l.map_w}" height="${l.map_h}" rx="8"/><text class="sp-code" x="${l.map_x + 14}" y="${l.map_y + 24}">${esc(l.location_code)} · ${esc(l.gl_account)}</text><text class="sp-name" x="${l.map_x + 14}" y="${l.map_y + 48}">${esc(l.description)}</text><text class="sp-meta" x="${l.map_x + 14}" y="${l.map_y + 72}">${l.area_sqm} m² · Occ ${l.occupied}/${l.capacity} (${occPct}%)</text><rect x="${l.map_x + 14}" y="${l.map_y + 84}" width="${l.map_w - 28}" height="6" rx="3" fill="rgba(255,255,255,0.14)"/><rect x="${l.map_x + 14}" y="${l.map_y + 84}" width="${barW}" height="6" rx="3" fill="#34d399"/><text class="sp-meta" x="${l.map_x + 14}" y="${l.map_y + 110}">${l.asset_count} assets · ${l.open_wo_count} WOs</text>${hasAlert ? `<circle cx="${l.map_x + l.map_w - 18}" cy="${l.map_y + 20}" r="5" fill="#f87171"/>` : ''}</g>`;
            }).join('')}
          </svg>
        </div>
        <div class="panel"><div class="panel-head"><h3>${sel ? esc(sel.description) : 'Select Room'}</h3></div><div class="panel-body">
          ${sel ? `<div class="field-grid-2" style="margin-bottom:12px;"><div class="field"><label>Code</label><div class="ro-val mono">${esc(sel.location_code)}</div></div><div class="field"><label>GL Account</label><div class="ro-val mono">${esc(sel.gl_account)}</div></div><div class="field"><label>Area</label><div class="ro-val">${sel.area_sqm} m²</div></div><div class="field"><label>Occupancy</label><div class="ro-val">${sel.occupied} / ${sel.capacity}</div></div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">${hasPerm('manageLocations') ? '<button class="btn btn-sm btn-secondary" data-so="-1">-1</button><button class="btn btn-sm btn-secondary" data-so="1">+1</button>' : ''}${hasPerm('createSr') ? '<button class="btn btn-sm btn-primary" id="sp-sr">+ SR</button>' : ''}${hasPerm('manageReservations') ? '<button class="btn btn-sm btn-secondary" id="sp-res">+ Book</button>' : ''}</div>
          ${selAssets.map((a) => `<div style="padding:8px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;"><strong class="mono">${esc(a.asset_num)}</strong> · ${esc(a.description)}</div>`).join('')}` : ''}
        </div></div>
      </div>`;
    document.getElementById('sp-site-sel').addEventListener('change', (e) => { state.spatialSiteId = e.target.value; state.selectedSpatialId = null; renderSpatial(root); });
    document.getElementById('sp-add-room')?.addEventListener('click', openNewLocationModal);
    root.querySelectorAll('[data-sp-id]').forEach((el) => el.addEventListener('click', () => { state.selectedSpatialId = Number(el.dataset.spId); renderSpatial(root); }));
    root.querySelectorAll('[data-so]').forEach((b) => b.addEventListener('click', async () => {
      await api(`/api/locations/${sel.id}`, { method: 'PATCH', body: JSON.stringify({ occupied: Math.max(0, Math.min(sel.capacity, sel.occupied + Number(b.dataset.so))) }) });
      await refreshAll();
    }));
    document.getElementById('sp-sr')?.addEventListener('click', () => openNewSrModal({ location_id: sel.id }));
    document.getElementById('sp-res')?.addEventListener('click', () => openNewReservationModal({ location_id: sel.id }));
  }

  function renderScheduler(root) {
    const techs = [{ name: 'Bilal Raza', ini: 'BR', craft: 'MECH / REL' }, { name: 'Sami Al-Harbi', ini: 'SA', craft: 'HVAC / ELEC' }, { name: 'Tariq Mahmood', ini: 'TM', craft: 'MECH / STM' }, { name: 'Unassigned', ini: '?', craft: 'BACKLOG' }];
    const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() + (i - 1) * 86400000).toISOString().slice(0, 10));
    const activeWos = state.data.workOrders.filter((w) => !['COMP', 'CLOSE'].includes(w.status));
    root.innerHTML = `<div class="app-bar"><div><h1>Graphical Assignment &amp; Labor Scheduler</h1></div></div><div class="panel"><div class="gantt-wrap"><div class="gantt-grid"><div class="gantt-row gantt-head"><div class="gantt-cell">Craft / Tech</div>${days.map((d) => `<div class="gantt-cell tabular">${d.slice(5)}</div>`).join('')}</div>${techs.map((t) => {
      const tw = activeWos.filter((w) => (w.assigned_tech || 'Unassigned') === t.name), hrs = tw.reduce((a, w) => a + (w.est_labor_hrs || 2), 0), pct = Math.min(100, Math.round((hrs / 40) * 100));
      return `<div class="gantt-row"><div class="gantt-cell"><div style="display:flex;align-items:center;gap:8px;"><span class="actor-avatar" style="width:26px;height:26px;font-size:11px;">${t.ini}</span><div><strong>${esc(t.name)}</strong><div style="font-size:11px;color:var(--text-subtle);">${hrs}h / 40h</div></div></div><div class="hbar-track" style="margin-top:5px;height:5px;"><div class="hbar-fill" style="width:${pct}%;"></div></div></div>${days.map((day) => `<div class="gantt-cell">${tw.filter((w) => w.target_start === day).map((w) => `<div class="gantt-bar ${w.priority === 1 ? 'p1' : ''}" data-sw="${w.id}"><div class="mono" style="font-weight:700;">${esc(w.wo_num)}</div><div>${esc(w.description.slice(0, 24))}</div></div>`).join('')}</div>`).join('')}</div>`;
    }).join('')}</div></div></div>`;
    root.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
      const wo = state.data.workOrders.find((w) => w.id === Number(b.dataset.sw));
      openModal(`Schedule ${wo.wo_num}`, `<form id="sf" class="field-grid-2"><div class="field full"><label for="s-t">Technician</label><select id="s-t" class="select" name="assigned_tech">${techs.map((t) => `<option ${wo.assigned_tech === t.name ? 'selected' : ''}>${t.name}</option>`).join('')}</select></div><div class="field"><label for="s-s">Start</label><input id="s-s" type="date" class="input" name="target_start" value="${esc(wo.target_start)}"/></div><div class="field"><label for="s-f">Finish</label><input id="s-f" type="date" class="input" name="target_finish" value="${esc(wo.target_finish)}"/></div><div class="field full"><button class="btn btn-primary">Save</button></div></form>`);
      document.getElementById('sf').addEventListener('submit', async (e) => { e.preventDefault(); await api(`/api/work-orders/${wo.id}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('Rescheduled.'); await refreshAll(); });
    }));
  }

  function renderWoList(root) {
    const wos = state.data.workOrders.filter((w) => (!state.woStatusFilter || w.status === state.woStatusFilter) && matchSearch(w, ['wo_num', 'description', 'asset_num', 'location_code', 'assigned_tech']));
    root.innerHTML = `
      <div class="app-bar"><div><h1>Work Order Tracking (WOTRACK)</h1></div><div style="display:flex;gap:8px;"><select class="select" id="wo-sf" aria-label="Filter status"><option value="">All</option>${['WAPPR', 'APPR', 'INPRG', 'WMATL', 'COMP', 'CLOSE'].map((s) => `<option ${state.woStatusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}</select>${hasPerm('exportCsv') ? '<a class="btn btn-secondary" href="/api/export/work-orders.csv">CSV</a>' : ''}${hasPerm('createWo') ? '<button class="btn btn-primary" id="wn">+ Work Order</button>' : ''}</div></div>
      <div class="panel"><div class="table-wrap"><table>
        <thead><tr><th>WO #</th><th>Description</th><th>Site</th><th>Status</th><th>Pri</th><th>Tech</th><th>Act Cost</th></tr></thead>
        <tbody>${wos.map((w) => `<tr class="row-link" data-wr="${w.id}"><td class="mono"><strong>${esc(w.wo_num)}</strong></td><td>${esc(w.description)}</td><td class="mono">${esc(w.site_id)}</td><td><span class="tag ${tagCls(w.status)}">${esc(w.status)}</span></td><td>P${w.priority}</td><td>${esc(w.assigned_tech)}</td><td class="tabular">${fmtMoney(w.act_labor_cost + w.act_mat_cost)}</td></tr>`).join('')}</tbody>
      </table></div></div>`;
    document.getElementById('wo-sf').addEventListener('change', (e) => { state.woStatusFilter = e.target.value; renderWoList(root); });
    document.getElementById('wn')?.addEventListener('click', () => openNewWoModal());
    root.querySelectorAll('[data-wr]').forEach((tr) => tr.addEventListener('click', async () => { state.selectedWoId = Number(tr.dataset.wr); state.woTab = 'main'; await loadWoDetail(state.selectedWoId); renderApp(); }));
  }

  function renderPhotosPanel(host, entityType, entityId, attachments = []) {
    host.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>S3 / Field Proof Photos (${attachments.length})</h3>
          <span class="tag tag-neutral">Driver: ${esc((state.platform?.storageDriver || 'local').toUpperCase())}</span>
        </div>
        <div class="panel-body">
          ${hasPerm('uploadAttachments') ? `
          <form id="att-upload-form" class="field-grid-2">
            <div class="field"><label for="att-file">Capture / Upload Photo or PDF</label><input id="att-file" type="file" accept="image/*,.pdf" capture="environment" class="input" required /></div>
            <div class="field"><label for="att-cap">Caption / Tag (Before / After / Inspection)</label><input id="att-cap" class="input" placeholder="e.g. Chiller motor bearing housing before LOTO" /></div>
            <div class="field full"><button class="btn btn-primary" type="submit">Upload Photo Attachment</button></div>
          </form>` : ''}
          <div class="photo-grid">
            ${attachments.map((att) => `
              <div class="photo-card">
                ${att.mime_type.startsWith('image/')
                  ? `<img class="photo-thumb" src="/api/attachments/${att.id}/file" alt="${esc(att.caption || att.file_name)}" />`
                  : `<div class="photo-thumb" style="display:grid;place-items:center;color:#fff;font-weight:700;">PDF</div>`}
                <div class="photo-meta">
                  <div><strong>${esc(att.caption || att.file_name)}</strong></div>
                  <div class="sub mono">${esc(att.storage_driver.toUpperCase())} · ${Math.max(1, Math.round((att.byte_size || 0) / 1024))} KB</div>
                </div>
              </div>
            `).join('') || '<div class="sub" style="margin-top:10px;">No photos attached yet.</div>'}
          </div>
        </div>
      </div>
    `;
    document.getElementById('att-upload-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = document.getElementById('att-file').files[0];
      if (!file) return;
      const caption = document.getElementById('att-cap').value.trim();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      await api('/api/attachments', {
        method: 'POST',
        body: JSON.stringify({ entity_type: entityType, entity_id: entityId, file_name: file.name, mime_type: file.type || 'image/png', data_base64: dataUrl, caption })
      });
      toast('Photo uploaded');
      await refreshAll();
    });
  }

  function renderWoRecord(root) {
    const d = state.woDetail, w = d.workOrder, atts = d.attachments || [];
    const flow = ['WAPPR', 'APPR', 'INPRG', 'COMP', 'CLOSE'], idx = flow.indexOf(w.status === 'WMATL' ? 'APPR' : w.status);
    const trans = { WAPPR: ['APPR', 'WMATL'], APPR: ['INPRG', 'WMATL'], INPRG: ['WMATL', 'COMP'], WMATL: ['APPR', 'INPRG'], COMP: ['CLOSE'], CLOSE: [] }[w.status] || [];
    root.innerHTML = `
      <div class="app-bar"><div><button class="btn btn-sm btn-secondary" id="wb">&larr; List</button> <strong class="mono">${esc(w.wo_num)}</strong> <span class="tag ${tagCls(w.status)}">${esc(w.status)}</span></div><div style="display:flex;gap:8px;">${(w.loto_required && !w.loto_verified && hasPerm('updateWo')) ? '<button class="btn btn-secondary" id="vl">Verify LOTO</button>' : ''}${hasPerm('updateWo') ? trans.map((s) => `<button class="btn btn-primary" data-ws="${s}">&rarr; ${s}</button>`).join('') : ''}</div></div>
      <div class="stepper">${flow.map((s, i) => `<div class="step-node ${i < idx ? 'done' : i === idx ? 'current' : ''}"><span class="step-dot">${i < idx ? '&#10003;' : i + 1}</span><span class="mono">${s}</span></div>${i < 4 ? '<div class="step-line"></div>' : ''}`).join('')}</div>
      <div class="record-tabs">${[['main', 'Work Order'], ['plans', `Tasks (${d.tasks.length})`], ['actuals', 'Actuals'], ['photos', `Photos (${atts.length})`], ['failure', 'Failure'], ['log', `Audit (${d.auditLogs.length})`]].map(([k, l]) => `<button class="record-tab ${state.woTab === k ? 'active' : ''}" data-wt="${k}">${l}</button>`).join('')}</div>
      <div id="wth"></div>`;
    document.getElementById('wb').addEventListener('click', () => { state.selectedWoId = null; renderApp(); });
    document.getElementById('vl')?.addEventListener('click', async () => { await api(`/api/work-orders/${w.id}`, { method: 'PATCH', body: JSON.stringify({ loto_verified: 1 }) }); toast('LOTO verified'); await refreshAll(); });
    root.querySelectorAll('[data-ws]').forEach((b) => b.addEventListener('click', async () => { try { await api(`/api/work-orders/${w.id}`, { method: 'PATCH', body: JSON.stringify({ status: b.dataset.ws }) }); toast(`${w.wo_num} -> ${b.dataset.ws}`); await refreshAll(); } catch (err) { toast(err.message, true); } }));
    root.querySelectorAll('[data-wt]').forEach((b) => b.addEventListener('click', () => { state.woTab = b.dataset.wt; renderWoRecord(root); }));
    const h = document.getElementById('wth');
    if (state.woTab === 'main') {
      h.innerHTML = `<div class="panel"><div class="panel-body"><div class="field-grid"><div class="field"><label>Site / Loc</label><div class="ro-val mono">${esc(w.site_id)} · ${esc(w.location_code)}</div></div><div class="field"><label>Asset</label><div class="ro-val mono">${esc(w.asset_num || '—')}</div></div><div class="field"><label>Actual Cost</label><div class="ro-val">${fmtMoney(w.act_labor_cost + w.act_mat_cost)}</div></div><div class="field full"><label>Description</label><div class="ro-val">${esc(w.long_description || w.description)}</div></div></div></div></div>`;
    } else if (state.woTab === 'plans') {
      h.innerHTML = `<div class="panel"><table><thead><tr><th>Seq</th><th>Task</th><th>Status</th><th>Action</th></tr></thead><tbody>${d.tasks.map((t) => `<tr><td class="mono">${t.task_seq}</td><td>${esc(t.description)}</td><td><span class="tag ${tagCls(t.status)}">${esc(t.status)}</span></td><td>${(t.status !== 'COMP' && hasPerm('updateWo')) ? `<button class="btn btn-sm btn-primary" data-tc="${t.id}">Complete</button>` : '—'}</td></tr>`).join('') || '<tr><td colspan="4">No tasks</td></tr>'}</tbody></table></div>`;
      h.querySelectorAll('[data-tc]').forEach((b) => b.addEventListener('click', async () => { await api(`/api/wo-tasks/${b.dataset.tc}`, { method: 'PATCH', body: JSON.stringify({ status: 'COMP' }) }); await refreshAll(); }));
    } else if (state.woTab === 'actuals') {
      h.innerHTML = `<div class="grid-2"><div class="panel"><div class="panel-head"><h3>Labor</h3></div><div class="panel-body">${hasPerm('postActuals') ? `<form id="lf" class="field-grid-2"><div class="field"><label for="lh">Hrs</label><input id="lh" type="number" step="0.5" class="input" name="regular_hrs" value="2"/></div><div class="field"><button class="btn btn-primary" style="margin-top:18px;">Post Labor</button></div></form>` : ''}<table>${d.laborActuals.map((l) => `<tr><td>${esc(l.technician)}</td><td>${l.regular_hrs}h</td><td>${fmtMoney(l.line_cost)}</td></tr>`).join('')}</table></div></div><div class="panel"><div class="panel-head"><h3>Materials</h3></div><div class="panel-body">${hasPerm('postActuals') ? `<form id="mf" class="field-grid-2"><div class="field"><label for="mi">Item</label><select id="mi" class="select" name="item_id">${state.data.inventory.map((i) => `<option value="${i.id}">${esc(i.item_num)} (${i.cur_bal})</option>`).join('')}</select></div><div class="field"><label for="mq">Qty</label><input id="mq" type="number" class="input" name="quantity" value="1" min="1"/></div><div class="field full"><button class="btn btn-primary">Issue Part</button></div></form>` : ''}<table>${d.materialActuals.map((m) => `<tr><td class="mono">${esc(m.item_num)}</td><td>${m.quantity}</td><td>${fmtMoney(m.line_cost)}</td></tr>`).join('')}</table></div></div></div>`;
      document.getElementById('lf')?.addEventListener('submit', async (e) => { e.preventDefault(); const r = await api(`/api/work-orders/${w.id}/labor`, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); toast(r.offlineQueued ? 'Queued offline in IndexedDB' : 'Labor posted'); await refreshAll(); });
      document.getElementById('mf')?.addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await api(`/api/work-orders/${w.id}/materials`, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); toast(r.offlineQueued ? 'Queued offline in IndexedDB' : 'Material issued'); await refreshAll(); } catch (err) { toast(err.message, true); } });
    } else if (state.woTab === 'photos') {
      renderPhotosPanel(h, 'WO', w.id, atts);
    } else if (state.woTab === 'failure') {
      h.innerHTML = `<div class="panel"><div class="panel-body"><form id="ff" class="field-grid"><div class="field"><label for="f1">Class</label><input id="f1" class="input" name="failure_class" value="${esc(w.failure_class || '')}"/></div><div class="field"><label for="f2">Problem</label><input id="f2" class="input" name="problem_code" value="${esc(w.problem_code || '')}"/></div><div class="field"><label for="f3">Cause</label><input id="f3" class="input" name="cause_code" value="${esc(w.cause_code || '')}"/></div><div class="field"><label for="f4">Remedy</label><input id="f4" class="input" name="remedy_code" value="${esc(w.remedy_code || '')}"/></div>${hasPerm('updateWo') ? '<div class="field full"><button class="btn btn-primary">Save</button></div>' : ''}</form></div></div>`;
      document.getElementById('ff')?.addEventListener('submit', async (e) => { e.preventDefault(); await api(`/api/work-orders/${w.id}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); toast('Saved'); await refreshAll(); });
    } else {
      h.innerHTML = `<div class="panel"><div class="panel-body">${d.auditLogs.map((l) => `<div style="padding:6px 0;border-bottom:1px solid var(--border);"><span class="tag tag-neutral">${esc(l.action)}</span> <strong>${esc(l.actor)}</strong> — ${esc(l.memo)}</div>`).join('')}</div></div>`;
    }
  }

  function renderAssetsList(root) {
    const assets = state.data.assets.filter((a) => matchSearch(a, ['asset_num', 'description', 'location_code', 'site_id']));
    root.innerHTML = `<div class="app-bar"><div><h1>Assets Master</h1></div><div style="display:flex;gap:8px;">${hasPerm('exportCsv') ? '<a class="btn btn-secondary" href="/api/export/assets.csv">Export CSV</a>' : ''}${hasPerm('manageAssets') ? '<button class="btn btn-primary" id="na">+ New Asset</button>' : ''}</div></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>Asset #</th><th>Description</th><th>Site / Loc</th><th>Status</th><th>Health</th><th>YTD</th></tr></thead><tbody>${assets.map((a) => `<tr class="row-link" data-ar="${a.id}"><td class="mono"><strong>${esc(a.asset_num)}</strong></td><td>${esc(a.description)}</td><td class="mono">${esc(a.site_id)} · ${esc(a.location_code)}</td><td><span class="tag ${tagCls(a.status)}">${esc(a.status)}</span></td><td><span class="tag ${a.health_score < 70 ? 'tag-crit' : 'tag-operating'}">${a.health_score}/100</span></td><td class="tabular">${fmtMoney(a.ytd_cost)}</td></tr>`).join('')}</tbody></table></div></div>`;
    document.getElementById('na')?.addEventListener('click', openNewAssetModal);
    root.querySelectorAll('[data-ar]').forEach((tr) => tr.addEventListener('click', async () => { state.selectedAssetId = Number(tr.dataset.ar); state.assetTab = 'main'; await loadAssetDetail(state.selectedAssetId); renderApp(); }));
  }

  function renderAssetRecord(root) {
    const d = state.assetDetail, a = d.asset, atts = d.attachments || [];
    root.innerHTML = `<div class="app-bar"><div><button class="btn btn-sm btn-secondary" id="ab">&larr; List</button> <strong class="mono">${esc(a.asset_num)}</strong> — ${esc(a.description)}</div></div><div class="record-tabs">${[['main', 'Asset'], ['meters', `Meters (${d.meters.length})`], ['bom', `BOM (${d.spareParts.length})`], ['photos', `Photos (${atts.length})`], ['hist', `History (${d.workHistory.length})`]].map(([k, l]) => `<button class="record-tab ${state.assetTab === k ? 'active' : ''}" data-at="${k}">${l}</button>`).join('')}</div><div id="ah"></div>`;
    document.getElementById('ab').addEventListener('click', () => { state.selectedAssetId = null; renderApp(); });
    root.querySelectorAll('[data-at]').forEach((b) => b.addEventListener('click', () => { state.assetTab = b.dataset.at; renderAssetRecord(root); }));
    const h = document.getElementById('ah');
    if (state.assetTab === 'main') h.innerHTML = `<div class="panel"><div class="panel-body"><div class="field-grid"><div class="field"><label>Site / Loc</label><div class="ro-val mono">${esc(a.site_id)} · ${esc(a.location_code)}</div></div><div class="field"><label>Health / YTD</label><div class="ro-val">${a.health_score}/100 · ${fmtMoney(a.ytd_cost)}</div></div><div class="field"><label>GL Account</label><div class="ro-val mono">${esc(a.gl_account)}</div></div></div></div></div>`;
    else if (state.assetTab === 'meters') h.innerHTML = `<div class="panel"><table><thead><tr><th>Meter</th><th>Last</th><th>Crit</th></tr></thead><tbody>${d.meters.map((m) => `<tr><td class="mono">${esc(m.meter_name)}</td><td>${m.last_reading} ${esc(m.unit)}</td><td>${m.critical_threshold ?? '—'}</td></tr>`).join('')}</tbody></table></div>`;
    else if (state.assetTab === 'bom') h.innerHTML = `<div class="panel"><table><thead><tr><th>Item</th><th>Description</th><th>Bal</th></tr></thead><tbody>${d.spareParts.map((s) => `<tr><td class="mono">${esc(s.item_num)}</td><td>${esc(s.description)}</td><td>${s.cur_bal}</td></tr>`).join('') || '<tr><td colspan="3">None</td></tr>'}</tbody></table></div>`;
    else if (state.assetTab === 'photos') renderPhotosPanel(h, 'ASSET', a.id, atts);
    else h.innerHTML = `<div class="panel"><table><thead><tr><th>WO</th><th>Description</th><th>Status</th></tr></thead><tbody>${d.workHistory.map((w) => `<tr><td class="mono">${esc(w.wo_num)}</td><td>${esc(w.description)}</td><td><span class="tag ${tagCls(w.status)}">${esc(w.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
  }

  function renderLocations(root) {
    const locs = state.data.locations, byP = (pid, d = 0) => locs.filter((l) => (l.parent_id || null) === pid).flatMap((l) => [{ ...l, d }, ...byP(l.id, d + 1)]);
    root.innerHTML = `<div class="app-bar"><div><h1>Locations Hierarchy</h1></div>${hasPerm('manageLocations') ? '<button class="btn btn-primary" id="nl">+ New Location</button>' : ''}</div><div class="panel"><table><thead><tr><th>Code</th><th>Description</th><th>Site</th><th>GL</th><th>Assets</th></tr></thead><tbody>${byP(null).map((l) => `<tr><td class="mono" style="padding-left:${12 + l.d * 20}px;"><strong>${esc(l.location_code)}</strong></td><td>${esc(l.description)}</td><td class="mono">${esc(l.site_id)}</td><td class="mono">${esc(l.gl_account)}</td><td>${l.asset_count}</td></tr>`).join('')}</tbody></table></div>`;
    document.getElementById('nl')?.addEventListener('click', openNewLocationModal);
  }

  function renderMeters(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Meters &amp; CBM Health</h1></div></div><div class="panel"><table><thead><tr><th>Asset</th><th>Meter</th><th>Reading</th><th>Warn / Crit</th><th>Health</th><th>Update</th></tr></thead><tbody>${state.data.meters.map((m) => `<tr><td class="mono"><strong>${esc(m.asset_num)}</strong></td><td class="mono">${esc(m.meter_name)}</td><td><strong>${m.last_reading} ${esc(m.unit)}</strong></td><td>${m.warning_threshold ?? '—'} / ${m.critical_threshold ?? '—'}</td><td><span class="tag ${m.health_score < 70 ? 'tag-crit' : 'tag-operating'}">${m.health_score}/100</span></td><td>${hasPerm('recordMeters') ? `<form class="mf" data-id="${m.id}" style="display:flex;gap:6px;"><input type="number" step="0.1" class="input" name="val" aria-label="Meter ${esc(m.meter_name)}" value="${m.last_reading}" style="width:90px;"/><button class="btn btn-sm btn-primary">Post</button></form>` : 'Read-only'}</td></tr>`).join('')}</tbody></table></div>`;
    root.querySelectorAll('.mf').forEach((f) => f.addEventListener('submit', async (e) => { e.preventDefault(); const res = await api(`/api/meters/${f.dataset.id}/readings`, { method: 'POST', body: JSON.stringify({ reading_value: Number(new FormData(f).get('val')) }) }); toast(res.alertWorkOrder ? `CBM Alert: ${res.alertWorkOrder.wo_num}` : 'Meter updated', Boolean(res.alertWorkOrder)); await refreshAll(); }));
  }

  function renderPmList(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Preventive Maintenance</h1></div>${hasPerm('managePm') ? '<button class="btn btn-primary" id="np">+ New PM</button>' : ''}</div><div class="panel"><table><thead><tr><th>PM #</th><th>Description</th><th>Site / Asset</th><th>Next Due</th><th>Action</th></tr></thead><tbody>${state.data.pms.map((p) => `<tr><td class="mono"><strong>${esc(p.pm_num)}</strong></td><td>${esc(p.description)}</td><td class="mono">${esc(p.site_id)} · ${esc(p.asset_num)}</td><td>${esc(p.next_due_date)}</td><td>${hasPerm('managePm') ? `<button class="btn btn-sm btn-primary" data-gp="${p.id}">Generate WO</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
    document.getElementById('np')?.addEventListener('click', openNewPmModal);
    root.querySelectorAll('[data-gp]').forEach((b) => b.addEventListener('click', async () => { const r = await api(`/api/pm/${b.dataset.gp}/generate`, { method: 'POST', body: '{}' }); toast(`Generated ${r.workOrder.wo_num}`); await refreshAll(); }));
  }

  function renderRoutes(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Inspection Routes</h1></div></div>` + state.data.routes.map((r) => `<div class="panel"><div class="panel-head"><h3><span class="mono">${esc(r.route_num)}</span> — ${esc(r.description)}</h3>${hasPerm('manageRoutes') ? `<button class="btn btn-sm btn-primary" data-gr="${r.id}">Generate Route WO</button>` : ''}</div><table><thead><tr><th>Stop</th><th>Location</th><th>Asset</th><th>Task</th></tr></thead><tbody>${state.data.routeStops.filter((s) => s.route_id === r.id).map((s) => `<tr><td class="mono">${s.stop_seq}</td><td class="mono">${esc(s.location_code)}</td><td class="mono">${esc(s.asset_num || '—')}</td><td>${esc(s.description)}</td></tr>`).join('')}</tbody></table></div>`).join('');
    root.querySelectorAll('[data-gr]').forEach((b) => b.addEventListener('click', async () => { const r = await api(`/api/routes/${b.dataset.gr}/generate`, { method: 'POST', body: '{}' }); toast(`Generated ${r.workOrder.wo_num}`); await refreshAll(); }));
  }

  function renderJobPlans(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Job Plans</h1></div>${hasPerm('managePm') ? '<button class="btn btn-primary" id="njp">+ New Job Plan</button>' : ''}</div>` + state.data.jobPlans.map((jp) => `<div class="panel"><div class="panel-head"><h3><span class="mono">${esc(jp.jp_num)}</span> — ${esc(jp.description)}</h3><span class="tag tag-neutral">${jp.est_duration_hrs}h</span></div></div>`).join('');
    document.getElementById('njp')?.addEventListener('click', openNewJobPlanModal);
  }

  function renderInventory(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Storeroom &amp; Item Master</h1></div>${hasPerm('manageInventory') ? '<button class="btn btn-primary" id="ni">+ New Item</button>' : ''}</div><div class="panel"><table><thead><tr><th>Item #</th><th>Description</th><th>Bin</th><th>Bal / Min</th><th>Cost</th><th>Action</th></tr></thead><tbody>${state.data.inventory.map((i) => `<tr><td class="mono"><strong>${esc(i.item_num)}</strong></td><td>${esc(i.description)}</td><td class="mono">${esc(i.bin_num)}</td><td><span class="tag ${i.cur_bal <= i.min_level ? 'tag-crit' : 'tag-operating'}">${i.cur_bal} / ${i.min_level}</span></td><td>${fmtMoney(i.unit_cost)}</td><td>${hasPerm('managePo') ? `<button class="btn btn-sm btn-primary" data-ro="${i.id}">Reorder (+${i.reorder_qty})</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
    document.getElementById('ni')?.addEventListener('click', openNewItemModal);
    root.querySelectorAll('[data-ro]').forEach((b) => b.addEventListener('click', async () => { const r = await api(`/api/inventory/${b.dataset.ro}/reorder`, { method: 'POST', body: '{}' }); toast(`Created ${r.purchaseOrder.po_num}`); await refreshAll(); }));
  }

  function renderPurchaseOrders(root) {
    root.innerHTML = `<div class="app-bar"><div><h1>Purchase Orders &amp; Receiving</h1></div></div><div class="panel"><table><thead><tr><th>PO #</th><th>Vendor</th><th>Status</th><th>Total</th><th>Action</th></tr></thead><tbody>${state.data.purchaseOrders.map((po) => `<tr><td class="mono"><strong>${esc(po.po_num)}</strong></td><td>${esc(po.vendor_name)}</td><td><span class="tag ${tagCls(po.status)}">${esc(po.status)}</span></td><td>${fmtMoney(po.total_cost)}</td><td>${hasPerm('managePo') ? `${po.status === 'WAPPR' ? `<button class="btn btn-sm btn-secondary" data-pa="${po.id}">Approve</button> ` : ''}${po.status !== 'CLOSE' ? `<button class="btn btn-sm btn-success" data-pr="${po.id}">Receive</button>` : 'Closed'}` : 'Read-only'}</td></tr>`).join('')}</tbody></table></div>`;
    root.querySelectorAll('[data-pa]').forEach((b) => b.addEventListener('click', async () => { await api(`/api/purchase-orders/${b.dataset.pa}/approve`, { method: 'POST', body: '{}' }); toast('Approved'); await refreshAll(); }));
    root.querySelectorAll('[data-pr]').forEach((b) => b.addEventListener('click', async () => { await api(`/api/purchase-orders/${b.dataset.pr}/receive`, { method: 'POST', body: '{}' }); toast('Received into storeroom'); await refreshAll(); }));
  }

  function renderFailureCodes(root) {
    const p = state.data.startCenter?.failurePareto || {};
    root.innerHTML = `<div class="app-bar"><div><h1>Failure Codes &amp; Pareto</h1></div></div><div class="panel"><div class="panel-body">${Object.entries(p).map(([k, v]) => `<span class="tag tag-crit" style="margin-right:8px;">${esc(k)}: ${v}</span>`).join('') || 'None'}</div></div><div class="panel"><table><thead><tr><th>Class</th><th>Problem</th><th>Cause</th><th>Remedy</th><th>Description</th></tr></thead><tbody>${state.data.failureCodes.map((f) => `<tr><td class="mono">${esc(f.failure_class)}</td><td class="mono">${esc(f.problem_code)}</td><td class="mono">${esc(f.cause_code)}</td><td class="mono">${esc(f.remedy_code)}</td><td>${esc(f.description)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // ==================== MODALS ====================
  function openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal-backdrop').classList.remove('hidden');
  }
  function closeModal() { document.getElementById('modal-backdrop').classList.add('hidden'); }

  function openNewSrModal(p = {}) {
    openModal('Submit Service Request', `<form id="m-sr" class="field-grid-2"><div class="field full"><label for="srd">Summary</label><input id="srd" class="input" name="description" required/></div><div class="field"><label for="srl">Location</label><select id="srl" class="select" name="location_id">${state.data.locations.map((l) => `<option value="${l.id}" ${Number(p.location_id) === l.id ? 'selected' : ''}>${esc(l.site_id)} · ${esc(l.location_code)}</option>`).join('')}</select></div><div class="field"><label for="srp">Priority</label><select id="srp" class="select" name="priority"><option value="1">1 (Critical 2h)</option><option value="2" selected>2 (High 8h)</option><option value="3">3 (Medium 24h)</option></select></div><div class="field full"><button class="btn btn-primary">Submit SR</button></div></form>`);
    document.getElementById('m-sr').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/service-requests', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Submitted ${r.serviceRequest.sr_num}`); await refreshAll(); });
  }

  function openNewWoModal() {
    openModal('New Work Order', `<form id="m-wo" class="field-grid-2"><div class="field full"><label for="wd">Description</label><input id="wd" class="input" name="description" required/></div><div class="field"><label for="wl">Location</label><select id="wl" class="select" name="location_id">${state.data.locations.map((l) => `<option value="${l.id}">${esc(l.site_id)} · ${esc(l.location_code)}</option>`).join('')}</select></div><div class="field"><label for="wt">Type</label><select id="wt" class="select" name="work_type"><option>CM</option><option>EM</option><option>PM</option></select></div><div class="field full"><button class="btn btn-primary">Create WO</button></div></form>`);
    document.getElementById('m-wo').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/work-orders', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Created ${r.workOrder.wo_num}`); await refreshAll(); });
  }

  function openNewReservationModal(p = {}) {
    const today = new Date().toISOString().slice(0, 10);
    openModal('Book Room / Desk', `<form id="m-res" class="field-grid-2"><div class="field full"><label for="rt">Meeting / Booking Title</label><input id="rt" class="input" name="title" required/></div><div class="field"><label for="rl">Space</label><select id="rl" class="select" name="location_id">${state.data.locations.filter((l) => l.map_w > 0).map((l) => `<option value="${l.id}" ${Number(p.location_id) === l.id ? 'selected' : ''}>${esc(l.site_id)} · ${esc(l.location_code)}</option>`).join('')}</select></div><div class="field"><label for="rd">Date</label><input id="rd" type="date" class="input" name="res_date" value="${today}" required/></div><div class="field"><label for="rs">Start</label><input id="rs" type="time" class="input" name="start_time" value="14:00" required/></div><div class="field"><label for="re">End</label><input id="re" type="time" class="input" name="end_time" value="15:00" required/></div><div class="field full"><button class="btn btn-primary">Confirm Reservation</button></div></form>`);
    document.getElementById('m-res').addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await api('/api/reservations', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Booked ${r.reservation.res_num}`); await refreshAll(); } catch (err) { toast(err.message, true); } });
  }

  function openNewLeaseModal() {
    openModal('New Real Estate Lease', `<form id="m-lse" class="field-grid-2"><div class="field full"><label for="lc">Contract Title</label><input id="lc" class="input" name="contract_title" required/></div><div class="field"><label for="ls">Site</label><select id="ls" class="select" name="site_id">${state.sites.map((s) => `<option>${esc(s.site_id)}</option>`).join('')}</select></div><div class="field"><label for="ll">Landlord</label><input id="ll" class="input" name="landlord" required/></div><div class="field"><label for="lr">Monthly Rent ($)</label><input id="lr" type="number" class="input" name="monthly_rent" value="35000"/></div><div class="field"><label for="la">Area (m²)</label><input id="la" type="number" class="input" name="area_sqm" value="1200"/></div><div class="field full"><button class="btn btn-primary">Save Lease</button></div></form>`);
    document.getElementById('m-lse').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/leases', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Saved ${r.lease.lease_num}`); await refreshAll(); });
  }

  function openNewAssetModal() {
    openModal('New Asset', `<form id="m-ast" class="field-grid-2"><div class="field full"><label for="ad">Description</label><input id="ad" class="input" name="description" required/></div><div class="field"><label for="al">Location</label><select id="al" class="select" name="location_id">${state.data.locations.map((l) => `<option value="${l.id}">${esc(l.location_code)}</option>`).join('')}</select></div><div class="field"><label for="at">Type</label><input id="at" class="input" name="asset_type" value="MOTOR"/></div><div class="field full"><button class="btn btn-primary">Register Asset</button></div></form>`);
    document.getElementById('m-ast').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/assets', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Registered ${r.asset.asset_num}`); await refreshAll(); });
  }

  function openNewLocationModal() {
    openModal('Add Spatial Zone / Location', `<form id="m-loc" class="field-grid-2"><div class="field"><label for="lk">Location Code</label><input id="lk" class="input" name="location_code" required placeholder="RYD-12-CONF"/></div><div class="field"><label for="ls">Site</label><select id="ls" class="select" name="site_id">${state.sites.map((s) => `<option>${esc(s.site_id)}</option>`).join('')}</select></div><div class="field full"><label for="ld">Description</label><input id="ld" class="input" name="description" required/></div><div class="field"><label for="lg">GL Account</label><input id="lg" class="input" name="gl_account" value="6400-OPS"/></div><div class="field"><label for="la">Area (m²)</label><input id="la" type="number" class="input" name="area_sqm" value="250"/></div><div class="field full"><button class="btn btn-primary">Add Location</button></div></form>`);
    document.getElementById('m-loc').addEventListener('submit', async (e) => { e.preventDefault(); await api('/api/locations', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('Location added'); await refreshAll(); });
  }

  function openNewPmModal() {
    openModal('New PM Schedule', `<form id="m-pm" class="field-grid-2"><div class="field full"><label for="pd">Description</label><input id="pd" class="input" name="description" required/></div><div class="field"><label for="pa">Asset</label><select id="pa" class="select" name="asset_id">${state.data.assets.map((a) => `<option value="${a.id}">${esc(a.asset_num)}</option>`).join('')}</select></div><div class="field"><label for="pf">Freq (Days)</label><input id="pf" type="number" class="input" name="frequency" value="30"/></div><div class="field full"><button class="btn btn-primary">Create PM</button></div></form>`);
    document.getElementById('m-pm').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/pm', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast(`Created ${r.pm.pm_num}`); await refreshAll(); });
  }

  function openNewJobPlanModal() {
    openModal('New Job Plan', `<form id="m-jp" class="field-grid-2"><div class="field"><label for="jn">JP #</label><input id="jn" class="input" name="jp_num" required placeholder="JP-PUMP-01"/></div><div class="field"><label for="jh">Hours</label><input id="jh" type="number" class="input" name="est_duration_hrs" value="3"/></div><div class="field full"><label for="jd">Description</label><input id="jd" class="input" name="description" required/></div><div class="field full"><button class="btn btn-primary">Save Job Plan</button></div></form>`);
    document.getElementById('m-jp').addEventListener('submit', async (e) => { e.preventDefault(); await api('/api/job-plans', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('Job Plan saved'); await refreshAll(); });
  }

  function openNewItemModal() {
    openModal('New Storeroom Item', `<form id="m-itm" class="field-grid-2"><div class="field"><label for="in">Item #</label><input id="in" class="input" name="item_num" required placeholder="ITM-GASK-09"/></div><div class="field"><label for="ib">Initial Bal</label><input id="ib" type="number" class="input" name="cur_bal" value="10"/></div><div class="field full"><label for="id">Description</label><input id="id" class="input" name="description" required/></div><div class="field full"><button class="btn btn-primary">Add Item</button></div></form>`);
    document.getElementById('m-itm').addEventListener('submit', async (e) => { e.preventDefault(); await api('/api/inventory', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('Item added'); await refreshAll(); });
  }

  function openNewSiteModal() {
    openModal('Add Company Site', `<form id="m-site" class="field-grid-2"><div class="field"><label for="si">Site ID</label><input id="si" class="input" name="site_id" required placeholder="DAMMAM-02"/></div><div class="field"><label for="sc">City</label><input id="sc" class="input" name="city" required/></div><div class="field full"><label for="sd">Description</label><input id="sd" class="input" name="description" required/></div><div class="field full"><button class="btn btn-primary">Create Site</button></div></form>`);
    document.getElementById('m-site').addEventListener('submit', async (e) => { e.preventDefault(); await api('/api/admin/sites', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('Site created'); await refreshAll(); });
  }

  function openNewUserModal() {
    openModal('Onboard Company User', `<form id="m-usr" class="field-grid-2"><div class="field"><label for="uu">Username</label><input id="uu" class="input" name="username" required/></div><div class="field"><label for="ue">Email</label><input id="ue" type="email" class="input" name="email" required/></div><div class="field"><label for="uf">Full Name</label><input id="uf" class="input" name="full_name" required/></div><div class="field"><label for="ug">MAXGROUP</label><select id="ug" class="select" name="maxgroup"><option>MAXADMIN</option><option>PLANNER</option><option>TECHNICIAN</option><option>STOREROOM</option><option>REQUESTER</option></select></div><div class="field full"><label for="up">Initial Password</label><input id="up" type="password" class="input" name="password" required value="Farhan@2026"/></div><div class="field full"><button class="btn btn-primary">Create User</button></div></form>`);
    document.getElementById('m-usr').addEventListener('submit', async (e) => { e.preventDefault(); await api('/api/admin/users', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) }); closeModal(); toast('User created'); await refreshAll(); });
  }

  function openPermModal() {
    const a = state.actor;
    openModal(`MAXGROUP — ${a.group}`, `<p class="sub">${esc(a.summary)}</p><table><thead><tr><th>Capability</th><th>Policy</th></tr></thead><tbody>${Object.entries(a.permissions).map(([k, v]) => `<tr><td class="mono">${esc(k)}</td><td>${v ? '<span class="tag tag-operating">Allowed</span>' : '<span class="tag tag-crit">Blocked</span>'}</td></tr>`).join('')}</tbody></table>`);
  }

  async function doLogin(username, password) {
    try {
      await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      showAppShell();
      await refreshAll();
      toast(`Signed in as ${state.actor.user} (${state.actor.group})`);
    } catch (err) {
      toast(err.message, true);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    hydrateNavIcons();
    if (localStorage.getItem('farhan_eam_theme') === 'dark') document.body.classList.add('theme-dark');
    document.getElementById('theme-toggle').addEventListener('click', () => {
      document.body.classList.toggle('theme-dark');
      localStorage.setItem('farhan_eam_theme', document.body.classList.contains('theme-dark') ? 'dark' : 'light');
    });
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      doLogin(fd.get('username'), fd.get('password'));
    });
    document.querySelectorAll('[data-demo-login]').forEach((b) => b.addEventListener('click', () => doLogin(b.dataset.demoLogin, 'Farhan@2026')));
    document.getElementById('demo-account-select')?.addEventListener('change', (e) => {
      document.getElementById('login-user').value = e.target.value;
    });
    document.getElementById('demo-dir-go')?.addEventListener('click', () => {
      const sel = document.getElementById('demo-account-select');
      if (sel?.value) doLogin(sel.value, 'Farhan@2026');
    });
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      showAuthScreen();
      toast('Signed out');
    });
    document.getElementById('site-selector').addEventListener('change', (e) => { state.siteId = e.target.value; localStorage.setItem('farhan_eam_site', state.siteId); refreshAll(); });
    document.querySelectorAll('.nav-link').forEach((b) => b.addEventListener('click', () => switchApp(b.dataset.app)));
    document.getElementById('mobile-nav-btn').addEventListener('click', () => document.getElementById('nav-rail').classList.toggle('open'));
    document.getElementById('global-search').addEventListener('input', (e) => { state.search = e.target.value.trim(); renderApp(); });
    document.getElementById('new-sr-btn').addEventListener('click', () => openNewSrModal());
    document.getElementById('new-wo-btn').addEventListener('click', () => openNewWoModal());
    document.getElementById('perm-modal-btn').addEventListener('click', openPermModal);
    document.getElementById('modal-close').addEventListener('click', closeModal);

    async function replayOfflineQueue() {
      if (!window.FarhanOffline || !navigator.onLine) return;
      const r = await window.FarhanOffline.syncNow();
      await refreshSyncStatus();
      if (r.synced > 0) {
        toast(`Synced ${r.synced} offline field update(s)`);
        await refreshAll();
      } else if (r.errors.length) {
        toast(r.errors[0], true);
      }
    }
    window.addEventListener('online', replayOfflineQueue);
    window.addEventListener('offline', () => { refreshSyncStatus(); toast('Offline mode active — updates queue in IndexedDB'); });
    document.getElementById('pwa-sync-btn')?.addEventListener('click', replayOfflineQueue);

    bootstrapSession().catch((err) => toast(err.message, true));
  });
})();

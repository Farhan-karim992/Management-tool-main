(() => {
  'use strict';

  const DB_NAME = 'farhan_eam_offline_v1';
  const DB_VERSION = 1;
  const QUEUE_STORE = 'mutation_queue';
  const SNAP_STORE = 'snapshots';

  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(QUEUE_STORE)) db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
        if (!db.objectStoreNames.contains(SNAP_STORE)) db.createObjectStore(SNAP_STORE, { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function enqueue(url, options = {}) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).add({
        url,
        method: (options.method || 'POST').toUpperCase(),
        body: options.body || '{}',
        queuedAt: new Date().toISOString()
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function list() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(QUEUE_STORE, 'readonly');
        const req = tx.objectStore(QUEUE_STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function remove(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function count() {
    const items = await list();
    return items.length;
  }

  async function syncNow() {
    const items = await list();
    let synced = 0;
    const errors = [];
    for (const item of items) {
      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers: { 'Content-Type': 'application/json' },
          body: item.body
        });
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          errors.push(`${item.method} ${item.url}: ${payload.error || res.status}`);
          if (res.status >= 400 && res.status < 500 && res.status !== 409) {
            await remove(item.id);
          }
          continue;
        }
        await remove(item.id);
        synced += 1;
      } catch (err) {
        errors.push(err.message);
        break;
      }
    }
    return { synced, remaining: await count(), errors };
  }

  async function saveSnapshot(key, data) {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(SNAP_STORE, 'readwrite');
        tx.objectStore(SNAP_STORE).put({ key, data, savedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function loadSnapshot(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(SNAP_STORE, 'readonly');
        const req = tx.objectStore(SNAP_STORE).get(key);
        req.onsuccess = () => resolve(req.result?.data || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  window.FarhanOffline = { enqueue, list, count, syncNow, saveSnapshot, loadSnapshot };
})();

'use strict';

/* =====================================================================
   Storage
   IndexedDB takes the place of SQLite. Records are mirrored in memory so
   the services can query them like the EF Core DbSets.
   ===================================================================== */
const Db = (() => {
  const keys = { clothing: 'id', outfits: 'id', plans: 'date' };   // one plan per date, enforced by the key
  const names = Object.keys(keys);
  const tables = { clothing: new Map(), outfits: new Map(), plans: new Map() };
  const meta = {};
  let idb = null;

  const open = () => new Promise(resolve => {
    try {
      const request = indexedDB.open('lemora', 1);
      request.onupgradeneeded = () => {
        names.forEach(name => request.result.createObjectStore(name, { keyPath: keys[name] }));
        request.result.createObjectStore('meta', { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });

  const write = (stores, work) => new Promise((resolve, reject) => {
    if (!idb) return resolve();
    const tx = idb.transaction(stores, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(new Error(
      tx.error?.name === 'QuotaExceededError'
        ? 'This browser has run out of storage space. Remove a few photos and try again.'
        : 'This browser could not save the change. Reload the page and try again.'));
    work(tx);
  });

  const readAll = store => new Promise((resolve, reject) => {
    const request = idb.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const fill = data => names.forEach(name => {
    tables[name].clear();
    data[name].forEach(record => tables[name].set(record[keys[name]], record));
  });

  return {
    get isPersistent() { return Boolean(idb); },
    meta,

    async init(makeSample) {
      idb = await open();
      if (idb) {
        try {
          (await readAll('meta')).forEach(row => { meta[row.key] = row.value; });
          if (meta.ready) {
            const [clothing, outfits, plans] = await Promise.all(names.map(readAll));
            fill({ clothing, outfits, plans });
            return;
          }
        } catch { idb = null; }
      }
      await this.replaceAll(makeSample(), { ready: true, sample: true });
    },

    all: name => [...tables[name].values()],
    find: (name, key) => tables[name].get(key),
    nextId: name => Math.max(0, ...tables[name].keys()) + 1,

    async put(name, record) {
      await write([name], tx => tx.objectStore(name).put(record));
      tables[name].set(record[keys[name]], record);
    },
    async remove(name, key) {
      await write([name], tx => tx.objectStore(name).delete(key));
      tables[name].delete(key);
    },
    async setMeta(key, value) {
      await write(['meta'], tx => tx.objectStore('meta').put({ key, value }));
      meta[key] = value;
    },
    async replaceAll(data, flags) {
      await write([...names, 'meta'], tx => {
        names.forEach(name => {
          const store = tx.objectStore(name);
          store.clear();
          data[name].forEach(record => store.put(record));
        });
        Object.entries(flags).forEach(([key, value]) => tx.objectStore('meta').put({ key, value }));
      });
      fill(data);
      Object.assign(meta, flags);
    }
  };
})();

/* ---------- Dates are handled as local YYYY-MM-DD keys ---------- */
const Dates = {
  key: date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
  parse: key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); },
  today: () => Dates.key(new Date()),
  add: (key, days) => { const d = Dates.parse(key); d.setDate(d.getDate() + days); return Dates.key(d); },
  isValid: key => /^\d{4}-\d{2}-\d{2}$/.test(key) && Dates.key(Dates.parse(key)) === key,
  format: (key, options) => Dates.parse(key).toLocaleDateString('en-US', options),
  long: key => Dates.format(key, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  short: key => Dates.format(key, { weekday: 'short', month: 'short', day: 'numeric' })
};

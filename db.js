// IndexedDB helper with simple Promise API
const DB_NAME = 'restaurant-finance';
const DB_VERSION = 2;
const STORE = 'entries';
const INV_STORE = 'invoices';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('date', 'date');
        store.createIndex('type', 'type');
        store.createIndex('category', 'category');
      }
      if (!db.objectStoreNames.contains(INV_STORE)) {
        const inv = db.createObjectStore(INV_STORE, { keyPath: 'id', autoIncrement: true });
        inv.createIndex('date', 'date');
        inv.createIndex('number', 'number', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addEntry(entry) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).add(entry).onsuccess = (ev) => resolve(ev.target.result);
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllEntries() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteEntry(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id).onsuccess = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function clearAll() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear().onsuccess = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

// ---- Invoices helpers ----
async function addInvoice(inv) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(INV_STORE, 'readwrite');
    tx.objectStore(INV_STORE).add(inv).onsuccess = (ev) => resolve(ev.target.result);
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllInvoices() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(INV_STORE, 'readonly');
    const req = tx.objectStore(INV_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteInvoice(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(INV_STORE, 'readwrite');
    tx.objectStore(INV_STORE).delete(id).onsuccess = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

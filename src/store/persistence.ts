// Almacenamiento local: IndexedDB con respaldo en localStorage y, en último caso, memoria.
// Se guardan dos claves: `save` (estado actual) y `backup` (último estado válido cargado),
// para poder recuperarse de un guardado interrumpido o corrupto.

const DB = 'huellitas';
const STORE = 'kv';
const mem = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
const db = () => (dbPromise ??= openDb());

async function idbGet(key: string): Promise<string | undefined> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const r = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    r.onsuccess = () => resolve(r.result as string | undefined);
    r.onerror = () => reject(r.error);
  });
}
async function idbSet(key: string, value: string): Promise<void> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function kvGet(key: string): Promise<string | undefined> {
  try { const v = await idbGet(key); if (v !== undefined) return v; } catch { /* sigue */ }
  try { const v = localStorage.getItem(`huellitas:${key}`); if (v !== null) return v; } catch { /* sigue */ }
  return mem.get(key);
}

export async function kvSet(key: string, value: string): Promise<void> {
  mem.set(key, value);
  try { await idbSet(key, value); return; } catch { /* sigue */ }
  try { localStorage.setItem(`huellitas:${key}`, value); } catch { /* solo memoria */ }
}

/** Escritura síncrona de emergencia (pagehide): IndexedDB puede no llegar a confirmar. */
export function kvSetSync(key: string, value: string) {
  mem.set(key, value);
  try { localStorage.setItem(`huellitas:${key}`, value); } catch { /* nada */ }
  void idbSet(key, value).catch(() => {});
}

/** Pide al navegador que no elimine los datos por falta de espacio (Safari puede ignorarlo). */
export async function requestPersistence() {
  try { await navigator.storage?.persist?.(); } catch { /* nada */ }
}

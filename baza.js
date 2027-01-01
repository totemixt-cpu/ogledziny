// Pamięć telefonu (IndexedDB). Zapis uznajemy za udany dopiero po zakończeniu całej transakcji.
let db;
const baza = () => db ??= new Promise((ok, zle) => {
  const r = indexedDB.open('ogledziny', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('auta', { keyPath: 'id' });
    r.result.createObjectStore('zdjecia', { keyPath: ['auto', 'nr'] });
    r.result.createObjectStore('pliki', { keyPath: ['auto', 'nr'] });
  };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); };
  r.onerror = () => { db = null; zle(r.error); };
});
async function tx(sklepy, tryb, f) {
  const t = (await baza()).transaction(sklepy, tryb, tryb === 'readwrite' ? { durability: 'strict' } : undefined);
  return new Promise((ok, zle) => {
    let w;
    t.oncomplete = () => ok(w && w.result);
    t.onerror = t.onabort = () => zle(t.error || new Error('zapis przerwany'));
    w = f(t);
  });
}
const zakres = auto => IDBKeyRange.bound([auto, 0], [auto, Infinity]);
export const auta = () => tx(['auta'], 'readonly', t => t.objectStore('auta').getAll());
export const zapiszAuto = a => tx(['auta'], 'readwrite', t => t.objectStore('auta').put(a));
export const zdjecia = auto => tx(['zdjecia'], 'readonly', t => t.objectStore('zdjecia').getAll(zakres(auto)));
export const zmienZdjecie = z => tx(['zdjecia'], 'readwrite', t => t.objectStore('zdjecia').put(z));
export const plik = (auto, nr) => tx(['pliki'], 'readonly', t => t.objectStore('pliki').get([auto, nr]));
// Numer, opis i treść zdjęcia zapisują się razem albo wcale. bajty to ArrayBuffer, pewniejszy na iPhonie niż Blob.
export const dodajZdjecie = (auto, z, bajty) => tx(['auta', 'zdjecia', 'pliki'], 'readwrite', t => {
  t.objectStore('zdjecia').add(z); t.objectStore('pliki').add({ auto: z.auto, nr: z.nr, bajty });
  return t.objectStore('auta').put(auto);
});
export const usunZdjecie = z => tx(['zdjecia', 'pliki'], 'readwrite', t => {
  t.objectStore('pliki').delete([z.auto, z.nr]); return t.objectStore('zdjecia').delete([z.auto, z.nr]);
});
export const usunAuto = id => tx(['auta', 'zdjecia', 'pliki'], 'readwrite', t => {
  t.objectStore('zdjecia').delete(zakres(id)); t.objectStore('pliki').delete(zakres(id)); return t.objectStore('auta').delete(id);
});

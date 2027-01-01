// Funkcje bez interfejsu: kolejność zdjęć, ostrość, nazwy plików, EXIF i ZIP.
import { nadwozie } from './sylwetka.js';

export const POMIARY = ['Klapa tylna', 'Błotnik TP', 'Drzwi TP', 'Drzwi PP', 'Błotnik PP', 'Maska',
  'Błotnik PL', 'Drzwi PL', 'Drzwi TL', 'Błotnik TL', 'Dach'];
export const USZKODZENIA = 'Uszkodzenia';
export const BEZ_ZWIAZKU = 'Uszkodzenia bez związku';
export const PRZYMIAR = 'Uszkodzenie z przymiarem';
export const INNE = 'Pozostałe';
export const TOWARZYSTWA = ['TUW', 'TUZ', 'UNIQA', 'Allianz', 'PZU', 'Inne'];

const DODATKI = {
  TUW: ['Oświadczenie sprawcy', 'Oświadczenie klienta z kontem'],
  UNIQA: ['Oświadczenie sprawcy'],
  Allianz: ['Podpis klienta na mapce'],
};

// Kolejność taka, w jakiej zdjęcia są robione na oględzinach. ramka: kadr, w którym sprawdzana jest ostrość,
// (przymiar i zarys: tylko prowadzenie, bez kontroli ostrości), wiele: dowolna liczba zdjęć, opcja: nie liczy się do braków.
export function kolejnosc(towarzystwo) {
  const z = (nazwa, ramka = '') => ({ nazwa, ramka });
  const p = nazwa => ({ nazwa, ramka: 'miernik', pomiar: true });
  return [
    ...['Tył prawy', 'Przód prawy', 'Przód lewy', 'Tył lewy'].map(n => z(n, 'zarys')),
    p('Klapa tylna'), p('Błotnik TP'), z('Opona z rozmiarem'), p('Drzwi TP'), p('Drzwi PP'), p('Błotnik PP'),
    p('Maska'), p('Dach'), z('VIN', 'napis'), p('Błotnik PL'), p('Drzwi PL'), p('Drzwi TL'), p('Błotnik TL'),
    z(PRZYMIAR, 'przymiar'), { nazwa: USZKODZENIA, ramka: '', wiele: true }, { nazwa: BEZ_ZWIAZKU, ramka: '', wiele: true, opcja: true },
    z('Dowód, strona 1'), z('Dowód, strona 2'), z('Wnętrze'), z('Licznik', 'napis'),
    ...(DODATKI[towarzystwo] || []).map(n => z(n)),
  ];
}

// Nazwy części takie jak w drukach.
const bok = (y, e) => [`Błotnik przedni ${y}`, `Nadkole przednie ${e}`, `Poszerzenie nadkola przedniego ${e}go`, `Obręcz koła przedniego ${e}go`,
  `Lusterko ${e}`, `Drzwi przednie ${e}`, `Drzwi tylne ${e}`, `Próg ${y}`, `Błotnik tylny ${y}`, `Poszerzenie nadkola tylnego ${e}go`, `Obręcz koła tylnego ${e}go`];
export const CZESCI = {
  Przód: ['Zderzak przedni', 'Krata wlotu powietrza', 'Pokrywa komory silnika', 'Reflektor przedni prawy', 'Reflektor przedni lewy', 'Pas przedni', 'Szyba przednia'],
  'Prawy bok': bok('prawy', 'prawe'), 'Lewy bok': bok('lewy', 'lewe'),
  Tył: ['Zderzak tylny', 'Klapa tylna', 'Lampa tylna prawa', 'Lampa tylna lewa', 'Pas tylny', 'Szyba tylna'],
  Góra: ['Dach'],
};
export const uszkodzenie = z => !!z && [PRZYMIAR, USZKODZENIA, BEZ_ZWIAZKU].includes(z.opis);
// Pozycje do protokołu w kolejności zdjęć, każda część raz.
export function pozycje(zdjecia) {
  const l = bez => [...new Set(zdjecia.filter(z => uszkodzenie(z) && (z.opis === BEZ_ZWIAZKU) === bez).flatMap(z => z.czesci || []))];
  return { szkoda: l(false), bez_zwiazku: l(true) };
}

export const PROG_OSTROSCI = 0.36;

// Największe skoki jasności względem kontrastu w ramce. Próg z 10 zdjęć miernika z grudnia 2026:
// nieczytelne do 0,35, czytelne zwykle od 0,36. Przy granicy lepsze zbędne ostrzeżenie niż przepuszczone zdjęcie.
export function ostrosc({ data, width, height }) {
  const H = 160, W = Math.max(8, Math.round(width * H / height));
  const v = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * height / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * height / H));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * width / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / W));
      let s = 0, n = 0;
      for (let j = y0; j < y1 && j < height; j++) for (let i = x0; i < x1 && i < width; i++) {
        const o = 4 * (j * width + i); s += (data[o] + 2 * data[o + 1] + data[o + 2]) / 4; n++;
      }
      v[y * W + x] = n ? s / n : 0;
    }
  }
  const g = new Float64Array((W - 2) * (H - 2)); let k = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x; g[k++] = Math.hypot(v[p + 1] - v[p - 1], v[p + W] - v[p - W]);
  }
  g.sort(); const s = v.slice().sort();
  const zakres = s[Math.floor(s.length * 0.97)] - s[Math.floor(s.length * 0.03)];
  return zakres < 12 ? 0 : g[Math.floor(g.length * 0.98)] / zakres;
}


const PL = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };
export function nazwaPliku(nr, opis) {
  const t = opis.replace(/[ąćęłńóśźż]/gi, c => { const m = PL[c.toLowerCase()]; return c === c.toLowerCase() ? m : m.toUpperCase(); })
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${String(nr).padStart(3, '0')}_${t}.jpg`;
}

const dwa = n => String(n).padStart(2, '0');
export const dzien = d => `${d.getFullYear()}-${dwa(d.getMonth() + 1)}-${dwa(d.getDate())}`;
const godzina = d => `${dwa(d.getHours())}:${dwa(d.getMinutes())}:${dwa(d.getSeconds())}`;
export const czas = d => `${dzien(d)} ${godzina(d)}`;

// Tablicy nie wpisuje się w telefonie. Do odczytania jej ze zdjęć na komputerze auto ma kod z godziny.
export const kodAuta = d => 'AUTO' + godzina(d).replace(/:/g, '');
export const nazwaAuta = a => a.tablica.replace(/^AUTO(\d\d)(\d\d)\d\d$/, 'Auto $1:$2');

// Plik lista-aut.json z komputera: tablice, towarzystwa, modele i wymiary aut.
export function czytajListe(tekst) {
  let d = null;
  try { d = JSON.parse(tekst); } catch { /* komunikat niżej */ }
  if (d?.rodzaj !== 'lista-aut' || !Array.isArray(d.auta)) throw new Error('to nie jest plik lista-aut.json');
  const auta = d.auta.filter(a => /^[A-Z0-9]{2,12}$/.test(a?.tablica))
    .map(a => ({ tablica: a.tablica, towarzystwo: TOWARZYSTWA.includes(a.towarzystwo) ? a.towarzystwo : 'Inne', model: String(a.model || '').slice(0, 40), nadwozie: nadwozie(a.nadwozie) }));
  return { stan: String(d.stan || '').slice(0, 16), auta };
}

// Poziomica. Kierunek „do góry” w osiach telefonu, z kątów czujnika. Stopnie, 0 to równo.
// obrot: o ile telefon jest obrócony (0, 90, 180, -90), plasko: aparat patrzy w dół, np. na maskę lub dach.
export function poziom(beta, gamma) {
  const r = Math.PI / 180, b = beta * r, g = gamma * r, st = x => Math.asin(Math.max(-1, Math.min(1, x))) / r;
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g);
  if (z > 0.7) return { plasko: true, obrot: 0, przechyl: st(x), pochyl: st(y) };
  const k = Math.atan2(x, y) / r, obrot = 90 * Math.round(k / 90);
  return { plasko: false, obrot: obrot === -180 ? 180 : obrot, przechyl: k - obrot, pochyl: st(-z) };
}

// Dopisuje do JPEG datę wykonania. Zdjęcie, które ma już EXIF, zostaje bez zmian.
export function zData(jpeg, d) {
  if (jpeg[0] !== 0xFF || jpeg[1] !== 0xD8) return jpeg;
  for (let i = 2; i + 4 < jpeg.length && jpeg[i] === 0xFF && jpeg[i + 1] >= 0xE0 && jpeg[i + 1] <= 0xEF; i += 2 + (jpeg[i + 2] << 8 | jpeg[i + 3]))
    if (jpeg[i + 1] === 0xE1 && jpeg[i + 4] === 0x45 && jpeg[i + 5] === 0x78) return jpeg;
  const a = new Uint8Array(74), w = new DataView(a.buffer), T = 10;
  w.setUint16(0, 0xFFE1); w.setUint16(2, 72);
  a.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4); a.set([0x49, 0x49, 42, 0], T);
  w.setUint32(T + 4, 8, true);
  const pole = (o, tag, typ, ile, wart) => { w.setUint16(o, tag, true); w.setUint16(o + 2, typ, true); w.setUint32(o + 4, ile, true); w.setUint32(o + 8, wart, true); };
  w.setUint16(T + 8, 1, true); pole(T + 10, 0x8769, 4, 1, 26);
  w.setUint16(T + 26, 1, true); pole(T + 28, 0x9003, 2, 20, 44);
  a.set(new TextEncoder().encode(`${dzien(d).replace(/-/g, ':')} ${godzina(d)}`), T + 44);
  const r = new Uint8Array(jpeg.length + a.length);
  r.set(jpeg.subarray(0, 2)); r.set(a, 2); r.set(jpeg.subarray(2), 2 + a.length);
  return r;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(b) { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }

// ZIP bez kompresji, bo JPEG i tak się nie skompresuje. pliki: [{nazwa, blob, data}]
export async function zip(pliki) {
  const czesci = [], spis = []; let poz = 0;
  for (const p of pliki) {
    const n = new TextEncoder().encode(p.nazwa), b = new Uint8Array(await p.blob.arrayBuffer()), d = p.data;
    const wspolne = new DataView(new ArrayBuffer(26));
    wspolne.setUint16(0, 20, true); wspolne.setUint16(2, 0x800, true);
    wspolne.setUint16(6, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, true);
    wspolne.setUint16(8, d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), true);
    wspolne.setUint32(10, crc32(b), true); wspolne.setUint32(14, b.length, true); wspolne.setUint32(18, b.length, true);
    wspolne.setUint16(22, n.length, true);
    const l = new DataView(new ArrayBuffer(4)); l.setUint32(0, 0x04034b50, true);
    const c = new DataView(new ArrayBuffer(6)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
    const k = new DataView(new ArrayBuffer(14)); k.setUint32(10, poz, true);
    czesci.push(l, wspolne, n, p.blob); spis.push(c, wspolne, k, n);
    poz += 30 + n.length + b.length;
  }
  const dl = spis.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, pliki.length, true); e.setUint16(10, pliki.length, true);
  e.setUint32(12, dl, true); e.setUint32(16, poz, true);
  return new Blob([...czesci, ...spis, e], { type: 'application/zip' });
}

// Dzieli zdjęcia na paczki, żeby telefon nie musiał trzymać w pamięci wszystkiego naraz.
export function podziel(zdjecia, limit = 60e6) {
  const r = [[]]; let s = 0;
  for (const z of zdjecia) {
    if (s && s + z.blob.size > limit) { r.push([]); s = 0; }
    r[r.length - 1].push(z); s += z.blob.size;
  }
  return r;
}

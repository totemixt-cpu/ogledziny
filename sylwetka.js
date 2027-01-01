// Zarys auta do zdjęć przekątnych: model 3D rzutowany z wysokości oczu, dopasowany do nadwozia i wymiarów auta.
// Oś x do przodu, y w bok (widoczny bok ma y dodatnie), z w górę. Model bazowy ma wymiary w metrach.

// Wymiary w mm: długość, rozstaw osi, szerokość, wysokość. sb, st: dół i góra szyby przedniej, rt, rb: góra i dół tylnej.
export const NADWOZIA = {
  Hatchback: { dl: 4300, roz: 2640, sz: 1790, wys: 1470, sb: 1.05, st: 0.3, rt: -1.2, rb: -1.72 },
  Kombi: { dl: 4650, roz: 2680, sz: 1800, wys: 1480, sb: 1.05, st: 0.3, rt: -1.68, rb: -1.9 },
  Sedan: { dl: 4700, roz: 2720, sz: 1810, wys: 1450, sb: 1.0, st: 0.25, rt: -0.85, rb: -1.5 },
  SUV: { dl: 4480, roz: 2680, sz: 1850, wys: 1650, sb: 1.05, st: 0.4, rt: -1.5, rb: -1.86 },
  Bus: { dl: 4950, roz: 3050, sz: 1900, wys: 1950, sb: 1.5, st: 0.85, rt: -1.85, rb: -1.95 },
};
const GRANICE = { dl: [2400, 7500], roz: [1700, 4600], sz: [1400, 2300], wys: [1000, 3000] };

// Sprawdza dane auta z listy. Zwraca { typ, dl, roz, sz, wys } albo null.
export function nadwozie(d) {
  if (d?.typ === 'brak') return { typ: 'brak' };
  if (!Object.hasOwn(NADWOZIA, d?.typ)) return null;
  const w = { typ: d.typ };
  for (const [k, [a, b]] of Object.entries(GRANICE)) w[k] = d[k] >= a && d[k] <= b ? Math.round(d[k]) : NADWOZIA[d.typ][k];
  return w.dl > w.roz + 600 ? w : { ...w, dl: NADWOZIA[d.typ].dl, roz: NADWOZIA[d.typ].roz };
}

const bok = ({ sb, st, rt, rb }) => {
  const s = (st + rt) / 2 + 0.07, drzwi = Math.min(sb - 0.2, 0.95);
  return [
    // próg, końce auta, linia okien, okna, słupek środkowy i drzwi
    [[2.1, .84, .27], [1.74, .9, .27]], [[.96, .9, .25], [-.94, .9, .25]], [[-1.7, .9, .3], [-2.1, .84, .33]],
    [[2.06, .78, .8], [2.14, .84, .6], [2.1, .84, .27]], [[-1.9, .84, 1.04], [-2.08, .84, .8], [-2.1, .84, .33]],
    [[2.06, .78, .8], [(2.06 + sb) / 2 + .1, .86, .89], [sb, .87, .97], [0, .9, .99], [-1.2, .9, 1.02], [-1.9, .84, 1.04]],
    [[sb - .25, .84, 1.0], [st - .1, .66, 1.38], [s, .64, 1.43], [rt + .1, .65, 1.4], [rb + .12, .78, 1.05], [sb - .25, .84, 1.0]],
    [[-.38, .87, 1.0], [-.45, .65, 1.42]], [[drzwi, .9, .98], [drzwi, .9, .32]], [[-.38, .9, 1.0], [-.38, .9, .3]], [[-1.28, .9, 1.02], [-1.2, .9, .72], [-.98, .9, .5]],
  ];
};
const dach = ({ st, rt }, p) => [[[st, .62, 1.43], [(st + rt) / 2, .6, 1.48], [rt, .6, 1.43]], [[p, .62, 1.43], [p, 0, 1.47], [p, -.62, 1.43]]];
const przod = w => [
  // szyba, dach, maska, obrys przodu, zderzak, reflektory, atrapa, tablica
  [[w.st, .62, 1.43], [w.sb, .8, .99], [w.sb + .1, 0, 1.01], [w.sb, -.8, .99], [w.st, -.62, 1.43]], ...dach(w, w.st),
  [[2.06, .78, .8], [2.14, .4, .82], [2.17, 0, .83], [2.14, -.4, .82], [2.06, -.78, .8]], [[2.06, -.78, .8], [(2.06 + w.sb) / 2, -.84, .9], [w.sb, -.84, .98]],
  [[2.06, .78, .8], [2.14, .84, .6], [2.1, .84, .27], [2.2, .4, .22], [2.22, 0, .21], [2.2, -.4, .22], [2.1, -.84, .27], [2.14, -.84, .6], [2.06, -.78, .8]],
  [[2.07, .78, .76], [2.17, .46, .74], [2.19, .48, .62], [2.13, .82, .64], [2.07, .78, .76]], [[2.07, -.78, .76], [2.17, -.46, .74], [2.19, -.48, .62], [2.13, -.82, .64], [2.07, -.78, .76]],
  [[2.19, .4, .72], [2.2, -.4, .72], [2.22, -.36, .56], [2.22, .36, .56], [2.19, .4, .72]], [[2.24, .26, .48], [2.24, -.26, .48], [2.24, -.26, .37], [2.24, .26, .37], [2.24, .26, .48]],
];
const tyl = w => [
  // szyba, dach, klapa, obrys tyłu, lampy, zderzak, tablica
  [[w.rt, .6, 1.43], [w.rb, .72, 1.07], [w.rb - .06, 0, 1.08], [w.rb, -.72, 1.07], [w.rt, -.6, 1.43]], ...dach(w, w.rt),
  [[-1.9, .84, 1.04], [-2.08, .84, .8], [-2.1, .84, .33], [-2.2, .4, .3], [-2.22, 0, .29], [-2.2, -.4, .3], [-2.1, -.84, .33], [-2.08, -.84, .8], [-1.9, -.84, 1.04]],
  [[w.rb, .72, 1.07], [-1.9, .84, 1.04]], [[w.rb, -.72, 1.07], [-1.9, -.84, 1.04]], ...(w.rb > -1.6 ? [[[-1.9, .84, 1.04], [-2.0, 0, 1.06], [-1.9, -.84, 1.04]]] : []),
  [[-1.94, .84, .98], [-2.03, .5, .95], [-2.1, .5, .78], [-2.06, .85, .8], [-1.94, .84, .98]], [[-1.94, -.84, .98], [-2.03, -.5, .95], [-2.1, -.5, .78], [-2.06, -.85, .8], [-1.94, -.84, .98]],
  [[-2.11, .85, .6], [-2.19, .4, .6], [-2.2, 0, .6], [-2.19, -.4, .6], [-2.11, -.85, .6]], [[-2.15, .26, .84], [-2.15, -.26, .84], [-2.18, -.26, .73], [-2.18, .26, .73], [-2.15, .26, .84]],
];

// Rozciąga model bazowy (osie w 1,35 i -1,32, końce w 2,22 i -2,22, wysokość 1,47) do wymiarów auta.
function wymiary(w) {
  const os = w.roz / 2000, zwis = (w.dl - w.roz) / 2000, wys = w.wys / 1000, kolo = Math.min(Math.max(wys / 1.47, .95), 1.12);
  const x = v => v > 1.35 ? os + (v - 1.35) / .87 * zwis : v < -1.32 ? -os + (v + 1.32) / .9 * zwis : -os + (v + 1.32) / 2.67 * 2 * os;
  const z = v => v <= .33 ? v * kolo : .33 * kolo + (v - .33) / 1.14 * (wys - .33 * kolo);
  return { kolo, p: ([a, b, c]) => [x(a), b * w.sz / 1800, z(c)], os: [os, -os], bok: .9 * w.sz / 1800 };
}
function kola({ kolo, os, bok: y }) {
  const luk = (x, r, a0, a1) => Array.from({ length: 25 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 24) * Math.PI / 180; return [x + kolo * r * Math.cos(a), y, kolo * (.33 + r * Math.sin(a))]; });
  return os.flatMap(x => [luk(x, .33, 0, 360), luk(x, .21, 0, 360), luk(x, .39, -10, 190)]);
}

function rzut(linie, doPrzodu, skala) {
  const oko = [(doPrzodu ? 4.6 : -4.6) * skala, 4.1 * skala, 1.55], cel = [0, 0, .75];
  const odejmij = (a, b) => a.map((v, i) => v - b[i]), skalar = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const norma = a => { const d = Math.hypot(...a); return a.map(v => v / d); };
  const f = norma(odejmij(cel, oko)), r = norma([f[1], -f[0], 0]), u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return linie.map(l => l.map(p => { const d = odejmij(p, oko), g = skalar(d, f); return [skalar(d, r) / g, -skalar(d, u) / g]; }));
}

// Zwraca SVG i proporcje (szerokość do wysokości) dla „Przód prawy”, „Przód lewy”, „Tył prawy”, „Tył lewy”. Motocykl nie ma zarysu.
export function sylwetka(opis, auto) {
  const w = nadwozie(auto) || nadwozie({ typ: 'Hatchback' }); if (w.typ === 'brak') return null;
  const ksztalt = NADWOZIA[w.typ], m = wymiary(w), doPrzodu = opis.startsWith('Przód');
  const linie = [...bok(ksztalt), ...(doPrzodu ? przod(ksztalt) : tyl(ksztalt))].map(l => l.map(m.p));
  // Widoczny bok modelu to lewy bok auta. Prawy to odbicie.
  const znak = opis.endsWith('prawy') ? -1 : 1, l = rzut([...linie, ...kola(m)], doPrzodu, w.dl / 4440).map(p => p.map(([x, y]) => [znak * x, y]));
  const xs = l.flat().map(p => p[0]), ys = l.flat().map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), s = 1000 / (Math.max(...xs) - x0);
  const h = Math.round((Math.max(...ys) - y0) * s);
  const d = l.map(p => 'M' + p.map(([x, y]) => `${Math.round((x - x0) * s)} ${Math.round((y - y0) * s)}`).join('L')).join('');
  return { proporcje: 1000 / h, svg: `<svg viewBox="-6 -6 1012 ${h + 12}" aria-hidden="true"><path class="cien" d="${d}"/><path d="${d}"/></svg>` };
}

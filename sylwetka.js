// Szkic auta do zdjęć przekątnych: model 3D rzutowany z wysokości oczu, dopasowany do nadwozia i wymiarów auta.
// Oś x do przodu, y w bok (widoczny bok ma y dodatnie), z w górę. Model bazowy ma wymiary w metrach.

// Wymiary w mm: długość, rozstaw osi, szerokość, wysokość. sb, st: dół i góra szyby przedniej, rt, rb: góra i dół tylnej.
// slup: słupek środkowy, koniec: koniec szyb bocznych (gdy inny niż tylna szyba), kufer: osobna pokrywa za tylną szybą.
export const NADWOZIA = {
  Miejski: { dl: 3950, roz: 2500, sz: 1700, wys: 1490, sb: 1.2, st: 0.5, rt: -1.35, rb: -1.84, slup: -0.25 },
  Hatchback: { dl: 4300, roz: 2640, sz: 1790, wys: 1470, sb: 1.05, st: 0.3, rt: -1.25, rb: -1.8, slup: -0.35 },
  Kombi: { dl: 4650, roz: 2680, sz: 1800, wys: 1480, sb: 1.05, st: 0.3, rt: -1.66, rb: -1.94, slup: -0.35, trzecia: -1.2, relingi: true },
  Sedan: { dl: 4700, roz: 2720, sz: 1810, wys: 1450, sb: 1.0, st: 0.25, rt: -0.85, rb: -1.5, slup: -0.35, kufer: true },
  Coupe: { dl: 4550, roz: 2720, sz: 1830, wys: 1390, sb: 0.85, st: 0.05, rt: -0.8, rb: -1.6, slup: -0.62, kufer: true, dwoje: true },
  SUV: { dl: 4480, roz: 2680, sz: 1850, wys: 1660, sb: 1.05, st: 0.4, rt: -1.55, rb: -1.9, slup: -0.33, trzecia: -1.2, relingi: true },
  Minivan: { dl: 4450, roz: 2720, sz: 1810, wys: 1640, sb: 1.45, st: 0.6, rt: -1.6, rb: -1.93, slup: -0.2, trzecia: -1.15 },
  Bus: { dl: 4950, roz: 3050, sz: 1900, wys: 1950, sb: 1.5, st: 0.9, rt: -1.88, rb: -1.96, slup: 0.05, trzecia: -1.0 },
  Dostawczy: { dl: 5300, roz: 3300, sz: 2000, wys: 2300, sb: 1.5, st: 0.95, rt: -1.92, rb: -1.96, slup: 0.25, koniec: 0.3, dwoje: true },
  Pickup: { dl: 5300, roz: 3150, sz: 1860, wys: 1800, sb: 1.05, st: 0.45, rt: -0.62, rb: -0.8, slup: -0.2, kufer: true },
};
const GRANICE = { dl: [2400, 7500], roz: [1700, 4600], sz: [1400, 2300], wys: [1000, 3000] };

// Sprawdza dane auta z listy. Zwraca { typ, dl, roz, sz, wys, segment } albo null.
export function nadwozie(d) {
  if (d?.typ === 'brak') return { typ: 'brak' };
  if (!Object.hasOwn(NADWOZIA, d?.typ)) return null;
  const w = { typ: d.typ };
  for (const [k, [a, b]] of Object.entries(GRANICE)) w[k] = d[k] >= a && d[k] <= b ? Math.round(d[k]) : NADWOZIA[d.typ][k];
  if (w.dl <= w.roz + 600) { w.dl = NADWOZIA[d.typ].dl; w.roz = NADWOZIA[d.typ].roz; }
  if (/^[A-Z]$/.test(d.segment)) w.segment = d.segment;
  return w;
}

// Gładka krzywa przez punkty.
function gladko(p, zamknij = false) {
  const n = p.length, w = [], ile = zamknij ? n : n - 1, q = i => zamknij ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < ile; i++) {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      w.push(b.map((v, j) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * .42 * (c[j] - a[j]) + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * .42 * (d[j] - v)));
    }
  }
  w.push(zamknij ? w[0] : p[n - 1]); return w;
}
const druga = p => p.map(([x, y, z]) => [x, -y, z]);
const symetria = p => [...p, ...druga(p.filter(q => q[1])).reverse()];
const naX = (linia, x) => {
  for (let i = 1; i < linia.length; i++) {
    const [a, b] = [linia[i - 1], linia[i]]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
    const t = (x - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + t * (b[j] - v));
  }
  return linia[linia.length - 1];
};

// Linie modelu: gruby (kontur), cienki (szczegóły), szklo i lampa (wypełnione).
function rysunek(w, doPrzodu, niski) {
  const { sb, st, rt, rb, slup } = w, r = { gruby: [], cienki: [], szklo: [], lampa: [] };
  const sr = (st + rt) / 2, koniec = w.koniec ?? rb + .16, drzwi = Math.min(sb - .1, .95);
  const dach = gladko([[sb, .83, .99], [(sb + st) / 2 + .02, .74, 1.22], [st, .645, 1.405], [sr, .62, 1.47], [rt, .63, 1.415], [(rt + rb) / 2 - .03, .72, 1.25], [rb, .8, 1.05]]);
  const pas = gladko([[sb, .86, .985], [0, .88, .99], [-1.2, .885, 1.015], [-1.95, .84, 1.0]]);

  // Bok
  r.gruby.push(dach, gladko([[2.04, .74, .8], [1.7, .83, .9], [sb, .86, .985]]), gladko([[2.04, .74, .8], [2.14, .82, .62], [2.13, .84, .42], [2.08, .84, .27]]),
    gladko([[-1.95, .84, 1.0], [-2.08, .84, .82], [-2.13, .84, .55], [-2.08, .84, .32]]), [[2.08, .84, .27], [1.76, .9, .26]], [[.93, .9, .25], [-.9, .9, .25]], [[-1.72, .9, .28], [-2.08, .84, .32]]);
  r.cienki.push(pas, gladko([[1.68, .905, .8], [.8, .92, .8], [-.6, .92, .825], [-1.9, .87, .87]]), [[.9, .915, .34], [-.87, .915, .34]]);
  const szyba = (a, b) => {
    if (a - b < .12) return;
    const x = Array.from({ length: 9 }, (_, i) => a + (b - a) * i / 8), g = x.map(v => { const p = naX(dach, v), q = naX(pas, v); return [v, p[1] + .02, Math.max(p[2] - .06, q[2] + .025)]; });
    const d = x.map(v => { const q = naX(pas, v); return [v, q[1] - .01, q[2] + .025]; }); r.szklo.push([...g, ...d.reverse(), g[0]]);
  };
  szyba(sb - .2, slup + .035);
  if (w.trzecia) { szyba(slup - .035, w.trzecia + .03); szyba(w.trzecia - .03, koniec); } else if (!w.dwoje || w.kufer) szyba(slup - .035, koniec);
  const pion = (x, d = 0) => gladko([[x, .885, naX(pas, x)[2]], [x + .015, .92, .7], [x - .02 + d, .91, .27]]);
  r.cienki.push(pion(drzwi), pion(slup), [[slup + .1, .925, .87], [slup + .28, .925, .87]]);
  if (!w.dwoje) r.cienki.push(gladko([[-1.2, .885, 1.01], [-1.19, .92, .85], [-1.08, .92, .7], [-.93, .91, .52]]), [[-1.08, .925, .9], [-.9, .925, .9]]);
  else if (!w.kufer) r.cienki.push(pion(-.75), [[slup - .05, .92, .93], [-1.7, .9, .93]], [[slup - .2, .925, .87], [slup - .05, .925, .87]]);
  if (w.relingi) r.cienki.push(gladko([[st - .12, .57, 1.46], [st - .25, .56, 1.52], [sr, .55, 1.535], [rt + .2, .56, 1.5], [rt + .08, .57, 1.45]]));
  const lus = sb - .3; r.lampa.push(gladko([[lus, .93, 1.0], [lus + .02, 1.07, 1.0], [lus, 1.1, 1.08], [lus - .03, 1.05, 1.14], [lus - .03, .95, 1.12]], true));

  if (niski) r.cienki.push(gladko(druga([[st, .6, 1.42], [sr, .57, 1.48], [rt, .58, 1.43]])));
  if (doPrzodu) {
    const gora = [[st, .645, 1.405], [st + .05, .35, 1.43], [st + .07, 0, 1.44]], dol = [[2.08, .84, .27], [2.19, .45, .22], [2.22, 0, .21]];
    r.gruby.push(gladko(symetria(gora)), druga(dach).slice(0, 13), gladko(druga([[2.04, .74, .8], [1.7, .83, .9], [sb, .86, .985]])), gladko(symetria(dol)),
      gladko(druga([[2.04, .74, .8], [2.14, .82, .62], [2.13, .84, .42], [2.08, .84, .27]])), gladko(symetria([[2.04, .74, .8], [2.13, .4, .835], [2.16, 0, .845]])));
    r.szklo.push([...gladko(symetria([[st + .05, .58, 1.375], [st + .1, .3, 1.395], [st + .11, 0, 1.4]])), ...gladko(symetria([[sb + .01, .74, 1.005], [sb + .1, .35, 1.01], [sb + .13, 0, 1.01]])).reverse(), [st + .05, .58, 1.375]]);
    for (const s of [p => p, druga]) {
      r.cienki.push(gladko(s([[2.12, .43, .83], [1.75, .52, .94], [sb + .12, .6, 1.0]])));
      r.lampa.push(gladko(s([[2.02, .82, .745], [2.12, .62, .76], [2.18, .42, .73], [2.18, .45, .65], [2.13, .68, .625], [2.05, .85, .655]]), true));
      r.cienki.push(gladko(s([[2.13, .6, .735], [2.16, .5, .7], [2.13, .6, .655], [2.09, .7, .69]]), true), gladko(s([[2.14, .78, .42], [2.19, .6, .42], [2.19, .6, .34], [2.13, .78, .35]]), true));
    }
    r.cienki.push(gladko([...symetria([[2.2, .37, .74], [2.23, 0, .75]]), ...symetria([[2.24, .3, .57], [2.26, 0, .56]]).reverse()], true),
      ...[.69, .63].map(z => gladko(symetria([[2.22, .34, z], [2.245, 0, z]]))), [...symetria([[2.25, .26, .52], [2.26, 0, .52]]), ...symetria([[2.25, .26, .41], [2.26, 0, .41]]).reverse(), [2.25, .26, .52]],
      gladko([...symetria([[2.22, .5, .37], [2.25, 0, .37]]), ...symetria([[2.21, .44, .27], [2.24, 0, .26]]).reverse()], true));
  } else {
    const gora = [[rt, .63, 1.415], [rt - .06, .35, 1.44], [rt - .08, 0, 1.45]], krawedz = [[-1.95, .84, 1.0], [-2.06, .42, 1.015], [-2.08, 0, 1.02]];
    r.gruby.push(gladko(symetria(gora)), druga(dach).slice(-13), gladko(symetria([[-2.08, .84, .32], [-2.19, .45, .28], [-2.22, 0, .27]])),
      gladko(druga([[-1.95, .84, 1.0], [-2.08, .84, .82], [-2.13, .84, .55], [-2.08, .84, .32]])), druga([[rb, .8, 1.05], [-1.95, .84, 1.0]]), [[rb, .8, 1.05], [-1.95, .84, 1.0]]);
    (w.kufer ? r.gruby : r.cienki).push(gladko(symetria(krawedz)));
    r.szklo.push([...gladko(symetria([[rt - .05, .56, 1.385], [rt - .1, .3, 1.4], [rt - .11, 0, 1.405]])), ...gladko(symetria([[rb - .01, .68, 1.085], [rb - .07, .35, 1.09], [rb - .09, 0, 1.09]])).reverse(), [rt - .05, .56, 1.385]]);
    for (const s of [p => p, druga])
      r.lampa.push(gladko(s([[-1.96, .865, .965], [-2.06, .64, .95], [-2.1, .47, .925], [-2.12, .48, .82], [-2.1, .68, .78], [-2.03, .88, .8]]), true)), r.cienki.push(gladko(s([[-2.085, .67, .945], [-2.11, .665, .79], [-2.15, .62, .63]])), gladko(s([[-2.16, .78, .45], [-2.19, .6, .44], [-2.19, .6, .39], [-2.15, .78, .4]]), true));
    r.cienki.push(gladko(symetria([[-2.14, .85, .6], [-2.2, .45, .61], [-2.22, 0, .61]])), [...symetria([[-2.13, .26, .87], [-2.14, 0, .87]]), ...symetria([[-2.15, .26, .76], [-2.16, 0, .76]]).reverse(), [-2.13, .26, .87]]);
    if (!w.kufer) r.cienki.push([[rb - .1, 0, 1.09], [rb - .07, .42, 1.14]]);
    if (w.typ === 'Dostawczy' || w.typ === 'Bus') r.cienki.push(gladko([[rt - .08, 0, 1.45], [-2.08, 0, 1.02], [-2.2, 0, .62]]));
  }
  return r;
}

// Rozciąga model bazowy (osie w 1,35 i -1,32, końce w 2,22 i -2,22, wysokość 1,47) do wymiarów auta.
function wymiary(w) {
  const os = w.roz / 2000, zwis = (w.dl - w.roz) / 2000, wys = w.wys / 1000, kolo = Math.min(Math.max(wys / 1.47, .95), 1.12);
  const x = v => v > 1.35 ? os + (v - 1.35) / .87 * zwis : v < -1.32 ? -os + (v + 1.32) / .9 * zwis : -os + (v + 1.32) / 2.67 * 2 * os;
  const z = v => v <= .33 ? v * kolo : .33 * kolo + (v - .33) / 1.14 * (wys - .33 * kolo);
  return { kolo, p: ([a, b, c]) => [x(a), b * w.sz / 1800, z(c)], os: [os, -os], bok: .9 * w.sz / 1800 };
}
function kola({ kolo, os, bok }, r) {
  for (const x of os) {
    const pkt = (p, a, y = bok) => [x + kolo * p * Math.cos(a), y, kolo * (.33 + p * Math.sin(a))], rad = Math.PI / 180;
    const luk = (p, a0, a1, y) => Array.from({ length: 31 }, (_, i) => pkt(p, (a0 + (a1 - a0) * i / 30) * rad, y));
    r.gruby.push(luk(.39, -9, 189, bok + .01)); r.opona.push(luk(.33, 0, 360)); r.cienki.push(luk(.235, 0, 360), luk(.215, 0, 360), luk(.05, 0, 360));
    for (let i = 0; i < 5; i++) { const a = (90 + 72 * i) * rad; r.cienki.push([pkt(.05, a - .6), pkt(.212, a - .17)], [pkt(.05, a + .6), pkt(.212, a + .17)]); }
  }
}

function rzut(p, oko) {
  const odejmij = (a, b) => a.map((v, i) => v - b[i]), skalar = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const norma = a => { const d = Math.hypot(...a); return a.map(v => v / d); };
  const f = norma(odejmij([0, 0, .75], oko)), r = norma([f[1], -f[0], 0]), u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = odejmij(p, oko), g = skalar(d, f); return [skalar(d, r) / g, -skalar(d, u) / g];
}

// Zwraca SVG i proporcje (szerokość do wysokości) dla „Przód prawy”, „Przód lewy”, „Tył prawy”, „Tył lewy”. Motocykl nie ma szkicu.
export function sylwetka(opis, auto) {
  const w = nadwozie(auto) || nadwozie({ typ: 'Hatchback' }); if (w.typ === 'brak') return null;
  const m = wymiary(w), doPrzodu = opis.startsWith('Przód'), skala = w.dl / 4440, oko = [(doPrzodu ? 4.6 : -4.6) * skala, 4.1 * skala, 1.55];
  const r = rysunek({ typ: w.typ, ...NADWOZIA[w.typ] }, doPrzodu, w.wys < 1540);
  for (const k of Object.keys(r)) r[k] = r[k].map(l => l.map(m.p));
  r.opona = []; kola(m, r);
  // Widoczny bok modelu to lewy bok auta. Prawy to odbicie.
  const znak = opis.endsWith('prawy') ? -1 : 1, pkt = [];
  for (const k of Object.keys(r)) r[k] = r[k].map(l => l.map(p => { const [x, y] = rzut(p, oko), q = [znak * x, y]; pkt.push(q); return q; }));
  const xs = pkt.map(p => p[0]), ys = pkt.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), s = 1000 / (Math.max(...xs) - x0), h = Math.round((Math.max(...ys) - y0) * s);
  const d = l => l.map(p => 'M' + p.map(([x, y]) => `${((x - x0) * s).toFixed(1)} ${((y - y0) * s).toFixed(1)}`).join('L')).join('');
  const svg = `<path class="cien" d="${d([...r.gruby, ...r.opona])}"/>` + ['opona', 'szklo', 'lampa', 'cienki', 'gruby'].map(k => `<path class="${k}" d="${d(r[k])}"/>`).join('');
  return { proporcje: 1012 / (h + 12), svg: `<svg class="szkic" viewBox="-6 -6 1012 ${h + 12}" aria-hidden="true">${svg}</svg>` };
}

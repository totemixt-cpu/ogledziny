import { kolejnosc, BEZ_ZWIAZKU, CZESCI, INNE, uszkodzenie, pozycje, TOWARZYSTWA, PROG_OSTROSCI, ostrosc, kodAuta, nazwaAuta, czytajListe, poziom, nazwaPliku, dzien, czas, zData, zip, podziel } from './rdzen.js';
import * as baza from './baza.js';
import { sylwetka, NADWOZIA } from './sylwetka.js';

const WERSJA = 10;
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const $ = (s, o = document) => o.querySelector(s);
const $$ = (s, o = document) => [...o.querySelectorAll(s)];
let nowaWersja = false, auto = null, zdj = [], strumien = null, koniecAparatu = () => {};

const liczba = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
const ileZdjec = n => liczba(n, 'zdjęcie', 'zdjęcia', 'zdjęć');
const braki = (a, l) => kolejnosc(a.towarzystwo).filter(k => !k.opcja && !l.some(z => z.opis === k.nazwa)).map(k => k.nazwa);
const ramkaDla = opis => kolejnosc(auto.towarzystwo).find(k => k.nazwa === opis)?.ramka || '';
const sort = l => l.sort((a, b) => a.nr - b.nr);

function blad(e) {
  const pelna = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message));
  alert(pelna ? 'Brak miejsca w telefonie. Zdjęcie NIE zostało zapisane.' : 'Nie udało się: ' + (e && e.message || e));
}

// Czujnik położenia. iPhone pyta o zgodę tylko zaraz po dotknięciu, dlatego prośba idzie razem ze stuknięciem otwierającym aparat.
const DOE = window.DeviceOrientationEvent;
let polozenie = null, zgoda = DOE?.requestPermission ? '' : 'granted';
const sluchaj = () => addEventListener('deviceorientation', e => { polozenie = e.beta === null ? null : poziom(e.beta, e.gamma); });
if (DOE && zgoda) sluchaj();
document.addEventListener('click', e => {
  if (!DOE || zgoda || !e.target.closest('#rob,#dalej,[data-z],[data-b],#wlaczPoziom')) return;
  DOE.requestPermission().then(w => { zgoda = w; if (w === 'granted') sluchaj(); }, () => {});
}, true);

const opisNadwozia = (typ, n) => typ + (n?.segment ? `, segment ${n.segment}` : '');

// Lista zleceń z komputera, zostaje w telefonie do wczytania następnej.
function zlecenia() { try { return czytajListe(localStorage.getItem('lista') || ''); } catch { return null; } }

async function wczytajListe(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const t = await f.text(); czytajListe(t); localStorage.setItem('lista', t); await start(); } catch (x) { blad(x); }
}

// Ekrany
async function start() {
  koniecAparatu(); auto = null;
  if (nowaWersja) return location.reload();
  const l = (await baza.auta()).sort((a, b) => b.utworzone - a.utworzone);
  const wiersze = await Promise.all(l.map(async a => {
    const z = await baza.zdjecia(a.id), b = braki(a, z).length;
    return `<button class="job" data-id="${a.id}">${z.length ? `<img src="${sort(z)[0].mini}" alt="">` : ''}<b>${esc(nazwaAuta(a))}</b><span>${esc(a.towarzystwo)}, ${esc(a.dzien)}, ${ileZdjec(z.length)}</span>
      <em class="${b ? '' : 'ok'}">${b ? liczba(b, 'brak', 'braki', 'braków') : 'Komplet'}</em>${a.wyslane === z.length && z.length ? '<span>Paczka zapisana</span>' : ''}</button>`;
  }));
  const zl = zlecenia(), czeka = zl ? zl.auta.filter(x => !l.some(a => a.tablica === x.tablica)) : [];
  app.innerHTML = `<header><h1>inspectCar</h1><p>${liczba(l.length, 'auto', 'auta', 'aut')} w telefonie</p></header><main>
    <button class="big blue" id="nowe">Nowe auto</button><h2>Auta</h2>${wiersze.join('') || '<p class="note">Nie ma jeszcze żadnego auta.</p>'}
    <h2>Zlecenia z platformy</h2>${czeka.map((x, i) => `<button class="job zlec" data-z="${i}"><b>${esc(x.tablica)}${x.model ? `<small>${esc(x.model)}${x.nadwozie?.segment ? `, segment ${x.nadwozie.segment}` : ''}</small>` : ''}</b><span>${esc(x.towarzystwo)}</span></button>`).join('')}
    <p class="note">${zl ? `${czeka.length ? '' : 'Wszystkie auta z listy są już w telefonie. '}Stan z ${esc(zl.stan)}.` : 'Nie ma jeszcze listy. Plik lista-aut jest w iCloud Drive, folder Oględziny.'}</p>
    <button class="big" id="lista">Wczytaj listę</button><input type="file" id="plikListy" accept="application/json,.json" hidden>
    <p class="note" id="pamiec"></p></main>`;
  $('#nowe').onclick = nowe;
  $('#lista').onclick = () => $('#plikListy').click(); $('#plikListy').onchange = wczytajListe;
  $$('[data-z]').forEach(b => b.onclick = () => zacznij(czeka[b.dataset.z].towarzystwo, czeka[b.dataset.z]));
  $$('[data-id]').forEach(b => b.onclick = () => otworz(l.find(a => a.id === b.dataset.id)));
  pokazPamiec();
}

async function pokazPamiec() {
  const p = $('#pamiec'); if (!p) return;
  const t = [], ikona = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!ikona) t.push('Otwórz aplikację z ikony na ekranie początkowym. W zwykłej karcie telefon może skasować zdjęcia.');
  t.push(navigator.serviceWorker?.controller ? 'Działa bez zasięgu.' : 'Jeszcze nie działa bez zasięgu, otwórz ją raz ponownie z internetem.');
  try {
    if (!await navigator.storage.persisted()) await navigator.storage.persist();
    if (!await navigator.storage.persisted()) t.push('Telefon nie zagwarantował trwałej pamięci, zapisz paczkę tego samego dnia.');
    const e = await navigator.storage.estimate();
    t.push(`Zajęte ${Math.round(e.usage / 1e6)} MB.`);
  } catch { /* starszy telefon nie podaje stanu pamięci */ }
  t.push(`Wersja ${WERSJA}.`);
  p.textContent = t.join(' ');
}

function nowe() {
  let tow = '';
  app.innerHTML = `<header><button id="wroc">‹ Auta</button><h1>Nowe auto</h1></header><main>
    <label>Towarzystwo</label><div class="chips">${TOWARZYSTWA.map(t => `<button data-t="${t}">${t}</button>`).join('')}</div>
    <p class="warn" id="uwaga" hidden></p><button class="big blue" id="dalej">Rób zdjęcia</button></main>`;
  $('#wroc').onclick = start;
  $$('[data-t]').forEach(b => b.onclick = () => { tow = b.dataset.t; $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#dalej').onclick = async () => {
    if (!tow) { const u = $('#uwaga'); u.hidden = false; u.textContent = 'Wybierz towarzystwo.'; return; }
    await zacznij(tow);
  };
}

async function zacznij(towarzystwo, { tablica, model = '', nadwozie = null } = {}) {
  const d = new Date();
  auto = { id: d.getTime().toString(36), tablica: tablica || kodAuta(d), model, nadwozie, towarzystwo, dzien: dzien(d), utworzone: d.getTime(), nastepny: 1, wyslane: 0 };
  try { await baza.zapiszAuto(auto); } catch (e) { return blad(e); }
  zdj = []; aparat();
}

async function otworz(a) { koniecAparatu(); auto = a; zdj = sort(await baza.zdjecia(a.id)); ekranAuta(); }

function ekranAuta() {
  koniecAparatu();
  const b = braki(auto, zdj), nieostre = zdj.filter(z => z.nieostre), ileBez = zdj.filter(z => z.opis === BEZ_ZWIAZKU).length, poz = pozycje(zdj);
  app.innerHTML = `<header><button id="wroc">‹ Auta</button><h1>${esc(nazwaAuta(auto))}</h1><p>${auto.model ? esc(auto.model) + ', ' : ''}${esc(auto.towarzystwo)}, ${esc(auto.dzien)}, ${ileZdjec(zdj.length)}</p></header><main>
    <button class="big blue" id="rob">Rób zdjęcia</button>
    <h2>${b.length ? 'Brakuje: ' + b.length : 'Komplet zdjęć'}</h2>${b.map(x => `<button class="miss" data-b="${esc(x)}"><span>${esc(x)}</span><span>Zrób</span></button>`).join('')}
    ${nieostre.length ? `<p class="warn">Niewyraźne: ${nieostre.map(z => esc(z.opis)).join(', ')}</p>` : ''}
    <h2>Jeśli są na aucie</h2><button class="job zlec" data-b="${BEZ_ZWIAZKU}"><span>${BEZ_ZWIAZKU}</span><span>${ileBez ? ileZdjec(ileBez) : 'Dodaj'}</span></button>
    ${poz.szkoda.length + poz.bez_zwiazku.length ? `<h2>Pozycje do protokołu</h2><ol>${poz.szkoda.map(c => `<li>${esc(c)}</li>`).join('')}</ol>${poz.bez_zwiazku.length ? `<p class="note">Bez związku: ${esc(poz.bez_zwiazku.join(', '))}</p>` : ''}` : ''}
    <h2>Zapis na komputer</h2><button class="big blue" id="paczka" ${zdj.length ? '' : 'disabled'}>Przygotuj paczkę</button><div id="paczki"></div>
    <h2>Zdjęcia</h2><div class="siatka">${zdj.map(z => `<button data-nr="${z.nr}" class="${z.nieostre ? 'zle' : ''}"><img src="${z.mini}" alt=""><span>${z.nr}. ${esc(z.opis)}</span></button>`).join('')}</div>
    <button class="big danger" id="kasuj">Usuń auto z telefonu</button></main>`;
  $('#wroc').onclick = start; $('#rob').onclick = () => aparat(); $('#paczka').onclick = paczka;
  $$('[data-b]').forEach(x => x.onclick = () => aparat(x.dataset.b));
  $$('[data-nr]').forEach(x => x.onclick = () => podglad(zdj.find(z => z.nr === +x.dataset.nr)));
  $('#kasuj').onclick = async () => {
    const t = auto.wyslane === zdj.length ? '' : 'Te zdjęcia NIE są zapisane w paczce. ';
    if (!confirm(`${t}Usunąć ${nazwaAuta(auto)} i ${ileZdjec(zdj.length)} z telefonu? Nie da się tego cofnąć.`)) return;
    try { await baza.usunAuto(auto.id); start(); } catch (e) { blad(e); }
  };
}

async function podglad(z) {
  const p = await baza.plik(z.auto, z.nr), url = URL.createObjectURL(new Blob([p.bajty], { type: 'image/jpeg' }));
  app.innerHTML = `<header><button id="wroc">‹ ${esc(nazwaAuta(auto))}</button><h1>${z.nr}. ${esc(z.opis)}</h1></header><main>
    <img id="foto" src="${url}" alt="">${uszkodzenie(z) ? `<p class="info">${z.czesci?.length ? esc(z.czesci.join(', ')) : 'Brak pozycji'}</p><button class="big blue" id="czesci">Dodaj lub zmień pozycje</button>` : ''}<button class="big" id="opis">Zmień podpis</button><button class="big danger" id="usun">Usuń zdjęcie</button></main>`;
  const wyjdz = () => { URL.revokeObjectURL(url); ekranAuta(); };
  $('#wroc').onclick = wyjdz;
  if (uszkodzenie(z)) $('#czesci').onclick = () => wybierzCzesci(app, z, () => { URL.revokeObjectURL(url); podglad(z); });
  $('#opis').onclick = () => lista(app, async o => { await podpisz(z, o); wyjdz(); });
  $('#usun').onclick = async () => {
    if (!confirm('Usunąć to zdjęcie? Nie da się tego cofnąć.')) return;
    try { await baza.usunZdjecie(z); zdj = zdj.filter(x => x !== z); auto.wyslane = 0; await baza.zapiszAuto(auto); wyjdz(); } catch (e) { blad(e); }
  };
}

async function podpisz(z, opis) {
  if (z.opis === opis) return;
  try { await baza.zmienZdjecie({ ...z, opis }); z.opis = opis; auto.wyslane = 0; await baza.zapiszAuto(auto); } catch (e) { blad(e); }
}

function lista(gdzie, wybor) {
  const n = document.createElement('div'); n.className = 'nakladka';
  n.innerHTML = `<div class="karta lista"><h2>Co jest na zdjęciu?</h2>${[...kolejnosc(auto.towarzystwo).map(k => k.nazwa), INNE].map(o =>
    `<button data-o="${esc(o)}"><span>${esc(o)}</span>${zdj.some(z => z.opis === o) ? '<span class="jest">jest</span>' : ''}</button>`).join('')}<button class="big" id="anuluj">Anuluj</button></div>`;
  n.onclick = e => { const b = e.target.closest('[data-o]'); if (b || e.target === n || e.target.id === 'anuluj') n.remove(); if (b) wybor(b.dataset.o); };
  gdzie.append(n);
}

// Części widoczne na zdjęciu uszkodzenia, po kolei, dowolnie wiele.
function wybierzCzesci(gdzie, z, koniec) {
  const n = document.createElement('div'), znane = Object.values(CZESCI).flat(); let w = [...(z.czesci || [])]; n.className = 'nakladka';
  const guzik = c => `<button data-c="${esc(c)}" class="${w.includes(c) ? 'blue' : ''}">${w.includes(c) ? w.indexOf(c) + 1 + '. ' : ''}${esc(c)}</button>`;
  const rysuj = () => {
    const wlasne = w.filter(c => !znane.includes(c));
    $('#grupy', n).innerHTML = (wlasne.length ? `<h3>Dopisane</h3><div class="chips">${wlasne.map(guzik).join('')}</div>` : '') +
      Object.entries(CZESCI).map(([g, l]) => `<h3>${g}</h3><div class="chips">${l.map(guzik).join('')}</div>`).join('');
    $('#zapisz', n).textContent = w.length ? `Zapisz (${w.length})` : 'Zapisz bez pozycji';
  };
  const dopisz = () => {
    const p = $('#inna', n), c = p.value.trim().replace(/\s+/g, ' '); p.value = ''; if (!c) return;
    const t = znane.find(x => x.toLowerCase() === c.toLowerCase()) || c[0].toUpperCase() + c.slice(1);
    if (!w.includes(t)) w.push(t);
    rysuj();
  };
  n.innerHTML = `<div class="karta czesci"><h2>Uszkodzone części</h2><div class="wiersz"><input id="inna" placeholder="Inna część" maxlength="60" autocomplete="off"><button id="dopisz">Dopisz</button></div>
    <div id="grupy"></div><div class="stopka"><button class="big" id="anuluj">Anuluj</button><button class="big blue" id="zapisz"></button></div></div>`;
  rysuj(); gdzie.append(n);
  n.onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; w = w.includes(c) ? w.filter(x => x !== c) : [...w, c]; rysuj(); };
  $('#dopisz', n).onclick = dopisz; $('#inna', n).onkeydown = e => { if (e.key === 'Enter') dopisz(); };
  $('#anuluj', n).onclick = () => n.remove();
  $('#zapisz', n).onclick = async () => {
    dopisz();
    try { await baza.zmienZdjecie({ ...z, czesci: w }); z.czesci = w; auto.wyslane = 0; await baza.zapiszAuto(auto); } catch (e) { return blad(e); }
    n.remove(); koniec();
  };
}

// Aparat
async function wlacz() {
  const chce = id => ({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 4032 }, height: { ideal: 3024 } } });
  let s = await navigator.mediaDevices.getUserMedia(chce());
  // Potrójny aparat iPhone'a sam przełącza obiektyw, więc ostrzy też z bliska.
  const u = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const w = u.find(d => /triple|potr[oó]jn/i.test(d.label)) || u.find(d => /dual wide|podw[oó]jn.*szerok/i.test(d.label));
  if (w && w.deviceId !== s.getVideoTracks()[0].getSettings().deviceId) {
    s.getTracks().forEach(t => t.stop());
    s = await navigator.mediaDevices.getUserMedia(chce(w.deviceId)).catch(() => navigator.mediaDevices.getUserMedia(chce()));
  }
  return s;
}

function aparat(opis) {
  koniecAparatu();
  const kol = kolejnosc(auto.towarzystwo), nazwy = [...kol.map(k => k.nazwa), INNE];
  const pierwszyBrak = od => { for (let i = 0; i < kol.length; i++) { const k = kol[(od + i) % kol.length]; if (!k.opcja && !zdj.some(z => z.opis === k.nazwa)) return k.nazwa; } return INNE; };
  let teraz = opis || pierwszyBrak(0), zajety = false, zyje = true, zegar, zegarPoziomu, swiatlo = false;
  app.innerHTML = `<div id="kam"><div class="gora"><button id="gotowe">Gotowe</button><span id="licznik"></span><button id="lampa" hidden>Światło</button></div>
    <div class="wizjer"><video playsinline muted autoplay></video><div id="zarys" hidden></div><div class="ramka" hidden></div><div id="poziomica" hidden><div class="rurka"><i></i></div><div class="rurka pion"><i></i></div><span></span></div><button id="wlaczPoziom" hidden>Włącz poziomicę</button><button id="nadwozie" hidden></button><div class="stan"></div></div>
    <button id="pozycje" hidden></button>
    <div class="teraz"><button class="strz" id="wstecz" aria-label="Poprzednie">‹</button><button id="wybierz"></button><button class="strz" id="dalej" aria-label="Następne">›</button></div>
    <div class="dol"><button class="ost" id="ost" aria-label="Ostatnie zdjęcie"></button><button id="spust" aria-label="Zrób zdjęcie" disabled></button>
    <button class="zwykly" id="zwykly">Zwykły aparat</button><input type="file" id="plik" accept="image/jpeg" capture="environment" hidden></div></div>`;
  const kam = $('#kam'), v = $('video'), stan = $('.stan'), r = $('.ramka');
  const nowyPodpis = o => { teraz = o; odswiez(); };

  // Środek ramki przymiaru jako ułamek obrazu. Przesuwa się ją palcem, a telefon pamięta miejsce.
  const wGranicach = p => { const m = Math.min(v.videoWidth, v.videoHeight) * 0.08 / (v.videoWidth || 1); return { x: Math.max(m, Math.min(1 - m, p.x)), y: Math.max(0.35, Math.min(0.65, p.y)) }; };
  let przymiar = { x: 0.2, y: 0.5 }, chwyt = null;
  try { const p = JSON.parse(localStorage.getItem('przymiar')); if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) przymiar = p; } catch { /* pierwsze użycie */ }

  // Kadr ramki jako ułamek obrazu z aparatu
  const kadr = () => {
    const w = v.videoWidth, h = v.videoHeight, m = Math.min(w, h), t = ramkaDla(teraz);
    if (t === 'przymiar') return { x: w * przymiar.x - m * 0.08, y: h * (przymiar.y - 0.35), w: m * 0.16, h: h * 0.7 };
    const sw = t === 'napis' ? m * 0.8 : m * 0.42, sh = t === 'napis' ? m * 0.2 : m * 0.42;
    return { x: (w - sw) / 2, y: (h - sh) / 2, w: sw, h: sh };
  };
  // Zarys auta przy zdjęciach przekątnych, obrócony razem z telefonem, gdy ekran ma blokadę obrotu.
  let obrot = 0;
  const typ = () => auto.nadwozie?.typ || 'Hatchback';
  const ustawZarys = t => {
    const n = $('#zarys'), g = $('#nadwozie'); g.hidden = t !== 'zarys'; g.textContent = typ() === 'brak' ? 'Bez szkicu' : `Nadwozie: ${opisNadwozia(typ(), auto.nadwozie)}`;
    const x = t === 'zarys' && v.videoWidth ? sylwetka(teraz, auto.nadwozie) : null; n.hidden = !x; if (!x) return;
    const klucz = teraz + JSON.stringify(auto.nadwozie); if (n.dataset.o !== klucz) { n.dataset.o = klucz; n.innerHTML = x.svg; }
    const b = $('.wizjer').getBoundingClientRect(), s = Math.min(b.width / v.videoWidth, b.height / v.videoHeight), bokiem = obrot % 180 !== 0;
    const W = s * (bokiem ? v.videoHeight : v.videoWidth), H = s * (bokiem ? v.videoWidth : v.videoHeight), w = Math.min(W * 0.9, H * 0.8 * x.proporcje);
    Object.assign(n.style, { width: w + 'px', transform: `translate(-50%, -50%) rotate(${obrot}deg)` });
  };
  const zmienNadwozie = () => {
    const n = document.createElement('div'); n.className = 'nakladka';
    n.innerHTML = `<div class="karta"><h2>Nadwozie</h2><div class="nadwozia">${Object.keys(NADWOZIA).map(t => `<button data-n="${t}" class="${t === typ() ? 'on' : ''}">${sylwetka('Przód lewy', { typ: t }).svg}<span>${t}</span></button>`).join('')}</div>
      <button class="big" data-n="brak">Bez szkicu, np. motocykl</button><button class="big" id="anuluj">Anuluj</button></div>`;
    n.onclick = async e => {
      const t = e.target.closest('[data-n]')?.dataset.n; if (t || e.target === n || e.target.id === 'anuluj') n.remove(); if (!t || t === typ()) return;
      const nowe = { ...auto, nadwozie: { typ: t } };
      try { await baza.zapiszAuto(nowe); auto = nowe; ustawRamke(); } catch (x) { blad(x); }
    };
    kam.append(n);
  };
  const ustawPoziomice = () => {
    const t = ramkaDla(teraz), chce = t === 'przymiar' || t === 'zarys', n = $('#poziomica'), p = polozenie;
    $('#wlaczPoziom').hidden = !chce || !DOE || !!zgoda; n.hidden = !chce || !p; if (n.hidden) return;
    const o = p.plasko ? obrot : p.obrot - (screen.orientation?.angle ?? window.orientation ?? 0);
    if (o !== obrot) { obrot = o; ustawRamke(); }
    const dwa = t === 'przymiar', ok = Math.abs(p.przechyl) <= 3 && (!dwa || Math.abs(p.pochyl) <= 3), [a, c] = $$('i', n);
    const x = k => `${Math.max(-1, Math.min(1, k / 15)) * 40}px`;
    a.style.transform = `translateX(${x(p.przechyl)})`; c.style.transform = `translateY(${x(-p.pochyl)})`; c.parentNode.hidden = !dwa;
    n.classList.toggle('ok', ok); n.classList.toggle('dwa', dwa); n.classList.toggle('lewo', dwa && przymiar.x > 0.5); r.classList.toggle('ok', dwa && ok);
    $('span', n).textContent = ok ? 'Równo' : `Przechył ${Math.round(Math.abs(p.przechyl))}°${dwa ? `, pochylenie ${Math.round(Math.abs(p.pochyl))}°` : ''}`;
  };
  const ustawRamke = () => {
    const t = ramkaDla(teraz); r.hidden = !t || t === 'zarys' || !v.videoWidth; ustawZarys(t); if (r.hidden) return;
    const b = $('.wizjer').getBoundingClientRect(), s = Math.min(b.width / v.videoWidth, b.height / v.videoHeight), k = kadr();
    Object.assign(r.style, { width: k.w * s + 'px', height: k.h * s + 'px', left: (b.width - v.videoWidth * s) / 2 + k.x * s + 'px', top: (b.height - v.videoHeight * s) / 2 + k.y * s + 'px' });
    r.classList.toggle('przymiar', t === 'przymiar');
  };
  r.onpointerdown = e => { if (ramkaDla(teraz) !== 'przymiar') return; chwyt = { x: e.clientX, y: e.clientY, p: przymiar }; r.setPointerCapture(e.pointerId); e.preventDefault(); };
  r.onpointermove = e => {
    if (!chwyt) return;
    const b = $('.wizjer').getBoundingClientRect(), s = Math.min(b.width / v.videoWidth, b.height / v.videoHeight);
    przymiar = wGranicach({ x: chwyt.p.x + (e.clientX - chwyt.x) / (v.videoWidth * s), y: chwyt.p.y + (e.clientY - chwyt.y) / (v.videoHeight * s) }); ustawRamke();
  };
  r.onpointerup = r.onpointercancel = () => { if (!chwyt) return; chwyt = null; try { localStorage.setItem('przymiar', JSON.stringify(przymiar)); } catch { /* zostaje do zamknięcia aparatu */ } };
  const probka = document.createElement('canvas');
  const zmierz = zrodlo => {
    const k = kadr(), s = Math.min(1, 640 / k.w); probka.width = Math.round(k.w * s); probka.height = Math.round(k.h * s);
    const c = probka.getContext('2d', { willReadFrequently: true });
    c.drawImage(zrodlo, k.x, k.y, k.w, k.h, 0, 0, probka.width, probka.height);
    return ostrosc(c.getImageData(0, 0, probka.width, probka.height));
  };
  const odswiez = () => {
    const i = kol.findIndex(k => k.nazwa === teraz), ile = zdj.filter(z => z.opis === teraz).length;
    $('#wybierz').innerHTML = `<small>${i < 0 ? 'poza listą' : `${i + 1} z ${kol.length}${kol[i].opcja ? ', jeśli są' : ''}`}${ile ? `, zrobione: ${ile}` : ''}</small><b>${esc(teraz)}</b>`;
    $('#licznik').textContent = `${nazwaAuta(auto)}, ${zdj.length}`;
    const o = zdj[zdj.length - 1]; $('#ost').innerHTML = o ? `<img src="${o.mini}" alt="">` : '';
    const p = $('#pozycje'); p.hidden = !uszkodzenie(o);
    p.textContent = o?.czesci?.length ? `Ostatnie zdjęcie: ${o.czesci.join(', ')}` : 'Dodaj pozycje do ostatniego zdjęcia';
    stan.textContent = ''; r.classList.remove('ok'); ustawRamke();
  };
  const krok = d => { const i = nazwy.indexOf(teraz); nowyPodpis(nazwy[(i + d + nazwy.length) % nazwy.length]); };
  const poZapisie = () => {
    const k = kol.find(x => x.nazwa === teraz);
    if (k && !k.wiele) teraz = pierwszyBrak(kol.indexOf(k) + 1);
    odswiez();
  };

  async function zapisz(blob, mini, wynik) {
    const d = new Date(), bajty = zData(new Uint8Array(await blob.arrayBuffer()), d);
    const z = { auto: auto.id, nr: auto.nastepny, opis: teraz, czas: czas(d), rozmiar: bajty.length, mini, nieostre: wynik !== null && wynik < PROG_OSTROSCI };
    const nowe = { ...auto, nastepny: auto.nastepny + 1, wyslane: 0 };
    await baza.dodajZdjecie(nowe, z, bajty.buffer);
    auto = nowe; zdj.push(z); return z;
  }
  function niewyrazne(z) {
    const n = document.createElement('div'); n.className = 'nakladka';
    n.innerHTML = `<div class="karta"><h2>Niewyraźne: ${esc(z.opis)}</h2><img src="${z.mini}" alt=""><button class="big blue" id="drugie">Zrób drugie</button><button class="big" id="zostaw">Jest czytelne, zostaw</button></div>`;
    kam.append(n);
    $('#drugie', n).onclick = async () => {
      try { await baza.usunZdjecie(z); zdj = zdj.filter(x => x !== z); } catch (e) { blad(e); }
      n.remove(); odswiez();
    };
    $('#zostaw', n).onclick = async () => {
      try { await baza.zmienZdjecie({ ...z, nieostre: false }); z.nieostre = false; } catch (e) { blad(e); }
      n.remove(); poZapisie();
    };
  }
  async function zrob(zrodlo, w, h, gotowy) {
    if (zajety) return; zajety = true; $('#spust').disabled = true;
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(zrodlo, 0, 0, w, h);
      const t = ramkaDla(teraz), wynik = (t === 'miernik' || t === 'napis') && !gotowy ? zmierz(c) : null;
      const blob = gotowy || await new Promise((ok, zle) => c.toBlob(b => b ? ok(b) : zle(new Error('aparat nie oddał zdjęcia')), 'image/jpeg', 0.92));
      const m = document.createElement('canvas'), s = 360 / Math.max(w, h); m.width = Math.round(w * s); m.height = Math.round(h * s);
      m.getContext('2d').drawImage(c, 0, 0, m.width, m.height); const mini = m.toDataURL('image/jpeg', 0.7);
      c.width = m.width = 0;
      const z = await zapisz(blob, mini, wynik);
      if (!zyje) return;
      if (z.nieostre) { odswiez(); niewyrazne(z); } else poZapisie();
    } catch (e) { blad(e); } finally { zajety = false; if (zyje) $('#spust').disabled = !v.videoWidth; }
  }

  async function uruchom() {
    stan.textContent = 'Włączam aparat';
    try {
      const s = await wlacz(); if (!zyje) return s.getTracks().forEach(t => t.stop());
      strumien = s; v.srcObject = s; await v.play().catch(() => {});
      const t = s.getVideoTracks()[0]; t.onended = () => { if (zyje && !document.hidden) uruchom(); };
      $('#lampa').hidden = !t.getCapabilities?.().torch;
      $('#spust').disabled = false; odswiez();
    } catch (e) { stan.textContent = 'Aparat w aplikacji nie działa (' + e.name + '). Użyj przycisku „Zwykły aparat”.'; }
  }
  const wroc = () => { if (!document.hidden && zyje && strumien?.getVideoTracks()[0].readyState !== 'live') uruchom(); else if (!document.hidden) v.play().catch(() => {}); };
  document.addEventListener('visibilitychange', wroc); addEventListener('resize', ustawRamke); v.onresize = ustawRamke;
  koniecAparatu = () => {
    zyje = false; clearInterval(zegar); clearInterval(zegarPoziomu); document.removeEventListener('visibilitychange', wroc); removeEventListener('resize', ustawRamke);
    strumien?.getTracks().forEach(t => { t.onended = null; t.stop(); }); strumien = null; koniecAparatu = () => {};
  };
  zegarPoziomu = setInterval(ustawPoziomice, 100);
  zegar = setInterval(() => {
    if (zajety || r.hidden || !v.videoWidth || $('.nakladka')) return;
    if (ramkaDla(teraz) === 'przymiar') { stan.textContent = 'Przymiar pionowo w ramkę. Ramkę przesuniesz palcem'; return; }
    const ok = zmierz(v) >= PROG_OSTROSCI; r.classList.toggle('ok', ok);
    stan.textContent = ok ? 'Ostre, rób zdjęcie' : ramkaDla(teraz) === 'miernik' ? 'Wyświetlacz miernika w ramkę' : 'Napis w ramkę';
  }, 400);

  $('#gotowe').onclick = ekranAuta; $('#wstecz').onclick = () => krok(-1); $('#dalej').onclick = () => krok(1);
  $('#wybierz').onclick = () => lista(kam, nowyPodpis);
  $('#nadwozie').onclick = zmienNadwozie;
  $('#pozycje').onclick = () => wybierzCzesci(kam, zdj[zdj.length - 1], odswiez);
  $('#ost').onclick = () => { const z = zdj[zdj.length - 1]; if (z) lista(kam, async o => { await podpisz(z, o); odswiez(); }); };
  $('#spust').onclick = () => zrob(v, v.videoWidth, v.videoHeight);
  $('#lampa').onclick = async () => { swiatlo = !swiatlo; try { await strumien.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: swiatlo }] }); } catch { swiatlo = false; } };
  $('#zwykly').onclick = () => $('#plik').click();
  $('#plik').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const b = await createImageBitmap(f); await zrob(b, b.width, b.height, f); b.close(); } catch (x) { blad(x); }
  };
  odswiez(); uruchom();
}

// Paczka ZIP dla komputera
async function paczka() {
  const p = $('#paczka'), cel = $('#paczki'), a = auto; p.disabled = true;
  try {
    const czesci = podziel(zdj.map(z => ({ ...z, blob: { size: z.rozmiar } }))), znak = Date.now().toString(36), zapisane = new Set();
    const opis = {
      wersja: 1, tablica: a.tablica, model: a.model || '', towarzystwo: a.towarzystwo, data: a.dzien, braki: braki(a, zdj), pozycje: pozycje(zdj),
      zdjecia: zdj.map(z => ({ plik: nazwaPliku(z.nr, z.opis), opis: z.opis, czas: z.czas, rozmiar: z.rozmiar, nieostre: z.nieostre, czesci: z.czesci || [] })),
    };
    const ile = zdj.length, nazwa = i => `ogledziny_${a.tablica}_${a.dzien}_${znak}_${i + 1}z${czesci.length}.zip`;
    cel.innerHTML = `<p class="info">Zapisz ${czesci.length === 1 ? 'paczkę' : `wszystkie paczki (${czesci.length})`}: „Zachowaj w Plikach”, potem iCloud Drive, folder Oględziny.</p>` +
      czesci.map((c, i) => `<button class="big" data-i="${i}">Przygotuj paczkę ${i + 1} z ${czesci.length}</button>`).join('');
    $$('[data-i]', cel).forEach(b => {
      const i = +b.dataset.i; let plik = null;
      // Dwa stuknięcia, bo iPhone otwiera okno zapisu tylko zaraz po dotknięciu.
      b.onclick = async () => {
        b.disabled = true;
        try {
          if (!plik) {
            b.textContent = 'Składam paczkę';
            const l = [];
            for (const z of czesci[i]) {
              const t = (await baza.plik(a.id, z.nr))?.bajty;
              if (!t || t.byteLength !== z.rozmiar) throw new Error(`zdjęcie ${z.nr} jest uszkodzone w pamięci telefonu`);
              l.push({ nazwa: nazwaPliku(z.nr, z.opis), blob: new Blob([t]), data: new Date(z.czas.replace(' ', 'T')) });
            }
            if (!i) l.push({ nazwa: 'dane.json', blob: new Blob([JSON.stringify(opis)]), data: new Date() });
            plik = new File([await zip(l)], nazwa(i), { type: 'application/zip' });
            b.textContent = `Zapisz paczkę ${i + 1} (${Math.round(plik.size / 1e6)} MB)`; b.classList.add('blue');
            return;
          }
          if (navigator.canShare?.({ files: [plik] })) await navigator.share({ files: [plik] });
          else { const u = URL.createObjectURL(plik), l = document.createElement('a'); l.href = u; l.download = plik.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
          zapisane.add(i); b.textContent = `Paczka ${i + 1} oddana, zapisz jeszcze raz`; b.classList.remove('blue');
          if (zapisane.size === czesci.length && auto?.id === a.id && auto.nastepny === a.nastepny) { auto.wyslane = ile; await baza.zapiszAuto(auto); }
        } catch (e) { if (e.name !== 'AbortError') blad(e); if (!plik) b.textContent = `Przygotuj paczkę ${i + 1} z ${czesci.length}`; } finally { b.disabled = false; }
      };
    });
  } catch (e) { blad(e); } finally { p.disabled = false; }
}

// Nowa wersja wchodzi sama na liście aut. W trakcie zdjęć czeka do powrotu na listę.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let byla = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (!byla) { byla = true; return; } nowaWersja = true; if ($('#nowe')) location.reload(); });
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
}
start().catch(blad);

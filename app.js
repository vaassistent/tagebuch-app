{
const VERSION = 2; // zusammen mit V in sw.js erhöhen
const $ = id => document.getElementById(id), app = $('app');
const SL = { frueh: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snack', nacht: 'Zur Nacht' };
const ORD = { frueh: 1, mittag: 2, snack: 3, abend: 4, nacht: 5 };
const MON = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const RULES = [['zw','Zielwert Korrektur zu Mahlzeiten','mg/dl',5],['div','Teiler Korrektur zu Mahlzeiten','',5],['nzw','Zielwert Korrektur nachts','mg/dl',5],['ndiv','Teiler Korrektur nachts','',5],['basal','Basalinsulin am Abend','IE',.5],['be','Kohlenhydrate je BE','g',1],['enz','Enzyme je Gramm Fett','',100]];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 2) => x == null || x === '' || isNaN(x) ? '' : Number(x).toLocaleString('de-DE', { maximumFractionDigits: d });
// Komma und Punkt gelten als Dezimalzeichen; alles andere ist ungültig
const val = s => { s = String(s ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) || /^\.\d+$/.test(s) ? Number(s) : null; };
const big = s => { s = String(s ?? '').replace(/\D/g, ''); return s ? Number(s) : null; };
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const now = () => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const shift = (m, n) => { const [y, k] = m.split('-').map(Number), d = new Date(y, k - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
const dDe = d => { const [y, m, t] = d.split('-').map(Number); return new Date(y, m - 1, t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); };
const dK = d => d.split('-').reverse().join('.');
const uid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let params = [], pReady = false, months = {}, saving = false, cfg = null, sync = { state: 'none', n: 0 };
let S = { v: 'home', m: today().slice(0, 7), F: null, P: null };
// S.F Formular, S.P geöffnete Faktor-Änderung

const pm = (k, d) => Calc.param(params, k, d);
const all = () => Object.values(months).flatMap(x => Object.entries(x || {}).filter(([, e]) => e && !e.del).map(([id, e]) => ({ ...e, id })));
const ofDay = d => all().filter(e => e.d === d);
const isBolus = e => e.k === 'meal' || e.k === 'night';

function say(t, ms = 4000) { const m = $('msg'); m.textContent = t; m.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => m.hidden = true, ms); }
function net(t) { $('net').textContent = t || ''; $('net').hidden = !t; }

/* ---------- Ansichten ---------- */
function render() {
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === S.v));
  if (S.F) return S.F.k === 'meal' || S.F.k === 'night' ? formView() : moreForm();
  ({ home, log, more, fac, set: setup })[S.v]();
}
function soft() { // Neue Daten: offene Eingaben nicht anfassen
  swap();
  if (S.F) { if (isBolus(S.F)) panel(); } else if (!S.P && S.v !== 'set') render();
}

function home() {
  const t = ofDay(today());
  const st = s => { const e = t.filter(e => e.slot === s && isBolus(e)); return e.length ? e.map(x => `${x.t ? x.t + ' Uhr: ' : 'Heute: '}${x.ie == null ? 'ohne Dosis' : nf(x.ie) + ' IE'}`).join(', ') : 'Noch nicht eingetragen'; };
  app.innerHTML = `<h1>Was möchtest du eintragen?</h1><div class="pick">${['frueh', 'mittag', 'abend', 'snack'].map(s => `<button data-new="${s}">${SL[s]}<span>${esc(st(s))}</span></button>`).join('')}<button class="n" data-new="nacht">Zur Nacht<span>${esc(st('nacht'))}</span></button></div>
  <h2>${dDe(today())}</h2>${dayList(t) || '<p class="mut">Heute gibt es noch keine Einträge.</p>'}<button class="e" data-a="set" style="margin-top:24px;border:0"><span class="mut" id="st">${esc(stText())}</span></button>`;
}

function newForm(slot) {
  const night = slot === 'nacht';
  S.F = { k: night ? 'night' : 'meal', slot, d: '', t: '', x: {}, ie: '', enz: '', basal: '', tIe: false, tEnz: false, tBa: false, p: null, edit: null };
  render(); scrollTo(0, 0);
}
function editForm(id) {
  const e = all().find(x => x.id === id); if (!e) return;
  const x = {}; for (const k of ['bz', 'kh', 'fat', 'pr', 'kc', 'gap', 'note', 'sys', 'dia', 'pul', 'ihb', 'kg', 'code', 'sen', 'blut']) x[k] = typeof e[k] === 'number' ? String(e[k]).replace('.', ',') : e[k] ?? '';
  S.F = { k: e.k, slot: e.slot || '', d: e.d, t: e.t || '', x, ie: e.ie == null ? '' : nf(e.ie), enz: e.enz == null ? '' : nf(e.enz), basal: e.basal == null ? '' : nf(e.basal), tIe: true, tEnz: true, tBa: true, p: e.p || null, edit: id, orig: e };
  render(); scrollTo(0, 0);
}
// Neue Einträge nehmen die am Tag gültigen Faktoren, alte behalten ihre gespeicherten
function fp() {
  const F = S.F; if (F.edit && F.p) return { ...F.p, efg: F.p.efg ?? pm('enz', F.d) };
  const d = F.d || today();
  return F.k === 'night' ? { zw: pm('nzw', d), div: pm('ndiv', d) } : { f: pm(F.slot, d), be: pm('be', d), zw: pm('zw', d), div: pm('div', d), efg: pm('enz', d) };
}
const inp = (id, l, u, mode = 'decimal') => `<label for="${id}">${l}<small>${u}</small><input id="${id}" data-x="${id}" inputmode="${mode}" autocomplete="off" value="${esc(S.F.x[id])}"></label>`;
const step = (id, v, s) => `<div class="step"><button data-step="${id}" data-by="-${s}" aria-label="weniger">−</button><input id="${id}" data-g="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}"><button data-step="${id}" data-by="${s}" aria-label="mehr">+</button></div>`;
const whenBox = () => { const F = S.F; return `<details id="wd" ${F.edit || F.d ? 'open' : ''}><summary>${F.edit ? 'Zeitpunkt' : 'Zeitpunkt: jetzt (ändern)'}</summary><div class="row"><label for="fd">Datum<input type="date" id="fd" max="${today()}" value="${esc(F.d || today())}"></label><label for="ft">Uhrzeit<input type="time" id="ft" value="${esc(F.t || (F.edit ? '' : now()))}"></label></div></details>`; };

function formView() {
  const F = S.F, n = F.k === 'night';
  app.innerHTML = `<div class="head"><h1>${SL[F.slot]}</h1><button data-a="close">Abbrechen</button></div>
  <div class="row k">${inp('bz', 'Blutzucker', 'mg/dl, blutig gemessen', 'numeric')}${n ? '' : inp('kh', 'Kohlenhydrate', 'Gramm')}</div>
  ${n ? '' : `<div class="row t">${inp('fat', 'Fett', 'Gramm')}${inp('pr', 'Eiweiß', 'Gramm')}${inp('kc', 'Kalorien', 'kcal')}</div>`}
  <div id="pan" aria-live="polite"></div>
  <label for="ie">${n ? 'Korrektur gespritzt (NovoRapid)' : 'Gespritzt (NovoRapid)'}<small>Einheiten (IE), vorausgefüllt mit der berechneten Dosis</small></label>${step('ie', F.ie, .5)}<div id="w2"></div>
  ${n ? `<label for="basal">Basalinsulin gespritzt (Tresiba)<small>Einheiten (IE)</small></label>${step('basal', F.basal, .5)}` : `<label for="enz">Enzyme genommen<small>Einheiten</small></label>${step('enz', F.enz, 5000)}`}
  ${whenBox()}<details ${F.x.note || F.x.gap ? 'open' : ''}><summary>Notiz${n ? '' : ' und Abstand'}</summary>${n ? '' : `<p>${inp('gap', 'Tatsächlicher Spritz-Ess-Abstand', 'Minuten vor dem Essen')}</p>`}<label for="note">Notiz<small>Bitte keine Namen eintragen</small><textarea id="note" data-x="note" rows="2">${esc(F.x.note)}</textarea></label></details>
  <div class="btns"><button class="pri big wide" data-a="save">Speichern</button>${F.edit ? '<button data-a="del" style="color:var(--bad)">Eintrag löschen</button>' : ''}</div>`;
  panel();
}

const W = (t, x, r) => `<div class="w${r ? ' r' : ''}"><b>${t}</b>${x || ''}</div>`;
function panel() {
  const F = S.F, n = F.k === 'night', p = fp(), el = $('pan'); if (!el) return;
  const need = n ? [p.zw, p.div] : [p.f, p.be, p.zw, p.div];
  if (F.edit && !n && F.p && !(p.f > 0)) { el.innerHTML = W('Ohne Berechnung eingetragen', 'Zu diesem Eintrag ist kein Faktor gespeichert.'); F.calc = null; return unusual(); }
  if (need.some(v => !(v > 0))) { el.innerHTML = W(pReady ? 'Ein Faktor fehlt' : 'Faktoren werden geladen …', pReady ? 'Bitte auf der Seite „Faktoren“ eintragen. Ohne ihn kann die App nicht rechnen.' : ''); F.calc = null; return; }
  const raw = k => String(F.x[k] ?? '').trim(), bz = val(F.x.bz), kh = n ? null : val(F.x.kh), fat = val(F.x.fat);
  let w = '';
  for (const [k, l] of n ? [['bz', 'Blutzucker']] : [['bz', 'Blutzucker'], ['kh', 'Kohlenhydrate'], ['fat', 'Fett'], ['pr', 'Eiweiß'], ['kc', 'Kalorien']]) if (raw(k) && val(F.x[k]) == null) w += W(`${l}: Zahl nicht lesbar`, 'Bitte nur Ziffern und ein Komma eingeben.', 1);
  if (bz != null && bz < 70) w += W('Blutzucker zu niedrig', 'Zuerst schnelle Kohlenhydrate nehmen, zum Beispiel Traubenzucker, und nachmessen. Erst danach essen und spritzen.', 1);
  else if (!n && bz != null && bz < 80) w += W('Niedriger Blutzucker', 'Erst essen, dann spritzen.');
  if (bz != null && (bz < 30 || bz > 500)) w += W('Blutzucker prüfen', 'Der Wert ist sehr ungewöhnlich. Stimmt die Eingabe?');
  if (kh != null && kh > 100) w += W('Kohlenhydrate prüfen', `${nf(kh)} g ist mehr als bei allen bisherigen Mahlzeiten.`);
  let html;
  if (n) {
    const r = Calc.night(bz, p); F.calc = bz == null ? null : r.ie;
    html = `<div class="dose n">Korrektur NovoRapid<div class="z">${bz == null ? '–' : nf(r.ie)} <small>IE</small></div>${bz == null ? 'Bitte den Blutzucker eintragen.' : `<dl><dt>(${nf(bz)} − ${nf(p.zw)}) ÷ ${nf(p.div)}</dt><dd>${nf(r.ki)}</dd></dl>`}</div>`;
    if (!F.tBa) { F.basal = nf(pm('basal', F.d || today())); $('basal').value = F.basal; }
  } else {
    const r = Calc.meal(bz, kh, p), any = bz != null || kh != null, ez = p.efg > 0 ? Calc.enzymes(fat, p.efg) : null; F.calc = any ? r.ie : null;
    if (any && bz == null && !raw('bz')) w += W('Blutzucker fehlt', 'Die Dosis enthält noch keine Korrektur.');
    if (any && kh == null && !raw('kh')) w += W('Kohlenhydrate fehlen', 'Die Dosis enthält nur die Korrektur.');
    html = `<div class="dose">Berechnete Dosis NovoRapid<div class="z">${any ? nf(r.ie) : '–'} <small>IE</small></div>${any ? `${bz != null ? `<p><b>${Calc.gap(bz)}</b></p>` : ''}<dl>${kh != null ? `<dt>${nf(kh)} g ÷ ${nf(p.be)} = ${nf(r.be)} BE × Faktor ${nf(p.f)}</dt><dd>${nf(r.mzi)}</dd>` : ''}${bz != null ? `<dt>Korrektur (${nf(bz)} − ${nf(p.zw)}) ÷ ${nf(p.div)}</dt><dd>${r.ki > 0 ? '+' : ''}${nf(r.ki).replace('-', '−')}</dd>` : ''}<dt>Summe, gerundet auf 0,5</dt><dd>${nf(r.sum).replace('-', '−')} → ${nf(r.ie)}</dd></dl>` : `Heute gilt Faktor ${nf(p.f)}. Bitte Blutzucker und Kohlenhydrate eintragen.`}</div>`;
    html += `<div class="dose z2">Berechnete Enzyme<div class="z">${ez == null ? '–' : nf(ez)} <small>Einheiten</small></div>${ez == null ? (p.efg > 0 ? 'Bitte das Fett eintragen.' : 'Der Enzym-Faktor fehlt. Bitte auf der Seite „Faktoren“ eintragen.') : `<dl><dt>${nf(fat)} g Fett × ${nf(p.efg)}</dt><dd>${nf(fat * p.efg)}</dd><dt>Gerundet auf 5.000</dt><dd>${nf(ez)}</dd></dl>`}</div>`;
    if (F.d && F.d !== today() || F.edit) html = html.replace('Heute gilt', 'Es gilt');
    if (!F.tEnz) { F.enz = nf(ez); $('enz').value = F.enz; }
  }
  if (!F.tIe) { F.ie = F.calc == null ? '' : nf(F.calc); $('ie').value = F.ie; }
  w += stacked();
  el.innerHTML = w + html; unusual();
}
function stacked() { // schon eingetragen, oder Insulin der letzten 4 Stunden
  const F = S.F; if (F.edit) return '';
  const d = F.d || today(), t = F.t || now(), at = Date.parse(`${d}T${t}`), L = all().filter(e => isBolus(e) && e.ie > 0);
  let w = '';
  const same = F.slot !== 'snack' && all().find(e => isBolus(e) && e.d === d && e.slot === F.slot);
  if (same) w += W(`${SL[F.slot]} ist schon eingetragen`, `${same.t ? 'Um ' + esc(same.t) + ' Uhr' : 'An diesem Tag'}${same.ie == null ? '' : ' mit ' + nf(same.ie) + ' IE'}. Bitte nicht doppelt spritzen.`);
  const r = L.filter(e => e.t && e !== same).map(e => ({ e, h: (at - Date.parse(`${e.d}T${e.t}`)) / 36e5 })).filter(x => x.h >= 0 && x.h < 4).sort((a, b) => a.h - b.h)[0];
  if (r) w += W(`Um ${esc(r.e.t)} Uhr wurden schon ${nf(r.e.ie)} IE gespritzt`, 'Davon kann noch etwas wirken. Die App zieht das nicht ab.');
  return w;
}
function unusual() {
  const F = S.F, el = $('w2'); if (!el) return; const g = val(F.ie); let w = '';
  if (g != null) {
    const from = shift((F.d || today()).slice(0, 7), -3), h = all().filter(e => e.k === F.k && e.ie > 0 && e.d >= from && e.id !== F.edit);
    let s = h.filter(e => e.slot === F.slot), nm = SL[F.slot]; if (s.length < 10) { s = h; nm = 'alle Mahlzeiten'; }
    if (s.length >= 10) {
      const v = s.map(e => e.ie), hi = Math.max(...v), lo = Math.min(...v);
      if (g > hi) w += W('Ungewöhnlich hohe Dosis', `In den letzten Monaten waren es höchstens ${nf(hi)} IE (${nm}). Bitte Eingaben prüfen.`);
      else if (F.k === 'meal' && g < lo && val(F.x.kh) > 0) w += W('Ungewöhnlich niedrige Dosis', `In den letzten Monaten waren es mindestens ${nf(lo)} IE (${nm}). Bitte Eingaben prüfen.`);
    } else if (g > 10) w += W('Ungewöhnlich hohe Dosis', 'Bitte Eingaben prüfen.');
    if (F.calc != null && Math.abs(g - F.calc) >= 2) w += W('Weicht von der Berechnung ab', `Berechnet wurden ${nf(F.calc)} IE.`);
  } else if (String(F.ie).trim()) w = W('Dosis: Zahl nicht lesbar', '', 1);
  el.innerHTML = w;
}

/* ---------- Tagebuch ---------- */
const sortE = L => L.sort((a, b) => (ORD[a.slot] || 9) - (ORD[b.slot] || 9) || (a.t || '').localeCompare(b.t || ''));
function line(e) {
  let a, b = '', c = '', n = e.k === 'night'; const j = x => x.filter(Boolean).join(' · ');
  if (isBolus(e)) {
    a = SL[e.slot]; b = e.ie == null ? '' : nf(e.ie) + ' IE';
    c = j([e.t && e.t + ' Uhr', e.bz && nf(e.bz) + ' mg/dl', e.kh != null && nf(e.kh, 1) + ' g KH', e.p?.f && 'Faktor ' + nf(e.p.f), e.basal && `${e.bn || 'Basal'} ${nf(e.basal)} IE`, e.enz && 'Enzyme ' + nf(e.enz), e.calc != null && e.ie != null && Math.abs(e.calc - e.ie) >= .5 && `berechnet ${nf(e.calc)} IE`, e.note]);
  } else if (e.k === 'bp') { a = 'Blutdruck'; b = [e.sys, e.dia].map(x => x ?? '–').join('/'); c = j([e.t && e.t + ' Uhr', e.pul && 'Puls ' + e.pul, e.ihb === '+' && 'Extrasystolen']); }
  else if (e.k === 'kg') { a = 'Gewicht'; b = nf(e.kg, 1) + ' kg'; }
  else if (e.k === 'sensor') { a = 'Neuer Sensor'; c = j([e.t && e.t + ' Uhr', e.code]); }
  else if (e.k === 'vgl') { a = 'Sensorvergleich'; c = j([e.t && e.t + ' Uhr', e.sen != null && 'Sensor ' + e.sen, e.blut != null && 'blutig ' + e.blut]); }
  else { a = 'Notiz'; c = e.note; }
  return `<button class="e" data-edit="${esc(e.id)}"><b>${a}</b><b class="i${n ? ' n' : ''}">${esc(b)}</b>${c ? `<span class="mut">${esc(c)}</span>` : ''}</button>`;
}
const dayList = L => sortE(L).map(line).join('');
function log() {
  const [y, m] = S.m.split('-'); 
  const by = {}; all().filter(e => e.d.startsWith(S.m)).forEach(e => (by[e.d] ??= []).push(e));
  const ds = Object.keys(by).sort().reverse();
  app.innerHTML = `<h1>Tagebuch</h1><div class="mon"><button data-mon="-1" aria-label="Vorheriger Monat">‹</button><span>${MON[m - 1]} ${y}</span><button data-mon="1" aria-label="Nächster Monat" ${S.m >= today().slice(0, 7) ? 'disabled style="visibility:hidden"' : ''}>›</button></div>
  <details id="xp"><summary>Exportieren</summary><label for="xr">Zeitraum<select id="xr"><option value="m">${MON[m - 1]} ${y}</option><option value="y">Jahr ${y}</option><option value="a">Alles</option></select></label><div class="btns"><button class="pri" data-x2="xlsx">Als Excel speichern</button><button data-x2="csv">Als CSV speichern</button></div></details>
  <p class="mut">Zum Ändern einen Eintrag antippen.</p>${ds.length ? ds.map(d => `<h2 class="day">${dDe(d)}</h2>${dayList(by[d])}`).join('') : '<p>In diesem Monat gibt es keine Einträge.</p>'}`;
}

/* ---------- Weitere Werte ---------- */
const KIND = { bp: 'Blutdruck', kg: 'Gewicht', vgl: 'Sensorvergleich', sensor: 'Neuer Sensor', notiz: 'Notiz' };
function more() {
  const L = all().filter(e => KIND[e.k]).sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || ''))).slice(0, 12);
  app.innerHTML = `<h1>Weitere Werte</h1><div class="btns">${Object.entries(KIND).map(([k, l]) => `<button class="big" data-more="${k}">${l}</button>`).join('')}</div><h2>Zuletzt eingetragen</h2>${L.map(e => `<div class="mut" style="margin-top:12px">${dK(e.d)}</div>${line(e)}`).join('') || '<p>Noch nichts eingetragen.</p>'}`;
}
function moreForm() {
  const F = S.F, b = { bp: () => `<div class="row t k">${inp('sys', 'Oberer', 'systolisch', 'numeric')}${inp('dia', 'Unterer', 'diastolisch', 'numeric')}${inp('pul', 'Puls', 'pro Minute', 'numeric')}</div><label for="ihb">Extrasystolen (IHB)<select id="ihb" data-x="ihb"><option value="">Nicht angegeben</option><option value="-" ${F.x.ihb === '-' ? 'selected' : ''}>Nein</option><option value="+" ${F.x.ihb === '+' ? 'selected' : ''}>Ja</option></select></label>`,
    kg: () => `<div class="row k">${inp('kg', 'Gewicht', 'kg')}</div>`, vgl: () => `<div class="row k">${inp('sen', 'Sensor', 'mg/dl', 'text')}${inp('blut', 'Blutig', 'mg/dl', 'numeric')}</div>`,
    sensor: () => inp('code', 'Sensornummer', 'steht auf der Packung', 'text'), notiz: () => `<label for="note">Notiz<small>Bitte keine Namen eintragen</small><textarea id="note" data-x="note" rows="4">${esc(F.x.note)}</textarea></label>` }[F.k]();
  app.innerHTML = `<div class="head"><h1>${KIND[F.k]}</h1><button data-a="close">Abbrechen</button></div>${b}<br>${whenBox()}<div class="btns"><button class="pri big" data-a="save">Speichern</button>${F.edit ? '<button data-a="del" style="color:var(--bad)">Eintrag löschen</button>' : ''}</div>`;
}

/* ---------- Faktoren ---------- */
function facRow(k, l, u, st) {
  const v = pm(k, today()), P = S.P?.key === k ? S.P : null, H = params.filter(p => p.key === k && !p.del).sort((a, b) => b.from.localeCompare(a.from) || (b.c || 0) - (a.c || 0));
  const once = H.some(p => p.once && p.from === today());
  return `<section class="f"><div class="top"><div><strong>${l}</strong>${once ? '<div class="mut">Nur heute</div>' : ''}</div><b>${v == null ? '–' : nf(v)}${u ? ` <small style="font-size:17px">${u}</small>` : ''}</b><button data-pe="${k}">Ändern</button></div>
  ${P ? `<div class="ed"><label for="pv">Neuer Wert</label>${step('pv', P.v, st)}<div id="pw"></div><div class="seg"><button data-pm="ab" aria-pressed="${P.mode === 'ab'}">Ab heute dauerhaft</button><button data-pm="once" aria-pressed="${P.mode === 'once'}">Nur heute</button><button data-pm="date" aria-pressed="${P.mode === 'date'}">Ab einem anderen Datum</button></div>${P.mode === 'date' ? `<label for="pd">Gültig ab<input type="date" id="pd" value="${esc(P.d)}"></label><br>` : ''}<p class="mut">Gespeicherte Einträge ändern sich dadurch nicht.</p><div class="btns" style="margin-bottom:0"><button class="pri" data-a="psave">Übernehmen</button><button data-a="pclose">Abbrechen</button></div></div>` : ''}
  <details><summary>Verlauf (${H.length})</summary>${H.map((p, i) => `<div class="h"><span>${p.once ? 'Nur am' : 'Ab'} ${dK(p.from)}: <b>${nf(p.val)}</b></span>${H.filter(q => !q.once).length > 1 || p.once ? `<button data-pdel="${esc(p.id)}">${S.del === p.id ? 'Wirklich löschen?' : 'Löschen'}</button>` : ''}</div>`).join('')}</details></section>`;
}
function fac() {
  app.innerHTML = `<h1>Faktoren</h1><p>Der Faktor sagt, wie viele Einheiten auf eine BE kommen. Änderungen bitte nur wie mit der Arztpraxis besprochen.</p>${!pReady ? '<p>Wird geladen …</p>' : ['frueh', 'mittag', 'abend', 'snack'].map(k => facRow(k, SL[k], '', .1)).join('') + `<h2>Enzyme</h2>` + facRow(...RULES.find(r => r[0] === 'enz')) + `<h2>Rechenregeln</h2>` + RULES.filter(r => r[0] !== 'enz').map(r => facRow(...r)).join('') + '<h2>Online-Sicherung</h2><button class="wide" data-a="set">Einstellungen öffnen</button>' + `<p class="mut" style="margin-top:20px">Version ${VERSION}</p>`}`;
}
function pWarn() { const P = S.P, el = $('pw'); if (!el) return; const v = val(P.v), o = pm(P.key, today()); el.innerHTML = v == null || v <= 0 ? W('Bitte eine Zahl größer als 0 eingeben', '', 1) : o && (v > o * 1.5 || v < o / 1.5) ? W('Große Änderung', `Bisher galt ${nf(o)}. Ist das so besprochen?`) : ''; }

/* ---------- Speichern ---------- */
// Erst auf dem Gerät sichern, dann im Hintergrund zu GitHub übertragen
async function put(m, id, e) { const f = await Sync.write(m, id, e); months[m] = f.e; push(); }
const errT = () => 'Nicht gespeichert. Bitte noch einmal versuchen.';
async function save() {
  if (saving) return; const F = S.F;
  const bad = t => say(t, 5000), e = { k: F.k, d: F.d || today(), t: F.t || (F.edit ? '' : now()) };
  if (e.d > today()) return bad('Das Datum liegt in der Zukunft.');
  const numK = ['bz', 'kh', 'fat', 'pr', 'kc', 'gap', 'sys', 'dia', 'pul', 'kg', 'blut'];
  for (const k of numK) { const r = String(F.x[k] ?? '').trim(); if (r && !(k === 'gap' && /^-\d+$/.test(r)) && val(r) == null) return bad('Eine Zahl ist nicht lesbar. Bitte prüfen.'); if (r) e[k] = k === 'gap' ? Number(r.replace(',', '.')) : val(r); }
  for (const k of ['note', 'ihb', 'code']) if (String(F.x[k] ?? '').trim()) e[k] = String(F.x[k]).trim().slice(0, 500);
  if (F.x.sen) e.sen = val(F.x.sen) ?? String(F.x.sen).slice(0, 10);
  if (F.slot) e.slot = F.slot;
  if (isBolus(F)) {
    const p = fp(); if (Object.values(p).some(v => v === undefined)) return bad('Ein Faktor fehlt.');
    if (String(F.ie).trim() && val(F.ie) == null) return bad('Die gespritzte Dosis ist nicht lesbar.');
    if (e.bz == null && e.kh == null && val(F.ie) == null && val(F.basal) == null) return bad('Bitte zuerst Werte eintragen.');
    e.p = Object.fromEntries(Object.entries(p).filter(([, v]) => v != null)); if (F.calc != null) e.calc = F.calc; if (val(F.ie) != null) e.ie = val(F.ie);
    if (F.k === 'night') { if (val(F.basal) != null) { e.basal = val(F.basal); e.bn = F.orig?.bn || 'Tresiba'; } } else if (big(F.enz) != null) e.enz = big(F.enz);
  } else if (Object.keys(e).filter(k => !['k', 'd', 't', 'slot', 'ihb'].includes(k)).length === 0) return bad('Bitte zuerst einen Wert eintragen.');
  if (F.orig?.src) e.src = F.orig.src;
  e.c = F.orig?.c || Date.now(); if (F.edit) e.u = Date.now();
  const id = F.edit || F.nid || (F.nid = uid()), m = e.d.slice(0, 7), om = F.orig?.d.slice(0, 7);
  saving = true; const b = document.querySelector('[data-a=save]'); if (b) { b.disabled = true; b.textContent = 'Wird gespeichert …'; }
  try { await put(m, id, e); if (om && om !== m) await put(om, id, { del: true }); S.F = null; render(); scrollTo(0, 0); say(navigator.onLine ? 'Gespeichert' : 'Auf dem Handy gespeichert'); }
  catch (x) { say(errT(x), 9000); if (b) { b.disabled = false; b.textContent = 'Speichern'; } }
  saving = false;
}
async function del(b) {
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Wirklich löschen?'; return; }
  const F = S.F, m = F.orig.d.slice(0, 7);
  try { await put(m, F.edit, { del: true }); S.F = null; render(); say('Eintrag gelöscht'); } catch (x) { say(errT(x), 9000); }
}
async function psave() {
  const P = S.P, v = val(P.v); if (saving) return; if (v == null || v <= 0) return pWarn();
  const from = P.mode === 'date' ? P.d : today(); if (!from) return say('Bitte ein Datum wählen.');
  saving = true; const o = { key: P.key, val: v, from, once: P.mode === 'once', c: Date.now() }, id = uid();
  try { setP((await Sync.write('params', id, o)).e); push(); S.P = null; render(); say('Neuer Wert gespeichert'); } catch (x) { say(errT(x), 9000); } saving = false;
}
async function pdel(id) {
  if (S.del !== id) { const k = params.find(p => p.id === id)?.key; S.del = id; render(); document.querySelector(`[data-pdel="${CSS.escape(id)}"]`)?.closest('details').setAttribute('open', ''); return; }
  S.del = null; try { setP((await Sync.write('params', id, { del: true })).e); push(); render(); say('Gelöscht'); } catch (x) { say(errT(x), 9000); }
}

/* ---------- Export ---------- */
const lib = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
async function exportData(kind, b) {
  const r = $('xr').value, lab = b.textContent; b.disabled = true; b.textContent = 'Wird erstellt …';
  try {
    const key = r === 'm' ? S.m : r === 'y' ? S.m.slice(0, 4) : '';
    const L = all().filter(e => e.d.startsWith(key)).sort((a, b) => a.d.localeCompare(b.d) || (ORD[a.slot] || 9) - (ORD[b.slot] || 9) || (a.t || '').localeCompare(b.t || ''));
    const A = [['Datum', 'Uhrzeit', 'Mahlzeit', 'Blutzucker mg/dl', 'KH g', 'BE', 'Faktor', 'Zielwert', 'Teiler', 'Berechnet IE', 'Gespritzt IE', 'Basalinsulin', 'Basal IE', 'Fett g', 'Eiweiß g', 'kcal', 'Enzyme', 'Abstand Min', 'Notiz']];
    const B = [['Datum', 'Uhrzeit', 'Art', 'Systolisch', 'Diastolisch', 'Puls', 'Extrasystolen', 'Gewicht kg', 'BZ Sensor', 'BZ blutig', 'Sensornummer', 'Notiz']];
    for (const e of L) isBolus(e) ? A.push([dK(e.d), e.t, SL[e.slot], e.bz, e.kh, e.kh != null && e.p?.be ? Math.round(e.kh / e.p.be * 100) / 100 : null, e.p?.f, e.p?.zw, e.p?.div, e.calc, e.ie, e.bn, e.basal, e.fat, e.pr, e.kc, e.enz, e.gap, e.note]) : B.push([dK(e.d), e.t, KIND[e.k], e.sys, e.dia, e.pul, e.ihb, e.kg, e.sen, e.blut, e.code, e.note]);
    const C = [['Wert', 'Gültig ab', 'Nur an diesem Tag', 'Zahl'], ...params.filter(p => !p.del).sort((a, b) => a.key.localeCompare(b.key) || a.from.localeCompare(b.from)).map(p => [SL[p.key] ? 'Faktor ' + SL[p.key] : RULES.find(x => x[0] === p.key)?.[1] || p.key, dK(p.from), p.once ? 'ja' : 'nein', p.val])];
    const name = 'Diabetes-Tagebuch-' + (key || 'alles'); let data;
    if (kind === 'csv') { // Text, der wie eine Formel beginnt, entschärfen
      const c = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/^([=+\-@])(?=.)/, "'$1").replace(/"/g, '""') + '"';
      const H = [...A[0], 'Art', ...B[0].slice(3, 11)];
      data = '\ufeff' + [H, ...A.slice(1).map(x => [...x, 'Insulin']), ...B.slice(1).map(x => [x[0], x[1], ...Array(16).fill(null), x[11], x[2], ...x.slice(3, 11)])].map(x => x.map(c).join(';')).join('\r\n');
    } else {
      if (!window.XLSX) await lib('xlsx.full.min.js');
      const wb = XLSX.utils.book_new(); for (const [n, t] of [['Mahlzeiten', A], ['Weitere Werte', B], ['Faktoren', C]]) { const s = XLSX.utils.aoa_to_sheet(t); s['!cols'] = t[0].map(h => ({ wch: Math.max(10, h.length + 2) })); s['!autofilter'] = { ref: s['!ref'] }; XLSX.utils.book_append_sheet(wb, s, n); }
      data = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = `${name}.${kind}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Datei erstellt');
  } catch (e) { say('Export hat nicht geklappt. Bitte noch einmal versuchen.', 8000); }
  b.disabled = false; b.textContent = lab;
}

/* ---------- Bedienung ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.v) { S.v = D.v; S.F = S.P = S.del = null; render(); scrollTo(0, 0); }
  else if (D.new) newForm(D.new);
  else if (D.more) { S.F = { k: D.more, slot: '', d: '', t: '', x: {}, edit: null }; render(); scrollTo(0, 0); }
  else if (D.edit) editForm(D.edit);
  else if (D.mon) { S.m = shift(S.m, +D.mon); render(); }
  else if (D.x2) exportData(D.x2, b);
  else if (D.step) {
    const i = $(D.step), by = +D.by, cur = (D.step === 'enz' ? big(i.value) : val(i.value)) ?? 0;
    i.value = nf(Math.max(0, Math.round((cur + by) * 100) / 100)).replace(D.step === 'pv' ? /\./g : /$^/, ''); i.dispatchEvent(new Event('input', { bubbles: true }));
  }
  else if (D.pe) { S.P = { key: D.pe, v: String(pm(D.pe, today()) ?? '').replace('.', ','), mode: 'ab', d: today() }; render(); }
  else if (D.pm) { S.P.mode = D.pm; render(); pWarn(); }
  else if (D.pdel) pdel(D.pdel);
  else if (D.a === 'close') { S.F = null; render(); }
  else if (D.a === 'pclose') { S.P = null; render(); }
  else if (D.a === 'save') save(); else if (D.a === 'psave') psave(); else if (D.a === 'del') del(b);
});
document.addEventListener('input', ev => {
  const i = ev.target, F = S.F;
  if (i.id === 'pv') { S.P.v = i.value; return pWarn(); }
  if (i.id === 'pd') { S.P.d = i.value; return; }
  if (!F) return;
  if (i.dataset.x) { F.x[i.dataset.x] = i.value; if (isBolus(F) && i.id !== 'note' && i.id !== 'gap') panel(); }
  else if (i.dataset.g) { F[i.id] = i.value; F[{ ie: 'tIe', enz: 'tEnz', basal: 'tBa' }[i.id]] = i.value.trim() !== '' || !!F.edit; unusual(); }
  else if (i.id === 'fd') { F.d = i.value; if (!F.t && !F.edit) F.t = $('ft').value; if (isBolus(F)) panel(); }
  else if (i.id === 'ft') { F.t = i.value; if (isBolus(F)) panel(); }
});

/* ---------- Abgleich ---------- */
const CODE = { offline: 'Kein Internet', token: 'Der Zugangsschlüssel ist abgelaufen oder ungültig.', rights: 'Der Zugangsschlüssel darf hier nicht schreiben.', repo: 'Das Repository wurde nicht gefunden oder der Schlüssel gilt nicht dafür.', public: 'Das Repository ist öffentlich. Gesundheitsdaten bitte nur in ein privates.', limit: 'GitHub nimmt gerade keine Daten an. Die App versucht es später erneut.', server: 'GitHub antwortet nicht richtig. Die App versucht es später erneut.' };
const setP = e => params = Object.entries(e || {}).filter(([, p]) => !p.del).map(([id, p]) => ({ ...p, id }));
async function reload() { const f = await Sync.files(); months = {}; for (const [n, x] of Object.entries(f)) n === 'params' ? setP(x.e) : months[n] = x.e; pReady = true; }
async function status() {
  const n = await Sync.waiting(), last = await Sync.meta('last'), err = await Sync.meta('err');
  sync = { ...sync, n, last, err };
  net(!cfg ? '' : ['token', 'rights', 'repo'].includes(err) ? 'Sicherung gestört: ' + CODE[err] + ' Die Einträge bleiben auf diesem Gerät gespeichert.' : '');
  const el = $('st'); if (el) el.textContent = stText();
}
const stText = () => !cfg ? 'Online-Sicherung ist nicht eingerichtet' : sync.n ? (navigator.onLine ? 'Wird noch gesichert' : 'Auf dem Handy gespeichert, wird bei Internet gesichert') : sync.last ? 'Alles online gesichert, zuletzt ' + new Date(sync.last).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
async function push() {
  await status(); if (!cfg) return;
  navigator.serviceWorker?.ready.then(r => r.sync?.register('abgleich')).catch(() => {});
  const r = await Sync.sync(); await reload(); await status(); soft(); return r;
}
function setup(msg = '') {
  S.F = S.P = null; S.v = 'set'; document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', false));
  app.innerHTML = `<h1>Online-Sicherung</h1>${msg ? W(esc(msg), '', 1) : ''}<p>${cfg ? `Verbunden mit <b>${esc(cfg.repo)}</b>. ${esc(stText())}` : 'Einmal einrichten, danach läuft die Sicherung von selbst.'}</p>
  <form id="sf" autocomplete="off"><label for="repo">Privates GitHub-Repository<small>name/repository</small><input id="repo" autocapitalize="none" spellcheck="false" value="${esc(cfg?.repo || '')}"></label><br><label for="tok">Zugangsschlüssel (Token)<small>Wird nur auf diesem Gerät gespeichert</small><input id="tok" type="password" autocomplete="off"></label>
  <div class="btns"><button class="pri big">Verbinden</button>${cfg ? '<button type="button" data-a="now">Jetzt abgleichen</button>' : ''}<button type="button" data-v="home">${cfg ? 'Zurück' : 'Ohne Sicherung weiter'}</button></div></form>`;
}
document.addEventListener('submit', async ev => {
  ev.preventDefault(); const repo = $('repo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), token = $('tok').value.trim(), b = ev.target.querySelector('.pri');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return say('Bitte das Repository als name/repository eingeben.'); if (!token) return say('Bitte den Zugangsschlüssel eingeben.');
  b.disabled = true; b.textContent = 'Wird verbunden …'; const c = { repo, token };
  try {
    await Sync.check(c);
    if (cfg && cfg.repo !== repo) for (const n of Object.keys(await Sync.files())) await Sync.edit(n, f => { f.sha = null; f.ver++; });
    await Sync.meta('cfg', c); await Sync.meta('err', null); cfg = c; navigator.storage?.persist?.();
    const r = await push(); if (r.state !== 'ok') throw r;
    S.v = 'home'; render(); say('Verbunden. Alle Daten sind auf diesem Gerät.');
  } catch (e) { const t = $('tok')?.value; setup(CODE[e?.code] || 'Verbinden hat nicht geklappt.'); $('repo').value = repo; if (t) $('tok').value = t; }
});
document.addEventListener('click', async ev => { const a = ev.target.closest('[data-a]')?.dataset.a; if (a === 'set') setup(); if (a === 'now') { const r = await push(); setup(r.state === 'ok' ? '' : CODE[r.code]); if (r.state === 'ok') say('Abgeglichen'); } });
// Neue Fassung: beim Öffnen und Zurückkehren suchen, nie mitten in einer Eingabe wechseln
let fresh = false;
const swap = () => { if (fresh && !S.F && !S.P && S.v !== 'set' && !saving) { fresh = false; location.reload(); } };
async function updates() {
  const sw = navigator.serviceWorker; if (!sw) return;
  const had = !!sw.controller; sw.addEventListener('controllerchange', () => { if (had || updates.on) { fresh = true; swap(); } updates.on = true; });
  const reg = await sw.register('sw.js', { updateViaCache: 'none' }).catch(() => null); if (!reg) return;
  const look = () => { if (!document.hidden) { swap(); if (navigator.onLine) reg.update().catch(() => {}); } };
  document.addEventListener('visibilitychange', look); addEventListener('online', look); setInterval(look, 1800000);
}
async function boot() {
  try { cfg = await Sync.meta('cfg') || null; await reload(); } catch { return net('Der Speicher dieses Geräts ist nicht erreichbar. Bitte die App neu öffnen und nicht im privaten Modus nutzen.'); }
  if (!cfg && !params.length) setup(); else render();
  push();
  addEventListener('online', push); addEventListener('offline', status);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) push(); });
  setInterval(() => { if (!document.hidden) push(); }, 300000);
  navigator.serviceWorker?.addEventListener('message', async () => { await reload(); await status(); soft(); });
  updates();
}
boot();
}

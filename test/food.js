// Lebensmittel: Suche, Summen, Portionen und Barcode-Prüfung. Ohne Oberfläche, damit einzeln prüfbar.
const Food = (() => {
  const norm = s => String(s).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/[^a-z0-9%,]+/g, ' ').trim();
  const SYN = { teigwaren: ['nudeln'], semmel: ['brotchen'], mohre: ['karotte'], mohren: ['karotte'], bulette: ['frikadelle'], eier: ['huhnerei'], ei: ['huhnerei'], apfelsine: ['orange'] };
  const stem = t => t.length > 4 ? t.replace(/(en|n|s|e)$/, '') : t;
  const RAW = /^(vollkorn|eier|dinkel)?nudeln|^(eier|voll|dinkel|reis|glas|eier frisch).*nudeln|^reis |^wildreis|^kartoffel /;
  function prep(list) { return list.map(f => ({ ...f, q: ' ' + norm(f.n) + ' ', a: !f.own && BASIC[f.n] ? norm(BASIC[f.n]).split(' ') : null })); }
  function search(list, query, max = 25) {
    const T = norm(query).split(' ').filter(Boolean); if (!T.length) return [];
    const A = T.map(t => [...new Set([...(SYN[t] || []), t, stem(t)])]), out = [];
    for (const f of list) {
      let s = 0, ok = true;
      for (let i = 0; i < T.length; i++) {
        let b = 0;
        for (const a of A[i]) { const p = f.q.indexOf(a); if (p < 0) continue; b = Math.max(b, f.q.startsWith(' ' + a + ' ') ? 60 : f.q.startsWith(' ' + a) ? 48 : f.q.includes(' ' + a + ' ') ? 40 : f.q.includes(a + ' ') ? 32 : f.q.includes(' ' + a) ? 24 : 8); }
        if (f.a) { if (f.a.includes(T[i])) b = Math.max(b, 60) + 60; else if (T[i].length > 1 && f.a.some(w => w.startsWith(T[i]) || w === stem(T[i]) || stem(w) === stem(T[i]))) b = Math.max(b, 40) + 40; }
        if (!b) { ok = false; break; } s += b;
      }
      if (!ok) continue;
      s -= f.q.length / 4;
      if (f.own) s += 200; if (f.use) s += Math.min(40, f.use * 4);
      if (!f.own) {
        const has = w => T.some(t => w.startsWith(t) || t.startsWith(w));
        for (const w of ['tiefgefroren', 'konserve', 'getrocknet', 'pulver', 'beikost', 'glutenfrei', 'gedunstet', 'geschmort']) if (f.q.includes(w) && !has(w)) s -= 15;
        if (f.q.includes(' roh ')) s += RAW.test(f.q.trim()) ? 30 : 12; // er wiegt roh
      }
      out.push([s, f]);
    }
    return out.sort((a, b) => b[0] - a[0] || a[1].n.localeCompare(b[1].n)).slice(0, max).map(x => x[1]);
  }
  // Grundlebensmittel: Alltagswörter für die Suche. Bewusst ohne Portionsgewichte, die sind je Haushalt verschieden.
  const BASIC = {"Nudeln eifrei, roh":"nudeln spaghetti penne pasta makkaroni teigwaren",
    "Vollkornnudeln eifrei, roh":"nudeln vollkornnudeln spaghetti pasta",
    "Eiernudeln roh":"eiernudeln",
    "Nudeln eifrei, gekocht":"nudeln gekocht spaghetti pasta",
    "Reis poliert, roh":"reis",
    "Reis parboiled, poliert, roh":"reis",
    "Reis unpoliert, roh":"reis naturreis vollkornreis",
    "Reis poliert, gekocht":"reis gekocht",
    "Kartoffel geschält, roh":"kartoffeln",
    "Kartoffel ungeschält, roh":"kartoffeln pellkartoffeln",
    "Hühnerei roh":"ei eier huhnerei",
    "Hühnerei gekocht":"ei eier huhnerei gekocht",
    "Weizenbrötchen":"brötchen semmel schrippe",
    "Roggenbrötchen":"brötchen",
    "Vollkornbrötchen":"brötchen",
    "Mehrkornbrötchen":"brötchen",
    "Vollkornbrot":"brot",
    "Roggenmischbrot":"brot graubrot mischbrot",
    "Weizenmischbrot":"brot graubrot mischbrot",
    "Roggenvollkornbrot":"brot schwarzbrot",
    "Weizenbrot/Weißbrot":"brot weißbrot",
    "Weizentoastbrot/Buttertoastbrot":"toast toastbrot brot",
    "Weizenvollkorntoastbrot":"toast vollkorntoast toastbrot",
    "Hafer Flocken":"haferflocken",
    "Süßrahmbutter":"butter",
    "Pflanzenmargarine Vollfett, angereichert mit Vitaminen":"margarine",
    "Vollmilch frisch, 3,5 % Fett, pasteurisiert":"milch vollmilch",
    "Milch fettarm, frisch, 1,5 % Fett, pasteurisiert":"milch",
    "H-Vollmilch 3,5 % Fett, ultrahocherhitzt":"milch h-milch",
    "Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.":"quark magerquark",
    "Speisequark Halbfettstufe, 20 % Fett i. Tr.":"quark",
    "Joghurt mild, mind. 3,5 % Fett":"joghurt naturjoghurt",
    "Joghurt fettarm, mind. 1,5 % bis max. 1,8 % Fett":"joghurt naturjoghurt",
    "Gouda 48 % Fett i. Tr.":"gouda käse",
    "Edamer mind. 50 % Fett i. Tr.":"edamer käse",
    "Konfitüre extra":"marmelade konfitüre",
    "Honig":"honig",
    "Nuss-Nougat-Creme":"nutella schokocreme",
    "Apfel roh":"apfel äpfel",
    "Banane roh":"banane",
    "Birne roh":"birne",
    "Orange roh":"orange",
    "Erdbeere roh":"erdbeeren",
    "Tomate roh":"tomate",
    "Gurke roh":"gurke",
    "Karotte/Möhre, roh":"möhren karotten",
    "Schwein Kochschinken, Kochpökelware":"kochschinken schinken",
    "Fleischwurst":"fleischwurst lyoner wurst",
    "Leberwurst einfach":"leberwurst wurst",
    "Salami":"salami wurst",
    "Wiener Würstchen":"wiener würstchen",
    "Hähnchen Brustfilet, roh":"hähnchen hähnchenbrust hühnchen",
    "Hähnchenbrustfilet gebraten":"hähnchen hähnchenbrust gebraten",
    "Schweineschnitzel paniert, gebraten":"schnitzel",
    "Olivenöl":"öl olivenöl",
    "Sonnenblumenöl":"öl",
    "Rapsöl/Rüböl":"öl rapsöl",
    "Pilsner Bier":"bier pils",
    "Apfelsaft":"saft apfelsaft",
    "Orangensaft":"saft orangensaft",
    "Kaffee (Getränk)":"kaffee",
    "Colagetränk koffeinhaltig":"cola",
    "Vollmilchschokolade":"schokolade",
    "Zucker braun (Kandisfarin/Rohzucker)":"zucker",
    "Zwieback eifrei":"zwieback",
    "Semmelknödel":"knödel klöße",
    "Linse reif":"linsen getrocknet",
    "Erbse grün, roh":"erbsen"};
  const portion = f => f.pn && f.pg > 0 ? { n: f.pn, g: f.pg } : null; // nur selbst gewogene Portionen
  const weighed = n => { const q = norm(n); if (!/nudeln|reis|kartoffel|linse|spatzle|bulgur|couscous|quinoa|hirse/.test(q)) return ''; return / roh( |$)/.test(q) ? 'roh' : /gekocht|gedunstet/.test(q) ? 'gekocht' : ''; };
  const r1 = x => Math.round(x * 10 + 1e-7) / 10;
  function sum(items) { const t = { kh: 0, fat: 0, pr: 0, kc: 0 }; for (const i of items) { t.kh += i.k * i.g / 100; t.fat += i.f * i.g / 100; t.pr += i.p * i.g / 100; t.kc += i.e * i.g / 100; } return { kh: r1(t.kh), fat: r1(t.fat), pr: r1(t.pr), kc: Math.round(t.kc) }; }
  // Tippfehler in Nährwerten je 100 g erkennen. err verhindert das Speichern, warn nicht.
  function plausible(f) {
    if ([f.k, f.f, f.p, f.e].some(v => v == null || !(v >= 0))) return { err: 'Bitte alle vier Werte von der Packung eintragen.' };
    if (f.k > 100 || f.f > 100 || f.p > 100 || f.k + f.f + f.p > 102) return { err: 'Zusammen sind das mehr als 100 g je 100 g. Bitte prüfen.' };
    if (f.e > 950) return { err: 'Der Brennwert ist zu hoch. Bitte kcal eintragen, nicht kJ.' };
    const c = 4 * f.k + 4 * f.p + 9 * f.f; if (Math.abs(c - f.e) > Math.max(25, f.e * .25)) return { warn: `Aus KH, Fett und Eiweiß ergeben sich etwa ${Math.round(c)} kcal. Bitte noch einmal mit der Packung vergleichen.` };
    return {};
  }
  function ean(s) { s = String(s).replace(/\D/g, ''); if (![8, 12, 13].includes(s.length)) return null; const d = [...s].map(Number), c = d.pop(); const t = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0); return (10 - t % 10) % 10 === c ? s.padStart(s.length === 12 ? 13 : s.length, '0') : null; }
  function fromOFF(j, code) { const p = j?.product; if (!p) return null; const N = p.nutriments || {}, v = x => { x = typeof x === 'string' ? parseFloat(x) : x; return Number.isFinite(x) && x >= 0 ? r1(x) : null; }; return { n: [p.product_name_de || p.product_name, String(p.brands || '').split(',')[0]].filter(Boolean).join(', ').slice(0, 80), k: v(N.carbohydrates_100g), f: v(N.fat_100g), p: v(N.proteins_100g), e: v(N['energy-kcal_100g']) == null ? null : Math.round(v(N['energy-kcal_100g'])), ean: code }; }
  return { norm, prep, search, portion, weighed, sum, plausible, ean, fromOFF, r1 };
})();
if (typeof module !== 'undefined') module.exports = Food;

// Lebensmittel: Suche, Summen, Portionen und Barcode-Prüfung. Ohne Oberfläche, damit einzeln prüfbar.
const Food = (() => {
  const norm = s => String(s).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/[^a-z0-9%,]+/g, ' ').trim();
  const SYN = { teigwaren: ['nudeln'], semmel: ['brotchen'], mohre: ['karotte'], mohren: ['karotte'], bulette: ['frikadelle'], eier: ['huhnerei'], ei: ['huhnerei'], apfelsine: ['orange'] };
  const stem = t => t.length > 4 ? t.replace(/(en|n|s|e)$/, '') : t;
  const RAW = /^(vollkorn|eier|dinkel)?nudeln|^(eier|voll|dinkel|reis|glas|eier frisch).*nudeln|^reis |^wildreis|^kartoffel /;
  function prep(list) { return list.map(f => ({ ...f, q: ' ' + norm(f.n) + ' ', a: !f.own && BASIC[f.n] ? norm(BASIC[f.n][0]).split(' ') : null })); }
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
  // Grundlebensmittel: Alltagswörter und übliche Portion. Portionen gelten immer als geschätzt.
  const BASIC = {"Nudeln eifrei, roh":["nudeln spaghetti penne pasta makkaroni teigwaren"],
    "Vollkornnudeln eifrei, roh":["nudeln vollkornnudeln spaghetti pasta"],
    "Eiernudeln roh":["eiernudeln"],
    "Nudeln eifrei, gekocht":["nudeln gekocht spaghetti pasta"],
    "Reis poliert, roh":["reis"],
    "Reis parboiled, poliert, roh":["reis"],
    "Reis unpoliert, roh":["reis naturreis vollkornreis"],
    "Reis poliert, gekocht":["reis gekocht"],
    "Kartoffel geschält, roh":["kartoffeln","mittelgroße",80],
    "Kartoffel ungeschält, roh":["kartoffeln pellkartoffeln","mittelgroße",80],
    "Hühnerei roh":["ei eier huhnerei","Ei",55],
    "Hühnerei gekocht":["ei eier huhnerei gekocht","Ei",55],
    "Weizenbrötchen":["brötchen semmel schrippe","Stück",50],
    "Roggenbrötchen":["brötchen","Stück",50],
    "Vollkornbrötchen":["brötchen","Stück",60],
    "Mehrkornbrötchen":["brötchen","Stück",60],
    "Vollkornbrot":["brot","Scheibe",50],
    "Roggenmischbrot":["brot graubrot mischbrot","Scheibe",45],
    "Weizenmischbrot":["brot graubrot mischbrot","Scheibe",45],
    "Roggenvollkornbrot":["brot schwarzbrot","Scheibe",50],
    "Weizenbrot/Weißbrot":["brot weißbrot","Scheibe",30],
    "Weizentoastbrot/Buttertoastbrot":["toast toastbrot brot","Scheibe",25],
    "Weizenvollkorntoastbrot":["toast vollkorntoast toastbrot","Scheibe",25],
    "Hafer Flocken":["haferflocken","Esslöffel",10],
    "Süßrahmbutter":["butter","Teelöffel",5],
    "Pflanzenmargarine Vollfett, angereichert mit Vitaminen":["margarine","Teelöffel",5],
    "Vollmilch frisch, 3,5 % Fett, pasteurisiert":["milch vollmilch","Glas 200 ml",200],
    "Milch fettarm, frisch, 1,5 % Fett, pasteurisiert":["milch","Glas 200 ml",200],
    "H-Vollmilch 3,5 % Fett, ultrahocherhitzt":["milch h-milch","Glas 200 ml",200],
    "Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.":["quark magerquark","Esslöffel",30],
    "Speisequark Halbfettstufe, 20 % Fett i. Tr.":["quark","Esslöffel",30],
    "Joghurt mild, mind. 3,5 % Fett":["joghurt naturjoghurt","Becher",150],
    "Joghurt fettarm, mind. 1,5 % bis max. 1,8 % Fett":["joghurt naturjoghurt","Becher",150],
    "Gouda 48 % Fett i. Tr.":["gouda käse","Scheibe",30],
    "Edamer mind. 50 % Fett i. Tr.":["edamer käse","Scheibe",30],
    "Konfitüre extra":["marmelade konfitüre","Teelöffel",10],
    "Honig":["honig","Teelöffel",8],
    "Nuss-Nougat-Creme":["nutella schokocreme","Teelöffel",10],
    "Apfel roh":["apfel äpfel","Stück",150],
    "Banane roh":["banane","Stück ohne Schale",120],
    "Birne roh":["birne","Stück",150],
    "Orange roh":["orange","Stück ohne Schale",150],
    "Erdbeere roh":["erdbeeren"],
    "Tomate roh":["tomate","Stück",80],
    "Gurke roh":["gurke"],
    "Karotte/Möhre, roh":["möhren karotten","Stück",80],
    "Schwein Kochschinken, Kochpökelware":["kochschinken schinken","Scheibe",30],
    "Fleischwurst":["fleischwurst lyoner wurst","Scheibe",20],
    "Leberwurst einfach":["leberwurst wurst","Esslöffel",20],
    "Salami":["salami wurst","Scheibe",10],
    "Wiener Würstchen":["wiener würstchen","Stück",50],
    "Hähnchen Brustfilet, roh":["hähnchen hähnchenbrust hühnchen"],
    "Hähnchenbrustfilet gebraten":["hähnchen hähnchenbrust gebraten"],
    "Schweineschnitzel paniert, gebraten":["schnitzel"],
    "Olivenöl":["öl olivenöl","Esslöffel",10],
    "Sonnenblumenöl":["öl","Esslöffel",10],
    "Rapsöl/Rüböl":["öl rapsöl","Esslöffel",10],
    "Pilsner Bier":["bier pils","Glas 330 ml",330],
    "Apfelsaft":["saft apfelsaft","Glas 200 ml",200],
    "Orangensaft":["saft orangensaft","Glas 200 ml",200],
    "Kaffee (Getränk)":["kaffee","Tasse",150],
    "Colagetränk koffeinhaltig":["cola","Glas 200 ml",200],
    "Vollmilchschokolade":["schokolade","Stück",5],
    "Zucker braun (Kandisfarin/Rohzucker)":["zucker","Teelöffel",5],"Zwieback eifrei":["zwieback","Stück",10],
    "Semmelknödel":["knödel klöße"],
    "Linse reif":["linsen getrocknet"],
    "Erbse grün, roh":["erbsen"]};
  const portion = f => f.pn && f.pg > 0 ? { n: f.pn, g: f.pg } : !f.own && BASIC[f.n]?.[1] ? { n: BASIC[f.n][1], g: BASIC[f.n][2] } : null;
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

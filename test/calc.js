// Rechenregeln, getrennt von der Oberfläche, damit sie einzeln prüfbar sind.
const Calc = {
  // Auf halbe Einheiten runden (wie VRUNDEN in Excel), nie unter 0
  half(x) { return x > 0 ? Math.floor(x / 0.5 + 0.5 + 1e-9) * 0.5 : 0; },

  // p: {f Faktor, be Gramm KH je BE, zw Zielwert, div Teiler}
  meal(bz, kh, p) {
    const be = kh == null ? 0 : kh / p.be;
    const mzi = be * p.f;
    const ki = bz == null ? 0 : (bz - p.zw) / p.div;
    const sum = mzi + ki;
    return { be, mzi, ki, sum, ie: Calc.half(sum) };
  },

  night(bz, p) {
    const ki = bz == null ? 0 : (bz - p.zw) / p.div;
    return { ki, ie: Calc.half(ki) };
  },

  enzymes(fat, perGram) { return fat == null ? null : Math.floor(fat * perGram / 5000 + 0.5 + 1e-9) * 5000; },

  // Spritz-Ess-Abstand laut Tabelle im bisherigen Tagebuch
  gap(bz) {
    if (bz == null) return null;
    if (bz < 80) return 'Erst nach dem Essen spritzen';
    if (bz <= 120) return 'Unmittelbar vor dem Essen';
    if (bz <= 160) return '15 Minuten vor dem Essen';
    if (bz <= 200) return '30 Minuten vor dem Essen';
    if (bz <= 300) return '45 Minuten vor dem Essen';
    return '60 Minuten vor dem Essen';
  },

  // Gültiger Wert am Tag d: "nur an diesem Tag" schlägt "gilt ab"
  param(list, key, d) {
    const a = list.filter(p => p.key === key && !p.del);
    const newest = (x, y) => (x.from < y.from ? 1 : x.from > y.from ? -1 : (y.c || 0) - (x.c || 0));
    const once = a.filter(p => p.once && p.from === d).sort(newest)[0];
    if (once) return once.val;
    const base = a.filter(p => !p.once).sort(newest);
    const hit = base.find(p => p.from <= d) || base[base.length - 1];
    return hit ? hit.val : null;
  }
};
if (typeof module !== 'undefined') module.exports = Calc;

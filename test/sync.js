// Lokaler Speicher und Abgleich mit GitHub. Läuft in der Seite und im Service Worker.
// Alles wird zuerst auf dem Gerät gespeichert. Jeder Eintrag trägt den Zeitstempel _t,
// beim Zusammenführen gewinnt je Eintrag die neuere Fassung. Gelöschtes bleibt als {del:true} markiert.
const Sync = (() => {
  const TEST = self.location.pathname.includes('/test/'); // Testversion: eigener Speicher, kein Abgleich
  let dbp;
  const open = () => dbp ??= new Promise((ok, no) => {
    const r = indexedDB.open(TEST ? 'tagebuch-test' : 'tagebuch', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('meta'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); };
  });
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function meta(k, v) {
    const t = (await open()).transaction('meta', v === undefined ? 'readonly' : 'readwrite'), s = t.objectStore('meta');
    if (v === undefined) return req(s.get(k));
    v === null ? s.delete(k) : s.put(v, k);
    return done(t);
  }
  const done = t => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
  // Datei in EINER Transaktion lesen und ändern, damit Seite und Hintergrund sich nichts überschreiben
  async function edit(name, fn) {
    const t = (await open()).transaction('files', 'readwrite', { durability: 'strict' }), s = t.objectStore('files'), fin = done(t);
    const f = await req(s.get(name)) || { e: {}, ver: 0, synced: 0, sha: null };
    fn(f); s.put(f, name); await fin; return f;
  }
  async function files() {
    const s = (await open()).transaction('files').objectStore('files');
    const [k, v] = await Promise.all([req(s.getAllKeys()), req(s.getAll())]);
    return Object.fromEntries(k.map((n, i) => [n, v[i]]));
  }
  const write = (name, id, e) => edit(name, f => { const _t = Math.max(Date.now(), (f.e[id]?._t || 0) + 1); f.e[id] = { ...e, _t }; f.ver++; });
  // Führt den Stand von GitHub ein. Rückgabe: Gibt es hier etwas, das dort noch fehlt?
  function merge(local, remote) {
    let ahead = false;
    for (const [id, r] of Object.entries(remote)) { const l = local[id]; if (!l || (r._t || 0) > (l._t || 0)) local[id] = r; }
    for (const [id, l] of Object.entries(local)) if (!remote[id] || (l._t || 0) > (remote[id]._t || 0)) ahead = true;
    return ahead;
  }
  const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o); };
  const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  async function api(c, path, opt = {}) {
    let r; const ab = new AbortController(), to = setTimeout(() => ab.abort(), 25000);
    try { r = await fetch('https://api.github.com/repos/' + c.repo + path, { ...opt, cache: 'no-store', signal: ab.signal, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.token, 'X-GitHub-Api-Version': '2022-11-28' } });
      const j = await r.json().catch(() => null); return { s: r.status, j, r };
    } catch { throw { code: 'offline' }; } finally { clearTimeout(to); }
  }
  const fail = x => { throw { code: x.s === 401 ? 'token' : x.s === 403 || x.s === 429 ? (x.r.headers.get('x-ratelimit-remaining') === '0' || x.s === 429 ? 'limit' : 'rights') : x.s === 404 ? 'repo' : 'server', status: x.s }; };
  async function check(c) { // Vor dem Einrichten: gibt es das Repository, ist es privat, darf geschrieben werden?
    const x = await api(c, ''); if (x.s !== 200) fail(x);
    if (!x.j.private) throw { code: 'public' };
    if (x.j.permissions && !x.j.permissions.push) throw { code: 'rights' };
  }
  async function pull(c, name, sha) {
    const x = await api(c, `/contents/data/${name}.json`); if (x.s === 404) return edit(name, f => { f.sha = null; f.ver++; }); if (x.s !== 200) fail(x);
    let b = x.j; if (!b.content) { const y = await api(c, '/git/blobs/' + b.sha); if (y.s !== 200) fail(y); b = { sha: b.sha, content: y.j.content }; }
    const d = JSON.parse(dec(b.content)); // beschädigte Datei bricht ab, statt überschrieben zu werden
    return edit(name, f => { const ahead = merge(f.e, d.e || {}); f.sha = b.sha; if (ahead) f.ver++; else f.synced = f.ver; });
  }
  async function run() {
    const c = TEST ? null : await meta('cfg'); if (!c) return { state: 'none' };
    const x = await api(c, '/contents/data'); let list = [];
    if (x.s === 200) list = x.j; else if (x.s === 404) { const y = await api(c, ''); if (y.s !== 200) fail(y); } else fail(x);
    let L = await files();
    for (const f of list) { const n = f.name.replace(/\.json$/, ''); if (/^(params|foods|favs|\d{4}-\d{2})$/.test(n) && f.name.endsWith('.json') && L[n]?.sha !== f.sha) await pull(c, n, f.sha); }
    L = await files();
    for (const n of Object.keys(L)) for (let i = 0; ; i++) {
      const f = (await files())[n]; if (f.ver === f.synced) break; if (i > 3) throw { code: 'server' };
      const body = { message: 'Sicherung ' + n, content: enc(JSON.stringify({ e: f.e }, null, 0)) }; if (f.sha) body.sha = f.sha;
      const y = await api(c, `/contents/data/${n}.json`, { method: 'PUT', body: JSON.stringify(body) });
      if (y.s === 200 || y.s === 201) await edit(n, g => { g.sha = y.j.content.sha; g.synced = f.ver; });
      else if (y.s === 409 || y.s === 422) await pull(c, n); // anderes Gerät war schneller: zusammenführen und erneut
      else fail(y);
    }
    await meta('last', Date.now()); await meta('err', null); return { state: 'ok' };
  }
  let again = false, busy = null;
  function sync() { // nie zwei Abgleiche gleichzeitig, auch nicht mit dem Hintergrund
    if (busy) { again = true; return busy; }
    return busy = (async () => {
      let r; do { again = false;
        try { r = await (self.navigator.locks ? navigator.locks.request('abgleich', run) : run()); }
        catch (e) { r = { state: 'error', code: e?.code || 'server' }; if (r.code !== 'offline') await meta('err', r.code); }
      } while (again && r.state === 'ok');
      busy = null; return r;
    })();
  }
  const waiting = async () => { let n = 0; const last = await meta('last') || 0; for (const f of Object.values(await files())) if (f.ver !== f.synced) n += Math.max(1, Object.values(f.e).filter(e => (e._t || 0) > last).length); return n; };
  return { TEST, meta, edit, files, write, check, sync, waiting, merge };
})();

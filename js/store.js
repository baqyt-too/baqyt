/* ===== Деректер қабаты (прототип): localStorage + IndexedDB =====
   Нақты қолданыста бұл қабат Supabase/PostgreSQL-ға ауыстырылады (supabase/schema.sql қараңыз). */

/* --- SHA-256 (құпиясөз хэші үшін, сыртқы кітапханасыз) --- */
var sha256 = (function () {
  var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  return function (str) {
    var b = Array.from(unescape(encodeURIComponent(str))).map(function (c) { return c.charCodeAt(0); });
    var l = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (var i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], W = new Array(64);
    for (var o = 0; o < b.length; o += 64) {
      for (i = 0; i < 16; i++) W[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  };
})();

function uid(p) { return (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function randSalt() {
  var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
  return Array.from(a).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
}
/* Тұзды, көп реттік хэштеу: "s2:итерация:тұз:хэш". Құпиясөздің өзі ешқайда сақталмайды. */
function hashPassword(pass, salt, iter) {
  salt = salt || randSalt(); iter = iter || 3000;
  var h = salt + ':' + pass;
  for (var i = 0; i < iter; i++) h = sha256(h + salt);
  return 's2:' + iter + ':' + salt + ':' + h;
}
function verifyPassword(pass, stored) {
  if (!stored) return false;
  var p = stored.split(':');
  return hashPassword(pass, p[2], +p[1]) === stored;
}
function todayISO(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}

/* --- Негізгі дерекқор --- */
var DB = (function () {
  var KEY = 'bk_db_v1', data = null;
  function load() {
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    return data;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast(L('Браузер жады толды. Резервтік көшірме жасап, ескі файлдарды өшіріңіз.', 'Память браузера заполнена. Сделайте резервную копию и удалите старые файлы.'), 'err'); return false; }
  }
  function col(name) { if (name === 'users' && data.users?.some(u => u.role === 'parent')) data.users = data.users.filter(u => u.role !== 'parent'); if (!data[name]) data[name] = []; return data[name]; }
  function find(name, id) { return col(name).find(function (x) { return x.id === id; }); }
  function add(name, obj, logText) {
    obj.id = obj.id || uid(name.slice(0, 2) + '_'); obj.createdAt = obj.createdAt || new Date().toISOString();
    col(name).push(obj); if (logText !== false) audit('create', name, logText || tr(obj.title) || obj.name || obj.id); save(); return obj;
  }
  function update(name, id, patch, logText) {
    var o = find(name, id); if (!o) return null;
    Object.assign(o, patch, { updatedAt: new Date().toISOString() });
    if (logText !== false) audit('update', name, logText || tr(o.title) || o.name || id); save(); return o;
  }
  function remove(name, id, logText) {
    var arr = col(name), i = arr.findIndex(function (x) { return x.id === id; });
    if (i < 0) return; var o = arr[i]; arr.splice(i, 1);
    audit('delete', name, logText || tr(o.title) || o.name || id); save();
  }
  function audit(action, entity, details) {
    var u = Auth.user(); if (!data) return;
    col('audit').unshift({ id: uid('au_'), date: new Date().toISOString(), userId: u ? u.id : null, userName: u ? u.name : L('Қонақ', 'Гость'), role: u ? u.role : 'guest', action: action, entity: entity, details: String(details || '').slice(0, 200) });
    if (data.audit.length > 3000) data.audit.length = 3000;
  }
  function nextNumber() {
    data.counters = data.counters || {}; var y = new Date().getFullYear();
    var k = 'req' + y; data.counters[k] = (data.counters[k] || 0) + 1;
    return 'BK-' + y + '-' + ('0000' + data.counters[k]).slice(-4);
  }
  function trackView(route) {
    if (!data) return; var d = todayISO(); data.views = data.views || {};
    data.views[d] = data.views[d] || {}; var r = route.split('/').slice(0, 2).join('/') || '/';
    data.views[d][r] = (data.views[d][r] || 0) + 1; save();
  }
  return {
    load: load, save: save, col: col, find: find, add: add, update: update, remove: remove, audit: audit,
    nextNumber: nextNumber, trackView: trackView,
    get data() { return data; }, set data(v) { data = v; }, KEY: KEY
  };
})();

/* --- Файлдар (фото, PDF, Word) — IndexedDB --- */
var Files = (function () {
  var dbp = null, cache = {};
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('bk_files', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('files'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('files', mode), st = t.objectStore('files'), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function put(blob, name) {
    var id = uid('f_');
    return tx('readwrite', function (st) { st.put({ blob: blob, name: name || 'file', type: blob.type, size: blob.size, date: new Date().toISOString() }, id); }).then(function () { return id; });
  }
  function get(id) { return tx('readonly', function (st) { return st.get(id); }); }
  function del(id) { delete cache[id]; return tx('readwrite', function (st) { st.delete(id); }); }
  function url(ref) {
    if (!ref) return Promise.resolve('');
    if (!/^f_/.test(ref)) return Promise.resolve(ref);
    if (cache[ref]) return Promise.resolve(cache[ref]);
    return get(ref).then(function (r) { if (!r) return ''; cache[ref] = URL.createObjectURL(r.blob); return cache[ref]; });
  }
  function all() {
    return open().then(function (db) {
      return new Promise(function (res) {
        var out = {}, t = db.transaction('files', 'readonly'), c = t.objectStore('files').openCursor();
        c.onsuccess = function () { var cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); };
      });
    });
  }
  function putWithId(id, rec) { return tx('readwrite', function (st) { st.put(rec, id); }); }
  return { put: put, get: get, del: del, url: url, all: all, putWithId: putWithId };
})();

/* --- Авторизация және рөлдер --- */
var Auth = (function () {
  var SKEY = 'bk_session', TTL = 30 * 60 * 1000;
  function user() {
    try {
      var s = JSON.parse(sessionStorage.getItem(SKEY)); if (!s || s.exp < Date.now() || !DB.data) return null;
      var u = DB.find('users', s.uid); if (!u || !u.active) return null; return u;
    } catch (e) { return null; }
  }
  function touch() { var u = user(); if (u) sessionStorage.setItem(SKEY, JSON.stringify({ uid: u.id, exp: Date.now() + TTL })); }
  function lockInfo(login) { var l = JSON.parse(localStorage.getItem('bk_lock') || '{}'); return l[login] || { fails: 0, until: 0 }; }
  function setLock(login, v) { var l = JSON.parse(localStorage.getItem('bk_lock') || '{}'); l[login] = v; localStorage.setItem('bk_lock', JSON.stringify(l)); }
  function login(lg, pass) {
    lg = String(lg || '').trim().toLowerCase();
    var li = lockInfo(lg);
    if (li.until > Date.now()) return { ok: false, msg: L('Тым көп сәтсіз әрекет. ' + Math.ceil((li.until - Date.now()) / 60000) + ' минуттан кейін қайталаңыз.', 'Слишком много неудачных попыток. Повторите через ' + Math.ceil((li.until - Date.now()) / 60000) + ' мин.') };
    var u = DB.col('users').find(function (x) { return x.login.toLowerCase() === lg; });
    if (!u || !u.active || !verifyPassword(pass, u.pass)) {
      li.fails++; if (li.fails >= 5) { li.until = Date.now() + 5 * 60000; li.fails = 0; } setLock(lg, li);
      DB.audit('login_fail', 'users', lg); DB.save();
      return { ok: false, msg: L('Логин немесе құпиясөз қате.', 'Неверный логин или пароль.') };
    }
    setLock(lg, { fails: 0, until: 0 });
    sessionStorage.setItem(SKEY, JSON.stringify({ uid: u.id, exp: Date.now() + TTL }));
    u.lastLogin = new Date().toISOString(); DB.audit('login', 'users', u.login); DB.save();
    return { ok: true, user: u };
  }
  function logout() { var u = user(); if (u) { DB.audit('logout', 'users', u.login); DB.save(); } sessionStorage.removeItem(SKEY); }
  /* Құқықтар матрицасы */
  var PERMS = {
    admin: ['*'],
    head: ['dashboard', 'requests', 'reports', 'stats', 'staff.view', 'groups.view', 'children.view', 'announce', 'audit.view', 'surveys', 'messages'],
    teacher: ['group.own', 'attendance', 'plans', 'messages', 'group.events', 'library.upload', 'reports.own', 'devnotes'],
  };
  function can(perm) { var u = user(); if (!u) return false; var p = PERMS[u.role] || []; return p.indexOf('*') >= 0 || p.indexOf(perm) >= 0; }
  return { user: user, login: login, logout: logout, can: can, touch: touch, PERMS: PERMS };
})();

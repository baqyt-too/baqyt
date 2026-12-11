/* The HTTP version keeps only the current role's server projection in memory. */
var SERVER_MODE = location.protocol !== 'file:';
var PortalAPI = (function () {
  let currentUser = null;
  let saved = null;
  let writing = false;
  function describe(code, status) {
    const labels = {
      INVALID_INPUT:['Енгізілген деректерді тексеріңіз','Проверьте введённые данные'],
      FORBIDDEN:['Бұл әрекетке рұқсат жоқ','Недостаточно прав для этого действия'],
      CONFLICT:['Дерек басқа құрылғыда өзгерді. Бетті жаңартыңыз','Данные изменились на другом устройстве. Обновите страницу'],
      BAD_CREDENTIALS:['Логин немесе құпиясөз қате','Неверный логин или пароль'],
      PASSWORD_LENGTH:['Құпиясөз 10–256 таңбадан тұруы керек','Пароль должен содержать от 10 до 256 символов'],
      LOGIN_IN_USE:['Бұл логин қолданыста','Этот логин уже занят'],
      DUPLICATE_DATE:['Осы күнге арналған жазба бар','Запись за эту дату уже существует'],
      SLOT_BOOKED:['Бұл уақытқа өтініш тіркелген','На это время уже есть запись'],
      SLOT_UNAVAILABLE:['Бұл уақыт бос емес','Время приёма уже занято'],
      LAST_ADMIN:['Кемінде бір белсенді әкімші қалуы керек','Должен остаться хотя бы один активный администратор'],
      FILE_ACCESS:['Файлға қол жеткізу мүмкін емес','Нет доступа к файлу']
    };
    const byStatus = {
      401:['Кіру деректерін тексеріңіз немесе қайта кіріңіз','Проверьте пароль или войдите снова'],
      413:['Файл тым үлкен','Файл слишком большой'],
      429:['Сұраныстар тым жиі. Кейін қайталаңыз','Слишком много запросов. Повторите позже']
    };
    const label = labels[code] || byStatus[status] || ['Сұраныс орындалмады','Не удалось выполнить запрос'];
    return L(label[0],label[1]);
  }
  let version = 0;

  async function request(path, payload, options) {
    const init = options || (payload === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const res = await fetch('/api/' + path, Object.assign({ credentials: 'same-origin', cache: 'no-store' }, init));
    if (!res.ok) {
      let message;
      try { const body = await res.json(); message = body.error || body.message; } catch {}
      throw new Error(describe(message,res.status));
    }
    return res.status === 204 ? {} : res.json();
  }
  function accept(result) {
    if (!result.data) return;
    DB.data = result.data;
    saved = structuredClone(result.data);
    currentUser = result.user || null;
  }
  async function load() {
    const stamp = ++version;
    const result = await request('state');
    if (!writing && version === stamp) accept(result);
    return DB.data;
  }
  function delta(entity, previous, next, id) {
    const before = {}, value = {};
    Object.keys(next).forEach(key => {
      if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) {
        value[key] = next[key];
        if (Object.hasOwn(previous, key)) before[key] = previous[key];
      }
    });
    return Object.keys(value).length ? { entity, op: id ? 'update' : 'set', id, before, value } : null;
  }
  function differences() {
    const changes = [];
    Object.keys(saved).forEach(entity => {
      if (entity === 'settings') {
        const change = delta(entity, saved.settings, DB.data.settings);
        if (change) changes.push(change);
      } else if (Array.isArray(saved[entity]) && entity !== 'audit') {
        const prior = new Map(saved[entity].map(r => [r.id, r]));
        DB.col(entity).forEach(row => {
          const prev = prior.get(row.id);
          const change = prev ? delta(entity, prev, row, row.id) : { entity, op: 'add', id: row.id, value: row };
          if (change) changes.push(change);
          prior.delete(row.id);
        });
        prior.forEach((before,id) => changes.push({entity, op:'remove', id, before}));
      }
    });
    return changes;
  }
  async function commit(primary) {
    if (writing) throw new Error(L('Алдыңғы өзгеріс сақталып жатыр', 'Дождитесь сохранения предыдущего изменения'));
    const changes = differences();
    if (primary) changes.unshift(primary);
    if (!changes.length) return;
    writing = true;
    ++version;
    try {
      const result = changes.length === 1 ? await request('mutate', changes[0]) : await request('batch', { changes });
      accept(result);
      return result.record || (primary && DB.find(primary.entity, primary.id));
    } catch (error) {
      DB.data = structuredClone(saved);
      try { accept(await request('state')); } catch {}
      throw error;
    } finally {
      ++version;
      writing = false;
    }
  }
  function action(entity, op, id, value) {
    const change = { entity, op, id };
    if (value) change.value = value;
    const row = (saved[entity] || []).find(item => item.id === id);
    if (op === 'remove') change.before = row;
    if (op === 'update' && row) {
      change.before = {};
      for (const field of Object.keys(value)) {
        if (Object.hasOwn(row, field)) change.before[field] = row[field];
      }
    }
    return commit(change);
  }
  async function sign(path, payload) {
    ++version;
    const result = await request(path, payload);
    accept(result);
    return result;
  }
  if (SERVER_MODE) {
    Object.assign(DB, {
      load,
      save: () => commit(),
      audit() {},
      nextNumber: () => '',
      add: (name, obj) => {
        const value = Object.assign({ id: uid(name.slice(0, 2) + '_'), createdAt: new Date().toISOString() }, obj);
        return action(name, 'add', value.id, value);
      },
      update: (name, id, obj) => action(name, 'update', id, obj),
      remove: (name, id) => action(name, 'remove', id),
      trackView(route) { request('view', { route }).catch(() => {}); }
    });
    Object.assign(Auth, {
      user: () => currentUser,
      async login(login,password) {
        try { await sign('login',{ login,password }); return { ok:true, user:currentUser }; }
        catch (error) { return { ok:false, msg:error.message }; }
      },
      logout: () => sign('logout',{}),
      changePassword: (current,password) => sign('password',{ current,password }),
      can(perm) { const perms = (currentUser && Auth.PERMS[currentUser.role]) || []; return perms.includes('*') || perms.includes(perm); },
      touch() {}
    });
    Object.assign(Files, {
      async put(blob,name) {
        const result = await request('files', null, { method:'POST', headers:{'X-Filename':encodeURIComponent(name),'Content-Type':blob.type || 'application/octet-stream'}, body:blob });
        return result.id;
      },
      url: ref => Promise.resolve(/^f_/.test(ref) ? '/api/files/' + encodeURIComponent(ref) : safeUrl(ref)),
      async get(id) {
        const res = await fetch('/api/files/' + encodeURIComponent(id), { credentials:'same-origin', cache:'no-store' });
        if (!res.ok) throw new Error(L('Файлды жүктеу мүмкін болмады', 'Не удалось скачать файл'));
        return { blob: await res.blob(), name:id };
      }
    });
  }
  return { request, load };
})();

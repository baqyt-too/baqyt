/* ===== Жеке кабинеттер: ортақ бөлік, ата-ана, тәрбиеші, меңгеруші ===== */
var Cabinet = (function () {
  var MENUS = {
    admin: [['dash', '📊', 'Басқару тақтасы', 'Панель управления'], ['requests', '📨', 'Өтініштер', 'Обращения'], ['messages', '💬', 'Хабарламалар', 'Сообщения'], ['settings', '⚙️', 'Баптаулар', 'Настройки'], ['pages', '📄', 'Ақпараттық беттер', 'Информационные страницы'],
      ['news', '📰', 'Жаңалықтар', 'Новости'], ['events', '📅', 'Іс-шаралар', 'Мероприятия'], ['announcements', '📢', 'Хабарландырулар', 'Объявления'], ['menu', '🍽️', 'Ас мәзірі', 'Меню'],
      ['staff', '👩‍🏫', 'Қызметкерлер', 'Сотрудники'], ['groups', '🏠', 'Топтар', 'Группы'], ['children', '🧒', 'Тәрбиеленушілер', 'Воспитанники'], ['users', '🔑', 'Пайдаланушылар', 'Пользователи'],
      ['gallery', '📸', 'Галерея', 'Галерея'], ['documents', '📂', 'Құжаттар', 'Документы'], ['achievements', '🏆', 'Жетістіктер', 'Достижения'], ['library', '📚', 'Әдістемелік қор', 'Метод. фонд'],
      ['faq', '❓', 'Сұрақ-жауап', 'Вопрос-ответ'], ['surveys', '📊', 'Сауалнамалар', 'Анкеты'], ['slots', '🗓️', 'Қабылдау кестесі', 'График приёма'], ['reports', '📑', 'Есептер', 'Отчёты'],
      ['stats', '📈', 'Сайт статистикасы', 'Статистика сайта'], ['audit', '🧾', 'Әрекеттер журналы', 'Журнал действий'], ['backup', '💾', 'Резервтік көшірме', 'Резервная копия'], ['profile', '👤', 'Профиль', 'Профиль']],
    head: [['dash', '📊', 'Басқару тақтасы', 'Панель управления'], ['requests', '📨', 'Өтініштер мен шағымдар', 'Обращения и жалобы'], ['messages', '💬', 'Хабарламалар', 'Сообщения'], ['announcements', '📢', 'Хабарландырулар', 'Объявления'], ['slots', '🗓️', 'Қабылдау кестесі', 'График приёма'],
      ['children', '🧒', 'Тәрбиеленушілер', 'Воспитанники'], ['surveys', '📊', 'Сауалнама нәтижелері', 'Результаты анкет'], ['reports', '📑', 'Есептер', 'Отчёты'], ['audit', '🧾', 'Әрекеттер журналы', 'Журнал действий'], ['profile', '👤', 'Профиль', 'Профиль']],
    teacher: [['dash', '🏠', 'Менің тобым', 'Моя группа'], ['attendance', '✅', 'Қатысу', 'Посещаемость'], ['plans', '📝', 'Жоспарлар', 'Планы'], ['messages', '💬', 'Хабарламалар', 'Сообщения'],
      ['devnotes', '🌱', 'Бала дамуы', 'Развитие детей'], ['events', '📅', 'Топ іс-шаралары', 'Мероприятия группы'], ['library', '📚', 'Әдістемелік материалдар', 'Метод. материалы'], ['reports', '📑', 'Топ есебі', 'Отчёт группы'], ['profile', '👤', 'Профиль', 'Профиль']],
  };
  var T = {}; // tab renderers: T[role+'.'+tab] or T[tab]

  function myGroups(u) { return u.role === 'teacher' ? DB.col('groups').filter(function (g) { return u.groupIds.indexOf(g.id) >= 0; }) : groupsSorted(); }
  function kidsOf(groupId) { return DB.col('children').filter(function (c) { return c.groupId === groupId && !c.archived; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function myKids(u) { return DB.col('children').filter(function (c) { return u.childIds.indexOf(c.id) >= 0; }); }
  function parentsOfGroup(gid) { var ids = kidsOf(gid).map(function (c) { return c.id; }); return DB.col('users').filter(function (u) { return u.role === 'parent' && u.active && u.childIds.some(function (c) { return ids.indexOf(c) >= 0; }); }); }
  function visibleMessages(u) {
    var gids = u.role === 'parent' ? myKids(u).map(function (c) { return c.groupId; }) : u.groupIds;
    return DB.col('messages').filter(function (m) {
      if (m.fromId === u.id) return true;
      if (m.toType === 'user' && m.toId === u.id) return true;
      if (m.toType === 'group' && gids.indexOf(m.toId) >= 0 && u.role === 'parent') return true;
      if (m.toType === 'allparents' && u.role === 'parent') return true;
      if (m.toType === 'staff' && (u.role === 'teacher' || u.role === 'head')) return true;
      if (m.toType === 'admin' && (u.role === 'admin' || u.role === 'head')) return true;
      return false;
    }).sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); });
  }
  function unreadCount(u) { return visibleMessages(u).filter(function (m) { return m.fromId !== u.id && (m.readBy || []).indexOf(u.id) < 0; }).length; }
  function newReqCount() { return DB.col('requests').filter(function (r) { return r.status === 'new'; }).length; }
  function attRate(filter) {
    var a = DB.col('attendance').filter(filter || function () { return true; }), p = a.filter(function (x) { return x.status === 'p'; }).length;
    return a.length ? Math.round(p * 100 / a.length) : null;
  }

  function render(tab, sub) {
    var u = Auth.user();
    if (!u) { setTimeout(function () { location.hash = '#/login'; }); return { html: '' }; }
    if (u.mustChange) return changePassForced(u);
    var menu = MENUS[u.role] || [], t = tab || 'dash';
    if (!menu.some(function (m) { return m[0] === t; })) return { title: '403', html: '<div class="wrap page">' + emptyBox(L('Бұл бөлімге қолжетімділік жоқ', 'Нет доступа к этому разделу'), '⛔') + '</div>' };
    var fn = T[u.role + '.' + t] || T[t], res = fn ? fn(u, sub) : { html: emptyBox('—') };
    var counts = { requests: newReqCount(), messages: unreadCount(u) };
    var side = '<aside class="cab-side no-print"><div class="who"><b>' + esc(u.name) + '</b><span class="small" style="opacity:.8">' + esc(dict('roles', u.role)) + ' · ' + esc(u.login) + '</span></div>' +
      menu.map(function (m) { return '<a href="#/cabinet/' + m[0] + '" class="' + (m[0] === t ? 'active' : '') + '"><span>' + m[1] + ' ' + L(m[2], m[3]) + '</span>' + (counts[m[0]] ? '<span class="cnt">' + counts[m[0]] + '</span>' : '') + '</a>'; }).join('') +
      '<a href="#" id="logout" style="margin-top:10px;color:#FFB4B4">🚪 ' + L('Шығу', 'Выйти') + '</a></aside>';
    var title = (menu.find(function (m) { return m[0] === t; }) || [])[2];
    return { title: L(title, (menu.find(function (m) { return m[0] === t; }) || [])[3]), html: '<div class="wrap page"><div class="cab">' + side + '<section>' + res.html + '</section></div></div>', after: function () {
      $('#logout').onclick = async function (e) { e.preventDefault(); await Auth.logout(); renderChrome(); location.hash = '#/'; toast(L('Сіз жүйеден шықтыңыз', 'Вы вышли из системы')); };
      if (res.after) return res.after();
    } };
  }
  function h2(t, right) { return '<div class="section-title" style="margin-bottom:16px"><h2>' + t + '</h2>' + (right || '') + '</div>'; }

  /* --- Құпиясөз --- */
  function passStrong(p) { return p.length >= 10 && p.length <= 256 && /[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүІі]/.test(p) && /\d/.test(p); }
  function passForm(id) {
    return '<form id="' + id + '" class="card" style="max-width:480px">' + fld('old', L('Қазіргі құпиясөз', 'Текущий пароль'), '', { type: 'password', req: true, attrs: ' autocomplete="current-password"' }) +
      fld('p1', L('Жаңа құпиясөз', 'Новый пароль'), '', { type: 'password', req: true, attrs: ' autocomplete="new-password"', hint: L('Кемінде 10 таңба, әріп пен сан болуы керек', 'Минимум 10 символов, буквы и цифры') }) +
      fld('p2', L('Жаңа құпиясөзді қайталаңыз', 'Повторите новый пароль'), '', { type: 'password', req: true, attrs: ' autocomplete="new-password"' }) + '<button class="btn btn-primary">' + L('Сақтау', 'Сохранить') + '</button></form>';
  }
  function bindPass(id, u, done) {
    $('#' + id).onsubmit = async function (e) {
      e.preventDefault(); var f = e.target;
      if (!SERVER_MODE && !verifyPassword(f.old.value, u.pass)) return toast(L('Қазіргі құпиясөз қате', 'Неверный текущий пароль'), 'err');
      if (!passStrong(f.p1.value)) return toast(L('Құпиясөз тым әлсіз', 'Пароль слишком простой'), 'err');
      if (f.p1.value !== f.p2.value) return toast(L('Құпиясөздер сәйкес емес', 'Пароли не совпадают'), 'err');
      if (f.p1.value === f.old.value) return toast(L('Жаңа құпиясөз ескісінен өзгеше болуы керек', 'Новый пароль должен отличаться от старого'), 'err');
      if (SERVER_MODE) await Auth.changePassword(f.old.value, f.p1.value);
      else await DB.update('users', u.id, { pass: hashPassword(f.p1.value), mustChange: false }, L('Құпиясөз ауыстырылды', 'Пароль изменён') + ': ' + u.login);
      toast(L('Құпиясөз сәтті ауыстырылды', 'Пароль успешно изменён'), 'ok'); done();
    };
  }
  function changePassForced(u) {
    return { title: L('Құпиясөзді ауыстыру', 'Смена пароля'), html: pageHead(L('Құпиясөзді ауыстыру', 'Смена пароля')) + '<div class="wrap page"><div class="login-box"><div class="note">' + L('Қауіпсіздік үшін алғашқы кіруде бастапқы құпиясөзді өзіңіздің жеке құпиясөзіңізге ауыстыруыңыз қажет.', 'В целях безопасности при первом входе необходимо заменить первоначальный пароль на собственный.') + '</div>' + passForm('pf') + '</div></div>',
      after: function () { bindPass('pf', u, function () { route(); }); } };
  }
  T.profile = function (u) {
    return { html: h2('👤 ' + L('Профиль', 'Профиль')) + '<div class="card" style="margin-bottom:18px"><p><b>' + esc(u.name) + '</b><br>' + L('Рөлі', 'Роль') + ': ' + esc(dict('roles', u.role)) + '<br>' + L('Логин', 'Логин') + ': ' + esc(u.login) + '<br>' + L('Соңғы кіру', 'Последний вход') + ': ' + fmtDT(u.lastLogin) + '</p></div><h3>' + L('Құпиясөзді ауыстыру', 'Смена пароля') + '</h3>' + passForm('pf'),
      after: function () { bindPass('pf', u, function () { route(); }); } };
  };

  /* --- Хабарламалар (барлық рөлдерге ортақ) --- */
  function msgCard(m, u) {
    var unread = m.fromId !== u.id && (m.readBy || []).indexOf(u.id) < 0;
    var to = m.toType === 'group' ? (DB.find('groups', m.toId) ? '👥 ' + tr(DB.find('groups', m.toId).short) : '') : m.toType === 'user' ? '👤 ' + ((DB.find('users', m.toId) || {}).name || '') : m.toType === 'admin' ? '🏢 ' + L('Әкімшілік', 'Администрация') : m.toType === 'allparents' ? '👪 ' + L('Барлық ата-аналар', 'Все родители') : m.toType === 'staff' ? '👩‍🏫 ' + L('Қызметкерлер', 'Сотрудники') : '';
    var readInfo = '';
    if (m.fromId === u.id) {
      var rec = m.toType === 'group' ? parentsOfGroup(m.toId) : m.toType === 'user' ? [DB.find('users', m.toId)].filter(Boolean) : m.toType === 'allparents' ? DB.col('users').filter(function (x) { return x.role === 'parent'; }) : [];
      if (rec.length) { var rd = rec.filter(function (x) { return (m.readBy || []).indexOf(x.id) >= 0; }); readInfo = '<span class="badge ' + (rd.length === rec.length ? 'green' : 'gray') + '">✓ ' + L('Оқыды', 'Прочитали') + ': ' + rd.length + '/' + rec.length + '</span>'; }
    }
    return '<div class="msg ' + (unread ? 'unread' : '') + '" data-id="' + m.id + '"><div class="toolbar" style="margin:0 0 4px"><b>' + esc(m.subject || L('Тақырыпсыз', 'Без темы')) + '</b>' + (unread ? '<span class="badge orange">' + L('Жаңа', 'Новое') + '</span>' : '') + readInfo + (m.demo ? '<span class="badge red">ДЕМО</span>' : '') + '</div><div class="small muted">' + L('Кімнен', 'От') + ': ' + esc(m.fromName) + ' → ' + esc(to) + ' · ' + fmtDT(m.createdAt) + '</div><div style="margin-top:6px">' + esc(m.body).replace(/\n/g, '<br>') + '</div>' +
      (m.fromId !== u.id ? '<button class="btn btn-xs reply" data-id="' + m.id + '" style="margin-top:8px">↩ ' + L('Жауап беру', 'Ответить') + '</button>' : '') + '</div>';
  }
  function recipientsFor(u) {
    var o = [];
    if (u.role === 'teacher') o.push(['admin:', L('Әкімшілік', 'Администрация')]);
    if (u.role === 'admin' || u.role === 'head') { o.push(['staff:', '👩‍🏫 ' + L('Барлық қызметкерлер', 'Все сотрудники')]); DB.col('users').filter(function (x) { return x.id !== u.id && x.active; }).forEach(function (x) { o.push(['user:' + x.id, '👤 ' + x.name + ' (' + dict('roles', x.role) + ')']); }); }
    var seen = {}; return o.filter(function (x) { if (seen[x[0]]) return false; seen[x[0]] = 1; return true; });
  }
  function composeModal(u, preset) {
    var opts = recipientsFor(u);
    var m = modal('<h2>✉️ ' + L('Жаңа хабарлама', 'Новое сообщение') + '</h2><form id="cm">' + fld('to', L('Кімге', 'Кому'), preset && preset.to || '', { type: 'select', options: opts, req: true }) + fld('subject', L('Тақырып', 'Тема'), preset && preset.subject || '', { req: true, attrs: ' maxlength="150"' }) + fld('body', L('Мәтін', 'Текст'), '', { type: 'textarea', req: true, rows: 6, max: 4000 }) + '<button class="btn btn-primary">' + L('Жіберу', 'Отправить') + '</button></form>');
    $('#cm').onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(e.target), p = o.to.split(':');
      if (!o.body) return;
      await DB.add('messages', { fromId: u.id, fromName: u.name, toType: p[0], toId: p[1] || '', subject: o.subject, body: o.body, readBy: [] }, o.subject);
      m.close(); toast(L('Хабарлама жіберілді', 'Сообщение отправлено'), 'ok'); route();
    };
  }
  T.messages = function (u) {
    var list = visibleMessages(u), f = qs().f || 'all';
    var shown = list.filter(function (m) { return f === 'all' || (f === 'in' ? m.fromId !== u.id : m.fromId === u.id); });
    return { html: h2('💬 ' + L('Хабарламалар', 'Сообщения'), '<button class="btn btn-primary btn-sm" id="new-msg">✉️ ' + L('Жаңа хабарлама', 'Новое сообщение') + '</button>') +
      '<div class="tabs">' + [['all', L('Барлығы', 'Все')], ['in', L('Кіріс', 'Входящие')], ['out', L('Жіберілген', 'Отправленные')]].map(function (x) { return '<a href="#/cabinet/messages?f=' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>' +
      (shown.length ? shown.map(function (m) { return msgCard(m, u); }).join('') : emptyBox(L('Хабарлама жоқ', 'Сообщений нет'), '💬')),
      after: async function () {
        // ашылғанда оқылды деп белгілеу
        var changed = false;
        shown.forEach(function (m) { if (m.fromId !== u.id && (m.readBy || []).indexOf(u.id) < 0) { m.readBy = (m.readBy || []).concat(u.id); changed = true; } });
        if (changed) await DB.save();
        $('#new-msg').onclick = function () { composeModal(u); };
        $$('.reply').forEach(function (b) { b.onclick = function () { var m = DB.find('messages', b.dataset.id); composeModal(u, { to: 'user:' + m.fromId, subject: 'Re: ' + (m.subject || '') }); }; });
      } };
  };

  /* ================= АТА-АНА ================= */
  function childHeader(c) {
    var g = DB.find('groups', c.groupId);
    return '<div class="card" style="display:flex;gap:16px;align-items:center;margin-bottom:16px;border-left:8px solid ' + esc(g ? g.color : '#ccc') + '"><span style="font-size:2.6rem">' + esc(g ? g.emoji : '🧒') + '</span><div><h3 style="margin:0">' + esc(c.name) + '</h3><div class="muted">' + (g ? esc(tr(g.name)) + ' · ' + esc(tr(g.age)) : '') + '</div></div></div>';
  }
  /* ================= ТӘРБИЕШІ ================= */
  function groupPicker(u, gid, tab) {
    var gs = myGroups(u); if (gs.length < 2) return '';
    return '<div class="tabs">' + gs.map(function (g) { return '<a href="#/cabinet/' + tab + '?g=' + g.id + '" class="' + (g.id === gid ? 'on' : '') + '">' + esc(g.emoji + ' ' + tr(g.short)) + '</a>'; }).join('') + '</div>';
  }
  function curGroup(u) { var gs = myGroups(u), g = qs().g; return gs.find(function (x) { return x.id === g; }) || gs[0]; }
  T['teacher.dash'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox(L('Сізге топ бекітілмеген. Әкімшіге хабарласыңыз.', 'За вами не закреплена группа. Обратитесь к администратору.'), '🏠') };
    var kids = kidsOf(g.id), today = DB.col('attendance').filter(function (a) { return a.groupId === g.id && a.date === todayISO(); });
    var month = todayISO().slice(0, 7), rate = attRate(function (a) { return a.groupId === g.id && a.date.slice(0, 7) === month; });
    return { html: groupPicker(u, g.id, 'dash') + h2(esc(g.emoji + ' ' + tr(g.name))) + '<div class="kpis"><div class="kpi"><span>' + L('Балалар саны', 'Детей в группе') + '</span><b>' + kids.length + (g.capacity ? '<small class="muted">/' + g.capacity + '</small>' : '') + '</b></div><div class="kpi" style="border-color:var(--green)"><span>' + L('Бүгін келді', 'Сегодня пришли') + '</span><b>' + today.filter(function (a) { return a.status === 'p'; }).length + '</b></div><div class="kpi" style="border-color:var(--orange)"><span>' + L('Айлық қатысу', 'Посещаемость за месяц') + '</span><b>' + (rate == null ? '—' : rate + '%') + '</b></div><div class="kpi" style="border-color:var(--pink)"><span>' + L('Оқылмаған хабарлама', 'Непрочитанные') + '</span><b>' + unreadCount(u) + '</b></div></div>' +
      (today.length ? '' : '<div class="note">⚠️ ' + L('Бүгінгі қатысу әлі белгіленбеген.', 'Посещаемость за сегодня ещё не отмечена.') + ' <a href="#/cabinet/attendance?g=' + g.id + '">' + L('Белгілеу', 'Отметить') + ' →</a></div>') +
      '<div class="card"><h3>🧒 ' + L('Топ тізімі', 'Список группы') + '</h3>' + (kids.length ? '<table><tr><th>#</th><th>' + L('Аты-жөні', 'ФИО') + '</th><th>' + L('Туған күні', 'Дата рождения') + '</th><th>' + L('Фото келісімі', 'Согласие на фото') + '</th><th>' + L('Ата-ана аккаунты', 'Аккаунт родителя') + '</th></tr>' + kids.map(function (c, i) { var par = DB.col('users').filter(function (p) { return p.role === 'parent' && p.childIds.indexOf(c.id) >= 0; }); return '<tr><td>' + (i + 1) + '</td><td>' + esc(c.name) + '</td><td>' + esc(c.birthDate ? fmtDate(c.birthDate) : '—') + '</td><td>' + (c.photoConsent ? '✅' : '⛔') + '</td><td>' + (par.length ? par.map(function (p) { return esc(p.name); }).join(', ') : '—') + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">' + L('Топқа бала әлі қосылмаған (әкімші қосады).', 'В группу ещё не добавлены дети (добавляет администратор).') + '</p>') + '</div>' +
      '<p class="small muted" style="margin-top:10px">🔒 ' + L('Балалардың медициналық және психологиялық мәліметтері тек әкімші мен меңгерушіге қолжетімді.', 'Медицинские и психологические сведения детей доступны только администратору и заведующей.') + '</p>' };
  };
  T['teacher.attendance'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox('—') };
    var date = qs().d || todayISO(), kids = kidsOf(g.id);
    var rec = function (cid) { return DB.col('attendance').find(function (a) { return a.childId === cid && a.date === date; }); };
    var html = groupPicker(u, g.id, 'attendance') + h2('✅ ' + L('Қатысуды белгілеу', 'Отметка посещаемости'), '<input type="date" id="ad" value="' + date + '" max="' + todayISO() + '" style="width:auto">') +
      (kids.length ? '<div class="toolbar"><button class="btn btn-sm btn-green" id="all-p">✓ ' + L('Барлығы келді', 'Все присутствуют') + '</button><span class="muted small">' + fmtDate(date) + '</span></div>' + kids.map(function (c) {
        var r = rec(c.id), st = r ? r.status : '';
        return '<div class="list-row"><span class="t">' + esc(c.name) + '</span><div class="att-btns" data-c="' + c.id + '">' + ['p', 'a', 's', 'v'].map(function (k) { return '<button class="' + k + (st === k ? ' on' : '') + '" data-s="' + k + '">' + esc(dict('att', k)) + '</button>'; }).join(' ') + '</div></div>';
      }).join('') : emptyBox(L('Топта бала жоқ', 'В группе нет детей')));
    return { html: html, after: function () {
      $('#ad').onchange = function () { location.hash = '#/cabinet/attendance?g=' + g.id + '&d=' + this.value; };
      function setSt(cid, s) {
        var r = rec(cid);
        if (r) { r.status = s; r.by = u.id; } else DB.col('attendance').push({ id: uid('at_'), date: date, childId: cid, groupId: g.id, status: s, by: u.id });
      }
      $$('.att-btns button').forEach(function (b) { b.onclick = async function () { var cid = b.parentNode.dataset.c; setSt(cid, b.dataset.s); DB.audit('update', 'attendance', g.id + ' ' + date); await DB.save(); $$('button', b.parentNode).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      var ap = $('#all-p'); if (ap) ap.onclick = async function () { kids.forEach(function (c) { if (!rec(c.id)) setSt(c.id, 'p'); }); DB.audit('update', 'attendance', g.id + ' ' + date + ' (all)'); await DB.save(); route(); };
    } };
  };
  T['teacher.plans'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox('—') };
    var list = DB.col('plans').filter(function (p) { return p.groupId === g.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    return { html: groupPicker(u, g.id, 'plans') + h2('📝 ' + L('Күнделікті және апталық жоспарлар', 'Ежедневные и недельные планы'), '<button class="btn btn-primary btn-sm" id="np">+ ' + L('Жоспар қосу', 'Добавить план') + '</button>') +
      (list.length ? list.map(function (p) { return '<div class="list-row"><div><span class="badge ' + (p.type === 'weekly' ? 'blue' : 'green') + '">' + (p.type === 'weekly' ? L('Апталық', 'Недельный') : L('Күнделікті', 'Ежедневный')) + '</span> <span class="t">' + esc(p.title) + '</span><div class="small muted">' + fmtDate(p.date) + '</div><div class="small">' + esc(cut(p.body, 160)) + '</div></div><div class="btns">' + (p.fileId ? '<button class="btn btn-xs dl" data-f="' + p.fileId + '" data-n="' + esc(p.fileName) + '">⬇</button>' : '') + (p.authorId === u.id ? '<button class="btn btn-xs btn-danger del" data-id="' + p.id + '">✕</button>' : '') + '</div></div>'; }).join('') : emptyBox(L('Жоспар әлі жоқ', 'Планов пока нет'), '📝')),
      after: function () {
        $$('.dl').forEach(function (b) { b.onclick = function () { downloadFile(b.dataset.f, b.dataset.n); }; });
        $$('.del').forEach(function (b) { b.onclick = async function () { if (confirmBox(L('Өшіресіз бе?', 'Удалить?'))) { await DB.remove('plans', b.dataset.id); route(); } }; });
        $('#np').onclick = function () {
          var m = modal('<h2>' + L('Жаңа жоспар', 'Новый план') + '</h2><form id="pf">' + fld('type', L('Түрі', 'Тип'), 'daily', { type: 'select', options: [['daily', L('Күнделікті', 'Ежедневный')], ['weekly', L('Апталық', 'Недельный')]] }) + fld('date', L('Күні (аптаның басы)', 'Дата (начало недели)'), todayISO(), { type: 'date', req: true }) + fld('title', L('Тақырыбы', 'Тема'), '', { req: true }) + fld('body', L('Мазмұны (мақсат, іс-әрекеттер)', 'Содержание (цели, деятельность)'), '', { type: 'textarea', rows: 7 }) + '<div class="field"><label>' + L('Файл (PDF/Word)', 'Файл (PDF/Word)') + '</label><input type="file" name="file" accept=".pdf,.doc,.docx"></div><button class="btn btn-primary">' + L('Сақтау', 'Сохранить') + '</button></form>');
          $('#pf').onsubmit = async function (e) {
            e.preventDefault(); var o = readForm(e.target), f = e.target.file.files[0], fid = '';
            if (f) { fid = await saveUpload(f); if (!fid) return; }
            await DB.add('plans', { groupId: g.id, type: o.type, date: o.date, title: o.title, body: o.body, fileId: fid, fileName: f ? f.name : '', authorId: u.id }, o.title); m.close(); route();
          };
        };
      } };
  };
  T['teacher.devnotes'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox('—') };
    var kids = kidsOf(g.id), ids = kids.map(function (c) { return c.id; });
    var list = DB.col('devnotes').filter(function (d) { return ids.indexOf(d.childId) >= 0; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var areas = pagesOf('edu').map(function (p) { return [p.slug, tr(p.title)]; });
    return { html: groupPicker(u, g.id, 'devnotes') + h2('🌱 ' + L('Баланың дамуын бақылау', 'Наблюдения за развитием'), kids.length ? '<button class="btn btn-primary btn-sm" id="nd">+ ' + L('Жазба', 'Запись') + '</button>' : '') +
      '<p class="note blue small">' + L('«Ата-анаға көрсету» белгіленген жазбалар ғана ата-ана кабинетінде көрінеді.', 'Только записи с отметкой «Показать родителю» видны в кабинете родителя.') + '</p>' +
      (list.length ? list.map(function (d) { var c = DB.find('children', d.childId); return '<div class="list-row"><div><span class="t">' + esc(c ? c.name : '') + '</span> <span class="small muted">' + fmtDate(d.date) + '</span><div class="small">' + esc(d.text) + '</div></div><div class="btns"><button class="btn btn-xs sh ' + (d.shared ? 'btn-green' : '') + '" data-id="' + d.id + '">' + (d.shared ? '👁 ' + L('Көрінеді', 'Видно') : '🔒 ' + L('Жасырын', 'Скрыто')) + '</button>' + (d.authorId === u.id ? '<button class="btn btn-xs btn-danger del" data-id="' + d.id + '">✕</button>' : '') + '</div></div>'; }).join('') : emptyBox(L('Жазба жоқ', 'Записей нет'), '🌱')),
      after: function () {
        $$('.sh').forEach(function (b) { b.onclick = async function () { var d = DB.find('devnotes', b.dataset.id); await DB.update('devnotes', d.id, { shared: !d.shared }, 'devnote share'); route(); }; });
        $$('.del').forEach(function (b) { b.onclick = async function () { if (confirmBox(L('Өшіресіз бе?', 'Удалить?'))) { await DB.remove('devnotes', b.dataset.id, 'devnote'); route(); } }; });
        var nd = $('#nd'); if (nd) nd.onclick = function () {
          var m = modal('<h2>' + L('Бақылау жазбасы', 'Запись наблюдения') + '</h2><form id="df">' + fld('childId', L('Бала', 'Ребёнок'), '', { type: 'select', options: kids.map(function (c) { return [c.id, c.name]; }), req: true }) + fld('area', L('Даму бағыты', 'Направление'), '', { type: 'select', options: areas }) + fld('date', L('Күні', 'Дата'), todayISO(), { type: 'date' }) + fld('text', L('Бақылау', 'Наблюдение'), '', { type: 'textarea', req: true, rows: 5, max: 2000 }) + fld('shared', L('Ата-анаға көрсету', 'Показать родителю'), false, { type: 'checkbox' }) + '<button class="btn btn-primary">' + L('Сақтау', 'Сохранить') + '</button></form>');
          $('#df').onsubmit = async function (e) { e.preventDefault(); var o = readForm(e.target); await DB.add('devnotes', Object.assign(o, { authorId: u.id }), 'devnote'); m.close(); route(); };
        };
      } };
  };
  T['teacher.events'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox('—') };
    var ev = DB.col('events').filter(function (e) { return e.groupId === g.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var drafts = DB.col('news').filter(function (n) { return n.groupId === g.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    return { html: groupPicker(u, g.id, 'events') + h2('📅 ' + L('Топ іс-шаралары', 'Мероприятия группы'), '<div class="btns"><button class="btn btn-primary btn-sm" id="ne">+ ' + L('Іс-шара', 'Мероприятие') + '</button><button class="btn btn-sm" id="nn">+ ' + L('Топ жаңалығы', 'Новость группы') + '</button></div>') +
      '<div class="card">' + (ev.length ? ev.map(function (e) { return '<div style="display:flex;justify-content:space-between;align-items:center">' + eventRow(e) + '<button class="btn btn-xs btn-danger del" data-id="' + e.id + '">✕</button></div>'; }).join('') : '<p class="muted">—</p>') + '</div>' +
      '<h3 style="margin-top:20px">📰 ' + L('Топ жаңалықтары', 'Новости группы') + '</h3><p class="small muted">' + L('Тәрбиеші жазған жаңалық әкімші мақұлдағаннан кейін сайтта жарияланады.', 'Новость воспитателя публикуется на сайте после одобрения администратором.') + '</p>' +
      (drafts.map(function (n) { return '<div class="list-row"><div><span class="t">' + esc(tr(n.title)) + '</span><div class="small muted">' + fmtDate(n.date) + '</div></div>' + (n.published ? '<span class="badge green">' + L('Жарияланды', 'Опубликовано') + '</span>' : '<span class="badge yellow">' + L('Мақұлдауды күтуде', 'Ожидает одобрения') + '</span>') + '</div>'; }).join('') || '<p class="muted">—</p>'),
      after: function () {
        $$('.del').forEach(function (b) { b.onclick = async function () { if (confirmBox(L('Өшіресіз бе?', 'Удалить?'))) { await DB.remove('events', b.dataset.id); route(); } }; });
        $('#ne').onclick = function () {
          var m = modal('<h2>' + L('Топ іс-шарасы', 'Мероприятие группы') + '</h2><form id="ef">' + mlField('title', L('Атауы', 'Название'), null, { req: true }) + '<div class="grid2">' + fld('date', L('Күні', 'Дата'), todayISO(), { type: 'date', req: true }) + fld('time', L('Уақыты', 'Время'), '', { type: 'time' }) + '</div>' + mlField('place', L('Өтетін орны', 'Место'), null) + mlField('desc', L('Сипаттама', 'Описание'), null, { area: true, rows: 3 }) + '<button class="btn btn-primary">' + L('Жариялау', 'Опубликовать') + '</button></form>');
          $('#ef').onsubmit = async function (e) { e.preventDefault(); var o = readForm(e.target); o.groupId = g.id; o.category = 'news'; await DB.add('events', o); m.close(); route(); };
        };
        $('#nn').onclick = function () {
          var m = modal('<h2>' + L('Топ жаңалығы', 'Новость группы') + '</h2><form id="nf">' + mlField('title', L('Тақырып', 'Заголовок'), null, { req: true }) + mlField('body', L('Мәтін', 'Текст'), null, { area: true, rows: 6, req: true }) + '<div class="field"><label>' + L('Фото (тек балалардың ата-анасы келісім берген жағдайда)', 'Фото (только при согласии родителей)') + '</label><input type="file" name="imgs" accept="image/*" multiple></div>' + fld('consent', L('Фотодағы барлық балалардың ата-аналарының келісімі бар', 'Есть согласие родителей всех детей на фото'), false, { type: 'checkbox' }) + '<button class="btn btn-primary">' + L('Мақұлдауға жіберу', 'Отправить на одобрение') + '</button></form>');
          $('#nf').onsubmit = async function (e) {
            e.preventDefault(); var o = readForm(e.target), files = Array.from(e.target.imgs.files), imgs = [];
            if (files.length && !o.consent) return toast(L('Фото жариялау үшін келісімді растаңыз', 'Подтвердите наличие согласия на фото'), 'err');
            for (var i = 0; i < files.length; i++) { var id = await saveUpload(files[i], true); if (id) imgs.push(id); }
            await DB.add('news', { title: o.title, body: o.body, date: todayISO(), category: 'news', groupId: g.id, images: imgs, consent: !!o.consent, video: '', docs: [], published: false, authorId: u.id }); m.close(); toast(L('Әкімшіге жіберілді', 'Отправлено администратору'), 'ok'); route();
          };
        };
      } };
  };
  T['teacher.library'] = function (u) {
    var list = DB.col('library').filter(function (x) { return x.authorId === u.id; });
    var dirs = [['parents', L('Ата-аналарға', 'Для родителей')]].concat(pagesOf('edu').map(function (p) { return [p.slug, tr(p.title)]; }));
    return { html: h2('📚 ' + L('Әдістемелік материалдар', 'Методические материалы'), '<button class="btn btn-primary btn-sm" id="nl">+ ' + L('Жүктеу', 'Загрузить') + '</button>') + '<p class="small muted">' + L('Материал әкімші мақұлдағаннан кейін электрондық кітапханада жарияланады.', 'Материал публикуется в библиотеке после одобрения администратором.') + '</p>' +
      (list.map(function (x) { return '<div class="list-row"><div><span class="t">' + esc(tr(x.title)) + '</span><div class="small muted">' + fmtDate(x.date) + '</div></div>' + (x.public ? '<span class="badge green">' + L('Жарияланды', 'Опубликовано') + '</span>' : '<span class="badge yellow">' + L('Тексерілуде', 'На проверке') + '</span>') + '</div>'; }).join('') || emptyBox(L('Материал жоқ', 'Материалов нет'), '📚')),
      after: function () { $('#nl').onclick = function () { libraryModal(u, null, dirs); }; } };
  };
  T['teacher.reports'] = function (u) {
    var g = curGroup(u); if (!g) return { html: emptyBox('—') };
    var month = qs().m || todayISO().slice(0, 7);
    return { html: groupPicker(u, g.id, 'reports') + h2('📑 ' + L('Топ бойынша есеп', 'Отчёт по группе')) + '<div class="card"><div class="toolbar"><label style="margin:0">' + L('Ай', 'Месяц') + '</label><input type="month" id="rm" value="' + month + '" style="width:auto"></div><div class="btns"><button class="btn btn-green" id="rx">📗 Excel</button><button class="btn btn-orange" id="rp">📕 PDF</button></div></div><div id="rprev" style="margin-top:16px"></div>',
      after: function () {
        function build() { return attendanceReport(g, $('#rm').value); }
        function prev() { var r = build(); $('#rprev').innerHTML = '<div class="table-wrap">' + htmlTable(r.head, r.rows).replace('<table', '<table class="x"') + '</div>'; }
        $('#rm').onchange = prev; prev();
        $('#rx').onclick = function () { var r = build(); exportExcel('qatysu-' + g.slug + '-' + $('#rm').value, [{ name: tr(g.short), head: r.head, rows: r.rows }]); };
        $('#rp').onclick = function () { var r = build(); printDoc(L('Қатысу есебі', 'Отчёт о посещаемости') + ': ' + tr(g.name) + ' — ' + $('#rm').value, htmlTable(r.head, r.rows) + '<p>' + L('Тәрбиеші', 'Воспитатель') + ': ' + esc(u.name) + ' ____________</p>'); };
      } };
  };
  function attendanceReport(g, month) {
    var y = +month.slice(0, 4), m = +month.slice(5, 7), days = [];
    for (var d = 1; d <= new Date(y, m, 0).getDate(); d++) { var dt = new Date(y, m - 1, d); if (dt.getDay() !== 0 && dt.getDay() !== 6) days.push(todayISO(dt)); }
    var att = DB.col('attendance').filter(function (a) { return a.groupId === g.id && a.date.slice(0, 7) === month; });
    var sym = { p: '+', a: 'н', s: 'б', v: 'д' };
    var rows = kidsOf(g.id).map(function (c, i) {
      var cnt = { p: 0, a: 0, s: 0, v: 0 };
      var cells = days.map(function (d) { var r = att.find(function (a) { return a.childId === c.id && a.date === d; }); if (r) cnt[r.status]++; return r ? sym[r.status] : ''; });
      var tot = cnt.p + cnt.a + cnt.s + cnt.v;
      return [i + 1, c.name].concat(cells, [cnt.p, cnt.a, cnt.s, cnt.v, tot ? Math.round(cnt.p * 100 / tot) + '%' : '—']);
    });
    return { head: ['#', L('Аты-жөні', 'ФИО')].concat(days.map(function (d) { return d.slice(8); }), [L('Келді', 'Был'), L('Келмеді', 'Не был'), L('Ауырды', 'Болел'), L('Демалыс', 'Отпуск'), '%']), rows: rows };
  }

  /* ================= МЕҢГЕРУШІ (және әкімшінің тақтасы) ================= */
  function headDashboard() {
    var kids = DB.col('children').filter(function (c) { return !c.archived; }), groups = groupsSorted(), month = todayISO().slice(0, 7), year = todayISO().slice(0, 4);
    var staff = DB.col('staff'), reqs = DB.col('requests'), news = publicNews();
    var mRate = attRate(function (a) { return a.date.slice(0, 7) === month; }), tRate = attRate(function (a) { return a.date === todayISO(); });
    var lastNews = news[0] ? Math.round((Date.now() - parseISO(news[0].date)) / 864e5) : null;
    var evMonth = DB.col('events').filter(function (e) { return e.date.slice(0, 7) === month; });
    var stale = DB.col('pages').filter(function (p) { return (Date.now() - new Date(p.updatedAt || DB.data.createdAt)) / 864e5 > 180; }).length;
    var html = '<div class="kpis">' +
      '<div class="kpi"><span>' + L('Тәрбиеленушілер', 'Воспитанников') + '</span><b>' + kids.length + '</b></div>' +
      '<div class="kpi" style="border-color:var(--green)"><span>' + L('Бүгінгі қатысу', 'Посещаемость сегодня') + '</span><b>' + (tRate == null ? '—' : tRate + '%') + '</b></div>' +
      '<div class="kpi" style="border-color:var(--yellow)"><span>' + L('Айлық қатысу', 'За месяц') + '</span><b>' + (mRate == null ? '—' : mRate + '%') + '</b></div>' +
      '<div class="kpi" style="border-color:var(--orange)"><span>' + L('Жаңа өтініштер', 'Новые обращения') + '</span><b>' + reqs.filter(function (r) { return r.status === 'new'; }).length + '</b></div>' +
      '<div class="kpi" style="border-color:#F04438"><span>' + L('Шағымдар (жыл)', 'Жалобы (год)') + '</span><b>' + reqs.filter(function (r) { return r.type === 'complaint' && r.date.slice(0, 4) === year; }).length + '</b></div>' +
      '<div class="kpi" style="border-color:var(--pink)"><span>' + L('Қызметкерлер', 'Сотрудники') + '</span><b>' + staff.length + '</b></div></div>';
    html += '<div class="cards c2"><div class="card"><h3>🏠 ' + L('Топтардың толымдылығы', 'Наполняемость групп') + '</h3>' + groups.map(function (g) {
      var n = kidsOf(g.id).length, cap = g.capacity, pct = cap ? Math.min(100, Math.round(n * 100 / cap)) : null;
      var r = attRate(function (a) { return a.groupId === g.id && a.date.slice(0, 7) === month; });
      return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between"><b>' + esc(g.emoji + ' ' + tr(g.short)) + '</b><span class="small">' + n + (cap ? ' / ' + cap + ' (' + pct + '%)' : ' ' + L('бала', 'детей') + ' · ' + L('сыйымдылық енгізілмеген', 'вместимость не указана')) + '</span></div><div class="bar"><i style="width:' + (pct || 0) + '%"></i></div><div class="small muted">' + L('Айлық қатысу', 'Посещаемость за месяц') + ': ' + (r == null ? '—' : r + '%') + '</div></div>';
    }).join('') + '</div>' +
      '<div class="card"><h3>👩‍🏫 ' + L('Педагогтер туралы статистика', 'Статистика по педагогам') + '</h3>' + (staff.length ? '<table>' + Object.keys(D.staffCats).map(function (k) { return '<tr><td>' + esc(dict('staffCats', k)) + '</td><td><b>' + staff.filter(function (s) { return s.cat === k; }).length + '</b></td></tr>'; }).join('') +
        Object.entries(staff.reduce(function (acc, s) { var c = tr(s.category) || L('Санатсыз', 'Без категории'); acc[c] = (acc[c] || 0) + 1; return acc; }, {})).map(function (e) { return '<tr><td class="small">' + L('Санат', 'Категория') + ': ' + esc(e[0]) + '</td><td>' + e[1] + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">' + L('Қызметкерлер енгізілмеген', 'Сотрудники не внесены') + '</p>') + '</div>' +
      '<div class="card"><h3>📅 ' + L('Осы айдағы іс-шаралар', 'Мероприятия этого месяца') + ' (' + evMonth.length + ')</h3>' + (evMonth.sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (e) { return '<div class="small">' + (e.date < todayISO() ? '✅' : '⏳') + ' ' + fmtDate(e.date) + ' — ' + esc(tr(e.title)) + '</div>'; }).join('') || '<p class="muted">—</p>') + '</div>' +
      '<div class="card"><h3>📰 ' + L('Жарияланымдардың өзектілігі', 'Актуальность публикаций') + '</h3><table>' +
      '<tr><td>' + L('Соңғы жаңалықтан бері', 'С последней новости') + '</td><td><b class="' + (lastNews > 14 ? '' : '') + '">' + (lastNews == null ? '—' : lastNews + ' ' + L('күн', 'дн.')) + '</b> ' + (lastNews > 14 ? '<span class="badge red">' + L('жаңарту керек', 'обновить') + '</span>' : '') + '</td></tr>' +
      '<tr><td>' + L('Бүгінгі мәзір енгізілген бе', 'Меню на сегодня внесено') + '</td><td>' + (menuFor(todayISO()) ? '<span class="badge green">✓</span>' : '<span class="badge red">✕</span>') + '</td></tr>' +
      '<tr><td>' + L('Белсенді хабарландырулар', 'Активные объявления') + '</td><td><b>' + activeAnnouncements().length + '</b></td></tr>' +
      '<tr><td>' + L('180 күннен астам жаңартылмаған беттер', 'Страницы без обновления > 180 дней') + '</td><td><b>' + stale + '</b></td></tr>' +
      '<tr><td>' + L('Осы жылғы жаңалықтар', 'Новостей за год') + '</td><td><b>' + news.filter(function (n) { return n.date.slice(0, 4) === year; }).length + '</b></td></tr></table></div></div>' +
      '<div class="card" style="margin-top:20px"><h3>📨 ' + L('Өтініштер мен шағымдар', 'Обращения и жалобы') + '</h3><div class="kpis">' + Object.keys(D.reqStatus).map(function (s) { return '<div class="kpi"><span>' + esc(dict('reqStatus', s)) + '</span><b>' + reqs.filter(function (r) { return r.status === s; }).length + '</b></div>'; }).join('') + '</div><a class="btn btn-sm" href="#/cabinet/requests">' + L('Өтініштерге өту', 'К обращениям') + ' →</a> <a class="btn btn-sm" href="#/cabinet/reports">📑 ' + L('Айлық / жылдық есептер', 'Месячные / годовые отчёты') + '</a></div>';
    return html;
  }
  T['head.dash'] = function () { return { html: h2('📊 ' + L('Меңгерушінің басқару тақтасы', 'Панель управления заведующей')) + headDashboard() }; };

  /* --- Өтініштер (әкімші + меңгеруші) --- */
  T.requests = function (u) {
    var q = qs(), st = q.s || '', tp = q.t || '';
    var list = DB.col('requests').filter(function (r) { return (!st || r.status === st) && (!tp || r.type === tp) && (!q.q || (r.num + r.name + r.text + r.phone).toLowerCase().indexOf(q.q.toLowerCase()) >= 0); }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var sel = function (n, opts, v) { return '<select name="' + n + '"><option value="">' + L('Барлығы', 'Все') + '</option>' + opts.map(function (o) { return '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + esc(dict(n === 's' ? 'reqStatus' : 'reqTypes', o)) + '</option>'; }).join('') + '</select>'; };
    return { html: h2('📨 ' + L('Өтініштер, сұрақтар, шағымдар', 'Обращения, вопросы, жалобы'), '<button class="btn btn-green btn-sm" id="rx">📗 Excel</button>') +
      '<form class="toolbar" id="rf">' + sel('s', Object.keys(D.reqStatus), st) + sel('t', Object.keys(D.reqTypes), tp) + '<input name="q" value="' + esc(q.q || '') + '" placeholder="' + L('Нөмір, аты, телефон', 'Номер, имя, телефон') + '"><button class="btn btn-sm btn-primary">' + L('Сүзу', 'Фильтр') + '</button></form>' +
      (list.length ? '<div class="table-wrap"><table><tr><th>№</th><th>' + L('Күні', 'Дата') + '</th><th>' + L('Түрі', 'Тип') + '</th><th>' + L('Өтініш беруші', 'Заявитель') + '</th><th>' + L('Мәтін', 'Текст') + '</th><th>' + L('Мәртебе', 'Статус') + '</th><th></th></tr>' + list.map(function (r) { return '<tr><td><b>' + esc(r.num) + '</b>' + (r.demo ? ' <span class="badge red">ДЕМО</span>' : '') + '</td><td class="small">' + fmtDT(r.date) + '</td><td class="small">' + esc(dict('reqTypes', r.type)) + (r.appointment ? '<br>📅 ' + esc(r.appointment) : '') + '</td><td class="small">' + esc(r.name) + '<br>' + esc(r.phone) + '</td><td class="small">' + esc(cut(r.text, 90)) + '</td><td>' + statusBadge(r.status) + '</td><td><button class="btn btn-xs op" data-id="' + r.id + '">' + L('Ашу', 'Открыть') + '</button></td></tr>'; }).join('') + '</table></div>' : emptyBox(L('Өтініш жоқ', 'Обращений нет'), '📭')),
      after: function () {
        $('#rf').onsubmit = function (e) { e.preventDefault(); var o = readForm(e.target); location.hash = '#/cabinet/requests?s=' + o.s + '&t=' + o.t + '&q=' + encodeURIComponent(o.q); };
        $('#rx').onclick = function () { exportExcel('otinishter-' + todayISO(), [{ name: L('Өтініштер', 'Обращения'), head: ['№', L('Күні', 'Дата'), L('Түрі', 'Тип'), L('Аты-жөні', 'ФИО'), L('Телефон', 'Телефон'), 'E-mail', L('Мәтін', 'Текст'), L('Қабылдау', 'Приём'), L('Мәртебе', 'Статус'), L('Жауап', 'Ответ')], rows: list.map(function (r) { return [r.num, fmtDT(r.date), dict('reqTypes', r.type), r.name, r.phone, r.email, r.text, r.appointment || '', dict('reqStatus', r.status), r.response]; }) }]); };
        $$('.op').forEach(function (b) { b.onclick = function () { openRequest(DB.find('requests', b.dataset.id), u); }; });
      } };
  };
  function openRequest(r, u) {
    var m = modal('<h2>' + esc(r.num) + ' ' + statusBadge(r.status) + '</h2><p><b>' + esc(dict('reqTypes', r.type)) + '</b> · ' + fmtDT(r.date) + '</p><table><tr><td>' + L('Аты-жөні', 'ФИО') + '</td><td>' + esc(r.name) + '</td></tr><tr><td>' + L('Телефон', 'Телефон') + '</td><td><a href="tel:' + esc(r.phone) + '">' + esc(r.phone) + '</a></td></tr>' + (r.email ? '<tr><td>E-mail</td><td>' + esc(r.email) + '</td></tr>' : '') + (r.appointment ? '<tr><td>' + L('Қабылдау', 'Приём') + '</td><td>' + esc(r.appointment) + '</td></tr>' : '') + (r.childAge ? '<tr><td>' + L('Баланың жасы', 'Возраст ребёнка') + '</td><td>' + esc(r.childAge) + '</td></tr>' : '') + (r.egovNum ? '<tr><td>egov</td><td>' + esc(r.egovNum) + '</td></tr>' : '') + '</table><div class="note blue" style="margin-top:12px">' + esc(r.text).replace(/\n/g, '<br>') + '</div>' +
      '<h3>' + L('Тарих', 'История') + '</h3><ul class="timeline">' + r.history.map(function (h) { return '<li><b>' + esc(dict('reqStatus', h.status)) + '</b> — ' + fmtDT(h.date) + (h.by ? ' · ' + esc(h.by) : '') + (h.note ? '<br><span class="small">' + esc(h.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>' +
      '<form id="rqf">' + fld('status', L('Жаңа мәртебе', 'Новый статус'), r.status, { type: 'select', options: Object.keys(D.reqStatus).map(function (s) { return [s, dict('reqStatus', s)]; }) }) + fld('note', L('Ішкі ескертпе (тарихта көрінеді)', 'Примечание (видно в истории)'), '', {}) + fld('response', L('Өтініш берушіге жауап', 'Ответ заявителю'), r.response, { type: 'textarea', rows: 4 }) + '<button class="btn btn-primary">' + L('Сақтау', 'Сохранить') + '</button></form>', { wide: true });
    $('#rqf').onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(e.target);
      var notifyApplicant = r.userId && o.response && o.response !== r.response;
      var hist = r.history.slice(); if (o.status !== r.status || o.note) hist.push({ date: new Date().toISOString(), status: o.status, note: o.note, by: u.name });
      if (notifyApplicant) DB.col('messages').push(Object.assign({id:uid('ms_'),createdAt:new Date().toISOString()}, { fromId: u.id, fromName: u.name, toType: 'user', toId: r.userId, subject: L('Өтінішке жауап', 'Ответ на обращение') + ' ' + r.num, body: o.response, readBy: [] }));
      await DB.update('requests', r.id, { status: o.status, response: o.response, history: hist }, r.num + ' → ' + o.status);
      m.close(); toast(L('Сақталды', 'Сохранено'), 'ok'); route();
    };
  }

  /* --- Меңгерушінің қабылдау кестесі --- */
  T.slots = function () {
    var list = DB.col('slots').slice().sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
    return { html: h2('🗓️ ' + L('Меңгерушінің қабылдау уақыттары', 'Время приёма заведующей')) + '<form class="card toolbar" id="sf">' + '<input type="date" name="date" required min="' + todayISO() + '"><input type="time" name="from" required value="15:00"><input type="time" name="to" required value="17:00"><select name="step"><option value="15">15 ' + L('мин', 'мин') + '</option><option value="20" selected>20 ' + L('мин', 'мин') + '</option><option value="30">30 ' + L('мин', 'мин') + '</option></select><button class="btn btn-primary btn-sm">+ ' + L('Уақыттарды қосу', 'Добавить слоты') + '</button></form>' +
      '<div class="table-wrap" style="margin-top:14px"><table><tr><th>' + L('Күні', 'Дата') + '</th><th>' + L('Уақыты', 'Время') + '</th><th>' + L('Жазылған', 'Записан') + '</th><th></th></tr>' + (list.map(function (s) { var r = s.takenBy ? DB.find('requests', s.takenBy) : null; return '<tr><td>' + fmtDate(s.date) + '</td><td>' + esc(s.time) + '</td><td>' + (r ? esc(r.name) + ' · ' + esc(r.phone) + ' (' + esc(r.num) + ')' : '<span class="badge green">' + L('Бос', 'Свободно') + '</span>') + '</td><td><button class="btn btn-xs btn-danger del" data-id="' + s.id + '">✕</button></td></tr>'; }).join('') || '<tr><td colspan="4" class="muted">—</td></tr>') + '</table></div>',
      after: function () {
        $('#sf').onsubmit = async function (e) { e.preventDefault(); var o = readForm(e.target), t = o.from.split(':'), end = o.to.split(':'), cur = +t[0] * 60 + +t[1], fin = +end[0] * 60 + +end[1], n = 0;
          while (cur + +o.step <= fin) { var tm = ('0' + Math.floor(cur / 60)).slice(-2) + ':' + ('0' + cur % 60).slice(-2); if (!DB.col('slots').some(function (s) { return s.date === o.date && s.time === tm; })) { DB.col('slots').push({ id: uid('sl_'), date: o.date, time: tm, takenBy: '' }); n++; } cur += +o.step; }
          DB.audit('create', 'slots', o.date + ' ×' + n); await DB.save(); toast(n + ' ' + L('уақыт қосылды', 'слотов добавлено'), 'ok'); route(); };
        $$('.del').forEach(function (b) { b.onclick = async function () { if (confirmBox(L('Өшіресіз бе?', 'Удалить?'))) { await DB.remove('slots', b.dataset.id, 'slot'); route(); } }; });
      } };
  };

  /* --- Есептер (әкімші, меңгеруші) --- */
  T.reports = function (u) {
    if (u.role === 'teacher') return T['teacher.reports'](u);
    var month = qs().m || todayISO().slice(0, 7), year = qs().y || todayISO().slice(0, 4);
    return { html: h2('📑 ' + L('Есептер және экспорт', 'Отчёты и экспорт')) +
      '<div class="cards c2"><div class="card"><h3>📅 ' + L('Айлық есеп', 'Месячный отчёт') + '</h3><input type="month" id="mm" value="' + month + '" style="width:auto;margin-bottom:10px"><div class="btns"><button class="btn btn-green btn-sm" id="mx">📗 Excel</button><button class="btn btn-orange btn-sm" id="mp">📕 PDF</button></div><p class="small muted">' + L('Топтар бойынша қатысу табелі, өтініштер, іс-шаралар.', 'Табель посещаемости по группам, обращения, мероприятия.') + '</p></div>' +
      '<div class="card"><h3>🗓️ ' + L('Жылдық есеп', 'Годовой отчёт') + '</h3><input type="number" id="yy" value="' + year + '" min="2020" max="2100" style="width:120px;margin-bottom:10px"><div class="btns"><button class="btn btn-green btn-sm" id="yx">📗 Excel</button><button class="btn btn-orange btn-sm" id="yp">📕 PDF</button></div><p class="small muted">' + L('Айлар бойынша қатысу, өтініштер, жаңалықтар, іс-шаралар қорытындысы.', 'Итоги по месяцам: посещаемость, обращения, новости, мероприятия.') + '</p></div>' +
      '<div class="card"><h3>🧒 ' + L('Контингент тізімі', 'Список контингента') + '</h3><div class="btns"><button class="btn btn-green btn-sm" id="cx">📗 Excel</button><button class="btn btn-orange btn-sm" id="cp">📕 PDF</button></div></div>' +
      '<div class="card"><h3>👩‍🏫 ' + L('Қызметкерлер тізімі', 'Список сотрудников') + '</h3><div class="btns"><button class="btn btn-green btn-sm" id="sx">📗 Excel</button><button class="btn btn-orange btn-sm" id="sp">📕 PDF</button></div></div></div>',
      after: function () {
        function monthSheets(mo) {
          var sh = groupsSorted().map(function (g) { var r = attendanceReport(g, mo); return { name: tr(g.short), head: r.head, rows: r.rows }; });
          var rq = DB.col('requests').filter(function (r) { return r.date.slice(0, 7) === mo; });
          sh.push({ name: L('Өтініштер', 'Обращения'), head: ['№', L('Күні', 'Дата'), L('Түрі', 'Тип'), L('Мәртебе', 'Статус')], rows: rq.map(function (r) { return [r.num, fmtDT(r.date), dict('reqTypes', r.type), dict('reqStatus', r.status)]; }) });
          sh.push({ name: L('Іс-шаралар', 'Мероприятия'), head: [L('Күні', 'Дата'), L('Атауы', 'Название')], rows: DB.col('events').filter(function (e) { return e.date.slice(0, 7) === mo; }).map(function (e) { return [e.date, tr(e.title)]; }) });
          return sh;
        }
        function yearRows(y) {
          return D.months[LANG].map(function (mn, i) {
            var mo = y + '-' + ('0' + (i + 1)).slice(-2), r = attRate(function (a) { return a.date.slice(0, 7) === mo; });
            return [mn, r == null ? '—' : r + '%', DB.col('requests').filter(function (x) { return x.date.slice(0, 7) === mo; }).length, DB.col('requests').filter(function (x) { return x.date.slice(0, 7) === mo && x.type === 'complaint'; }).length, publicNews().filter(function (n) { return n.date.slice(0, 7) === mo; }).length, DB.col('events').filter(function (e) { return e.date.slice(0, 7) === mo; }).length];
          });
        }
        var yHead = [L('Ай', 'Месяц'), L('Қатысу', 'Посещаемость'), L('Өтініштер', 'Обращения'), L('Шағымдар', 'Жалобы'), L('Жаңалықтар', 'Новости'), L('Іс-шаралар', 'Мероприятия')];
        $('#mx').onclick = function () { exportExcel('aylyk-esep-' + $('#mm').value, monthSheets($('#mm').value)); };
        $('#mp').onclick = function () { printDoc(L('Айлық есеп', 'Месячный отчёт') + ' — ' + $('#mm').value, monthSheets($('#mm').value).map(function (s) { return '<h2>' + esc(s.name) + '</h2>' + htmlTable(s.head, s.rows); }).join('')); };
        $('#yx').onclick = function () { exportExcel('zhyldyk-esep-' + $('#yy').value, [{ name: $('#yy').value, head: yHead, rows: yearRows($('#yy').value) }]); };
        $('#yp').onclick = function () { printDoc(L('Жылдық есеп', 'Годовой отчёт') + ' — ' + $('#yy').value, htmlTable(yHead, yearRows($('#yy').value)) + '<h2>' + L('Топтар', 'Группы') + '</h2>' + htmlTable([L('Топ', 'Группа'), L('Балалар', 'Дети'), L('Сыйымдылық', 'Вместимость')], groupsSorted().map(function (g) { return [tr(g.name), kidsOf(g.id).length, g.capacity || '—']; }))); };
        var cHead = ['#', L('Аты-жөні', 'ФИО'), L('Туған күні', 'Дата рождения'), L('Топ', 'Группа'), L('Фото келісімі', 'Согласие на фото')];
        var cRows = function () { return DB.col('children').filter(function (c) { return !c.archived; }).map(function (c, i) { var g = DB.find('groups', c.groupId); return [i + 1, c.name, c.birthDate || '', g ? tr(g.short) : '', c.photoConsent ? '✓' : '✕']; }); };
        $('#cx').onclick = function () { exportExcel('kontingent-' + todayISO(), [{ name: L('Контингент', 'Контингент'), head: cHead, rows: cRows() }]); };
        $('#cp').onclick = function () { printDoc(L('Контингент тізімі', 'Список контингента'), htmlTable(cHead, cRows())); };
        var sHead = [L('Аты-жөні', 'ФИО'), L('Лауазымы', 'Должность'), L('Санаты', 'Категория'), L('Білімі', 'Образование'), L('Өтілі', 'Стаж')];
        var sRows = function () { return DB.col('staff').map(function (s) { return [s.name, tr(s.position), tr(s.category), tr(s.education), s.experience || '']; }); };
        $('#sx').onclick = function () { exportExcel('qyzmetkerler-' + todayISO(), [{ name: L('Қызметкерлер', 'Сотрудники'), head: sHead, rows: sRows() }]); };
        $('#sp').onclick = function () { printDoc(L('Қызметкерлер тізімі', 'Список сотрудников'), htmlTable(sHead, sRows())); };
      } };
  };

  /* --- Әрекеттер журналы --- */
  T.audit = function () {
    var q = qs(), list = DB.col('audit').filter(function (a) { return !q.q || (a.userName + a.action + a.entity + a.details).toLowerCase().indexOf(q.q.toLowerCase()) >= 0; });
    return { html: h2('🧾 ' + L('Әкімшілік әрекеттер журналы', 'Журнал действий'), '<button class="btn btn-green btn-sm" id="ax">📗 Excel</button>') + '<form class="toolbar" id="af"><input name="q" value="' + esc(q.q || '') + '" placeholder="' + L('Іздеу', 'Поиск') + '"><button class="btn btn-sm btn-primary">🔍</button></form><div class="table-wrap"><table><tr><th>' + L('Уақыты', 'Время') + '</th><th>' + L('Пайдаланушы', 'Пользователь') + '</th><th>' + L('Әрекет', 'Действие') + '</th><th>' + L('Нысан', 'Объект') + '</th><th>' + L('Толығырақ', 'Детали') + '</th></tr>' + list.slice(0, 300).map(function (a) { return '<tr><td class="small">' + fmtDT(a.date) + '</td><td class="small">' + esc(a.userName) + ' <span class="muted">(' + esc(a.role) + ')</span></td><td><span class="badge ' + ({ delete: 'red', create: 'green', login_fail: 'orange' }[a.action] || 'gray') + '">' + esc(a.action) + '</span></td><td class="small">' + esc(a.entity) + '</td><td class="small">' + esc(a.details) + '</td></tr>'; }).join('') + '</table></div>',
      after: function () {
        $('#af').onsubmit = function (e) { e.preventDefault(); location.hash = '#/cabinet/audit?q=' + encodeURIComponent(e.target.q.value); };
        $('#ax').onclick = function () { exportExcel('audit-' + todayISO(), [{ name: 'Audit', head: ['Date', 'User', 'Role', 'Action', 'Entity', 'Details'], rows: list.map(function (a) { return [a.date, a.userName, a.role, a.action, a.entity, a.details]; }) }]); };
      } };
  };

  /* --- Сауалнама нәтижелері (меңгеруші) --- */
  T['head.surveys'] = function () { return { html: h2('📊 ' + L('Сауалнама нәтижелері', 'Результаты анкет')) + DB.col('surveys').map(surveyResults).join('') || emptyBox('—') }; };
  function surveyResults(s) {
    return '<div class="card" style="margin-bottom:14px"><h3>' + esc(tr(s.title)) + ' <span class="badge">' + s.responses.length + ' ' + L('жауап', 'ответов') + '</span></h3>' + s.questions.map(function (q) {
      if (q.type === 'text') { var t = s.responses.map(function (r) { return r.answers[q.id]; }).filter(Boolean); return '<p><b>' + esc(tr(q.text)) + '</b></p>' + (t.length ? '<ul class="small">' + t.slice(0, 30).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="muted small">—</p>'); }
      var tot = s.responses.length || 1;
      return '<p><b>' + esc(tr(q.text)) + '</b></p>' + q.options.map(function (o, i) { var n = s.responses.filter(function (r) { return r.answers[q.id] === i; }).length; return '<div class="small">' + esc(tr(o)) + ' — ' + n + ' (' + Math.round(n * 100 / tot) + '%)<div class="bar"><i style="width:' + Math.round(n * 100 / tot) + '%"></i></div></div>'; }).join('');
    }).join('') + '</div>';
  }

  /* --- Тәрбиеленушілер тізімі (меңгеруші: тек қарау) --- */
  T['head.children'] = function () {
    return { html: h2('🧒 ' + L('Тәрбиеленушілер', 'Воспитанники')) + groupsSorted().map(function (g) { var k = kidsOf(g.id); return '<div class="card" style="margin-bottom:14px"><h3>' + esc(g.emoji + ' ' + tr(g.name)) + ' (' + k.length + ')</h3>' + (k.length ? '<table><tr><th>' + L('Аты-жөні', 'ФИО') + '</th><th>' + L('Туған күні', 'Дата рождения') + '</th><th>' + L('Медициналық белгілер (құпия)', 'Мед. сведения (конфиденциально)') + '</th></tr>' + k.map(function (c) { return '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.birthDate || '—') + '</td><td class="small">' + esc(c.medical || '—') + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">—</p>') + '</div>'; }).join('') };
  };

  function libraryModal(u, item, dirs) {
    var m = modal('<h2>' + L('Әдістемелік материал', 'Методический материал') + '</h2><form id="lm">' + mlField('title', L('Атауы', 'Название'), item && item.title, { req: true }) + mlField('desc', L('Қысқаша сипаттама', 'Краткое описание'), item && item.desc, { area: true, rows: 3 }) + fld('dir', L('Бағыты', 'Направление'), item ? item.dir : '', { type: 'select', options: dirs }) + '<div class="field"><label>' + L('Файл (PDF, Word, PowerPoint)', 'Файл (PDF, Word, PowerPoint)') + '</label><input type="file" name="file" accept=".pdf,.doc,.docx,.ppt,.pptx"></div>' + fld('url', L('немесе сілтеме', 'или ссылка'), item ? item.url : '', { type: 'url' }) + (u.role === 'admin' ? fld('public', L('Кітапханада жариялау', 'Опубликовать в библиотеке'), item ? item.public : true, { type: 'checkbox' }) : '') + '<button class="btn btn-primary">' + L('Сақтау', 'Сохранить') + '</button></form>');
    $('#lm').onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(e.target), f = e.target.file.files[0];
      if (f) { var id = await saveUpload(f); if (!id) return; o.fileId = id; o.fileName = f.name; }
      if (!f && !o.url && !(item && item.fileId)) return toast(L('Файл немесе сілтеме қажет', 'Нужен файл или ссылка'), 'err');
      if (u.role !== 'admin') o.public = false;
      if (item) await DB.update('library', item.id, o); else await DB.add('library', Object.assign(o, { date: todayISO(), authorId: u.id, authorName: u.name }));
      m.close(); toast(L('Сақталды', 'Сохранено'), 'ok'); route();
    };
  }

  return { render: render, T: T, h2: h2, kidsOf: kidsOf, headDashboard: headDashboard, surveyResults: surveyResults, libraryModal: libraryModal, msgCard: msgCard, attendanceReport: attendanceReport, passStrong: passStrong };
})();

/* ===== Әкімші кабинеті: сайттың барлық бөлімін басқару (бағдарламалау білімінсіз) ===== */
(function () {
  var T = Cabinet.T, h2 = Cabinet.h2;
  var SAVE = function () { return L('Сақтау', 'Сохранить'); };
  var DEL_Q = function () { return L('Шынымен өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.', 'Удалить безвозвратно?'); };

  /* --- Сурет тізімі өрісі --- */
  function imgListField(name, refs, label, accept) {
    refs = refs || [];
    return '<div class="field"><label>' + esc(label) + '</label><div class="thumbs" data-imgs="' + name + '">' + refs.map(function (r, i) { return '<div class="th">' + imgTag(r, '') + '<button type="button" data-i="' + i + '">✕</button></div>'; }).join('') + '</div><input type="hidden" name="' + name + '_keep" value="' + esc(JSON.stringify(refs)) + '"><input type="file" name="' + name + '_new" accept="' + (accept || 'image/*') + '" multiple style="margin-top:8px"></div>';
  }
  function bindImgList(root) {
    $$('[data-imgs]', root).forEach(function (box) {
      var hid = $('input[name="' + box.dataset.imgs + '_keep"]', root);
      box.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var arr = JSON.parse(hid.value); arr.splice(+b.dataset.i, 1); hid.value = JSON.stringify(arr); b.parentNode.remove();
        $$('button', box).forEach(function (x, i) { x.dataset.i = i; });
      };
    });
  }
  async function collectImgs(form, name) {
    var keep = JSON.parse(form[name + '_keep'].value || '[]'), files = Array.from(form[name + '_new'].files || []);
    for (var i = 0; i < files.length; i++) { var id = await saveUpload(files[i], true); if (id) keep.push(id); }
    return keep;
  }
  function singleImg(name, ref, label) { return imgListField(name, ref ? [ref] : [], label); }
  async function collectSingle(form, name) { var a = await collectImgs(form, name); return a[a.length - 1] || ''; }

  /* --- Жалпы CRUD --- */
  function crud(cfg) {
    var items = (cfg.items ? cfg.items() : DB.col(cfg.col).slice());
    if (cfg.sort) items.sort(cfg.sort);
    var html = h2(cfg.title, '<div class="btns">' + (cfg.headBtns || '') + (cfg.noAdd ? '' : '<button class="btn btn-primary btn-sm" id="c-add">+ ' + (cfg.addLabel || L('Қосу', 'Добавить')) + '</button>') + '</div>') + (cfg.intro || '') + (cfg.toolbar || '') +
      (items.length ? items.map(function (it) { var r = cfg.row(it); return '<div class="list-row"><div style="min-width:0">' + r[0] + (it.demo ? ' <span class="badge red">ДЕМО</span>' : '') + (r[1] ? '<div class="small muted">' + r[1] + '</div>' : '') + '</div><div class="btns" style="flex:none">' + (cfg.extra ? cfg.extra(it) : '') + '<button class="btn btn-xs c-ed" data-id="' + it.id + '">✏️ ' + L('Өзгерту', 'Изменить') + '</button>' + (cfg.noDelete ? '' : '<button class="btn btn-xs btn-danger c-del" data-id="' + it.id + '">🗑</button>') + '</div></div>'; }).join('') : emptyBox(cfg.empty || L('Жазба жоқ', 'Записей нет')));
    function open(it) {
      var m = modal('<h2>' + (it ? '✏️ ' : '+ ') + esc(cfg.formTitle || cfg.title.replace(/<[^>]+>/g, '')) + '</h2><form id="c-form">' + cfg.form(it || null) + '<div class="btns" style="margin-top:10px"><button class="btn btn-primary" type="submit">💾 ' + SAVE() + '</button></div></form>', { wide: cfg.wide });
      bindImgList(m.el); if (cfg.bindForm) cfg.bindForm(m.el, it);
      $('#c-form').onsubmit = async function (e) {
        e.preventDefault(); var btn = $('button[type=submit]', e.target); btn.disabled = true;
        try {
          var obj = await cfg.save(e.target, it || null); if (!obj) { btn.disabled = false; return; }
          if (it) await DB.update(cfg.col, it.id, obj); else await DB.add(cfg.col, obj);
          m.close(); toast(L('Сақталды', 'Сохранено'), 'ok'); if (cfg.after) cfg.after(); route(); if (obj.initialPassword) showCred(obj.login, obj.initialPassword);
        } catch (err) { console.error(err); toast(err.message, 'err'); btn.disabled = false; }
      };
    }
    return { html: html, after: function () {
      var a = $('#c-add'); if (a) a.onclick = function () { open(null); };
      $$('.c-ed').forEach(function (b) { b.onclick = function () { open(DB.find(cfg.col, b.dataset.id)); }; });
      $$('.c-del').forEach(function (b) { b.onclick = async function () { if (!confirmBox(DEL_Q())) return; var it = DB.find(cfg.col, b.dataset.id); try { if (cfg.onDelete) cfg.onDelete(it); } catch (error) { return showError(error); } await DB.remove(cfg.col, b.dataset.id); if (cfg.after) cfg.after(); route(); }; });
      if (cfg.bind) cfg.bind();
    } };
  }
  function opts(obj) { return Object.keys(obj).map(function (k) { return [k, tr(obj[k])]; }); }
  function groupOpts(empty) { return (empty ? [['', empty]] : []).concat(groupsSorted().map(function (g) { return [g.id, tr(g.short)]; })); }

  /* ================= Басқару тақтасы ================= */
  T['admin.dash'] = function (u) {
    var s = DB.data.settings, todo = [];
    if (!s.phone) todo.push(L('Телефон нөмірі', 'Номер телефона'));
    if (!s.email) todo.push('E-mail');
    if (!tr(s.workHours)) todo.push(L('Жұмыс уақыты', 'Время работы'));
    if (!s.director.name) todo.push(L('Меңгерушінің аты-жөні мен суреті', 'ФИО и фото заведующей'));
    if (!s.capacity) todo.push(L('Жобалық қуаты', 'Проектная мощность'));
    if (!DB.col('staff').filter(function (x) { return !x.demo; }).length) todo.push(L('Қызметкерлер туралы мәлімет', 'Сведения о сотрудниках'));
    if (!DB.col('children').filter(function (x) { return !x.demo; }).length) todo.push(L('Тәрбиеленушілер тізімі (жабық бөлім)', 'Список воспитанников (закрытый раздел)'));
    if (!DB.col('documents').some(function (d) { return d.category === 'license' || d.category === 'charter'; })) todo.push(L('Жарғы, лицензия құжаттары', 'Устав, лицензионные документы'));
    if (!s.siteUrl) todo.push(L('Сайттың тұрақты мекенжайы (QR-код үшін)', 'Постоянный адрес сайта (для QR-кода)'));
    var pendNews = DB.col('news').filter(function (n) { return !n.published; }).length, pendLib = DB.col('library').filter(function (x) { return !x.public; }).length;
    var hasDemo = Object.keys(DB.data).some(function (k) { return Array.isArray(DB.data[k]) && DB.data[k].some(function (x) { return x && x.demo; }); });
    var lastBackup = localStorage.getItem('bk_last_backup');
    return { html: h2('📊 ' + L('Әкімшінің басқару тақтасы', 'Панель администратора')) +
      (todo.length ? '<div class="note"><b>📝 ' + L('Толтыру қажет', 'Необходимо заполнить') + ':</b><ul style="margin:6px 0 0">' + todo.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><a href="#/cabinet/settings">⚙️ ' + L('Баптауларға өту', 'Перейти в настройки') + '</a></div>' : '') +
      (pendNews || pendLib ? '<div class="note blue">⏳ ' + L('Мақұлдауды күтуде', 'Ожидают одобрения') + ': ' + (pendNews ? '<a href="#/cabinet/news">' + L('жаңалықтар', 'новости') + ' (' + pendNews + ')</a> ' : '') + (pendLib ? '<a href="#/cabinet/library">' + L('материалдар', 'материалы') + ' (' + pendLib + ')</a>' : '') + '</div>' : '') +
      (!SERVER_MODE && (!lastBackup || Date.now() - +lastBackup > 7 * 864e5) ? '<div class="note red">💾 ' + L('Резервтік көшірме 7 күннен астам жасалмаған.', 'Резервная копия не создавалась более 7 дней.') + ' <a href="#/cabinet/backup">' + L('Қазір жасау', 'Создать сейчас') + '</a></div>' : '') +
      Cabinet.headDashboard() +
      (SERVER_MODE ? '' : '<div class="card" style="margin-top:20px"><h3>🧪 ' + L('Демо-деректер', 'Демо-данные') + '</h3><p class="small muted">' + L('Жүйені үйрену үшін «ДЕМО» белгісімен үлгі деректер (балалар, қатысу, мәзір, хабарламалар, демо ата-ана аккаунты) жүктеуге болады. Нақты жұмысты бастамас бұрын оларды өшіріңіз.', 'Для обучения можно загрузить образцы с меткой «ДЕМО» (дети, посещаемость, меню, сообщения, демо-аккаунт родителя). Перед началом реальной работы удалите их.') + '</p><div class="btns">' + (hasDemo ? '<button class="btn btn-danger btn-sm" id="demo-clear">🧹 ' + L('Демо-деректерді өшіру', 'Удалить демо-данные') + '</button>' : '<button class="btn btn-yellow btn-sm" id="demo-load">🧪 ' + L('Демо-деректерді жүктеу', 'Загрузить демо-данные') + '</button>') + '</div></div>'),
      after: function () {
        var dl = $('#demo-load'); if (dl) dl.onclick = function () { loadDemoData(); toast(L('Демо-деректер жүктелді', 'Демо-данные загружены'), 'ok'); route(); };
        var dc = $('#demo-clear'); if (dc) dc.onclick = function () { if (confirmBox(L('Барлық ДЕМО жазбалар өшіріледі. Жалғастырасыз ба?', 'Все ДЕМО-записи будут удалены. Продолжить?'))) { clearDemoData(); toast(L('Демо-деректер өшірілді', 'Демо-данные удалены'), 'ok'); route(); } };
      } };
  };

  /* ================= Баптаулар ================= */
  T.settings = function () {
    var s = DB.data.settings, d = s.director;
    var html = h2('⚙️ ' + L('Сайт баптаулары', 'Настройки сайта')) + '<form id="setf" class="card">' +
      '<h3>🏫 ' + L('Негізгі ақпарат', 'Основная информация') + '</h3>' + mlField('name', L('Атауы', 'Название'), s.name, { req: true }) + mlField('slogan', L('Ұраны', 'Слоган'), s.slogan) + mlField('address', L('Мекенжайы', 'Адрес'), s.address, { req: true }) +
      '<div class="grid2">' + singleImg('logo', s.logo, L('Логотип (PNG/JPG/SVG)', 'Логотип (PNG/JPG/SVG)')) + singleImg('hero', s.heroImage, L('Басты беттегі ғимарат фотосы', 'Фото здания на главной')) + '</div>' +
      '<h3>📞 ' + L('Байланыс', 'Контакты') + '</h3><div class="grid2">' + fld('phone', L('Телефон', 'Телефон'), s.phone, { type: 'tel' }) + fld('email', 'E-mail', s.email, { type: 'email' }) + fld('whatsapp', 'WhatsApp', s.whatsapp) + fld('instagram', 'Instagram', s.instagram, { ph: '@bakyt_balabaksha' }) + '</div>' +
      mlField('workHours', L('Жұмыс уақыты', 'Время работы'), s.workHours, { hint: L('Мысалы: Дүйсенбі–Жұма 08:00–18:00', 'Например: Пн–Пт 08:00–18:00') }) +
      '<div class="grid2">' + fld('mapQuery', L('Картадағы іздеу мекенжайы', 'Адрес для карты'), s.mapQuery) + fld('siteUrl', L('Сайттың тұрақты мекенжайы (QR үшін)', 'Постоянный адрес сайта (для QR)'), s.siteUrl, { type: 'url', ph: 'https://bakyt-aktobe.kz' }) + '</div>' +
      '<h3>📊 ' + L('Көрсеткіштер', 'Показатели') + '</h3><p class="small muted">' + L('Тәрбиеленушілер, топтар және педагогтер саны енгізілген деректерден автоматты есептеледі. Бос орын саны тек ресми дереккөз көрсетілгенде ғана жарияланады.', 'Количество воспитанников, групп и педагогов считается автоматически. Количество свободных мест публикуется только при указании официального источника.') + '</p>' +
      '<div class="grid3">' + fld('capacity', L('Жобалық қуаты (орын)', 'Проектная мощность (мест)'), s.capacity, { type: 'number', attrs: ' min="0"' }) + fld('vacancies', L('Бос орын саны', 'Свободных мест'), s.vacancies, { type: 'number', attrs: ' min="0"' }) + fld('vacanciesDate', L('Дерек күні', 'Дата данных'), s.vacanciesDate, { type: 'date' }) + '</div>' + mlField('vacanciesSource', L('Бос орын туралы ресми дереккөз', 'Официальный источник данных о местах'), s.vacanciesSource, { hint: L('Мысалы: «Ақтөбе қ. білім бөлімінің электрондық кезек жүйесі»', 'Например: «Система электронной очереди отдела образования г. Актобе»') }) +
      '<h3>👩‍💼 ' + L('Меңгеруші', 'Заведующая') + '</h3><div class="grid2">' + fld('dirName', L('Аты-жөні', 'ФИО'), d.name) + singleImg('dirPhoto', d.photo, L('Фото', 'Фото')) + '</div>' + mlField('greeting', L('Құттықтау сөзі', 'Приветственное слово'), d.greeting, { area: true, rows: 6 }) +
      '<h3>🎯 ' + L('Миссия, мақсат, құндылықтар', 'Миссия, цель, ценности') + '</h3>' + mlField('mission', L('Миссиясы', 'Миссия'), s.mission, { area: true, rows: 3 }) + mlField('goal', L('Мақсаты', 'Цель'), s.goal, { area: true, rows: 3 }) + mlField('values', L('Құндылықтар (· арқылы бөліңіз)', 'Ценности (разделяйте ·)'), s.values, { area: true, rows: 3 }) + mlField('langOfInstruction', L('Оқыту тілі', 'Язык обучения'), s.langOfInstruction) +
      '<h3>🍽️ ' + L('Тамақтану уақыты', 'Время питания') + '</h3><div class="grid3">' + Object.keys(D.meals).map(function (k) { return fld('mt.' + k, dict('meals', k), (s.mealTimes || {})[k], { type: 'time' }); }).join('') + '</div>' +
      '<div class="field"><label>' + L('Перспективалық мәзір (PDF)', 'Перспективное меню (PDF)') + '</label>' + (s.perspectiveMenu ? '<p class="small">✅ ' + L('Жүктелген', 'Загружено') + ' <button type="button" class="btn btn-xs btn-danger" id="del-persp">✕</button></p>' : '') + '<input type="file" name="persp" accept=".pdf"></div>' +
      '<button class="btn btn-primary">💾 ' + SAVE() + '</button></form>';
    return { html: html, after: function () {
      bindImgList($('#setf'));
      var dp = $('#del-persp'); if (dp) dp.onclick = async function () { s.perspectiveMenu = ''; await DB.save(); route(); };
      $('#setf').onsubmit = async function (e) {
        e.preventDefault(); var f = e.target, o = readForm(f);
        if (o.email && !validEmail(o.email)) return toast(L('E-mail дұрыс емес', 'Неверный e-mail'), 'err');
        if (o.vacancies !== '' && !o.vacanciesSource.kk) return toast(L('Бос орын үшін ресми дереккөзді көрсетіңіз', 'Укажите официальный источник данных о местах'), 'err');
        var logo = await collectSingle(f, 'logo'), hero = await collectSingle(f, 'hero'), dph = await collectSingle(f, 'dirPhoto');
        var pf = f.persp.files[0]; if (pf) { var pid = await saveUpload(pf); if (pid) s.perspectiveMenu = pid; }
        Object.assign(s, { name: o.name, slogan: o.slogan, address: o.address, phone: o.phone, email: o.email, whatsapp: o.whatsapp, instagram: o.instagram, workHours: o.workHours, mapQuery: o.mapQuery, siteUrl: o.siteUrl,
          capacity: o.capacity === '' ? null : o.capacity, vacancies: o.vacancies === '' ? null : o.vacancies, vacanciesDate: o.vacanciesDate, vacanciesSource: o.vacanciesSource,
          logo: logo, heroImage: hero || 'assets/img/building-front.jpg', mission: o.mission, goal: o.goal, values: o.values, langOfInstruction: o.langOfInstruction, mealTimes: o.mt });
        s.director = { name: o.dirName, photo: dph, greeting: o.greeting };
        DB.audit('update', 'settings', L('Баптаулар', 'Настройки')); await DB.save(); renderChrome(); toast(L('Сақталды', 'Сохранено'), 'ok'); route();
      };
    } };
  };

  /* ================= Ақпараттық беттер ================= */
  T.pages = function () {
    var sec = qs().s || 'about', names = { about: L('Балабақша туралы', 'О детском саде'), edu: L('Білім беру', 'Образование'), parents: L('Ата-аналарға', 'Родителям') };
    var c = crud({ col: 'pages', title: '📄 ' + L('Ақпараттық беттер', 'Информационные страницы'), wide: true, formTitle: L('Бет', 'Страница'),
      items: function () { return pagesOf(sec); },
      toolbar: '<div class="tabs">' + Object.keys(names).map(function (k) { return '<a href="#/cabinet/pages?s=' + k + '" class="' + (k === sec ? 'on' : '') + '">' + names[k] + '</a>'; }).join('') + '</div>',
      intro: '<div class="note blue small">' + L('Мәтінді безендіру: <b>## Тақырып</b> — бөлім атауы; <b>- </b> — тізім; <b>**қалың**</b>; <b>[мәтін](https://...)</b> — сілтеме; <b>![сипаттама](сурет)</b> — сурет. Суретті төмендегі өріс арқылы жүктеп, мәтінге автоматты қосыңыз.', 'Оформление: <b>## Заголовок</b>; <b>- </b> — список; <b>**жирный**</b>; <b>[текст](https://...)</b> — ссылка; <b>![описание](картинка)</b> — изображение. Загрузите картинку полем ниже — она добавится в текст автоматически.') + '</div>',
      row: function (p) { return [esc(p.icon || '') + ' <b>' + esc(tr(p.title)) + '</b>', L('Жаңартылған', 'Обновлено') + ': ' + fmtDate(String(p.updatedAt || DB.data.createdAt || '').slice(0, 10)) + ' · <a href="#/' + p.section + '/' + p.slug + '" target="_blank">' + L('Көру', 'Смотреть') + ' ↗</a>']; },
      form: function (p) { return '<div class="grid2">' + fld('icon', L('Белгіше (эмодзи)', 'Иконка (эмодзи)'), p ? p.icon : '📄') + fld('order', L('Реті', 'Порядок'), p ? p.order : pagesOf(sec).length + 1, { type: 'number' }) + '</div>' + (p ? '' : fld('slug', L('Сілтеме атауы (латынша)', 'Адрес (латиницей)'), '', { req: true, attrs: ' pattern="[a-z0-9-]+"' })) + mlField('title', L('Тақырып', 'Заголовок'), p && p.title, { req: true }) + mlField('body', L('Мазмұны', 'Содержание'), p && p.body, { area: true, rows: 14 }) + '<div class="field"><label>🖼 ' + L('Мәтінге сурет қосу', 'Добавить изображение в текст') + '</label><input type="file" id="pg-img" accept="image/*"></div>'; },
      bindForm: function (root) {
        $('#pg-img', root).onchange = async function () { var f = this.files[0]; if (!f) return; var id = await saveUpload(f, true); if (!id) return; ['kk', 'ru'].forEach(function (l) { var ta = $('textarea[name="body.' + l + '"]', root); ta.value += '\n\n![' + f.name + '](' + id + ')\n'; }); toast(L('Сурет мәтінге қосылды', 'Изображение добавлено'), 'ok'); this.value = ''; };
      },
      save: function (f, p) { var o = readForm(f); if (!p) { if (DB.col('pages').some(function (x) { return x.section === sec && x.slug === o.slug; })) { toast(L('Бұл сілтеме бос емес', 'Такой адрес уже есть'), 'err'); return null; } o.section = sec; o.id = 'pg_' + o.slug; } return o; },
      after: function () { renderChrome(); } });
    return c;
  };

  /* ================= Жаңалықтар ================= */
  T.news = function () {
    return crud({ col: 'news', title: '📰 ' + L('Жаңалықтар', 'Новости'), wide: true, formTitle: L('Жаңалық', 'Новость'),
      sort: function (a, b) { return (a.published ? 1 : 0) - (b.published ? 1 : 0) || b.date.localeCompare(a.date); },
      row: function (n) { var g = n.groupId ? DB.find('groups', n.groupId) : null; return ['<b>' + esc(tr(n.title)) + '</b> ' + (n.published ? '<span class="badge green">' + L('Жарияланған', 'Опубликовано') + '</span>' : '<span class="badge yellow">' + L('Жарияланбаған', 'Черновик') + '</span>'), fmtDate(n.date) + ' · ' + esc(dict('newsCats', n.category)) + (g ? ' · ' + esc(tr(g.short)) : '') + ' · 🖼 ' + (n.images || []).length]; },
      extra: function (n) { return n.published ? '' : '<button class="btn btn-xs btn-green pub" data-id="' + n.id + '">✓ ' + L('Жариялау', 'Опубликовать') + '</button>'; },
      bind: function () { $$('.pub').forEach(function (b) { b.onclick = async function () { await DB.update('news', b.dataset.id, { published: true }); route(); }; }); },
      form: function (n) {
        return mlField('title', L('Тақырып', 'Заголовок'), n && n.title, { req: true }) + '<div class="grid3">' + fld('date', L('Жарияланған күні', 'Дата публикации'), n ? n.date : todayISO(), { type: 'date', req: true }) + fld('category', L('Санаты', 'Категория'), n ? n.category : 'news', { type: 'select', options: opts(D.newsCats) }) + fld('groupId', L('Топ', 'Группа'), n ? n.groupId : '', { type: 'select', options: groupOpts(L('Жалпы', 'Общая')) }) + '</div>' +
          mlField('body', L('Негізгі мәтін', 'Основной текст'), n && n.body, { area: true, rows: 9, req: true }) + imgListField('images', n && n.images, L('Фотосуреттер', 'Фотографии')) +
          fld('consent', L('Фото мен бейнедегі балалардың ата-аналары жариялауға келісім берді немесе материалда балалар жоқ', 'Есть согласие родителей на публикацию фото и видео или в материалах нет детей'), !!(n && n.consent), { type: 'checkbox' }) +
          fld('video', L('Бейне: YouTube сілтемесі', 'Видео: ссылка YouTube'), n ? (/^f_/.test(n.video) ? '' : n.video) : '', { type: 'url' }) + '<div class="field"><label>' + L('немесе бейне файл (MP4, 25 МБ дейін)', 'или видеофайл (MP4, до 25 МБ)') + (n && /^f_/.test(n.video) ? ' ✅' : '') + '</label><input type="file" name="vfile" accept="video/mp4,video/webm"></div>' +
          '<div class="field"><label>' + L('Қатысты құжаттар (PDF/Word)', 'Связанные документы (PDF/Word)') + (n && (n.docs || []).length ? ' — ' + n.docs.map(function (d) { return esc(d.name); }).join(', ') : '') + '</label><input type="file" name="dfiles" accept=".pdf,.doc,.docx" multiple></div>' + fld('published', L('Сайтта жариялау', 'Опубликовать на сайте'), n ? n.published : true, { type: 'checkbox' });
      },
      save: async function (f, n) {
        var o = readForm(f);
        if ((f.images_new.files.length || JSON.parse(f.images_keep.value).length || f.vfile.files.length || o.video || (n && n.video)) && !o.consent) { toast(L('Фото жариялауға келісімді растаңыз', 'Подтвердите согласие на публикацию фото'), 'err'); return null; }
        o.images = await collectImgs(f, 'images');
        var vf = f.vfile.files[0]; if (vf) { var vid = await saveUpload(vf); if (vid) o.video = vid; } else if (!o.video && n && /^f_/.test(n.video)) o.video = n.video;
        var docs = n ? (n.docs || []).slice() : []; var df = Array.from(f.dfiles.files);
        for (var i = 0; i < df.length; i++) { var id = await saveUpload(df[i]); if (id) docs.push({ fileId: id, name: df[i].name }); }
        o.docs = docs; o.consent = !!o.consent; return o;
      } });
  };

  /* ================= Іс-шаралар ================= */
  T.events = function () {
    return crud({ col: 'events', title: '📅 ' + L('Іс-шаралар күнтізбесі', 'Календарь мероприятий'), formTitle: L('Іс-шара', 'Мероприятие'),
      sort: function (a, b) { return b.date.localeCompare(a.date); },
      row: function (e) { var g = e.groupId ? DB.find('groups', e.groupId) : null; return ['<b>' + esc(tr(e.title)) + '</b>', fmtDate(e.date) + (e.time ? ' ' + esc(e.time) : '') + ' · ' + (g ? esc(tr(g.short)) : L('Барлық топтар', 'Все группы')) + ' · ' + esc(dict('newsCats', e.category))]; },
      form: function (e) { return mlField('title', L('Атауы', 'Название'), e && e.title, { req: true }) + '<div class="grid3">' + fld('date', L('Күні', 'Дата'), e ? e.date : todayISO(), { type: 'date', req: true }) + fld('time', L('Уақыты', 'Время'), e ? e.time : '', { type: 'time' }) + fld('category', L('Санаты', 'Категория'), e ? e.category : 'holiday', { type: 'select', options: opts(D.newsCats) }) + '</div>' + fld('groupId', L('Топ', 'Группа'), e ? e.groupId : '', { type: 'select', options: groupOpts(L('Барлық топтар (жалпы)', 'Все группы (общее)')) }) + mlField('place', L('Өтетін орны', 'Место'), e && e.place) + mlField('desc', L('Сипаттама', 'Описание'), e && e.desc, { area: true, rows: 3 }); },
      save: function (f) { return readForm(f); } });
  };

  /* ================= Хабарландырулар ================= */
  T.announcements = function () {
    return crud({ col: 'announcements', title: '📢 ' + L('Хабарландыру тақтасы', 'Доска объявлений'), formTitle: L('Хабарландыру', 'Объявление'),
      sort: function (a, b) { return b.date.localeCompare(a.date); },
      row: function (a) { var g = DB.find('groups', a.audience); var expired = a.until && a.until < todayISO(); return [(a.important ? '❗ ' : '') + '<b>' + esc(tr(a.title)) + '</b>' + (expired ? ' <span class="badge gray">' + L('Мерзімі өтті', 'Истёк') + '</span>' : ''), fmtDate(a.date) + (a.until ? ' → ' + fmtDate(a.until) : '') + ' · ' + (a.audience === 'all' ? L('Барлығына', 'Для всех') : g ? esc(tr(g.short)) : '')]; },
      form: function (a) { return mlField('title', L('Тақырып', 'Заголовок'), a && a.title, { req: true }) + mlField('body', L('Мәтін', 'Текст'), a && a.body, { area: true, rows: 4 }) + '<div class="grid3">' + fld('date', L('Күні', 'Дата'), a ? a.date : todayISO(), { type: 'date', req: true }) + fld('until', L('Қай күнге дейін көрсету', 'Показывать до'), a ? a.until : '', { type: 'date' }) + fld('audience', L('Кімге', 'Для кого'), a ? a.audience : 'all', { type: 'select', options: [['all', L('Барлығына (ашық сайт)', 'Для всех (открытый сайт)')]].concat(groupOpts()) }) + '</div>' + fld('important', L('Маңызды (түспен ерекшелену)', 'Важное (выделить цветом)'), a ? a.important : false, { type: 'checkbox' }) + (a ? '' : fld('notify', L('Ата-аналарға кабинет хабарламасы ретінде де жіберу', 'Также отправить родителям сообщением в кабинет'), true, { type: 'checkbox' })); },
      save: function (f, a) {
        var o = readForm(f), u = Auth.user();
        if (o.notify) DB.col('messages').push(Object.assign({ id:uid('ms_'), createdAt:new Date().toISOString() }, { fromId: u.id, fromName: u.name, toType: o.audience === 'all' ? 'allparents' : 'group', toId: o.audience === 'all' ? '' : o.audience, subject: '📢 ' + o.title.kk, body: o.body.kk + (o.body.ru ? '\n\n' + o.body.ru : ''), readBy: [] }));
        delete o.notify; return o;
      } });
  };

  /* ================= Ас мәзірі ================= */
  T.menu = function () {
    var date = qs().d || todayISO(), m = menuFor(date), algOpts = Object.keys(D.allergens);
    function dishRow(t, d) {
      d = d || { name: {}, portion: '', composition: {}, allergens: [] };
      return '<div class="card" style="padding:12px;margin-bottom:8px;box-shadow:none;border:1px solid var(--line)" data-dish><div class="grid3"><input placeholder="' + L('Тағам (қаз)', 'Блюдо (каз)') + '" data-k="name.kk" value="' + esc(d.name.kk || '') + '"><input placeholder="' + L('Тағам (орыс)', 'Блюдо (рус)') + '" data-k="name.ru" value="' + esc(d.name.ru || '') + '"><input placeholder="' + L('Порция, мыс: 200 г', 'Порция, напр.: 200 г') + '" data-k="portion" value="' + esc(d.portion || '') + '"></div><div class="grid2" style="margin-top:6px"><input placeholder="' + L('Құрамы (қаз)', 'Состав (каз)') + '" data-k="composition.kk" value="' + esc((d.composition || {}).kk || '') + '"><input placeholder="' + L('Құрамы (орыс)', 'Состав (рус)') + '" data-k="composition.ru" value="' + esc((d.composition || {}).ru || '') + '"></div><div class="toolbar" style="margin:6px 0 0"><span class="small muted">' + L('Аллергендер', 'Аллергены') + ':</span>' + algOpts.map(function (a) { return '<label class="check small" style="margin:0"><input type="checkbox" data-alg="' + a + '"' + ((d.allergens || []).indexOf(a) >= 0 ? ' checked' : '') + '>' + esc(dict('allergens', a)) + '</label>'; }).join('') + '<button type="button" class="btn btn-xs btn-danger rm-dish" style="margin-left:auto">✕</button></div></div>';
    }
    var html = h2('🍽️ ' + L('Ас мәзірін енгізу', 'Ввод меню'), '<input type="date" id="md" value="' + date + '" style="width:auto">') +
      '<div class="toolbar"><b>' + fmtDate(date) + ', ' + esc(D.dowsFull[LANG][dowIdx(parseISO(date))]) + '</b>' + (m ? '<span class="badge green">' + L('Енгізілген', 'Внесено') + '</span>' : '<span class="badge yellow">' + L('Енгізілмеген', 'Не внесено') + '</span>') + '<button class="btn btn-sm" id="copy-prev">📋 ' + L('Алдыңғы мәзірден көшіру', 'Скопировать из предыдущего') + '</button>' + (m ? '<button class="btn btn-sm btn-danger" id="del-menu">🗑 ' + L('Өшіру', 'Удалить') + '</button>' : '') + '</div>' +
      '<form id="mf">' + Object.keys(D.meals).map(function (t) { var meal = m && m.meals.find(function (x) { return x.type === t; }); return '<div class="meal" data-meal="' + t + '"><h4>' + esc(dict('meals', t)) + '</h4><div class="dishes">' + (meal ? meal.dishes.map(function (d) { return dishRow(t, d); }).join('') : '') + '</div><button type="button" class="btn btn-xs add-dish">+ ' + L('Тағам қосу', 'Добавить блюдо') + '</button></div>'; }).join('') +
      '<button class="btn btn-primary">💾 ' + SAVE() + '</button></form>' +
      '<p class="small muted" style="margin-top:12px">📦 ' + L('Барлық бұрынғы мәзірлер мұрағатта сақталады', 'Все прошлые меню сохраняются в архиве') + ': ' + DB.col('menus').length + ' ' + L('күн', 'дн.') + ' · <a href="#/food?tab=archive" target="_blank">' + L('Мұрағат', 'Архив') + ' ↗</a></p>';
    return { html: html, after: function () {
      $('#md').onchange = function () { location.hash = '#/cabinet/menu?d=' + this.value; };
      var f = $('#mf');
      f.addEventListener('click', function (e) {
        if (e.target.classList.contains('add-dish')) { var box = $('.dishes', e.target.parentNode); box.insertAdjacentHTML('beforeend', dishRow()); }
        if (e.target.classList.contains('rm-dish')) e.target.closest('[data-dish]').remove();
      });
      $('#copy-prev').onclick = function () {
        var prev = DB.col('menus').filter(function (x) { return x.date < date; }).sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
        if (!prev) return toast(L('Алдыңғы мәзір жоқ', 'Нет предыдущего меню'), 'err');
        $$('[data-meal]', f).forEach(function (box) { var meal = prev.meals.find(function (x) { return x.type === box.dataset.meal; }); $('.dishes', box).innerHTML = meal ? meal.dishes.map(function (d) { return dishRow(null, d); }).join('') : ''; });
        toast(L('Көшірілді', 'Скопировано') + ': ' + prev.date + '. ' + L('Сақтауды ұмытпаңыз', 'Не забудьте сохранить'));
      };
      var dm = $('#del-menu'); if (dm) dm.onclick = async function () { if (confirmBox(DEL_Q())) { await DB.remove('menus', m.id, 'menu ' + date); route(); } };
      f.onsubmit = async function (e) {
        e.preventDefault();
        var meals = $$('[data-meal]', f).map(function (box) {
          return { type: box.dataset.meal, dishes: $$('[data-dish]', box).map(function (dd) {
            var o = { name: {}, composition: {}, portion: '', allergens: [] };
            $$('[data-k]', dd).forEach(function (i) { var k = i.dataset.k.split('.'); if (k[1]) o[k[0]][k[1]] = i.value.trim(); else o[k[0]] = i.value.trim(); });
            o.allergens = $$('[data-alg]:checked', dd).map(function (c) { return c.dataset.alg; });
            if (!o.name.ru) o.name.ru = o.name.kk; return o;
          }).filter(function (d) { return d.name.kk; }) };
        }).filter(function (ml) { return ml.dishes.length; });
        if (!meals.length) return toast(L('Кемінде бір тағам енгізіңіз', 'Введите хотя бы одно блюдо'), 'err');
        if (m) await DB.update('menus', m.id, { meals: meals, demo: false }, 'menu ' + date); else await DB.add('menus', { date: date, meals: meals }, 'menu ' + date);
        toast(L('Мәзір сақталды', 'Меню сохранено'), 'ok'); route();
      };
    } };
  };

  /* ================= Қызметкерлер ================= */
  T.staff = function () {
    return crud({ col: 'staff', title: '👩‍🏫 ' + L('Қызметкерлер', 'Сотрудники'), wide: true, formTitle: L('Қызметкер карточкасы', 'Карточка сотрудника'),
      sort: function (a, b) { return a.cat.localeCompare(b.cat) || (a.order || 0) - (b.order || 0); },
      row: function (s) { return ['<b>' + esc(s.name) + '</b> — ' + esc(tr(s.position)), esc(dict('staffCats', s.cat)) + (tr(s.category) ? ' · ' + esc(tr(s.category)) : '') + (s.experience ? ' · ' + s.experience + ' ' + L('жыл', 'лет') : '')]; },
      form: function (s) {
        return '<div class="grid3">' + fld('name', L('Аты-жөні', 'ФИО'), s && s.name, { req: true }) + fld('cat', L('Персонал тобы', 'Группа персонала'), s ? s.cat : 'ped', { type: 'select', options: opts(D.staffCats) }) + fld('order', L('Реті', 'Порядок'), s ? s.order : DB.col('staff').length + 1, { type: 'number' }) + '</div>' +
          singleImg('photo', s && s.photo, L('Фото', 'Фото')) + mlField('position', L('Лауазымы', 'Должность'), s && s.position, { req: true }) + mlField('education', L('Білімі', 'Образование'), s && s.education) + mlField('category', L('Біліктілік санаты', 'Квалификационная категория'), s && s.category) +
          fld('experience', L('Еңбек өтілі (жыл)', 'Стаж (лет)'), s && s.experience, { type: 'number', attrs: ' min="0" max="60"' }) + mlField('achievements', L('Жетістіктері', 'Достижения'), s && s.achievements, { area: true, rows: 2 }) + mlField('awards', L('Марапаттары', 'Награды'), s && s.awards, { area: true, rows: 2 }) + mlField('reception', L('Қабылдау уақыты (басшылық үшін)', 'Часы приёма (для руководства)'), s && s.reception) +
          '<div class="field"><label>' + L('Бекітілген топтар (тәрбиеші үшін)', 'Закреплённые группы (для воспитателя)') + '</label><div class="toolbar">' + groupsSorted().map(function (g) { return '<label class="check"><input type="checkbox" name="g_' + g.id + '"' + (s && (s.groupIds || []).indexOf(g.id) >= 0 ? ' checked' : '') + '> ' + esc(tr(g.short)) + '</label>'; }).join('') + '</div></div>';
      },
      save: async function (f) {
        var o = readForm(f), gids = []; Object.keys(o).forEach(function (k) { if (/^g_/.test(k)) { if (o[k]) gids.push(k.slice(2)); delete o[k]; } });
        o.groupIds = gids; o.photo = await collectSingle(f, 'photo'); return o;
      } });
  };

  /* ================= Топтар ================= */
  T.groups = function () {
    return crud({ col: 'groups', title: '🏠 ' + L('Топтар', 'Группы'), wide: true, formTitle: L('Топ', 'Группа'),
      sort: function (a, b) { return (a.order || 0) - (b.order || 0); },
      row: function (g) { return [esc(g.emoji) + ' <b>' + esc(tr(g.name)) + '</b>', esc(tr(g.age)) + ' · ' + Cabinet.kidsOf(g.id).length + (g.capacity ? '/' + g.capacity : '') + ' ' + L('бала', 'детей') + ' · ' + L('тәрбиешілер', 'воспитатели') + ': ' + DB.col('users').filter(function (u) { return u.role === 'teacher' && u.groupIds.indexOf(g.id) >= 0; }).map(function (u) { return esc(u.name); }).join(', ')]; },
      onDelete: function (g) { if (Cabinet.kidsOf(g.id).length) throw new Error(L('Алдымен топтағы балаларды басқа топқа ауыстырыңыз', 'Сначала переведите воспитанников в другую группу')); },
      form: function (g) {
        g = g || { daily: [], weekly: [0, 1, 2, 3, 4].map(function (d) { return { day: d, items: {} }; }) };
        return '<div class="grid3">' + fld('emoji', L('Белгіше', 'Иконка'), g.emoji || '🌟') + fld('color', L('Түсі', 'Цвет'), g.color || '#4FB3E8', { type: 'color' }) + fld('order', L('Реті', 'Порядок'), g.order || DB.col('groups').length + 1, { type: 'number' }) + '</div>' +
          (g.id ? '' : fld('slug', L('Сілтеме атауы (латынша)', 'Адрес (латиницей)'), '', { req: true, attrs: ' pattern="[a-z0-9-]+"' })) +
          mlField('name', L('Толық атауы', 'Полное название'), g.name, { req: true }) + mlField('short', L('Қысқа атауы', 'Краткое название'), g.short, { req: true }) + '<div class="grid2">' + mlField('age', L('Жасы', 'Возраст'), g.age) + fld('capacity', L('Сыйымдылығы (орын)', 'Вместимость (мест)'), g.capacity, { type: 'number', attrs: ' min="0"' }) + '</div>' + singleImg('image', g.image, L('Топ суреті (балаларсыз)', 'Фото группы (без детей)')) +
          '<h3>🕗 ' + L('Күн тәртібі', 'Режим дня') + '</h3><div id="daily-rows" class="rows-editor">' + (g.daily || []).map(dailyRow).join('') + '</div><button type="button" class="btn btn-xs" id="add-daily">+ ' + L('Жол қосу', 'Добавить строку') + '</button>' +
          '<h3 style="margin-top:16px">📅 ' + L('Апталық кесте', 'Расписание на неделю') + '</h3>' + (g.weekly || []).map(function (w) { return mlField('w' + w.day, D.dowsFull[LANG][w.day], w.items); }).join('') +
          mlField('games', L('Ойындар мен дамытушы іс-әрекеттер', 'Игры и развивающая деятельность'), g.games, { area: true, rows: 3 }) + mlField('directions', L('Оқу-тәрбие бағыттары', 'Направления работы'), g.directions, { area: true, rows: 3 }) + mlField('recommendations', L('Ата-аналарға ұсыныстар', 'Рекомендации родителям'), g.recommendations, { area: true, rows: 3 });
      },
      bindForm: function (root) { $('#add-daily', root).onclick = function () { $('#daily-rows', root).insertAdjacentHTML('beforeend', dailyRow()); }; root.addEventListener('click', function (e) { if (e.target.classList.contains('rm-row')) e.target.parentNode.remove(); }); },
      save: async function (f, g) {
        var o = readForm(f);
        o.daily = $$('#daily-rows .row', f).map(function (r) { var i = $$('input', r); return { time: i[0].value.trim(), act: { kk: i[1].value.trim(), ru: i[2].value.trim() || i[1].value.trim() } }; }).filter(function (r) { return r.time || r.act.kk; });
        o.weekly = [0, 1, 2, 3, 4].map(function (d) { var v = o['w' + d]; delete o['w' + d]; return { day: d, items: v }; });
        Object.keys(o).forEach(function (k) { if (/^daily_/.test(k)) delete o[k]; });
        o.image = await collectSingle(f, 'image'); o.capacity = o.capacity === '' ? null : o.capacity;
        if (!g) { if (DB.col('groups').some(function (x) { return x.slug === o.slug; })) { toast(L('Бұл сілтеме бос емес', 'Такой адрес уже есть'), 'err'); return null; } o.id = 'gr_' + o.slug; o.teacherIds = []; }
        return o;
      }, after: function () { renderChrome(); } });
  };
  function dailyRow(r) { r = r || { time: '', act: {} }; return '<div class="row" style="grid-template-columns:130px 1fr 1fr 36px"><input name="daily_t" value="' + esc(r.time) + '" placeholder="08:00–08:30"><input name="daily_k" value="' + esc(r.act.kk || '') + '" placeholder="ҚАЗ"><input name="daily_r" value="' + esc(r.act.ru || '') + '" placeholder="РУС"><button type="button" class="btn btn-xs btn-danger rm-row">✕</button></div>'; }

  /* ================= Тәрбиеленушілер (жабық бөлім) ================= */
  T.children = function () {
    var g = qs().g || '';
    return crud({ col: 'children', title: '🧒 ' + L('Тәрбиеленушілер (жабық деректер)', 'Воспитанники (закрытые данные)'), wide: true, formTitle: L('Тәрбиеленуші', 'Воспитанник'),
      items: function () { return DB.col('children').filter(function (c) { return !g || c.groupId === g; }); },
      sort: function (a, b) { return a.groupId.localeCompare(b.groupId) || a.name.localeCompare(b.name); },
      intro: '<div class="note red small">🔒 ' + L('Балалардың жеке деректері ашық сайтта ешқашан көрсетілмейді. Медициналық және психологиялық мәліметтер тек әкімші мен меңгерушіге көрінеді.', 'Персональные данные детей никогда не показываются на открытом сайте. Медицинские и психологические сведения видят только администратор и заведующая.') + '</div>',
      toolbar: '<div class="tabs"><a href="#/cabinet/children" class="' + (!g ? 'on' : '') + '">' + L('Барлығы', 'Все') + '</a>' + groupsSorted().map(function (x) { return '<a href="#/cabinet/children?g=' + x.id + '" class="' + (g === x.id ? 'on' : '') + '">' + esc(tr(x.short)) + ' (' + Cabinet.kidsOf(x.id).length + ')</a>'; }).join('') + '</div>',
      row: function (c) { var gr = DB.find('groups', c.groupId); return ['<b>' + esc(c.name) + '</b>' + (c.archived ? ' <span class="badge gray">' + L('Шығып кеткен', 'Выбыл') + '</span>' : ''), (gr ? esc(tr(gr.short)) : '') + ' · ' + (c.birthDate ? fmtDate(c.birthDate) : '—') + ' · ' + L('фото', 'фото') + ': ' + (c.photoConsent ? '✅' : '⛔')]; },
      form: function (c) {
        return '<div class="grid2">' + fld('name', L('Аты-жөні', 'ФИО'), c && c.name, { req: true }) + fld('groupId', L('Топ', 'Группа'), c ? c.groupId : g || (groupsSorted()[0] || {}).id, { type: 'select', options: groupOpts(), req: true }) + fld('birthDate', L('Туған күні', 'Дата рождения'), c && c.birthDate, { type: 'date' }) + fld('enrolled', L('Қабылданған күні', 'Дата зачисления'), c ? c.enrolled : todayISO(), { type: 'date' }) + '</div>' +
          fld('photoConsent', L('Ата-ананың фото/бейне жариялауға жазбаша келісімі бар', 'Есть письменное согласие родителя на публикацию фото/видео'), c && c.photoConsent, { type: 'checkbox' }) +
          fld('medical', L('Медициналық белгілер, аллергия (құпия)', 'Медицинские отметки, аллергия (конфиденциально)'), c && c.medical, { type: 'textarea', rows: 2 }) + fld('notes', L('Психолог/логопед ескертпелері (құпия)', 'Заметки психолога/логопеда (конфиденциально)'), c && c.notes, { type: 'textarea', rows: 2 }) +
          fld('archived', L('Балабақшадан шығып кетті (мұрағат)', 'Выбыл из детского сада (архив)'), c && c.archived, { type: 'checkbox' });
      },
      save: function (f, c) {
        var o = readForm(f);
        var id = c ? c.id : uid('ch_'); o.id = id;
        if (!c || c.photoConsent !== o.photoConsent) o.consentDate = new Date().toISOString();
        return o;
      },
      onDelete: function (c) { DB.col('users').forEach(function (u) { u.childIds = u.childIds.filter(function (x) { return x !== c.id; }); }); DB.data.attendance = DB.col('attendance').filter(function (a) { return a.childId !== c.id; }); DB.data.devnotes = DB.col('devnotes').filter(function (a) { return a.childId !== c.id; }); } });
  };

  /* ================= Пайдаланушылар және рұқсаттар ================= */
  T.users = function () {
    var me = Auth.user();
    return crud({ col: 'users', title: '🔑 ' + L('Пайдаланушылар және рұқсаттар', 'Пользователи и права доступа'), wide: true, formTitle: L('Пайдаланушы', 'Пользователь'),
      sort: function (a, b) { return a.role.localeCompare(b.role) || a.name.localeCompare(b.name); },
      intro: '<div class="note blue small">' + L('Рөлдер: <b>Әкімші</b> — барлық бөлім; <b>Меңгеруші</b> — тақта, өтініштер, есептер, журнал; <b>Тәрбиеші</b> — тек өз тобы. Құпиясөздер тұзды хэш түрінде сақталады, ешкім (әкімші де) оларды көре алмайды.', 'Роли: <b>Администратор</b> — все разделы; <b>Заведующая</b> — панель, обращения, отчёты, журнал; <b>Воспитатель</b> — только своя группа. Пароли хранятся в виде хэша с солью и недоступны никому, включая администратора.') + '</div>',
      row: function (u) { return ['<b>' + esc(u.name) + '</b> <span class="badge">' + esc(dict('roles', u.role)) + '</span>' + (u.active ? '' : ' <span class="badge gray">' + L('Бұғатталған', 'Заблокирован') + '</span>') + (u.mustChange ? ' <span class="badge yellow">' + L('құпиясөз ауыстырылмаған', 'пароль не сменён') + '</span>' : ''), L('Логин', 'Логин') + ': ' + esc(u.login) + (u.role === 'teacher' ? ' · ' + u.groupIds.map(function (g) { var x = DB.find('groups', g); return x ? esc(tr(x.short)) : ''; }).join(', ') : '') + (u.role === 'parent' ? ' · ' + u.childIds.map(function (c) { var x = DB.find('children', c); return x ? esc(x.name) : ''; }).join(', ') : '') + ' · ' + L('соңғы кіру', 'посл. вход') + ': ' + (u.lastLogin ? fmtDT(u.lastLogin) : '—')]; },
      extra: function (u) { return '<button class="btn btn-xs rst" data-id="' + u.id + '">🔁 ' + L('Құпиясөз', 'Пароль') + '</button>'; },
      bind: function () { $$('.rst').forEach(function (b) { b.onclick = async function () { var u = DB.find('users', b.dataset.id), p = genPass(); await DB.update('users', u.id, { [SERVER_MODE ? 'password' : 'pass']: SERVER_MODE ? p : hashPassword(p), mustChange: true }, 'password reset: ' + u.login); showCred(u.login, p); }; }); },
      onDelete: function (u) { if (u.id === me.id) throw new Error(L('Өз аккаунтыңызды өшіре алмайсыз', 'Нельзя удалить свой аккаунт')); },
      form: function (u) {
        return '<div class="grid2">' + fld('name', L('Аты-жөні', 'ФИО'), u && u.name, { req: true }) + fld('login', L('Логин (латынша)', 'Логин (латиницей)'), u && u.login, { req: true, attrs: ' pattern="[a-zA-Z0-9._-]{3,30}" autocomplete="off"' }) + fld('role', L('Рөлі', 'Роль'), u ? u.role : 'teacher', { type: 'select', options: opts(D.roles) }) + fld('phone', L('Телефон', 'Телефон'), u && u.phone, { type: 'tel' }) + '</div>' +
          fld('active', L('Белсенді (кіруге рұқсат)', 'Активен (вход разрешён)'), u ? u.active : true, { type: 'checkbox' }) +
          '<div class="field"><label>' + L('Тәрбиешінің топтары', 'Группы воспитателя') + '</label><div class="toolbar">' + groupsSorted().map(function (g) { return '<label class="check"><input type="checkbox" name="g_' + g.id + '"' + (u && u.groupIds.indexOf(g.id) >= 0 ? ' checked' : '') + '> ' + esc(tr(g.short)) + '</label>'; }).join('') + '</div></div>' +
          (u ? '' : '<p class="note small">' + L('Сақтағаннан кейін бастапқы құпиясөз автоматты жасалып, бір рет көрсетіледі. Пайдаланушы алғаш кіргенде оны ауыстырады.', 'После сохранения будет создан первоначальный пароль, показанный один раз. Пользователь сменит его при первом входе.') + '</p>');
      },
      save: function (f, u) {
        var o = readForm(f), gids = [];
        Object.keys(o).forEach(function (k) { if (/^g_/.test(k)) { if (o[k]) gids.push(k.slice(2)); delete o[k]; } });
        o.login = o.login.toLowerCase();
        if (DB.col('users').some(function (x) { return x.login === o.login && (!u || x.id !== u.id); })) { toast(L('Бұл логин бос емес', 'Логин занят'), 'err'); return null; }
        if (u && u.id === me.id && (o.role !== 'admin' || !o.active)) { toast(L('Өз рөліңізді өзгерте алмайсыз', 'Нельзя изменить собственную роль'), 'err'); return null; }
        o.groupIds = o.role === 'teacher' ? gids : [];
        o.childIds = [];
        delete o.kids;
        if (!u) { var p = genPass(); if (SERVER_MODE) o.password = p; else o.pass = hashPassword(p); o.mustChange = true; Object.defineProperty(o,'initialPassword',{value:p}); }
        return o;
      } });
  };
  function genPass() { var c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint32Array(10), s = ''; crypto.getRandomValues(a); a.forEach(function (x) { s += c[x % c.length]; }); return s.slice(0, 4) + '-' + s.slice(4, 8) + s.slice(8) + '7'; }
  function showCred(login, pass) {
    modal('<h2>🔑 ' + L('Кіру деректері', 'Данные для входа') + '</h2><p>' + L('Бұл құпиясөз тек қазір көрсетіледі. Пайдаланушыға жеке беріңіз.', 'Пароль показывается только сейчас. Передайте его пользователю лично.') + '</p><div class="card" style="font-size:1.2rem"><div>' + L('Логин', 'Логин') + ': <b>' + esc(login) + '</b></div><div>' + L('Құпиясөз', 'Пароль') + ': <b style="font-family:monospace">' + esc(pass) + '</b></div><div class="small muted">' + L('Сайт', 'Сайт') + ': ' + esc(siteUrl()) + '#/login</div></div><button class="btn btn-sm" id="cp-cred" style="margin-top:10px">📋 ' + L('Көшіру', 'Копировать') + '</button>');
    $('#cp-cred').onclick = function () { navigator.clipboard && navigator.clipboard.writeText(L('Логин', 'Логин') + ': ' + login + '\n' + L('Құпиясөз', 'Пароль') + ': ' + pass + '\n' + siteUrl() + '#/login'); toast(L('Көшірілді', 'Скопировано'), 'ok'); };
  }

  /* ================= Галерея ================= */
  T.gallery = function () {
    return crud({ col: 'gallery', title: '📸 ' + L('Фото және бейнегалерея', 'Фото- и видеогалерея'), wide: true, formTitle: L('Альбом', 'Альбом'),
      sort: function (a, b) { return b.date.localeCompare(a.date); },
      intro: '<div class="note red small">🔒 ' + L('Балалар бейнеленген әр материалға ата-ана келісімінің бар-жоғын белгілеңіз. Келісімсіз материал сайтта көрсетілмейді.', 'Для каждого материала с изображением детей отметьте наличие согласия родителей. Без согласия материал на сайте не показывается.') + '</div>',
      row: function (a) { var pub = a.items.filter(function (i) { return i.consent; }).length; return ['<b>' + esc(tr(a.title)) + '</b>', esc(dict('albumCats', a.category)) + ' · ' + fmtDate(a.date) + ' · ' + L('жарияланған', 'опубликовано') + ': ' + pub + '/' + a.items.length]; },
      form: function (a) {
        a = a || { items: [] };
        return mlField('title', L('Альбом атауы', 'Название альбома'), a.title, { req: true }) + '<div class="grid3">' + fld('category', L('Санаты', 'Категория'), a.category || 'life', { type: 'select', options: opts(D.albumCats) }) + fld('groupId', L('Топ', 'Группа'), a.groupId, { type: 'select', options: groupOpts('—') }) + fld('date', L('Күні', 'Дата'), a.date || todayISO(), { type: 'date' }) + '</div>' +
          '<h3>' + L('Материалдар', 'Материалы') + '</h3><div id="gitems">' + a.items.map(function (it, i) { return '<div class="list-row" data-i="' + i + '"><div style="display:flex;gap:10px;align-items:center"><div class="thumbs"><div class="th">' + (it.type === 'video' ? '<div style="font-size:2rem;text-align:center">🎬</div>' : imgTag(it.thumb || it.src, '')) + '</div></div><label class="check small"><input type="checkbox" data-consent' + (it.consent ? ' checked' : '') + '> ' + L('Жариялауға рұқсат / келісім бар', 'Разрешено / есть согласие') + '</label></div><button type="button" class="btn btn-xs btn-danger rm-it">✕</button></div>'; }).join('') + '</div>' +
          '<div class="field"><label>' + L('Фото қосу', 'Добавить фото') + '</label><input type="file" name="newimgs" accept="image/*" multiple></div><div class="field"><label>' + L('Бейне файл қосу (MP4)', 'Добавить видео (MP4)') + '</label><input type="file" name="newvid" accept="video/mp4,video/webm"></div>' + fld('yt', L('немесе YouTube сілтемесі', 'или ссылка YouTube'), '', { type: 'url' }) +
          fld('newConsent', L('Жаңа материалдарға ата-ана келісімі бар (немесе балалар бейнеленбеген)', 'Для новых материалов есть согласие родителей (или дети не изображены)'), false, { type: 'checkbox' });
      },
      bindForm: function (root) { root.addEventListener('click', function (e) { if (e.target.classList.contains('rm-it')) { e.target.closest('[data-i]').dataset.removed = '1'; e.target.closest('[data-i]').style.display = 'none'; } }); },
      save: async function (f, a) {
        var o = readForm(f), items = [];
        if (a) $$('#gitems [data-i]', f).forEach(function (row) { if (row.dataset.removed) return; var it = Object.assign({}, a.items[+row.dataset.i]); it.consent = $('[data-consent]', row).checked; items.push(it); });
        var imgs = Array.from(f.newimgs.files);
        for (var i = 0; i < imgs.length; i++) { var id = await saveUpload(imgs[i], true); if (id) items.push({ src: id, thumb: id, type: 'image', consent: !!o.newConsent }); }
        var v = f.newvid.files[0]; if (v) { var vid = await saveUpload(v); if (vid) items.push({ src: vid, type: 'video', consent: !!o.newConsent }); }
        if (o.yt) items.push({ src: o.yt, type: 'video', consent: !!o.newConsent });
        return { title: o.title, category: o.category, groupId: o.groupId, date: o.date, items: items };
      } });
  };

  /* ================= Құжаттар ================= */
  T.documents = function () {
    return crud({ col: 'documents', title: '📂 ' + L('Құжаттар', 'Документы'), formTitle: L('Құжат', 'Документ'),
      sort: function (a, b) { return a.category.localeCompare(b.category) || (b.date || '').localeCompare(a.date || ''); },
      row: function (d) { return ['<span class="badge">' + esc(docExt(d)) + '</span> <b>' + esc(tr(d.title)) + '</b>', esc(dict('docCats', d.category)) + ' · ' + fmtDate(d.date)]; },
      form: function (d) { return mlField('title', L('Атауы', 'Название'), d && d.title, { req: true }) + '<div class="grid2">' + fld('category', L('Санаты', 'Категория'), d ? d.category : 'founding', { type: 'select', options: opts(D.docCats) }) + fld('date', L('Күні', 'Дата'), d ? d.date : todayISO(), { type: 'date' }) + '</div><div class="field"><label>' + L('Файл (PDF немесе Word)', 'Файл (PDF или Word)') + (d && d.fileName ? ' — ' + esc(d.fileName) : '') + '</label><input type="file" name="file" accept=".pdf,.doc,.docx,.xls,.xlsx"></div>' + fld('url', L('немесе сыртқы сілтеме (adilet.zan.kz, egov.kz…)', 'или внешняя ссылка (adilet.zan.kz, egov.kz…)'), d && d.url, { type: 'url' }); },
      save: async function (f, d) {
        var o = readForm(f), file = f.file.files[0];
        if (file) { var id = await saveUpload(file); if (!id) return null; o.fileId = id; o.fileName = file.name; }
        if (!file && !o.url && !(d && d.fileId)) { toast(L('Файл немесе сілтеме қажет', 'Нужен файл или ссылка'), 'err'); return null; }
        return o;
      } });
  };

  /* ================= Жетістіктер ================= */
  T.achievements = function () {
    return crud({ col: 'achievements', title: '🏆 ' + L('Жетістіктер', 'Достижения'), formTitle: L('Жетістік', 'Достижение'),
      sort: function (a, b) { return b.year - a.year; },
      row: function (a) { return ['<b>' + esc(tr(a.title)) + '</b>', a.year + ' · ' + esc(dict('achCats', a.category))]; },
      form: function (a) { return mlField('title', L('Атауы', 'Название'), a && a.title, { req: true }) + '<div class="grid2">' + fld('year', L('Жылы', 'Год'), a ? a.year : new Date().getFullYear(), { type: 'number', req: true }) + fld('category', L('Санаты', 'Категория'), a ? a.category : 'awards', { type: 'select', options: opts(D.achCats) }) + '</div>' + mlField('desc', L('Сипаттама', 'Описание'), a && a.desc, { area: true, rows: 3 }) + singleImg('image', a && a.image, L('Сертификат / диплом суреті', 'Фото сертификата / диплома')); },
      save: async function (f) { var o = readForm(f); o.image = await collectSingle(f, 'image'); return o; } });
  };

  /* ================= Әдістемелік қор ================= */
  T.library = function (u) {
    var dirs = [['parents', L('Ата-аналарға', 'Для родителей')]].concat(pagesOf('edu').map(function (p) { return [p.slug, tr(p.title)]; }));
    var c = crud({ col: 'library', title: '📚 ' + L('Электрондық кітапхана және әдістемелік қор', 'Электронная библиотека и метод. фонд'), noAdd: true,
      headBtns: '<button class="btn btn-primary btn-sm" id="lib-add">+ ' + L('Материал', 'Материал') + '</button>',
      sort: function (a, b) { return (a.public ? 1 : 0) - (b.public ? 1 : 0) || (b.date || '').localeCompare(a.date || ''); },
      row: function (x) { return ['<b>' + esc(tr(x.title)) + '</b> ' + (x.public ? '<span class="badge green">' + L('Жарияланған', 'Опубликовано') + '</span>' : '<span class="badge yellow">' + L('Мақұлдауды күтуде', 'Ожидает одобрения') + '</span>'), esc(x.authorName || '') + ' · ' + fmtDate(x.date)]; },
      extra: function (x) { return (x.fileId ? '<button class="btn btn-xs dl" data-f="' + x.fileId + '" data-n="' + esc(x.fileName) + '">⬇</button>' : '') + '<button class="btn btn-xs ' + (x.public ? '' : 'btn-green') + ' tgp" data-id="' + x.id + '">' + (x.public ? L('Жасыру', 'Скрыть') : '✓ ' + L('Мақұлдау', 'Одобрить')) + '</button>'; },
      form: function () { return ''; }, save: function () { return null; },
      bind: function () {
        $('#lib-add').onclick = function () { Cabinet.libraryModal(u, null, dirs); };
        $$('.c-ed').forEach(function (b) { b.onclick = function () { Cabinet.libraryModal(u, DB.find('library', b.dataset.id), dirs); }; });
        $$('.tgp').forEach(function (b) { b.onclick = async function () { var x = DB.find('library', b.dataset.id); await DB.update('library', x.id, { public: !x.public }); route(); }; });
        $$('.dl').forEach(function (b) { b.onclick = function () { downloadFile(b.dataset.f, b.dataset.n); }; });
      } });
    var origAfter = c.after;
    c.after = function () { origAfter(); };
    return c;
  };

  /* ================= FAQ ================= */
  T.faq = function () {
    return crud({ col: 'faq', title: '❓ ' + L('Сұрақ-жауап орталығы', 'Центр вопросов и ответов'), formTitle: 'FAQ',
      sort: function (a, b) { return (a.order || 0) - (b.order || 0); },
      row: function (f) { return ['<b>' + esc(tr(f.q)) + '</b>', esc(cut(tr(f.a), 100))]; },
      form: function (f) { return mlField('q', L('Сұрақ', 'Вопрос'), f && f.q, { req: true }) + mlField('a', L('Жауап', 'Ответ'), f && f.a, { area: true, rows: 4, req: true }) + fld('order', L('Реті', 'Порядок'), f ? f.order : DB.col('faq').length, { type: 'number' }); },
      save: function (f) { return readForm(f); } });
  };

  /* ================= Сауалнамалар ================= */
  T.surveys = function () {
    var c = crud({ col: 'surveys', title: '📊 ' + L('Ата-аналар сауалнамасы', 'Анкетирование родителей'), wide: true, formTitle: L('Сауалнама', 'Анкета'),
      sort: function (a, b) { return (b.date || '').localeCompare(a.date || ''); },
      row: function (s) { return ['<b>' + esc(tr(s.title)) + '</b> ' + (s.active ? '<span class="badge green">' + L('Белсенді', 'Активна') + '</span>' : '<span class="badge gray">' + L('Жабық', 'Закрыта') + '</span>'), s.questions.length + ' ' + L('сұрақ', 'вопр.') + ' · ' + s.responses.length + ' ' + L('жауап', 'ответов')]; },
      extra: function (s) { return '<button class="btn btn-xs res" data-id="' + s.id + '">📈 ' + L('Нәтиже', 'Итоги') + '</button><button class="btn btn-xs sx" data-id="' + s.id + '">📗</button>'; },
      form: function (s) {
        s = s || { questions: [], active: true };
        return mlField('title', L('Атауы', 'Название'), s.title, { req: true }) + fld('active', L('Белсенді (сайтта көрінеді)', 'Активна (видна на сайте)'), s.active, { type: 'checkbox' }) +
          (s.responses && s.responses.length ? '<div class="note small">' + L('Жауаптар бар — сұрақтарды өзгерту нәтижеге әсер етуі мүмкін.', 'Есть ответы — изменение вопросов может исказить итоги.') + '</div>' : '') +
          '<div id="qs">' + s.questions.map(qRow).join('') + '</div><button type="button" class="btn btn-xs" id="add-q">+ ' + L('Сұрақ', 'Вопрос') + '</button>';
      },
      bindForm: function (root) { $('#add-q', root).onclick = function () { $('#qs', root).insertAdjacentHTML('beforeend', qRow()); }; root.addEventListener('click', function (e) { if (e.target.classList.contains('rm-q')) e.target.closest('[data-q]').remove(); }); },
      save: function (f, s) {
        var o = readForm(f);
        var qsArr = $$('[data-q]', f).map(function (b, i) {
          var g = function (n) { return $('[data-f="' + n + '"]', b).value.trim(); };
          var ok = g('ok').split('\n').map(function (x) { return x.trim(); }).filter(Boolean), or = g('or').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
          return { id: b.dataset.q || 'q' + i + Date.now().toString(36), type: g('type'), text: { kk: g('tk'), ru: g('tr') || g('tk') }, options: ok.map(function (x, j) { return { kk: x, ru: or[j] || x }; }) };
        }).filter(function (q) { return q.text.kk && (q.type === 'text' || q.options.length >= 2); });
        if (!qsArr.length) { toast(L('Кемінде бір сұрақ (таңдаулы сұраққа 2+ нұсқа) қажет', 'Нужен минимум один вопрос (для выбора — 2+ варианта)'), 'err'); return null; }
        return { title: o.title, active: o.active, questions: qsArr, responses: s ? s.responses : [], date: s ? s.date : todayISO() };
      },
      bind: function () {
        $$('.res').forEach(function (b) { b.onclick = function () { modal(Cabinet.surveyResults(DB.find('surveys', b.dataset.id)), { wide: true }); }; });
        $$('.sx').forEach(function (b) { b.onclick = function () { var s = DB.find('surveys', b.dataset.id); exportExcel('saualnama-' + todayISO(), [{ name: 'Survey', head: [L('Күні', 'Дата')].concat(s.questions.map(function (q) { return tr(q.text); })), rows: s.responses.map(function (r) { return [fmtDT(r.date)].concat(s.questions.map(function (q) { var v = r.answers[q.id]; return q.type === 'text' ? (v || '') : (v == null ? '' : tr(q.options[v])); })); }) }]); }; });
      } });
    return c;
  };
  function qRow(q) {
    q = q || { type: 'single', text: {}, options: [] };
    return '<div class="card" style="box-shadow:none;border:1px solid var(--line);margin-bottom:10px;padding:14px" data-q="' + esc(q.id || '') + '"><div class="grid3"><select data-f="type"><option value="single"' + (q.type === 'single' ? ' selected' : '') + '>' + L('Бір нұсқа таңдау', 'Один вариант') + '</option><option value="text"' + (q.type === 'text' ? ' selected' : '') + '>' + L('Еркін жауап', 'Свободный ответ') + '</option></select><input data-f="tk" placeholder="' + L('Сұрақ (қаз)', 'Вопрос (каз)') + '" value="' + esc(q.text.kk || '') + '"><input data-f="tr" placeholder="' + L('Сұрақ (орыс)', 'Вопрос (рус)') + '" value="' + esc(q.text.ru || '') + '"></div><div class="grid2" style="margin-top:8px"><textarea data-f="ok" rows="3" placeholder="' + L('Нұсқалар (қаз), әр жолға біреу', 'Варианты (каз), по одному в строке') + '">' + esc(q.options.map(function (o) { return o.kk; }).join('\n')) + '</textarea><textarea data-f="or" rows="3" placeholder="' + L('Нұсқалар (орыс)', 'Варианты (рус)') + '">' + esc(q.options.map(function (o) { return o.ru; }).join('\n')) + '</textarea></div><button type="button" class="btn btn-xs btn-danger rm-q" style="margin-top:6px">✕ ' + L('Сұрақты өшіру', 'Удалить вопрос') + '</button></div>';
  }

  /* ================= Сайт статистикасы ================= */
  T.stats = function () {
    var v = DB.data.views || {}, days = [], tot = {}, sum = 0;
    for (var i = 29; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = todayISO(d), n = 0; Object.keys(v[k] || {}).forEach(function (p) { n += v[k][p]; tot[p] = (tot[p] || 0) + v[k][p]; }); days.push([k, n]); sum += n; }
    var max = Math.max.apply(null, days.map(function (x) { return x[1]; }).concat([1]));
    var top = Object.entries(tot).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 12);
    var c = DB.data;
    return { html: h2('📈 ' + L('Сайт статистикасы', 'Статистика сайта'), '<button class="btn btn-green btn-sm" id="stx">📗 Excel</button>') +
      '<div class="note small">' + (SERVER_MODE ? L('Қаралымдар барлық құрылғылар бойынша серверде тіркеледі.', 'Сервер учитывает просмотры со всех устройств.') : L('Қаралымдар осы браузерде сақталады.', 'Просмотры сохранены в этом браузере.')) + '</div>' +
      '<div class="kpis"><div class="kpi"><span>' + L('30 күндегі қаралым', 'Просмотров за 30 дней') + '</span><b>' + sum + '</b></div><div class="kpi"><span>' + L('Жаңалықтар', 'Новости') + '</span><b>' + c.news.length + '</b></div><div class="kpi"><span>' + L('Құжаттар', 'Документы') + '</span><b>' + c.documents.length + '</b></div><div class="kpi"><span>' + L('Галерея материалдары', 'Материалы галереи') + '</span><b>' + c.gallery.reduce(function (s, a) { return s + a.items.length; }, 0) + '</b></div><div class="kpi"><span>' + L('Өтініштер', 'Обращения') + '</span><b>' + c.requests.length + '</b></div><div class="kpi"><span>' + L('Пайдаланушылар', 'Пользователи') + '</span><b>' + c.users.length + '</b></div></div>' +
      '<div class="card"><h3>' + L('Күндер бойынша қаралым', 'Просмотры по дням') + '</h3><div style="display:flex;align-items:flex-end;gap:3px;height:160px">' + days.map(function (x) { return '<div title="' + x[0] + ': ' + x[1] + '" style="flex:1;background:linear-gradient(var(--blue),var(--green));border-radius:4px 4px 0 0;height:' + Math.max(2, x[1] * 100 / max) + '%"></div>'; }).join('') + '</div><div class="small muted" style="display:flex;justify-content:space-between"><span>' + days[0][0] + '</span><span>' + days[29][0] + '</span></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>' + L('Ең көп қаралған бөлімдер', 'Популярные разделы') + '</h3><table>' + (top.map(function (t) { return '<tr><td>' + esc(t[0]) + '</td><td><b>' + t[1] + '</b></td></tr>'; }).join('') || '<tr><td class="muted">—</td></tr>') + '</table></div>',
      after: function () { $('#stx').onclick = function () { exportExcel('statistika-' + todayISO(), [{ name: 'Views', head: [L('Күні', 'Дата'), L('Қаралым', 'Просмотры')], rows: days }, { name: 'Pages', head: [L('Бөлім', 'Раздел'), L('Қаралым', 'Просмотры')], rows: top }]); }; } };
  };

  /* ================= Резервтік көшірме ================= */
  T.backup = function () {
    if (SERVER_MODE) return {html: h2(L('Резервтік көшірме', 'Резервная копия')) +
      '<div class="card"><h3>PostgreSQL</h3><p>' + L('Серверде pg_dump арқылы дерекқордың резервтік көшірмесін жасаңыз. Қалпына келтіру үшін pg_restore қолданыңыз. Жүктелген файлдар көшірмеге кіреді.', 'На сервере создайте копию базы через pg_dump. Для восстановления используйте pg_restore. Загруженные файлы входят в копию.') +
      '</p><h3>SQLite</h3><p>' + L('Серверді тоқтатып, private-data папкасын қорғалған дискіге көшіріңіз. Толық қадамдар орнату нұсқаулығында берілген.', 'Остановите сервер и скопируйте папку private-data на защищённый диск. Подробные шаги приведены в инструкции по установке.') + '</p></div>'};

    return { html: h2('💾 ' + L('Резервтік көшірме', 'Резервная копия')) + '<div class="cards c2"><div class="card"><h3>⬇ ' + L('Көшірме жасау', 'Создать копию') + '</h3><p class="small muted">' + L('Барлық деректер мен жүктелген файлдар бір JSON файлға сақталады. Файлды қауіпсіз жерде сақтаңыз — онда балалардың жеке деректері бар.', 'Все данные и загруженные файлы сохраняются в один JSON-файл. Храните его в защищённом месте — в нём есть персональные данные детей.') + '</p><button class="btn btn-primary" id="bk-exp">💾 ' + L('Жүктеп алу', 'Скачать') + '</button><p class="small muted" style="margin-top:8px">' + L('Соңғы көшірме', 'Последняя копия') + ': ' + (localStorage.getItem('bk_last_backup') ? fmtDT(new Date(+localStorage.getItem('bk_last_backup')).toISOString()) : '—') + '</p></div>' +
      '<div class="card"><h3>⬆ ' + L('Көшірмеден қалпына келтіру', 'Восстановить из копии') + '</h3><p class="small muted">' + L('Ағымдағы деректер толығымен ауыстырылады!', 'Текущие данные будут полностью заменены!') + '</p><input type="file" id="bk-file" accept=".json"><button class="btn btn-danger" id="bk-imp" style="margin-top:10px">' + L('Қалпына келтіру', 'Восстановить') + '</button></div>' +
      '<div class="card"><h3>♻️ ' + L('Бастапқы күйге қайтару', 'Сброс к исходному состоянию') + '</h3><p class="small muted">' + L('Барлық енгізілген деректер өшіріледі. Алдымен көшірме жасаңыз.', 'Все внесённые данные будут удалены. Сначала сделайте копию.') + '</p><button class="btn btn-danger" id="bk-reset">' + L('Тазалау', 'Сбросить') + '</button></div></div>',
      after: function () {
        $('#bk-exp').onclick = async function () {
          var files = await Files.all(), out = {};
          for (var k in files) { out[k] = { name: files[k].name, type: files[k].type, data: await blobToB64(files[k].blob) }; }
          downloadBlob(new Blob([JSON.stringify({ app: 'bakyt-portal', version: 1, date: new Date().toISOString(), db: DB.data, files: out })], { type: 'application/json' }), 'bakyt-backup-' + todayISO() + '.json');
          localStorage.setItem('bk_last_backup', Date.now()); DB.audit('backup', 'system', 'export'); await DB.save(); toast(L('Көшірме жасалды', 'Копия создана'), 'ok');
        };
        $('#bk-imp').onclick = function () {
          var f = $('#bk-file').files[0]; if (!f) return toast(L('Файлды таңдаңыз', 'Выберите файл'), 'err');
          if (!confirmBox(L('Ағымдағы деректер ауыстырылады. Жалғастырасыз ба?', 'Текущие данные будут заменены. Продолжить?'))) return;
          var r = new FileReader(); r.onload = async function () {
            try {
              var j = JSON.parse(r.result); if (j.app !== 'bakyt-portal' || !j.db || !j.db.settings) throw new Error('format');
              for (var k in (j.files || {})) { var x = j.files[k]; await Files.putWithId(k, { name: x.name, type: x.type, blob: b64ToBlob(x.data, x.type), date: new Date().toISOString() }); }
              DB.data = j.db; DB.audit('backup', 'system', 'import ' + f.name); await DB.save(); toast(L('Деректер қалпына келтірілді', 'Данные восстановлены'), 'ok'); renderChrome(); route();
            } catch (e) { toast(L('Файл форматы қате', 'Неверный формат файла'), 'err'); }
          }; r.readAsText(f);
        };
        $('#bk-reset').onclick = function () { if (!confirmBox(L('Барлық деректер өшіріледі! Сенімдісіз бе?', 'Все данные будут удалены! Вы уверены?'))) return; localStorage.removeItem(DB.KEY); indexedDB.deleteDatabase('bk_files'); sessionStorage.clear(); location.hash = '#/'; location.reload(); };
      } };
  };
  function blobToB64(b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.readAsDataURL(b); }); }
  function b64ToBlob(b64, type) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: type }); }

  /* Әкімшінің хабарламалар бөлімінде әкімшілікке келген хабарламалар да көрінеді (Cabinet.T.messages) */
})();

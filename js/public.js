/* ===== Ашық (жалпыға қолжетімді) беттер ===== */
var S = function () { return DB.data.settings; };
function pageHead(title, crumbs) {
  return '<section class="page-head"><div class="wrap"><div class="crumbs"><a href="#/">' + L('Басты бет', 'Главная') + '</a>' +
    (crumbs || []).map(function (c) { return ' / ' + (c[1] ? '<a href="' + c[1] + '">' + esc(c[0]) + '</a>' : esc(c[0])); }).join('') +
    '</div><h1>' + esc(title) + '</h1></div></section>';
}
function sideLayout(links, active, content) {
  return '<div class="wrap page"><div class="layout-side"><nav class="side-menu" aria-label="Section">' +
    links.map(function (l) { return '<a href="' + l[0] + '" class="' + (l[0] === active ? 'active' : '') + '">' + l[1] + '</a>'; }).join('') +
    '</nav><div>' + content + '</div></div></div>';
}
function pagesOf(section) { return DB.col('pages').filter(function (p) { return p.section === section; }).sort(function (a, b) { return a.order - b.order; }); }
function groupsSorted() { return DB.col('groups').slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
function publicNews() { return DB.col('news').filter(function (n) { return n.published; }).sort(function (a, b) { return b.date.localeCompare(a.date); }); }
function upcomingEvents(limit, groupId) {
  var t = todayISO();
  return DB.col('events').filter(function (e) { return e.date >= t && (!groupId || !e.groupId || e.groupId === groupId); }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); }).slice(0, limit || 99);
}
function activeAnnouncements(groupIds) {
  var t = todayISO();
  return DB.col('announcements').filter(function (a) {
    if (a.until && a.until < t) return false;
    if (a.audience === 'all') return true;
    return groupIds && groupIds.indexOf(a.audience) >= 0;
  }).sort(function (a, b) { return (b.important ? 1 : 0) - (a.important ? 1 : 0) || b.date.localeCompare(a.date); });
}
function menuFor(date) { return DB.col('menus').find(function (m) { return m.date === date; }); }
function newsCard(n) {
  var img = (n.images || [])[0];
  return '<a class="card news-card reveal" href="#/news/' + n.id + '"><div class="im">' + (img ? imgTag(img, tr(n.title)) : '📰') + '</div><div class="bd"><div class="meta"><span class="badge">' + esc(dict('newsCats', n.category)) + '</span>' + (n.demo ? '<span class="badge red">ДЕМО</span>' : '') + '<span>' + fmtDate(n.date) + '</span></div><h3>' + esc(tr(n.title)) + '</h3><p class="muted small">' + esc(cut(tr(n.body), 110)) + '</p></div></a>';
}
function eventRow(e) {
  var d = parseISO(e.date);
  return '<div class="event"><div class="date-box"><b>' + d.getDate() + '</b><span>' + esc(D.monthsGen[LANG][d.getMonth()].slice(0, 3)) + '</span></div><div><b>' + esc(tr(e.title)) + '</b><div class="small muted">' + (e.time ? '🕐 ' + esc(e.time) + ' ' : '') + (tr(e.place) ? '📍 ' + esc(tr(e.place)) : '') + '</div>' + (tr(e.desc) ? '<div class="small">' + esc(tr(e.desc)) + '</div>' : '') + '</div></div>';
}
function menuBlock(m, compact) {
  if (!m) return emptyBox(L('Бұл күнге мәзір әлі енгізілмеген', 'Меню на этот день ещё не внесено'), '🍽️');
  var mt = S().mealTimes || {};
  return (m.demo ? '<div class="note red small">' + L('Демо-мәзір', 'Демо-меню') + '</div>' : '') + m.meals.map(function (meal) {
    return '<div class="meal"><h4><span>' + esc(dict('meals', meal.type)) + '</span><span class="small muted">' + esc(mt[meal.type] || '') + '</span></h4>' +
      meal.dishes.map(function (d) {
        return '<div class="dish"><span>' + esc(tr(d.name)) + (d.allergens || []).map(function (a) { return '<span class="allergen" title="' + L('Аллерген', 'Аллерген') + '">' + esc(dict('allergens', a)) + '</span>'; }).join('') +
          (!compact && tr(d.composition) ? '<br><span class="small muted">' + L('Құрамы', 'Состав') + ': ' + esc(tr(d.composition)) + '</span>' : '') + '</span><span class="small muted" style="white-space:nowrap">' + esc(d.portion || '') + '</span></div>';
      }).join('') + '</div>';
  }).join('');
}
function annCard(a) {
  return '<div class="ann ' + (a.important ? 'important' : '') + '"><span class="ico">' + (a.important ? '❗' : '📢') + '</span><div><b>' + esc(tr(a.title)) + '</b><div class="small muted">' + fmtDate(a.date) + '</div><div>' + md(tr(a.body)) + '</div></div></div>';
}
function mapFrame() {
  var q = encodeURIComponent(S().mapQuery || 'Актобе');
  return '<iframe class="map" title="Map" loading="lazy" src="https://yandex.kz/map-widget/v1/?text=' + q + '&z=16"></iframe><p class="small"><a href="https://2gis.kz/aktobe/search/' + q + '" target="_blank" rel="noopener">2GIS ↗</a> · <a href="https://yandex.kz/maps/?text=' + q + '" target="_blank" rel="noopener">Яндекс Карты ↗</a></p>';
}
function contactList() {
  var s = S(), li = [];
  li.push(['📍', L('Мекенжай', 'Адрес'), esc(tr(s.address))]);
  if (s.phone) li.push(['📞', L('Телефон', 'Телефон'), '<a href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">' + esc(s.phone) + '</a>']);
  if (s.whatsapp) li.push(['💬', 'WhatsApp', '<a href="https://wa.me/' + esc(s.whatsapp.replace(/\D/g, '')) + '" target="_blank" rel="noopener">' + esc(s.whatsapp) + '</a>']);
  if (s.email) li.push(['✉️', 'E-mail', '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a>']);
  if (s.instagram) li.push(['📷', 'Instagram', '<a href="https://instagram.com/' + esc(s.instagram.replace('@', '')) + '" target="_blank" rel="noopener">' + esc(s.instagram) + '</a>']);
  if (tr(s.workHours)) li.push(['🕗', L('Жұмыс уақыты', 'Режим работы'), esc(tr(s.workHours))]);
  return '<ul class="contact-list">' + li.map(function (x) { return '<li><span class="ico">' + x[0] + '</span><div><div class="small muted">' + x[1] + '</div>' + x[2] + '</div></li>'; }).join('') + '</ul>';
}
function siteUrl() { return S().siteUrl || location.href.split('#')[0]; }

var Pages = {};

/* ---------- Басты бет ---------- */
Pages.home = function () {
  var s = S(), news = publicNews().slice(0, 3), ev = upcomingEvents(4), anns = activeAnnouncements().slice(0, 3);
  var kids = DB.data.publicStats ? DB.data.publicStats.children : null;
  var ped = DB.col('staff').filter(function (x) { return x.cat === 'ped'; }).length;
  var stat = function (ico, val, label, note) { return '<div class="stat reveal"><div class="ico">' + ico + '</div><b>' + (val == null || val === '' ? '—' : esc(val)) + '</b><span>' + label + '</span>' + (note ? '<em>' + note + '</em>' : '') + '</div>'; };
  var notEntered = L('дерек енгізілмеген', 'данные не внесены');
  var vac = s.vacancies != null && s.vacancies !== '' && tr(s.vacanciesSource) ? s.vacancies : null;
  var gal = [];
  DB.col('gallery').forEach(function (a) { a.items.forEach(function (it) { if (it.consent && it.type === 'image') gal.push(it); }); });
  gal = gal.slice(0, 8);
  var d = s.director || {};
  var shortcuts = [
    ['#/groups', '♧', L('Біздің топтар', 'Наши группы')],
    ['#/food', '♨', L('Бүгінгі ас мәзірі', 'Меню на сегодня')],
    ['#/calendar', '▦', L('Іс-шаралар күнтізбесі', 'Календарь событий')],
    ['#/track', '✉', L('Өтініш мәртебесі', 'Статус обращения')]
  ];
  var html =
    '<section class="welcome"><div class="wrap welcome-layout"><div class="welcome-copy"><div class="welcome-orn" aria-hidden="true"></div><h1>' + esc(tr(s.name)) + '</h1><p>' + esc(tr(s.slogan)) +
    '</p><div class="btns"><a class="btn btn-primary" href="#/apply">' + L('Өтініш қалдыру', 'Оставить обращение') + '</a><a class="btn btn-ghost" href="#/about/history">' + L('Біз туралы', 'О нас') + '</a></div></div>' +
    '<figure class="welcome-photo"><span class="sun-rays" aria-hidden="true">☀</span>' + imgTag(s.heroImage || 'assets/img/building-front.jpg', L('Балабақша ғимараты', 'Здание детского сада')).replace('loading="lazy"', 'fetchpriority="high"') +
    '<figcaption><span aria-hidden="true">●</span> ' + esc(tr(s.address)) + '</figcaption></figure></div></section>' +
    '<nav class="wrap shortcuts" aria-label="' + L('Жылдам сілтемелер', 'Быстрые ссылки') + '">' + shortcuts.map(function (link) {
      return '<a href="' + link[0] + '"><span class="shortcut-icon" aria-hidden="true">' + link[1] + '</span><b>' + link[2] + '</b></a>';
    }).join('') + '</nav>' +
    '<div class="wrap"><div class="stats">' +
    stat('🧒', kids, L('Тәрбиеленушілер', 'Воспитанников'), kids == null ? notEntered : '') +
    stat('🏠', DB.col('groups').length, L('Топтар', 'Групп')) +
    stat('👩‍🏫', ped || null, L('Педагогтер', 'Педагогов'), ped ? '' : notEntered) +
    stat('🏫', s.capacity, L('Жобалық қуаты', 'Проектная мощность'), s.capacity ? L('орын', 'мест') : notEntered) +
    (vac == null ? '' : stat('🪑', vac, L('Бос орын', 'Свободных мест'), vac != null ? esc(tr(s.vacanciesSource)) + (s.vacanciesDate ? ', ' + fmtDate(s.vacanciesDate) : '') : L('ресми дерек жоқ', 'нет офиц. данных'))) +
    '</div></div>' +
    '<section class="section"><div class="wrap director reveal">' + (d.photo ? imgTag(d.photo, d.name, 'ph') : '<div class="ph greeting-mark" aria-hidden="true">&ldquo;</div>') +
    '<div><div class="section-title"><h2>' + L('Меңгерушінің құттықтау сөзі', 'Приветственное слово заведующей') + '</h2></div><div class="quote">' + md(tr(d.greeting)) + '</div>' + (d.name ? '<p><b>' + esc(d.name) + '</b><br><span class="muted">' + L('Балабақша меңгерушісі', 'Заведующая детским садом') + '</span></p>' : '') + '</div></div></section>' +
    '<section class="section alt"><div class="wrap"><div class="section-title"><h2>' + L('Миссия, мақсат және құндылықтар', 'Миссия, цель и ценности') + '</h2></div><div class="mvv">' +
    '<div class="card reveal"><div class="ico">🎯</div><h3>' + L('Миссиясы', 'Миссия') + '</h3><p>' + esc(tr(s.mission)) + '</p></div>' +
    '<div class="card reveal"><div class="ico">🌱</div><h3>' + L('Мақсаты', 'Цель') + '</h3><p>' + esc(tr(s.goal)) + '</p></div>' +
    '<div class="card reveal"><div class="ico">💛</div><h3>' + L('Құндылықтар', 'Ценности') + '</h3><ul>' + tr(s.values).split('·').map(function (v) { return '<li>' + esc(v.trim()) + '</li>'; }).join('') + '</ul></div>' +
    '</div></div></section>' +
    '<section class="section"><div class="wrap"><div class="cards c2">' +
    '<div class="card reveal"><div class="section-title"><h2>🍽️ ' + L('Бүгінгі ас мәзірі', 'Меню на сегодня') + '</h2><a href="#/food" class="btn btn-sm">' + L('Апталық мәзір', 'Меню на неделю') + ' →</a></div>' + menuBlock(menuFor(todayISO()), true) + '</div>' +
    '<div class="card reveal"><div class="section-title"><h2>📢 ' + L('Хабарландырулар', 'Объявления') + '</h2><a href="#/announcements" class="btn btn-sm">' + L('Барлығы', 'Все') + ' →</a></div>' + (anns.length ? anns.map(annCard).join('') : emptyBox(L('Белсенді хабарландыру жоқ', 'Нет активных объявлений'), '📭')) + '</div>' +
    '</div></div></section>' +
    '<section class="section alt"><div class="wrap"><div class="section-title"><h2>' + L('Соңғы жаңалықтар', 'Последние новости') + '</h2><a href="#/news" class="btn btn-sm">' + L('Барлық жаңалықтар', 'Все новости') + ' →</a></div>' +
    '<div class="layout-side news-layout"><div class="cards">' + (news.length ? news.map(newsCard).join('') : emptyBox(L('Жаңалықтар әлі жоқ', 'Новостей пока нет'))) + '</div>' +
    '<div class="card reveal"><h3>📅 ' + L('Алдағы іс-шаралар', 'Предстоящие мероприятия') + '</h3>' + (ev.length ? ev.map(eventRow).join('') : '<p class="muted">' + L('Жоспарланған іс-шара жоқ', 'Запланированных мероприятий нет') + '</p>') + '<a href="#/calendar" class="btn btn-sm" style="margin-top:10px">' + L('Күнтізбе', 'Календарь') + ' →</a></div></div></div></section>' +
    '<section class="section"><div class="wrap"><div class="section-title"><h2>📸 ' + L('Фото және бейнегалерея', 'Фото- и видеогалерея') + '</h2><a href="#/gallery" class="btn btn-sm">' + L('Галереяға өту', 'В галерею') + ' →</a></div><div class="gallery" id="home-gal">' +
    gal.map(function (g, i) { return '<button data-i="' + i + '" class="reveal">' + imgTag(g.thumb || g.src, mediaCaption(g, i)) + '</button>'; }).join('') + '</div></div></section>' +
    '<section class="section alt"><div class="wrap"><div class="card reveal" style="background:linear-gradient(120deg,var(--orange-l),var(--yellow-l));display:flex;gap:20px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div><h2 style="margin:0">✉️ ' + L('Басшылыққа өтініш жолдау', 'Обращение к руководству') + '</h2><p class="muted" style="margin:6px 0 0">' + L('Өтінішіңізге тіркеу нөмірі беріледі, оның мәртебесін онлайн бақылай аласыз.', 'Обращению присваивается регистрационный номер, статус можно отслеживать онлайн.') + '</p></div><div class="btns"><a class="btn btn-orange" href="#/apply?type=application">' + L('Өтініш жолдау', 'Отправить обращение') + '</a><a class="btn btn-primary" href="#/apply?type=appointment">' + L('Қабылдауға жазылу', 'Записаться на приём') + '</a><a class="btn" href="#/track">' + L('Мәртебесін тексеру', 'Проверить статус') + '</a></div></div></div></section>' +
    '<section class="section"><div class="wrap"><div class="section-title"><h2>📍 ' + L('Байланыс және мекенжай', 'Контакты и адрес') + '</h2></div><div class="cards c2"><div class="card">' + contactList() + '</div><div>' + mapFrame() + '</div></div></div></section>';
  return { title: tr(s.name), html: html, after: function () {
    $$('#home-gal button').forEach(function (b) { b.onclick = function () { lightbox(gal.map(function (g, i) { return { src: g.src, type: 'image', cap: mediaCaption(g, i) }; }), +b.dataset.i); }; });
  } };
};

/* ---------- Ақпараттық беттер (Балабақша туралы / Білім беру / Ата-аналарға) ---------- */
function infoSection(section, slug, title, base, extra) {
  var list = pagesOf(section), p = list.find(function (x) { return x.slug === slug; }) || list[0];
  var links = list.map(function (x) { return [base + x.slug, (x.icon || '') + ' ' + esc(tr(x.title))]; }).concat(extra || []);
  return { title: p ? tr(p.title) : title, html: pageHead(p ? tr(p.title) : title, [[title, base + (list[0] ? list[0].slug : '')]]) +
    sideLayout(links, p ? base + p.slug : '', p ? '<article class="prose">' + md(tr(p.body)) + '<p class="small muted" style="margin-top:20px">' + L('Жаңартылған', 'Обновлено') + ': ' + fmtDate((p.updatedAt || DB.data.createdAt).slice(0, 10)) + '</p></article>' : emptyBox('—')) };
}
Pages.about = function (slug) {
  return infoSection('about', slug, L('Балабақша туралы', 'О детском саде'), '#/about/', [['#/staff', '👩‍🏫 ' + L('Басшылық және педагогтер', 'Руководство и педагоги')], ['#/achievements', '🏆 ' + L('Біздің жетістіктер', 'Наши достижения')]]);
};
Pages.edu = function (slug) {
  return infoSection('edu', slug, L('Білім беру және тәрбие', 'Образование и воспитание'), '#/edu/', [['#/library', '📚 ' + L('Әдістемелік қор', 'Методический фонд')]]);
};
Pages.parents = function (slug) {
  return infoSection('parents', slug, L('Ата-аналарға', 'Родителям'), '#/parents/', [
    ['#/faq', '❓ ' + L('Жиі қойылатын сұрақтар', 'Частые вопросы')], ['#/apply', '✍️ ' + L('Өтініш / сұрақ қалдыру', 'Заявка / вопрос')],
    ['#/track', '🔎 ' + L('Өтініш мәртебесі', 'Статус заявки')], ['#/surveys', '📊 ' + L('Сауалнамалар', 'Анкеты')], ['#/announcements', '📢 ' + L('Хабарландыру тақтасы', 'Доска объявлений')]]);
};

/* ---------- Қызметкерлер ---------- */
Pages.staff = function () {
  var cat = qs().cat || 'all', list = DB.col('staff').slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  var cats = ['admin', 'ped', 'support'];
  var shown = cat === 'all' ? cats : [cat];
  var html = pageHead(L('Басшылық және педагогтер', 'Руководство и педагоги'), [[L('Балабақша туралы', 'О детском саде'), '#/about/history']]) + '<div class="wrap page"><div class="tabs">' +
    [['all', L('Барлығы', 'Все')]].concat(cats.map(function (c) { return [c, dict('staffCats', c)]; })).map(function (t) { return '<a href="#/staff?cat=' + t[0] + '" class="' + (cat === t[0] ? 'on' : '') + '">' + esc(t[1]) + '</a>'; }).join('') + '</div>';
  var any = false;
  shown.forEach(function (c) {
    var arr = list.filter(function (x) { return x.cat === c; }); if (!arr.length) return; any = true;
    html += '<h2 style="margin-top:10px">' + esc(dict('staffCats', c)) + '</h2><div class="cards" style="margin-bottom:30px">' + arr.map(function (p) {
      var row = function (k, v) { return tr(v) || (typeof v === 'string' && v) ? '<dt>' + k + '</dt><dd>' + esc(tr(v)) + '</dd>' : ''; };
      return '<div class="card staff-card reveal">' + (p.photo ? imgTag(p.photo, p.name, 'ph') : '<div class="ph">👤</div>') + '<h3 style="margin:0">' + esc(p.name) + (p.demo ? ' <span class="badge red">ДЕМО</span>' : '') + '</h3><div class="badge green">' + esc(tr(p.position)) + '</div><dl>' +
        row(L('Білімі', 'Образование'), p.education) + row(L('Біліктілік санаты', 'Квалификационная категория'), p.category) +
        (p.experience ? '<dt>' + L('Еңбек өтілі', 'Стаж') + '</dt><dd>' + esc(p.experience) + ' ' + L('жыл', 'лет') + '</dd>' : '') +
        row(L('Жетістіктері', 'Достижения'), p.achievements) + row(L('Марапаттары', 'Награды'), p.awards) + row(L('Қабылдау уақыты', 'Часы приёма'), p.reception) + '</dl></div>';
    }).join('') + '</div>';
  });
  if (!any) html += emptyBox(L('Қызметкерлер туралы ақпаратты әкімші енгізеді', 'Информацию о сотрудниках вносит администратор'), '👩‍🏫');
  return { title: L('Басшылық және педагогтер', 'Руководство и педагоги'), html: html + '</div>' };
};

/* ---------- Топтар ---------- */
Pages.groups = function () {
  var html = pageHead(L('Біздің топтар', 'Наши группы')) + '<div class="wrap page"><div class="cards">' + groupsSorted().map(function (g) {
  
    var groupColor = /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : '#76a68a';
    var image = g.image ? imgTag(g.image, tr(g.name)) : '<span aria-hidden="true" class="group-symbol">' + esc(g.emoji) + '</span>';
    return '<a class="card group-card reveal" href="#/group/' + encodeURIComponent(g.slug) + '" style="--c:' + groupColor + '"><div class="im">' + image + '</div><div class="bd"><span class="emoji">' + esc(g.emoji) + '</span><h3>' + esc(tr(g.name)) + '</h3><span class="badge yellow">' + esc(tr(g.age)) + '</span><p class="small muted" style="margin-top:8px">' + esc(cut(tr(g.directions), 100)) + '</p></div></a>';
  }).join('') + '</div></div>';
  return { title: L('Біздің топтар', 'Наши группы'), html: html };
};
Pages.group = function (slug) {
  var g = DB.col('groups').find(function (x) { return x.slug === slug; });
  if (!g) return Pages.notFound();
  var staffT = DB.col('staff').filter(function (s) { return (s.groupIds || []).indexOf(g.id) >= 0; });
  var news = publicNews().filter(function (n) { return n.groupId === g.id; }).slice(0, 6);
  var ev = upcomingEvents(5, g.id).filter(function (e) { return e.groupId === g.id; });
  var links = groupsSorted().map(function (x) { return ['#/group/' + x.slug, esc(x.emoji + ' ' + tr(x.short))]; });
  var c = '<div class="prose"><div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-bottom:16px"><span style="font-size:3rem">' + esc(g.emoji) + '</span><div><h2 style="margin:0">' + esc(tr(g.name)) + '</h2><span class="badge yellow">' + L('Жасы', 'Возраст') + ': ' + esc(tr(g.age)) + '</span></div></div>' +
    (g.image ? imgTag(g.image, tr(g.name)) : '') +
    '<h2>👩‍🏫 ' + L('Тәрбиешілер', 'Воспитатели') + '</h2>' + (staffT.length ? '<ul>' + staffT.map(function (s) { return '<li><b>' + esc(s.name) + '</b> — ' + esc(tr(s.position)) + (tr(s.category) ? ', ' + esc(tr(s.category)) : '') + '</li>'; }).join('') + '</ul>' : '<p class="muted">' + L('Тәрбиешілер туралы ақпарат «Қызметкерлер» бөлімінде толтырылады.', 'Информация о воспитателях заполняется в разделе «Сотрудники».') + '</p>') +
    '<h2>🕗 ' + L('Күн тәртібі', 'Режим дня') + '</h2><div class="table-wrap"><table><tr><th>' + L('Уақыты', 'Время') + '</th><th>' + L('Режимдік сәттер', 'Режимные моменты') + '</th></tr>' + (g.daily || []).map(function (r) { return '<tr><td style="white-space:nowrap"><b>' + esc(r.time) + '</b></td><td>' + esc(tr(r.act)) + '</td></tr>'; }).join('') + '</table></div>' +
    '<h2>📅 ' + L('Ұйымдастырылған іс-әрекеттер кестесі', 'Расписание организованной деятельности') + '</h2><div class="table-wrap"><table><tr><th>' + L('Күн', 'День') + '</th><th>' + L('Іс-әрекеттер', 'Занятия') + '</th></tr>' + (g.weekly || []).map(function (r) { return '<tr><td><b>' + esc(D.dowsFull[LANG][r.day]) + '</b></td><td>' + esc(tr(r.items)) + '</td></tr>'; }).join('') + '</table></div>' +
    '<h2>🧩 ' + L('Ойындар мен дамытушы іс-әрекеттер', 'Игры и развивающая деятельность') + '</h2>' + md(tr(g.games)) +
    '<h2>🧭 ' + L('Оқу-тәрбие жұмысының бағыттары', 'Направления воспитательно-образовательной работы') + '</h2>' + md(tr(g.directions)) +
    '<h2>💡 ' + L('Ата-аналарға ұсыныстар', 'Рекомендации родителям') + '</h2>' + md(tr(g.recommendations)) +
    '<h2>📅 ' + L('Топтың іс-шаралары', 'Мероприятия группы') + '</h2>' + (ev.length ? ev.map(eventRow).join('') : '<p class="muted">—</p>') +
    '<p class="note blue small">🔒 ' + L('Балалардың жеке деректері ашық бетте жарияланбайды.', 'Персональные данные детей на открытой странице не публикуются.') + '</p></div>' +
    '<h2 style="margin-top:26px">📰 ' + L('Топ жаңалықтары', 'Новости группы') + '</h2>' + (news.length ? '<div class="cards">' + news.map(newsCard).join('') + '</div>' : emptyBox(L('Топ жаңалықтары әлі жоқ', 'Новостей группы пока нет')));
  return { title: tr(g.name), html: pageHead(tr(g.name), [[L('Біздің топтар', 'Наши группы'), '#/groups']]) + sideLayout(links, '#/group/' + g.slug, c) };
};

/* ---------- Тамақтану ---------- */
Pages.food = function () {
  var q = qs(), tab = q.tab || 'today', date = q.date || todayISO(), s = S();
  var ws = weekStart(parseISO(date)), html = '';
  var tabs = [['today', L('Бүгінгі мәзір', 'Меню на сегодня')], ['week', L('Апталық мәзір', 'Меню на неделю')], ['archive', L('Мәзір мұрағаты', 'Архив меню')], ['info', L('Тамақтану уақыты', 'Время питания')]];
  html += '<div class="tabs no-print">' + tabs.map(function (t) { return '<a href="#/food?tab=' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') + '</div>';
  var allergenBar = '<div class="toolbar no-print"><label style="margin:0">' + L('Аллергенді белгілеу', 'Отметить аллерген') + ':</label><select id="alg"><option value="">—</option>' + Object.keys(D.allergens).map(function (a) { return '<option value="' + a + '">' + esc(dict('allergens', a)) + '</option>'; }).join('') + '</select></div>';
  if (tab === 'today') {
    html += allergenBar + '<div class="card"><h2>' + fmtDate(todayISO()) + ', ' + esc(D.dowsFull[LANG][dowIdx(new Date())]) + '</h2>' + menuBlock(menuFor(todayISO())) + '</div>';
  } else if (tab === 'week' || tab === 'archive') {
    var prev = new Date(ws); prev.setDate(prev.getDate() - 7); var next = new Date(ws); next.setDate(next.getDate() + 7);
    html += '<div class="toolbar no-print"><a class="btn btn-sm" href="#/food?tab=' + tab + '&date=' + todayISO(prev) + '">← ' + L('Алдыңғы апта', 'Пред. неделя') + '</a><b>' + fmtDate(todayISO(ws)) + ' — ' + fmtDate(todayISO(new Date(ws.getTime() + 4 * 864e5))) + '</b><a class="btn btn-sm" href="#/food?tab=' + tab + '&date=' + todayISO(next) + '">' + L('Келесі апта', 'След. неделя') + ' →</a>' +
      (tab === 'archive' ? '<input type="date" id="arch-date" value="' + date + '" style="width:auto">' : '') + '<button class="btn btn-sm btn-yellow" id="print-week">🖨 PDF</button></div>' + allergenBar;
    var days = '';
    for (var i = 0; i < 5; i++) { var dd = new Date(ws); dd.setDate(dd.getDate() + i); days += '<div class="card"><h3>' + esc(D.dowsFull[LANG][i]) + ' · <span class="muted">' + fmtDate(todayISO(dd)) + '</span></h3>' + menuBlock(menuFor(todayISO(dd))) + '</div>'; }
    html += '<div class="cards" id="week-menu">' + days + '</div>';
    if (tab === 'archive') {
      var dates = DB.col('menus').map(function (m) { return m.date; }).sort().reverse();
      html += '<h3 style="margin-top:24px">' + L('Мұрағаттағы күндер', 'Даты в архиве') + ' (' + dates.length + ')</h3><div class="btns">' + dates.slice(0, 60).map(function (d) { return '<a class="btn btn-xs" href="#/food?tab=archive&date=' + d + '">' + d + '</a>'; }).join('') + '</div>';
    }
  } else {
    var mt = s.mealTimes || {};
    html += '<div class="cards c2"><div class="card"><h3>🕗 ' + L('Тамақтану уақыты', 'Время приёма пищи') + '</h3><table>' + Object.keys(D.meals).map(function (k) { return '<tr><td>' + esc(dict('meals', k)) + '</td><td><b>' + esc(mt[k] || '—') + '</b></td></tr>'; }).join('') + '</table></div>' +
      '<div class="card"><h3>📄 ' + L('Перспективалық мәзір', 'Перспективное меню') + '</h3>' + (s.perspectiveMenu ? '<p>' + L('Бекітілген перспективалық мәзірді жүктеп алыңыз.', 'Скачайте утверждённое перспективное меню.') + '</p><button class="btn btn-primary" id="dl-persp">⬇ PDF</button>' : '<p class="muted">' + L('Перспективалық мәзір файлын әкімші жүктейді.', 'Файл перспективного меню загружает администратор.') + '</p>') +
      '<h3 style="margin-top:20px">⚠️ ' + L('Аллергендер туралы', 'Об аллергенах') + '</h3><p class="small">' + L('Мәзірде әр тағамның аллергендері қызыл белгімен көрсетіледі. Балаңыздың тамақ аллергиясы болса, медбикеге жазбаша хабарлаңыз.', 'Аллергены каждого блюда отмечены красным. Если у ребёнка пищевая аллергия, письменно сообщите медсестре.') + '</p></div></div>';
  }
  html += '<div class="card" style="margin-top:24px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap"><div><b>💬 ' + L('Тамақтану сапасы туралы пікір', 'Отзыв о качестве питания') + '</b><div class="small muted">' + L('Ұсынысыңыз тіркеліп, әкімшілікке жіберіледі.', 'Ваше предложение будет зарегистрировано и передано администрации.') + '</div></div><a class="btn btn-green" href="#/apply?type=food">' + L('Ұсыныс қалдыру', 'Оставить предложение') + '</a></div>';
  return { title: L('Тамақтану', 'Питание'), html: pageHead(L('Тамақтану', 'Питание')) + '<div class="wrap page">' + html + '</div>', after: function () {
    var alg = $('#alg'); if (alg) alg.onchange = function () { var n = dict('allergens', alg.value); $$('.dish').forEach(function (d) { var hit = alg.value && $$('.allergen', d).some(function (a) { return a.textContent === n; }); d.style.background = hit ? '#FDE3E3' : ''; d.style.fontWeight = hit ? '800' : ''; }); };
    var ad = $('#arch-date'); if (ad) ad.onchange = function () { location.hash = '#/food?tab=archive&date=' + ad.value; };
    var pw = $('#print-week'); if (pw) pw.onclick = function () { printDoc(L('Апталық ас мәзірі', 'Меню на неделю') + ' ' + fmtDate(todayISO(ws)), $('#week-menu').innerHTML); };
    var dp = $('#dl-persp'); if (dp) dp.onclick = function () { downloadFile(s.perspectiveMenu, 'perspektivalyk-menu.pdf'); };
  } };
};

/* ---------- Жаңалықтар ---------- */
Pages.news = function (id) {
  if (id) return Pages.newsItem(id);
  var q = qs(), all = publicNews(), years = Array.from(new Set(all.map(function (n) { return n.date.slice(0, 4); })));
  var list = all.filter(function (n) {
    return (!q.y || n.date.slice(0, 4) === q.y) && (!q.m || +n.date.slice(5, 7) === +q.m) && (!q.c || n.category === q.c) &&
      (!q.q || (tr(n.title) + ' ' + tr(n.body)).toLowerCase().indexOf(q.q.toLowerCase()) >= 0);
  });
  var page = +(q.p || 1), per = 9, pages = Math.max(1, Math.ceil(list.length / per));
  var sel = function (name, opts, v) { return '<select name="' + name + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
  var html = pageHead(L('Жаңалықтар', 'Новости')) + '<div class="wrap page"><form class="toolbar card" id="nf" style="padding:14px">' +
    sel('y', [['', L('Барлық жыл', 'Все годы')]].concat(years.map(function (y) { return [y, y]; })), q.y) +
    sel('m', [['', L('Барлық ай', 'Все месяцы')]].concat(D.months[LANG].map(function (m, i) { return [i + 1, m]; })), q.m) +
    sel('c', [['', L('Барлық санат', 'Все категории')]].concat(Object.keys(D.newsCats).map(function (k) { return [k, dict('newsCats', k)]; })), q.c) +
    '<input name="q" placeholder="' + L('Тақырып бойынша іздеу', 'Поиск по теме') + '" value="' + esc(q.q || '') + '" style="flex:1;min-width:160px"><button class="btn btn-primary btn-sm">' + L('Сүзу', 'Фильтр') + '</button><a href="#/calendar" class="btn btn-sm">📅 ' + L('Күнтізбе', 'Календарь') + '</a></form>' +
    (list.length ? '<div class="cards">' + list.slice((page - 1) * per, page * per).map(newsCard).join('') + '</div>' : emptyBox(L('Сүзгіге сай жаңалық табылмады', 'Новости по фильтру не найдены'))) +
    (pages > 1 ? '<div class="btns" style="margin-top:20px;justify-content:center">' + Array.from({ length: pages }, function (_, i) { var p = Object.assign({}, q, { p: i + 1 }); return '<a class="btn btn-sm ' + (i + 1 === page ? 'btn-primary' : '') + '" href="#/news?' + Object.keys(p).map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&') + '">' + (i + 1) + '</a>'; }).join('') + '</div>' : '') + '</div>';
  return { title: L('Жаңалықтар', 'Новости'), html: html, after: function () {
    $('#nf').onsubmit = function (e) { e.preventDefault(); var o = readForm(e.target); location.hash = '#/news?' + Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); };
  } };
};
Pages.newsItem = function (id) {
  var n = DB.find('news', id); if (!n || !n.published) return Pages.notFound();
  var g = n.groupId ? DB.find('groups', n.groupId) : null, imgs = n.images || [];
  var html = pageHead(tr(n.title), [[L('Жаңалықтар', 'Новости'), '#/news']]) + '<div class="wrap page"><article class="prose"><div class="meta toolbar"><span class="badge">' + esc(dict('newsCats', n.category)) + '</span>' + (g ? '<a class="badge green" href="#/group/' + g.slug + '">' + esc(tr(g.short)) + '</a>' : '') + '<span class="muted">📅 ' + fmtDate(n.date) + '</span></div>' +
    (imgs[0] ? '<button class="nimg" data-i="0" style="border:0;padding:0;background:none;cursor:zoom-in;width:100%">' + imgTag(imgs[0], tr(n.title)) + '</button>' : '') + md(tr(n.body)) +
    (imgs.length > 1 ? '<h2>📸 ' + L('Фотосуреттер', 'Фотографии') + '</h2><div class="gallery">' + imgs.map(function (im, i) { return '<button class="nimg" data-i="' + i + '">' + imgTag(im, '') + '</button>'; }).join('') + '</div>' : '') +
    (n.video ? '<h2>🎬 ' + L('Бейне', 'Видео') + '</h2><button class="btn btn-primary" id="nvid">▶ ' + L('Бейнені көру', 'Смотреть видео') + '</button>' : '') +
    ((n.docs || []).length ? '<h2>📎 ' + L('Қатысты құжаттар', 'Связанные документы') + '</h2><ul>' + n.docs.map(function (d) { return '<li><a href="#" class="ndoc" data-f="' + esc(d.fileId) + '" data-n="' + esc(d.name) + '">' + esc(d.name) + '</a></li>'; }).join('') + '</ul>' : '') +
    '<p style="margin-top:24px"><a class="btn btn-sm" href="#/news">← ' + L('Барлық жаңалықтар', 'Все новости') + '</a></p></article></div>';
  return { title: tr(n.title), html: html, after: function () {
    $$('.nimg').forEach(function (b) { b.onclick = function () { lightbox(imgs.map(function (s) { return { src: s, type: 'image' }; }), +b.dataset.i); }; });
    var v = $('#nvid'); if (v) v.onclick = function () { lightbox([{ src: n.video, type: 'video' }], 0); };
    $$('.ndoc').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); downloadFile(a.dataset.f, a.dataset.n); }; });
  } };
};

/* ---------- Күнтізбе ---------- */
Pages.calendar = function () {
  var q = qs(), base = q.m ? parseISO(q.m + '-01') : new Date(); base.setDate(1);
  var y = base.getFullYear(), m = base.getMonth(), start = weekStart(base), sel = q.d || todayISO();
  var evs = DB.col('events').filter(function (e) { return !e.groupId; }), news = publicNews();
  var prev = new Date(y, m - 1, 1), next = new Date(y, m + 1, 1), cells = '';
  for (var i = 0; i < 42; i++) {
    var d = new Date(start); d.setDate(d.getDate() + i); var iso = todayISO(d);
    var de = evs.filter(function (e) { return e.date === iso; }), dn = news.filter(function (n) { return n.date === iso; });
    cells += '<a href="#/calendar?m=' + todayISO(base).slice(0, 7) + '&d=' + iso + '" class="cal-day ' + (d.getMonth() !== m ? 'other ' : '') + (iso === todayISO() ? 'today ' : '') + (iso === sel ? 'sel' : '') + '" style="text-decoration:none;color:inherit"><span class="n">' + d.getDate() + '</span>' +
      de.map(function (e) { return '<span class="ev">' + esc(tr(e.title)) + '</span>'; }).join('') + dn.map(function (n) { return '<span class="ev news">📰 ' + esc(tr(n.title)) + '</span>'; }).join('') + '</a>';
    if (i >= 34 && d.getMonth() !== m && dowIdx(d) === 6) break;
  }
  var dayEv = evs.filter(function (e) { return e.date === sel; }), dayNews = news.filter(function (n) { return n.date === sel; });
  var html = pageHead(L('Іс-шаралар күнтізбесі', 'Календарь мероприятий'), [[L('Жаңалықтар', 'Новости'), '#/news']]) + '<div class="wrap page"><div class="layout-side news-layout"><div class="cal"><div class="cal-head"><a class="btn btn-sm" href="#/calendar?m=' + todayISO(prev).slice(0, 7) + '">‹</a><h2 style="margin:0">' + D.months[LANG][m] + ' ' + y + '</h2><a class="btn btn-sm" href="#/calendar?m=' + todayISO(next).slice(0, 7) + '">›</a></div><div class="cal-grid">' +
    D.dows[LANG].map(function (w) { return '<div class="cal-dow">' + w + '</div>'; }).join('') + cells + '</div></div>' +
    '<div class="card"><h3>' + fmtDate(sel) + '</h3>' + (dayEv.length || dayNews.length ? dayEv.map(eventRow).join('') + dayNews.map(function (n) { return '<p>📰 <a href="#/news/' + n.id + '">' + esc(tr(n.title)) + '</a></p>'; }).join('') : '<p class="muted">' + L('Бұл күні іс-шара жоқ', 'В этот день мероприятий нет') + '</p>') +
    '<h3 style="margin-top:20px">' + L('Алдағы іс-шаралар', 'Предстоящие') + '</h3>' + (upcomingEvents(5).filter(function (e) { return !e.groupId; }).map(eventRow).join('') || '<p class="muted">—</p>') + '</div></div></div>';
  return { title: L('Күнтізбе', 'Календарь'), html: html };
};

/* ---------- Хабарландыру тақтасы ---------- */
Pages.announcements = function () {
  var a = activeAnnouncements();
  return { title: L('Хабарландырулар', 'Объявления'), html: pageHead(L('Электрондық хабарландыру тақтасы', 'Электронная доска объявлений'), [[L('Ата-аналарға', 'Родителям'), '#/parents/admission']]) + '<div class="wrap page" style="max-width:900px">' + (a.length ? a.map(annCard).join('') : emptyBox(L('Белсенді хабарландыру жоқ', 'Нет активных объявлений'), '📭')) + '</div>' };
};

/* ---------- Галерея ---------- */
function mediaCaption(item, index) {
  var captions = {
    'building-front': ['Балабақша ғимараты', 'Здание детского сада'],
    'building-side': ['Балабақша ауласы', 'Территория детского сада'],
    'entrance': ['Негізгі кіреберіс', 'Центральный вход'],
    'hall-entrance': ['Кіреберіс бөлмесі', 'Входной холл'],
    'foyer': ['Балабақша фойесі', 'Фойе детского сада'],
    'corridor': ['Балабақша дәлізі', 'Коридор детского сада'],
    'corridor-2': ['Киім шкафтары орналасқан дәліз', 'Коридор со шкафчиками'],
    'locker-room': ['Шешінетін бөлме', 'Раздевальная комната'],
    'locker-room-2': ['Балалардың киім шкафтары', 'Шкафчики для одежды'],
    'group-room': ['Топ бөлмесі', 'Групповая комната'],
    'group-room-2': ['Ойын және оқу аймағы', 'Зона для занятий и игр'],
    'alphabet-wall': ['Әліппе қабырғасы', 'Стена с алфавитом'],
    'karlygash-corner': ['«Қарлығаш» тобының бұрышы', 'Уголок группы «Қарлығаш»']
  };
  var key = (item.src || '').match(/^assets\/img\/([a-z0-9-]+)\.jpg$/);
  return tr(item.cap || '') || (key && captions[key[1]] ? L.apply(null, captions[key[1]]) : L('Материал', 'Материал') + ' ' + (index + 1));
}
function albumPublicItems(a) { return (a.items || []).filter(function (it) { return it.consent; }); }
Pages.gallery = function (id) {
  if (id) {
    var a = DB.find('gallery', id); if (!a) return Pages.notFound();
    var items = albumPublicItems(a);
    return { title: tr(a.title), html: pageHead(tr(a.title), [[L('Галерея', 'Галерея'), '#/gallery']]) + '<div class="wrap page"><p><span class="badge">' + esc(dict('albumCats', a.category)) + '</span> <span class="muted">' + fmtDate(a.date) + '</span></p>' + (items.length ? '<div class="gallery">' + items.map(function (it, i) { return '<button data-i="' + i + '">' + (it.type === 'video' ? '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:3rem">🎬</div>' : imgTag(it.thumb || it.src, mediaCaption(it, i))) + '</button>'; }).join('') + '</div>' : emptyBox(L('Альбомда жариялауға рұқсат етілген материал жоқ', 'В альбоме нет материалов, разрешённых к публикации'))) + '</div>',
      after: function () { $$('.gallery button').forEach(function (b) { b.onclick = function () { lightbox(items.map(function (it, i) { return { src: it.src, type: it.type, cap: mediaCaption(it, i) }; }), +b.dataset.i); }; }); } };
  }
  var c = qs().c || '', albums = DB.col('gallery').filter(function (a) { return (!c || a.category === c) && albumPublicItems(a).length; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
  var html = pageHead(L('Фото және бейнегалерея', 'Фото- и видеогалерея')) + '<div class="wrap page"><div class="tabs"><a href="#/gallery" class="' + (!c ? 'on' : '') + '">' + L('Барлығы', 'Все') + '</a>' + Object.keys(D.albumCats).map(function (k) { return '<a href="#/gallery?c=' + k + '" class="' + (c === k ? 'on' : '') + '">' + esc(dict('albumCats', k)) + '</a>'; }).join('') + '</div>' +
    (albums.length ? '<div class="cards">' + albums.map(function (a) { var it = albumPublicItems(a), cov = it.find(function (x) { return x.type === 'image'; }); return '<a class="card album reveal" href="#/gallery/' + a.id + '"><div class="cover">' + (cov ? imgTag(cov.thumb || cov.src, '') : '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:3rem">🎬</div>') + '</div><h3>' + esc(tr(a.title)) + '</h3><div class="small muted">' + esc(dict('albumCats', a.category)) + ' · ' + it.length + ' ' + L('материал', 'материалов') + '</div></a>'; }).join('') + '</div>' : emptyBox(L('Бұл санатта альбом жоқ', 'В этой категории нет альбомов'), '📷')) +
    '<p class="note blue small" style="margin-top:20px">🔒 ' + L('Балалардың фото және бейнематериалдары тек ата-ананың келісімі болған жағдайда және жеке деректерді қорғау талаптары сақталып жарияланады.', 'Фото и видео детей публикуются только с согласия родителей и с соблюдением требований о защите персональных данных.') + '</p></div>';
  return { title: L('Галерея', 'Галерея'), html: html };
};

/* ---------- Құжаттар ---------- */
function docExt(d) { if (d.url && !d.fileId) return L('сілтеме', 'ссылка'); var m = (d.fileName || '').match(/\.(\w+)$/); return m ? m[1].toUpperCase() : 'FILE'; }
Pages.documents = function () {
  var c = qs().c || '', docs = DB.col('documents');
  var cats = Object.keys(D.docCats).filter(function (k) { return docs.some(function (d) { return d.category === k; }); });
  var html = pageHead(L('Құжаттар', 'Документы')) + '<div class="wrap page"><div class="tabs"><a href="#/documents" class="' + (!c ? 'on' : '') + '">' + L('Барлығы', 'Все') + '</a>' + cats.map(function (k) { return '<a href="#/documents?c=' + k + '" class="' + (c === k ? 'on' : '') + '">' + esc(dict('docCats', k)) + '</a>'; }).join('') + '</div>';
  (c ? [c] : cats).forEach(function (k) {
    var arr = docs.filter(function (d) { return d.category === k; }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    html += '<h2 style="margin-top:14px">' + esc(dict('docCats', k)) + '</h2>' + arr.map(function (d) {
      var ext = docExt(d);
      return '<div class="list-row"><div><span class="badge ' + (ext === 'PDF' ? 'red' : /DOC/.test(ext) ? 'blue' : 'gray') + '">' + esc(ext) + '</span> <span class="t">' + esc(tr(d.title)) + '</span><div class="small muted">' + fmtDate(d.date) + '</div></div><div class="btns">' +
        (d.fileId ? '<button class="btn btn-sm btn-primary dl" data-f="' + esc(d.fileId) + '" data-n="' + esc(d.fileName) + '">⬇ ' + L('Жүктеу', 'Скачать') + '</button>' : '') +
        (d.url ? '<a class="btn btn-sm" href="' + esc(safeUrl(d.url)) + '" target="_blank" rel="noopener">' + L('Ашу', 'Открыть') + ' ↗</a>' : '') + '</div></div>';
    }).join('');
  });
  if (!cats.length) html += emptyBox(L('Құжаттар әлі жүктелмеген', 'Документы ещё не загружены'), '📂');
  html += '<p class="note blue small" style="margin-top:20px">' + L('Ресми құжаттар PDF және Word (DOC/DOCX) форматтарында жүктеледі. Ата-аналарға арналған өтініш үлгілерін Word форматында жүктеп, толтыруға болады.', 'Официальные документы доступны в форматах PDF и Word (DOC/DOCX). Образцы заявлений для родителей можно скачать в Word и заполнить.') + '</p></div>';
  return { title: L('Құжаттар', 'Документы'), html: html, after: function () { $$('.dl').forEach(function (b) { b.onclick = function () { downloadFile(b.dataset.f, b.dataset.n); }; }); } };
};

/* ---------- Жетістіктер ---------- */
Pages.achievements = function () {
  var all = DB.col('achievements'), years = Array.from(new Set(all.map(function (a) { return String(a.year); }))).sort().reverse(), y = qs().y || '';
  var list = all.filter(function (a) { return !y || String(a.year) === y; });
  var html = pageHead(L('Біздің жетістіктер', 'Наши достижения'), [[L('Балабақша туралы', 'О детском саде'), '#/about/history']]) + '<div class="wrap page"><div class="tabs"><a href="#/achievements" class="' + (!y ? 'on' : '') + '">' + L('Барлық жылдар', 'Все годы') + '</a>' + years.map(function (x) { return '<a href="#/achievements?y=' + x + '" class="' + (y === x ? 'on' : '') + '">' + x + '</a>'; }).join('') + '</div>';
  Object.keys(D.achCats).forEach(function (k) {
    var arr = list.filter(function (a) { return a.category === k; }); if (!arr.length) return;
    html += '<h2>' + esc(dict('achCats', k)) + '</h2><div class="cards" style="margin-bottom:26px">' + arr.map(function (a) { return '<div class="card reveal">' + (a.image ? imgTag(a.image, '', '') : '<div style="font-size:2.4rem">🏆</div>') + '<span class="badge yellow">' + esc(a.year) + '</span>' + (a.demo ? ' <span class="badge red">ДЕМО</span>' : '') + '<h3 style="margin-top:8px">' + esc(tr(a.title)) + '</h3><p class="small muted">' + esc(tr(a.desc)) + '</p></div>'; }).join('') + '</div>';
  });
  if (!list.length) html += emptyBox(L('Жетістіктер туралы ақпаратты әкімші енгізеді', 'Информацию о достижениях вносит администратор'), '🏆');
  return { title: L('Біздің жетістіктер', 'Наши достижения'), html: html + '</div>' };
};

/* ---------- Электрондық кітапхана / әдістемелік қор ---------- */
Pages.library = function () {
  var q = qs(), dir = q.dir || '', eduPages = pagesOf('edu');
  var list = DB.col('library').filter(function (x) { return x.public && (!dir || x.dir === dir) && (!q.q || (tr(x.title) + tr(x.desc)).toLowerCase().indexOf(q.q.toLowerCase()) >= 0); }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
  var html = pageHead(L('Электрондық кітапхана және әдістемелік қор', 'Электронная библиотека и методический фонд'), [[L('Білім беру', 'Образование'), '#/edu/physical']]) + '<div class="wrap page"><form class="toolbar card" id="lf" style="padding:14px"><select name="dir"><option value="">' + L('Барлық бағыттар', 'Все направления') + '</option><option value="parents"' + (dir === 'parents' ? ' selected' : '') + '>' + L('Ата-аналарға', 'Для родителей') + '</option>' + eduPages.map(function (p) { return '<option value="' + p.slug + '"' + (dir === p.slug ? ' selected' : '') + '>' + esc(tr(p.title)) + '</option>'; }).join('') + '</select><input name="q" value="' + esc(q.q || '') + '" placeholder="' + L('Іздеу', 'Поиск') + '" style="flex:1"><button class="btn btn-primary btn-sm">' + L('Іздеу', 'Найти') + '</button></form>' +
    (list.length ? list.map(function (x) {
      var dp = eduPages.find(function (p) { return p.slug === x.dir; });
      return '<div class="list-row"><div><div class="t">📘 ' + esc(tr(x.title)) + '</div><div class="small muted">' + (dp ? esc(tr(dp.title)) : x.dir === 'parents' ? L('Ата-аналарға', 'Для родителей') : '') + ' · ' + fmtDate(x.date) + (x.authorName ? ' · ' + esc(x.authorName) : '') + '</div><div class="small">' + esc(tr(x.desc)) + '</div></div><div class="btns">' + (x.fileId ? '<button class="btn btn-sm btn-primary dl" data-f="' + esc(x.fileId) + '" data-n="' + esc(x.fileName) + '">⬇ ' + L('Жүктеу', 'Скачать') + '</button>' : '') + (x.url ? '<a class="btn btn-sm" target="_blank" rel="noopener" href="' + esc(safeUrl(x.url)) + '">' + L('Ашу', 'Открыть') + ' ↗</a>' : '') + '</div></div>';
    }).join('') : emptyBox(L('Материалдар әлі жарияланбаған', 'Материалы ещё не опубликованы'), '📚')) + '</div>';
  return { title: L('Әдістемелік қор', 'Методический фонд'), html: html, after: function () {
    $('#lf').onsubmit = function (e) { e.preventDefault(); var o = readForm(e.target); location.hash = '#/library?dir=' + encodeURIComponent(o.dir) + '&q=' + encodeURIComponent(o.q); };
    $$('.dl').forEach(function (b) { b.onclick = function () { downloadFile(b.dataset.f, b.dataset.n); }; });
  } };
};

/* ---------- Жиі қойылатын сұрақтар ---------- */
Pages.faq = function () {
  var f = DB.col('faq').slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  return { title: L('Жиі қойылатын сұрақтар', 'Частые вопросы'), html: pageHead(L('Ата-аналарға арналған сұрақ-жауап орталығы', 'Центр вопросов и ответов для родителей'), [[L('Ата-аналарға', 'Родителям'), '#/parents/admission']]) + '<div class="wrap page" style="max-width:900px">' +
    f.map(function (x) { return '<details class="card" style="margin-bottom:10px"><summary style="cursor:pointer;font-weight:800">❓ ' + esc(tr(x.q)) + '</summary><div style="margin-top:10px">' + md(tr(x.a)) + '</div></details>'; }).join('') +
    '<div class="card" style="margin-top:20px;text-align:center"><h3>' + L('Сұрағыңызға жауап таппадыңыз ба?', 'Не нашли ответ на свой вопрос?') + '</h3><a class="btn btn-orange" href="#/apply?type=question">' + L('Сұрақ қою', 'Задать вопрос') + '</a></div></div>' };
};

/* ---------- Өтініш / сұрақ / жазылу ---------- */
Pages.apply = function () {
  var q = qs(), type = q.type || 'application', u = Auth.user();
  var types = ['application', 'question', 'appointment', 'admission', 'suggestion', 'complaint', 'food'];
  var slots = DB.col('slots').filter(function (s) { return s.date >= todayISO() && !s.takenBy; }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
  var html = pageHead(L('Онлайн өтініш', 'Онлайн-обращение'), [[L('Ата-аналарға', 'Родителям'), '#/parents/admission']]) + '<div class="wrap page" style="max-width:820px"><form class="card" id="apply-form" novalidate>' +
    '<p class="muted">' + L('Өтініш жіберілгеннен кейін сізге тіркеу нөмірі беріледі. Сол нөмір арқылы өтініштің мәртебесін бақылай аласыз.', 'После отправки вы получите регистрационный номер, по которому можно отслеживать статус обращения.') + '</p>' +
    fld('type', L('Өтініш түрі', 'Тип обращения'), type, { type: 'select', options: types.map(function (t) { return [t, dict('reqTypes', t)]; }), req: true }) +
    '<div class="grid2">' + fld('name', L('Аты-жөніңіз', 'Ваше ФИО'), u ? u.name : '', { req: true, attrs: ' maxlength="100" autocomplete="name"' }) + fld('phone', L('Телефон', 'Телефон'), '', { type: 'tel', req: true, ph: '+7 7__ ___ __ __', attrs: ' autocomplete="tel"' }) + '</div>' +
    fld('email', 'E-mail', '', { type: 'email', attrs: ' autocomplete="email"' }) +
    '<div id="appt-box" class="' + (type === 'appointment' ? '' : 'hidden') + '">' + (slots.length ? fld('slot', L('Қабылдау уақытын таңдаңыз', 'Выберите время приёма'), '', { type: 'select', options: [['', '—']].concat(slots.map(function (s) { return [s.id, fmtDate(s.date) + ', ' + s.time]; })) }) :
      '<div class="note small">' + L('Қазір бос қабылдау уақыты жарияланбаған. Қалаған күн мен уақытты көрсетіңіз — әкімші сізге хабарласады.', 'Свободное время приёма пока не опубликовано. Укажите желаемые дату и время — администратор свяжется с вами.') + '</div><div class="grid2">' + fld('prefDate', L('Қалаған күн', 'Желаемая дата'), '', { type: 'date', attrs: ' min="' + todayISO() + '"' }) + fld('prefTime', L('Қалаған уақыт', 'Желаемое время'), '', { type: 'time' }) + '</div>') + '</div>' +
    '<div id="child-box" class="' + (type === 'admission' ? '' : 'hidden') + '"><div class="grid2">' + fld('childAge', L('Баланың жасы', 'Возраст ребёнка'), '', { type: 'number', attrs: ' min="1" max="7"' }) + fld('egovNum', L('egov.kz кезек нөмірі (бар болса)', 'Номер очереди egov.kz (если есть)'), '') + '</div></div>' +
    fld('text', L('Өтініштің мәтіні', 'Текст обращения'), '', { type: 'textarea', req: true, rows: 6, max: 3000 }) +
    '<input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">' +
    fld('agree', L('Дербес деректерімді өтінішті қарау мақсатында өңдеуге келісемін («Дербес деректер және оларды қорғау туралы» ҚР Заңы).', 'Согласен(-на) на обработку моих персональных данных для рассмотрения обращения (Закон РК «О персональных данных и их защите»).'), false, { type: 'checkbox', req: true }) +
    '<button class="btn btn-orange" type="submit">📨 ' + L('Жіберу', 'Отправить') + '</button></form></div>';
  return { title: L('Онлайн өтініш', 'Онлайн-обращение'), html: html, after: function () {
    var f = $('#apply-form');
    f.type.onchange = function () { $('#appt-box').classList.toggle('hidden', f.type.value !== 'appointment'); $('#child-box').classList.toggle('hidden', f.type.value !== 'admission'); };
    f.onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(f);
      if (o.website) return; // бот
      if (!o.name || o.name.length < 3) return toast(L('Аты-жөніңізді енгізіңіз', 'Введите ФИО'), 'err');
      if (!validPhone(o.phone)) return toast(L('Телефон нөмірі дұрыс емес', 'Неверный номер телефона'), 'err');
      if (!validEmail(o.email)) return toast(L('E-mail дұрыс емес', 'Неверный e-mail'), 'err');
      if (!o.text || o.text.length < 10) return toast(L('Өтініш мәтіні тым қысқа', 'Текст обращения слишком короткий'), 'err');
      if (!o.agree) return toast(L('Дербес деректерді өңдеуге келісім қажет', 'Необходимо согласие на обработку данных'), 'err');
      var last = +localStorage.getItem('bk_last_req') || 0;
      if (Date.now() - last < 60000) return toast(L('Келесі өтінішті 1 минуттан кейін жіберіңіз', 'Следующее обращение можно отправить через 1 минуту'), 'err');
      var extra = '';
      if (o.type === 'appointment') {
        if (o.slot) { var sl = DB.find('slots', o.slot); if (!sl || sl.takenBy) return toast(L('Бұл уақыт бос емес', 'Это время уже занято'), 'err'); extra = fmtDate(sl.date) + ', ' + sl.time; }
        else if (o.prefDate) extra = fmtDate(o.prefDate) + (o.prefTime ? ', ' + o.prefTime : '');
      }
      var r = await DB.add('requests', { num: DB.nextNumber(), type: o.type, name: o.name, phone: o.phone, email: o.email, text: o.text, slotId: o.type === 'appointment' && o.slot || '', appointment: extra, childAge: String(o.childAge || ''), egovNum: o.egovNum || '', date: new Date().toISOString(), status: 'new', history: [{ date: new Date().toISOString(), status: 'new', note: '' }], response: '', userId: u ? u.id : '', readByAdmin: false }, false);
      if (!SERVER_MODE && o.type === 'appointment' && o.slot) await DB.update('slots', o.slot, { takenBy: r.id }, false);
      DB.audit('create', 'requests', r.num); await DB.save();
      localStorage.setItem('bk_last_req', Date.now());
      var mine = JSON.parse((SERVER_MODE ? sessionStorage : localStorage).getItem('bk_my_reqs') || '[]'); mine.unshift(r.num); (SERVER_MODE ? sessionStorage : localStorage).setItem('bk_my_reqs', JSON.stringify(mine.slice(0, 20)));
      modal('<div class="center"><div style="font-size:3rem">✅</div><h2>' + L('Өтінішіңіз тіркелді!', 'Ваше обращение зарегистрировано!') + '</h2><p>' + L('Тіркеу нөмірі', 'Регистрационный номер') + ':</p><p style="font-size:2rem;font-weight:900;color:var(--blue-d);letter-spacing:1px">' + esc(r.num) + '</p>' + (extra ? '<p>' + L('Қабылдау', 'Приём') + ': <b>' + esc(extra) + '</b></p>' : '') + '<p class="small muted">' + L('Нөмірді сақтап қойыңыз. Мәртебені тексеру үшін нөмір мен телефонның соңғы 4 саны қажет.', 'Сохраните номер. Для проверки статуса нужны номер и последние 4 цифры телефона.') + '</p><div class="btns" style="justify-content:center"><a class="btn btn-primary" href="#/track?n=' + encodeURIComponent(r.num) + '">' + L('Мәртебені бақылау', 'Отслеживать статус') + '</a></div></div>');
      f.reset(); f.type.onchange();
    };
  } };
};

/* ---------- Өтініш мәртебесі ---------- */
Pages.track = function () {
  var q = qs(), mine = JSON.parse((SERVER_MODE ? sessionStorage : localStorage).getItem('bk_my_reqs') || '[]');
  var html = pageHead(L('Өтініш мәртебесін тексеру', 'Проверка статуса обращения'), [[L('Ата-аналарға', 'Родителям'), '#/parents/admission']]) + '<div class="wrap page" style="max-width:760px"><form class="card" id="tf"><div class="grid2">' + fld('num', L('Тіркеу нөмірі', 'Регистрационный номер'), q.n || '', { req: true, ph: 'BK-2026-0001' }) + fld('ph', L('Телефонның соңғы 4 саны', 'Последние 4 цифры телефона'), '', { req: true, attrs: ' maxlength="4" inputmode="numeric" pattern="\\d{4}"' }) + '</div><button class="btn btn-primary">' + L('Тексеру', 'Проверить') + '</button>' +
    (mine.length ? '<p class="small muted" style="margin-top:12px">' + L('Осы құрылғыдан жіберілген өтініштер', 'Обращения, отправленные с этого устройства') + ': ' + mine.map(function (n) { return '<a href="#/track?n=' + encodeURIComponent(n) + '">' + esc(n) + '</a>'; }).join(', ') + '</p>' : '') + '</form><div id="tres" style="margin-top:20px"></div></div>';
  return { title: L('Өтініш мәртебесі', 'Статус обращения'), html: html, after: function () {
    $('#tf').onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(e.target), num = o.num.toUpperCase();
      var r = SERVER_MODE ? (await PortalAPI.request('track',{num:num,phone:o.ph})).record : DB.col('requests').find(function (x) { return x.num === num && x.phone.replace(/\D/g, '').slice(-4) === o.ph; });
      if (!r) { $('#tres').innerHTML = emptyBox(L('Өтініш табылмады. Нөмір мен телефонды тексеріңіз.', 'Обращение не найдено. Проверьте номер и телефон.'), '🔎'); return; }
      $('#tres').innerHTML = '<div class="card"><div class="toolbar"><h3 style="margin:0">' + esc(r.num) + '</h3>' + statusBadge(r.status) + '<span class="badge gray">' + esc(dict('reqTypes', r.type)) + '</span></div><p class="small muted">' + L('Жіберілген күні', 'Дата подачи') + ': ' + fmtDT(r.date) + '</p>' + (r.appointment ? '<p>📅 ' + L('Қабылдау', 'Приём') + ': <b>' + esc(r.appointment) + '</b></p>' : '') +
        '<h4>' + L('Өңдеу тарихы', 'История обработки') + '</h4><ul class="timeline">' + (r.history || []).map(function (h) { return '<li><b>' + esc(dict('reqStatus', h.status)) + '</b> — ' + fmtDT(h.date) + (h.note ? '<br><span class="small">' + esc(h.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>' +
        (r.response ? '<div class="note blue"><b>' + L('Жауап', 'Ответ') + ':</b><br>' + esc(r.response).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
    };
    if (q.n && $('#tf').ph.value) $('#tf').requestSubmit();
  } };
};

/* ---------- Сауалнамалар ---------- */
Pages.surveys = function (id) {
  var list = DB.col('surveys').filter(function (s) { return s.active; });
  if (id) {
    var s = DB.find('surveys', id); if (!s || !s.active) return Pages.notFound();
    var done = JSON.parse(localStorage.getItem('bk_surveys') || '[]').indexOf(s.id) >= 0;
    var html = pageHead(tr(s.title), [[L('Сауалнамалар', 'Анкеты'), '#/surveys']]) + '<div class="wrap page" style="max-width:780px">' + (done ? '<div class="card center"><div style="font-size:3rem">💛</div><h3>' + L('Сіз бұл сауалнамаға жауап бердіңіз. Рақмет!', 'Вы уже ответили на эту анкету. Спасибо!') + '</h3></div>' :
      '<form class="card" id="svf">' + s.questions.map(function (qq, i) {
        return '<div class="field"><label>' + (i + 1) + '. ' + esc(tr(qq.text)) + '</label>' + (qq.type === 'text' ? '<textarea name="' + qq.id + '" rows="3" maxlength="1000"></textarea>' :
          qq.options.map(function (op, j) { return '<label class="check" style="font-weight:600"><input type="radio" name="' + qq.id + '" value="' + j + '" required> ' + esc(tr(op)) + '</label>'; }).join('')) + '</div>';
      }).join('') + '<p class="small muted">' + L('Сауалнама анонимді.', 'Анкета анонимная.') + '</p><button class="btn btn-green">' + L('Жіберу', 'Отправить') + '</button></form>') + '</div>';
    return { title: tr(s.title), html: html, after: function () {
      var f = $('#svf'); if (!f) return;
      f.onsubmit = async function (e) {
        e.preventDefault(); var ans = {};
        s.questions.forEach(function (qq) { if (qq.type === 'text') ans[qq.id] = f[qq.id].value.trim(); else { var c = $('input[name="' + qq.id + '"]:checked', f); ans[qq.id] = c ? +c.value : null; } });
        if (SERVER_MODE) await PortalAPI.request('vote', {id:s.id,answers:ans});
        else { s.responses.push({ date: new Date().toISOString(), answers: ans }); await DB.save(); }
        var d = JSON.parse(localStorage.getItem('bk_surveys') || '[]'); d.push(s.id); localStorage.setItem('bk_surveys', JSON.stringify(d));
        toast(L('Рақмет! Жауабыңыз қабылданды.', 'Спасибо! Ваш ответ принят.'), 'ok'); route();
      };
    } };
  }
  return { title: L('Сауалнамалар', 'Анкеты'), html: pageHead(L('Ата-аналар сауалнамасы', 'Анкетирование родителей'), [[L('Ата-аналарға', 'Родителям'), '#/parents/admission']]) + '<div class="wrap page" style="max-width:820px">' + (list.length ? list.map(function (s) { return '<a class="list-row" style="text-decoration:none;color:inherit" href="#/survey/' + s.id + '"><div><div class="t">📊 ' + esc(tr(s.title)) + '</div><div class="small muted">' + s.questions.length + ' ' + L('сұрақ', 'вопросов') + '</div></div><span class="btn btn-sm btn-green">' + L('Қатысу', 'Участвовать') + '</span></a>'; }).join('') : emptyBox(L('Қазір белсенді сауалнама жоқ', 'Сейчас нет активных анкет'), '📊')) + '</div>' };
};

/* ---------- Іздеу ---------- */
Pages.search = function () {
  var q = (qs().q || '').trim(), ql = q.toLowerCase(), res = [];
  function hit() { for (var i = 0; i < arguments.length; i++) { var v = arguments[i]; var s = typeof v === 'object' && v ? (v.kk || '') + ' ' + (v.ru || '') : String(v || ''); if (s.toLowerCase().indexOf(ql) >= 0) return true; } return false; }
  if (ql.length >= 2) {
    var secName = { about: L('Балабақша туралы', 'О детском саде'), edu: L('Білім беру', 'Образование'), parents: L('Ата-аналарға', 'Родителям') };
    var secUrl = { about: '#/about/', edu: '#/edu/', parents: '#/parents/' };
    DB.col('pages').forEach(function (p) { if (hit(p.title, p.body)) res.push([secName[p.section], tr(p.title), secUrl[p.section] + p.slug, cut(tr(p.body), 140)]); });
    publicNews().forEach(function (n) { if (hit(n.title, n.body)) res.push([L('Жаңалық', 'Новость'), tr(n.title), '#/news/' + n.id, fmtDate(n.date)]); });
    DB.col('events').forEach(function (e) { if (!e.groupId && hit(e.title, e.desc)) res.push([L('Іс-шара', 'Мероприятие'), tr(e.title), '#/calendar?m=' + e.date.slice(0, 7) + '&d=' + e.date, fmtDate(e.date)]); });
    DB.col('groups').forEach(function (g) { if (hit(g.name, g.directions, g.games)) res.push([L('Топ', 'Группа'), tr(g.name), '#/group/' + g.slug, tr(g.age)]); });
    DB.col('staff').forEach(function (s) { if (hit(s.name, s.position)) res.push([L('Қызметкер', 'Сотрудник'), s.name, '#/staff', tr(s.position)]); });
    DB.col('documents').forEach(function (d) { if (hit(d.title)) res.push([L('Құжат', 'Документ'), tr(d.title), '#/documents?c=' + d.category, dict('docCats', d.category)]); });
    DB.col('faq').forEach(function (f) { if (hit(f.q, f.a)) res.push(['FAQ', tr(f.q), '#/faq', cut(tr(f.a), 120)]); });
    DB.col('library').forEach(function (x) { if (x.public && hit(x.title, x.desc)) res.push([L('Әдістемелік қор', 'Метод. фонд'), tr(x.title), '#/library', tr(x.desc)]); });
    activeAnnouncements().forEach(function (a) { if (hit(a.title, a.body)) res.push([L('Хабарландыру', 'Объявление'), tr(a.title), '#/announcements', fmtDate(a.date)]); });
    DB.col('menus').forEach(function (m) { if (m.meals.some(function (ml) { return ml.dishes.some(function (d) { return hit(d.name); }); })) res.push([L('Мәзір', 'Меню'), fmtDate(m.date), '#/food?tab=archive&date=' + m.date, '']); });
  }
  var html = pageHead(L('Сайт бойынша іздеу', 'Поиск по сайту')) + '<div class="wrap page" style="max-width:900px"><form class="toolbar" id="sf"><input name="q" value="' + esc(q) + '" style="flex:1" placeholder="' + L('Не іздейсіз?', 'Что ищете?') + '"><button class="btn btn-primary">🔍</button></form>' +
    (ql.length < 2 ? '<p class="muted">' + L('Кемінде 2 таңба енгізіңіз.', 'Введите минимум 2 символа.') + '</p>' : '<p class="muted">' + L('Табылды', 'Найдено') + ': <b>' + res.length + '</b></p>' + (res.length ? res.slice(0, 80).map(function (r) { return '<a class="list-row" style="text-decoration:none;color:inherit" href="' + r[2] + '"><div><span class="badge">' + esc(r[0]) + '</span> <span class="t">' + esc(r[1]) + '</span><div class="small muted">' + esc(r[3]) + '</div></div><span>→</span></a>'; }).join('') : emptyBox(L('Ештеңе табылмады', 'Ничего не найдено'), '🔎'))) + '</div>';
  return { title: L('Іздеу', 'Поиск'), html: html, after: function () { $('#sf').onsubmit = function (e) { e.preventDefault(); location.hash = '#/search?q=' + encodeURIComponent(e.target.q.value); }; } };
};

/* ---------- Байланыс ---------- */
Pages.contacts = function () {
  var html = pageHead(L('Байланыс', 'Контакты')) + '<div class="wrap page"><div class="cards c2"><div class="card"><h2>' + esc(tr(S().name)) + '</h2>' + contactList() +
    '<div class="btns" style="margin-top:16px"><a class="btn btn-orange" href="#/apply">✍️ ' + L('Кері байланыс', 'Обратная связь') + '</a><a class="btn btn-primary" href="#/apply?type=appointment">📅 ' + L('Меңгерушінің қабылдауына жазылу', 'Запись на приём к заведующей') + '</a></div>' +
    '<h3 style="margin-top:22px">📱 ' + L('QR-код арқылы сайтқа кіру', 'Вход на сайт по QR-коду') + '</h3><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div id="qr-big"></div><div><p class="small muted">' + L('Телефон камерасымен сканерлеңіз. QR-кодты басып шығарып, балабақшаның кіреберісіне іліп қоюға болады.', 'Отсканируйте камерой телефона. QR-код можно распечатать и разместить у входа.') + '</p><button class="btn btn-sm" id="qr-print">🖨 ' + L('Басып шығару', 'Распечатать') + '</button></div></div></div><div>' + mapFrame() + '</div></div></div>';
  return { title: L('Байланыс', 'Контакты'), html: html, after: function () {
    try { $('#qr-big').innerHTML = QR.svg(siteUrl(), 180); } catch (e) { $('#qr-big').textContent = '—'; }
    $('#qr-print').onclick = function () { printDoc(tr(S().name), '<div style="text-align:center">' + QR.svg(siteUrl(), 360) + '<p style="font-size:20px">' + esc(siteUrl()) + '</p></div>'); };
  } };
};

Pages.notFound = function () { return { title: '404', html: pageHead('404') + '<div class="wrap page">' + emptyBox(L('Бет табылмады', 'Страница не найдена'), '🧭') + '<p class="center"><a class="btn btn-primary" href="#/">' + L('Басты бетке', 'На главную') + '</a></p></div>' }; };

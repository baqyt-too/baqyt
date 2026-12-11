/* ===== Маршрутизатор, тақырып, навигация ===== */
function navItems() {
  var about = pagesOf('about'), edu = pagesOf('edu'), par = pagesOf('parents');
  return [
    ['#/', L('Басты бет', 'Главная')],
    ['#/about/' + (about[0] ? about[0].slug : ''), L('Балабақша туралы', 'О детском саде'), about.map(function (p) { return ['#/about/' + p.slug, tr(p.title)]; }).concat([['#/staff', L('Басшылық және педагогтер', 'Руководство и педагоги')], ['#/achievements', L('Біздің жетістіктер', 'Наши достижения')], ['#/documents', L('Құжаттар', 'Документы')]])],
    ['#/groups', L('Топтар', 'Группы'), groupsSorted().map(function (g) { return ['#/group/' + g.slug, g.emoji + ' ' + tr(g.name)]; })],
    ['#/food', L('Тамақтану', 'Питание')],
    ['#/edu/' + (edu[0] ? edu[0].slug : ''), L('Білім беру', 'Образование'), edu.map(function (p) { return ['#/edu/' + p.slug, tr(p.title)]; }).concat([['#/library', L('Электрондық кітапхана', 'Электронная библиотека')]])],
    ['#/parents/' + (par[0] ? par[0].slug : ''), L('Ата-аналарға', 'Родителям'), par.map(function (p) { return ['#/parents/' + p.slug, tr(p.title)]; }).concat([['#/faq', L('Сұрақ-жауап', 'Вопрос-ответ')], ['#/apply', L('Өтініш қалдыру', 'Оставить заявку')], ['#/track', L('Өтініш мәртебесі', 'Статус заявки')], ['#/surveys', L('Сауалнама', 'Анкетирование')], ['#/announcements', L('Хабарландырулар', 'Объявления')]])],
    ['#/news', L('Жаңалықтар', 'Новости'), [['#/news', L('Жаңалықтар', 'Новости')], ['#/calendar', L('Іс-шаралар күнтізбесі', 'Календарь мероприятий')], ['#/announcements', L('Хабарландырулар', 'Объявления')]]],
    ['#/gallery', L('Галерея', 'Галерея')],
    ['#/documents', L('Құжаттар', 'Документы')],
    ['#/contacts', L('Байланыс', 'Контакты')]
  ];
}
function renderChrome() {
  var s = DB.data.settings, u = Auth.user();
  document.documentElement.lang = LANG === 'ru' ? 'ru' : 'kk';
  $('#font-inc').setAttribute('aria-label',L('Қаріпті үлкейту','Увеличить шрифт'));
  $('#font-dec').setAttribute('aria-label',L('Қаріпті кішірейту','Уменьшить шрифт'));
  $('#burger').setAttribute('aria-label',L('Мәзір','Меню'));
  $('#search-input').setAttribute('aria-label',L('Сайттан іздеу','Поиск по сайту'));
  $('#search-form button').setAttribute('aria-label',L('Іздеу','Искать'));
  $('.skip').textContent = L('Негізгі мазмұнға өту','Перейти к содержанию');
  if (!SERVER_MODE) {
    let note = document.getElementById('offline-notice');
    if (!note) {
      note = document.createElement('div'); note.id = 'offline-notice';
      note.className = 'note center'; document.body.prepend(note);
    }
    note.textContent = L('Офлайн үлгі. Өзгерістер осы браузерде сақталады. Нақты өтініш жіберу және жеке кабинет үшін портал серверін іске қосыңыз.', 'Автономный прототип. Изменения сохраняются в этом браузере. Для подачи обращений и работы с личным кабинетом запустите сервер портала.');
  }
  $('#brand').innerHTML = imgTag(s.logo || 'assets/logo.svg', 'logo', 'keep') + '<span><b>' + esc(tr(s.name)) + '</b><small>' + esc(tr(s.slogan)) + '</small></span>';
  hydrate($('#brand'));
  $('#tb-address').textContent = '📍 ' + tr(s.address);
  $('#tb-phone').innerHTML = s.phone ? '📞 <a style="color:#fff" href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">' + esc(s.phone) + '</a>' : '';
  $('#search-input').placeholder = L('Сайттан іздеу…', 'Поиск по сайту…');
  $('#cab-link').textContent = u ? '👤 ' + L('Кабинет', 'Кабинет') : '🔐 ' + L('Кіру', 'Войти');
  $('#lowvision').textContent = '👁 ' + L('Нашар көретіндерге', 'Для слабовидящих');
  $$('.lang button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === LANG); });
  $('#nav').innerHTML = '<ul>' + navItems().map(function (n) {
    return '<li><a href="' + n[0] + '" data-nav="' + n[0] + '">' + esc(n[1]) + (n[2] ? ' ▾' : '') + '</a>' + (n[2] ? '<ul class="sub">' + n[2].map(function (c) { return '<li><a href="' + c[0] + '">' + esc(c[1]) + '</a></li>'; }).join('') + '</ul>' : '') + '</li>';
  }).join('') + '</ul>';
  var qrHtml = ''; try { qrHtml = QR.svg(siteUrl(), 134); } catch (e) { }
  $('#footer').innerHTML = '<div><h4>' + esc(tr(s.name)) + '</h4>' + contactList().replace(/contact-list/, 'contact-list" style="color:#D8E6F2') + '</div>' +
    '<div><h4>' + L('Бөлімдер', 'Разделы') + '</h4><ul>' + [['#/about/history', L('Балабақша туралы', 'О детском саде')], ['#/groups', L('Топтар', 'Группы')], ['#/food', L('Тамақтану', 'Питание')], ['#/edu/physical', L('Білім беру', 'Образование')], ['#/news', L('Жаңалықтар', 'Новости')], ['#/gallery', L('Галерея', 'Галерея')], ['#/documents', L('Құжаттар', 'Документы')]].map(function (l) { return '<li><a href="' + l[0] + '">' + l[1] + '</a></li>'; }).join('') + '</ul></div>' +
    '<div><h4>' + L('Ата-аналарға', 'Родителям') + '</h4><ul>' + [['#/parents/admission', L('Қабылдау тәртібі', 'Порядок приёма')], ['#/apply', L('Онлайн өтініш', 'Онлайн-заявка')], ['#/apply?type=appointment', L('Қабылдауға жазылу', 'Запись на приём')], ['#/track', L('Өтініш мәртебесі', 'Статус заявки')], ['#/surveys', L('Сауалнама', 'Анкета')], ['#/faq', L('Сұрақ-жауап', 'Вопрос-ответ')]].map(function (l) { return '<li><a href="' + l[0] + '">' + l[1] + '</a></li>'; }).join('') + '</ul></div>' +
    '<div><h4>QR</h4><div class="qr">' + qrHtml + '</div></div>';
  $('.footer .copy') && $('.footer .copy').remove();
  var cp = document.createElement('div'); cp.className = 'copy';
  cp.innerHTML = '© ' + new Date().getFullYear() + ' ' + esc(tr(s.name)) + ' · ' + L('Барлық құқықтар қорғалған', 'Все права защищены') + ' · <a href="#/documents?c=legal" style="color:#9FB6CA">' + L('Дербес деректерді қорғау', 'Защита персональных данных') + '</a>';
  $('.footer').appendChild(cp);
}

function route() {
  var raw = (location.hash || '#/').slice(1).split('?')[0], seg = raw.split('/').filter(Boolean), r = seg[0] || '', res;
  Auth.touch();
  try {
    if (DB.data.readOnly && ['login','cabinet','apply','track','survey'].includes(r)) {
      res = {title:L('Қызмет уақытша қолжетімсіз','Сервис временно недоступен'),html:'<div class="wrap page"><div class="card"><h1>'+L('Қызмет уақытша қолжетімсіз','Сервис временно недоступен')+'</h1><p>'+L('Балабақшамен байланысу үшін байланыс бөлімін ашыңыз.','Для связи с детским садом откройте страницу контактов.')+'</p><a class="btn btn-primary" href="#/contacts">'+L('Байланыс','Контакты')+'</a></div></div>'};
    } else switch (r) {
      case '': res = Pages.home(); break;
      case 'about': res = Pages.about(seg[1]); break;
      case 'staff': res = Pages.staff(); break;
      case 'achievements': res = Pages.achievements(); break;
      case 'groups': res = Pages.groups(); break;
      case 'group': res = Pages.group(seg[1]); break;
      case 'food': res = Pages.food(); break;
      case 'edu': res = Pages.edu(seg[1]); break;
      case 'library': res = Pages.library(); break;
      case 'parents': res = Pages.parents(seg[1]); break;
      case 'faq': res = Pages.faq(); break;
      case 'apply': res = Pages.apply(); break;
      case 'track': res = Pages.track(); break;
      case 'surveys': res = Pages.surveys(); break;
      case 'survey': res = Pages.surveys(seg[1]); break;
      case 'announcements': res = Pages.announcements(); break;
      case 'news': res = Pages.news(seg[1]); break;
      case 'calendar': res = Pages.calendar(); break;
      case 'gallery': res = Pages.gallery(seg[1]); break;
      case 'documents': res = Pages.documents(); break;
      case 'contacts': res = Pages.contacts(); break;
      case 'search': res = Pages.search(); break;
      case 'login': res = Pages.login(); break;
      case 'cabinet': res = Cabinet.render(seg[1], seg[2]); break;
      default: res = Pages.notFound();
    }
  } catch (e) { console.error(e); res = { title: 'Error', html: '<div class="wrap page">' + emptyBox(L('Бетті көрсету кезінде қате орын алды', 'Ошибка при отображении страницы') + ': ' + esc(e.message), '⚠️') + '</div>' }; }
  var main = $('#main');
  main.innerHTML = res.html;
  document.title = (res.title ? res.title + ' — ' : '') + tr(DB.data.settings.name);
  $$('#nav a[data-nav]').forEach(function (a) { var h = a.getAttribute('data-nav'); a.classList.toggle('active', h === '#/' ? r === '' : ('#/' + raw).indexOf(h.split('/').slice(0, 2).join('/')) === 0 && h !== '#/'); });
  hydrate(main); reveal(main);
  if (res.after) try { Promise.resolve(res.after()).catch(showError); } catch (e) { console.error(e); }
  $('#nav').classList.remove('open');
  if (!DB.data.readOnly && r !== 'cabinet') DB.trackView('/' + r);
}

/* ---------- Кіру беті ---------- */
Pages.login = function () {
  if (Auth.user()) { setTimeout(function () { location.hash = '#/cabinet'; }); return { html: '' }; }
  var html = pageHead(L('Жеке кабинетке кіру', 'Вход в личный кабинет')) + '<div class="wrap page"><div class="login-box"><form class="card" id="lf" autocomplete="on"><div class="center" style="font-size:3rem">🔐</div>' +
    fld('login', L('Логин', 'Логин'), '', { req: true, attrs: ' autocomplete="username" autocapitalize="off"' }) + fld('pass', L('Құпиясөз', 'Пароль'), '', { type: 'password', req: true, attrs: ' autocomplete="current-password"' }) +
    '<button class="btn btn-primary" style="width:100%;justify-content:center">' + L('Кіру', 'Войти') + '</button>' +
    '<p class="small muted" style="margin-top:14px">' + L('Логин мен бастапқы құпиясөзді әкімшіден алыңыз. Алғаш кіргенде құпиясөзді ауыстырыңыз.', 'Логин и первоначальный пароль выдаёт администратор. При первом входе смените пароль.') + '</p></form>' +
    '<div class="note small">' + L('Рөлдер: Әкімші · Меңгеруші · Тәрбиеші · Ата-ана. Әр рөл тек өзіне рұқсат етілген деректерді көреді.', 'Роли: Администратор · Заведующая · Воспитатель · Родитель. Каждая роль видит только разрешённые ей данные.') + '</div></div></div>';
  return { title: L('Кіру', 'Вход'), html: html, after: function () {
    $('#lf').onsubmit = async function (e) {
      e.preventDefault(); var o = readForm(e.target), r = await Auth.login(o.login, e.target.pass.value);
      if (!r.ok) return toast(r.msg, 'err');
      toast(L('Қош келдіңіз', 'Добро пожаловать') + ', ' + r.user.name, 'ok');
      renderChrome(); location.hash = '#/cabinet';
    };
  } };
};

/* ---------- Іске қосу ---------- */
function applyA11y() {
  var fs = +localStorage.getItem('bk_fs') || 16; document.documentElement.style.setProperty('--fs', fs + 'px');
  var lv = localStorage.getItem('bk_lv') === '1'; document.body.classList.toggle('lv', lv); $('#lowvision').setAttribute('aria-pressed', lv);
}
async function init() {
  if (!await DB.load()) { DB.data = buildSeed(); await DB.save(); }
  applyA11y();
  $('#font-inc').onclick = function () { var f = Math.min(24, (+localStorage.getItem('bk_fs') || 16) + 2); localStorage.setItem('bk_fs', f); applyA11y(); };
  $('#font-dec').onclick = function () { var f = Math.max(14, (+localStorage.getItem('bk_fs') || 16) - 2); localStorage.setItem('bk_fs', f); applyA11y(); };
  $('#lowvision').onclick = function () { localStorage.setItem('bk_lv', document.body.classList.contains('lv') ? '0' : '1'); applyA11y(); };
  $$('.lang button').forEach(function (b) { b.onclick = function () { LANG = b.dataset.lang; localStorage.setItem('bk_lang', LANG); renderChrome(); route(); }; });
  $('#search-form').onsubmit = function (e) { e.preventDefault(); var v = $('#search-input').value.trim(); if (v) location.hash = '#/search?q=' + encodeURIComponent(v); };
  $('#burger').onclick = function () { var o = $('#nav').classList.toggle('open'); this.setAttribute('aria-expanded', o); };
  ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { Auth.touch(); }, { passive: true }); });
  window.addEventListener('hashchange', async function () {
    const target = location.hash;
    if (SERVER_MODE) {
      try { await PortalAPI.load(); } catch (error) { showError(error); return; }
      if (target !== location.hash) return;
      renderChrome();
    }
    document.querySelectorAll('.modal-bg,.lightbox').forEach(el => el.remove());
    route(); window.scrollTo(0, 0);
  });
  window.addEventListener('storage', function (e) { if (e.key === DB.KEY) { DB.load(); renderChrome(); } });
  renderChrome(); route();
}
function showError(error) {
  toast(error && error.message ? error.message : L('Әрекет орындалмады', 'Не удалось выполнить действие'), 'err');
}
window.addEventListener('unhandledrejection', function (event) { showError(event.reason); });
document.addEventListener('DOMContentLoaded', function () {
  init().catch(function () {
    const main = document.getElementById('main');
    main.innerHTML = '<div class="wrap page"><div class="card"><h1>' + L('Сервермен байланыс жоқ', 'Нет связи с сервером') + '</h1><p>' + L('Портал серверін іске қосып, бетті жаңартыңыз.', 'Запустите сервер портала и обновите страницу.') + '</p><button id="retry" class="btn btn-primary">' + L('Қайталау', 'Повторить') + '</button></div></div>';
    document.getElementById('retry').onclick = () => location.reload();
  });
});

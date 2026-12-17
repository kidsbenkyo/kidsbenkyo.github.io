/* KidsBenkyo website: interactions. No cookies, no storage, no tracking, no outside requests. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var WORDS = window.KB_WORDS || [];
  var TOPICS = window.KB_TOPICS || { levels: [], names: {}, levelNames: {}, games: {}, friends: {} };
  var I18N = window.KB_I18N || {};
  var HELLO = WORDS.filter(function (w) { return w.id === 'hello'; })[0];
  var CARD_WORDS = WORDS.filter(function (w) { return w.id !== 'hello'; });

  /* The 15 app languages, in the app's order, with their own names. */
  var LANGS = [
    { tag: 'en', native: 'English', c: '#1D63E0' },
    { tag: 'ja', native: '日本語', c: '#E11D48' },
    { tag: 'zh', native: '中文', c: '#DC2626' },
    { tag: 'ko', native: '한국어', c: '#2563EB' },
    { tag: 'es', native: 'Español', c: '#EA580C' },
    { tag: 'fr', native: 'Français', c: '#4F46E5' },
    { tag: 'de', native: 'Deutsch', c: '#CA8A04' },
    { tag: 'vi', native: 'Tiếng Việt', c: '#DC2626' },
    { tag: 'ar', native: 'العربية', c: '#059669' },
    { tag: 'hi', native: 'हिन्दी', c: '#F97316' },
    { tag: 'ne', native: 'नेपाली', c: '#B91C1C' },
    { tag: 'bn', native: 'বাংলা', c: '#16A34A' },
    { tag: 'fil', native: 'Filipino', c: '#0284C7' },
    { tag: 'id', native: 'Bahasa Indonesia', c: '#E11D48' },
    { tag: 'my', native: 'မြန်မာ', c: '#A16207' }
  ];
  var BY_TAG = {};
  LANGS.forEach(function (l) { BY_TAG[l.tag] = l; });
  var FREE = ['greetings', 'family', 'body_parts', 'colors', 'numbers', 'shapes'];
  var GAMES = ['play_and_learn', 'adventure_run'];

  var ui = 'en';
  var target = 'ja';
  var level = 1;

  var EN = {};
  document.querySelectorAll('[data-i18n]').forEach(function (el) { EN[el.getAttribute('data-i18n')] = el.innerHTML; });
  function t(key) {
    var d = I18N[ui] || {};
    if (d[key] != null) return d[key];
    if (I18N.en && I18N.en[key] != null) return I18N.en[key];
    return EN[key] != null ? EN[key] : '';
  }
  function fill(s, vars) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ''; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function attrs(tag) { return ' lang="' + tag + '"' + (tag === 'ar' ? ' dir="rtl"' : ''); }
  function topicName(id) { return (TOPICS.names[ui] || {})[id] || (TOPICS.games[ui] || {})[id] || (TOPICS.names.en || {})[id] || (TOPICS.games.en || {})[id] || id; }

  /* Language names in the page language, from the browser itself. */
  var namer = null, namerUi = null;
  function langName(tag) {
    var own = (TOPICS.langNames || {})[ui];
    if (own && own[tag]) return own[tag];
    try {
      if (namerUi !== ui) { namer = new Intl.DisplayNames([ui], { type: 'language' }); namerUi = ui; }
      var n = namer.of(tag);
      if (n && n !== tag) return n.charAt(0).toLocaleUpperCase(ui) + n.slice(1);
    } catch (e) {}
    return BY_TAG[tag].native;
  }

  /* ---- Sound: one player, the app's own recordings ---- */
  var player = new Audio();
  player.preload = 'none';
  var playingEl = null;
  function play(file, el) {
    if (playingEl) playingEl.classList.remove('is-playing');
    player.pause();
    player.src = 'assets/audio/' + file + '.mp3';
    playingEl = el;
    el.classList.add('is-playing');
    var done = function () { el.classList.remove('is-playing'); };
    player.onended = done; player.onerror = done;
    var p = player.play();
    if (p && p.catch) p.catch(done);
  }

  /* ---- Renderers ---- */
  function renderHello() {
    var grid = document.getElementById('hello-grid');
    if (!HELLO) return;
    grid.innerHTML = LANGS.map(function (l) {
      return '<li><button class="hello" type="button" data-say="hello_' + l.tag + '" style="--c:' + l.c + '" aria-label="' + esc(langName(l.tag) + ': ' + HELLO.w[l.tag]) + '">' +
        '<span class="hello__ic" aria-hidden="true">▶</span><span><b' + attrs(l.tag) + '>' + esc(HELLO.w[l.tag]) + '</b><small>' + esc(langName(l.tag)) + '</small></span></button></li>';
    }).join('');
  }

  function renderTrySelect() {
    var sel = document.getElementById('try-lang');
    sel.innerHTML = LANGS.map(function (l) {
      return '<option value="' + l.tag + '"' + (l.tag === target ? ' selected' : '') + '>' + esc(langName(l.tag)) + (langName(l.tag) !== l.native ? ' · ' + esc(l.native) : '') + '</option>';
    }).join('');
  }

  function renderWords() {
    var box = document.getElementById('word-cards');
    box.innerHTML = CARD_WORDS.map(function (w) {
      var heard = w.w[target];
      var meaning = target === ui ? '' : w.w[ui];
      return '<li><button class="word" type="button" data-say="' + w.id + '_' + target + '" style="--c:' + w.color + '" aria-label="' + esc(fill(t('try.aria'), { w: heard })) + '">' +
        '<span class="word__play" aria-hidden="true">▶</span>' +
        '<img src="' + w.img + '" alt="" loading="lazy" width="300" height="300" />' +
        '<b' + attrs(target) + '>' + esc(heard) + '</b>' + (meaning ? '<small' + attrs(ui) + '>' + esc(meaning) + '</small>' : '') + '</button></li>';
    }).join('');
  }

  function renderLevels() {
    var tabs = document.getElementById('level-tabs');
    var names = TOPICS.levelNames[ui] || TOPICS.levelNames.en || {};
    var items = TOPICS.levels.map(function (lv) {
      return { id: lv.id, label: names[lv.id] || ('Level ' + lv.id), n: lv.topics.length };
    });
    items.push({ id: 'games', label: t('games.kicker'), n: GAMES.length });
    tabs.innerHTML = items.map(function (it) {
      return '<button class="level-tab" type="button" role="tab" data-level="' + it.id + '" aria-selected="' + (String(it.id) === String(level)) + '">' + esc(it.label) + '<small>' + esc(fill(t('topics.count'), { n: it.n })) + '</small></button>';
    }).join('');
    renderTopics();
  }

  function renderTopics() {
    var grid = document.getElementById('topic-grid');
    var list = level === 'games' ? GAMES : ((TOPICS.levels.filter(function (l) { return String(l.id) === String(level); })[0] || { topics: [] }).topics);
    grid.innerHTML = list.map(function (id, i) {
      var isGame = GAMES.indexOf(id) >= 0;
      var free = FREE.indexOf(id) >= 0 || id === 'play_and_learn';
      var pill = free ? '<i class="pill pill--free">' + esc(t('free')) + '</i>' : (isGame ? '<i class="pill pill--game">' + esc(t('games.kicker')) + '</i>' : '');
      return '<li class="topic" style="animation-delay:' + (i * 30) + 'ms">' + pill + '<img src="assets/img/topics/' + id + '.webp" alt="" loading="lazy" width="560" height="350" /><span>' + esc(topicName(id)) + '</span></li>';
    }).join('');
  }

  function renderPlans() {
    document.getElementById('free-list').innerHTML = FREE.concat(['play_and_learn']).map(function (id) { return '<li>' + esc(topicName(id)) + '</li>'; }).join('');
    var g = TOPICS.games[ui] || TOPICS.games.en || {};
    document.getElementById('premium-games').textContent = (g.adventure_run || 'Adventure Run') + ' · ' + (g.little_movers || 'Little Movers');
  }

  function renderFaqLangs() {
    var names = LANGS.map(function (l) { return langName(l.tag); });
    var list;
    try { list = new Intl.ListFormat(ui, { style: 'long', type: 'conjunction' }).format(names); } catch (e) { list = names.join(', '); }
    document.getElementById('faq-langs').textContent = fill(t('faq.a2'), { list: list });
  }

  function renderLangMenu() {
    document.getElementById('lang-list').innerHTML = LANGS.map(function (l) {
      var other = langName(l.tag);
      return '<li><a href="?lang=' + l.tag + '" data-lang="' + l.tag + '"' + attrs(l.tag) + ' aria-current="' + (l.tag === ui) + '">' + esc(l.native) + (other !== l.native ? ' <small>' + esc(other) + '</small>' : '') + '</a></li>';
    }).join('');
    document.getElementById('lang-current').textContent = BY_TAG[ui].native;
  }

  function setUi(tag, push) {
    ui = tag;
    doc.lang = tag;
    doc.dir = tag === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { var v = t(el.getAttribute('data-i18n')); if (v) el.innerHTML = v; });
    var g = TOPICS.games[ui] || TOPICS.games.en || {};
    document.querySelectorAll('[data-game]').forEach(function (el) { el.textContent = g[el.dataset.game] || el.textContent; });
    var f = TOPICS.friends[ui] || TOPICS.friends.en || {};
    document.querySelectorAll('[data-friend]').forEach(function (el) { el.textContent = f[el.dataset.friend] || el.textContent; });
    document.querySelectorAll('a[data-pp]').forEach(function (a) { a.setAttribute('href', 'privacy-policy/' + (tag === 'en' ? '' : tag + '/')); });
    document.querySelectorAll('a[data-tou]').forEach(function (a) { a.setAttribute('href', 'terms/' + (tag === 'en' ? '' : tag + '/')); });
    document.title = t('meta.title') || document.title;
    var d = t('meta.desc'); if (d) document.querySelector('meta[name="description"]').setAttribute('content', d);
    if (target === ui) target = ui === 'ja' ? 'en' : 'ja';
    if (push) history.replaceState(null, '', (tag === 'en' ? location.pathname : '?lang=' + tag) + location.hash);
    renderLangMenu(); renderHello(); renderTrySelect(); renderWords(); renderLevels(); renderPlans(); renderFaqLangs();
  }

  function pickInitialUi() {
    var p = new URLSearchParams(location.search).get('lang');
    if (p && BY_TAG[p]) return p;
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var tag = String(list[i]).toLowerCase().split('-')[0];
      if (tag === 'tl') tag = 'fil';
      if (tag === 'in') tag = 'id';
      if (BY_TAG[tag]) return tag;
    }
    return 'en';
  }

  /* ---- Events ---- */
  document.addEventListener('click', function (e) {
    var say = e.target.closest('[data-say]');
    if (say) { play(say.dataset.say, say); return; }
    var tab = e.target.closest('[data-level]');
    if (tab) {
      level = tab.dataset.level === 'games' ? 'games' : Number(tab.dataset.level);
      document.querySelectorAll('.level-tab').forEach(function (b) { b.setAttribute('aria-selected', String(b === tab)); });
      renderTopics();
      return;
    }
    var lang = e.target.closest('#lang-list a');
    if (lang) { e.preventDefault(); closeMenu(); setUi(lang.dataset.lang, true); return; }
    if (!e.target.closest('.lang-menu')) closeMenu();
  });
  var btn = document.getElementById('lang-btn');
  var menu = document.getElementById('lang-list');
  function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  btn.addEventListener('click', function () { var open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  document.getElementById('try-lang').addEventListener('change', function (e) { target = e.target.value; renderWords(); });

  var nav = document.querySelector('.nav');
  function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 10); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }
  document.getElementById('year').textContent = String(new Date().getFullYear());

  setUi(pickInitialUi(), false);
})();

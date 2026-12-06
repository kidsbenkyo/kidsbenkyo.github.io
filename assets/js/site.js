/* KidsBenkyo website: interactions. No cookies, no storage, no tracking, no outside requests. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var WORDS = window.KB_WORDS || [];
  var I18N = window.KB_I18N || {};
  var WORLD_NAMES = window.KB_WORLD_NAMES || {};
  var HELLO = WORDS.filter(function (w) { return w.id === 'hello'; })[0];
  var CARD_WORDS = WORDS.filter(function (w) { return w.id !== 'hello'; });

  /* App language ids and their web language tags, in the app's order. */
  var LANGS = [
    { id: 'english', tag: 'en', native: 'English' },
    { id: 'japanese', tag: 'ja', native: '日本語' },
    { id: 'chinese', tag: 'zh', native: '中文' },
    { id: 'korean', tag: 'ko', native: '한국어' },
    { id: 'spanish', tag: 'es', native: 'Español' },
    { id: 'french', tag: 'fr', native: 'Français' },
    { id: 'german', tag: 'de', native: 'Deutsch' },
    { id: 'vietnamese', tag: 'vi', native: 'Tiếng Việt' },
    { id: 'arabic', tag: 'ar', native: 'العربية' }
  ];
  var BY_ID = {}, BY_TAG = {};
  LANGS.forEach(function (l) { BY_ID[l.id] = l; BY_TAG[l.tag] = l; });
  var FREE = { greetings: 1, family: 1, numbers: 1, colors: 1, shapes: 1, fruits: 1 };
  var WORLD_IDS = ['greetings', 'family', 'numbers', 'colors', 'shapes', 'fruits', 'vegetables', 'food', 'animals', 'insects', 'ocean', 'body_parts', 'clothes', 'actions', 'first_words', 'home', 'music', 'professions', 'transport', 'weather', 'space'];

  var ui = 'en';           // web tag of the page language
  var target = 'japanese'; // app id of the language heard in the demo

  /* English text is the page's own HTML. */
  var EN = {};
  document.querySelectorAll('[data-i18n]').forEach(function (el) { EN[el.getAttribute('data-i18n')] = el.innerHTML; });
  function t(key) {
    var d = I18N[ui] || {};
    if (d[key] != null) return d[key];
    if (I18N.en && I18N.en[key] != null) return I18N.en[key];
    return EN[key];
  }
  function meta(key) { return ((I18N[ui] || {})._meta || {})[key] || ((I18N.en || {})._meta || {})[key] || ''; }

  /* Language names in the page language, from the browser itself. */
  var namer = null, namerUi = null;
  function langName(tag) {
    try {
      if (namerUi !== ui) { namer = new Intl.DisplayNames([ui], { type: 'language' }); namerUi = ui; }
      var n = namer.of(tag);
      if (n) return n.charAt(0).toLocaleUpperCase(ui) + n.slice(1);
    } catch (e) {}
    return BY_TAG[tag].native;
  }
  function attrs(l) { return ' lang="' + l.tag + '"' + (l.id === 'arabic' ? ' dir="rtl"' : ''); }
  function isRtl() { return ui === 'ar'; }

  function pickInitialUi() {
    var p = new URLSearchParams(location.search).get('lang');
    if (p && BY_TAG[p]) return p;
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) { var tag = String(list[i]).toLowerCase().split('-')[0]; if (BY_TAG[tag]) return tag; }
    return 'en';
  }

  function setUi(tag, push) {
    ui = tag;
    doc.lang = tag;
    doc.dir = isRtl() ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { var v = t(el.getAttribute('data-i18n')); if (v != null) el.innerHTML = v; });
    document.querySelectorAll('a[data-pp]').forEach(function (a) { a.setAttribute('href', 'privacy-policy/' + (tag === 'en' ? '' : tag + '/')); });
    document.querySelectorAll('img[data-shot]').forEach(function (img) { img.src = 'assets/img/shots/' + (tag === 'ja' ? 'ja' : 'en') + '/' + img.dataset.shot + '.webp'; });
    document.title = meta('title');
    document.querySelector('meta[name="description"]').setAttribute('content', meta('desc'));
    document.getElementById('lang-current').textContent = BY_TAG[tag].native;
    document.querySelectorAll('#lang-list a').forEach(function (a) { a.setAttribute('aria-current', a.dataset.lang === tag ? 'true' : 'false'); });
    document.getElementById('car-prev').textContent = isRtl() ? '›' : '‹';
    document.getElementById('car-next').textContent = isRtl() ? '‹' : '›';
    if (push) history.replaceState(null, '', (tag === 'en' ? location.pathname : '?lang=' + tag) + location.hash);
    renderChips();
    renderCards();
    renderWorlds();
    showWord(current, false);
    updateHello();
    if (popEl.classList.contains('is-running') && answer) setPrompt();
  }

  /* ---------------- Audio ---------------- */
  var audio = new Audio();
  audio.preload = 'auto';
  var playToken = 0;
  function clip(id, lang) { return 'assets/audio/' + id + '_' + lang + '.mp3'; }
  function play(src) {
    var token = ++playToken;
    return new Promise(function (resolve) {
      try { audio.pause(); } catch (e) {}
      audio.src = src;
      var done = function () { audio.onended = audio.onerror = null; resolve(token === playToken); };
      audio.onended = done;
      audio.onerror = done;
      var p = audio.play();
      if (p && p.catch) p.catch(done);
    });
  }
  function stopAudio() { playToken++; try { audio.pause(); } catch (e) {} }

  /* ---------------- Hello rotator ---------------- */
  var helloIdx = 0, helloTimer = null;
  var helloBtn = document.getElementById('hello-btn');
  var helloWord = document.getElementById('hello-word');
  var helloLang = document.getElementById('hello-lang');
  function updateHello(animate) {
    if (!HELLO) return;
    var l = LANGS[helloIdx];
    var apply = function () {
      helloWord.textContent = HELLO.w[l.id][0];
      helloWord.lang = l.tag;
      helloWord.dir = l.id === 'arabic' ? 'rtl' : 'ltr';
      helloLang.textContent = langName(l.tag);
      helloWord.classList.remove('is-out');
    };
    if (animate && !reduceMotion) { helloWord.classList.add('is-out'); setTimeout(apply, 250); } else apply();
  }
  function startHello() {
    stopHello();
    if (reduceMotion) return;
    helloTimer = setInterval(function () { helloIdx = (helloIdx + 1) % LANGS.length; updateHello(true); }, 2400);
  }
  function stopHello() { if (helloTimer) clearInterval(helloTimer); helloTimer = null; }
  helloBtn.addEventListener('click', function () {
    stopHello();
    helloBtn.classList.add('is-playing');
    play(clip('hello', LANGS[helloIdx].id)).then(function () { helloBtn.classList.remove('is-playing'); startHello(); });
  });

  /* ---------------- Try it ---------------- */
  var chipsEl = document.getElementById('lang-chips');
  var cardsEl = document.getElementById('cards');
  var stage = document.getElementById('stage');
  var stageImg = document.getElementById('stage-img');
  var stageWord = document.getElementById('stage-word');
  var stageRom = document.getElementById('stage-rom');
  var stageMeaning = document.getElementById('stage-meaning');
  var current = CARD_WORDS[0];
  var touring = false;

  function markChips(id, touringNow) {
    chipsEl.querySelectorAll('.chip').forEach(function (c) {
      var on = c.dataset.lang === id;
      c.setAttribute('aria-checked', on ? 'true' : 'false');
      c.classList.toggle('is-touring', !!touringNow && on);
    });
  }

  function renderChips() {
    chipsEl.innerHTML = '';
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', l.id === target ? 'true' : 'false');
      b.dataset.lang = l.id;
      var local = langName(l.tag);
      b.innerHTML = '<span' + attrs(l) + '>' + l.native + '</span>' + (local !== l.native ? '<small>' + local + '</small>' : '');
      b.addEventListener('click', function () {
        touring = false;
        target = l.id;
        markChips(target);
        renderCards();
        showWord(current, true);
      });
      chipsEl.appendChild(b);
    });
  }

  function uiWord(w) { return w.w[BY_TAG[ui].id][0]; }

  function renderCards() {
    cardsEl.innerHTML = '';
    var l = BY_ID[target];
    CARD_WORDS.forEach(function (w) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = w.w[target][0].length > 7 ? 'card is-long' : 'card';
      b.setAttribute('role', 'listitem');
      b.setAttribute('aria-pressed', w === current ? 'true' : 'false');
      b.setAttribute('aria-label', w.w[target][0] + ' (' + uiWord(w) + ')');
      b.style.setProperty('--accent', w.color);
      b.innerHTML = '<img src="' + w.img + '" alt="" width="256" height="256" loading="lazy" /><span' + attrs(l) + '>' + w.w[target][0] + '</span>';
      b.addEventListener('click', function () { touring = false; showWord(w, true); });
      cardsEl.appendChild(b);
    });
  }

  function showWord(w, speak, lang) {
    if (!w) return Promise.resolve(false);
    current = w;
    lang = lang || target;
    var l = BY_ID[lang];
    var pair = w.w[lang];
    stage.style.setProperty('--accent', w.color);
    stageImg.src = w.img;
    stageImg.classList.toggle('is-hello', w.id === 'hello');
    stageWord.textContent = pair[0];
    stageWord.lang = l.tag;
    stageWord.dir = lang === 'arabic' ? 'rtl' : 'ltr';
    stageRom.textContent = pair[1] && pair[1].toLowerCase() !== pair[0].toLowerCase() ? pair[1] : '';
    stageMeaning.textContent = l.tag === ui ? '' : meta('meaning') + uiWord(w);
    cardsEl.querySelectorAll('.card').forEach(function (c, i) { c.setAttribute('aria-pressed', CARD_WORDS[i] === w ? 'true' : 'false'); });
    if (!reduceMotion) { stage.classList.remove('is-bounce'); void stage.offsetWidth; stage.classList.add('is-bounce'); }
    if (speak) {
      stage.classList.add('is-playing');
      return play(clip(w.id, lang)).then(function (ok) { stage.classList.remove('is-playing'); return ok; });
    }
    return Promise.resolve(true);
  }

  document.getElementById('play-btn').addEventListener('click', function () { touring = false; showWord(current, true); });
  document.getElementById('tour-btn').addEventListener('click', function () {
    touring = true;
    var i = 0;
    var next = function () {
      if (!touring || i >= LANGS.length) {
        touring = false;
        markChips(target);
        showWord(current, false);
        return;
      }
      var l = LANGS[i++];
      markChips(l.id, true);
      showWord(current, true, l.id).then(function (ok) { if (ok) setTimeout(next, 260); else touring = false; });
    };
    next();
  });

  /* ---------------- Lessons ---------------- */
  var worldsEl = document.getElementById('worlds');
  var filter = 'all';
  function renderWorlds() {
    worldsEl.innerHTML = '';
    var names = WORLD_NAMES[ui] || WORLD_NAMES.en;
    var subTag = ui === 'en' ? 'ja' : 'en';
    var subs = WORLD_NAMES[subTag];
    WORLD_IDS.forEach(function (id, i) {
      var li = document.createElement('li');
      li.className = 'world reveal is-in';
      li.dataset.free = FREE[id] ? '1' : '0';
      var media = id === 'shapes'
        ? '<div class="world__shapes" aria-hidden="true"><i class="c"></i><i class="t"></i><i class="s"></i></div>'
        : '<img class="world__img" src="assets/img/cat/' + id + '.webp" alt="" width="480" height="360" loading="lazy" />';
      var tag = FREE[id] ? '<span class="tag tag--free">' + t('lessons.free') + '</span>' : '<span class="tag tag--premium">' + t('lessons.premium') + '</span>';
      li.innerHTML = '<div class="world__media">' + media + '</div>' + tag + '<div class="world__body"><span class="world__name">' + names[i] + '<span class="world__sub" lang="' + subTag + '">' + subs[i] + '</span></span></div>';
      worldsEl.appendChild(li);
    });
    applyFilter();
  }
  function applyFilter() {
    worldsEl.querySelectorAll('.world').forEach(function (li) {
      var hide = (filter === 'free' && li.dataset.free !== '1') || (filter === 'premium' && li.dataset.free === '1');
      li.classList.toggle('is-hidden', hide);
    });
  }
  document.querySelectorAll('.filter button').forEach(function (b) {
    b.addEventListener('click', function () {
      filter = b.dataset.filter;
      document.querySelectorAll('.filter button').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      applyFilter();
    });
  });

  /* ---------------- Pop game ---------------- */
  var popEl = document.getElementById('pop');
  var field = document.getElementById('pop-field');
  var promptEl = document.getElementById('pop-prompt');
  var starsEl = document.getElementById('pop-stars');
  var confetti = document.getElementById('confetti');
  var stars = 0, answer = null, busy = false;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = a[i]; a[i] = a[j]; a[j] = tmp; } return a; }
  function setPrompt() { promptEl.innerHTML = meta('find') + ' <span' + attrs(BY_ID[target]) + '>' + answer.w[target][0] + '</span>'; }
  function round() {
    busy = false;
    var pool = shuffle(CARD_WORDS.slice());
    answer = pool[0];
    var choices = shuffle(pool.slice(0, 3));
    field.innerHTML = '';
    var slots = shuffle([[8, 18], [38, 46], [66, 14]]);
    choices.forEach(function (w, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bubble';
      b.style.left = slots[i][0] + '%';
      b.style.top = slots[i][1] + '%';
      b.style.animationDelay = (-i * 1.3) + 's';
      b.setAttribute('aria-label', uiWord(w));
      b.dataset.id = w.id;
      b.innerHTML = '<img src="' + w.img + '" alt="" />';
      b.addEventListener('click', function () { choose(b, w); });
      field.appendChild(b);
    });
    setPrompt();
    play(clip(answer.id, target));
  }
  function choose(b, w) {
    if (busy) return;
    if (w === answer) {
      busy = true;
      b.classList.add('is-pop');
      stars++;
      starsEl.textContent = '★ ' + stars;
      promptEl.textContent = meta('great');
      burst();
      setTimeout(round, 1300);
    } else {
      b.classList.remove('is-wrong'); void b.offsetWidth; b.classList.add('is-wrong');
      play(clip(answer.id, target));
    }
  }
  function burst() {
    if (reduceMotion) return;
    var colors = ['#EF4444', '#F59E0B', '#22B35E', '#2F6FEB', '#8B5CF6', '#EC4899'];
    for (var i = 0; i < 36; i++) {
      var c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = Math.random() * 0.3 + 's';
      c.style.animationDuration = 1 + Math.random() * 0.8 + 's';
      confetti.appendChild(c);
      setTimeout(function (el) { el.remove(); }.bind(null, c), 2200);
    }
  }
  document.getElementById('pop-start').addEventListener('click', function () { popEl.classList.add('is-running'); round(); });
  document.getElementById('pop-replay').addEventListener('click', function () { if (answer) play(clip(answer.id, target)); });

  /* ---------------- Carousel ---------------- */
  var track = document.getElementById('carousel');
  function slideBy(dir) {
    var s = track.querySelector('.slide');
    var step = s ? s.getBoundingClientRect().width + 26 : 260;
    track.scrollBy({ left: dir * step * (isRtl() ? -1 : 1), behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  document.getElementById('car-prev').addEventListener('click', function () { slideBy(-1); });
  document.getElementById('car-next').addEventListener('click', function () { slideBy(1); });

  /* ---------------- Language menu ---------------- */
  var langBtn = document.getElementById('lang-btn');
  var langList = document.getElementById('lang-list');
  function openMenu(open) {
    langList.hidden = !open;
    langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { var cur = langList.querySelector('[aria-current="true"]') || langList.querySelector('a'); cur.focus(); }
  }
  langBtn.addEventListener('click', function () { openMenu(langList.hidden); });
  document.addEventListener('click', function (e) { if (!langList.hidden && !e.target.closest('#lang-menu')) openMenu(false); });
  langList.addEventListener('keydown', function (e) {
    var items = [].slice.call(langList.querySelectorAll('a'));
    var i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === 'Escape') { openMenu(false); langBtn.focus(); }
  });
  langList.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var tag = a.dataset.lang;
      if (BY_TAG[tag].id === target) target = tag === 'en' ? 'japanese' : 'english';
      openMenu(false);
      setUi(tag, true);
      langBtn.focus();
    });
  });

  /* ---------------- Hero phone + parallax + nav ---------------- */
  var shots = document.querySelectorAll('.phone--hero .shot');
  var shotIdx = 0;
  if (!reduceMotion && shots.length > 1) setInterval(function () { shots[shotIdx].classList.remove('is-on'); shotIdx = (shotIdx + 1) % shots.length; shots[shotIdx].classList.add('is-on'); }, 3200);
  var depthEls = document.querySelectorAll('[data-depth]');
  var nav = document.querySelector('.nav');
  var px = 0, py = 0, ticking = false;
  function frame() {
    ticking = false;
    var sy = window.scrollY;
    nav.classList.toggle('is-solid', sy > 30);
    if (reduceMotion) return;
    depthEls.forEach(function (el) {
      var d = parseFloat(el.dataset.depth);
      el.style.transform = 'translate3d(' + (px * d * 24) + 'px,' + (py * d * 18 - sy * d * 0.25) + 'px,0)' + (el.classList.contains('phone--hero') ? ' rotate(-3deg)' : '');
    });
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('pointermove', function (e) { px = e.clientX / window.innerWidth - 0.5; py = e.clientY / window.innerHeight - 0.5; request(); }, { passive: true });
  frame();

  /* ---------------- Reveal + counters ---------------- */
  function countUp(el) {
    var to = parseInt(el.dataset.count, 10), suffix = el.dataset.suffix || '';
    if (reduceMotion) { el.textContent = to + suffix; return; }
    var t0 = null;
    var step = function (now) { if (!t0) t0 = now; var k = Math.min(1, (now - t0) / 1200); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suffix; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        var b = en.target.querySelector('[data-count]');
        if (b) countUp(b);
        io.unobserve(en.target);
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------------- Start ---------------- */
  var first = pickInitialUi();
  target = first === 'en' ? 'japanese' : 'english';
  setUi(first, false);
  startHello();
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stopHello(); stopAudio(); } else startHello(); });
})();

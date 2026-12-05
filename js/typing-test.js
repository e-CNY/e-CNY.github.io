/* js/typing-test.js - D3.js + Clipboard.js 增强版 */
(function () {
  'use strict';

  /* ================= 库检测 ================= */
  var D3 = window.d3 || null;
  var Clipboard = window.ClipboardJS || window.Clipboard || null;

  /* ================= DOM ================= */
  var textDisplay = document.getElementById('tt-text-display');
  var inputEl     = document.getElementById('tt-input');
  var overlay     = document.getElementById('tt-overlay');
  var startBtn    = document.getElementById('tt-start-btn');
  var restartBtn  = document.getElementById('tt-restart');
  var langSelect  = document.getElementById('tt-lang');
  var sourceSelect= document.getElementById('tt-source');
  var diffSelect  = document.getElementById('tt-difficulty');
  var limitSelect = document.getElementById('tt-limit');
  var modeBtns    = document.querySelectorAll('.tt-mode-btn');

  var wpmEl   = document.getElementById('tt-wpm');
  var cpmEl   = document.getElementById('tt-cpm');
  var accEl   = document.getElementById('tt-acc');
  var timeEl  = document.getElementById('tt-time');
  var comboEl = document.getElementById('tt-combo');

  var countdownEl = document.getElementById('tt-countdown');
  var chartCanvas = document.getElementById('tt-chart');

  var keyboardEl  = document.getElementById('tt-keyboard');

  var resultPanel = document.getElementById('tt-result');
  var resWpm = document.getElementById('res-wpm');
  var resCpm = document.getElementById('res-cpm');
  var resAcc = document.getElementById('res-acc');
  var resCombo = document.getElementById('res-combo');
  var resBest = document.getElementById('res-best');
  var resNewRecord = document.getElementById('res-new-record');
  var againBtn = document.getElementById('tt-again-btn');

  var errorCharsWrap = document.getElementById('tt-error-chars');
  var errorCharsList = document.getElementById('tt-error-chars-list');
  var gradeEl = document.getElementById('tt-grade');
  var heatmapWrap = document.getElementById('tt-heatmap-wrap');
  var heatmapEl = document.getElementById('tt-heatmap');
  var copyStatsBtn = document.getElementById('tt-copy-stats');

  var customWrap = document.getElementById('tt-custom-wrap');
  var customText = document.getElementById('tt-custom-text');
  var customApply = document.getElementById('tt-custom-apply');
  var customClear = document.getElementById('tt-custom-clear');

  var btnTheme = document.getElementById('btn-theme');
  var btnSound = document.getElementById('btn-sound');
  var btnCountdown = document.getElementById('btn-countdown');
  var btnKeyboard = document.getElementById('btn-keyboard');
  var btnHistory = document.getElementById('btn-history');
  var btnFocus = document.getElementById('btn-focus');
  var focusExitBtn = document.getElementById('tt-focus-exit');

  var shareModal = document.getElementById('tt-share-modal');
  var shareClose = document.getElementById('tt-share-close');
  var shareCanvas = document.getElementById('tt-share-canvas');
  var shareStyleBtn = document.getElementById('tt-share-style');
  var shareDownload = document.getElementById('tt-share-download');
  var shareBtn = document.getElementById('tt-share-btn');
  var exportBtn = document.getElementById('tt-export-btn');
  var historyBtnRes = document.getElementById('tt-history-btn');

  var histBackdrop = document.getElementById('tt-history-backdrop');
  var histDrawer   = document.getElementById('tt-history-drawer');
  var histClose    = document.getElementById('tt-history-close');
  var histClear    = document.getElementById('tt-history-clear');
  var histList     = document.getElementById('tt-history-list');
  var histChart    = document.getElementById('tt-history-chart');

  var confettiCanvas = document.getElementById('tt-confetti');
  var toastEl = document.getElementById('tt-toast');

  /* ================= 状态 ================= */
  var state = {
    lang: 'en',
    mode: 'time',
    source: 'common',
    difficulty: 'normal',
    limit: 60,
    sound: false,
    countdown: true,
    keyboard: true,
    theme: 'light',
    customText: '',
    focusMode: false
  };

  var currentText = '';
  var timer = null;
  var timeLeft = 0;
  var elapsed = 0;
  var totalTyped = 0;
  var correctTyped = 0;
  var isStarted = false;
  var isComposing = false;

  var combo = 0;
  var maxCombo = 0;
  var errorChars = {};
  var keyStats = {}; // char → {total, errors}
  var wpmHistory = [];
  var lastWpmSampleTime = 0;
  var wpmSampleInterval = 1000;

  var audioCtx = null;
  var toastTimer = null;

  var HISTORY_KEY = 'typing_test_history_v1';
  var BEST_KEY_PREFIX = 'typing_best_';
  var SETTINGS_KEY = 'typing_test_settings_v1';

  /* ================= 词库 ================= */
  var WORDS = {
    easy: 'cat dog sun run top low big bag red bed tip tap key map job fit hot win yes ask old new use out day way she how now its own off put saw say sea set see two who why run let her his had him his let'.split(/\s+/),
    normal: 'the be of and a to in he have it that for they with as not on she at by this we you do but from or which one would all will there say who make when can more if no man out other so what time up go about than into could state only new year some take come these know see use get like then first any work now may such give over think most even find day also after way many must look before great back through years much where your well down should because each just those people how too little good very world still own men long here between both life being under never same another while last might us old came right used three states himself few house during without again place around however home small found thought went part once general high upon school every did got united left number course war until always away something fact water though less public put almost hand enough far took head yet government system better set told nothing night end called eyes face'.split(/\s+/),
    hard: 'extraordinary entrepreneurship simultaneously acknowledgment pharmaceutical unprecedented bureaucracy conscientious magnificent phenomenon infrastructure philosophical contradiction aesthetic accommodation supposedly conscientious extraordinary entrepreneurship simultaneously acknowledgment pharmaceutical'.split(/\s+/)
  };

  var TEXTS_EN = {
    classic: [
      "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness, it was the spring of hope, it was the winter of despair.",
      "To be, or not to be, that is the question: Whether 'tis nobler in the mind to suffer The slings and arrows of outrageous fortune, Or to take arms against a sea of troubles And by opposing end them.",
      "All happy families are alike; each unhappy family is unhappy in its own way. Everything was in confusion in the Oblonskys' house. The wife had discovered that the husband was carrying on an intrigue with a French girl.",
      "Call me Ishmael. Some years ago, never mind how long precisely, having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world."
    ],
    news: [
      "Global markets rallied today as investors welcomed the latest economic data, which showed a stronger than expected recovery in manufacturing output. Technology stocks led the gains, with major indexes climbing over two percent by the close of trading.",
      "Scientists have discovered a new species of deep sea fish in the Pacific Ocean, more than three thousand meters below the surface. The creature, which glows in the dark, uses bioluminescence to attract prey and communicate with others of its kind.",
      "The city council approved a new plan to expand public transportation, including two additional subway lines and a network of dedicated bicycle lanes. Construction is expected to begin next year and will take approximately four years to complete."
    ],
    code: [
      "function fibonacci(n) { if (n <= 1) return n; return fibonacci(n - 1) + fibonacci(n - 2); }",
      "const users = data.filter(u => u.age >= 18).map(u => ({ name: u.name, email: u.email }));",
      "async function fetchData(url) { const res = await fetch(url); if (!res.ok) throw new Error('Failed'); return res.json(); }",
      "class Circle { constructor(radius) { this.radius = radius; } get area() { return Math.PI * this.radius * this.radius; } }"
    ]
  };

  var TEXTS_ZH = {
    classic: [
      "我们总在最不懂爱情的年代，遇见最美好的爱情。那些年错过的大雨，那些年错过的爱情，好想拥抱你，拥抱错过的勇气。",
      "人生天地之间，若白驹过隙，忽然而已。与其在忙碌中匆匆度过，不如偶尔停下脚步，看看路边的风景，听听风的声音。",
      "在最深的绝望里，遇见最美丽的惊喜。生命如此短暂，我们没有时间去争吵、道歉、伤心、斤斤计较。我们只有时间去爱，一切稍纵即逝。"
    ],
    news: [
      "据最新统计数据显示，我国数字经济规模已突破五十万亿元，占国内生产总值的比重持续提升。数字技术与实体经济深度融合，为高质量发展注入了强劲动力。",
      "近日召开的国际会议围绕全球气候变化展开讨论，各方代表一致认为需要加强合作，共同应对环境挑战。多国承诺将在未来十年内大幅减少碳排放。",
      "科研团队成功研制出新型高效太阳能电池，光电转换效率刷新世界纪录。该项技术有望在未来几年内实现产业化，为清洁能源发展提供新的解决方案。"
    ],
    code: [
      "编程是一门艺术，它需要我们用严谨的逻辑去思考问题，用创新的思维去解决问题。优秀的代码不仅要能运行，还要易于阅读和维护。",
      "算法是程序的灵魂，数据结构是程序的骨架。掌握它们，就掌握了解题的关键。持续学习，持续实践，才能在这个快速变化的时代保持竞争力。"
    ]
  };

  var NUMBERS_SYMBOLS = '0123456789 01 10 100 1000 42 99 256 512 1024 2024 !@#$% ^&*() -_=+ [] {} <> /\\| ~` ,. ?!;:';

  /* ================= 初始化设置 ================= */
  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s.lang) state.lang = s.lang;
      if (s.source) state.source = s.source;
      if (s.difficulty) state.difficulty = s.difficulty;
      if (typeof s.sound === 'boolean') state.sound = s.sound;
      if (typeof s.countdown === 'boolean') state.countdown = s.countdown;
      if (typeof s.keyboard === 'boolean') state.keyboard = s.keyboard;
      if (s.theme) state.theme = s.theme;
      if (s.customText) state.customText = s.customText;
    } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        lang: state.lang,
        source: state.source,
        difficulty: state.difficulty,
        sound: state.sound,
        countdown: state.countdown,
        keyboard: state.keyboard,
        theme: state.theme,
        customText: state.customText
      }));
    } catch (e) { /* ignore */ }
  }

  function applySettingsToUI() {
    langSelect.value = state.lang;
    sourceSelect.value = state.source;
    diffSelect.value = state.difficulty;
    btnSound.classList.toggle('active', state.sound);
    btnCountdown.classList.toggle('active', state.countdown);
    btnKeyboard.classList.toggle('active', state.keyboard);
    btnTheme.textContent = state.theme === 'dark' ? '☀️' : '🌙';
    document.body.classList.toggle('theme-dark', state.theme === 'dark');
    keyboardEl.classList.toggle('hidden', !state.keyboard);
    customWrap.hidden = state.source !== 'custom';
    if (state.customText) customText.value = state.customText;
  }

  /* ================= 音效 ================= */
  function ensureAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { /* ignore */ }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTick() {
    if (!state.sound) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = 1200;
      var t = ac.currentTime;
      gain.gain.setValueAtTime(0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    } catch (e) { /* ignore */ }
  }

  function playError() {
    if (!state.sound) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 220;
      var t = ac.currentTime;
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch (e) { /* ignore */ }
  }

  function playComplete() {
    if (!state.sound) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var notes = [523, 659, 784, 1046];
      notes.forEach(function (f, i) {
        var osc = ac.createOscillator();
        var gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        var t = ac.currentTime + i * 0.1;
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.32);
      });
    } catch (e) { /* ignore */ }
  }

  /* ================= Toast ================= */
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  /* ================= 虚拟键盘 ================= */
  var KB_ROWS = [
    ['q','w','e','r','t','y','u','i','o','p'],
    ['a','s','d','f','g','h','j','k','l'],
    ['z','x','c','v','b','n','m']
  ];

  function buildKeyboard() {
    keyboardEl.innerHTML = '';
    KB_ROWS.forEach(function (row) {
      var rowEl = document.createElement('div');
      rowEl.className = 'tt-kbd-row';
      row.forEach(function (k) {
        var key = document.createElement('div');
        key.className = 'tt-kbd-key';
        key.dataset.key = k;
        key.textContent = k;
        rowEl.appendChild(key);
      });
      keyboardEl.appendChild(rowEl);
    });
    var spaceRow = document.createElement('div');
    spaceRow.className = 'tt-kbd-row';
    var spaceKey = document.createElement('div');
    spaceKey.className = 'tt-kbd-key space';
    spaceKey.dataset.key = ' ';
    spaceKey.textContent = 'Space';
    spaceRow.appendChild(spaceKey);
    keyboardEl.appendChild(spaceRow);
  }

  function updateKeyboard() {
    if (!state.keyboard || !keyboardEl.querySelector('.tt-kbd-key')) return;
    var keys = keyboardEl.querySelectorAll('.tt-kbd-key');
    keys.forEach(function (k) { k.classList.remove('next', 'active'); });

    if (!isStarted || !currentText) return;
    var idx = inputEl.value.length;
    if (idx >= currentText.length) return;
    var nextChar = currentText[idx];
    if (!nextChar) return;
    var lower = nextChar.toLowerCase();
    if (lower === ' ') {
      var space = keyboardEl.querySelector('.tt-kbd-key[data-key=" "]');
      if (space) space.classList.add('next');
    } else if (/[a-z]/.test(lower)) {
      var kb = keyboardEl.querySelector('.tt-kbd-key[data-key="' + lower + '"]');
      if (kb) kb.classList.add('next');
    }
  }

  function flashKey(ch) {
    if (!state.keyboard) return;
    var lower = String(ch).toLowerCase();
    if (lower === ' ') {
      var space = keyboardEl.querySelector('.tt-kbd-key[data-key=" "]');
      if (space) {
        space.classList.add('active');
        setTimeout(function () { space.classList.remove('active'); }, 100);
      }
    } else if (/[a-z]/.test(lower)) {
      var kb = keyboardEl.querySelector('.tt-kbd-key[data-key="' + lower + '"]');
      if (kb) {
        kb.classList.add('active');
        setTimeout(function () { kb.classList.remove('active'); }, 100);
      }
    }
  }

  /* ================= 文本生成 ================= */
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function generateText() {
    if (state.source === 'custom') {
      var t = (state.customText || '').trim();
      if (t.length >= 20) return t;
    }

    if (state.lang === 'zh') {
      if (state.source === 'numbers') return NUMBERS_SYMBOLS;
      var texts = state.source === 'news' ? TEXTS_ZH.news
                : state.source === 'code' ? TEXTS_ZH.code
                : TEXTS_ZH.classic;
      var base = pick(texts) || TEXTS_ZH.classic[0];
      if (state.mode === 'time') return base + base;
      return base.substring(0, Math.max(20, state.limit * 2));
    }

    if (state.source === 'numbers') return NUMBERS_SYMBOLS + ' ' + NUMBERS_SYMBOLS;
    if (state.source === 'classic' || state.source === 'news' || state.source === 'code') {
      var pool = TEXTS_EN[state.source];
      var s = pick(pool);
      if (state.mode === 'time') return s + ' ' + s;
      return s.substring(0, state.limit * 6);
    }
    var words = WORDS[state.difficulty] || WORDS.normal;
    var targetCount = state.mode === 'time' ? 200 : Math.max(30, state.limit);
    var arr = [];
    for (var i = 0; i < targetCount; i++) arr.push(pick(words));
    return arr.join(' ');
  }

  /* ================= 渲染文本 ================= */
  function renderText(text) {
    textDisplay.innerHTML = '';
    for (var i = 0; i < text.length; i++) {
      var span = document.createElement('span');
      span.className = 'tt-char';
      span.textContent = text[i];
      textDisplay.appendChild(span);
    }
    updateCurrentChar(0);
  }

  function updateCurrentChar(index) {
    var chars = textDisplay.querySelectorAll('.tt-char');
    chars.forEach(function (c) { c.classList.remove('current'); });
    if (index < chars.length) {
      chars[index].classList.add('current');
    }
    updateKeyboard();
  }

  /* ================= 重置 ================= */
  function resetTest() {
    isStarted = false;
    clearInterval(timer);
    inputEl.value = '';
    inputEl.readOnly = false;
    totalTyped = 0;
    correctTyped = 0;
    combo = 0;
    maxCombo = 0;
    elapsed = 0;
    errorChars = {};
    keyStats = {};
    wpmHistory = [];
    lastWpmSampleTime = 0;

    wpmEl.textContent = '0';
    cpmEl.textContent = '0';
    accEl.textContent = '100%';
    comboEl.textContent = '0';
    timeEl.textContent = state.limit;

    overlay.style.display = 'flex';
    resultPanel.style.display = 'none';
    countdownEl.hidden = true;
    errorCharsWrap.hidden = true;
    if (heatmapWrap) heatmapWrap.hidden = true;

    currentText = generateText();
    renderText(currentText);

    var chars = textDisplay.querySelectorAll('.tt-char');
    chars.forEach(function (c) {
      c.classList.remove('correct', 'incorrect', 'correct-space');
    });
    updateCurrentChar(0);
    drawWpmChart();
  }

  /* ================= 开始 ================= */
  function startTest() {
    if (isStarted) return;
    if (state.countdown) {
      startCountdown(function () { reallyStart(); });
    } else {
      reallyStart();
    }
  }

  function startCountdown(cb) {
    overlay.style.display = 'none';
    countdownEl.hidden = false;
    var n = 3;
    countdownEl.textContent = n;
    var iv = setInterval(function () {
      n--;
      if (n > 0) {
        countdownEl.textContent = n;
        countdownEl.style.animation = 'none';
        void countdownEl.offsetWidth;
        countdownEl.style.animation = '';
      } else if (n === 0) {
        countdownEl.textContent = 'GO!';
        countdownEl.style.animation = 'none';
        void countdownEl.offsetWidth;
        countdownEl.style.animation = '';
      } else {
        clearInterval(iv);
        countdownEl.hidden = true;
        cb();
      }
    }, 700);
  }

  function reallyStart() {
    isStarted = true;
    overlay.style.display = 'none';
    inputEl.focus();
    elapsed = 0;
    lastWpmSampleTime = 0;

    if (state.mode === 'time') {
      timeLeft = state.limit;
      timeEl.textContent = timeLeft;
      timer = setInterval(function () {
        timeLeft--;
        elapsed++;
        timeEl.textContent = Math.max(0, timeLeft);
        recordWpmSample();
        updateStats();
        if (timeLeft <= 0) finishTest();
      }, 1000);
    } else {
      timeEl.textContent = '0';
      timer = setInterval(function () {
        elapsed++;
        timeEl.textContent = elapsed;
        recordWpmSample();
        updateStats();
      }, 1000);
    }
  }

  /* ================= 结束 ================= */
  function finishTest() {
    isStarted = false;
    clearInterval(timer);
    inputEl.readOnly = true;

    var elapsedMin = Math.max(elapsed / 60, 1 / 60);
    var cpm = Math.round(correctTyped / elapsedMin);
    var wpm = state.lang === 'en' ? Math.round(cpm / 5) : cpm;
    var acc = totalTyped > 0 ? Math.round((correctTyped / totalTyped) * 100) : 100;
    if (acc < 0) acc = 0;

    resWpm.textContent = wpm;
    resCpm.textContent = cpm;
    resAcc.textContent = acc + '%';
    resCombo.textContent = maxCombo;

    var bestKey = BEST_KEY_PREFIX + state.lang + '_' + state.mode;
    var best = parseInt(localStorage.getItem(bestKey) || '0', 10);
    var isNewRecord = false;
    if (wpm > best) {
      best = wpm;
      localStorage.setItem(bestKey, best);
      isNewRecord = true;
    }
    resBest.textContent = best;
    resNewRecord.hidden = !isNewRecord;

    renderErrorChars();
    updateGrade(wpm);
    renderHeatmap();

    addHistoryRecord({
      ts: Date.now(),
      lang: state.lang,
      mode: state.mode,
      source: state.source,
      difficulty: state.difficulty,
      limit: state.limit,
      wpm: wpm,
      cpm: cpm,
      acc: acc,
      combo: maxCombo
    });

    resultPanel.style.display = 'block';
    playComplete();

    if (state.focusMode) {
      state.focusMode = false;
      document.body.classList.remove('tt-focus-mode');
    }

    if (isNewRecord) {
      fireConfetti();
      setTimeout(function () {
        showToast('🏆 新纪录！WPM ' + wpm);
      }, 200);
    }

    setTimeout(function () {
      resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }

  /* ================= 实时统计 ================= */
  function updateStats() {
    if (!isStarted && elapsed === 0) return;
    var elapsedMin = elapsed / 60;
    if (elapsedMin > 0.005) {
      var cpm = Math.round(correctTyped / elapsedMin);
      var wpm = state.lang === 'en' ? Math.round(cpm / 5) : cpm;
      var acc = totalTyped > 0 ? Math.round((correctTyped / totalTyped) * 100) : 100;
      if (acc < 0) acc = 0;
      wpmEl.textContent = wpm;
      cpmEl.textContent = cpm;
      accEl.textContent = acc + '%';
    }
    comboEl.textContent = combo;
  }

  /* ================= D3 初始化 ================= */
  function initD3() {
    if (!D3) return;
    if (chartCanvas) chartCanvas.style.display = 'none';
    if (histChart) histChart.style.display = 'none';

    var wpmWrap = document.querySelector('.tt-chart-wrap');
    if (wpmWrap) {
      D3.select(wpmWrap).append('svg')
        .attr('class', 'tt-chart-svg')
        .style('width', '100%')
        .style('height', '100%')
        .style('display', 'block');
    }
    var histWrap = document.querySelector('.tt-history-chart-wrap');
    if (histWrap) {
      D3.select(histWrap).append('svg')
        .attr('class', 'tt-hist-svg')
        .style('width', '100%')
        .style('height', '100%')
        .style('display', 'block');
    }
  }

  /* ================= WPM 曲线 ================= */
  function recordWpmSample() {
    if (elapsed <= 0) return;
    var elapsedMin = elapsed / 60;
    var cpm = Math.round(correctTyped / elapsedMin);
    var wpm = state.lang === 'en' ? Math.round(cpm / 5) : cpm;
    wpmHistory.push(Math.max(0, wpm));
    drawWpmChart();
  }

  function drawWpmChart() {
    if (D3) { drawWpmChartD3(); return; }
    drawWpmChartCanvas();
  }

  function drawWpmChartD3() {
    if (!D3) return;
    var wrap = document.querySelector('.tt-chart-wrap');
    if (!wrap) return;
    var W = wrap.clientWidth || 800;
    var H = wrap.clientHeight || 70;
    if (W === 0 || H === 0) return;

    var svg = D3.select(wrap).select('svg.tt-chart-svg');
    if (svg.empty()) {
      svg = D3.select(wrap).append('svg').attr('class', 'tt-chart-svg')
        .style('width', '100%').style('height', '100%').style('display', 'block');
    }
    svg.attr('viewBox', '0 0 ' + W + ' ' + H)
       .attr('preserveAspectRatio', 'none');
    svg.selectAll('*').remove();

    if (wpmHistory.length < 1) {
      svg.append('text')
        .attr('x', W / 2).attr('y', H / 2)
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('fill', 'var(--tt-text-faint)')
        .attr('font-size', 11)
        .text('WPM 曲线（开始后实时绘制）');
      return;
    }

    var n = wpmHistory.length;
    var maxWpm = Math.max(40, D3.max(wpmHistory) * 1.15);

    var x = D3.scaleLinear().domain([0, Math.max(1, n - 1)]).range([8, W - 8]);
    var y = D3.scaleLinear().domain([0, maxWpm]).range([H - 8, 8]);

    [0.25, 0.5, 0.75].forEach(function (p) {
      svg.append('line')
        .attr('x1', 0).attr('x2', W)
        .attr('y1', H * p).attr('y2', H * p)
        .attr('stroke', 'var(--tt-border)').attr('stroke-opacity', 0.3);
    });

    var areaGen = D3.area()
      .x(function (d, i) { return x(i); })
      .y0(H - 8)
      .y1(function (d) { return y(d); });

    svg.append('path')
      .datum(wpmHistory)
      .attr('fill', 'rgba(138, 90, 43, 0.15)')
      .attr('d', areaGen);

    var lineGen = D3.line()
      .x(function (d, i) { return x(i); })
      .y(function (d) { return y(d); })
      .curve(D3.curveMonotoneX);

    svg.append('path')
      .datum(wpmHistory)
      .attr('fill', 'none')
      .attr('stroke', 'var(--tt-accent)')
      .attr('stroke-width', 2.2)
      .attr('d', lineGen);

    svg.append('circle')
      .attr('cx', x(n - 1))
      .attr('cy', y(wpmHistory[n - 1]))
      .attr('r', 3.5)
      .attr('fill', 'var(--tt-accent)')
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5);
  }

  function drawWpmChartCanvas() {
    var ctx = chartCanvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var W = chartCanvas.clientWidth || 800;
    var H = chartCanvas.clientHeight || 70;
    chartCanvas.width = W * dpr;
    chartCanvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--tt-border') || '#ddcfb3';
    ctx.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      var y = (H / 4) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y);
      ctx.globalAlpha = 0.3; ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (wpmHistory.length < 1) {
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--tt-text-faint') || '#a0947c';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('WPM 曲线（开始后实时绘制）', W / 2, H / 2);
      return;
    }

    var padLeft = 8, padRight = 8, padTop = 8, padBottom = 8;
    var chartW = W - padLeft - padRight;
    var chartH = H - padTop - padBottom;

    var maxWpm = 0;
    for (var j = 0; j < wpmHistory.length; j++) {
      if (wpmHistory[j] > maxWpm) maxWpm = wpmHistory[j];
    }
    maxWpm = Math.max(40, maxWpm * 1.15);

    function xPos(idx) {
      if (wpmHistory.length === 1) return padLeft + chartW / 2;
      return padLeft + (idx / (wpmHistory.length - 1)) * chartW;
    }
    function yPos(v) { return padTop + chartH - (v / maxWpm) * chartH; }

    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(wpmHistory[0]));
    for (var k = 1; k < wpmHistory.length; k++) {
      ctx.lineTo(xPos(k), yPos(wpmHistory[k]));
    }
    ctx.lineTo(xPos(wpmHistory.length - 1), padTop + chartH);
    ctx.lineTo(xPos(0), padTop + chartH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(138, 90, 43, 0.15)';
    ctx.fill();

    ctx.beginPath();
    for (var m = 0; m < wpmHistory.length; m++) {
      var px = xPos(m), py = yPos(wpmHistory[m]);
      if (m === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--tt-accent') || '#8a5a2b';
    ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();

    var lastIdx = wpmHistory.length - 1;
    ctx.beginPath();
    ctx.arc(xPos(lastIdx), yPos(wpmHistory[lastIdx]), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--tt-accent') || '#8a5a2b';
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  /* ================= 成绩等级 ================= */
  function getGrade(wpm) {
    if (wpm < 20) return { grade: 'D', label: '初学者', color: '#9e9e9e' };
    if (wpm < 40) return { grade: 'C', label: '基础', color: '#ff9800' };
    if (wpm < 60) return { grade: 'B', label: '良好', color: '#4caf50' };
    if (wpm < 80) return { grade: 'A', label: '熟练', color: '#2196f3' };
    if (wpm < 100) return { grade: 'S', label: '优秀', color: '#9c27b0' };
    return { grade: 'SS', label: '大师', color: '#f44336' };
  }

  function updateGrade(wpm) {
    if (!gradeEl) return;
    var info = getGrade(wpm);
    gradeEl.innerHTML =
      '<span class="tt-grade-letter" style="background:' + info.color + '22;color:' + info.color + '">' +
        info.grade +
      '</span>' +
      '<span class="tt-grade-label">' + info.label + '</span>';
  }

  /* ================= 键盘热力图 ================= */
  function renderHeatmap() {
    if (!heatmapWrap || !heatmapEl) return;
    var hasData = false;
    for (var k in keyStats) {
      if (keyStats[k].total > 0) { hasData = true; break; }
    }
    if (!hasData) { heatmapWrap.hidden = true; return; }

    heatmapEl.innerHTML = '';

    KB_ROWS.forEach(function (row) {
      var rowEl = document.createElement('div');
      rowEl.className = 'tt-heatmap-row';
      row.forEach(function (k) {
        var cell = document.createElement('div');
        cell.className = 'tt-heatmap-key';
        cell.textContent = k.toUpperCase();
        var s = keyStats[k];
        if (s && s.total > 0) {
          var errRate = s.errors / s.total;
          var color;
          if (D3) {
            color = D3.interpolateReds(errRate);
          } else {
            color = 'rgba(231, 76, 60, ' + errRate + ')';
          }
          cell.style.background = color;
          if (errRate > 0.15) cell.classList.add('dark');
          cell.title = k.toUpperCase() + '：' + s.total + ' 次 / 错 ' + s.errors +
                       ' 次（准确率 ' + Math.round((1 - errRate) * 100) + '%）';
        } else {
          cell.title = k.toUpperCase() + '：未测试';
        }
        rowEl.appendChild(cell);
      });
      heatmapEl.appendChild(rowEl);
    });

    heatmapWrap.hidden = false;
  }

  /* ================= 错误字符 ================= */
  function renderErrorChars() {
    var entries = [];
    for (var k in errorChars) entries.push({ ch: k, n: errorChars[k] });
    if (entries.length === 0) { errorCharsWrap.hidden = true; return; }
    entries.sort(function (a, b) { return b.n - a.n; });
    var max = Math.min(entries.length, 12);
    errorCharsList.innerHTML = '';
    for (var i = 0; i < max; i++) {
      var e = entries[i];
      var elc = document.createElement('div');
      elc.className = 'tt-error-char';
      elc.innerHTML = escHtml(e.ch === ' ' ? '␣' : e.ch) + '<span>×' + e.n + '</span>';
      errorCharsList.appendChild(elc);
    }
    errorCharsWrap.hidden = false;
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ================= 输入处理 ================= */
  inputEl.addEventListener('compositionstart', function () { isComposing = true; });
  inputEl.addEventListener('compositionend', function () {
    isComposing = false;
    handleInput();
  });
  inputEl.addEventListener('input', function () {
    if (!isComposing) handleInput();
  });

  function handleInput() {
    if (!isStarted) return;
    inputEl.value = inputEl.value.replace(/[\r\n]/g, '');
    var text = inputEl.value;
    var chars = textDisplay.querySelectorAll('.tt-char');

    totalTyped = text.length;
    correctTyped = 0;

    var prevLen = (handleInput._prevLen || 0);
    var newTyped = text.substring(prevLen);

    for (var i = 0; i < chars.length; i++) {
      chars[i].classList.remove('correct', 'incorrect', 'correct-space');
      if (i < text.length) {
        if (text[i] === currentText[i]) {
          chars[i].classList.add('correct');
          correctTyped++;
        } else {
          chars[i].classList.add('incorrect');
        }
      }
    }

    if (text.length > currentText.length) {
      correctTyped -= (text.length - currentText.length);
    }
    if (correctTyped < 0) correctTyped = 0;

    if (text.length > prevLen) {
      for (var j = 0; j < newTyped.length; j++) {
        var pos = prevLen + j;
        if (pos >= currentText.length) break;
        var typedChar = text[pos];
        var expectedChar = currentText[pos];

        // 追踪每个字母键的统计
        if (/^[a-zA-Z]$/.test(expectedChar)) {
          var lower = expectedChar.toLowerCase();
          if (!keyStats[lower]) keyStats[lower] = { total: 0, errors: 0 };
          keyStats[lower].total++;
        }

        if (typedChar === expectedChar) {
          combo++;
          if (combo > maxCombo) maxCombo = combo;
          playTick();
          flashKey(expectedChar);
        } else {
          if (/^[a-zA-Z]$/.test(expectedChar)) {
            keyStats[expectedChar.toLowerCase()].errors++;
          }
          combo = 0;
          var key = expectedChar === ' ' ? '␣' : expectedChar;
          errorChars[key] = (errorChars[key] || 0) + 1;
          playError();
        }
      }
    } else if (text.length < prevLen) {
      combo = 0;
    }
    handleInput._prevLen = text.length;

    updateCurrentChar(text.length);
    updateStats();

    if (state.mode === 'words' && text.length >= currentText.length) {
      finishTest();
    }
  }

  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      resetTest();
    }
  });

  /* ================= 结果操作 ================= */
  startBtn.addEventListener('click', startTest);
  restartBtn.addEventListener('click', resetTest);
  againBtn.addEventListener('click', resetTest);

  /* ================= 参数变更 ================= */
  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      modeBtns.forEach(function (b) { b.classList.remove('active'); });
      this.classList.add('active');
      state.mode = this.dataset.mode;
      updateLimitOptions();
      resetTest();
    });
  });

  langSelect.addEventListener('change', function () {
    state.lang = this.value;
    saveSettings();
    resetTest();
  });
  sourceSelect.addEventListener('change', function () {
    state.source = this.value;
    customWrap.hidden = state.source !== 'custom';
    saveSettings();
    resetTest();
  });
  diffSelect.addEventListener('change', function () {
    state.difficulty = this.value;
    saveSettings();
    resetTest();
  });
  limitSelect.addEventListener('change', function () {
    state.limit = parseInt(this.value, 10);
    resetTest();
  });

  function updateLimitOptions() {
    limitSelect.innerHTML = '';
    if (state.mode === 'time') {
      limitSelect.innerHTML =
        '<option value="15">15秒</option>' +
        '<option value="30">30秒</option>' +
        '<option value="60" selected>60秒</option>' +
        '<option value="120">120秒</option>';
      state.limit = 60;
    } else {
      limitSelect.innerHTML =
        '<option value="10">10词</option>' +
        '<option value="25">25词</option>' +
        '<option value="50" selected>50词</option>' +
        '<option value="100">100词</option>';
      state.limit = 50;
    }
  }

  /* ================= 自定义文本 ================= */
  customApply.addEventListener('click', function () {
    var t = customText.value.trim();
    if (t.length < 20) { showToast('自定义文本至少 20 个字符'); return; }
    state.customText = t;
    state.source = 'custom';
    sourceSelect.value = 'custom';
    saveSettings();
    resetTest();
    showToast('✅ 已应用自定义文本');
  });
  customClear.addEventListener('click', function () {
    customText.value = '';
    state.customText = '';
    saveSettings();
    showToast('🧹 已清除自定义文本');
  });

  /* ================= 顶栏按钮 ================= */
  btnTheme.addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.body.classList.toggle('theme-dark', state.theme === 'dark');
    btnTheme.textContent = state.theme === 'dark' ? '☀️' : '🌙';
    saveSettings();
    drawWpmChart();
  });

  btnSound.addEventListener('click', function () {
    state.sound = !state.sound;
    btnSound.classList.toggle('active', state.sound);
    btnSound.textContent = state.sound ? '🔊' : '🔇';
    saveSettings();
    if (state.sound) ensureAudio();
    showToast(state.sound ? '🔊 音效已开启' : '🔇 音效已关闭');
  });

  btnCountdown.addEventListener('click', function () {
    state.countdown = !state.countdown;
    btnCountdown.classList.toggle('active', state.countdown);
    saveSettings();
    showToast(state.countdown ? '⏱ 倒计时已开启' : '⏱ 倒计时已关闭');
  });

  btnKeyboard.addEventListener('click', function () {
    state.keyboard = !state.keyboard;
    btnKeyboard.classList.toggle('active', state.keyboard);
    keyboardEl.classList.toggle('hidden', !state.keyboard);
    saveSettings();
    updateKeyboard();
  });

  function toggleFocusMode() {
    state.focusMode = !state.focusMode;
    document.body.classList.toggle('tt-focus-mode', state.focusMode);
    if (btnFocus) btnFocus.classList.toggle('active', state.focusMode);
    showToast(state.focusMode ? '🎯 已进入专注模式' : '退出专注模式');
  }
  if (btnFocus) btnFocus.addEventListener('click', toggleFocusMode);
  if (focusExitBtn) focusExitBtn.addEventListener('click', toggleFocusMode);

  /* ================= 复制成绩 ================= */
  function buildStatsText() {
    if (!lastResult) return '';
    var grade = getGrade(lastResult.wpm);
    return [
      '⌨️ 打字速度测试成绩',
      '──────────────────',
      '🏆 WPM：' + lastResult.wpm + ' （' + grade.grade + ' · ' + grade.label + '）',
      '📊 CPM：' + lastResult.cpm,
      '✅ 正确率：' + lastResult.acc + '%',
      '🔥 最长连击：' + lastResult.combo,
      '🌐 语言：' + (state.lang === 'en' ? 'English' : '中文'),
      '⚙️ 模式：' + (state.mode === 'time' ? state.limit + '秒' : state.limit + '词'),
      '📅 时间：' + new Date().toLocaleString('zh-CN'),
      '',
      '— 由「打字速度统计器」生成'
    ].join('\n');
  }

  function initClipboard() {
    if (!Clipboard || !copyStatsBtn) return;
    var cb = new Clipboard(copyStatsBtn, {
      text: function () { return buildStatsText(); }
    });
    cb.on('success', function () { showToast('📋 成绩已复制到剪贴板'); });
    cb.on('error', function () { showToast('❌ 复制失败，请手动选择'); });
  }

  /* ================= 分享图片 ================= */
  var SHARE_STYLES = [
    { bg1: '#fdf6e3', bg2: '#f2e6cc', accent: '#8a5a2b', text: '#3d3226', sub: '#7a6a52' },
    { bg1: '#eaf4e2', bg2: '#d3e6c6', accent: '#3f7a45', text: '#2f4030', sub: '#5c7355' },
    { bg1: '#fdeef1', bg2: '#f7d8e0', accent: '#c15a7c', text: '#4a2b33', sub: '#8a5a67' },
    { bg1: '#232838', bg2: '#0e1118', accent: '#e0b04a', text: '#f0e6d2', sub: '#a9b2c3' }
  ];
  var shareStyleIdx = 0;
  var lastResult = null;

  function drawShareCard() {
    if (!lastResult) return;
    var ctx = shareCanvas.getContext('2d');
    var W = shareCanvas.width, H = shareCanvas.height;
    var s = SHARE_STYLES[shareStyleIdx % SHARE_STYLES.length];

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, s.bg1); g.addColorStop(1, s.bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (var i = 0; i < 800; i++) {
      ctx.globalAlpha = Math.random() * 0.05; ctx.fillStyle = s.accent;
      ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
    }
    ctx.restore();

    ctx.strokeStyle = s.accent; ctx.globalAlpha = 0.6; ctx.lineWidth = 3;
    ctx.strokeRect(52, 52, W - 104, H - 104);
    ctx.globalAlpha = 0.25; ctx.lineWidth = 1.5;
    ctx.strokeRect(74, 74, W - 148, H - 148); ctx.globalAlpha = 1;

    ctx.font = '500 34px "LXGW WenKai", "PingFang SC", "Microsoft YaHei", serif';
    ctx.fillStyle = s.sub; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('· TYPING TEST ·', W / 2, 150);

    ctx.font = '900 260px "JetBrains Mono", "LXGW WenKai", monospace';
    ctx.fillStyle = s.accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(lastResult.wpm), W / 2, 400);

    var grade = getGrade(lastResult.wpm);
    ctx.font = '700 60px "JetBrains Mono", monospace';
    ctx.fillStyle = grade.color;
    ctx.fillText(grade.grade + ' · ' + grade.label, W / 2, 500);

    ctx.font = '500 40px "LXGW WenKai", "PingFang SC", "Microsoft YaHei", serif';
    ctx.fillStyle = s.text;
    ctx.fillText('WPM', W / 2, 590);

    ctx.strokeStyle = s.accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 240, 650); ctx.lineTo(W / 2 + 240, 650); ctx.stroke();
    ctx.globalAlpha = 1;

    var cols = [
      { label: '字符/分', value: String(lastResult.cpm) },
      { label: '正确率', value: lastResult.acc + '%' },
      { label: '最长连击', value: String(lastResult.combo) }
    ];
    cols.forEach(function (c, idx) {
      var cx = W / 2 + (idx - 1) * 260;
      ctx.font = '600 52px "JetBrains Mono", "LXGW WenKai", monospace';
      ctx.fillStyle = s.accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(c.value, cx, 740);
      ctx.font = '400 28px "LXGW WenKai", "PingFang SC", "Microsoft YaHei", serif';
      ctx.fillStyle = s.sub; ctx.fillText(c.label, cx, 790);
    });

    ctx.font = '400 26px "LXGW WenKai", "PingFang SC", "Microsoft YaHei", serif';
    ctx.fillStyle = s.sub; ctx.globalAlpha = 0.8;
    var modeLabel = state.mode === 'time' ? state.limit + '秒' : state.limit + '词';
    var diffLabel = { easy: '初级', normal: '中级', hard: '高级' }[state.difficulty] || '';
    var langLabel = state.lang === 'en' ? 'English' : '中文';
    ctx.fillText(langLabel + ' · ' + modeLabel + ' · ' + diffLabel, W / 2, 900);
    ctx.fillText('TOOLS · 打字速度测试', W / 2, H - 130);
    ctx.globalAlpha = 1;
  }

  shareBtn.addEventListener('click', function () {
    if (!lastResult) { showToast('没有成绩可分享'); return; }
    shareModal.hidden = false;
    document.body.style.overflow = 'hidden';
    drawShareCard();
  });
  shareClose.addEventListener('click', function () {
    shareModal.hidden = true;
    document.body.style.overflow = '';
  });
  shareModal.addEventListener('click', function (e) {
    if (e.target === shareModal) {
      shareModal.hidden = true;
      document.body.style.overflow = '';
    }
  });
  shareStyleBtn.addEventListener('click', function () {
    shareStyleIdx = (shareStyleIdx + 1) % SHARE_STYLES.length;
    drawShareCard();
  });
  shareDownload.addEventListener('click', function () {
    if (!lastResult) return;
    shareCanvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'typing-' + lastResult.wpm + 'wpm.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 800);
      showToast('⬇️ 图片已下载');
    }, 'image/png');
  });

  /* ================= CSV 导出 ================= */
  exportBtn.addEventListener('click', function () {
    if (!lastResult) { showToast('没有成绩可导出'); return; }
    var lines = [];
    lines.push('字段,数值');
    lines.push('WPM,' + lastResult.wpm);
    lines.push('等级,' + getGrade(lastResult.wpm).grade);
    lines.push('字符/分,' + lastResult.cpm);
    lines.push('正确率,' + lastResult.acc + '%');
    lines.push('最长连击,' + lastResult.combo);
    lines.push('语言,' + (state.lang === 'en' ? 'English' : '中文'));
    lines.push('模式,' + (state.mode === 'time' ? '限时' : '限字'));
    lines.push('限制,' + state.limit);
    lines.push('文本类型,' + state.source);
    lines.push('难度,' + state.difficulty);
    lines.push('时间,' + new Date().toISOString());
    var csv = lines.join('\r\n');
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    var d = new Date();
    var ts = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'typing-' + ts + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 800);
    showToast('📤 已导出 CSV');
  });

  /* ================= 历史记录 ================= */
  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function addHistoryRecord(rec) {
    try {
      var arr = loadHistory();
      arr.unshift(rec);
      if (arr.length > 30) arr.length = 30;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));
      lastResult = rec;
    } catch (e) { /* ignore */ }
  }

  function renderHistory() {
    var arr = loadHistory();
    if (arr.length === 0) {
      histList.innerHTML = '<p class="tt-history-empty">暂无记录</p>';
    } else {
      histList.innerHTML = arr.map(function (r) {
        var d = new Date(r.ts);
        var time = String(d.getMonth() + 1).padStart(2, '0') + '/' +
                   String(d.getDate()).padStart(2, '0') + ' ' +
                   String(d.getHours()).padStart(2, '0') + ':' +
                   String(d.getMinutes()).padStart(2, '0');
        var modeLabel = r.mode === 'time' ? r.limit + '秒' : r.limit + '词';
        var langLabel = r.lang === 'en' ? 'EN' : '中';
        var grade = getGrade(r.wpm);
        return '<div class="tt-history-item">' +
          '<div class="tt-history-meta">' +
            '<span>' + langLabel + ' · ' + modeLabel + ' · ' + r.source + '</span>' +
            '<span>' + time + '</span>' +
          '</div>' +
          '<div class="tt-history-item-row">' +
            '<span class="tt-history-wpm">' + r.wpm + ' WPM</span>' +
            '<div class="tt-history-stats">' +
              '<span class="tt-history-grade" style="color:' + grade.color + '">' + grade.grade + '</span>' +
              '<span>' + r.cpm + ' CPM</span>' +
              '<span>' + r.acc + '%</span>' +
              '<span>🔥' + r.combo + '</span>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    drawHistoryChart(arr);
  }

  function drawHistoryChart(arr) {
    if (D3) { drawHistoryChartD3(arr); return; }
    drawHistoryChartCanvas(arr);
  }

  function drawHistoryChartD3(arr) {
    if (!D3 || !histChart) return;
    var wrap = histChart.parentNode;
    var W = wrap.clientWidth || 320;
    var H = wrap.clientHeight || 100;

    var svg = D3.select(wrap).select('svg.tt-hist-svg');
    if (svg.empty()) {
      svg = D3.select(wrap).append('svg').attr('class', 'tt-hist-svg')
        .style('width', '100%').style('height', '100%').style('display', 'block');
    }
    svg.attr('viewBox', '0 0 ' + W + ' ' + H)
       .attr('preserveAspectRatio', 'none');
    svg.selectAll('*').remove();

    if (arr.length === 0) {
      svg.append('text')
        .attr('x', W / 2).attr('y', H / 2)
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('fill', 'var(--tt-text-faint)').attr('font-size', 11)
        .text('暂无数据');
      return;
    }

    var recent = arr.slice(0, 15).reverse();
    var pad = 10;
    var chartW = W - pad * 2;
    var chartH = H - pad * 2;

    var maxVal = 0;
    recent.forEach(function (r) { if (r.wpm > maxVal) maxVal = r.wpm; });
    maxVal = Math.max(20, maxVal * 1.2);

    var x = D3.scaleLinear()
      .domain([0, Math.max(1, recent.length - 1)])
      .range([pad, pad + chartW]);
    var y = D3.scaleLinear()
      .domain([0, maxVal])
      .range([pad + chartH, pad]);

    var areaGen = D3.area()
      .x(function (d, i) { return x(i); })
      .y0(pad + chartH)
      .y1(function (d) { return y(d.wpm); });

    svg.append('path')
      .datum(recent)
      .attr('fill', 'rgba(127, 174, 106, 0.2)')
      .attr('d', areaGen);

    var lineGen = D3.line()
      .x(function (d, i) { return x(i); })
      .y(function (d) { return y(d.wpm); })
      .curve(D3.curveMonotoneX);

    svg.append('path')
      .datum(recent)
      .attr('fill', 'none')
      .attr('stroke', '#7fae6a')
      .attr('stroke-width', 2)
      .attr('d', lineGen);

    svg.append('g')
      .selectAll('circle')
      .data(recent)
      .join('circle')
      .attr('cx', function (d, i) { return x(i); })
      .attr('cy', function (d) { return y(d.wpm); })
      .attr('r', 2.5)
      .attr('fill', '#7fae6a');

    svg.append('text')
      .attr('x', pad).attr('y', pad + 8)
      .attr('fill', 'var(--tt-text-faint)')
      .attr('font-size', 10)
      .attr('font-family', 'JetBrains Mono, monospace')
      .text('max ' + Math.round(maxVal) + ' WPM');
  }

  function drawHistoryChartCanvas(arr) {
    var ctx = histChart.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var W = histChart.clientWidth || 320;
    var H = histChart.clientHeight || 100;
    histChart.width = W * dpr;
    histChart.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (arr.length === 0) {
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--tt-text-faint') || '#a0947c';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('暂无数据', W / 2, H / 2);
      return;
    }

    var recent = arr.slice(0, 15).reverse();
    var pad = 10;
    var chartW = W - pad * 2;
    var chartH = H - pad * 2;

    var maxVal = 0;
    recent.forEach(function (r) { if (r.wpm > maxVal) maxVal = r.wpm; });
    maxVal = Math.max(20, maxVal * 1.2);

    function xPos(i) {
      if (recent.length === 1) return W / 2;
      return pad + (i / (recent.length - 1)) * chartW;
    }
    function yPos(v) { return pad + chartH - (v / maxVal) * chartH; }

    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(recent[0].wpm));
    for (var i = 1; i < recent.length; i++) ctx.lineTo(xPos(i), yPos(recent[i].wpm));
    ctx.lineTo(xPos(recent.length - 1), pad + chartH);
    ctx.lineTo(xPos(0), pad + chartH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(127, 174, 106, 0.2)'; ctx.fill();

    ctx.beginPath();
    for (var j = 0; j < recent.length; j++) {
      var px = xPos(j), py = yPos(recent[j].wpm);
      if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#7fae6a'; ctx.lineWidth = 2; ctx.stroke();

    recent.forEach(function (r, k) {
      ctx.beginPath();
      ctx.arc(xPos(k), yPos(r.wpm), 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#7fae6a'; ctx.fill();
    });

    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--tt-text-faint') || '#a0947c';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('max ' + Math.round(maxVal) + ' WPM', pad, 2);
  }

  function openHistory() {
    histBackdrop.hidden = false;
    histDrawer.classList.add('open');
    renderHistory();
  }
  function closeHistory() {
    histBackdrop.hidden = true;
    histDrawer.classList.remove('open');
  }
  btnHistory.addEventListener('click', openHistory);
  historyBtnRes.addEventListener('click', openHistory);
  histClose.addEventListener('click', closeHistory);
  histBackdrop.addEventListener('click', closeHistory);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && histDrawer.classList.contains('open')) closeHistory();
    if (e.key === 'Escape' && state.focusMode) toggleFocusMode();
  });
  histClear.addEventListener('click', function () {
    if (!confirm('清空全部历史记录？')) return;
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    renderHistory();
    showToast('🗑 历史记录已清空');
  });

  /* ================= 彩带 ================= */
  var confettiPieces = [];
  var confettiRaf = null;
  function fireConfetti() {
    var cvs = confettiCanvas;
    var dpr = window.devicePixelRatio || 1;
    cvs.width = window.innerWidth * dpr;
    cvs.height = window.innerHeight * dpr;
    var ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cvs.classList.add('show');

    confettiPieces = [];
    var colors = ['#e0b04a', '#d9794a', '#7fae6a', '#4f95c2', '#8e63c0', '#c95572'];
    for (var i = 0; i < 180; i++) {
      confettiPieces.push({
        x: window.innerWidth / 2 + (Math.random() - 0.5) * 200,
        y: -20 - Math.random() * 100,
        vx: (Math.random() - 0.5) * 8,
        vy: 2 + Math.random() * 4,
        w: 6 + Math.random() * 8,
        h: 4 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.3
      });
    }

    var startTime = Date.now();
    function tick() {
      var now = Date.now();
      var elapsedT = now - startTime;
      if (elapsedT > 3500) {
        cvs.classList.remove('show');
        ctx.clearRect(0, 0, cvs.width, cvs.height);
        return;
      }
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var gravity = 0.15;
      var alive = false;
      confettiPieces.forEach(function (p) {
        p.vy += gravity; p.x += p.vx; p.y += p.vy; p.vx *= 0.995; p.rot += p.vrot;
        if (p.y > window.innerHeight + 50) return;
        alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - elapsedT / 3500);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (alive) confettiRaf = requestAnimationFrame(tick);
      else cvs.classList.remove('show');
    }
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    tick();
  }

  /* ================= 初始化 ================= */
  function init() {
    loadSettings();
    applySettingsToUI();
    buildKeyboard();
    initD3();
    initClipboard();
    btnSound.textContent = state.sound ? '🔊' : '🔇';
    updateLimitOptions();
    resetTest();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        drawWpmChart();
        if (histDrawer.classList.contains('open')) renderHistory();
      }, 200);
    });
  }

  init();
})();
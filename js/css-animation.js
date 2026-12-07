/* js/css-animation.js - GSAP + Anime.js 增强版（修复版） */
(function () {
  'use strict';

  /* ================= 预设动画数据 (CSS) ================= */
  var PRESETS = [
    { group: 'Attention（吸引注意）', items: [
      { name: 'bounce', label: '弹跳 Bounce' }, { name: 'flash', label: '闪烁 Flash' },
      { name: 'pulse', label: '脉冲 Pulse' }, { name: 'rubberBand', label: '橡皮筋 Rubber Band' },
      { name: 'shakeX', label: '左右抖 Shake X' }, { name: 'shakeY', label: '上下抖 Shake Y' },
      { name: 'headShake', label: '摇头 Head Shake' }, { name: 'swing', label: '摇摆 Swing' },
      { name: 'tada', label: '惊叹 Tada' }, { name: 'wobble', label: '摇晃 Wobble' },
      { name: 'jello', label: '果冻 Jello' }, { name: 'heartBeat', label: '心跳 Heart Beat' }
    ]},
    { group: 'Fading（淡入淡出）', items: [
      { name: 'fadeIn', label: '淡入 Fade In' }, { name: 'fadeInUp', label: '向上淡入' },
      { name: 'fadeInDown', label: '向下淡入' }, { name: 'fadeOut', label: '淡出 Fade Out' },
      { name: 'fadeInLeft', label: '向左淡入' }, { name: 'fadeInRight', label: '向右淡入' },
      { name: 'zoomIn', label: '放大淡入' }, { name: 'zoomOut', label: '缩小淡出' }
    ]},
    { group: 'Entrance（入场）', items: [
      { name: 'slideInUp', label: '从下进入' }, { name: 'slideInDown', label: '从上进入' },
      { name: 'slideInLeft', label: '从左进入' }, { name: 'slideInRight', label: '从右进入' },
      { name: 'backInUp', label: '回弹进入' }, { name: 'rollIn', label: '滚入 Roll In' }
    ]},
    { group: 'Special（新特效）', items: [
      { name: 'glow', label: '发光 Glow' }, { name: 'float', label: '浮动 Float' },
      { name: 'spin', label: '旋转 Spin' }, { name: 'glitch', label: '故障 Glitch' },
      { name: 'blink', label: '闪烁 Blink' }, { name: 'flipX', label: '翻转 Flip X' },
      { name: 'breathing', label: '呼吸 Breathing' }, { name: 'typing', label: '打字 Typing' }
    ]}
  ];

  function getKeyframesCSS(name) {
    var k = '';
    switch (name) {
      case 'bounce': k = `from, 20%, 53%, to { transform: translate3d(0,0,0); }\n20%, 53% { animation-timing-function: cubic-bezier(0.215, 0.61, 0.355, 1); }\n40%, 43% { transform: translate3d(0, -30px, 0) scaleY(1.1); animation-timing-function: cubic-bezier(0.755, 0.05, 0.855, 0.06); }\n70% { transform: translate3d(0, -15px, 0) scaleY(1.05); animation-timing-function: cubic-bezier(0.755, 0.05, 0.855, 0.06); }\n80% { transform: translate3d(0,0,0) scaleY(0.95); }\n90% { transform: translate3d(0, -4px, 0) scaleY(1.02); }`; break;
      case 'flash': k = `from, 50%, to { opacity: 1; }\n25%, 75% { opacity: 0; }`; break;
      case 'pulse': k = `from { transform: scale3d(1, 1, 1); }\n50% { transform: scale3d(1.05, 1.05, 1.05); }\nto { transform: scale3d(1, 1, 1); }`; break;
      case 'rubberBand': k = `from { transform: scale3d(1, 1, 1); }\n30% { transform: scale3d(1.25, 0.75, 1); }\n40% { transform: scale3d(0.75, 1.25, 1); }\n50% { transform: scale3d(1.15, 0.85, 1); }\n65% { transform: scale3d(0.95, 1.05, 1); }\n75% { transform: scale3d(1.05, 0.95, 1); }\nto { transform: scale3d(1, 1, 1); }`; break;
      case 'shakeX': k = `from, to { transform: translate3d(0, 0, 0); }\n10%, 30%, 50%, 70%, 90% { transform: translate3d(-10px, 0, 0); }\n20%, 40%, 60%, 80% { transform: translate3d(10px, 0, 0); }`; break;
      case 'shakeY': k = `from, to { transform: translate3d(0, 0, 0); }\n10%, 30%, 50%, 70%, 90% { transform: translate3d(0, -10px, 0); }\n20%, 40%, 60%, 80% { transform: translate3d(0, 10px, 0); }`; break;
      case 'headShake': k = `0% { transform: translateX(0); }\n6.5% { transform: translateX(-6px) rotateY(-9deg); }\n18.5% { transform: translateX(5px) rotateY(7deg); }\n31.5% { transform: translateX(-3px) rotateY(-5deg); }\n43.5% { transform: translateX(2px) rotateY(3deg); }\n50% { transform: translateX(0); }`; break;
      case 'swing': k = `20% { transform: rotate3d(0, 0, 1, 15deg); }\n40% { transform: rotate3d(0, 0, 1, -10deg); }\n60% { transform: rotate3d(0, 0, 1, 5deg); }\n80% { transform: rotate3d(0, 0, 1, -5deg); }\nto { transform: rotate3d(0, 0, 1, 0deg); }`; break;
      case 'tada': k = `from { transform: scale3d(1, 1, 1); }\n10%, 20% { transform: scale3d(0.9, 0.9, 0.9) rotate3d(0, 0, 1, -3deg); }\n30%, 50%, 70%, 90% { transform: scale3d(1.1, 1.1, 1.1) rotate3d(0, 0, 1, 3deg); }\n40%, 60%, 80% { transform: scale3d(1.1, 1.1, 1.1) rotate3d(0, 0, 1, -3deg); }\nto { transform: scale3d(1, 1, 1); }`; break;
      case 'wobble': k = `from { transform: translate3d(0, 0, 0); }\n15% { transform: translate3d(-25%, 0, 0) rotate3d(0, 0, 1, -5deg); }\n30% { transform: translate3d(20%, 0, 0) rotate3d(0, 0, 1, 3deg); }\n45% { transform: translate3d(-15%, 0, 0) rotate3d(0, 0, 1, -3deg); }\n60% { transform: translate3d(10%, 0, 0) rotate3d(0, 0, 1, 2deg); }\n75% { transform: translate3d(-5%, 0, 0) rotate3d(0, 0, 1, -1deg); }\nto { transform: translate3d(0, 0, 0); }`; break;
      case 'jello': k = `from, 11.1%, to { transform: translate3d(0, 0, 0); }\n22.2% { transform: skewX(-12.5deg) skewY(-12.5deg); }\n33.3% { transform: skewX(6.25deg) skewY(6.25deg); }\n44.4% { transform: skewX(-3.125deg) skewY(-3.125deg); }\n55.5% { transform: skewX(1.5625deg) skewY(1.5625deg); }\n66.6% { transform: skewX(-0.78125deg) skewY(-0.78125deg); }\n77.7% { transform: skewX(0.390625deg) skewY(0.390625deg); }\n88.8% { transform: skewX(-0.1953125deg) skewY(-0.1953125deg); }`; break;
      case 'heartBeat': k = `0% { transform: scale(1); }\n14% { transform: scale(1.3); }\n28% { transform: scale(1); }\n42% { transform: scale(1.3); }\n70% { transform: scale(1); }`; break;
      case 'fadeIn': k = `from { opacity: 0; }\nto { opacity: 1; }`; break;
      case 'fadeInUp': k = `from { opacity: 0; transform: translate3d(0, 100%, 0); }\nto { opacity: 1; transform: translate3d(0, 0, 0); }`; break;
      case 'fadeInDown': k = `from { opacity: 0; transform: translate3d(0, -100%, 0); }\nto { opacity: 1; transform: translate3d(0, 0, 0); }`; break;
      case 'fadeInLeft': k = `from { opacity: 0; transform: translate3d(-100%, 0, 0); }\nto { opacity: 1; transform: translate3d(0, 0, 0); }`; break;
      case 'fadeInRight': k = `from { opacity: 0; transform: translate3d(100%, 0, 0); }\nto { opacity: 1; transform: translate3d(0, 0, 0); }`; break;
      case 'fadeOut': k = `from { opacity: 1; }\nto { opacity: 0; }`; break;
      case 'zoomIn': k = `from { opacity: 0; transform: scale3d(0.3, 0.3, 0.3); }\n50% { opacity: 1; }\nto { opacity: 1; transform: scale3d(1, 1, 1); }`; break;
      case 'zoomOut': k = `from { opacity: 1; transform: scale3d(1, 1, 1); }\n50% { opacity: 0; transform: scale3d(0.3, 0.3, 0.3); }\nto { opacity: 0; }`; break;
      case 'slideInUp': k = `from { transform: translate3d(0, 100%, 0); visibility: visible; }\nto { transform: translate3d(0, 0, 0); }`; break;
      case 'slideInDown': k = `from { transform: translate3d(0, -100%, 0); visibility: visible; }\nto { transform: translate3d(0, 0, 0); }`; break;
      case 'slideInLeft': k = `from { transform: translate3d(-100%, 0, 0); visibility: visible; }\nto { transform: translate3d(0, 0, 0); }`; break;
      case 'slideInRight': k = `from { transform: translate3d(100%, 0, 0); visibility: visible; }\nto { transform: translate3d(0, 0, 0); }`; break;
      case 'backInUp': k = `from { opacity: 0; transform: translateY(1200px) scale3d(0.9, 0.9, 0.9); }\nto { opacity: 1; transform: translateY(0) scale3d(1, 1, 1); }`; break;
      case 'rollIn': k = `from { opacity: 0; transform: translate3d(-100%, 0, 0) rotate3d(0, 0, 1, -120deg); }\nto { opacity: 1; transform: none; }`; break;
      case 'glow': k = `from { box-shadow: 0 0 5px #fff, 0 0 10px #fff, 0 0 15px #8a5a2b; }\n50% { box-shadow: 0 0 20px #fff, 0 0 30px #8a5a2b, 0 0 40px #8a5a2b; }\nto { box-shadow: 0 0 5px #fff, 0 0 10px #fff, 0 0 15px #8a5a2b; }`; break;
      case 'float': k = `0%, 100% { transform: translateY(0); }\n50% { transform: translateY(-20px); }`; break;
      case 'spin': k = `from { transform: rotate(0deg); }\nto { transform: rotate(360deg); }`; break;
      case 'glitch': k = `0% { transform: translate(0); }\n20% { transform: translate(-2px, 2px); }\n40% { transform: translate(-2px, -2px); }\n60% { transform: translate(2px, 2px); }\n80% { transform: translate(2px, -2px); }\n100% { transform: translate(0); }`; break;
      case 'blink': k = `0%, 49% { opacity: 1; }\n50%, 100% { opacity: 0; }`; break;
      case 'flipX': k = `from { transform: perspective(400px) rotate3d(1, 0, 0, 90deg); animation-timing-function: ease-in; opacity: 0; }\n40% { transform: perspective(400px) rotate3d(1, 0, 0, -20deg); animation-timing-function: ease-in; }\n60% { transform: perspective(400px) rotate3d(1, 0, 0, 10deg); opacity: 1; }\n80% { transform: perspective(400px) rotate3d(1, 0, 0, -5deg); }\nto { transform: perspective(400px) rotate3d(0, 0, 0, 0); }`; break;
      case 'breathing': k = `0%, 100% { transform: scale(1); opacity: 1; }\n50% { transform: scale(1.08); opacity: .75; }`; break;
      case 'typing': k = `from { width: 0; }\nto { width: 100%; }`; break;
      default: k = `from { opacity: 0; }\nto { opacity: 1; }`;
    }
    return '@keyframes ' + name + ' {\n  ' + k.split('\n').join('\n  ') + '\n}';
  }

  /* ================= 状态 ================= */
  var state = {
    activePanel: 'css',
    cssPreset: 'bounce', cssDuration: 1, cssDelay: 0, cssTiming: 'ease', cssIteration: 'infinite',
    cssShape: 'rect', cssText: '🎁', isPaused: false, filter: 'all'
  };

  var THEME_KEY = 'ca_theme_v2';
  var FAV_KEY = 'ca_favorites_v2';
  var HISTORY_KEY = 'ca_history_v2';
  var favorites = [];
  var history = [];

  var els = {};
  function cacheEls() {
    els.tabs = document.querySelectorAll('.ca-tab');
    els.panels = document.querySelectorAll('.ca-panel');
    els.sidebar = document.getElementById('ca-sidebar');

    // CSS Elements
    els.presetList = document.getElementById('ca-preset-list');
    els.search = document.getElementById('ca-search');
    els.filterBar = document.getElementById('ca-filter-bar');
    els.previewBox = document.getElementById('ca-preview-box');
    els.previewText = document.getElementById('ca-preview-text');
    els.btnReplay = document.getElementById('ca-btn-replay');
    els.btnPause = document.getElementById('ca-btn-pause');
    els.textInput = document.getElementById('ca-text-input');
    els.shapeSelect = document.getElementById('ca-shape');
    els.btnToggleGrid = document.getElementById('ca-toggle-grid');
    els.ctrlDuration = document.getElementById('ctrl-duration');
    els.valDuration = document.getElementById('val-duration');
    els.ctrlDelay = document.getElementById('ctrl-delay');
    els.valDelay = document.getElementById('val-delay');
    els.ctrlTiming = document.getElementById('ctrl-timing');
    els.ctrlIteration = document.getElementById('ctrl-iteration');
    els.cssCode = document.getElementById('ca-code-output');
    els.btnCopyCss = document.getElementById('ca-btn-copy');
    els.btnDownloadCss = document.getElementById('ca-btn-download-css');
    els.btnFav = document.getElementById('btn-fav');

    // GSAP Elements
    els.gsapPlay = document.getElementById('gsap-btn-play');
    els.gsapX = document.getElementById('gsap-x'); els.valGsapX = document.getElementById('val-gsap-x');
    els.gsapY = document.getElementById('gsap-y'); els.valGsapY = document.getElementById('val-gsap-y');
    els.gsapScale = document.getElementById('gsap-scale'); els.valGsapScale = document.getElementById('val-gsap-scale');
    els.gsapRotate = document.getElementById('gsap-rotate'); els.valGsapRotate = document.getElementById('val-gsap-rotate');
    els.gsapEase = document.getElementById('gsap-ease');
    els.gsapStagger = document.getElementById('gsap-stagger'); els.valGsapStagger = document.getElementById('val-gsap-stagger');
    els.gsapDuration = document.getElementById('gsap-duration'); els.valGsapDuration = document.getElementById('val-gsap-duration');
    els.gsapCode = document.getElementById('gsap-code-output');
    els.btnCopyGsap = document.getElementById('gsap-btn-copy');

    // Anime Elements
    els.animePlay = document.getElementById('anime-btn-play');
    els.animeTx = document.getElementById('anime-tx'); els.valAnimeTx = document.getElementById('val-anime-tx');
    els.animeTy = document.getElementById('anime-ty'); els.valAnimeTy = document.getElementById('val-anime-ty');
    els.animeScale = document.getElementById('anime-scale'); els.valAnimeScale = document.getElementById('val-anime-scale');
    els.animeRotate = document.getElementById('anime-rotate'); els.valAnimeRotate = document.getElementById('val-anime-rotate');
    els.animeOpacity = document.getElementById('anime-opacity'); els.valAnimeOpacity = document.getElementById('val-anime-opacity');
    els.animeEase = document.getElementById('anime-ease');
    els.animeStagger = document.getElementById('anime-stagger'); els.valAnimeStagger = document.getElementById('val-anime-stagger');
    els.animeDuration = document.getElementById('anime-duration'); els.valAnimeDuration = document.getElementById('val-anime-duration');
    els.animeCode = document.getElementById('anime-code-output');
    els.btnCopyAnime = document.getElementById('anime-btn-copy');

    // Global Elements
    els.btnTheme = document.getElementById('btn-theme');
    els.btnHistory = document.getElementById('btn-history');
    els.btnShare = document.getElementById('btn-share');
    els.historyCountEl = document.getElementById('history-count');
    els.drawer = document.getElementById('ca-drawer');
    els.drawerBackdrop = document.getElementById('ca-drawer-backdrop');
    els.drawerClose = document.getElementById('drawer-close');
    els.favList = document.getElementById('fav-list');
    els.historyList = document.getElementById('history-list');
    els.clearHistory = document.getElementById('clear-history');
    els.toast = document.getElementById('ca-toast');
  }

  /* ================= 基础工具 =================
   * 统一的元素/事件获取：元素不存在时返回 null，绑定前先判空，
   * 避免 "Cannot read properties of null" 中断整个脚本。 */
  function $(id) { return document.getElementById(id); }
  function on(el, evt, fn) {
    if (!el || !evt || typeof fn !== 'function') return false;
    el.addEventListener(evt, fn);
    return true;
  }
  function setText(el, text) { if (el) el.textContent = text; }
  function valOf(el) { return el ? el.value : ''; }

  var toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 1600);
  }
  function copyText(text) {
    if (!text) { showToast('没有内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast('✅ 已复制'); })['catch'](function () { fallbackCopy(text); });
    } else { fallbackCopy(text); }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta); showToast('✅ 已复制');
    } catch (e) { showToast('❌ 复制失败'); }
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function highlightCSS(code) {
    return escapeHtml(code)
      .replace(/@keyframes\s+([a-zA-Z0-9_-]+)/g, '<span class="token atrule">@keyframes</span> <span class="token selector">$1</span>')
      .replace(/([a-zA-Z-]+)\s*:/g, '<span class="token property">$1</span><span class="token punctuation">:</span>')
      .replace(/(\d+\.?\d*(?:px|s|%|deg|vh|vw|em|rem)?)/g, '<span class="token number">$1</span>')
      .replace(/([{}])/g, '<span class="token punctuation">$1</span>');
  }
  function downloadText(filename, text, mime) {
    try {
      var blob = new Blob([text], { type: (mime || 'text/css') + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('✅ 已下载 ' + filename);
    } catch (e) { showToast('❌ 下载失败'); }
  }

  /* ================= 主题 ================= */
  var theme = 'light';
  try { theme = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {}
  function applyTheme() {
    document.body.classList.toggle('theme-dark', theme === 'dark');
    if (els.btnTheme) els.btnTheme.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  /* ================= 收藏 / 历史 ================= */
  function loadStorage() {
    try {
      favorites = JSON.parse(localStorage.getItem(FAV_KEY) || '[]') || [];
      history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') || [];
    } catch (e) {}
    updateHistoryCount();
  }
  function saveStorage() {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favorites.slice(0, 50)));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 30)));
    } catch (e) {}
  }
  function updateHistoryCount() { setText(els.historyCountEl, history.length); }
  function addToHistory(name) {
    if (!name) return;
    history = history.filter(function (h) { return h !== name; });
    history.unshift(name);
    if (history.length > 30) history.length = 30;
    saveStorage(); updateHistoryCount();
  }

  /* ================= Tabs 切换 ================= */
  function switchTab(targetId) {
    Array.prototype.forEach.call(els.tabs, function (t) { t.classList.toggle('active', t.dataset.target === targetId); });
    Array.prototype.forEach.call(els.panels, function (p) { p.classList.toggle('active', p.id === targetId); });

    state.activePanel = String(targetId || '').replace('panel-', '');

    // 侧边栏只在 CSS 面板显示
    if (els.sidebar) els.sidebar.style.display = state.activePanel === 'css' ? 'flex' : 'none';

    // 切走时停止所有 JS 动画，防止占用资源
    if (window.gsap && gsap.killTweensOf) gsap.killTweensOf('.ca-js-box');
    if (window.anime && anime.remove) anime.remove('.ca-js-box');

    // 重置内部元素样式
    Array.prototype.forEach.call(document.querySelectorAll('.ca-js-box'), function (box) {
      box.style.transform = 'none';
      box.style.opacity = 1;
    });

    try { location.hash = state.activePanel; } catch (e) {}
  }

  /* ================= CSS 动画逻辑 ================= */
  function renderPresets(filter) {
    filter = (filter || '').toLowerCase().trim();
    if (!els.presetList) return;
    els.presetList.innerHTML = '';
    var visibleSet = null;
    if (state.filter === 'fav') { visibleSet = {}; favorites.forEach(function (n) { visibleSet[n] = true; }); }
    else if (state.filter === 'recent') { visibleSet = {}; history.forEach(function (n) { visibleSet[n] = true; }); }

    var found = false;
    PRESETS.forEach(function (group) {
      var items = group.items.filter(function (item) {
        var matchSearch = !filter || item.name.toLowerCase().indexOf(filter) >= 0 || item.label.toLowerCase().indexOf(filter) >= 0;
        var matchSet = !visibleSet || visibleSet[item.name];
        return matchSearch && matchSet;
      });
      if (items.length === 0) return;
      found = true;
      var groupEl = document.createElement('div');
      groupEl.className = 'ca-preset-group';
      var titleEl = document.createElement('div');
      titleEl.className = 'ca-preset-title';
      titleEl.textContent = group.group;
      groupEl.appendChild(titleEl);
      items.forEach(function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ca-preset-btn' + (item.name === state.cssPreset ? ' active' : '');
        var isFav = favorites.indexOf(item.name) >= 0;
        btn.innerHTML = '<span>' + escapeHtml(item.label) + '</span><span class="fav-star' + (isFav ? ' favorited' : '') + '">★</span>';
        btn.addEventListener('click', function () {
          state.cssPreset = item.name;
          addToHistory(item.name);
          renderPresets(valOf(els.search));
          updateCSSAnimation();
        });
        groupEl.appendChild(btn);
      });
      els.presetList.appendChild(groupEl);
    });
    if (!found) els.presetList.innerHTML = '<p class="ca-drawer-empty">没有匹配的动画</p>';
  }

  function updateCSSAnimation() {
    if (!els.previewBox || !els.cssCode) return;
    var name = state.cssPreset;
    var duration = state.cssDuration + 's';
    var delay = state.cssDelay + 's';
    var keyframesCSS = getKeyframesCSS(name);

    var styleEl = $('ca-dynamic-keyframes') || document.createElement('style');
    styleEl.id = 'ca-dynamic-keyframes';
    if (!styleEl.parentNode) document.head.appendChild(styleEl);
    styleEl.innerHTML = keyframesCSS;

    els.previewBox.style.animation = 'none';
    void els.previewBox.offsetWidth;

    var animStr = name + ' ' + duration + ' ' + state.cssTiming + ' ' + delay + ' ' + state.cssIteration;
    els.previewBox.style.animation = animStr;
    els.previewBox.style.animationPlayState = state.isPaused ? 'paused' : 'running';

    var cssCode = '.element {\n  animation: ' + animStr + ';\n  display: inline-block;\n}\n\n' + keyframesCSS;
    els.cssCode.innerHTML = '<code>' + highlightCSS(cssCode) + '</code>';
    els.cssCode.dataset.raw = cssCode;
  }

  /* ================= GSAP 逻辑 ================= */
  function updateGSAP() {
    var x = valOf(els.gsapX);
    var y = valOf(els.gsapY);
    var scale = valOf(els.gsapScale);
    var rotate = valOf(els.gsapRotate);
    var ease = valOf(els.gsapEase);
    var stagger = valOf(els.gsapStagger);
    var duration = valOf(els.gsapDuration);

    setText(els.valGsapX, x);
    setText(els.valGsapY, y);
    setText(els.valGsapScale, scale);
    setText(els.valGsapRotate, rotate);
    setText(els.valGsapStagger, stagger);
    setText(els.valGsapDuration, duration);

    var code = 'gsap.fromTo(".element", \n' +
      '  { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },\n' +
      '  { \n' +
      '    x: ' + x + ', \n' +
      '    y: ' + y + ', \n' +
      '    scale: ' + scale + ', \n' +
      '    rotation: ' + rotate + ', \n' +
      '    duration: ' + duration + ', \n' +
      '    ease: "' + ease + '",\n' +
      '    stagger: ' + stagger + ',\n' +
      '    repeat: -1,\n' +
      '    yoyo: true\n' +
      '  }\n' +
      ');';
    if (els.gsapCode) {
      els.gsapCode.innerHTML = '<code>' + escapeHtml(code) + '</code>';
      els.gsapCode.dataset.raw = code;
    }
  }

  function playGSAP() {
    if (!window.gsap) { showToast('GSAP 库未加载'); return; }
    updateGSAP();
    if (gsap.killTweensOf) gsap.killTweensOf('.ca-js-box');

    var x = parseFloat(valOf(els.gsapX));
    var y = parseFloat(valOf(els.gsapY));
    var scale = parseFloat(valOf(els.gsapScale));
    var rotate = parseFloat(valOf(els.gsapRotate));
    var ease = valOf(els.gsapEase) || 'power2.out';
    var stagger = parseFloat(valOf(els.gsapStagger));
    var duration = parseFloat(valOf(els.gsapDuration));

    gsap.fromTo('.ca-js-box',
      { x: 0, y: 0, scale: 1, rotation: 0 },
      {
        x: x, y: y, scale: scale, rotation: rotate,
        duration: duration, ease: ease, stagger: stagger,
        repeat: -1, yoyo: true
      }
    );
  }

  /* ================= Anime.js 逻辑 ================= */
  function updateAnime() {
    var tx = valOf(els.animeTx);
    var ty = valOf(els.animeTy);
    var scale = valOf(els.animeScale);
    var rotate = valOf(els.animeRotate);
    var opacity = valOf(els.animeOpacity);
    var ease = valOf(els.animeEase);
    var stagger = valOf(els.animeStagger);
    var duration = valOf(els.animeDuration);

    setText(els.valAnimeTx, tx);
    setText(els.valAnimeTy, ty);
    setText(els.valAnimeScale, scale);
    setText(els.valAnimeRotate, rotate);
    setText(els.valAnimeOpacity, opacity);
    setText(els.valAnimeStagger, stagger);
    setText(els.valAnimeDuration, duration);

    var code = 'anime({\n' +
      '  targets: ".element",\n' +
      '  translateX: ' + tx + ',\n' +
      '  translateY: ' + ty + ',\n' +
      '  scale: ' + scale + ',\n' +
      '  rotate: ' + rotate + ',\n' +
      '  opacity: ' + opacity + ',\n' +
      '  duration: ' + duration + ',\n' +
      '  delay: anime.stagger(' + stagger + '),\n' +
      '  easing: "' + ease + '",\n' +
      '  direction: "alternate",\n' +
      '  loop: true\n' +
      '});';
    if (els.animeCode) {
      els.animeCode.innerHTML = '<code>' + escapeHtml(code) + '</code>';
      els.animeCode.dataset.raw = code;
    }
  }

  function playAnime() {
    if (!window.anime) { showToast('Anime.js 库未加载'); return; }
    updateAnime();
    if (anime.remove) anime.remove('.ca-js-box');

    var tx = parseFloat(valOf(els.animeTx));
    var ty = parseFloat(valOf(els.animeTy));
    var scale = parseFloat(valOf(els.animeScale));
    var rotate = parseFloat(valOf(els.animeRotate));
    var opacity = parseFloat(valOf(els.animeOpacity));
    var ease = valOf(els.animeEase) || 'easeInOutQuad';
    var stagger = parseFloat(valOf(els.animeStagger));
    var duration = parseFloat(valOf(els.animeDuration));

    anime({
      targets: '.ca-js-box',
      translateX: tx,
      translateY: ty,
      scale: scale,
      rotate: rotate,
      opacity: opacity,
      duration: duration,
      delay: anime.stagger(stagger),
      easing: ease,
      direction: 'alternate',
      loop: true
    });
  }

  /* ================= 收藏 / 抽屉 ================= */
  function toggleFavorite() {
    if (state.activePanel !== 'css') { showToast('当前面板不支持收藏'); return; }
    var name = state.cssPreset;
    var idx = favorites.indexOf(name);
    if (idx > -1) { favorites.splice(idx, 1); showToast('已取消收藏'); }
    else { favorites.unshift(name); showToast('⭐ 已收藏'); }
    saveStorage(); renderPresets(valOf(els.search)); renderDrawer();
  }

  function renderDrawer() {
    if (!els.favList || !els.historyList) return;
    els.favList.innerHTML = favorites.length === 0
      ? '<p class="ca-drawer-empty">暂无收藏</p>'
      : favorites.map(function (n) { return '<div class="ca-drawer-item" data-name="' + n + '"><span class="ca-drawer-item-name">' + n + '</span><button class="ca-drawer-del" data-del="' + n + '">✕</button></div>'; }).join('');

    els.historyList.innerHTML = history.length === 0
      ? '<p class="ca-drawer-empty">暂无最近</p>'
      : history.map(function (n) { return '<div class="ca-drawer-item" data-name="' + n + '"><span class="ca-drawer-item-name">' + n + '</span></div>'; }).join('');

    var handler = function (e) {
      var del = e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) {
        e.stopPropagation();
        var idx = favorites.indexOf(del.getAttribute('data-del'));
        if (idx > -1) favorites.splice(idx, 1);
        saveStorage(); renderDrawer(); renderPresets(valOf(els.search));
        return;
      }
      var item = e.target.closest ? e.target.closest('.ca-drawer-item') : null;
      if (item && PRESETS.some) {
        var nm = item.getAttribute('data-name');
        var ok = false;
        PRESETS.forEach(function (g) { g.items.forEach(function (it) { if (it.name === nm) ok = true; }); });
        if (nm && ok) {
          state.cssPreset = nm;
          switchTab('panel-css');
          renderPresets(valOf(els.search));
          updateCSSAnimation();
          closeDrawer();
        }
      }
    };
    els.favList.onclick = handler;
    els.historyList.onclick = handler;
  }

  function openDrawer() {
    if (els.drawerBackdrop) els.drawerBackdrop.hidden = false;
    if (els.drawer) els.drawer.classList.add('open');
  }
  function closeDrawer() {
    if (els.drawerBackdrop) els.drawerBackdrop.hidden = true;
    if (els.drawer) els.drawer.classList.remove('open');
  }

  /* ================= 初始化 ================= */
  function init() {
    cacheEls();
    applyTheme();
    loadStorage();

    // Tab 切换
    Array.prototype.forEach.call(els.tabs, function (t) {
      on(t, 'click', function () { switchTab(this.getAttribute('data-target')); });
    });

    // 全局按钮（元素不存在时自动跳过，不再报错）
    on(els.btnTheme, 'click', function () {
      theme = theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
      applyTheme();
    });
    on(els.btnShare, 'click', function () { copyText(location.href); });
    on(els.btnHistory, 'click', openDrawer);
    on(els.drawerClose, 'click', closeDrawer);
    on(els.drawerBackdrop, 'click', closeDrawer);
    on(els.clearHistory, 'click', function () {
      if (!window.confirm('清空历史记录？')) return;
      history = []; saveStorage(); updateHistoryCount(); renderDrawer(); showToast('已清空历史');
    });
    on(els.btnFav, 'click', toggleFavorite);
    on($('btn-fav-css'), 'click', toggleFavorite);

    // 键盘：Esc 关闭抽屉
    on(document, 'keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

    // CSS 事件
    on(els.search, 'input', function () { renderPresets(this.value); });
    on(els.filterBar, 'click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-filter]') : null;
      if (!btn) return;
      Array.prototype.forEach.call(this.querySelectorAll('button'), function (b) { b.classList.toggle('active', b === btn); });
      state.filter = btn.getAttribute('data-filter') || 'all';
      renderPresets(valOf(els.search));
    });
    on(els.btnReplay, 'click', function () { state.isPaused = false; if (els.btnPause) els.btnPause.textContent = '⏸'; updateCSSAnimation(); });
    on(els.btnPause, 'click', function () {
      if (!els.previewBox) return;
      state.isPaused = !state.isPaused;
      els.previewBox.style.animationPlayState = state.isPaused ? 'paused' : 'running';
      this.textContent = state.isPaused ? '▶️' : '⏸';
    });
    on(els.textInput, 'input', function () { if (els.previewText) els.previewText.textContent = this.value.trim() || '🎁'; });
    on(els.shapeSelect, 'change', function () {
      if (!els.previewBox) return;
      els.previewBox.className = 'ca-preview-box shape-' + this.value;
    });
    on(els.btnToggleGrid, 'click', function () {
      if (els.previewBox && els.previewBox.parentElement) els.previewBox.parentElement.classList.toggle('no-grid');
    });
    on(els.ctrlDuration, 'input', function () { state.cssDuration = parseFloat(this.value); setText(els.valDuration, this.value + 's'); updateCSSAnimation(); });
    on(els.ctrlDelay, 'input', function () { state.cssDelay = parseFloat(this.value); setText(els.valDelay, this.value + 's'); updateCSSAnimation(); });
    on(els.ctrlTiming, 'change', function () { state.cssTiming = this.value; updateCSSAnimation(); });
    on(els.ctrlIteration, 'change', function () { state.cssIteration = this.value; updateCSSAnimation(); });
    on(els.btnCopyCss, 'click', function () { copyText(els.cssCode && els.cssCode.dataset.raw); });
    on(els.btnDownloadCss, 'click', function () {
      if (!els.cssCode || !els.cssCode.dataset.raw) { showToast('没有内容'); return; }
      downloadText((state.cssPreset || 'animation') + '.css', els.cssCode.dataset.raw, 'text/css');
    });

    // GSAP 事件
    [els.gsapX, els.gsapY, els.gsapScale, els.gsapRotate, els.gsapEase, els.gsapStagger, els.gsapDuration].forEach(function (el) {
      on(el, 'input', updateGSAP);
    });
    on(els.gsapPlay, 'click', playGSAP);
    on(els.btnCopyGsap, 'click', function () { copyText(els.gsapCode && els.gsapCode.dataset.raw); });

    // Anime 事件
    [els.animeTx, els.animeTy, els.animeScale, els.animeRotate, els.animeOpacity, els.animeEase, els.animeStagger, els.animeDuration].forEach(function (el) {
      on(el, 'input', updateAnime);
    });
    on(els.animePlay, 'click', playAnime);
    on(els.btnCopyAnime, 'click', function () { copyText(els.animeCode && els.animeCode.dataset.raw); });

    // 初始化各个模块
    renderPresets('');
    updateCSSAnimation();
    updateGSAP();
    updateAnime();
    renderDrawer();

    // 支持 #css / #gsap / #anime 直达
    var hash = (location.hash || '').replace('#', '');
    if (hash && document.getElementById('panel-' + hash)) switchTab('panel-' + hash);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
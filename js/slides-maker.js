/* js/slides-maker.js —— 幻灯片生成工具（Markdown 演示） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 主题
   * ============================================================ */
  var THEMES = {
    ocean:    { name: '深海蓝', bg: 'linear-gradient(135deg, #0a1628 0%, #1e3a5f 100%)', text: '#e8eefc', accent: '#4fc3f7', muted: '#a8c0e0', codeBg: 'rgba(255,255,255,0.08)' },
    midnight: { name: '午夜黑', bg: 'linear-gradient(135deg, #000000 0%, #1a1a2e 100%)', text: '#f0f0f0', accent: '#ff6b6b', muted: '#999999', codeBg: 'rgba(255,255,255,0.08)' },
    minimal:  { name: '极简白', bg: '#ffffff', text: '#1a1a1a', accent: '#2563eb', muted: '#666666', codeBg: 'rgba(0,0,0,0.06)' },
    sunset:   { name: '暖阳橙', bg: 'linear-gradient(135deg, #ff7e5f 0%, #feb47b 100%)', text: '#ffffff', accent: '#ffd700', muted: 'rgba(255,255,255,0.85)', codeBg: 'rgba(255,255,255,0.15)' },
    forest:   { name: '翡翠绿', bg: 'linear-gradient(135deg, #134e4a 0%, #0f766e 100%)', text: '#f0fdfa', accent: '#5eead4', muted: 'rgba(255,255,255,0.8)', codeBg: 'rgba(255,255,255,0.1)' },
    academic: { name: '学术灰', bg: '#f8f9fa', text: '#212529', accent: '#0066cc', muted: '#6c757d', codeBg: 'rgba(0,0,0,0.05)' },
    paper:    { name: '复古纸', bg: '#fdf6e3', text: '#3d3226', accent: '#8a5a2b', muted: '#7a6b52', codeBg: 'rgba(138,90,43,0.08)' },
    cyber:    { name: '赛博紫', bg: 'linear-gradient(135deg, #1a0033 0%, #330066 100%)', text: '#e9d5ff', accent: '#c084fc', muted: '#a78bfa', codeBg: 'rgba(192,132,252,0.15)' }
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    markdown: '',
    slides: [],
    currentIndex: 0,
    theme: 'ocean',
    transition: 'fade',
    scale: 100,
    showNumbers: true,
    showProgress: true,
    showTimer: true,
    showHeader: false,
    autoPlayInterval: 5,
    isPresenting: false,
    autoPlayOn: false,
    autoPlayTimer: null,
    blackout: false,
    presentStartTime: 0,
    presentElapsed: 0,
    presentTimerId: null,
    showNotes: false,
    showThumbs: false,
    showHelp: false
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl       = $('sl-input');
  var previewListEl = $('sl-preview-list');
  var statsEl       = $('sl-stats');
  var slideCountEl  = $('sl-slide-count');
  var toastEl       = $('sl-toast');

  var themeGridEl    = $('sl-theme-grid');
  var transGridEl    = $('sl-trans-grid');
  var scaleEl        = $('sl-scale');
  var scaleValEl     = $('sl-scale-val');
  var showNumbersEl  = $('sl-show-numbers');
  var showProgressEl = $('sl-show-progress');
  var showTimerEl    = $('sl-show-timer');
  var showHeaderEl   = $('sl-show-header');
  var autoPlayIntervalEl = $('sl-autoplay-interval');
  var autoPlayIntervalValEl = $('sl-autoplay-interval-val');

  var presentBtn    = $('sl-present-btn');
  var presentFromBtn= $('sl-present-from');
  var exportHtmlBtn = $('sl-export-html');
  var exportPdfBtn  = $('sl-export-pdf');
  var exportMdBtn   = $('sl-export-md');
  var sampleBtn     = $('sl-sample');
  var clearBtn      = $('sl-clear');
  var importBtn     = $('sl-import-btn');
  var fileInput     = $('sl-file-input');
  var historyListEl = $('sl-history-list');
  var historyCountEl= $('sl-history-count');
  var historyClearBtn = $('sl-history-clear');

  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.sl-tab-btn'));
  var panes = {
    edit: $('sl-pane-edit'),
    preview: $('sl-pane-preview')
  };

  /* 演示层 */
  var presentEl         = $('sl-present');
  var presentSlidesEl   = $('sl-present-slides');
  var presentHeaderEl   = $('sl-present-header');
  var presentTimerEl    = $('sl-present-timer');
  var presentCounterEl  = $('sl-present-counter');
  var presentProgressEl = $('sl-present-progress-fill');
  var presentThumbsEl   = $('sl-present-thumbs');
  var presentThumbsInner= $('sl-present-thumbs-inner');
  var presentNotesEl    = $('sl-present-notes');
  var presentNotesBodyEl= $('sl-present-notes-body');
  var presentNotesClose = $('sl-present-notes-close');
  var presentHelpEl     = $('sl-present-help');
  var presentBlackoutEl = $('sl-present-blackout');

  var btnPrev = $('sl-btn-prev');
  var btnNext = $('sl-btn-next');
  var btnAuto = $('sl-btn-autoplay');
  var btnThumbs = $('sl-btn-thumbs');
  var btnNotes  = $('sl-btn-notes');
  var btnBlack  = $('sl-btn-black');
  var btnFullscreen = $('sl-btn-fullscreen');
  var btnExit   = $('sl-btn-exit');

  /* ============================================================
   * 工具
   * ============================================================ */
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function downloadBlob(blob, filename) {
    if (typeof window.saveAs === 'function') {
      window.saveAs(blob, filename);
      return;
    }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 100);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* ============================================================
   * Markdown 解析
   * ============================================================ */
  function setupMarked() {
    if (!window.marked) return;
    try {
      window.marked.setOptions({
        gfm: true,
        breaks: true,
        highlight: function (code, lang) {
          if (window.hljs && lang && window.hljs.getLanguage(lang)) {
            try { return window.hljs.highlight(code, { language: lang }).value; } catch (e) {}
          }
          return code;
        }
      });
    } catch (e) {}
  }

  function parseMarkdown(md) {
    md = String(md || '').replace(/\r\n/g, '\n');
    var rawSlides = md.split(/^---\s*$/m);
    var result = [];
    rawSlides.forEach(function (raw, idx) {
      raw = raw.trim();
      if (!raw) return;

      var lines = raw.split('\n');
      var contentLines = [];
      var noteLines = [];
      lines.forEach(function (line) {
        var m = line.match(/^\s*Note:\s*(.*)$/i);
        if (m) {
          noteLines.push(m[1]);
        } else {
          contentLines.push(line);
        }
      });

      var content = contentLines.join('\n').trim();
      var notes = noteLines.join('\n').trim();

      var html = '';
      if (window.marked && typeof window.marked.parse === 'function') {
        try {
          html = window.marked.parse(content);
        } catch (e) {
          html = escapeHtml(content).replace(/\n/g, '<br>');
        }
      } else {
        html = escapeHtml(content).replace(/\n/g, '<br>');
      }

      // 判断是否封面页（只有 h1 或很短）
      var isCover = false;
      var plainContent = content.replace(/[#*_`>\-]+/g, '').trim();
      if (plainContent.length < 60 && (/^#\s+/.test(content)) && !/\n/.test(content.trim())) {
        isCover = true;
      } else if (/^#\s+/.test(content) && (content.match(/^#/gm) || []).length === 1) {
        // 单 h1 且正文很短时算封面
        var nonHeading = content.replace(/^#.*$/m, '').trim();
        if (nonHeading.length < 80) isCover = true;
      }

      result.push({
        index: result.length,
        raw: content,
        html: html,
        notes: notes,
        isCover: isCover
      });
    });

    // 如果 Markdown 完全为空，给个默认占位
    if (!result.length) {
      result.push({
        index: 0,
        raw: '',
        html: '<h1>空白演示文稿</h1><p>在左侧输入 Markdown 开始创建幻灯片</p>',
        notes: '',
        isCover: true
      });
    }

    return result;
  }

  /* ============================================================
   * 主题应用
   * ============================================================ */
  function applyThemeVars(el, theme) {
    el.style.setProperty('--sl-bg', theme.bg);
    el.style.setProperty('--sl-text', theme.text);
    el.style.setProperty('--sl-accent', theme.accent);
    el.style.setProperty('--sl-muted', theme.muted);
    el.style.setProperty('--sl-code-bg', theme.codeBg);
    el.style.setProperty('--sl-scale', (state.scale / 100).toFixed(2));
  }

  /* ============================================================
   * 渲染预览
   * ============================================================ */
  function renderPreview() {
    state.slides = parseMarkdown(state.markdown);
    var count = state.slides.length;
    slideCountEl.textContent = count;
    statsEl.textContent = '共 ' + count + ' 页';

    var theme = THEMES[state.theme];
    var html = '';
    state.slides.forEach(function (s) {
      html += '<div class="sl-preview-item">' +
        '<div class="sl-preview-item-num">第 ' + (s.index + 1) + ' 页</div>' +
        '<div class="slide-content' + (s.isCover ? ' cover' : '') + '" style="' +
          'background:' + theme.bg + ';color:' + theme.text + ';' +
          '--sl-bg:' + theme.bg + ';--sl-text:' + theme.text + ';--sl-accent:' + theme.accent + ';--sl-muted:' + theme.muted + ';--sl-code-bg:' + theme.codeBg + ';--sl-scale:' + (state.scale / 100).toFixed(2) + ';' +
          'min-height: 300px;">' +
          s.html +
        '</div>' +
        (s.notes ? '<div class="sl-preview-item-notes">📝 ' + escapeHtml(s.notes) + '</div>' : '') +
      '</div>';
    });

    if (!html) {
      html = '<div class="sl-history-empty" style="padding:40px;text-align:center;font-size:.85rem;color:var(--theme-text-faint)">暂无内容，在左侧输入 Markdown 后预览</div>';
    }
    previewListEl.innerHTML = html;
  }

  /* ============================================================
   * 主题与转场 UI
   * ============================================================ */
  function buildThemeUI() {
    var html = '';
    Object.keys(THEMES).forEach(function (k) {
      var t = THEMES[k];
      html += '<button type="button" class="sl-theme-btn' + (k === state.theme ? ' active' : '') +
        '" data-theme="' + k + '" style="background:' + t.bg + ';color:' + t.text + ';" title="' + t.name + '">' +
        escapeHtml(t.name) + '</button>';
    });
    themeGridEl.innerHTML = html;
  }

  themeGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.sl-theme-btn');
    if (!btn) return;
    state.theme = btn.dataset.theme;
    buildThemeUI();
    renderPreview();
    toast('已切换主题：' + THEMES[state.theme].name);
  });

  transGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.sl-trans-btn');
    if (!btn) return;
    state.transition = btn.dataset.trans;
    Array.prototype.forEach.call(transGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.trans === state.transition);
    });
    toast('转场动画：' + btn.textContent);
  });

  /* ============================================================
   * 排版与显示控件
   * ============================================================ */
  scaleEl.addEventListener('input', function () {
    state.scale = parseInt(this.value, 10) || 100;
    scaleValEl.textContent = state.scale + '%';
    renderPreview();
  });
  showNumbersEl.addEventListener('change', function () { state.showNumbers = this.checked; });
  showProgressEl.addEventListener('change', function () { state.showProgress = this.checked; });
  showTimerEl.addEventListener('change', function () { state.showTimer = this.checked; });
  showHeaderEl.addEventListener('change', function () { state.showHeader = this.checked; });
  autoPlayIntervalEl.addEventListener('input', function () {
    state.autoPlayInterval = parseInt(this.value, 10) || 5;
    autoPlayIntervalValEl.textContent = state.autoPlayInterval + 's';
  });

  /* ============================================================
   * Tab 切换
   * ============================================================ */
  function setTab(name) {
    tabBtns.forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
    if (name === 'preview') renderPreview();
  }
  tabBtns.forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.dataset.tab); });
  });

  /* ============================================================
   * 输入处理
   * ============================================================ */
  var inputTimer = null;
  var composing = false;
  inputEl.addEventListener('input', function () {
    if (composing) return;
    clearTimeout(inputTimer);
    inputTimer = setTimeout(function () {
      state.markdown = inputEl.value;
      renderPreview();
      scheduleSave();
    }, 250);
  });
  inputEl.addEventListener('compositionstart', function () { composing = true; });
  inputEl.addEventListener('compositionend', function () {
    composing = false;
    state.markdown = inputEl.value;
    renderPreview();
    scheduleSave();
  });

  /* ============================================================
   * 演示模式
   * ============================================================ */
  function buildPresentDOM() {
    var theme = THEMES[state.theme];
    var transClass = 'sl-transition-' + state.transition;

    // 应用主题到叠加层
    applyThemeVars(presentEl, theme);
    presentEl.className = 'sl-present ' + transClass;

    // 构建幻灯片
    var html = '';
    state.slides.forEach(function (s, idx) {
      html += '<section class="slide' + (idx === 0 ? ' active' : '') + '" data-index="' + idx + '">' +
        '<div class="slide-content' + (s.isCover ? ' cover' : '') + '">' + s.html + '</div>' +
        '</section>';
    });
    presentSlidesEl.innerHTML = html;
    presentEl.className = 'sl-present ' + transClass;

    // 缩略图
    var thumbsHtml = '';
    state.slides.forEach(function (s, idx) {
      thumbsHtml += '<div class="sl-thumb" data-index="' + idx + '">' +
        '<div class="sl-thumb-num">' + (idx + 1) + '</div>' +
        '<div class="sl-thumb-content">' + s.html + '</div>' +
        '</div>';
    });
    presentThumbsInner.innerHTML = thumbsHtml;

    // 计数器
    presentCounterEl.textContent = '1 / ' + state.slides.length;
    presentProgressEl.style.width = (1 / state.slides.length * 100) + '%';
  }

  function showSlide(idx, fromUser) {
    if (idx < 0) idx = 0;
    if (idx >= state.slides.length) idx = state.slides.length - 1;
    state.currentIndex = idx;

    var slides = presentSlidesEl.querySelectorAll('.slide');
    slides.forEach(function (s, k) {
      s.classList.toggle('active', k === idx);
    });

    var thumbs = presentThumbsInner.querySelectorAll('.sl-thumb');
    thumbs.forEach(function (t, k) {
      t.classList.toggle('active', k === idx);
    });

    presentCounterEl.textContent = (idx + 1) + ' / ' + state.slides.length;
    if (state.showProgress) {
      presentProgressEl.style.width = ((idx + 1) / state.slides.length * 100) + '%';
    }

    // 备注
    var slide = state.slides[idx];
    presentNotesBodyEl.textContent = slide.notes || '（此页没有备注）';

    // 页眉
    if (state.showHeader) {
      var title = '';
      if (slide.raw) {
        var m = slide.raw.match(/^#+\s*(.+)$/m);
        if (m) title = m[1];
      }
      presentHeaderEl.textContent = title || '';
    } else {
      presentHeaderEl.textContent = '';
    }

    if (fromUser) {
      // 重置自动播放计时器
      resetAutoPlay();
    }
  }

  function nextSlide() { showSlide(state.currentIndex + 1, true); }
  function prevSlide() { showSlide(state.currentIndex - 1, true); }

  function startPresentation(fromCurrent) {
    state.markdown = inputEl.value;
    state.slides = parseMarkdown(state.markdown);
    if (!state.slides.length) {
      toast('请先输入内容');
      return;
    }

    state.isPresenting = true;
    state.currentIndex = fromCurrent ? Math.min(state.currentIndex, state.slides.length - 1) : 0;
    state.presentStartTime = Date.now();
    state.presentElapsed = 0;

    buildPresentDOM();

    // 设置选项
    if (!state.showTimer) presentTimerEl.style.display = 'none';
    else presentTimerEl.style.display = '';
    if (!state.showNumbers) presentCounterEl.style.display = 'none';
    else presentCounterEl.style.display = '';
    if (!state.showProgress) presentProgressEl.parentNode.style.display = 'none';
    else presentProgressEl.parentNode.style.display = '';

    presentEl.hidden = false;
    presentNotesEl.hidden = true;
    presentThumbsEl.hidden = true;
    presentHelpEl.hidden = true;
    presentBlackoutEl.hidden = true;
    state.showNotes = false;
    state.showThumbs = false;
    state.showHelp = false;
    state.blackout = false;

    showSlide(state.currentIndex, false);
    startTimer();
    requestFullscreen();

    // 自动播放
    if (state.autoPlayOn) resetAutoPlay();
  }

  function endPresentation() {
    state.isPresenting = false;
    presentEl.hidden = true;
    stopTimer();
    stopAutoPlay();
    if (document.fullscreenElement) {
      try { document.exitFullscreen(); } catch (e) {}
    }
    state.blackout = false;
    presentBlackoutEl.hidden = true;
  }

  function startTimer() {
    stopTimer();
    state.presentTimerId = setInterval(function () {
      if (!state.isPresenting) return;
      var sec = Math.floor((Date.now() - state.presentStartTime) / 1000);
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      presentTimerEl.textContent = pad2(m) + ':' + pad2(s);
    }, 500);
  }
  function stopTimer() {
    if (state.presentTimerId) {
      clearInterval(state.presentTimerId);
      state.presentTimerId = null;
    }
  }

  function startAutoPlay() {
    state.autoPlayOn = true;
    btnAuto.classList.add('active');
    resetAutoPlay();
    toast('自动播放已开启（' + state.autoPlayInterval + 's / 页）');
  }
  function stopAutoPlay() {
    state.autoPlayOn = false;
    btnAuto.classList.remove('active');
    if (state.autoPlayTimer) {
      clearTimeout(state.autoPlayTimer);
      state.autoPlayTimer = null;
    }
  }
  function resetAutoPlay() {
    if (state.autoPlayTimer) {
      clearTimeout(state.autoPlayTimer);
      state.autoPlayTimer = null;
    }
    if (!state.autoPlayOn || !state.isPresenting) return;
    state.autoPlayTimer = setTimeout(function () {
      if (!state.isPresenting || !state.autoPlayOn) return;
      if (state.currentIndex + 1 < state.slides.length) {
        showSlide(state.currentIndex + 1, true);
      } else {
        stopAutoPlay();
        toast('已到最后一页，自动播放结束');
      }
    }, state.autoPlayInterval * 1000);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      var el = document.documentElement;
      var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (fn) fn.call(el);
    } else {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      if (exitFn) exitFn.call(document);
    }
  }

  function requestFullscreen() {
    if (!document.fullscreenElement) {
      var el = document.documentElement;
      var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (fn) fn.call(el).catch(function () {});
    }
  }

  /* 演示交互 */
  presentBtn.addEventListener('click', function () { startPresentation(false); });
  presentFromBtn.addEventListener('click', function () { startPresentation(true); });

  btnPrev.addEventListener('click', prevSlide);
  btnNext.addEventListener('click', nextSlide);
  btnExit.addEventListener('click', endPresentation);
  btnFullscreen.addEventListener('click', toggleFullscreen);
  btnAuto.addEventListener('click', function () {
    if (state.autoPlayOn) stopAutoPlay();
    else startAutoPlay();
  });
  btnThumbs.addEventListener('click', function () {
    state.showThumbs = !state.showThumbs;
    presentThumbsEl.hidden = !state.showThumbs;
    btnThumbs.classList.toggle('active', state.showThumbs);
  });
  btnNotes.addEventListener('click', function () {
    state.showNotes = !state.showNotes;
    presentNotesEl.hidden = !state.showNotes;
    btnNotes.classList.toggle('active', state.showNotes);
  });
  btnBlack.addEventListener('click', function () {
    state.blackout = !state.blackout;
    presentBlackoutEl.hidden = !state.blackout;
    btnBlack.classList.toggle('active', state.blackout);
  });
  presentNotesClose.addEventListener('click', function () {
    state.showNotes = false;
    presentNotesEl.hidden = true;
    btnNotes.classList.remove('active');
  });

  presentThumbsInner.addEventListener('click', function (e) {
    var t = e.target.closest('.sl-thumb');
    if (!t) return;
    var idx = parseInt(t.dataset.index, 10);
    if (isNaN(idx)) return;
    showSlide(idx, true);
  });

  /* 键盘 */
  document.addEventListener('keydown', function (e) {
    if (!state.isPresenting) return;

    // 帮助打开时按任意键关闭帮助
    if (state.showHelp && e.key !== '?' && e.key !== 'Escape') {
      state.showHelp = false;
      presentHelpEl.hidden = true;
      return;
    }

    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      nextSlide();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      prevSlide();
    } else if (e.key === 'Home') {
      e.preventDefault();
      showSlide(0, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      showSlide(state.slides.length - 1, true);
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      state.showNotes = !state.showNotes;
      presentNotesEl.hidden = !state.showNotes;
      btnNotes.classList.toggle('active', state.showNotes);
    } else if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      state.showThumbs = !state.showThumbs;
      presentThumbsEl.hidden = !state.showThumbs;
      btnThumbs.classList.toggle('active', state.showThumbs);
    } else if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      state.blackout = !state.blackout;
      presentBlackoutEl.hidden = !state.blackout;
      btnBlack.classList.toggle('active', state.blackout);
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (state.autoPlayOn) stopAutoPlay();
      else startAutoPlay();
    } else if (e.key === '?') {
      e.preventDefault();
      state.showHelp = !state.showHelp;
      presentHelpEl.hidden = !state.showHelp;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (state.showHelp) {
        state.showHelp = false;
        presentHelpEl.hidden = true;
      } else if (state.showThumbs || state.showNotes) {
        state.showThumbs = false;
        state.showNotes = false;
        presentThumbsEl.hidden = true;
        presentNotesEl.hidden = true;
        btnThumbs.classList.remove('active');
        btnNotes.classList.remove('active');
      } else if (state.blackout) {
        state.blackout = false;
        presentBlackoutEl.hidden = true;
        btnBlack.classList.remove('active');
      } else {
        endPresentation();
      }
    }
  });

  /* 点击演示区域翻页（避开按钮和面板） */
  presentEl.addEventListener('click', function (e) {
    if (e.target.closest('button, a, .sl-present-thumbs, .sl-present-notes, .sl-present-help, .sl-present-blackout, .sl-present-topbar')) return;
    nextSlide();
  });

  /* 触屏滑动 */
  var touchStartX = 0, touchStartY = 0;
  presentEl.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  presentEl.addEventListener('touchend', function (e) {
    if (e.changedTouches.length !== 1) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    var dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) < 40 && Math.abs(dy) < 40) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) nextSlide();
      else prevSlide();
    }
  });

  /* ============================================================
   * 导出
   * ============================================================ */
  function buildExportCSS(theme) {
    return ':root{\n' +
      '  --sl-bg: ' + theme.bg + ';\n' +
      '  --sl-text: ' + theme.text + ';\n' +
      '  --sl-accent: ' + theme.accent + ';\n' +
      '  --sl-muted: ' + theme.muted + ';\n' +
      '  --sl-code-bg: ' + theme.codeBg + ';\n' +
      '  --sl-scale: ' + (state.scale / 100).toFixed(2) + ';\n' +
      '}\n' +
      '*{box-sizing:border-box;}\n' +
      'html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#000;font-family:"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif;}\n' +
      '.presenter{position:fixed;inset:0;overflow:hidden;}\n' +
      '.slides{position:absolute;inset:0;}\n' +
      '.slide{position:absolute;inset:0;opacity:0;pointer-events:none;display:flex;flex-direction:column;background:var(--sl-bg);color:var(--sl-text);overflow:hidden;}\n' +
      '.slide.active{opacity:1;pointer-events:auto;animation-name:fadeIn;animation-duration:.4s;animation-timing-function:ease;}\n' +
      '.slide-content{flex:1;display:flex;flex-direction:column;padding:5% 7%;color:var(--sl-text);font-size:calc(20px * var(--sl-scale));line-height:1.6;overflow:auto;}\n' +
      '.slide-content h1{font-size:2.6em;font-weight:800;color:var(--sl-accent);margin:0 0 .5em;line-height:1.2;}\n' +
      '.slide-content h2{font-size:1.9em;font-weight:700;color:var(--sl-accent);margin:0 0 .4em;line-height:1.25;}\n' +
      '.slide-content h3{font-size:1.4em;font-weight:700;color:var(--sl-accent);}\n' +
      '.slide-content p{margin:0 0 .6em;font-size:1.1em;}\n' +
      '.slide-content ul,.slide-content ol{margin:0 0 .7em;padding-left:1.4em;}\n' +
      '.slide-content li{margin-bottom:.3em;}\n' +
      '.slide-content blockquote{margin:.5em 0;padding:.5em 1em;border-left:4px solid var(--sl-accent);background:var(--sl-code-bg);color:var(--sl-muted);border-radius:0 6px 6px 0;font-style:italic;}\n' +
      '.slide-content code{font-family:"SF Mono",Consolas,monospace;font-size:.88em;background:var(--sl-code-bg);padding:.15em .4em;border-radius:4px;color:var(--sl-accent);}\n' +
      '.slide-content pre{background:var(--sl-code-bg);padding:.8em 1em;border-radius:8px;overflow:auto;font-size:.9em;border:1px solid rgba(255,255,255,.08);}\n' +
      '.slide-content pre code{background:transparent;padding:0;color:var(--sl-text);}\n' +
      '.slide-content table{border-collapse:collapse;width:100%;font-size:.9em;margin:.6em 0;}\n' +
      '.slide-content th,.slide-content td{padding:.5em .7em;border:1px solid rgba(255,255,255,.18);text-align:left;}\n' +
      '.slide-content th{background:var(--sl-code-bg);color:var(--sl-accent);font-weight:700;}\n' +
      '.slide-content a{color:var(--sl-accent);text-decoration:underline;}\n' +
      '.slide-content strong{color:var(--sl-accent);}\n' +
      '.slide-content img{max-width:100%;height:auto;border-radius:6px;}\n' +
      '.slide-content.cover{justify-content:center;align-items:center;text-align:center;}\n' +
      '.slide-content.cover h1{font-size:3em;margin:0 0 .3em;}\n' +
      '\n' +
      '.sl-transition-fade .slide.active{animation-name:fadeIn;}\n' +
      '.sl-transition-slide-right .slide.active{animation-name:slideInRight;}\n' +
      '.sl-transition-slide-up .slide.active{animation-name:slideInUp;}\n' +
      '.sl-transition-zoom .slide.active{animation-name:zoomIn;}\n' +
      '.sl-transition-flip .slide.active{animation-name:flipIn;}\n' +
      '.sl-transition-none .slide.active{animation:none;}\n' +
      '@keyframes fadeIn{from{opacity:0}to{opacity:1}}\n' +
      '@keyframes slideInRight{from{opacity:0;transform:translateX(80px)}to{opacity:1;transform:translateX(0)}}\n' +
      '@keyframes slideInUp{from{opacity:0;transform:translateY(80px)}to{opacity:1;transform:translateY(0)}}\n' +
      '@keyframes zoomIn{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:scale(1)}}\n' +
      '@keyframes flipIn{from{opacity:0;transform:perspective(1000px) rotateY(70deg)}to{opacity:1;transform:perspective(1000px) rotateY(0)}}\n' +
      '\n' +
      '.toolbar{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:10px 14px;background:linear-gradient(180deg,rgba(0,0,0,.5) 0%,rgba(0,0,0,0) 100%);color:#fff;font-size:13px;z-index:10;opacity:0;transition:opacity .3s;}\n' +
      '.presenter:hover .toolbar{opacity:1;}\n' +
      '.toolbar .spacer{flex:1;}\n' +
      '.toolbar button{padding:5px 9px;border-radius:6px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);color:#fff;font-size:13px;cursor:pointer;}\n' +
      '.toolbar button:hover{background:rgba(255,255,255,.25);}\n' +
      '.counter,.timer{font-family:"SF Mono",Consolas,monospace;font-size:12px;}\n' +
      '.progress{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.12);z-index:11;}\n' +
      '.progress-fill{height:100%;width:0;background:var(--sl-accent);transition:width .3s ease;}\n' +
      '.notes-panel{position:absolute;right:0;top:0;bottom:0;width:340px;max-width:50%;background:rgba(15,20,32,.94);color:#e8eefc;padding:14px;overflow-y:auto;z-index:9;font-size:14px;line-height:1.65;white-space:pre-wrap;}\n' +
      '.notes-panel[hidden]{display:none;}\n' +
      '.slide-notes{display:none;}\n' +
      '.hint{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);color:rgba(255,255,255,.55);font-size:12px;padding:5px 12px;background:rgba(0,0,0,.4);border-radius:999px;z-index:12;}\n';
  }

  function buildExportJS(count) {
    return '(function(){\n' +
      '  var slides = document.querySelectorAll(".slide");\n' +
      '  var idx = 0;\n' +
      '  var start = Date.now();\n' +
      '  var counter = document.getElementById("counter");\n' +
      '  var timer = document.getElementById("timer");\n' +
      '  var progress = document.getElementById("progress-fill");\n' +
      '  var notesPanel = document.getElementById("notes-panel");\n' +
      '  var notesContent = document.getElementById("notes-content");\n' +
      '  var notesOpen = false;\n' +
      '  function show(i){\n' +
      '    if(i < 0) i = 0;\n' +
      '    if(i >= slides.length) i = slides.length - 1;\n' +
      '    slides.forEach(function(s,k){ s.classList.toggle("active", k === i); });\n' +
      '    idx = i;\n' +
      '    counter.textContent = (i + 1) + " / " + slides.length;\n' +
      '    progress.style.width = ((i + 1) / slides.length * 100) + "%";\n' +
      '    var active = slides[i];\n' +
      '    var n = active.querySelector(".slide-notes");\n' +
      '    notesContent.textContent = n ? n.textContent : "（此页没有备注）";\n' +
      '  }\n' +
      '  function tick(){\n' +
      '    var sec = Math.floor((Date.now() - start) / 1000);\n' +
      '    var m = Math.floor(sec / 60), s = sec % 60;\n' +
      '    timer.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;\n' +
      '  }\n' +
      '  setInterval(tick, 500);\n' +
      '  function toggleFS(){\n' +
      '    if(!document.fullscreenElement){\n' +
      '      if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function(){});\n' +
      '    } else {\n' +
      '      if(document.exitFullscreen) document.exitFullscreen().catch(function(){});\n' +
      '    }\n' +
      '  }\n' +
      '  document.addEventListener("keydown", function(e){\n' +
      '    if(e.key === "ArrowRight" || e.key === " " || e.key === "PageDown"){ e.preventDefault(); show(idx + 1); }\n' +
      '    else if(e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); show(idx - 1); }\n' +
      '    else if(e.key === "Home"){ e.preventDefault(); show(0); }\n' +
      '    else if(e.key === "End"){ e.preventDefault(); show(slides.length - 1); }\n' +
      '    else if(e.key === "f" || e.key === "F"){ e.preventDefault(); toggleFS(); }\n' +
      '    else if(e.key === "n" || e.key === "N"){ e.preventDefault(); notesOpen = !notesOpen; notesPanel.hidden = !notesOpen; }\n' +
      '  });\n' +
      '  document.getElementById("btn-prev").onclick = function(){ show(idx - 1); };\n' +
      '  document.getElementById("btn-next").onclick = function(){ show(idx + 1); };\n' +
      '  document.getElementById("btn-notes").onclick = function(){ notesOpen = !notesOpen; notesPanel.hidden = !notesOpen; };\n' +
      '  document.getElementById("btn-fullscreen").onclick = toggleFS;\n' +
      '  document.addEventListener("click", function(e){\n' +
      '    if(e.target.closest("button, a, .notes-panel, .toolbar, .notes-panel")) return;\n' +
      '    show(idx + 1);\n' +
      '  });\n' +
      '  var hint = document.createElement("div");\n' +
      '  hint.className = "hint";\n' +
      '  hint.textContent = "← → 翻页 · F 全屏 · N 备注 · Esc 退出全屏";\n' +
      '  document.body.appendChild(hint);\n' +
      '  setTimeout(function(){ hint.style.display = "none"; }, 5000);\n' +
      '  show(0);\n' +
      '})();';
  }

  function buildStandaloneHTML() {
    state.markdown = inputEl.value;
    state.slides = parseMarkdown(state.markdown);
    if (!state.slides.length) { toast('内容为空'); return ''; }

    var theme = THEMES[state.theme];
    var slidesHTML = '';
    state.slides.forEach(function (s, i) {
      slidesHTML += '<section class="slide' + (i === 0 ? ' active' : '') + '" data-index="' + i + '">' +
        '<div class="slide-content' + (s.isCover ? ' cover' : '') + '">' + s.html + '</div>' +
        (s.notes ? '<aside class="slide-notes">' + escapeHtml(s.notes) + '</aside>' : '') +
        '</section>\n';
    });

    var css = buildExportCSS(theme);
    var js = buildExportJS(state.slides.length);
    var firstTitle = '';
    if (state.slides[0] && state.slides[0].raw) {
      var m = state.slides[0].raw.match(/^#+\s*(.+)$/m);
      if (m) firstTitle = m[1].trim();
    }

    return '<!doctype html>\n<html lang="zh-CN">\n<head>\n' +
      '<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(firstTitle || '演示文稿') + '</title>\n' +
      '<style>\n' + css + '\n</style>\n' +
      '</head>\n<body>\n' +
      '<div class="presenter" id="presenter">\n' +
      '  <div class="slides" id="slides">\n' + slidesHTML + '  </div>\n' +
      '  <div class="toolbar">\n' +
      '    <span class="counter" id="counter">1 / ' + state.slides.length + '</span>\n' +
      '    <span class="timer" id="timer">00:00</span>\n' +
      '    <div class="spacer"></div>\n' +
      '    <button id="btn-prev" title="上一页 (←)">◀</button>\n' +
      '    <button id="btn-next" title="下一页 (→ / 空格)">▶</button>\n' +
      '    <button id="btn-notes" title="备注 (N)">📝</button>\n' +
      '    <button id="btn-fullscreen" title="全屏 (F)">⛶</button>\n' +
      '  </div>\n' +
      '  <div class="progress"><div class="progress-fill" id="progress-fill"></div></div>\n' +
      '  <div class="notes-panel" id="notes-panel" hidden><div id="notes-content"></div></div>\n' +
      '</div>\n' +
      '<script>\n' + js + '\n<\/script>\n' +
      '</body>\n</html>';
  }

  exportHtmlBtn.addEventListener('click', function () {
    var html = buildStandaloneHTML();
    if (!html) return;
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'slides-' + Date.now() + '.html');
    toast('已下载独立 HTML（双击可放映）');
  });

  exportMdBtn.addEventListener('click', function () {
    var md = inputEl.value;
    if (!md.trim()) { toast('内容为空'); return; }
    downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'slides-' + Date.now() + '.md');
    toast('已下载 Markdown');
  });

  exportPdfBtn.addEventListener('click', function () {
    // 临时展示所有幻灯片用于打印
    state.markdown = inputEl.value;
    state.slides = parseMarkdown(state.markdown);
    if (!state.slides.length) { toast('内容为空'); return; }

    var theme = THEMES[state.theme];
    var printWin = window.open('', '_blank', 'width=1200,height=900');
    if (!printWin) { toast('请允许弹出窗口以便打印'); return; }

    var css = buildExportCSS(theme);
    var printCss = '@media print{@page{size:A4 landscape;margin:0;} html,body{margin:0;padding:0;background:#fff;} .slide{position:relative !important;opacity:1 !important;pointer-events:auto !important;height:100vh;page-break-after:always;break-after:page;display:flex !important;animation:none !important;} .slide:last-child{page-break-after:auto;break-after:auto;} .toolbar,.progress,.notes-panel,.hint{display:none !important;}}';

    var slidesHTML = '';
    state.slides.forEach(function (s) {
      slidesHTML += '<section class="slide active">' +
        '<div class="slide-content' + (s.isCover ? ' cover' : '') + '">' + s.html + '</div>' +
        '</section>\n';
    });

    printWin.document.write(
      '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>打印幻灯片</title>\n<style>\n' + css + '\n' + printCss + '\n</style>\n' +
      '</head>\n<body>\n' + slidesHTML + '\n</body>\n</html>'
    );
    printWin.document.close();
    setTimeout(function () {
      printWin.focus();
      printWin.print();
    }, 400);
    toast('已在新窗口打开打印视图');
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'slides_maker_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function pushHistory() {
    var md = inputEl.value.trim();
    if (!md) return;
    if (historyData[0] && historyData[0].md === md) return;
    historyData = historyData.filter(function (h) { return h.md !== md; });
    historyData.unshift({ md: md, time: Date.now() });
    if (historyData.length > 20) historyData.length = 20;
    saveHistoryList();
    renderHistory();
  }

  function renderHistory() {
    historyCountEl.textContent = historyData.length;
    if (!historyData.length) {
      historyListEl.innerHTML = '<div class="sl-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      var firstLine = String(h.md).split('\n').filter(function (l) { return l.trim(); })[0] || '（空）';
      if (firstLine.length > 22) firstLine = firstLine.slice(0, 22) + '…';
      html += '<div class="sl-history-item" data-idx="' + idx + '" title="' + escapeHtml(h.md) + '">' +
        '<span>' + escapeHtml(firstLine) + '</span>' +
        '<span style="opacity:.6;font-size:.68rem;float:right;">' + ts + '</span>' +
        '</div>';
    });
    historyListEl.innerHTML = html;
  }

  historyListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.sl-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    inputEl.value = h.md;
    state.markdown = h.md;
    renderPreview();
    toast('已载入历史');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 自动保存
   * ============================================================ */
  var AUTOSAVE_KEY = 'slides_maker_autosave_v1';
  var autoSaveTimer = null;
  function scheduleSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({
          markdown: inputEl.value,
          theme: state.theme,
          transition: state.transition,
          scale: state.scale
        }));
      } catch (e) {}
    }, 600);
  }

  function loadAutoSave() {
    try {
      var s = localStorage.getItem(AUTOSAVE_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d || !d.markdown) return false;
      inputEl.value = d.markdown;
      if (d.theme && THEMES[d.theme]) state.theme = d.theme;
      if (d.transition) state.transition = d.transition;
      if (typeof d.scale === 'number') {
        state.scale = d.scale;
        scaleEl.value = d.scale;
        scaleValEl.textContent = d.scale + '%';
      }
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 示例 / 清空 / 导入
   * ============================================================ */
  var SAMPLE_MD = [
    '# 2024 年度分享',
    '',
    '## 项目回顾与展望',
    '',
    '讲师：张三  ·  部门：技术部',
    '',
    '---',
    '',
    '# 目录',
    '',
    '- 项目背景与痛点',
    '- 方案设计与实施',
    '- 数据成果',
    '- 后续规划',
    '',
    'Note: 演讲时先介绍议程，让大家知道今天会讲什么',
    '',
    '---',
    '',
    '# 项目背景',
    '',
    '> 我们的核心痛点是什么？',
    '',
    '- 原有流程效率低，日均耗时 **4 小时**',
    '- 数据分散在多个系统，无法统一查看',
    '- 用户反馈缺乏可视化分析工具',
    '',
    'Note: 引用实际调研数据，增强说服力',
    '',
    '---',
    '',
    '# 方案设计',
    '',
    '```javascript',
    'function solve(problem) {',
    '  const solution = analyze(problem);',
    '  return solution.apply();',
    '}',
    '```',
    '',
    '**三大亮点**',
    '',
    '1. 高性能：响应速度提升 **3 倍**',
    '2. 易用性：首次用户 5 分钟上手',
    '3. 可扩展：插件架构支持自定义',
    '',
    'Note: 此处可演示代码运行效果',
    '',
    '---',
    '',
    '# 数据成果',
    '',
    '| 指标 | 改造前 | 改造后 | 提升 |',
    '|------|--------|--------|------|',
    '| 效率 | 4h/天 | 1.2h/天 | 70%↑ |',
    '| 满意度 | 3.2/5 | 4.8/5 | +50% |',
    '| 活跃用户 | 200 | 1500 | 7.5× |',
    '',
    'Note: 用表格呈现数据更有说服力',
    '',
    '---',
    '',
    '# 后续规划',
    '',
    '- **Q1**：上线 2.0 版本，支持多端',
    '- **Q2**：接入 AI 辅助分析',
    '- **Q3**：开放插件市场',
    '',
    'Note: 规划要具体，避免空话',
    '',
    '---',
    '',
    '# 谢谢观看！',
    '',
    '欢迎提问与交流',
    ''
  ].join('\n');

  sampleBtn.addEventListener('click', function () {
    inputEl.value = SAMPLE_MD;
    state.markdown = SAMPLE_MD;
    renderPreview();
    setTab('preview');
    pushHistory();
    scheduleSave();
    toast('已载入示例');
  });

  clearBtn.addEventListener('click', function () {
    inputEl.value = '';
    state.markdown = '';
    renderPreview();
    setTab('edit');
    scheduleSave();
    toast('已清空');
  });

  importBtn.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      inputEl.value = e.target.result;
      state.markdown = e.target.result;
      renderPreview();
      scheduleSave();
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
    this.value = '';
  });

  /* 拖入 .md 文件 */
  inputEl.addEventListener('dragover', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = 'var(--theme-accent)';
  });
  inputEl.addEventListener('dragleave', function () {
    inputEl.style.borderColor = '';
  });
  inputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = '';
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.(md|txt)$/i.test(f.name)) { toast('请拖入 .md 或 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      state.markdown = ev.target.result;
      renderPreview();
      scheduleSave();
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (state.isPresenting) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        renderPreview();
        pushHistory();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderPreview();
      pushHistory();
      toast('已刷新预览');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      exportHtmlBtn.click();
    } else if (e.key === 'F5') {
      e.preventDefault();
      presentBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  setupMarked();
  buildThemeUI();

  // 转场按钮激活
  Array.prototype.forEach.call(transGridEl.children, function (b) {
    b.classList.toggle('active', b.dataset.trans === state.transition);
  });

  // 初始示例
  if (!loadAutoSave()) {
    inputEl.value = SAMPLE_MD;
    state.markdown = SAMPLE_MD;
  } else {
    state.markdown = inputEl.value;
  }

  renderPreview();
  renderHistory();
  setTab('preview');
})();
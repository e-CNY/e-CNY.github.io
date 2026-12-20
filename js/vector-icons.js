/* js/vector-icons.js —— 矢量图标浏览器（Lucide 单文件版） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('vi-toast');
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
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板'); })
        .catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); }
    catch (e) { toast('复制失败'); }
    document.body.removeChild(ta);
  }
  function downloadFile(content, filename, mime) {
    var blob = (content instanceof Blob) ? content : new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ============================================================
   * DOM
   * ============================================================ */
  var gridEl = $('vi-grid');
  var emptyEl = $('vi-empty');
  var loadMoreBtn = $('vi-load-more');
  var statsEl = $('vi-stats');
  var searchEl = $('vi-search');
  var styleGridEl = $('vi-style-grid');
  var letterGridEl = $('vi-letter-grid');
  var sizeEl = $('vi-size');
  var sizeValEl = $('vi-size-val');
  var colorEl = $('vi-color');
  var colorTextEl = $('vi-color-text');
  var bgEl = $('vi-bg');
  var bgEnableEl = $('vi-bg-enable');
  var radiusEl = $('vi-radius');
  var radiusValEl = $('vi-radius-val');
  var paddingEl = $('vi-padding');
  var paddingValEl = $('vi-padding-val');
  var pngScaleEl = $('vi-png-scale');
  var previewBoxEl = $('vi-preview-box');
  var previewIconEl = $('vi-preview-icon');
  var previewNameEl = $('vi-preview-name');
  var previewClassEl = $('vi-preview-class');
  var previewFavBtn = $('vi-preview-fav');

  /* ============================================================
   * 检查 Lucide
   * ============================================================ */
  if (typeof window.lucide === 'undefined' || !window.lucide.icons) {
    if (gridEl) {
      gridEl.innerHTML = '<div class="vi-empty">⚠️ Lucide 未加载，请确认 <code>js/libs/lucide.min.js</code> 已存在并按顺序引入。</div>';
    }
    if (statsEl) statsEl.textContent = '图标 0 · 未加载';
    return;
  }

  function toKebab(name) {
    return String(name)
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
      .toLowerCase();
  }

  /* 提取所有图标 */
  var allIcons = [];
  var rawIcons = window.lucide.icons || {};
  Object.keys(rawIcons).forEach(function (rawName) {
    var kebab = toKebab(rawName);
    allIcons.push({
      rawName: rawName,
      name: kebab,
      node: rawIcons[rawName],
      letter: (kebab.charAt(0) || 'a').toUpperCase()
    });
  });
  allIcons.sort(function (a, b) {
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });

  if (!allIcons.length) {
    gridEl.innerHTML = '<div class="vi-empty">⚠️ Lucide 图标数据为空</div>';
    return;
  }

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    query: '',
    strokeWidth: 2,     // 1.5 / 2 / 2.8
    letter: 'all',
    favOnly: false,
    recentOnly: false,
    shownCount: 0,
    selectedName: null,
    size: 48,
    color: '#3d3226',
    bg: '#ffffff',
    bgEnable: false,
    radius: 8,
    padding: 8,
    pngScale: 2,
    colorManual: false
  };
  var PAGE_SIZE = 120;

  var FAV_KEY = 'vi_favs_v2';
  var RECENT_KEY = 'vi_recent_v2';
  var favs = [];
  var recents = [];
  try {
    var f = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (Array.isArray(f)) favs = f;
    var r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    if (Array.isArray(r)) recents = r;
  } catch (e) { favs = []; recents = []; }

  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {} }
  function saveRecents() { try { localStorage.setItem(RECENT_KEY, JSON.stringify(recents)); } catch (e) {} }

  var SETTINGS_KEY = 'vi_settings_v2';
  try {
    var s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (s && typeof s === 'object') {
      if (typeof s.size === 'number') state.size = s.size;
      if (typeof s.color === 'string' && s.color) { state.color = s.color; state.colorManual = true; }
      if (typeof s.bg === 'string' && s.bg) state.bg = s.bg;
      if (typeof s.bgEnable === 'boolean') state.bgEnable = s.bgEnable;
      if (typeof s.radius === 'number') state.radius = s.radius;
      if (typeof s.padding === 'number') state.padding = s.padding;
      if (typeof s.pngScale === 'number') state.pngScale = s.pngScale;
      if (typeof s.strokeWidth === 'number') state.strokeWidth = s.strokeWidth;
    }
  } catch (e) {}
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        size: state.size,
        color: state.color,
        bg: state.bg,
        bgEnable: state.bgEnable,
        radius: state.radius,
        padding: state.padding,
        pngScale: state.pngScale,
        strokeWidth: state.strokeWidth
      }));
    } catch (e) {}
  }

  /* ============================================================
   * 主题色同步
   * ============================================================ */
  function themeTextColor() {
    return document.body.classList.contains('theme-dark') ? '#f0e6d2' : '#3d3226';
  }
  function syncDefaultColorIfNeeded() {
    if (!state.colorManual) {
      state.color = themeTextColor();
      colorEl.value = state.color;
      colorTextEl.value = state.color;
    }
  }
  new MutationObserver(function () {
    syncDefaultColorIfNeeded();
    renderGrid(false);
    updatePreview();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ============================================================
   * 构建 Lucide SVG
   * ============================================================ */
  function createLucideSvg(icon, size, color, strokeWidth) {
    var svg = window.lucide.createElement(icon.node);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('stroke', color);
    svg.setAttribute('stroke-width', strokeWidth);
    svg.setAttribute('fill', 'none');
    svg.style.width = size + 'px';
    svg.style.height = size + 'px';
    svg.style.color = color;
    svg.style.display = 'block';
    return svg;
  }

  /* ============================================================
   * 筛选
   * ============================================================ */
  function getFiltered() {
    var q = state.query.trim().toLowerCase();
    return allIcons.filter(function (ic) {
      if (state.letter !== 'all' && ic.letter !== state.letter) return false;
      if (state.favOnly && favs.indexOf(ic.name) === -1) return false;
      if (state.recentOnly && recents.indexOf(ic.name) === -1) return false;
      if (q) {
        var hay = (ic.name + ' ' + ic.rawName).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  /* ============================================================
   * 渲染网格
   * ============================================================ */
  var renderTimer = null;
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { renderGrid(true); }, 120);
  }

  function renderGrid(reset) {
    if (reset !== false) state.shownCount = PAGE_SIZE;
    var list = getFiltered();
    var toShow = list.slice(0, state.shownCount);

    if (!toShow.length) {
      gridEl.innerHTML = '';
      emptyEl.hidden = false;
      loadMoreBtn.hidden = true;
      statsEl.textContent = '共 0 个图标';
      return;
    }
    emptyEl.hidden = true;
    gridEl.innerHTML = '';

    var boxStyle = iconBoxStyle();

    toShow.forEach(function (ic) {
      var isFav = favs.indexOf(ic.name) !== -1;
      var isSel = state.selectedName === ic.name;

      var card = document.createElement('div');
      card.className = 'vi-card' + (isSel ? ' selected' : '');
      card.dataset.name = ic.name;

      var favBtn = document.createElement('button');
      favBtn.className = 'vi-fav-btn' + (isFav ? ' on' : '');
      favBtn.type = 'button';
      favBtn.title = '收藏';
      favBtn.textContent = isFav ? '★' : '☆';

      var box = document.createElement('div');
      box.className = 'vi-icon-box';
      box.style.cssText = boxStyle;
      box.appendChild(createLucideSvg(ic, state.size, state.color, state.strokeWidth));

      var nameEl = document.createElement('div');
      nameEl.className = 'vi-card-name';
      nameEl.title = ic.name;
      nameEl.textContent = ic.name;

      card.appendChild(favBtn);
      card.appendChild(box);
      card.appendChild(nameEl);
      gridEl.appendChild(card);
    });

    if (toShow.length < list.length) {
      loadMoreBtn.hidden = false;
      loadMoreBtn.textContent = '加载更多（剩余 ' + (list.length - toShow.length) + ' 个）';
    } else {
      loadMoreBtn.hidden = true;
    }

    statsEl.textContent = '共 ' + list.length + ' 个图标' + (toShow.length < list.length ? '（已显示 ' + toShow.length + '）' : '');
    updatePreviewBoxStyle();
  }

  function iconBoxStyle() {
    var boxSize = Math.max(58, state.size + state.padding * 2);
    var css = 'min-height:' + boxSize + 'px;' +
              'min-width:' + boxSize + 'px;' +
              'padding:' + state.padding + 'px;' +
              'border-radius:' + state.radius + 'px;';
    if (state.bgEnable) css += 'background:' + state.bg + ';';
    return css;
  }

  function findIconByName(name) {
    for (var i = 0; i < allIcons.length; i++) {
      if (allIcons[i].name === name) return allIcons[i];
    }
    return null;
  }

  /* ============================================================
   * 预览
   * ============================================================ */
  function updatePreview() {
    if (!state.selectedName) {
      previewIconEl.innerHTML = '<span class="vi-preview-empty">点击任意图标预览</span>';
      previewNameEl.textContent = '—';
      previewClassEl.textContent = '—';
      previewFavBtn.textContent = '☆ 收藏';
      return;
    }
    var ic = findIconByName(state.selectedName);
    if (!ic) return;

    previewIconEl.innerHTML = '';
    previewIconEl.appendChild(createLucideSvg(ic, state.size, state.color, state.strokeWidth));

    previewNameEl.textContent = ic.name;
    previewClassEl.textContent = 'data-lucide="' + ic.name + '"';
    previewFavBtn.textContent = favs.indexOf(ic.name) !== -1 ? '★ 已收藏' : '☆ 收藏';
    updatePreviewBoxStyle();
  }

  function updatePreviewBoxStyle() {
    previewBoxEl.style.padding = state.padding + 'px';
    previewBoxEl.style.borderRadius = state.radius + 'px';
    if (state.bgEnable) {
      previewBoxEl.style.background = state.bg;
      previewBoxEl.style.borderStyle = 'solid';
    } else {
      previewBoxEl.style.background = 'transparent';
      previewBoxEl.style.borderStyle = 'dashed';
    }
  }

  function selectIcon(name) {
    state.selectedName = name;
    var idx = recents.indexOf(name);
    if (idx !== -1) recents.splice(idx, 1);
    recents.unshift(name);
    if (recents.length > 20) recents.length = 20;
    saveRecents();

    var cards = gridEl.querySelectorAll('.vi-card');
    Array.prototype.forEach.call(cards, function (c) {
      c.classList.toggle('selected', c.dataset.name === name);
    });
    updatePreview();
  }

  /* ============================================================
   * SVG 导出
   * ============================================================ */
  function getSvgString(ic, size, color, strokeWidth) {
    if (!ic) return '';
    var svg = createLucideSvg(ic, size, color, strokeWidth);
    var serializer = new XMLSerializer();
    var str = serializer.serializeToString(svg);
    return str;
  }

  function copySelectedSvg() {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    var ic = findIconByName(state.selectedName);
    var svg = getSvgString(ic, state.size, state.color, state.strokeWidth);
    if (!svg) { toast('SVG 生成失败'); return; }
    copyText(svg);
  }

  function downloadSelectedSvg() {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    var ic = findIconByName(state.selectedName);
    var svg = getSvgString(ic, state.size, state.color, state.strokeWidth);
    if (!svg) { toast('SVG 生成失败'); return; }
    downloadFile(svg, state.selectedName + '.svg', 'image/svg+xml;charset=utf-8');
    toast('已下载 ' + state.selectedName + '.svg');
  }

  function downloadSelectedPng() {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    var ic = findIconByName(state.selectedName);
    var svg = getSvgString(ic, state.size, state.color, state.strokeWidth);
    if (!svg) { toast('PNG 生成失败'); return; }

    var scale = state.pngScale || 2;
    var px = state.size * scale;

    var svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(svgBlob);
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = px;
      canvas.height = px;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, px, px);
      ctx.drawImage(img, 0, 0, px, px);
      URL.revokeObjectURL(url);
      canvas.toBlob(function (blob) {
        if (!blob) { toast('PNG 导出失败'); return; }
        downloadFile(blob, state.selectedName + '.png', 'image/png');
        toast('已下载 ' + state.selectedName + '.png (' + scale + '×)');
      }, 'image/png');
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      toast('PNG 导出失败');
    };
    img.src = url;
  }

  function batchCopyClasses() {
    var list = getFiltered().slice(0, state.shownCount);
    if (!list.length) { toast('没有可复制的图标'); return; }
    var lines = list.map(function (ic) {
      return '<i data-lucide="' + ic.name + '"></i>';
    });
    copyText(lines.join('\n'));
    toast('已复制 ' + lines.length + ' 个图标的 HTML 标签');
  }

  function batchCopySvg() {
    var list = getFiltered().slice(0, state.shownCount);
    if (!list.length) { toast('没有可复制的图标'); return; }
    var limit = Math.min(list.length, 80);
    var lines = list.slice(0, limit).map(function (ic) {
      return '<!-- ' + ic.name + ' -->\n' + getSvgString(ic, state.size, state.color, state.strokeWidth);
    });
    copyText(lines.join('\n'));
    toast('已复制 ' + limit + ' 个 SVG' + (list.length > limit ? '（限制前 80 个）' : ''));
  }

  function toggleFav(name) {
    var idx = favs.indexOf(name);
    if (idx === -1) { favs.push(name); toast('已收藏'); }
    else { favs.splice(idx, 1); toast('已取消收藏'); }
    saveFavs();
    if (state.favOnly) {
      renderGrid(true);
    } else {
      var card = gridEl.querySelector('.vi-card[data-name="' + name + '"]');
      if (card) {
        var btn = card.querySelector('.vi-fav-btn');
        if (btn) {
          var isFav = favs.indexOf(name) !== -1;
          btn.classList.toggle('on', isFav);
          btn.textContent = isFav ? '★' : '☆';
        }
      }
    }
    if (state.selectedName === name) updatePreview();
  }

  /* ============================================================
   * 风格按钮改造成线条粗细
   * ============================================================ */
  function buildStrokeButtons() {
    styleGridEl.innerHTML =
      '<button class="vi-style' + (state.strokeWidth === 2 ? ' active' : '') + '" data-stroke="2">标准 2</button>' +
      '<button class="vi-style' + (state.strokeWidth === 1.5 ? ' active' : '') + '" data-stroke="1.5">细线 1.5</button>' +
      '<button class="vi-style' + (state.strokeWidth === 2.8 ? ' active' : '') + '" data-stroke="2.8">粗线 2.8</button>' +
      '<button class="vi-style' + (state.strokeWidth === 1 ? ' active' : '') + '" data-stroke="1">极细 1</button>';
  }
  buildStrokeButtons();

  styleGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.vi-style');
    if (!btn) return;
    state.strokeWidth = parseFloat(btn.dataset.stroke) || 2;
    Array.prototype.forEach.call(styleGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  /* ============================================================
   * 首字母 / 搜索 / 网格事件
   * ============================================================ */
  function buildLetterButtons() {
    var letters = ['all'];
    for (var c = 65; c <= 90; c++) letters.push(String.fromCharCode(c));
    var html = '';
    letters.forEach(function (l) {
      html += '<button class="vi-letter' + (state.letter === l ? ' active' : '') +
        '" data-letter="' + l + '">' + (l === 'all' ? '全' : l) + '</button>';
    });
    letterGridEl.innerHTML = html;
  }
  buildLetterButtons();

  letterGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.vi-letter');
    if (!btn) return;
    state.letter = btn.dataset.letter;
    Array.prototype.forEach.call(letterGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderGrid(true);
  });

  searchEl.addEventListener('input', function () {
    state.query = this.value;
    scheduleRender();
  });

  gridEl.addEventListener('click', function (e) {
    var favBtn = e.target.closest('.vi-fav-btn');
    if (favBtn) {
      e.stopPropagation();
      var card = favBtn.closest('.vi-card');
      if (card) toggleFav(card.dataset.name);
      return;
    }
    var card = e.target.closest('.vi-card');
    if (!card) return;
    selectIcon(card.dataset.name);
  });

  loadMoreBtn.addEventListener('click', function () {
    state.shownCount += PAGE_SIZE;
    renderGrid(false);
  });

  /* ============================================================
   * 样式设置
   * ============================================================ */
  sizeEl.value = state.size;
  sizeValEl.textContent = state.size + 'px';
  sizeEl.addEventListener('input', function () {
    state.size = parseInt(this.value, 10);
    sizeValEl.textContent = state.size + 'px';
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  colorEl.value = state.color;
  colorTextEl.value = state.color;
  colorEl.addEventListener('input', function () {
    state.color = this.value;
    state.colorManual = true;
    colorTextEl.value = this.value;
    saveSettings();
    renderGrid(false);
    updatePreview();
  });
  colorTextEl.addEventListener('input', function () {
    var v = this.value.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(v)) {
      state.color = v;
      state.colorManual = true;
      colorEl.value = v.length === 7 ? v : '#3d3226';
      saveSettings();
      renderGrid(false);
      updatePreview();
    }
  });

  bgEl.value = state.bg;
  bgEnableEl.checked = state.bgEnable;
  bgEl.addEventListener('input', function () {
    state.bg = this.value;
    saveSettings();
    renderGrid(false);
    updatePreviewBoxStyle();
  });
  bgEnableEl.addEventListener('change', function () {
    state.bgEnable = this.checked;
    saveSettings();
    renderGrid(false);
    updatePreviewBoxStyle();
  });

  radiusEl.value = state.radius;
  radiusValEl.textContent = state.radius;
  radiusEl.addEventListener('input', function () {
    state.radius = parseInt(this.value, 10);
    radiusValEl.textContent = state.radius;
    saveSettings();
    renderGrid(false);
    updatePreviewBoxStyle();
  });

  paddingEl.value = state.padding;
  paddingValEl.textContent = state.padding;
  paddingEl.addEventListener('input', function () {
    state.padding = parseInt(this.value, 10);
    paddingValEl.textContent = state.padding;
    saveSettings();
    renderGrid(false);
    updatePreviewBoxStyle();
  });

  pngScaleEl.value = String(state.pngScale);
  pngScaleEl.addEventListener('change', function () {
    state.pngScale = parseInt(this.value, 10) || 2;
    saveSettings();
  });

  /* 收藏/最近筛选 */
  var favOnlyBtn = $('vi-fav-only');
  var recentOnlyBtn = $('vi-recent-only');
  favOnlyBtn.addEventListener('click', function () {
    state.favOnly = !state.favOnly;
    state.recentOnly = false;
    favOnlyBtn.classList.toggle('on', state.favOnly);
    recentOnlyBtn.classList.remove('on');
    renderGrid(true);
  });
  recentOnlyBtn.addEventListener('click', function () {
    state.recentOnly = !state.recentOnly;
    state.favOnly = false;
    recentOnlyBtn.classList.toggle('on', state.recentOnly);
    favOnlyBtn.classList.remove('on');
    renderGrid(true);
  });
  $('vi-clear-fav').addEventListener('click', function () {
    favs = [];
    saveFavs();
    if (state.favOnly) renderGrid(true);
    toast('已清空收藏');
  });
  $('vi-clear-recent').addEventListener('click', function () {
    recents = [];
    saveRecents();
    if (state.recentOnly) renderGrid(true);
    toast('已清空最近使用');
  });

  /* 复制 / 下载 */
  $('vi-copy-class').addEventListener('click', function () {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    copyText('<i data-lucide="' + state.selectedName + '"></i>');
  });
  $('vi-copy-svg').addEventListener('click', copySelectedSvg);
  $('vi-download-svg').addEventListener('click', downloadSelectedSvg);
  $('vi-download-png').addEventListener('click', downloadSelectedPng);
  $('vi-batch-class').addEventListener('click', batchCopyClasses);
  $('vi-batch-svg').addEventListener('click', batchCopySvg);

  previewFavBtn.addEventListener('click', function () {
    if (state.selectedName) toggleFav(state.selectedName);
  });

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if (e.key === 'Escape') searchEl.blur();
      return;
    }
    if (e.key === '/') {
      e.preventDefault();
      searchEl.focus();
      searchEl.select();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      copySelectedSvg();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      downloadSelectedSvg();
    }
  });

  /* 初始化 */
  syncDefaultColorIfNeeded();
  buildLetterButtons();
  renderGrid(true);
  updatePreview();
})();
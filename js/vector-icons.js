/* js/vector-icons.js —— 矢量图标浏览器（Lucide 版·升级：SVG ZIP + 卡片 PNG + 多格式复制） */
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
  var strokeGridEl = $('vi-stroke-grid');
  var letterGridEl = $('vi-letter-grid');

  var sizeEl = $('vi-size');
  var sizeValEl = $('vi-size-val');
  var colorEl = $('vi-color');
  var colorTextEl = $('vi-color-text');
  var fillModeEl = $('vi-fill-mode');
  var linecapEl = $('vi-linecap');
  var rotateEl = $('vi-rotate');
  var rotateValEl = $('vi-rotate-val');
  var flipXEl = $('vi-flip-x');
  var flipYEl = $('vi-flip-y');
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

  var cardBgEl = $('vi-card-bg');
  var cardTextColorEl = $('vi-card-text-color');
  var cardIconColorEl = $('vi-card-icon-color');
  var cardTitleIn = $('vi-card-title');
  var btnPreviewCard = $('vi-preview-card');
  var btnDownloadCard = $('vi-download-card');

  var cardModal = $('vi-card-modal');
  var cardClose = $('vi-card-close');
  var cardBox = $('vi-card-box');
  var cardTitleEl = $('vi-card-title-el');
  var cardIconEl = $('vi-card-icon-el');
  var cardNameEl = $('vi-card-name-el');
  var cardWatermarkEl = $('vi-card-watermark-el');
  var cardTipEl = $('vi-card-tip');
  var cardDownloadInside = $('vi-card-download-inside');

  /* ============================================================
   * 检查 Lucide
   * ============================================================ */
  if (typeof window.lucide === 'undefined' || !window.lucide.icons) {
    if (gridEl) gridEl.innerHTML = '<div class="vi-empty">⚠️ Lucide 未加载，请确认 <code>js/libs/lucide.min.js</code> 已存在。</div>';
    if (statsEl) statsEl.textContent = '图标 0 · 未加载';
    return;
  }

  function toKebab(name) {
    return String(name)
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
      .toLowerCase();
  }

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

  var iconMap = {};
  allIcons.forEach(function (ic) { iconMap[ic.name] = ic; });

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    query: '',
    strokeWidth: 2,
    letter: 'all',
    favOnly: false,
    recentOnly: false,
    shownCount: 0,
    selectedName: null,
    size: 48,
    color: '#3d3226',
    fillMode: 'none',
    linecap: 'round',
    rotate: 0,
    flipX: false,
    flipY: false,
    bg: '#ffffff',
    bgEnable: false,
    radius: 8,
    padding: 8,
    pngScale: 2,
    colorManual: false
  };
  var PAGE_SIZE = 150;

  /* ============================================================
   * 存储
   * ============================================================ */
  var FAV_KEY = 'vi_favs_v3';
  var RECENT_KEY = 'vi_recent_v3';
  var SETTINGS_KEY = 'vi_settings_v3';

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

  try {
    var s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (s && typeof s === 'object') {
      if (typeof s.size === 'number') state.size = s.size;
      if (typeof s.color === 'string' && s.color) { state.color = s.color; state.colorManual = true; }
      if (typeof s.strokeWidth === 'number') state.strokeWidth = s.strokeWidth;
      if (typeof s.fillMode === 'string') state.fillMode = s.fillMode;
      if (typeof s.linecap === 'string') state.linecap = s.linecap;
      if (typeof s.rotate === 'number') state.rotate = s.rotate;
      if (typeof s.flipX === 'boolean') state.flipX = s.flipX;
      if (typeof s.flipY === 'boolean') state.flipY = s.flipY;
      if (typeof s.bg === 'string' && s.bg) state.bg = s.bg;
      if (typeof s.bgEnable === 'boolean') state.bgEnable = s.bgEnable;
      if (typeof s.radius === 'number') state.radius = s.radius;
      if (typeof s.padding === 'number') state.padding = s.padding;
      if (typeof s.pngScale === 'number') state.pngScale = s.pngScale;
    }
  } catch (e) {}

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        size: state.size,
        color: state.color,
        strokeWidth: state.strokeWidth,
        fillMode: state.fillMode,
        linecap: state.linecap,
        rotate: state.rotate,
        flipX: state.flipX,
        flipY: state.flipY,
        bg: state.bg,
        bgEnable: state.bgEnable,
        radius: state.radius,
        padding: state.padding,
        pngScale: state.pngScale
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
   * 构建 SVG
   * ============================================================ */
  function createLucideSvg(ic, size, color, strokeWidth) {
    var svg = window.lucide.createElement(ic.node);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', state.fillMode === 'none' ? 'none' : color);
    svg.setAttribute('stroke', color);
    svg.setAttribute('stroke-width', strokeWidth);
    svg.setAttribute('stroke-linecap', state.linecap || 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.style.width = size + 'px';
    svg.style.height = size + 'px';
    svg.style.color = color;
    svg.style.display = 'block';
    if (state.fillMode === 'semi') {
      svg.style.fillOpacity = '0.22';
    }
    var transforms = [];
    if (state.rotate) transforms.push('rotate(' + state.rotate + 'deg)');
    if (state.flipX) transforms.push('scaleX(-1)');
    if (state.flipY) transforms.push('scaleY(-1)');
    if (transforms.length) svg.style.transform = transforms.join(' ');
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
    return iconMap[name] || null;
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
    if (recents.length > 30) recents.length = 30;
    saveRecents();

    var cards = gridEl.querySelectorAll('.vi-card');
    Array.prototype.forEach.call(cards, function (c) {
      c.classList.toggle('selected', c.dataset.name === name);
    });
    updatePreview();
  }

  /* ============================================================
   * SVG 字符串与多格式导出
   * ============================================================ */
  function getSvgString(ic, size, color, strokeWidth) {
    if (!ic) return '';
    var svg = createLucideSvg(ic, size, color, strokeWidth);
    var serializer = new XMLSerializer();
    return serializer.serializeToString(svg);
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
    var pad = state.padding * scale;
    var total = px + pad * 2;

    var svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(svgBlob);
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = total;
      canvas.height = total;
      var ctx = canvas.getContext('2d');
      if (state.bgEnable) {
        ctx.fillStyle = state.bg;
        ctx.fillRect(0, 0, total, total);
      } else {
        ctx.clearRect(0, 0, total, total);
      }
      ctx.drawImage(img, pad, pad, px, px);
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
    toast('已复制 ' + lines.length + ' 个 HTML 标签');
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
    if (state.favOnly) renderGrid(true);
    else {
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
   * 批量导出 ZIP
   * ============================================================ */
  function exportSvgZip() {
    var list = getFiltered().slice(0, state.shownCount);
    if (!list.length) { toast('没有可导出的图标'); return; }
    if (typeof window.JSZip === 'undefined') {
      toast('jszip.min.js 未加载，无法打包 ZIP');
      return;
    }
    var btn = $('vi-download-zip');
    if (btn.disabled) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '正在打包...';

    try {
      var zip = new window.JSZip();
      var manifest = [];
      list.forEach(function (ic) {
        var svg = getSvgString(ic, state.size, state.color, state.strokeWidth);
        zip.file(ic.name + '.svg', svg);
        manifest.push({
          name: ic.name,
          rawName: ic.rawName,
          size: state.size,
          color: state.color,
          strokeWidth: state.strokeWidth
        });
      });
      zip.file('manifest.json', JSON.stringify(manifest, null, 2));

      zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }).then(function (blob) {
        btn.disabled = false;
        btn.textContent = oldText;
        downloadFile(blob, 'lucide-svg-icons-' + list.length + '.zip', 'application/zip');
        toast('已导出 ZIP（' + list.length + ' 个 SVG）');
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = oldText;
        toast('ZIP 打包失败：' + (err.message || err));
      });
    } catch (err) {
      btn.disabled = false;
      btn.textContent = oldText;
      toast('ZIP 打包失败：' + (err.message || err));
    }
  }

  /* ============================================================
   * 卡片预览与导出
   * ============================================================ */
  function updateCardModal() {
    if (!state.selectedName) {
      cardTipEl.textContent = '请先选择一个图标';
      return;
    }
    var ic = findIconByName(state.selectedName);
    if (!ic) return;

    cardTitleEl.textContent = cardTitleIn.value.trim() || '矢量图标';
    cardNameEl.textContent = ic.name;
    cardBox.setAttribute('data-bg', cardBgEl.value || 'ocean');
    cardBox.style.color = cardTextColorEl.value || '#ffffff';

    cardIconEl.innerHTML = '';
    var iconColor = cardIconColorEl.value || '#ffffff';
    if (cardBgEl.value === 'paper' && cardIconColorEl.value === '#ffffff') {
      iconColor = '#3d3226';
      cardBox.style.color = '#3d3226';
    }
    cardIconEl.appendChild(createLucideSvg(ic, 88, iconColor, state.strokeWidth));
    cardTipEl.textContent = '当前图标：' + ic.name + ' · 描边 ' + state.strokeWidth;
  }

  function openCardModal() {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    updateCardModal();
    cardModal.hidden = false;
  }
  function closeCardModal() { cardModal.hidden = true; }

  [cardBgEl, cardTextColorEl, cardIconColorEl, cardTitleIn].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () { if (!cardModal.hidden) updateCardModal(); });
    el.addEventListener('change', function () { if (!cardModal.hidden) updateCardModal(); });
  });

  function downloadCardPng() {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    if (typeof window.html2canvas !== 'function') {
      toast('html2canvas.min.js 未加载');
      return;
    }
    updateCardModal();
    var scale = parseInt(pngScaleEl.value, 10) || 2;
    toast('正在生成卡片 PNG...');
    setTimeout(function () {
      window.html2canvas(cardBox, {
        scale: scale,
        backgroundColor: null,
        useCORS: true,
        logging: false
      }).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('卡片 PNG 导出失败'); return; }
          downloadFile(blob, 'icon-card-' + state.selectedName + '-' + Date.now() + '.png', 'image/png');
          toast('已下载卡片 PNG (' + scale + '×)');
        }, 'image/png');
      }).catch(function (err) {
        toast('卡片导出失败：' + (err.message || err));
      });
    }, 120);
  }

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  searchEl.addEventListener('input', function () {
    state.query = this.value;
    scheduleRender();
  });

  strokeGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.vi-style');
    if (!btn) return;
    state.strokeWidth = parseFloat(btn.dataset.stroke) || 2;
    Array.prototype.forEach.call(strokeGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  /* 首字母 */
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
  letterGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.vi-letter');
    if (!btn) return;
    state.letter = btn.dataset.letter;
    Array.prototype.forEach.call(letterGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderGrid(true);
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

  /* 样式设置 */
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

  fillModeEl.value = state.fillMode;
  fillModeEl.addEventListener('change', function () {
    state.fillMode = this.value;
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  linecapEl.value = state.linecap;
  linecapEl.addEventListener('change', function () {
    state.linecap = this.value;
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  rotateEl.value = state.rotate;
  rotateValEl.textContent = state.rotate + '°';
  rotateEl.addEventListener('input', function () {
    state.rotate = parseInt(this.value, 10) || 0;
    rotateValEl.textContent = state.rotate + '°';
    saveSettings();
    renderGrid(false);
    updatePreview();
  });

  flipXEl.checked = state.flipX;
  flipYEl.checked = state.flipY;
  flipXEl.addEventListener('change', function () {
    state.flipX = this.checked;
    saveSettings();
    renderGrid(false);
    updatePreview();
  });
  flipYEl.addEventListener('change', function () {
    state.flipY = this.checked;
    saveSettings();
    renderGrid(false);
    updatePreview();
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

  /* 收藏 / 最近 */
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

  /* 单图标复制/下载 */
  $('vi-copy-class').addEventListener('click', function () {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    copyText('<i data-lucide="' + state.selectedName + '"></i>');
  });
  $('vi-copy-svg').addEventListener('click', copySelectedSvg);
  $('vi-download-svg').addEventListener('click', downloadSelectedSvg);
  $('vi-download-png').addEventListener('click', downloadSelectedPng);

  $('vi-copy-jsx').addEventListener('click', function () {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    var rawName = (findIconByName(state.selectedName) || {}).rawName || state.selectedName;
    copyText('import { ' + rawName + ' } from "lucide-react";\n\n<' + rawName + ' size={' + state.size + '} color="' + state.color + '" strokeWidth={' + state.strokeWidth + '} />');
  });

  $('vi-copy-vue').addEventListener('click', function () {
    if (!state.selectedName) { toast('请先选择一个图标'); return; }
    var rawName = (findIconByName(state.selectedName) || {}).rawName || state.selectedName;
    copyText('<component :is="' + rawName + '" :size="' + state.size + '" color="' + state.color + '" :stroke-width="' + state.strokeWidth + '" />');
  });

  /* 卡片导出 */
  btnPreviewCard.addEventListener('click', openCardModal);
  btnDownloadCard.addEventListener('click', downloadCardPng);
  cardDownloadInside.addEventListener('click', downloadCardPng);
  cardClose.addEventListener('click', closeCardModal);
  cardModal.addEventListener('click', function (e) {
    if (e.target === cardModal) closeCardModal();
  });

  /* 批量操作 */
  $('vi-batch-class').addEventListener('click', batchCopyClasses);
  $('vi-batch-svg').addEventListener('click', batchCopySvg);
  $('vi-download-zip').addEventListener('click', exportSvgZip);

  $('vi-download-txt-list').addEventListener('click', function () {
    var list = getFiltered().slice(0, state.shownCount);
    if (!list.length) { toast('没有可导出的图标'); return; }
    var txt = list.map(function (ic) { return ic.name; }).join('\n');
    downloadFile(txt, 'lucide-icon-names.txt', 'text/plain;charset=utf-8');
    toast('已下载名称 TXT');
  });

  $('vi-download-json-list').addEventListener('click', function () {
    var list = getFiltered().slice(0, state.shownCount);
    if (!list.length) { toast('没有可导出的图标'); return; }
    var payload = {
      count: list.length,
      style: {
        size: state.size,
        color: state.color,
        strokeWidth: state.strokeWidth,
        fillMode: state.fillMode,
        linecap: state.linecap
      },
      icons: list.map(function (ic) {
        return { name: ic.name, rawName: ic.rawName };
      })
    };
    downloadFile(JSON.stringify(payload, null, 2), 'lucide-icons.json', 'application/json;charset=utf-8');
    toast('已下载清单 JSON');
  });

  previewFavBtn.addEventListener('click', function () {
    if (state.selectedName) toggleFav(state.selectedName);
  });

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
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

  /* ============================================================
   * 初始化
   * ============================================================ */
  syncDefaultColorIfNeeded();
  buildLetterButtons();
  Array.prototype.forEach.call(strokeGridEl.children, function (b) {
    b.classList.toggle('active', parseFloat(b.dataset.stroke) === state.strokeWidth);
  });
  renderGrid(true);
  updatePreview();
})();
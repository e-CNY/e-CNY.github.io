/* js/image-diff.js —— 图片差异对比器（像素级 + 卷帘/高亮/闪烁/洋葱皮/差异框/导出） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * DOM
   * ============================================================ */
  var dropA = $('idf-drop-a'), fileA = $('idf-file-a');
  var dropB = $('idf-drop-b'), fileB = $('idf-file-b');
  var textA = $('idf-drop-a-text'), textB = $('idf-drop-b-text');
  var metaA = $('idf-meta-a'), metaB = $('idf-meta-b');

  var alignModeEl = $('idf-align-mode');
  var padColorEl = $('idf-pad-color');
  var usePicaEl = $('idf-use-pica');

  var algoEl = $('idf-algo');
  var thresholdEl = $('idf-threshold');
  var thresholdValEl = $('idf-threshold-val');
  var ignoreAlphaEl = $('idf-ignore-alpha');
  var diffColorEl = $('idf-diff-color');
  var diffOnDarkEl = $('idf-diff-on-dark');
  var onlyDiffEl = $('idf-only-diff');

  var showBoxesEl = $('idf-show-boxes');
  var blinkSpeedEl = $('idf-blink-speed');
  var blinkSpeedValEl = $('idf-blink-speed-val');
  var onionOpacityEl = $('idf-onion-opacity');
  var onionOpacityValEl = $('idf-onion-opacity-val');
  var deltaGainEl = $('idf-delta-gain');
  var sliderDirEl = $('idf-slider-dir');

  var btnSwap = $('idf-swap');
  var btnSample = $('idf-sample');
  var btnClearA = $('idf-clear-a');
  var btnClearB = $('idf-clear-b');
  var btnClear = $('idf-clear');

  var exportFormatEl = $('idf-export-format');
  var btnExportDiff = $('idf-export-diff');
  var btnExportView = $('idf-export-view');
  var btnExportHtml = $('idf-export-html');
  var btnExportJson = $('idf-export-json');
  var btnCopyStats = $('idf-copy-stats');
  var panelStatsEl = $('idf-panel-stats');
  var toastEl = $('idf-toast');

  var modeGroup = $('idf-mode-group');
  var modeBtns = Array.prototype.slice.call(document.querySelectorAll('.idf-mode-btn'));
  var zoomOutBtn = $('idf-zoom-out');
  var zoomInBtn = $('idf-zoom-in');
  var zoomLabelEl = $('idf-zoom-label');
  var fitBtn = $('idf-fit');
  var btn100 = $('idf-100');

  var viewportEl = $('idf-viewport');
  var canvasEl = $('idf-canvas');
  var emptyEl = $('idf-empty');

  var probeXY = $('idf-probe-xy');
  var probeA = $('idf-probe-a');
  var probeB = $('idf-probe-b');
  var probeDelta = $('idf-probe-delta');
  var probeASwatch = $('idf-probe-a-swatch');
  var probeBSwatch = $('idf-probe-b-swatch');

  var statsBodyEl = $('idf-stats-body');
  var boxCountEl = $('idf-box-count');
  var boxListEl = $('idf-box-list');

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    imgA: null,       // { img, name, width, height, size }
    imgB: null,
    workW: 0,
    workH: 0,
    canvasA: null,    // 对齐后的 A
    canvasB: null,
    diffCanvas: null, // 差异高亮图
    deltaCanvas: null,// 差值原图
    dataA: null,
    dataB: null,
    diffMask: null,   // Uint8Array (1=diff)
    diffCount: 0,
    totalPixels: 0,
    diffRatio: 0,
    maxDelta: 0,
    avgDelta: 0,
    boxes: [],        // [{x,y,w,h,count}]

    mode: 'slider',   // side | slider | diff | blink | delta | onion
    threshold: 24,
    algo: 'rgb',
    ignoreAlpha: true,
    diffColor: '#ff2d55',
    diffOnDark: true,
    onlyDiff: false,
    showBoxes: true,
    blinkSpeed: 1.4,
    onionOpacity: 0.5,
    deltaGain: 2,
    sliderDir: 'v',
    sliderPos: 0.5,   // 0~1

    // 视图变换（世界坐标 -> 屏幕）
    zoom: 1,
    panX: 0,
    panY: 0,
    gap: 16,          // 并排模式间距（世界单位）

    // 交互
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragPanX: 0,
    dragPanY: 0,
    draggingSlider: false,
    hoverSlider: false,

    // 渲染
    rafId: 0,
    blinkStart: performance.now(),
    computing: false,
    computeTimer: 0
  };

  var ctx = canvasEl.getContext('2d');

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
  function formatBytes(n) {
    if (!n || n < 0) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }
  function hexToRgb(hex) {
    var h = String(hex || '#ff2d55').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ============================================================
   * 画布尺寸自适应（DPI）
   * ============================================================ */
  function resizeViewportCanvas() {
    var rect = viewportEl.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));
    if (canvasEl.width !== w || canvasEl.height !== h) {
      canvasEl.width = w;
      canvasEl.height = h;
    }
    canvasEl.style.width = rect.width + 'px';
    canvasEl.style.height = rect.height + 'px';
  }

  /* ============================================================
   * 文件读取 / 图片加载
   * ============================================================ */
  function loadImageFile(file, which) {
    if (!file) return;
    if (!file.type || file.type.indexOf('image/') !== 0) {
      toast('请选择图片文件');
      return;
    }
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var obj = {
          img: img,
          name: file.name || 'image',
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          size: file.size || 0
        };
        if (which === 'a') {
          state.imgA = obj;
          textA.textContent = obj.name;
          metaA.textContent = obj.width + '×' + obj.height + ' · ' + formatBytes(obj.size);
          dropA.classList.add('has-image');
        } else {
          state.imgB = obj;
          textB.textContent = obj.name;
          metaB.textContent = obj.width + '×' + obj.height + ' · ' + formatBytes(obj.size);
          dropB.classList.add('has-image');
        }
        updateEmptyState();
        recomputeAll(true);
        toast('已载入图片 ' + which.toUpperCase() + '：' + obj.name);
      };
      img.onerror = function () { toast('图片加载失败'); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function bindDrop(zone, input, which) {
    zone.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) loadImageFile(input.files[0], which);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        zone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        zone.classList.remove('dragover');
      });
    });
    zone.addEventListener('drop', function (e) {
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadImageFile(e.dataTransfer.files[0], which);
      }
    });
  }
  bindDrop(dropA, fileA, 'a');
  bindDrop(dropB, fileB, 'b');

  // 全局粘贴：A 或 B 为空时优先填 A，再填 B；都满时更新 B
  document.addEventListener('paste', function (e) {
    if (!e.clipboardData) return;
    for (var i = 0; i < e.clipboardData.items.length; i++) {
      var it = e.clipboardData.items[i];
      if (it.type && it.type.indexOf('image/') === 0) {
        var f = it.getAsFile();
        if (f) {
          if (!state.imgA) loadImageFile(f, 'a');
          else if (!state.imgB) loadImageFile(f, 'b');
          else loadImageFile(f, 'b');
        }
        break;
      }
    }
  });

  /* ============================================================
   * 对齐与差异计算
   * ============================================================ */
  function getWorkSize() {
    var a = state.imgA, b = state.imgB;
    if (!a && !b) return { w: 0, h: 0 };
    if (!a) return { w: b.width, h: b.height };
    if (!b) return { w: a.width, h: a.height };
    var mode = alignModeEl.value;
    if (mode === 'left') return { w: a.width, h: a.height };
    if (mode === 'right') return { w: b.width, h: b.height };
    return { w: Math.max(a.width, b.width), h: Math.max(a.height, b.height) };
  }

  function makeCheckerCanvas(w, h, cell) {
    cell = cell || 12;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var cx = c.getContext('2d');
    for (var y = 0; y < h; y += cell) {
      for (var x = 0; x < w; x += cell) {
        var even = ((x / cell + y / cell) % 2 === 0);
        cx.fillStyle = even ? '#e5e7eb' : '#ffffff';
        cx.fillRect(x, y, cell, cell);
      }
    }
    return c;
  }

  function drawImageAligned(imgObj, targetW, targetH) {
    var c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    var cx = c.getContext('2d');

    // 补边背景
    var padMode = padColorEl.value;
    if (padMode === 'white') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, targetW, targetH); }
    else if (padMode === 'black') { cx.fillStyle = '#000000'; cx.fillRect(0, 0, targetW, targetH); }
    else if (padMode === 'checker') {
      cx.drawImage(makeCheckerCanvas(targetW, targetH, 12), 0, 0);
    } else {
      cx.clearRect(0, 0, targetW, targetH);
    }

    if (!imgObj) return c;

    // 如果尺寸一致直接绘制
    if (imgObj.width === targetW && imgObj.height === targetH) {
      cx.drawImage(imgObj.img, 0, 0);
      return c;
    }

    // 居中绘制（保持原尺寸还是缩放？）
    // 若目标尺寸大于源尺寸，按原尺寸居中；若目标小于源，缩放到目标内并居中裁剪？这里按“适配居中缩放”更直观
    var scale = Math.min(targetW / imgObj.width, targetH / imgObj.height);
    var dw = Math.round(imgObj.width * scale);
    var dh = Math.round(imgObj.height * scale);
    var dx = Math.round((targetW - dw) / 2);
    var dy = Math.round((targetH - dh) / 2);

    // 用 pica 异步替换是可选，但同步渲染用 drawImage + imageSmoothingQuality
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(imgObj.img, dx, dy, dw, dh);
    return c;
  }

  function recomputeAll(resetView) {
    clearTimeout(state.computeTimer);
    state.computeTimer = setTimeout(function () {
      if (state.computing) {
        state.computeTimer = 120;
        recomputeAll(resetView);
        return;
      }
      doCompute(resetView);
    }, 40);
  }

  function doCompute(resetView) {
    state.computing = true;
    try {
      var size = getWorkSize();
      if (!size.w || !size.h) {
        state.canvasA = null;
        state.canvasB = null;
        state.diffCanvas = null;
        state.deltaCanvas = null;
        state.totalPixels = 0;
        state.diffCount = 0;
        state.boxes = [];
        state.computing = false;
        updateEmptyState();
        renderStats();
        renderBoxes();
        requestRender();
        return;
      }

      state.workW = size.w;
      state.workH = size.h;

      var cA = drawImageAligned(state.imgA, size.w, size.h);
      var cB = drawImageAligned(state.imgB, size.w, size.h);
      state.canvasA = cA;
      state.canvasB = cB;

      if (!state.imgA || !state.imgB) {
        state.diffCanvas = null;
        state.deltaCanvas = null;
        state.totalPixels = 0;
        state.diffCount = 0;
        state.boxes = [];
        state.computing = false;
        updateEmptyState();
        renderStats();
        renderBoxes();
        if (resetView) fitView();
        requestRender();
        return;
      }

      // 读取像素
      var ctxA = cA.getContext('2d', { willReadFrequently: true });
      var ctxB = cB.getContext('2d', { willReadFrequently: true });
      var imgDataA, imgDataB;
      try {
        imgDataA = ctxA.getImageData(0, 0, size.w, size.h);
        imgDataB = ctxB.getImageData(0, 0, size.w, size.h);
      } catch (e) {
        toast('图片跨域或过大，无法读取像素');
        state.computing = false;
        return;
      }
      var dA = imgDataA.data;
      var dB = imgDataB.data;
      state.dataA = dA;
      state.dataB = dB;

      var diffCanvas = document.createElement('canvas');
      diffCanvas.width = size.w;
      diffCanvas.height = size.h;
      var diffCtx = diffCanvas.getContext('2d');
      var diffImg = diffCtx.createImageData(size.w, size.h);
      var dD = diffImg.data;

      var deltaCanvas = document.createElement('canvas');
      deltaCanvas.width = size.w;
      deltaCanvas.height = size.h;
      var deltaCtx = deltaCanvas.getContext('2d');
      var deltaImg = deltaCtx.createImageData(size.w, size.h);
      var dDel = deltaImg.data;

      var threshold = parseInt(thresholdEl.value, 10) || 0;
      var algo = algoEl.value;
      var ignoreAlpha = ignoreAlphaEl.checked;
      var diffRgb = hexToRgb(diffColorEl.value);
      var diffOnDark = diffOnDarkEl.checked;
      var onlyDiff = onlyDiffEl.checked;
      var gain = parseFloat(deltaGainEl.value) || 2;

      var mask = new Uint8Array(size.w * size.h);
      var diffCount = 0;
      var maxDelta = 0;
      var sumDelta = 0;

      for (var p = 0, i = 0; p < size.w * size.h; p++, i += 4) {
        var ar = dA[i], ag = dA[i + 1], ab = dA[i + 2], aa = dA[i + 3];
        var br = dB[i], bg = dB[i + 1], bb = dB[i + 2], ba = dB[i + 3];

        var delta;
        if (algo === 'lum') {
          var la = ar * 0.299 + ag * 0.587 + ab * 0.114;
          var lb = br * 0.299 + bg * 0.587 + bb * 0.114;
          delta = Math.abs(la - lb);
        } else if (algo === 'max') {
          delta = Math.max(Math.abs(ar - br), Math.abs(ag - bg), Math.abs(ab - bb));
        } else {
          // rgb 欧氏距离，归一到 0~255 感知尺度（除以 sqrt(3)? 通常保留欧氏距离，阈值 0~255 仍可用）
          var dr = ar - br, dg = ag - bg, db = ab - bb;
          delta = Math.sqrt(dr * dr + dg * dg + db * db) / 1.732;
        }

        var alphaDiff = ignoreAlpha ? 0 : Math.abs(aa - ba);
        var isDiff = (delta > threshold) || (alphaDiff > threshold);

        if (isDiff) {
          diffCount++;
          mask[p] = 1;
          if (delta > maxDelta) maxDelta = delta;
          sumDelta += delta;

          dD[i] = diffRgb[0];
          dD[i + 1] = diffRgb[1];
          dD[i + 2] = diffRgb[2];
          dD[i + 3] = 255;
        } else {
          if (onlyDiff) {
            dD[i] = 0; dD[i + 1] = 0; dD[i + 2] = 0; dD[i + 3] = 0;
          } else if (diffOnDark) {
            var gl = Math.round((ar * 0.299 + ag * 0.587 + ab * 0.114) * 0.25);
            dD[i] = gl; dD[i + 1] = gl; dD[i + 2] = gl; dD[i + 3] = 255;
          } else {
            dD[i] = Math.round(ar * 0.35 + 255 * 0.65);
            dD[i + 1] = Math.round(ag * 0.35 + 255 * 0.65);
            dD[i + 2] = Math.round(ab * 0.35 + 255 * 0.65);
            dD[i + 3] = 255;
          }
        }

        // 差值原图：绝对通道差 * gain
        var xr = Math.min(255, Math.abs(ar - br) * gain);
        var xg = Math.min(255, Math.abs(ag - bg) * gain);
        var xb = Math.min(255, Math.abs(ab - bb) * gain);
        dDel[i] = xr; dDel[i + 1] = xg; dDel[i + 2] = xb; dDel[i + 3] = 255;
      }

      diffCtx.putImageData(diffImg, 0, 0);
      deltaCtx.putImageData(deltaImg, 0, 0);

      state.diffCanvas = diffCanvas;
      state.deltaCanvas = deltaCanvas;
      state.diffMask = mask;
      state.totalPixels = size.w * size.h;
      state.diffCount = diffCount;
      state.diffRatio = state.totalPixels ? (diffCount / state.totalPixels * 100) : 0;
      state.maxDelta = maxDelta;
      state.avgDelta = diffCount ? (sumDelta / diffCount) : 0;
      state.boxes = findDiffBoxes(mask, size.w, size.h, 16);

      state.computing = false;
      updateEmptyState();
      renderStats();
      renderBoxes();
      if (resetView) fitView();
      else requestRender();
    } catch (err) {
      state.computing = false;
      if (window.console) console.error(err);
      toast('对比计算失败：' + (err && err.message || err));
    }
  }

  /* ============================================================
   * 差异外接框（网格 + 连通域）
   * ============================================================ */
  function findDiffBoxes(mask, w, h, cell) {
    var gw = Math.ceil(w / cell);
    var gh = Math.ceil(h / cell);
    var grid = new Uint8Array(gw * gh);
    var gridCounts = new Uint32Array(gw * gh);

    for (var y = 0; y < h; y++) {
      var gy = Math.floor(y / cell);
      var rowBase = gy * gw;
      var maskRow = y * w;
      for (var x = 0; x < w; x++) {
        if (mask[maskRow + x]) {
          var gx = Math.floor(x / cell);
          grid[rowBase + gx] = 1;
          gridCounts[rowBase + gx]++;
        }
      }
    }

    var visited = new Uint8Array(gw * gh);
    var boxes = [];
    var queue = new Int32Array(gw * gh);

    for (var idx = 0; idx < grid.length; idx++) {
      if (!grid[idx] || visited[idx]) continue;
      visited[idx] = 1;
      var qh = 0, qt = 0;
      queue[qt++] = idx;
      var minX = gw, minY = gh, maxX = -1, maxY = -1;
      var count = 0;

      while (qh < qt) {
        var cur = queue[qh++];
        var cx = cur % gw;
        var cy = Math.floor(cur / gw);
        if (cx < minX) minX = cx;
        if (cy < minY) minY = cy;
        if (cx > maxX) maxX = cx;
        if (cy > maxY) maxY = cy;
        count += gridCounts[cur];

        // 8 邻域
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            var nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            var nIdx = ny * gw + nx;
            if (grid[nIdx] && !visited[nIdx]) {
              visited[nIdx] = 1;
              queue[qt++] = nIdx;
            }
          }
        }
      }

      if (count > 0) {
        var bx = Math.max(0, minX * cell);
        var by = Math.max(0, minY * cell);
        var bw = Math.min(w, (maxX + 1) * cell) - bx;
        var bh = Math.min(h, (maxY + 1) * cell) - by;
        boxes.push({ x: bx, y: by, w: bw, h: bh, count: count });
      }
    }

    // 按差异像素数排序，取前 60 个
    boxes.sort(function (a, b) { return b.count - a.count; });
    if (boxes.length > 60) boxes.length = 60;
    return boxes;
  }

  /* ============================================================
   * 坐标变换：世界 <-> 屏幕
   * ============================================================ */
  function getWorldRect() {
    if (!state.workW || !state.workH) return { w: 0, h: 0 };
    if (state.mode === 'side') {
      return { w: state.workW * 2 + state.gap, h: state.workH };
    }
    return { w: state.workW, h: state.workH };
  }

  function fitView() {
    var rect = viewportEl.getBoundingClientRect();
    var wRect = getWorldRect();
    if (!wRect.w || !wRect.h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var vw = rect.width;
    var vh = rect.height;
    var pad = 24;

    var scale = Math.min((vw - pad * 2) / wRect.w, (vh - pad * 2) / wRect.h);
    scale = Math.max(0.02, Math.min(12, scale));

    state.zoom = scale;
    state.panX = (vw - wRect.w * scale) / 2;
    state.panY = (vh - wRect.h * scale) / 2;
    updateZoomLabel();
    requestRender();
  }

  function setZoom100() {
    var rect = viewportEl.getBoundingClientRect();
    var wRect = getWorldRect();
    if (!wRect.w || !wRect.h) return;
    state.zoom = 1;
    state.panX = (rect.width - wRect.w) / 2;
    state.panY = (rect.height - wRect.h) / 2;
    updateZoomLabel();
    requestRender();
  }

  function updateZoomLabel() {
    zoomLabelEl.textContent = Math.round(state.zoom * 100) + '%';
  }

  function screenToWorld(sx, sy) {
    var rect = viewportEl.getBoundingClientRect();
    var x = sx - rect.left;
    var y = sy - rect.top;
    return {
      x: (x - state.panX) / state.zoom,
      y: (y - state.panY) / state.zoom
    };
  }

  /* ============================================================
   * 渲染主循环
   * ============================================================ */
  function requestRender() {
    if (state.rafId) return;
    state.rafId = requestAnimationFrame(function () {
      state.rafId = 0;
      render();
    });
  }

  function render() {
    resizeViewportCanvas();
    var rect = viewportEl.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // 背景
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, rect.width, rect.height);

    if (!state.workW || !state.workH) return;

    var hasA = !!state.canvasA;
    var hasB = !!state.canvasB;
    if (!hasA && !hasB) return;

    // 应用世界变换
    ctx.save();
    ctx.translate(state.panX, state.panY);
    ctx.scale(state.zoom, state.zoom);
    ctx.imageSmoothingEnabled = state.zoom < 4;
    ctx.imageSmoothingQuality = 'high';

    if (state.mode === 'side') {
      // 并排
      if (hasA) ctx.drawImage(state.canvasA, 0, 0);
      if (hasB) ctx.drawImage(state.canvasB, state.workW + state.gap, 0);
      drawLabel(ctx, 'A', 8, 8);
      if (hasB) drawLabel(ctx, 'B', state.workW + state.gap + 8, 8);
    } else if (state.mode === 'slider') {
      if (!hasB || !hasA) {
        if (hasA) ctx.drawImage(state.canvasA, 0, 0);
        else if (hasB) ctx.drawImage(state.canvasB, 0, 0);
      } else if (state.sliderDir === 'v') {
        var splitX = state.workW * state.sliderPos;
        // 左 A，右 B
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, state.workH);
        ctx.clip();
        ctx.drawImage(state.canvasA, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, 0, state.workW - splitX, state.workH);
        ctx.clip();
        ctx.drawImage(state.canvasB, 0, 0);
        ctx.restore();

        // 分割线
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2 / state.zoom);
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, state.workH);
        ctx.stroke();

        // 把手
        var handleR = Math.max(8, 12 / state.zoom);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(splitX, state.workH / 2, handleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111318';
        ctx.font = Math.round(handleR * 1.1) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⇄', splitX, state.workH / 2 + 1);
        ctx.restore();
      } else {
        var splitY = state.workH * state.sliderPos;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, state.workW, splitY);
        ctx.clip();
        ctx.drawImage(state.canvasA, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, splitY, state.workW, state.workH - splitY);
        ctx.clip();
        ctx.drawImage(state.canvasB, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2 / state.zoom);
        ctx.beginPath();
        ctx.moveTo(0, splitY);
        ctx.lineTo(state.workW, splitY);
        ctx.stroke();

        var handleR2 = Math.max(8, 12 / state.zoom);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(state.workW / 2, splitY, handleR2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111318';
        ctx.font = Math.round(handleR2 * 1.1) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⇅', state.workW / 2, splitY + 1);
        ctx.restore();
      }
    } else if (state.mode === 'diff') {
      if (state.diffCanvas) ctx.drawImage(state.diffCanvas, 0, 0);
      else if (hasA) ctx.drawImage(state.canvasA, 0, 0);
      if (state.showBoxes && state.boxes.length) drawDiffBoxes(ctx);
    } else if (state.mode === 'blink') {
      var elapsed = (performance.now() - state.blinkStart) / 1000;
      var speed = parseFloat(blinkSpeedEl.value) || 1.4;
      var showA = Math.floor(elapsed * speed) % 2 === 0;
      if (showA) {
        if (hasA) ctx.drawImage(state.canvasA, 0, 0);
        else if (hasB) ctx.drawImage(state.canvasB, 0, 0);
      } else {
        if (hasB) ctx.drawImage(state.canvasB, 0, 0);
        else if (hasA) ctx.drawImage(state.canvasA, 0, 0);
      }
      drawLabel(ctx, showA ? 'A' : 'B', 8, 8);
    } else if (state.mode === 'delta') {
      if (state.deltaCanvas) ctx.drawImage(state.deltaCanvas, 0, 0);
      else if (hasA) ctx.drawImage(state.canvasA, 0, 0);
    } else if (state.mode === 'onion') {
      if (hasA) ctx.drawImage(state.canvasA, 0, 0);
      if (hasB) {
        var op = (parseInt(onionOpacityEl.value, 10) || 50) / 100;
        ctx.save();
        ctx.globalAlpha = op;
        ctx.drawImage(state.canvasB, 0, 0);
        ctx.restore();
      }
    }

    ctx.restore();

    // 闪烁模式持续重绘
    if (state.mode === 'blink') {
      requestRender();
    }
  }

  function drawLabel(ctx2, text, x, y) {
    var pad = 4 / state.zoom;
    var fs = Math.max(10, 12 / state.zoom);
    ctx2.save();
    ctx2.font = 'bold ' + fs + 'px system-ui, sans-serif';
    var tw = ctx2.measureText(text).width;
    ctx2.fillStyle = 'rgba(0,0,0,0.65)';
    ctx2.fillRect(x, y, tw + pad * 2, fs + pad * 2);
    ctx2.fillStyle = '#ffffff';
    ctx2.textBaseline = 'top';
    ctx2.fillText(text, x + pad, y + pad);
    ctx2.restore();
  }

  function drawDiffBoxes(ctx2) {
    var lw = Math.max(1, 1.5 / state.zoom);
    ctx2.save();
    ctx2.lineWidth = lw;
    ctx2.strokeStyle = '#ffe600';
    ctx2.setLineDash([6 / state.zoom, 4 / state.zoom]);
    state.boxes.forEach(function (b, idx) {
      ctx2.strokeRect(b.x, b.y, b.w, b.h);
      // 序号角标
      var fs = Math.max(9, 11 / state.zoom);
      ctx2.font = 'bold ' + fs + 'px system-ui, sans-serif';
      var label = '#' + (idx + 1);
      var tw = ctx2.measureText(label).width;
      ctx2.fillStyle = 'rgba(0,0,0,0.68)';
      ctx2.fillRect(b.x, Math.max(0, b.y - fs - 4 / state.zoom), tw + 6 / state.zoom, fs + 4 / state.zoom);
      ctx2.fillStyle = '#ffe600';
      ctx2.textBaseline = 'top';
      ctx2.fillText(label, b.x + 3 / state.zoom, Math.max(0, b.y - fs - 2 / state.zoom));
    });
    ctx2.restore();
  }

  /* ============================================================
   * 统计与差异区域列表
   * ============================================================ */
  function renderStats() {
    if (!state.totalPixels || (!state.imgA && !state.imgB)) {
      statsBodyEl.innerHTML = '<div class="idf-empty-small">尚未对比</div>';
      panelStatsEl.textContent = '等待图片';
      return;
    }

    if (!state.imgA || !state.imgB) {
      statsBodyEl.innerHTML = '<div class="idf-empty-small">请载入另一张图片开始对比</div>';
      panelStatsEl.textContent = '仅载入一张图片';
      return;
    }

    var items = [
      { k: '工作尺寸', v: state.workW + ' × ' + state.workH },
      { k: '总像素数', v: state.totalPixels.toLocaleString() },
      { k: '差异像素', v: state.diffCount.toLocaleString(), cls: state.diffCount ? 'warn' : '' },
      { k: '差异占比', v: state.diffRatio.toFixed(4) + '%', cls: state.diffRatio > 0 ? 'warn' : '' },
      { k: '最大差值', v: state.maxDelta.toFixed(2) },
      { k: '平均差值(差异区)', v: state.avgDelta.toFixed(2) },
      { k: '阈值 / 算法', v: state.threshold + ' / ' + state.algo },
      { k: '差异区域数', v: state.boxes.length }
    ];

    var html = '<div class="idf-kv-grid">';
    items.forEach(function (it) {
      html += '<div class="idf-kv"><span class="idf-k">' + escapeHtml(it.k) + '</span>' +
        '<span class="idf-v' + (it.cls ? ' ' + it.cls : '') + '">' + escapeHtml(it.v) + '</span></div>';
    });
    html += '</div>';
    statsBodyEl.innerHTML = html;

    panelStatsEl.textContent = '差异 ' + state.diffCount.toLocaleString() +
      ' (' + state.diffRatio.toFixed(3) + '%) · 框 ' + state.boxes.length;
  }

  function renderBoxes() {
    boxCountEl.textContent = state.boxes.length;
    if (!state.boxes.length) {
      boxListEl.innerHTML = '<div class="idf-empty-small">' +
        (state.imgA && state.imgB ? '未检测到差异区域' : '尚未检测') + '</div>';
      return;
    }
    var html = '';
    state.boxes.forEach(function (b, idx) {
      html += '<div class="idf-box-item" data-idx="' + idx + '">' +
        '<span><span class="box-idx">#' + (idx + 1) + '</span> ' +
        Math.round(b.x) + ',' + Math.round(b.y) + ' · ' + Math.round(b.w) + '×' + Math.round(b.h) + '</span>' +
        '<span class="box-meta">' + b.count.toLocaleString() + ' px</span>' +
        '</div>';
    });
    boxListEl.innerHTML = html;
  }

  boxListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.idf-box-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    var b = state.boxes[idx];
    if (!b) return;
    focusOnBox(b);
  });

  function focusOnBox(b) {
    var rect = viewportEl.getBoundingClientRect();
    var pad = 60;
    var scaleX = rect.width / Math.max(10, b.w + 40);
    var scaleY = rect.height / Math.max(10, b.h + 40);
    var zoom = Math.min(scaleX, scaleY);
    zoom = clamp(zoom, 0.1, 16);
    state.zoom = zoom;
    var cx = b.x + b.w / 2;
    var cy = b.y + b.h / 2;
    state.panX = rect.width / 2 - cx * zoom;
    state.panY = rect.height / 2 - cy * zoom;
    updateZoomLabel();
    requestRender();
    toast('已定位到差异框 #' + (idxSafe(b) + 1));
  }
  function idxSafe(b) { return state.boxes.indexOf(b); }

  /* ============================================================
   * 空状态与模式切换
   * ============================================================ */
  function updateEmptyState() {
    var empty = !state.imgA && !state.imgB;
    emptyEl.hidden = !empty;
    if (!empty) {
      var hint = '';
      if (!state.imgA) hint = '请再载入图片 A';
      else if (!state.imgB) hint = '请再载入图片 B';
      emptyEl.hidden = true;
      if (hint) panelStatsEl.textContent = hint;
    }
  }

  function setMode(mode) {
    state.mode = mode;
    modeBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    if (mode === 'blink') state.blinkStart = performance.now();
    fitView();
  }

  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });

  /* ============================================================
   * 画布交互：缩放 / 平移 / 卷帘拖动 / 像素探针
   * ============================================================ */
  viewportEl.addEventListener('wheel', function (e) {
    if (!state.workW || !state.workH) return;
    e.preventDefault();
    var rect = viewportEl.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var my = e.clientY - rect.top;
    var worldX = (mx - state.panX) / state.zoom;
    var worldY = (my - state.panY) / state.zoom;

    var factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    var newZoom = clamp(state.zoom * factor, 0.02, 32);
    state.zoom = newZoom;
    state.panX = mx - worldX * newZoom;
    state.panY = my - worldY * newZoom;
    updateZoomLabel();
    requestRender();
  }, { passive: false });

  function isNearSlider(worldX, worldY) {
    if (state.mode !== 'slider' || !state.imgA || !state.imgB) return false;
    if (state.sliderDir === 'v') {
      var splitX = state.workW * state.sliderPos;
      var threshold = 12 / state.zoom;
      return worldX >= splitX - threshold && worldX <= splitX + threshold;
    } else {
      var splitY = state.workH * state.sliderPos;
      var threshold2 = 12 / state.zoom;
      return worldY >= splitY - threshold2 && worldY <= splitY + threshold2;
    }
  }

  viewportEl.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var pt = screenToWorld(e.clientX, e.clientY);
    if (isNearSlider(pt.x, pt.y)) {
      state.draggingSlider = true;
      viewportEl.setPointerCapture(e.pointerId);
      return;
    }
    state.dragging = true;
    viewportEl.classList.add('dragging');
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.dragPanX = state.panX;
    state.dragPanY = state.panY;
    viewportEl.setPointerCapture(e.pointerId);
  });

  viewportEl.addEventListener('pointermove', function (e) {
    var rect = viewportEl.getBoundingClientRect();
    var pt = screenToWorld(e.clientX, e.clientY);

    if (state.draggingSlider) {
      if (state.sliderDir === 'v') {
        state.sliderPos = clamp(pt.x / state.workW, 0, 1);
      } else {
        state.sliderPos = clamp(pt.y / state.workH, 0, 1);
      }
      requestRender();
      return;
    }

    if (state.dragging) {
      state.panX = state.dragPanX + (e.clientX - state.dragStartX);
      state.panY = state.dragPanY + (e.clientY - state.dragStartY);
      requestRender();
      return;
    }

    // 悬停卷帘线改变鼠标样式
    var near = isNearSlider(pt.x, pt.y);
    viewportEl.classList.toggle('slider-hover', near && state.sliderDir === 'v');
    viewportEl.classList.toggle('slider-hover-h', near && state.sliderDir === 'h');

    // 像素探针
    updateProbe(pt);
  });

  function endDrag(e) {
    state.dragging = false;
    state.draggingSlider = false;
    viewportEl.classList.remove('dragging');
    try { viewportEl.releasePointerCapture(e.pointerId); } catch (err) {}
  }
  viewportEl.addEventListener('pointerup', endDrag);
  viewportEl.addEventListener('pointercancel', endDrag);
  viewportEl.addEventListener('pointerleave', function () {
    probeXY.textContent = '—';
    probeA.textContent = '—';
    probeB.textContent = '—';
    probeDelta.textContent = '—';
    probeASwatch.style.background = 'transparent';
    probeBSwatch.style.background = 'transparent';
  });

  function updateProbe(worldPt) {
    if (!state.dataA || !state.dataB || !state.workW || !state.workH) return;

    // 确定探针属于 A 还是 B / 主区域
    var x = Math.floor(worldPt.x);
    var y = Math.floor(worldPt.y);
    var inA = false, inB = false;
    if (state.mode === 'side') {
      if (x >= 0 && x < state.workW) { inA = true; }
      else if (x >= state.workW + state.gap && x < state.workW * 2 + state.gap) {
        inB = true;
        x = x - state.workW - state.gap;
      } else {
        clearProbe();
        return;
      }
    } else {
      inA = true; inB = true;
    }

    if (y < 0 || y >= state.workH || x < 0 || x >= state.workW) {
      clearProbe();
      return;
    }

    var p = y * state.workW + x;
    var i = p * 4;
    var ar = state.dataA[i], ag = state.dataA[i + 1], ab = state.dataA[i + 2], aa = state.dataA[i + 3];
    var br = state.dataB[i], bg = state.dataB[i + 1], bb = state.dataB[i + 2], ba = state.dataB[i + 3];

    probeXY.textContent = x + ', ' + y;
    probeA.textContent = 'rgba(' + ar + ',' + ag + ',' + ab + ',' + (aa / 255).toFixed(2) + ')';
    probeB.textContent = 'rgba(' + br + ',' + bg + ',' + bb + ',' + (ba / 255).toFixed(2) + ')';
    probeASwatch.style.background = 'rgb(' + ar + ',' + ag + ',' + ab + ')';
    probeBSwatch.style.background = 'rgb(' + br + ',' + bg + ',' + bb + ')';
    var dr = Math.abs(ar - br), dg = Math.abs(ag - bg), db = Math.abs(ab - bb);
    var delta = Math.sqrt(dr * dr + dg * dg + db * db) / 1.732;
    probeDelta.textContent = 'ΔRGB(' + dr + ',' + dg + ',' + db + ') · ' + delta.toFixed(1);
  }

  function clearProbe() {
    probeXY.textContent = '—';
    probeA.textContent = '—';
    probeB.textContent = '—';
    probeDelta.textContent = '—';
    probeASwatch.style.background = 'transparent';
    probeBSwatch.style.background = 'transparent';
  }

  /* ============================================================
   * 控件事件
   * ============================================================ */
  alignModeEl.addEventListener('change', function () { recomputeAll(true); });
  padColorEl.addEventListener('change', function () { recomputeAll(false); });
  usePicaEl.addEventListener('change', function () { recomputeAll(false); });

  algoEl.addEventListener('change', function () {
    state.algo = algoEl.value;
    recomputeAll(false);
  });
  thresholdEl.addEventListener('input', function () {
    thresholdValEl.textContent = thresholdEl.value;
    state.threshold = parseInt(thresholdEl.value, 10) || 0;
    recomputeAll(false);
  });
  ignoreAlphaEl.addEventListener('change', function () { recomputeAll(false); });
  diffColorEl.addEventListener('change', function () {
    state.diffColor = diffColorEl.value;
    recomputeAll(false);
  });
  diffOnDarkEl.addEventListener('change', function () { recomputeAll(false); });
  onlyDiffEl.addEventListener('change', function () { recomputeAll(false); });

  showBoxesEl.addEventListener('change', function () {
    state.showBoxes = showBoxesEl.checked;
    requestRender();
  });
  blinkSpeedEl.addEventListener('input', function () {
    blinkSpeedValEl.textContent = (parseFloat(blinkSpeedEl.value) || 1.4).toFixed(1) + '/s';
  });
  onionOpacityEl.addEventListener('input', function () {
    onionOpacityValEl.textContent = onionOpacityEl.value + '%';
    requestRender();
  });
  deltaGainEl.addEventListener('change', function () { recomputeAll(false); });
  sliderDirEl.addEventListener('change', function () {
    state.sliderDir = sliderDirEl.value;
    requestRender();
  });

  zoomOutBtn.addEventListener('click', function () {
    state.zoom = clamp(state.zoom / 1.2, 0.02, 32);
    updateZoomLabel();
    requestRender();
  });
  zoomInBtn.addEventListener('click', function () {
    state.zoom = clamp(state.zoom * 1.2, 0.02, 32);
    updateZoomLabel();
    requestRender();
  });
  fitBtn.addEventListener('click', fitView);
  btn100.addEventListener('click', setZoom100);

  /* 交换 / 清空 / 示例 */
  btnSwap.addEventListener('click', function () {
    var tmp = state.imgA;
    state.imgA = state.imgB;
    state.imgB = tmp;

    var t = textA.textContent; textA.textContent = textB.textContent; textB.textContent = t;
    var m = metaA.textContent; metaA.textContent = metaB.textContent; metaB.textContent = m;
    dropA.classList.toggle('has-image', !!state.imgA);
    dropB.classList.toggle('has-image', !!state.imgB);

    updateEmptyState();
    recomputeAll(true);
    toast('已交换 A / B');
  });

  btnClearA.addEventListener('click', function () {
    state.imgA = null;
    textA.textContent = '点击、拖入或粘贴图片 A';
    metaA.textContent = '尚未选择';
    dropA.classList.remove('has-image');
    updateEmptyState();
    recomputeAll(false);
    toast('已清空图片 A');
  });
  btnClearB.addEventListener('click', function () {
    state.imgB = null;
    textB.textContent = '点击、拖入或粘贴图片 B';
    metaB.textContent = '尚未选择';
    dropB.classList.remove('has-image');
    updateEmptyState();
    recomputeAll(false);
    toast('已清空图片 B');
  });
  btnClear.addEventListener('click', function () {
    state.imgA = null;
    state.imgB = null;
    textA.textContent = '点击、拖入或粘贴图片 A';
    textB.textContent = '点击、拖入或粘贴图片 B';
    metaA.textContent = '尚未选择';
    metaB.textContent = '尚未选择';
    dropA.classList.remove('has-image');
    dropB.classList.remove('has-image');
    updateEmptyState();
    recomputeAll(false);
    toast('已全部清空');
  });

  /* 示例图生成 */
  function makeDemoDataUrl(variant) {
    var c = document.createElement('canvas');
    c.width = 800;
    c.height = 480;
    var x = c.getContext('2d');

    // 背景
    var g = x.createLinearGradient(0, 0, 800, 480);
    if (variant === 'a') {
      g.addColorStop(0, '#1e3a8a');
      g.addColorStop(1, '#0ea5e9');
    } else {
      g.addColorStop(0, '#1e3a8a');
      g.addColorStop(1, '#0ea5e9');
    }
    x.fillStyle = g;
    x.fillRect(0, 0, 800, 480);

    // 标题
    x.fillStyle = '#ffffff';
    x.font = 'bold 42px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    x.fillText('UI 设计稿 ' + (variant === 'a' ? 'V1' : 'V2'), 48, 90);

    // 卡片
    x.fillStyle = 'rgba(255,255,255,0.16)';
    x.beginPath();
    x.roundRect ? x.roundRect(48, 130, 300, 220, 18) : x.rect(48, 130, 300, 220);
    x.fill();

    x.fillStyle = '#ffffff';
    x.font = '22px system-ui, "PingFang SC", sans-serif';
    x.fillText('差异对比演示', 72, 185);
    x.font = '15px system-ui, "PingFang SC", sans-serif';
    x.fillStyle = 'rgba(255,255,255,0.8)';
    x.fillText('拖动卷帘 / 切换差异高亮模式', 72, 220);
    x.fillText('查看像素级差异与差异框', 72, 246);

    // 按钮
    x.fillStyle = variant === 'a' ? '#f59e0b' : '#10b981';
    x.beginPath();
    x.roundRect ? x.roundRect(72, 280, 130, 42, 10) : x.rect(72, 280, 130, 42);
    x.fill();
    x.fillStyle = variant === 'a' ? '#3d2a10' : '#ffffff';
    x.font = 'bold 16px system-ui, sans-serif';
    x.fillText(variant === 'a' ? '立即体验' : '立即查看', 98, 307);

    // 右侧图形
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.beginPath();
    x.arc(590, 260, variant === 'a' ? 95 : 105, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath();
    x.arc(590, 260, 55, 0, Math.PI * 2);
    x.fill();

    // 装饰小方块
    if (variant === 'a') {
      x.fillStyle = '#f472b6';
      x.fillRect(430, 130, 26, 26);
    } else {
      // B 中移动并变色
      x.fillStyle = '#22d3ee';
      x.fillRect(455, 155, 32, 32);
      // 额外圆点差异
      x.fillStyle = '#facc15';
      x.beginPath();
      x.arc(490, 360, 14, 0, Math.PI * 2);
      x.fill();
    }

    // A 中独有的小点
    if (variant === 'a') {
      x.fillStyle = '#ef4444';
      x.beginPath();
      x.arc(740, 420, 12, 0, Math.PI * 2);
      x.fill();
    }

    // 底部说明
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.font = '13px system-ui, sans-serif';
    x.fillText('Demo Image ' + variant.toUpperCase() + ' · 800×480', 48, 448);

    return c.toDataURL('image/png');
  }

  btnSample.addEventListener('click', function () {
    var urlA = makeDemoDataUrl('a');
    var urlB = makeDemoDataUrl('b');
    var imgA = new Image();
    var imgB = new Image();
    var loaded = 0;

    function onOne() {
      loaded++;
      if (loaded === 2) {
        state.imgA = { img: imgA, name: 'demo-A.png', width: 800, height: 480, size: 0 };
        state.imgB = { img: imgB, name: 'demo-B.png', width: 800, height: 480, size: 0 };
        textA.textContent = 'demo-A.png';
        textB.textContent = 'demo-B.png';
        metaA.textContent = '800×480 · 示例';
        metaB.textContent = '800×480 · 示例';
        dropA.classList.add('has-image');
        dropB.classList.add('has-image');
        updateEmptyState();
        recomputeAll(true);
        toast('已生成示例图并完成对比');
      }
    }
    imgA.onload = onOne;
    imgB.onload = onOne;
    imgA.src = urlA;
    imgB.src = urlB;
  });

  /* ============================================================
   * 导出
   * ============================================================ */
  function captureViewCanvas(scale) {
    scale = scale || 2;
    var rect = viewportEl.getBoundingClientRect();
    var out = document.createElement('canvas');
    out.width = Math.round(rect.width * scale);
    out.height = Math.round(rect.height * scale);
    var octx = out.getContext('2d');
    octx.fillStyle = '#111318';
    octx.fillRect(0, 0, out.width, out.height);

    // 临时用世界坐标渲染当前视图
    octx.save();
    octx.scale(scale, scale);
    octx.translate(state.panX, state.panY);
    octx.scale(state.zoom, state.zoom);
    // 复用 draw logic
    if (state.mode === 'side') {
      if (state.canvasA) octx.drawImage(state.canvasA, 0, 0);
      if (state.canvasB) octx.drawImage(state.canvasB, state.workW + state.gap, 0);
    } else if (state.mode === 'diff') {
      if (state.diffCanvas) octx.drawImage(state.diffCanvas, 0, 0);
      if (state.showBoxes && state.boxes.length) {
        var savedZoom = state.zoom;
        state.zoom = savedZoom; // drawDiffBoxes uses state.zoom
        drawDiffBoxes(octx);
      }
    } else if (state.mode === 'delta') {
      if (state.deltaCanvas) octx.drawImage(state.deltaCanvas, 0, 0);
    } else if (state.mode === 'onion') {
      if (state.canvasA) octx.drawImage(state.canvasA, 0, 0);
      if (state.canvasB) {
        octx.globalAlpha = (parseInt(onionOpacityEl.value, 10) || 50) / 100;
        octx.drawImage(state.canvasB, 0, 0);
        octx.globalAlpha = 1;
      }
    } else {
      if (state.mode === 'slider') {
        if (!state.imgA || !state.imgB) {
          if (state.canvasA) octx.drawImage(state.canvasA, 0, 0);
        } else if (state.sliderDir === 'v') {
          var splitX = state.workW * state.sliderPos;
          octx.save();
          octx.beginPath();
          octx.rect(0, 0, splitX, state.workH);
          octx.clip();
          octx.drawImage(state.canvasA, 0, 0);
          octx.restore();
          octx.save();
          octx.beginPath();
          octx.rect(splitX, 0, state.workW - splitX, state.workH);
          octx.clip();
          octx.drawImage(state.canvasB, 0, 0);
          octx.restore();
        } else {
          var splitY = state.workH * state.sliderPos;
          octx.save();
          octx.beginPath();
          octx.rect(0, 0, state.workW, splitY);
          octx.clip();
          octx.drawImage(state.canvasA, 0, 0);
          octx.restore();
          octx.save();
          octx.beginPath();
          octx.rect(0, splitY, state.workW, state.workH - splitY);
          octx.clip();
          octx.drawImage(state.canvasB, 0, 0);
          octx.restore();
        }
      } else if (state.mode === 'blink') {
        if (state.canvasA) octx.drawImage(state.canvasA, 0, 0);
      }
    }
    octx.restore();
    return out;
  }

  function downloadCanvas(canvas, baseName) {
    var fmt = exportFormatEl.value || 'png';
    var mime = fmt === 'jpeg' ? 'image/jpeg' : (fmt === 'webp' ? 'image/webp' : 'image/png');
    var ext = fmt === 'jpeg' ? 'jpg' : fmt;
    canvas.toBlob(function (blob) {
      if (!blob) { toast('导出失败'); return; }
      downloadFile(blob, baseName + '.' + ext, mime);
      toast('已导出 ' + baseName + '.' + ext);
    }, mime, fmt === 'jpeg' ? 0.92 : undefined);
  }

  btnExportDiff.addEventListener('click', function () {
    if (!state.diffCanvas) { toast('请先载入两张图片进行对比'); return; }
    downloadCanvas(state.diffCanvas, 'image-diff-' + Date.now());
  });

  btnExportView.addEventListener('click', function () {
    if (!state.workW) { toast('请先载入图片'); return; }
    var viewCanvas = captureViewCanvas(2);
    downloadCanvas(viewCanvas, 'image-diff-view-' + Date.now());
  });

  btnExportJson.addEventListener('click', function () {
    if (!state.imgA || !state.imgB) { toast('请先完成对比'); return; }
    var payload = {
      generatedAt: new Date().toISOString(),
      imageA: state.imgA ? { name: state.imgA.name, width: state.imgA.width, height: state.imgA.height } : null,
      imageB: state.imgB ? { name: state.imgB.name, width: state.imgB.width, height: state.imgB.height } : null,
      workSize: { width: state.workW, height: state.workH },
      algorithm: state.algo,
      threshold: state.threshold,
      ignoreAlpha: state.ignoreAlpha,
      totalPixels: state.totalPixels,
      diffPixels: state.diffCount,
      diffRatioPercent: Number(state.diffRatio.toFixed(4)),
      maxDelta: Number(state.maxDelta.toFixed(2)),
      avgDeltaInDiff: Number(state.avgDelta.toFixed(2)),
      boxes: state.boxes
    };
    downloadFile(JSON.stringify(payload, null, 2), 'image-diff-stats-' + Date.now() + '.json', 'application/json;charset=utf-8');
    toast('已下载统计 JSON');
  });

  btnCopyStats.addEventListener('click', function () {
    if (!state.imgA || !state.imgB) { toast('请先完成对比'); return; }
    var lines = [
      '图片差异对比统计',
      'A: ' + state.imgA.name + ' (' + state.imgA.width + '×' + state.imgA.height + ')',
      'B: ' + state.imgB.name + ' (' + state.imgB.width + '×' + state.imgB.height + ')',
      '工作尺寸: ' + state.workW + '×' + state.workH,
      '算法: ' + state.algo + ' / 阈值: ' + state.threshold,
      '差异像素: ' + state.diffCount + ' / ' + state.totalPixels + ' (' + state.diffRatio.toFixed(4) + '%)',
      '最大差值: ' + state.maxDelta.toFixed(2) + ' / 平均差值(差异区): ' + state.avgDelta.toFixed(2),
      '差异区域数: ' + state.boxes.length
    ];
    copyText(lines.join('\n'));
  });

  btnExportHtml.addEventListener('click', function () {
    if (!state.imgA || !state.imgB) { toast('请先载入两张图片进行对比'); return; }

    // 缩略图防止 HTML 过大
    function thumbDataUrl(canvas, maxDim) {
      if (!canvas) return '';
      var scale = Math.min(1, (maxDim || 1200) / Math.max(canvas.width, canvas.height));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(canvas.width * scale));
      c.height = Math.max(1, Math.round(canvas.height * scale));
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.88);
    }

    var urlA = thumbDataUrl(state.canvasA, 1200);
    var urlB = thumbDataUrl(state.canvasB, 1200);
    var urlD = thumbDataUrl(state.diffCanvas, 1200);

    var boxRows = state.boxes.map(function (b, idx) {
      return '<tr><td>#' + (idx + 1) + '</td><td>' + b.x + ',' + b.y + '</td><td>' + b.w + '×' + b.h + '</td><td>' + b.count + '</td></tr>';
    }).join('');

    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>图片差异对比报告</title>\n' +
      '<style>\n' +
      'body{margin:0;background:#0f172a;color:#e2e8f0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;}\n' +
      '.wrap{max-width:1100px;margin:0 auto;}\n' +
      'h1{font-size:1.35rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;opacity:.7;margin-bottom:18px;}\n' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;}\n' +
      '.card{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:12px;overflow:hidden;}\n' +
      '.card h2{font-size:.9rem;margin:0;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.1);}\n' +
      '.card img{display:block;width:100%;height:auto;background:#111;}\n' +
      '.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin-top:18px;}\n' +
      '.stat{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px 12px;}\n' +
      '.stat .k{font-size:.7rem;opacity:.65;display:block;}\n' +
      '.stat .v{font-size:.92rem;font-weight:700;font-family:monospace;}\n' +
      'table{width:100%;border-collapse:collapse;margin-top:16px;font-size:.8rem;}\n' +
      'th,td{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.1);text-align:left;font-family:monospace;}\n' +
      'th{opacity:.7;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>🪞 图片差异对比报告</h1>\n' +
      '<div class="sub">生成时间：' + new Date().toLocaleString() + ' · 算法：' + escapeHtml(state.algo) + ' · 阈值：' + state.threshold + '</div>\n' +
      '<div class="grid">\n' +
      '<div class="card"><h2>🅰️ 图片 A · ' + escapeHtml(state.imgA.name) + '</h2><img src="' + urlA + '" alt="A"></div>\n' +
      '<div class="card"><h2>🅱️ 图片 B · ' + escapeHtml(state.imgB.name) + '</h2><img src="' + urlB + '" alt="B"></div>\n' +
      '<div class="card"><h2>🔥 差异高亮图</h2><img src="' + urlD + '" alt="Diff"></div>\n' +
      '</div>\n' +
      '<div class="stats">\n' +
      '<div class="stat"><span class="k">工作尺寸</span><span class="v">' + state.workW + '×' + state.workH + '</span></div>\n' +
      '<div class="stat"><span class="k">总像素</span><span class="v">' + state.totalPixels.toLocaleString() + '</span></div>\n' +
      '<div class="stat"><span class="k">差异像素</span><span class="v">' + state.diffCount.toLocaleString() + '</span></div>\n' +
      '<div class="stat"><span class="k">差异占比</span><span class="v">' + state.diffRatio.toFixed(4) + '%</span></div>\n' +
      '<div class="stat"><span class="k">最大差值</span><span class="v">' + state.maxDelta.toFixed(2) + '</span></div>\n' +
      '<div class="stat"><span class="k">差异区域</span><span class="v">' + state.boxes.length + ' 个</span></div>\n' +
      '</div>\n' +
      (boxRows ? '<table><thead><tr><th>区域</th><th>位置(x,y)</th><th>尺寸</th><th>差异像素</th></tr></thead><tbody>' + boxRows + '</tbody></table>' : '') +
      '\n</div>\n</body>\n</html>';

    downloadFile(html, 'image-diff-report-' + Date.now() + '.html', 'text/html;charset=utf-8');
    toast('已下载 HTML 对比报告');
  });

  /* ============================================================
   * 键盘快捷键 & 窗口尺寸变化
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      fitView();
    } else if (e.key === '0') {
      e.preventDefault();
      setZoom100();
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      btnSwap.click();
    } else if (e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      btnExportDiff.click();
    } else if (e.key >= '1' && e.key <= '6') {
      var modes = ['side', 'slider', 'diff', 'blink', 'delta', 'onion'];
      var m = modes[parseInt(e.key, 10) - 1];
      if (m) setMode(m);
    } else if (e.key === ' ') {
      e.preventDefault();
      if (state.mode !== 'blink') setMode('blink');
    }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resizeViewportCanvas();
      fitView();
    }, 120);
  });

  // 主题切换时重绘
  new MutationObserver(function () {
    requestRender();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ============================================================
   * 初始化
   * ============================================================ */
  resizeViewportCanvas();
  updateZoomLabel();
  updateEmptyState();
  renderStats();
  renderBoxes();
  requestRender();
})();
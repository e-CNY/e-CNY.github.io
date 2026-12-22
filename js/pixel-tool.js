/* js/pixel-tool.js —— 像素画点阵画板 + 拼豆/十字绣图纸生成器（合并升级版） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * Toast
   * ============================================================ */
  var toastEl = $('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  /* ============================================================
   * DOM
   * ============================================================ */
  var viewportEl     = $('px-viewport');
  var canvasWrapEl   = $('px-canvas-wrap');
  var canvas         = $('px-canvas');
  var ctx            = canvas.getContext('2d');
  var originalHintEl = $('px-original-hint');

  var gridSizeSelect = $('px-grid-size');
  var customWEl      = $('px-custom-w');
  var customHEl      = $('px-custom-h');
  var btnApplySize   = $('btn-apply-size');
  var keepRatioEl    = $('px-keep-ratio');

  var paletteSelectEl = $('px-palette-select');
  var paletteImportEl = $('px-palette-import');
  var paletteListEl   = $('px-palette-list');
  var quantAlgoEl     = $('px-quant-algo');
  var ditherModeEl    = $('px-dither-mode');
  var maxColorsEl     = $('px-max-colors');
  var btnQuantize     = $('btn-quantize');

  var showGridEl     = $('px-show-grid');
  var showMajorEl    = $('px-show-major');
  var showCoordsEl   = $('px-show-coords');
  var showCodesEl    = $('px-show-codes');
  var showCheckerEl  = $('px-show-checker');
  var viewToggleBtn  = $('px-view-toggle');

  var brushSizeSelect = $('px-brush-size');
  var colorPicker     = $('px-color');
  var colorValText    = $('px-color-val');
  var colorCodeText   = $('px-color-code');
  var mirrorModeSelect= $('px-mirror-mode');
  var shapeFillCheckbox = $('px-shape-fill');

  var toolBtns        = Array.prototype.slice.call(document.querySelectorAll('.px-tool-btn'));
  var btnUndo         = $('btn-undo');
  var btnRedo         = $('btn-redo');
  var btnClear        = $('btn-clear');
  var importImgInput  = $('px-import-img');
  var saveJsonBtn     = $('btn-save-json');
  var loadJsonInput   = $('px-load-json');

  var exportScaleSelect  = $('px-export-scale');
  var exportFormatSelect = $('px-export-format');
  var btnExport          = $('btn-export');
  var btnExportChartPng  = $('btn-export-chart-png');
  var btnExportPdf       = $('btn-export-pdf');
  var btnExportXlsx      = $('btn-export-xlsx');
  var btnExportCsv       = $('btn-export-csv');
  var btnExportHtml      = $('btn-export-html');
  var btnCopyBom         = $('btn-copy-bom');

  var sizeLabelEl     = $('px-size-label');
  var paletteLabelEl  = $('px-palette-label');
  var zoomOutBtn      = $('px-zoom-out');
  var zoomInBtn       = $('px-zoom-in');
  var zoomFitBtn      = $('px-zoom-fit');
  var zoom100Btn      = $('px-zoom-100');
  var zoomLabelEl     = $('px-zoom-label');

  var bomCountEl      = $('px-bom-count');
  var bomTotalEl      = $('px-bom-total');
  var bomSortEl       = $('px-bom-sort');
  var bomListEl       = $('px-bom-list');
  var btnBomRefresh   = $('btn-bom-refresh');

  /* ============================================================
   * 色板数据
   * ============================================================ */
  var PALETTES = {
    perler32: [
      { code: 'P01', name: '黑', hex: '#1a1a1a' },
      { code: 'P02', name: '白', hex: '#ffffff' },
      { code: 'P03', name: '红', hex: '#d62828' },
      { code: 'P04', name: '橙', hex: '#f77f00' },
      { code: 'P05', name: '黄', hex: '#fcbf49' },
      { code: 'P06', name: '黄绿', hex: '#a7c957' },
      { code: 'P07', name: '绿', hex: '#2a9d8f' },
      { code: 'P08', name: '深绿', hex: '#1b5e20' },
      { code: 'P09', name: '浅蓝', hex: '#90e0ef' },
      { code: 'P10', name: '天蓝', hex: '#00b4d8' },
      { code: 'P11', name: '蓝', hex: '#0077b6' },
      { code: 'P12', name: '深蓝', hex: '#03045e' },
      { code: 'P13', name: '紫', hex: '#7209b7' },
      { code: 'P14', name: '浅紫', hex: '#b5179e' },
      { code: 'P15', name: '粉', hex: '#f72585' },
      { code: 'P16', name: '浅粉', hex: '#ffc6ff' },
      { code: 'P17', name: '棕', hex: '#6f4e37' },
      { code: 'P18', name: '浅棕', hex: '#a47148' },
      { code: 'P19', name: '米色', hex: '#e5d9bd' },
      { code: 'P20', name: '肤色', hex: '#f5cba7' },
      { code: 'P21', name: '灰', hex: '#8d99ae' },
      { code: 'P22', name: '浅灰', hex: '#d3d3d3' },
      { code: 'P23', name: '深灰', hex: '#2b2d42' },
      { code: 'P24', name: '青绿', hex: '#48cae4' },
      { code: 'P25', name: '薄荷', hex: '#80ed99' },
      { code: 'P26', name: '橄榄', hex: '#6b8e23' },
      { code: 'P27', name: '酒红', hex: '#780000' },
      { code: 'P28', name: '藏青', hex: '#1d3557' },
      { code: 'P29', name: '柠檬黄', hex: '#f4f269' },
      { code: 'P30', name: '珊瑚', hex: '#ff6b6b' },
      { code: 'P31', name: '咖啡', hex: '#4a2c2a' },
      { code: 'P32', name: '奶油', hex: '#fff1e6' }
    ],
    dmc48: [
      { code: '310', name: '黑', hex: '#000000' },
      { code: 'B5200', name: '白', hex: '#ffffff' },
      { code: '321', name: '圣诞红', hex: '#c72c48' },
      { code: '666', name: '亮红', hex: '#e31b23' },
      { code: '743', name: '黄', hex: '#fedb00' },
      { code: '727', name: '浅黄', hex: '#fff1af' },
      { code: '704', name: '黄绿', hex: '#b8d62e' },
      { code: '703', name: '嫩绿', hex: '#7bb661' },
      { code: '702', name: '绿', hex: '#47a76a' },
      { code: '700', name: '深绿', hex: '#007a3d' },
      { code: '3843', name: '蓝绿', hex: '#00a5b5' },
      { code: '3846', name: '亮青', hex: '#00cccc' },
      { code: '798', name: '深蓝', hex: '#3a5ba0' },
      { code: '797', name: '皇家蓝', hex: '#13447c' },
      { code: '796', name: '深蓝2', hex: '#0b2c5c' },
      { code: '3837', name: '紫', hex: '#8a2be2' },
      { code: '550', name: '深紫', hex: '#5c005c' },
      { code: '552', name: '中紫', hex: '#8e44ad' },
      { code: '553', name: '紫罗兰', hex: '#a55eea' },
      { code: '3607', name: '浅紫', hex: '#c56cf0' },
      { code: '602', name: '粉红', hex: '#ff69b4' },
      { code: '601', name: '深粉', hex: '#d81b60' },
      { code: '818', name: '浅粉', hex: '#ffb6c1' },
      { code: '819', name: '极浅粉', hex: '#ffe4e9' },
      { code: '3820', name: '橘黄', hex: '#f7b731' },
      { code: '741', name: '橙', hex: '#ff8c00' },
      { code: '720', name: '深橙', hex: '#e65100' },
      { code: '433', name: '棕', hex: '#7b4b2a' },
      { code: '434', name: '浅棕', hex: '#985b33' },
      { code: '435', name: '极浅棕', hex: '#b8743b' },
      { code: '437', name: '棕褐', hex: '#e6b88a' },
      { code: '738', name: '米色', hex: '#e8cba8' },
      { code: '3770', name: '奶油白', hex: '#fff5e1' },
      { code: '3778', name: '陶红', hex: '#cd5c5c' },
      { code: '3721', name: '深玫瑰', hex: '#a52a2a' },
      { code: '318', name: '灰紫', hex: '#b0b0c0' },
      { code: '414', name: '深灰', hex: '#4d4d4d' },
      { code: '415', name: '珍珠灰', hex: '#d3d3d3' },
      { code: '317', name: '中灰', hex: '#808080' },
      { code: '3799', name: '炭灰', hex: '#333333' },
      { code: '728', name: '金黄', hex: '#f4c430' },
      { code: '783', name: '中黄', hex: '#ffcc00' },
      { code: '3853', name: '亮橙', hex: '#ff9f43' },
      { code: '561', name: '深翠绿', hex: '#0a5c36' },
      { code: '562', name: '中翠绿', hex: '#1e8b5c' },
      { code: '563', name: '浅翠绿', hex: '#48c774' },
      { code: '3844', name: '深蓝绿', hex: '#006d77' },
      { code: '3845', name: '中蓝绿', hex: '#00a6a6' }
    ],
    generic16: [
      { code: 'G01', name: '黑', hex: '#000000' },
      { code: 'G02', name: '白', hex: '#ffffff' },
      { code: 'G03', name: '红', hex: '#e53935' },
      { code: 'G04', name: '橙', hex: '#fb8c00' },
      { code: 'G05', name: '黄', hex: '#fdd835' },
      { code: 'G06', name: '绿', hex: '#43a047' },
      { code: 'G07', name: '青', hex: '#00acc1' },
      { code: 'G08', name: '蓝', hex: '#1e88e5' },
      { code: 'G09', name: '深蓝', hex: '#283593' },
      { code: 'G10', name: '紫', hex: '#8e24aa' },
      { code: 'G11', name: '粉', hex: '#ec407a' },
      { code: 'G12', name: '棕', hex: '#6d4c41' },
      { code: 'G13', name: '肤色', hex: '#ffccbc' },
      { code: 'G14', name: '灰', hex: '#9e9e9e' },
      { code: 'G15', name: '浅灰', hex: '#e0e0e0' },
      { code: 'G16', name: '深灰', hex: '#424242' }
    ],
    generic32: [
      { code: 'C01', name: '黑', hex: '#000000' },
      { code: 'C02', name: '白', hex: '#ffffff' },
      { code: 'C03', name: '浅灰', hex: '#e0e0e0' },
      { code: 'C04', name: '灰', hex: '#9e9e9e' },
      { code: 'C05', name: '深灰', hex: '#616161' },
      { code: 'C06', name: '红', hex: '#e53935' },
      { code: 'C07', name: '深红', hex: '#b71c1c' },
      { code: 'C08', name: '粉红', hex: '#ff80ab' },
      { code: 'C09', name: '橙', hex: '#fb8c00' },
      { code: 'C10', name: '深橙', hex: '#e65100' },
      { code: 'C11', name: '黄', hex: '#fdd835' },
      { code: 'C12', name: '浅黄', hex: '#fff59d' },
      { code: 'C13', name: '黄绿', hex: '#c0ca33' },
      { code: 'C14', name: '浅绿', hex: '#81c784' },
      { code: 'C15', name: '绿', hex: '#43a047' },
      { code: 'C16', name: '深绿', hex: '#1b5e20' },
      { code: 'C17', name: '薄荷', hex: '#80ed99' },
      { code: 'C18', name: '青绿', hex: '#00bfa5' },
      { code: 'C19', name: '青', hex: '#00acc1' },
      { code: 'C20', name: '浅蓝', hex: '#81d4fa' },
      { code: 'C21', name: '天蓝', hex: '#039be5' },
      { code: 'C22', name: '蓝', hex: '#1e88e5' },
      { code: 'C23', name: '深蓝', hex: '#283593' },
      { code: 'C24', name: '藏青', hex: '#0d1b2a' },
      { code: 'C25', name: '靛蓝', hex: '#5c6bc0' },
      { code: 'C26', name: '紫', hex: '#8e24aa' },
      { code: 'C27', name: '浅紫', hex: '#ce93d8' },
      { code: 'C28', name: '棕', hex: '#6d4c41' },
      { code: 'C29', name: '浅棕', hex: '#a1887f' },
      { code: 'C30', name: '肤色', hex: '#ffccbc' },
      { code: 'C31', name: '米色', hex: '#e5d9bd' },
      { code: 'C32', name: '奶油', hex: '#fff8e1' }
    ],
    bw: [
      { code: 'B01', name: '黑', hex: '#000000' },
      { code: 'B02', name: '白', hex: '#ffffff' }
    ],
    gray: [
      { code: 'K0', name: '黑', hex: '#000000' },
      { code: 'K1', name: '深灰', hex: '#333333' },
      { code: 'K2', name: '中深灰', hex: '#555555' },
      { code: 'K3', name: '中灰', hex: '#777777' },
      { code: 'K4', name: '灰', hex: '#999999' },
      { code: 'K5', name: '浅灰', hex: '#bbbbbb' },
      { code: 'K6', name: '极浅灰', hex: '#dddddd' },
      { code: 'K7', name: '白', hex: '#ffffff' }
    ],
    custom: []
  };

  var PALETTE_LABELS = {
    perler32: 'Perler 32 色',
    dmc48: 'DMC 48 色',
    generic16: '通用 16 色',
    generic32: '通用 32 色',
    bw: '黑白 2 色',
    gray: '灰阶 8 色',
    custom: '自定义色板'
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var PAD_LEFT = 30;
  var PAD_TOP = 26;
  var PAD_RIGHT = 10;
  var PAD_BOTTOM = 10;
  var BASE_CELL = 20;

  var gridW = 32;
  var gridH = 32;
  var cellSize = BASE_CELL;
  var gridData = [];
  var undoStack = [];
  var redoStack = [];
  var MAX_HISTORY = 60;

  var currentTool = 'pen';
  var currentColor = '#1a1a1a';
  var currentBrushSize = 1;
  var showGrid = true;
  var showMajor = true;
  var showCoords = true;
  var showCodes = true;
  var showChecker = false;
  var mirrorMode = 'none';
  var fillShapeMode = false;

  var zoom = 1;
  var panX = 0;
  var panY = 0;

  var currentPaletteId = 'perler32';
  var customPalette = [];

  var isDrawing = false;
  var isPanning = false;
  var spacePressed = false;
  var isRightClick = false;
  var lastPaintedCell = null;
  var dragStart = null;
  var lastMouseGridPos = null;
  var panStartX = 0, panStartY = 0, panOrigX = 0, panOrigY = 0;

  var originalImage = null; // { img, width, height }
  var showingOriginal = false;

  var autoSaveTimer = null;

  /* Konva */
  var konvaStage = null, konvaLayer = null;
  var hoverRect = null, coordText = null, coordBg = null, coordGroup = null;
  var symVGuide = null, symHGuide = null;
  var previewShape = null;

  /* ============================================================
   * 颜色工具
   * ============================================================ */
  function hexToRgb(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    if (isNaN(num)) return [0, 0, 0];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (x) {
      x = Math.max(0, Math.min(255, Math.round(x)));
      return ('0' + x.toString(16)).slice(-2);
    }).join('');
  }
  function colorLuma(hex) {
    var c = hexToRgb(hex);
    return c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
  }
  function normalizeHex(hex) {
    hex = String(hex || '').trim().toLowerCase();
    if (hex && hex[0] !== '#') hex = '#' + hex;
    if (/^#[0-9a-f]{3}$/.test(hex)) {
      hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    }
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
  }

  /* ============================================================
   * 色板工具
   * ============================================================ */
  function getActivePalette() {
    if (currentPaletteId === 'custom') return customPalette.slice();
    return (PALETTES[currentPaletteId] || PALETTES.perler32).slice();
  }

  function findPaletteEntry(hex) {
    var norm = normalizeHex(hex);
    if (!norm) return null;
    var pal = getActivePalette();
    for (var i = 0; i < pal.length; i++) {
      if (normalizeHex(pal[i].hex) === norm) return pal[i];
    }
    return null;
  }

  function buildColorPaletteUI() {
    var pal = getActivePalette();
    paletteLabelEl.textContent = PALETTE_LABELS[currentPaletteId] || '色板';
    if (!pal.length) {
      paletteListEl.innerHTML = '<div class="px-help-text" style="grid-column:1/-1;">自定义色板为空，请点击上方“导入自定义色板”（JSON 或 CSV）</div>';
      return;
    }
    var html = '';
    pal.forEach(function (item) {
      var hex = normalizeHex(item.hex) || '#000000';
      html += '<button type="button" class="px-color-swatch" ' +
        'style="background:' + hex + ';" ' +
        'data-color="' + hex + '" ' +
        'title="' + escapeHtml(item.code + ' ' + item.name + ' ' + hex) + '"></button>';
    });
    paletteListEl.innerHTML = html;
    updateSwatchActive(currentColor);
  }

  function updateSwatchActive(color) {
    var norm = normalizeHex(color);
    var swatches = paletteListEl.querySelectorAll('.px-color-swatch');
    Array.prototype.forEach.call(swatches, function (sw) {
      sw.classList.toggle('active', norm && sw.dataset.color === norm);
    });
  }

  function updateColorUI(color, keepHex) {
    var norm = normalizeHex(color) || '#000000';
    currentColor = norm;
    colorPicker.value = norm;
    colorValText.textContent = norm;
    var entry = findPaletteEntry(norm);
    if (entry) {
      colorCodeText.textContent = entry.code + ' ' + entry.name;
    } else {
      colorCodeText.textContent = '自定义色';
    }
    updateSwatchActive(norm);
  }

  /* ============================================================
   * 网格尺寸
   * ============================================================ */
  function applyGridSize(w, h, confirmClear) {
    w = Math.max(4, Math.min(200, parseInt(w, 10) || 32));
    h = Math.max(4, Math.min(200, parseInt(h, 10) || 32));
    if (confirmClear && gridData.some(function (c) { return c !== null; })) {
      if (!window.confirm('更改画布尺寸将清空当前画作，确定继续吗？')) return false;
    }
    gridW = w;
    gridH = h;
    customWEl.value = w;
    customHEl.value = h;
    resetCanvasState();
    return true;
  }

  function resetCanvasState() {
    cellSize = BASE_CELL;
    gridData = new Array(gridW * gridH).fill(null);
    undoStack = [];
    redoStack = [];
    lastPaintedCell = null;
    dragStart = null;
    clearPreview();
    hideHover();
    updateUndoRedoBtns();
    resizeCanvasElement();
    drawGrid();
    fitView();
    updateSizeLabels();
    updateBomUI();
    requestAnimationFrame(initKonvaLayer);
  }

  function updateSizeLabels() {
    sizeLabelEl.textContent = gridW + ' × ' + gridH;
  }

  function resizeCanvasElement() {
    var cw = PAD_LEFT + gridW * cellSize + PAD_RIGHT;
    var ch = PAD_TOP + gridH * cellSize + PAD_BOTTOM;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    canvasWrapEl.style.width = cw + 'px';
    canvasWrapEl.style.height = ch + 'px';
  }

  /* ============================================================
   * 视图变换
   * ============================================================ */
  function applyTransform() {
    canvasWrapEl.style.transform =
      'translate(' + panX + 'px,' + panY + 'px) scale(' + zoom + ')';
    zoomLabelEl.textContent = Math.round(zoom * 100) + '%';
  }

  function fitView() {
    var rect = viewportEl.getBoundingClientRect();
    var cw = PAD_LEFT + gridW * cellSize + PAD_RIGHT;
    var ch = PAD_TOP + gridH * cellSize + PAD_BOTTOM;
    if (!rect.width || !rect.height || !cw || !ch) return;
    var pad = 24;
    var s = Math.min((rect.width - pad * 2) / cw, (rect.height - pad * 2) / ch);
    s = Math.max(0.05, Math.min(8, s));
    zoom = s;
    panX = (rect.width - cw * s) / 2;
    panY = (rect.height - ch * s) / 2;
    applyTransform();
  }

  function setZoom100() {
    var rect = viewportEl.getBoundingClientRect();
    var cw = PAD_LEFT + gridW * cellSize + PAD_RIGHT;
    var ch = PAD_TOP + gridH * cellSize + PAD_BOTTOM;
    zoom = 1;
    panX = (rect.width - cw) / 2;
    panY = (rect.height - ch) / 2;
    applyTransform();
  }

  /* ============================================================
   * 画布绘制
   * ============================================================ */
  function drawGrid() {
    var cw = canvas.width, ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    // 整体白底（图纸纸面）
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);

    // 标尺区底色
    if (showCoords) {
      ctx.fillStyle = '#f4efe2';
      ctx.fillRect(0, 0, cw, PAD_TOP);
      ctx.fillRect(0, 0, PAD_LEFT, ch);
      // 左上角空白
      ctx.fillStyle = '#e8e0ce';
      ctx.fillRect(0, 0, PAD_LEFT, PAD_TOP);
    }

    // 网格区域
    var gx = PAD_LEFT;
    var gy = PAD_TOP;
    var gw = gridW * cellSize;
    var gh = gridH * cellSize;

    // 棋盘透明底
    if (showChecker) {
      var ck = Math.max(4, Math.floor(cellSize / 2));
      for (var yy = 0; yy < gh; yy += ck) {
        for (var xx = 0; xx < gw; xx += ck) {
          var even = ((xx / ck + yy / ck) % 2 === 0);
          ctx.fillStyle = even ? '#f3f4f6' : '#ffffff';
          ctx.fillRect(gx + xx, gy + yy, ck, ck);
        }
      }
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx, gy, gw, gh);
    }

    // 原图对比模式
    if (showingOriginal && originalImage && originalImage.img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(gx, gy, gw, gh);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      drawImageCover(ctx, originalImage.img, gx, gy, gw, gh);
      ctx.restore();
    } else {
      // 像素块
      for (var r = 0; r < gridH; r++) {
        for (var c = 0; c < gridW; c++) {
          var color = gridData[r * gridW + c];
          if (color) {
            ctx.fillStyle = color;
            ctx.fillRect(gx + c * cellSize, gy + r * cellSize, cellSize, cellSize);
          }
        }
      }
    }

    // 细网格
    if (showGrid && cellSize >= 4) {
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 0; i <= gridW; i++) {
        var xLine = gx + i * cellSize + 0.5;
        ctx.moveTo(xLine, gy);
        ctx.lineTo(xLine, gy + gh);
      }
      for (var j = 0; j <= gridH; j++) {
        var yLine = gy + j * cellSize + 0.5;
        ctx.moveTo(gx, yLine);
        ctx.lineTo(gx + gw, yLine);
      }
      ctx.stroke();
    }

    // 每 5 格粗线
    if (showMajor && cellSize >= 6) {
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = Math.max(1, Math.round(cellSize / 14));
      ctx.beginPath();
      for (var mi = 0; mi <= gridW; mi += 5) {
        var mx = gx + mi * cellSize + 0.5;
        ctx.moveTo(mx, gy);
        ctx.lineTo(mx, gy + gh);
      }
      for (var mj = 0; mj <= gridH; mj += 5) {
        var my = gy + mj * cellSize + 0.5;
        ctx.moveTo(gx, my);
        ctx.lineTo(gx + gw, my);
      }
      ctx.stroke();
    }

    // 网格外框
    ctx.strokeStyle = '#5a4e3d';
    ctx.lineWidth = Math.max(1, Math.round(cellSize / 12));
    ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

    // 格内色号
    if (showCodes && !showingOriginal && cellSize >= 12) {
      var fontSize = Math.max(7, Math.min(12, Math.floor(cellSize * 0.42)));
      ctx.font = 'bold ' + fontSize + 'px "SF Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var maxChars = cellSize >= 22 ? 4 : (cellSize >= 16 ? 3 : 2);

      for (var rr = 0; rr < gridH; rr++) {
        for (var cc = 0; cc < gridW; cc++) {
          var col = gridData[rr * gridW + cc];
          if (!col) continue;
          var entry = findPaletteEntry(col);
          var label = entry ? entry.code : col.replace('#', '').toUpperCase().slice(0, 3);
          if (label.length > maxChars) label = label.slice(0, maxChars);
          var lum = colorLuma(col);
          ctx.fillStyle = lum > 150 ? 'rgba(0,0,0,0.82)' : 'rgba(255,255,255,0.9)';
          ctx.fillText(label, gx + cc * cellSize + cellSize / 2, gy + rr * cellSize + cellSize / 2 + 0.5);
        }
      }
    }

    // 坐标刻度
    if (showCoords) {
      ctx.fillStyle = '#6b5d47';
      var coordFont = Math.max(8, Math.min(11, Math.floor(cellSize * 0.55)));
      ctx.font = coordFont + 'px "SF Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      var step = (cellSize >= 14 || gridW <= 32) ? 1 : 5;
      if (gridW > 64) step = 5;

      for (var cLabel = 0; cLabel < gridW; cLabel++) {
        if (step === 1 || cLabel % 5 === 0 || cLabel === 0) {
          var lx = gx + cLabel * cellSize + cellSize / 2;
          if (step === 1 || cLabel % 5 === 0) {
            ctx.fillText(String(cLabel + 1), lx, PAD_TOP / 2);
          }
        }
      }
      for (var rLabel = 0; rLabel < gridH; rLabel++) {
        if (step === 1 || rLabel % 5 === 0 || rLabel === 0) {
          var ly = gy + rLabel * cellSize + cellSize / 2;
          ctx.fillText(String(rLabel + 1), PAD_LEFT / 2, ly);
        }
      }
    }

    // 标尺分隔线
    if (showCoords) {
      ctx.strokeStyle = '#c9bda6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, PAD_TOP + 0.5);
      ctx.lineTo(cw, PAD_TOP + 0.5);
      ctx.moveTo(PAD_LEFT + 0.5, 0);
      ctx.lineTo(PAD_LEFT + 0.5, ch);
      ctx.stroke();
    }
  }

  function drawImageCover(c2, img, dx, dy, dw, dh) {
    var iw = img.naturalWidth || img.width;
    var ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var scale = Math.max(dw / iw, dh / ih);
    var sw = dw / scale;
    var sh = dh / scale;
    var sx = (iw - sw) / 2;
    var sy = (ih - sh) / 2;
    c2.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  /* ============================================================
   * 历史记录
   * ============================================================ */
  function pushHistory() {
    undoStack.push(gridData.slice());
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    updateUndoRedoBtns();
  }

  function updateUndoRedoBtns() {
    btnUndo.disabled = undoStack.length === 0;
    btnRedo.disabled = redoStack.length === 0;
  }

  btnUndo.addEventListener('click', function () {
    if (!undoStack.length) return;
    redoStack.push(gridData.slice());
    gridData = undoStack.pop();
    drawGrid();
    updateUndoRedoBtns();
    updateBomUI();
    autoSave();
  });

  btnRedo.addEventListener('click', function () {
    if (!redoStack.length) return;
    undoStack.push(gridData.slice());
    gridData = redoStack.pop();
    drawGrid();
    updateUndoRedoBtns();
    updateBomUI();
    autoSave();
  });

  /* ============================================================
   * 坐标与命中
   * ============================================================ */
  function getGridPos(e) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;

    var clientX = e.touches ? (e.touches[0] && e.touches[0].clientX) : e.clientX;
    var clientY = e.touches ? (e.touches[0] && e.touches[0].clientY) : e.clientY;
    if (clientX == null) return null;

    var x = (clientX - rect.left) * scaleX;
    var y = (clientY - rect.top) * scaleY;

    var gx = x - PAD_LEFT;
    var gy = y - PAD_TOP;
    if (gx < 0 || gy < 0) return null;

    var c = Math.floor(gx / cellSize);
    var r = Math.floor(gy / cellSize);
    if (c >= 0 && c < gridW && r >= 0 && r < gridH) {
      return { r: r, c: c, idx: r * gridW + c };
    }
    return null;
  }

  /* ============================================================
   * 绘制操作
   * ============================================================ */
  function paintCell(r, c, color) {
    var half = Math.floor(currentBrushSize / 2);
    var startR = r - half;
    var startC = c - half;
    for (var i = 0; i < currentBrushSize; i++) {
      for (var j = 0; j < currentBrushSize; j++) {
        var nr = startR + i;
        var nc = startC + j;
        if (nr >= 0 && nr < gridH && nc >= 0 && nc < gridW) {
          gridData[nr * gridW + nc] = color;
        }
      }
    }
  }

  function paintCellWithMirror(r, c, color) {
    paintCell(r, c, color);
    var doX = mirrorMode === 'x' || mirrorMode === 'xy';
    var doY = mirrorMode === 'y' || mirrorMode === 'xy';
    if (doX) paintCell(r, gridW - 1 - c, color);
    if (doY) paintCell(gridH - 1 - r, c, color);
    if (mirrorMode === 'xy') paintCell(gridH - 1 - r, gridW - 1 - c, color);
  }

  function floodFill(r, c, targetColor, replaceColor) {
    if (targetColor === replaceColor) return;
    var stack = [{ r: r, c: c }];
    while (stack.length > 0) {
      var pos = stack.pop();
      if (pos.r < 0 || pos.r >= gridH || pos.c < 0 || pos.c >= gridW) continue;
      var idx = pos.r * gridW + pos.c;
      if (gridData[idx] === targetColor) {
        gridData[idx] = replaceColor;
        stack.push({ r: pos.r - 1, c: pos.c });
        stack.push({ r: pos.r + 1, c: pos.c });
        stack.push({ r: pos.r, c: pos.c - 1 });
        stack.push({ r: pos.r, c: pos.c + 1 });
      }
    }
  }

  function applyFillMirror(pos, targetColor, replaceColor) {
    if (mirrorMode === 'x' || mirrorMode === 'xy') {
      var mC = gridW - 1 - pos.c;
      if (gridData[pos.r * gridW + mC] === targetColor) floodFill(pos.r, mC, targetColor, replaceColor);
    }
    if (mirrorMode === 'y' || mirrorMode === 'xy') {
      var mR = gridH - 1 - pos.r;
      if (gridData[mR * gridW + pos.c] === targetColor) floodFill(mR, pos.c, targetColor, replaceColor);
    }
    if (mirrorMode === 'xy') {
      var mR2 = gridH - 1 - pos.r;
      var mC2 = gridW - 1 - pos.c;
      if (gridData[mR2 * gridW + mC2] === targetColor) floodFill(mR2, mC2, targetColor, replaceColor);
    }
  }

  function bresenham(r0, c0, r1, c1, cb) {
    var dx = Math.abs(c1 - c0);
    var dy = Math.abs(r1 - r0);
    var sx = c0 < c1 ? 1 : -1;
    var sy = r0 < r1 ? 1 : -1;
    var err = dx - dy;
    while (true) {
      cb(r0, c0);
      if (r0 === r1 && c0 === c1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; c0 += sx; }
      if (e2 < dx) { err += dx; r0 += sy; }
    }
  }

  /* ============================================================
   * 绘制事件
   * ============================================================ */
  function isPanMode(e) {
    return currentTool === 'pan' || spacePressed || e.button === 1;
  }

  function startDraw(e) {
    if (isPanMode(e)) {
      startPan(e);
      return;
    }
    isRightClick = (e.button === 2);
    var pos = getGridPos(e);
    if (!pos) return;

    if (currentTool === 'picker') {
      var color = gridData[pos.idx];
      if (color) {
        updateColorUI(color);
        showToast('已吸取颜色：' + color);
      }
      return;
    }

    if (currentTool === 'fill') {
      var targetColor = gridData[pos.idx];
      var replaceColor = isRightClick ? null : currentColor;
      if (targetColor === replaceColor) return;
      pushHistory();
      floodFill(pos.r, pos.c, targetColor, replaceColor);
      applyFillMirror(pos, targetColor, replaceColor);
      drawGrid();
      updateBomUI();
      autoSave();
      return;
    }

    if (currentTool === 'line' || currentTool === 'rect' || currentTool === 'ellipse') {
      dragStart = pos;
      lastMouseGridPos = pos;
      isDrawing = true;
      updatePreviewShape(pos);
      return;
    }

    if (e.shiftKey && lastPaintedCell && (currentTool === 'pen' || currentTool === 'eraser')) {
      pushHistory();
      var color2 = (currentTool === 'eraser' || isRightClick) ? null : currentColor;
      bresenham(lastPaintedCell.r, lastPaintedCell.c, pos.r, pos.c, function (r, c) {
        paintCellWithMirror(r, c, color2);
      });
      drawGrid();
      lastPaintedCell = pos;
      updateBomUI();
      autoSave();
      return;
    }

    pushHistory();
    isDrawing = true;
    var paintColor = (currentTool === 'eraser' || isRightClick) ? null : currentColor;
    paintCellWithMirror(pos.r, pos.c, paintColor);
    lastPaintedCell = pos;
    drawGrid();
  }

  function draw(e) {
    if (isPanning) {
      movePan(e);
      return;
    }
    if (!isDrawing) return;
    e.preventDefault();
    var pos = getGridPos(e);
    if (!pos) return;

    if (dragStart) {
      lastMouseGridPos = pos;
      updatePreviewShape(pos);
      return;
    }

    if (currentTool === 'pen' || currentTool === 'eraser') {
      var color = isRightClick ? null : (currentTool === 'eraser' ? null : currentColor);
      paintCellWithMirror(pos.r, pos.c, color);
      lastPaintedCell = pos;
      drawGrid();
    }
  }

  function endDraw() {
    if (isPanning) {
      endPan();
      return;
    }
    if (!isDrawing) return;

    if (dragStart && lastMouseGridPos) {
      pushHistory();
      rasterizeShape(dragStart, lastMouseGridPos);
      drawGrid();
      updateBomUI();
      clearPreview();
      autoSave();
    }

    dragStart = null;
    isDrawing = false;
  }

  function rasterizeShape(start, end) {
    var color = currentColor;
    if (currentTool === 'line') {
      bresenham(start.r, start.c, end.r, end.c, function (r, c) {
        paintCellWithMirror(r, c, color);
      });
    } else if (currentTool === 'rect') {
      var minR = Math.min(start.r, end.r), maxR = Math.max(start.r, end.r);
      var minC = Math.min(start.c, end.c), maxC = Math.max(start.c, end.c);
      for (var r = minR; r <= maxR; r++) {
        for (var c = minC; c <= maxC; c++) {
          var onEdge = (r === minR || r === maxR || c === minC || c === maxC);
          if (fillShapeMode || onEdge) paintCellWithMirror(r, c, color);
        }
      }
    } else if (currentTool === 'ellipse') {
      var minRe = Math.min(start.r, end.r), maxRe = Math.max(start.r, end.r);
      var minCe = Math.min(start.c, end.c), maxCe = Math.max(start.c, end.c);
      var cx = (minCe + maxCe) / 2;
      var cy = (minRe + maxRe) / 2;
      var rx = (maxCe - minCe + 1) / 2;
      var ry = (maxRe - minRe + 1) / 2;
      var inside = {};
      for (var rr = minRe; rr <= maxRe; rr++) {
        for (var cc = minCe; cc <= maxCe; cc++) {
          var nx = (cc - cx) / rx;
          var ny = (rr - cy) / ry;
          if (nx * nx + ny * ny <= 1.0) inside[rr * gridW + cc] = true;
        }
      }
      for (var rr2 = minRe; rr2 <= maxRe; rr2++) {
        for (var cc2 = minCe; cc2 <= maxCe; cc2++) {
          var idx = rr2 * gridW + cc2;
          if (!inside[idx]) continue;
          if (fillShapeMode) {
            paintCellWithMirror(rr2, cc2, color);
          } else {
            var isBoundary =
              !inside[(rr2 - 1) * gridW + cc2] ||
              !inside[(rr2 + 1) * gridW + cc2] ||
              !inside[rr2 * gridW + (cc2 - 1)] ||
              !inside[rr2 * gridW + (cc2 + 1)];
            if (isBoundary) paintCellWithMirror(rr2, cc2, color);
          }
        }
      }
    }
  }

  /* ============================================================
   * 平移与缩放
   * ============================================================ */
  function startPan(e) {
    isPanning = true;
    viewportEl.classList.add('panning');
    var clientX = e.touches ? e.touches[0].clientX : e.clientX;
    var clientY = e.touches ? e.touches[0].clientY : e.clientY;
    panStartX = clientX;
    panStartY = clientY;
    panOrigX = panX;
    panOrigY = panY;
    if (e.preventDefault) e.preventDefault();
  }

  function movePan(e) {
    if (!isPanning) return;
    var clientX = e.touches ? e.touches[0].clientX : e.clientX;
    var clientY = e.touches ? e.touches[0].clientY : e.clientY;
    panX = panOrigX + (clientX - panStartX);
    panY = panOrigY + (clientY - panStartY);
    applyTransform();
    if (e.preventDefault) e.preventDefault();
  }

  function endPan() {
    if (!isPanning) return;
    isPanning = false;
    viewportEl.classList.remove('panning');
  }

  viewportEl.addEventListener('wheel', function (e) {
    e.preventDefault();
    var rect = viewportEl.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var my = e.clientY - rect.top;
    var wx = (mx - panX) / zoom;
    var wy = (my - panY) / zoom;
    var factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoom = Math.max(0.05, Math.min(24, zoom * factor));
    panX = mx - wx * zoom;
    panY = my - wy * zoom;
    applyTransform();
  }, { passive: false });

  /* ============================================================
   * 鼠标 / 触摸事件
   * ============================================================ */
  viewportEl.addEventListener('mousedown', function (e) {
    if (e.button === 2) {
      // 右键用于擦除
      isRightClick = true;
      var pos = getGridPos(e);
      if (pos) {
        pushHistory();
        paintCellWithMirror(pos.r, pos.c, null);
        drawGrid();
        updateBomUI();
        autoSave();
      }
      return;
    }
    startDraw(e);
  });

  window.addEventListener('mousemove', function (e) {
    if (isPanning) { movePan(e); return; }
    if (isDrawing) draw(e);
  });

  window.addEventListener('mouseup', function () {
    endDraw();
    endPan();
  });

  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  canvas.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) return; // 留给滚动? 这里简单单指
    startDraw(e);
  }, { passive: false });

  window.addEventListener('touchmove', function (e) {
    if (isPanning) { movePan(e); return; }
    if (isDrawing) draw(e);
  }, { passive: false });

  window.addEventListener('touchend', function () {
    endDraw();
    endPan();
  });

  /* 悬停更新 Konva */
  viewportEl.addEventListener('mousemove', function (e) {
    if (isPanning || isDrawing) {
      hideHover();
      return;
    }
    updateKonvaHover(e);
  });
  viewportEl.addEventListener('mouseleave', hideHover);

  /* 空格临时平移 */
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space') {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      spacePressed = true;
      viewportEl.classList.add('pan-ready');
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'Space') {
      spacePressed = false;
      viewportEl.classList.remove('pan-ready');
    }
  });

  /* ============================================================
   * Konva 浮层（本地逻辑像素坐标，随 CSS transform 缩放）
   * ============================================================ */
  function initKonvaLayer() {
    if (typeof Konva === 'undefined') return;
    var container = $('px-konva-container');
    if (!container) return;

    if (!konvaStage) {
      konvaStage = new Konva.Stage({
        container: 'px-konva-container',
        width: canvas.width,
        height: canvas.height
      });
      konvaLayer = new Konva.Layer({ listening: false });
      konvaStage.add(konvaLayer);

      symVGuide = new Konva.Line({
        points: [0, 0, 0, 0],
        stroke: '#4a90e2', strokeWidth: 1.5, dash: [6, 4],
        listening: false, visible: false
      });
      symHGuide = new Konva.Line({
        points: [0, 0, 0, 0],
        stroke: '#4a90e2', strokeWidth: 1.5, dash: [6, 4],
        listening: false, visible: false
      });
      konvaLayer.add(symVGuide);
      konvaLayer.add(symHGuide);

      hoverRect = new Konva.Rect({
        fill: 'rgba(138, 90, 43, 0.22)',
        stroke: '#8a5a2b', strokeWidth: 1.5,
        visible: false, listening: false
      });
      konvaLayer.add(hoverRect);

      coordBg = new Konva.Rect({
        fill: 'rgba(61,50,38,0.9)',
        cornerRadius: 4,
        listening: false, visible: false
      });
      coordText = new Konva.Text({
        text: '', fontSize: 11, fontFamily: 'monospace',
        fill: '#fff', padding: 5, listening: false
      });
      coordGroup = new Konva.Group({ listening: false, visible: false });
      coordGroup.add(coordBg);
      coordGroup.add(coordText);
      konvaLayer.add(coordGroup);
    } else {
      konvaStage.width(canvas.width);
      konvaStage.height(canvas.height);
    }

    updateGuides();
    konvaLayer.batchDraw();
  }

  function updateGuides() {
    if (!konvaStage || !symVGuide) return;
    var cx = PAD_LEFT + (gridW * cellSize) / 2;
    var cy = PAD_TOP + (gridH * cellSize) / 2;
    var gx = PAD_LEFT;
    var gy = PAD_TOP;
    var gw = gridW * cellSize;
    var gh = gridH * cellSize;

    symVGuide.visible(mirrorMode === 'x' || mirrorMode === 'xy');
    symHGuide.visible(mirrorMode === 'y' || mirrorMode === 'xy');

    symVGuide.points([cx, gy, cx, gy + gh]);
    symHGuide.points([gx, cy, gx + gw, cy]);
    if (konvaLayer) konvaLayer.batchDraw();
  }

  function updateKonvaHover(e) {
    if (!konvaStage || !hoverRect) return;
    var pos = getGridPos(e);
    if (!pos || showingOriginal) { hideHover(); return; }

    var x = PAD_LEFT + pos.c * cellSize;
    var y = PAD_TOP + pos.r * cellSize;
    hoverRect.x(x);
    hoverRect.y(y);
    hoverRect.width(cellSize);
    hoverRect.height(cellSize);
    hoverRect.visible(true);

    var color = gridData[pos.idx];
    var entry = color ? findPaletteEntry(color) : null;
    var text = 'C' + (pos.c + 1) + ' R' + (pos.r + 1);
    if (entry) text += ' · ' + entry.code;
    else if (color) text += ' · ' + color;
    coordText.text(text);
    var tw = coordText.width();
    var th = coordText.height();
    coordBg.width(tw);
    coordBg.height(th);

    var clientX = e.clientX;
    var clientY = e.clientY;
    var rect = canvas.getBoundingClientRect();
    var localX = (clientX - rect.left) * (canvas.width / rect.width);
    var localY = (clientY - rect.top) * (canvas.height / rect.height);

    var lx = localX + 14;
    var ly = localY - th - 8;
    if (lx + tw > canvas.width) lx = localX - tw - 14;
    if (ly < 0) ly = localY + 14;

    coordGroup.position({ x: lx, y: ly });
    coordGroup.visible(true);
    konvaLayer.batchDraw();
  }

  function hideHover() {
    if (!konvaStage || !hoverRect) return;
    hoverRect.visible(false);
    coordGroup.visible(false);
    konvaLayer.batchDraw();
  }

  /* 形状预览 */
  function hexToRgba(hex, alpha) {
    var rgb = hexToRgb(hex);
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha + ')';
  }

  function updatePreviewShape(currentPos) {
    if (!konvaStage || !dragStart) return;
    if (previewShape) { previewShape.destroy(); previewShape = null; }

    var r1 = dragStart.r, c1 = dragStart.c;
    var r2 = currentPos.r, c2 = currentPos.c;
    var minR = Math.min(r1, r2), maxR = Math.max(r1, r2);
    var minC = Math.min(c1, c2), maxC = Math.max(c1, c2);

    var fillC = fillShapeMode ? hexToRgba(currentColor, 0.35) : 'transparent';
    var strokeW = Math.max(1.5, Math.min(cellSize * 0.25, 4));

    if (currentTool === 'rect') {
      previewShape = new Konva.Rect({
        x: PAD_LEFT + minC * cellSize,
        y: PAD_TOP + minR * cellSize,
        width: (maxC - minC + 1) * cellSize,
        height: (maxR - minR + 1) * cellSize,
        stroke: currentColor, strokeWidth: strokeW,
        fill: fillC, listening: false, dash: [5, 3]
      });
    } else if (currentTool === 'line') {
      previewShape = new Konva.Line({
        points: [
          PAD_LEFT + (c1 + 0.5) * cellSize, PAD_TOP + (r1 + 0.5) * cellSize,
          PAD_LEFT + (c2 + 0.5) * cellSize, PAD_TOP + (r2 + 0.5) * cellSize
        ],
        stroke: currentColor, strokeWidth: strokeW,
        lineCap: 'round', listening: false, dash: [5, 3]
      });
    } else if (currentTool === 'ellipse') {
      previewShape = new Konva.Ellipse({
        x: PAD_LEFT + ((minC + maxC + 1) / 2) * cellSize,
        y: PAD_TOP + ((minR + maxR + 1) / 2) * cellSize,
        radiusX: ((maxC - minC + 1) / 2) * cellSize,
        radiusY: ((maxR - minR + 1) / 2) * cellSize,
        stroke: currentColor, strokeWidth: strokeW,
        fill: fillC, listening: false, dash: [5, 3]
      });
    }
    if (previewShape) konvaLayer.add(previewShape);
    konvaLayer.batchDraw();
  }

  function clearPreview() {
    if (previewShape) {
      previewShape.destroy();
      previewShape = null;
      if (konvaLayer) konvaLayer.batchDraw();
    }
  }

  /* ============================================================
   * 量化算法
   * ============================================================ */
  function rgbToLab(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var x, y, z;
    if (r > 0.04045) r = Math.pow((r + 0.055) / 1.055, 2.4); else r = r / 12.92;
    if (g > 0.04045) g = Math.pow((g + 0.055) / 1.055, 2.4); else g = g / 12.92;
    if (b > 0.04045) b = Math.pow((b + 0.055) / 1.055, 2.4); else b = b / 12.92;
    x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
    z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    function f(t) {
      return t > 0.008856 ? Math.pow(t, 1 / 3) : (7.787 * t + 16 / 116);
    }
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  function paletteDistance(algo, r1, g1, b1, r2, g2, b2, lab2) {
    if (algo === 'weighted') {
      var dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
      return Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
    }
    if (algo === 'lab') {
      var l1 = rgbToLab(r1, g1, b1);
      var dl = l1[0] - lab2[0], da = l1[1] - lab2[1], db2 = l1[2] - lab2[2];
      return Math.sqrt(dl * dl + da * da + db2 * db2);
    }
    var dr2 = r1 - r2, dg2 = g1 - g2, db3 = b1 - b2;
    return Math.sqrt(dr2 * dr2 + dg2 * dg2 + db3 * db3);
  }

  function quantizeImageData(imgData, w, h, palette, algo, dither, maxColors) {
    if (!palette || !palette.length) return imgData;
    var pal = palette.map(function (item) {
      var rgb = hexToRgb(item.hex);
      return {
        r: rgb[0], g: rgb[1], b: rgb[2],
        hex: normalizeHex(item.hex) || '#000000',
        code: item.code, name: item.name,
        lab: rgbToLab(rgb[0], rgb[1], rgb[2])
      };
    });

    // 颜色数量限制：先按完整色板粗量化统计用量，保留 topK 色板子集后再正式量化
    if (maxColors > 0 && maxColors < pal.length) {
      var counts = {};
      for (var i = 0; i < imgData.data.length; i += 4) {
        var a0 = imgData.data[i + 3];
        if (a0 < 128) continue;
        var bestIdx = nearestPalette(pal, imgData.data[i], imgData.data[i + 1], imgData.data[i + 2], algo);
        counts[bestIdx] = (counts[bestIdx] || 0) + 1;
      }
      var order = Object.keys(counts).sort(function (x, y) { return counts[y] - counts[x]; });
      var top = [];
      for (var k = 0; k < order.length && top.length < maxColors; k++) {
        top.push(pal[parseInt(order[k], 10)]);
      }
      if (top.length) pal = top;
    }

    var data = imgData.data;
    var buf = new Float32Array(data.length);
    for (var p = 0; p < data.length; p++) buf[p] = data[p];

    function nearestPalette(palArr, r, g, b, algoName) {
      var best = 0, bestD = Infinity;
      for (var pi = 0; pi < palArr.length; pi++) {
        var c = palArr[pi];
        var d = paletteDistance(algoName, r, g, b, c.r, c.g, c.b, c.lab);
        if (d < bestD) { bestD = d; best = pi; }
      }
      return best;
    }

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        if (buf[idx + 3] < 128) {
          data[idx + 3] = 0;
          continue;
        }
        var rr = buf[idx], gg = buf[idx + 1], bb = buf[idx + 2];
        if (dither === 'random') {
          rr += (Math.random() - 0.5) * 32;
          gg += (Math.random() - 0.5) * 32;
          bb += (Math.random() - 0.5) * 32;
        }
        var bestI = nearestPalette(pal, rr, gg, bb, algo);
        var chosen = pal[bestI];
        var er = rr - chosen.r, eg = gg - chosen.g, eb = bb - chosen.b;

        data[idx] = chosen.r;
        data[idx + 1] = chosen.g;
        data[idx + 2] = chosen.b;
        data[idx + 3] = 255;

        if (dither === 'floyd') {
          // 右
          if (x + 1 < w) distribute(buf, (y * w + x + 1) * 4, er, eg, eb, 7 / 16);
          // 左下
          if (x - 1 >= 0 && y + 1 < h) distribute(buf, ((y + 1) * w + x - 1) * 4, er, eg, eb, 3 / 16);
          // 下
          if (y + 1 < h) distribute(buf, ((y + 1) * w + x) * 4, er, eg, eb, 5 / 16);
          // 右下
          if (x + 1 < w && y + 1 < h) distribute(buf, ((y + 1) * w + x + 1) * 4, er, eg, eb, 1 / 16);
        }
      }
    }

    function distribute(bufArr, offset, er, eg, eb, factor) {
      if (offset + 2 >= bufArr.length) return;
      if (bufArr[offset + 3] < 128) return;
      bufArr[offset] += er * factor;
      bufArr[offset + 1] += eg * factor;
      bufArr[offset + 2] += eb * factor;
    }

    return imgData;
  }

  /* ============================================================
   * 图片导入 / 量化到当前画布
   * ============================================================ */
  function loadImageToGrid(img, shouldQuantize) {
    originalImage = { img: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height };
    var tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = gridW;
    tmpCanvas.height = gridH;
    var tmpCtx = tmpCanvas.getContext('2d');
    // 居中裁切/覆盖填满整个网格
    var iw = originalImage.width;
    var ih = originalImage.height;
    var scale = Math.max(gridW / iw, gridH / ih);
    var sw = gridW / scale;
    var sh = gridH / scale;
    var sx = (iw - sw) / 2;
    var sy = (ih - sh) / 2;
    tmpCtx.imageSmoothingEnabled = true;
    tmpCtx.imageSmoothingQuality = 'high';
    tmpCtx.drawImage(img, sx, sy, sw, sh, 0, 0, gridW, gridH);

    var imageData = tmpCtx.getImageData(0, 0, gridW, gridH);
    if (shouldQuantize) {
      var pal = getActivePalette();
      if (pal.length) {
        imageData = quantizeImageData(
          imageData, gridW, gridH, pal,
          quantAlgoEl.value,
          ditherModeEl.value,
          parseInt(maxColorsEl.value, 10) || 0
        );
      }
    }

    var d = imageData.data;
    gridData = new Array(gridW * gridH).fill(null);
    for (var i = 0; i < gridW * gridH; i++) {
      var off = i * 4;
      if (d[off + 3] < 128) {
        gridData[i] = null;
      } else {
        gridData[i] = rgbToHex(d[off], d[off + 1], d[off + 2]);
      }
    }
  }

  importImgInput.addEventListener('change', function (e) {
    if (!e.target.files.length) return;
    var file = e.target.files[0];
    if (!file.type.startsWith('image/')) { showToast('请选择图片文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        pushHistory();
        loadImageToGrid(img, true);
        showingOriginal = false;
        originalHintEl.hidden = true;
        drawGrid();
        updateBomUI();
        autoSave();
        showToast('图片已转换并量化为当前色板图纸');
      };
      img.onerror = function () { showToast('图片加载失败'); };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    this.value = '';
  });

  btnQuantize.addEventListener('click', function () {
    if (originalImage && originalImage.img) {
      pushHistory();
      loadImageToGrid(originalImage.img, true);
      showingOriginal = false;
      originalHintEl.hidden = true;
      drawGrid();
      updateBomUI();
      autoSave();
      showToast('已按当前色板重新量化');
    } else {
      // 对当前手绘/已有像素做色板量化
      var pal = getActivePalette();
      if (!pal.length) { showToast('请先选择或导入色板'); return; }
      pushHistory();
      var algo = quantAlgoEl.value;
      var palLab = pal.map(function (item) {
        var rgb = hexToRgb(item.hex);
        return { hex: normalizeHex(item.hex), lab: rgbToLab(rgb[0], rgb[1], rgb[2]), r: rgb[0], g: rgb[1], b: rgb[2] };
      });
      for (var i = 0; i < gridData.length; i++) {
        var c = gridData[i];
        if (!c) continue;
        var rgb = hexToRgb(c);
        var best = 0, bestD = Infinity;
        for (var p = 0; p < palLab.length; p++) {
          var d = paletteDistance(algo, rgb[0], rgb[1], rgb[2], palLab[p].r, palLab[p].g, palLab[p].b, palLab[p].lab);
          if (d < bestD) { bestD = d; best = p; }
        }
        gridData[i] = palLab[best].hex;
      }
      drawGrid();
      updateBomUI();
      autoSave();
      showToast('当前画布已量化到色板');
    }
  });

  /* ============================================================
   * 色板导入（JSON / CSV）
   * ============================================================ */
  paletteImportEl.addEventListener('change', function (e) {
    if (!e.target.files.length) return;
    var file = e.target.files[0];
    var reader = new FileReader();
    reader.onload = function (ev) {
      var text = String(ev.target.result || '').trim();
      var list = [];
      try {
        if (text[0] === '[') {
          var arr = JSON.parse(text);
          if (Array.isArray(arr)) {
            arr.forEach(function (it, idx) {
              var hex = normalizeHex(it.hex || it.color || it.value);
              if (!hex) return;
              list.push({
                code: String(it.code || it.id || ('X' + (idx + 1))),
                name: String(it.name || it.label || '自定义'),
                hex: hex
              });
            });
          }
        } else {
          // CSV/TSV
          var rows = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
          rows.forEach(function (line, idx) {
            var parts = line.split(/[,，\t;]+/).map(function (s) { return s.trim(); });
            if (parts.length < 2) return;
            var code = '', name = '', hex = null;
            parts.forEach(function (p) {
              var nh = normalizeHex(p);
              if (nh) hex = nh;
              else if (!code) code = p;
              else if (!name) name = p;
            });
            if (!hex) return;
            if (idx === 0 && /code|色号/i.test(line) && /hex|颜色/i.test(line)) return;
            list.push({
              code: code || ('X' + (idx + 1)),
              name: name || '自定义',
              hex: hex
            });
          });
        }
      } catch (err) {
        showToast('色板解析失败：' + err.message);
      }
      if (!list.length) { showToast('未识别到有效色板（需包含 code/name/hex 或 CSV 色号,名称,HEX）'); return; }
      customPalette = list;
      currentPaletteId = 'custom';
      paletteSelectEl.value = 'custom';
      buildColorPaletteUI();
      autoSave();
      showToast('已导入自定义色板：' + list.length + ' 色');
    };
    reader.readAsText(file);
    this.value = '';
  });

  /* ============================================================
   * 色号统计与采购清单
   * ============================================================ */
  function computeBom() {
    var counts = {};
    for (var i = 0; i < gridData.length; i++) {
      var c = gridData[i];
      if (!c) continue;
      var norm = normalizeHex(c) || c;
      counts[norm] = (counts[norm] || 0) + 1;
    }
    var total = 0;
    var list = Object.keys(counts).map(function (hex) {
      var cnt = counts[hex];
      total += cnt;
      var entry = findPaletteEntry(hex);
      return {
        hex: hex,
        count: cnt,
        code: entry ? entry.code : '自定义',
        name: entry ? entry.name : hex.toUpperCase()
      };
    });

    var sort = bomSortEl.value;
    list.sort(function (a, b) {
      if (sort === 'count-asc') return a.count - b.count;
      if (sort === 'code-asc') return String(a.code).localeCompare(String(b.code));
      return b.count - a.count;
    });

    return { list: list, total: total };
  }

  function updateBomUI() {
    var bom = computeBom();
    bomCountEl.textContent = bom.list.length;
    bomTotalEl.textContent = bom.total;
    if (!bom.list.length) {
      bomListEl.innerHTML = '<div class="px-empty-small">尚无像素或色板统计，开始绘制或导入图片后自动统计</div>';
      return;
    }
    var html = '';
    bom.list.forEach(function (item) {
      var pct = bom.total ? (item.count / bom.total * 100).toFixed(1) : '0.0';
      html += '<div class="px-bom-item">' +
        '<span class="px-bom-swatch" style="background:' + item.hex + ';"></span>' +
        '<div class="px-bom-info">' +
          '<div class="px-bom-code">' + escapeHtml(item.code) + '</div>' +
          '<div class="px-bom-name" title="' + escapeHtml(item.name + ' ' + item.hex) + '">' + escapeHtml(item.name) + '</div>' +
        '</div>' +
        '<div class="px-bom-count">' + item.count + '<span class="px-bom-pct">' + pct + '%</span></div>' +
        '</div>';
    });
    bomListEl.innerHTML = html;
  }

  /* ============================================================
   * 导出：图纸 Canvas 绘制
   * ============================================================ */
  function renderChartCanvas(opts) {
    opts = opts || {};
    var outCell = opts.cellSize || 24;
    var drawCoords = opts.coords !== undefined ? opts.coords : showCoords;
    var drawMajor = opts.major !== undefined ? opts.major : showMajor;
    var drawGridLine = opts.grid !== undefined ? opts.grid : showGrid;
    var drawCodes = opts.codes !== undefined ? opts.codes : showCodes;
    var title = opts.title || ('拼豆 / 像素图纸 ' + gridW + '×' + gridH);
    var withHeader = opts.withHeader !== false;

    // 防止超大网格导致画布爆掉
    var maxDim = 4096;
    while ((gridW * outCell) > maxDim - 80 || (gridH * outCell) > maxDim - 80) {
      outCell = Math.floor(outCell * 0.85);
      if (outCell < 6) break;
    }

    var padL = drawCoords ? Math.max(22, Math.floor(outCell * 1.2)) : 8;
    var padT = drawCoords ? Math.max(20, Math.floor(outCell * 1.0)) : 8;
    var padR = 10;
    var padB = 10;
    var headerH = withHeader ? 44 : 0;
    var footerH = 18;

    var cw = padL + gridW * outCell + padR;
    var ch = headerH + padT + gridH * outCell + padB + footerH;

    var c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    var cx = c.getContext('2d');

    // 纸张底
    cx.fillStyle = '#ffffff';
    cx.fillRect(0, 0, cw, ch);

    // 标题
    if (withHeader) {
      cx.fillStyle = '#3d3226';
      cx.font = 'bold 16px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      cx.textAlign = 'left';
      cx.textBaseline = 'middle';
      cx.fillText(title, 12, 16);
      cx.fillStyle = '#6b5d47';
      cx.font = '11px system-ui, "PingFang SC", sans-serif';
      var bom = computeBom();
      cx.fillText('格数：' + gridW + ' × ' + gridH + ' · 用色：' + bom.list.length + ' 色 · 总颗数：' + bom.total, 12, 34);
      cx.strokeStyle = '#ddcfb3';
      cx.beginPath();
      cx.moveTo(10, headerH - 4);
      cx.lineTo(cw - 10, headerH - 4);
      cx.stroke();
    }

    var gx = padL;
    var gy = headerH + padT;
    var gw = gridW * outCell;
    var gh = gridH * outCell;

    // 标尺底色
    if (drawCoords) {
      cx.fillStyle = '#f4efe2';
      cx.fillRect(gx, headerH, gw, padT);
      cx.fillRect(0, gy, padL, gh);
      cx.fillStyle = '#e8e0ce';
      cx.fillRect(0, headerH, padL, padT);
    }

    // 单元格颜色
    for (var r = 0; r < gridH; r++) {
      for (var col = 0; col < gridW; col++) {
        var color = gridData[r * gridW + col];
        if (color) {
          cx.fillStyle = color;
          cx.fillRect(gx + col * outCell, gy + r * outCell, outCell, outCell);
        }
      }
    }

    // 细网格
    if (drawGridLine && outCell >= 4) {
      cx.strokeStyle = 'rgba(0,0,0,0.14)';
      cx.lineWidth = 1;
      cx.beginPath();
      for (var i = 0; i <= gridW; i++) {
        cx.moveTo(gx + i * outCell + 0.5, gy);
        cx.lineTo(gx + i * outCell + 0.5, gy + gh);
      }
      for (var j = 0; j <= gridH; j++) {
        cx.moveTo(gx, gy + j * outCell + 0.5);
        cx.lineTo(gx + gw, gy + j * outCell + 0.5);
      }
      cx.stroke();
    }

    // 每 5 格粗线
    if (drawMajor && outCell >= 6) {
      cx.strokeStyle = 'rgba(0,0,0,0.5)';
      cx.lineWidth = Math.max(1, Math.round(outCell / 12));
      cx.beginPath();
      for (var mi = 0; mi <= gridW; mi += 5) {
        cx.moveTo(gx + mi * outCell + 0.5, gy);
        cx.lineTo(gx + mi * outCell + 0.5, gy + gh);
      }
      for (var mj = 0; mj <= gridH; mj += 5) {
        cx.moveTo(gx, gy + mj * outCell + 0.5);
        cx.lineTo(gx + gw, gy + mj * outCell + 0.5);
      }
      cx.stroke();
    }

    // 外框
    cx.strokeStyle = '#5a4e3d';
    cx.lineWidth = Math.max(1.5, Math.round(outCell / 10));
    cx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

    // 格内色号
    if (drawCodes && outCell >= 14) {
      var fs = Math.max(8, Math.min(12, Math.floor(outCell * 0.42)));
      cx.font = 'bold ' + fs + 'px "SF Mono", Consolas, monospace';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      var maxChars = outCell >= 24 ? 4 : 3;
      for (var rr = 0; rr < gridH; rr++) {
        for (var cc = 0; cc < gridW; cc++) {
          var colHex = gridData[rr * gridW + cc];
          if (!colHex) continue;
          var entry = findPaletteEntry(colHex);
          var label = entry ? entry.code : colHex.replace('#', '').toUpperCase().slice(0, 3);
          if (label.length > maxChars) label = label.slice(0, maxChars);
          var lum = colorLuma(colHex);
          cx.fillStyle = lum > 150 ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.92)';
          cx.fillText(label, gx + cc * outCell + outCell / 2, gy + rr * outCell + outCell / 2 + 0.5);
        }
      }
    }

    // 坐标
    if (drawCoords) {
      cx.fillStyle = '#5a4e3d';
      var cf = Math.max(8, Math.min(11, Math.floor(outCell * 0.5)));
      cx.font = cf + 'px "SF Mono", Consolas, monospace';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      var step = gridW > 50 ? 5 : 1;
      if (gridW <= 50 && outCell < 16) step = 5;
      for (var cc2 = 0; cc2 < gridW; cc2++) {
        if (step === 1 || cc2 % 5 === 0) {
          cx.fillText(String(cc2 + 1), gx + cc2 * outCell + outCell / 2, headerH + padT / 2);
        }
      }
      for (var rr2 = 0; rr2 < gridH; rr2++) {
        if (step === 1 || rr2 % 5 === 0) {
          cx.fillText(String(rr2 + 1), padL / 2, gy + rr2 * outCell + outCell / 2);
        }
      }
      // 分隔线
      cx.strokeStyle = '#c9bda6';
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(gx + 0.5, headerH);
      cx.lineTo(gx + 0.5, gy + gh);
      cx.moveTo(0, gy + 0.5);
      cx.lineTo(gx + gw, gy + 0.5);
      cx.stroke();
    }

    // 页脚水印
    cx.fillStyle = '#9ca3af';
    cx.font = '10px system-ui, sans-serif';
    cx.textAlign = 'right';
    cx.textBaseline = 'bottom';
    cx.fillText('Generated by 工具站 · 像素画点阵画板', cw - 8, ch - 3);

    return c;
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
    URL.revokeObjectURL(url);
  }

  /* 图纸 PNG */
  btnExportChartPng.addEventListener('click', function () {
    var c = renderChartCanvas({ cellSize: 26 });
    c.toBlob(function (blob) {
      if (!blob) { showToast('图纸导出失败'); return; }
      downloadBlob(blob, '拼豆图纸-' + gridW + 'x' + gridH + '-' + Date.now() + '.png');
      showToast('已导出带网格与色号的图纸 PNG');
    }, 'image/png');
  });

  /* 分页 PDF */
  btnExportPdf.addEventListener('click', function () {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('jspdf.umd.min.js 未加载，无法导出 PDF');
      return;
    }
    var jsPDF = window.jspdf.jsPDF;
    var pdf = new jsPDF('p', 'mm', 'a4');
    var pageW = pdf.internal.pageSize.getWidth();
    var pageH = pdf.internal.pageSize.getHeight();
    var margin = 10;

    // 每页最多块大小：根据网格大小决定，比如每页 40×40 格
    var chunkW = gridW <= 40 ? gridW : 40;
    var chunkH = gridH <= 40 ? gridH : 40;
    var pagesX = Math.ceil(gridW / chunkW);
    var pagesY = Math.ceil(gridH / chunkH);
    var totalGridPages = pagesX * pagesY;

    for (var py = 0; py < pagesY; py++) {
      for (var px = 0; px < pagesX; px++) {
        var pageNo = py * pagesX + px + 1;
        if (pageNo > 1) pdf.addPage();

        var startC = px * chunkW;
        var startR = py * chunkH;
        var cols = Math.min(chunkW, gridW - startC);
        var rows = Math.min(chunkH, gridH - startR);

        // 构建该块画布
        var cellPx = 24;
        var maxBlockPx = 1800;
        while (cols * cellPx > maxBlockPx || rows * cellPx > maxBlockPx) {
          cellPx = Math.floor(cellPx * 0.85);
          if (cellPx < 8) break;
        }
        var padL = 26, padT = 22, padR = 8, padB = 8;
        var cw = padL + cols * cellPx + padR;
        var ch = 36 + padT + rows * cellPx + padB;
        var bc = document.createElement('canvas');
        bc.width = cw; bc.height = ch;
        var bx = bc.getContext('2d');
        bx.fillStyle = '#fff'; bx.fillRect(0, 0, cw, ch);

        // 标题
        bx.fillStyle = '#3d3226';
        bx.font = 'bold 15px system-ui, "PingFang SC", sans-serif';
        bx.textAlign = 'left'; bx.textBaseline = 'middle';
        bx.fillText('拼豆图纸 分页 ' + pageNo + '/' + totalGridPages +
          '（列 ' + (startC + 1) + '-' + (startC + cols) + '，行 ' + (startR + 1) + '-' + (startR + rows) + '）', 10, 16);
        bx.fillStyle = '#6b5d47';
        bx.font = '11px system-ui, sans-serif';
        bx.fillText('全图 ' + gridW + '×' + gridH + ' · 色板：' + (PALETTE_LABELS[currentPaletteId] || ''), 10, 30);

        var gx = padL, gy = 36 + padT;

        // 标尺底色
        bx.fillStyle = '#f4efe2';
        bx.fillRect(gx, 36, cols * cellPx, padT);
        bx.fillRect(0, gy, padL, rows * cellPx);
        bx.fillStyle = '#e8e0ce';
        bx.fillRect(0, 36, padL, padT);

        // 像素块
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var color = gridData[(startR + r) * gridW + (startC + c)];
            if (color) {
              bx.fillStyle = color;
              bx.fillRect(gx + c * cellPx, gy + r * cellPx, cellPx, cellPx);
            }
          }
        }

        // 网格
        bx.strokeStyle = 'rgba(0,0,0,0.14)';
        bx.lineWidth = 1;
        bx.beginPath();
        for (var i = 0; i <= cols; i++) {
          bx.moveTo(gx + i * cellPx + 0.5, gy);
          bx.lineTo(gx + i * cellPx + 0.5, gy + rows * cellPx);
        }
        for (var j = 0; j <= rows; j++) {
          bx.moveTo(gx, gy + j * cellPx + 0.5);
          bx.lineTo(gx + cols * cellPx, gy + j * cellPx + 0.5);
        }
        bx.stroke();

        // 全局每 5 格粗线
        bx.strokeStyle = 'rgba(0,0,0,0.5)';
        bx.lineWidth = Math.max(1, Math.round(cellPx / 12));
        bx.beginPath();
        for (var gc = startC; gc <= startC + cols; gc++) {
          if (gc % 5 === 0) {
            var lx = gx + (gc - startC) * cellPx + 0.5;
            bx.moveTo(lx, gy);
            bx.lineTo(lx, gy + rows * cellPx);
          }
        }
        for (var gr = startR; gr <= startR + rows; gr++) {
          if (gr % 5 === 0) {
            var ly = gy + (gr - startR) * cellPx + 0.5;
            bx.moveTo(gx, ly);
            bx.lineTo(gx + cols * cellPx, ly);
          }
        }
        bx.stroke();

        // 外框
        bx.strokeStyle = '#5a4e3d';
        bx.lineWidth = 2;
        bx.strokeRect(gx + 0.5, gy + 0.5, cols * cellPx - 1, rows * cellPx - 1);

        // 色号
        if (cellPx >= 14) {
          var fs = Math.max(8, Math.min(12, Math.floor(cellPx * 0.42)));
          bx.font = 'bold ' + fs + 'px "SF Mono", Consolas, monospace';
          bx.textAlign = 'center'; bx.textBaseline = 'middle';
          for (var rr = 0; rr < rows; rr++) {
            for (var cc = 0; cc < cols; cc++) {
              var chx = gridData[(startR + rr) * gridW + (startC + cc)];
              if (!chx) continue;
              var ent = findPaletteEntry(chx);
              var lab = ent ? ent.code : chx.replace('#', '').toUpperCase().slice(0, 3);
              if (lab.length > 4) lab = lab.slice(0, 4);
              var lum = colorLuma(chx);
              bx.fillStyle = lum > 150 ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.92)';
              bx.fillText(lab, gx + cc * cellPx + cellPx / 2, gy + rr * cellPx + cellPx / 2 + 0.5);
            }
          }
        }

        // 坐标（全局行列号）
        bx.fillStyle = '#5a4e3d';
        var cf = Math.max(8, Math.min(11, Math.floor(cellPx * 0.5)));
        bx.font = cf + 'px "SF Mono", Consolas, monospace';
        bx.textAlign = 'center'; bx.textBaseline = 'middle';
        for (var lc = 0; lc < cols; lc++) {
          var gCol = startC + lc + 1;
          if (cols <= 40 || gCol % 5 === 0 || lc === 0) {
            bx.fillText(String(gCol), gx + lc * cellPx + cellPx / 2, 36 + padT / 2);
          }
        }
        for (var lr = 0; lr < rows; lr++) {
          var gRow = startR + lr + 1;
          if (rows <= 40 || gRow % 5 === 0 || lr === 0) {
            bx.fillText(String(gRow), padL / 2, gy + lr * cellPx + cellPx / 2);
          }
        }

        // 计算适应 A4
        var availW = pageW - margin * 2;
        var availH = pageH - margin * 2 - 10;
        var imgWmm = availW;
        var imgHmm = ch * (availW / cw);
        if (imgHmm > availH) {
          imgHmm = availH;
          imgWmm = cw * (availH / ch);
        }
        var offsetX = margin + (availW - imgWmm) / 2;
        var imgData = bc.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', offsetX, margin, imgWmm, imgHmm);
      }
    }

    // 最后一页：采购清单
    var bom = computeBom();
    pdf.addPage();
    pdf.setFontSize(15);
    pdf.text('拼豆 / 十字绣 采购清单', margin, margin + 6);
    pdf.setFontSize(10);
    pdf.setTextColor(100);
    pdf.text('总色数：' + bom.list.length + ' · 总颗数：' + bom.total + ' · 图纸：' + gridW + '×' + gridH, margin, margin + 13);

    var y = margin + 22;
    var lineH = 7;
    pdf.setTextColor(40);
    bom.list.forEach(function (item, idx) {
      if (y > pageH - margin - 10) {
        pdf.addPage();
        y = margin + 10;
      }
      pdf.setFillColor(220, 220, 220);
      var rgb = hexToRgb(item.hex);
      pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
      pdf.rect(margin, y - 4.2, 4, 4, 'F');
      pdf.text(
        (idx + 1) + '. 色号 ' + item.code + ' ' + item.name + '  ' + item.hex +
        '   × ' + item.count + ' 颗  (' + (bom.total ? (item.count / bom.total * 100).toFixed(1) : 0) + '%)',
        margin + 6, y
      );
      y += lineH;
    });

    pdf.save('拼豆图纸-' + gridW + 'x' + gridH + '-' + Date.now() + '.pdf');
    showToast('已导出分页 PDF（含图纸 + 采购清单）');
  });

  /* Excel 色号清单 */
  btnExportXlsx.addEventListener('click', function () {
    if (!window.XLSX) { showToast('xlsx.full.min.js 未加载'); return; }
    var bom = computeBom();
    if (!bom.list.length) { showToast('当前画布没有色号数据'); return; }

    var rows = [['序号', '色号', '名称', 'HEX', '数量(颗)', '占比(%)']];
    bom.list.forEach(function (item, idx) {
      rows.push([
        idx + 1, item.code, item.name, item.hex, item.count,
        bom.total ? Number((item.count / bom.total * 100).toFixed(2)) : 0
      ]);
    });

    var wb = window.XLSX.utils.book_new();
    var ws = window.XLSX.utils.aoa_to_sheet(rows);
    window.XLSX.utils.book_append_sheet(wb, ws, '色号清单');

    var summary = [
      ['图纸尺寸', gridW + '×' + gridH],
      ['色板', PALETTE_LABELS[currentPaletteId] || ''],
      ['总色数', bom.list.length],
      ['总颗数', bom.total],
      ['导出时间', new Date().toLocaleString()]
    ];
    var ws2 = window.XLSX.utils.aoa_to_sheet(summary);
    window.XLSX.utils.book_append_sheet(wb, ws2, '汇总');

    window.XLSX.writeFile(wb, '拼豆色号清单-' + Date.now() + '.xlsx');
    showToast('已导出 Excel 色号清单');
  });

  /* CSV 清单 */
  btnExportCsv.addEventListener('click', function () {
    var bom = computeBom();
    if (!bom.list.length) { showToast('当前画布没有色号数据'); return; }
    var rows = bom.list.map(function (item, idx) {
      return {
        序号: idx + 1,
        色号: item.code,
        名称: item.name,
        HEX: item.hex,
        数量: item.count,
        占比: bom.total ? (item.count / bom.total * 100).toFixed(2) + '%' : '0%'
      };
    });
    var csv = '';
    if (window.Papa && typeof window.Papa.unparse === 'function') {
      csv = window.Papa.unparse(rows);
    } else {
      csv = '序号,色号,名称,HEX,数量,占比\n' + rows.map(function (r) {
        return [r['序号'], r['色号'], r['名称'], r['HEX'], r['数量'], r['占比']].join(',');
      }).join('\n');
    }
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), '拼豆色号清单-' + Date.now() + '.csv');
    showToast('已导出 CSV 色号清单');
  });

  /* 独立 HTML 报告 */
  btnExportHtml.addEventListener('click', function () {
    var chartCanvas = renderChartCanvas({ cellSize: 24 });
    var chartUrl = chartCanvas.toDataURL('image/png');
    var bom = computeBom();

    var rowsHtml = bom.list.map(function (item, idx) {
      return '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td><span class="sw" style="background:' + item.hex + '"></span>' + escapeHtml(item.code) + '</td>' +
        '<td>' + escapeHtml(item.name) + '</td>' +
        '<td>' + item.hex + '</td>' +
        '<td>' + item.count + '</td>' +
        '<td>' + (bom.total ? (item.count / bom.total * 100).toFixed(2) : 0) + '%</td>' +
        '</tr>';
    }).join('');

    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>拼豆图纸报告 ' + gridW + '×' + gridH + '</title>\n' +
      '<style>\n' +
      'body{margin:0;background:#fdf8ec;color:#3d3226;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:20px;}\n' +
      '.wrap{max-width:1100px;margin:0 auto;}\n' +
      'h1{font-size:1.3rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;color:#6b5d47;margin-bottom:14px;}\n' +
      '.chart-box{background:#fff;border:1px solid #ddcfb3;border-radius:12px;padding:10px;overflow:auto;}\n' +
      '.chart-box img{display:block;max-width:100%;height:auto;}\n' +
      'table{width:100%;border-collapse:collapse;margin-top:16px;font-size:.8rem;}\n' +
      'th,td{padding:6px 8px;border-bottom:1px solid #e5d9bd;text-align:left;font-family:monospace;}\n' +
      'th{background:#fdf8ec;color:#6b5d47;}\n' +
      '.sw{display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.2);vertical-align:middle;margin-right:5px;}\n' +
      '@media print{body{padding:0;background:#fff;} .chart-box{border:none;padding:0;}}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>🧵 拼豆 / 像素图纸报告</h1>\n' +
      '<div class="sub">尺寸：' + gridW + ' × ' + gridH + ' 格 · 色板：' + escapeHtml(PALETTE_LABELS[currentPaletteId] || '') +
      ' · 用色：' + bom.list.length + ' 色 · 总颗数：' + bom.total + ' · 导出时间：' + new Date().toLocaleString() + '</div>\n' +
      '<div class="chart-box"><img src="' + chartUrl + '" alt="拼豆图纸"></div>\n' +
      '<table><thead><tr><th>#</th><th>色号</th><th>名称</th><th>HEX</th><th>数量</th><th>占比</th></tr></thead>\n' +
      '<tbody>' + rowsHtml + '</tbody></table>\n' +
      '</div>\n</body>\n</html>';

    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), '拼豆图纸报告-' + Date.now() + '.html');
    showToast('已下载独立 HTML 图纸报告');
  });

  /* 复制采购清单 */
  btnCopyBom.addEventListener('click', function () {
    var bom = computeBom();
    if (!bom.list.length) { showToast('当前没有可复制的色号清单'); return; }
    var lines = ['拼豆采购清单（' + gridW + '×' + gridH + '，共 ' + bom.total + ' 颗）'];
    bom.list.forEach(function (item, idx) {
      lines.push((idx + 1) + '. ' + item.code + ' ' + item.name + ' ' + item.hex + ' × ' + item.count);
    });
    var text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('已复制采购清单到剪贴板');
      }).catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  });

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast('已复制采购清单到剪贴板'); }
    catch (e) { showToast('复制失败'); }
    document.body.removeChild(ta);
  }

  /* 普通像素图导出（保留） */
  btnExport.addEventListener('click', function () {
    var scale = parseInt(exportScaleSelect.value, 10) || 8;
    var format = exportFormatSelect.value;
    var exportCanvas = document.createElement('canvas');
    exportCanvas.width = gridW * scale;
    exportCanvas.height = gridH * scale;
    var eCtx = exportCanvas.getContext('2d');
    if (format === 'image/jpeg') {
      eCtx.fillStyle = '#ffffff';
      eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    }
    for (var r = 0; r < gridH; r++) {
      for (var c = 0; c < gridW; c++) {
        var color = gridData[r * gridW + c];
        if (color) {
          eCtx.fillStyle = color;
          eCtx.fillRect(c * scale, r * scale, scale, scale);
        }
      }
    }
    var ext = format === 'image/jpeg' ? 'jpg' : 'png';
    exportCanvas.toBlob(function (blob) {
      if (!blob) { showToast('导出失败'); return; }
      downloadBlob(blob, 'pixel_art_' + Date.now() + '.' + ext);
      showToast('像素图导出成功');
    }, format, 1.0);
  });

  /* ============================================================
   * 工程保存 / 载入 / 自动保存
   * ============================================================ */
  saveJsonBtn.addEventListener('click', function () {
    var data = {
      version: 2,
      gridW: gridW,
      gridH: gridH,
      gridSize: gridW === gridH ? gridW : undefined,
      paletteId: currentPaletteId,
      customPalette: currentPaletteId === 'custom' ? customPalette : undefined,
      data: gridData
    };
    downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'pixelart_' + Date.now() + '.json');
    showToast('工程已保存');
  });

  loadJsonInput.addEventListener('change', function (e) {
    if (!e.target.files.length) return;
    var file = e.target.files[0];
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var data = JSON.parse(ev.target.result);
        var w = data.gridW || data.gridSize;
        var h = data.gridH || data.gridSize;
        if (!w || !h || !Array.isArray(data.data)) throw new Error('缺少必要字段');
        if (data.data.length !== w * h) throw new Error('数据长度不匹配');

        gridW = w;
        gridH = h;
        customWEl.value = w;
        customHEl.value = h;

        if (data.paletteId && (PALETTES[data.paletteId] || data.paletteId === 'custom')) {
          currentPaletteId = data.paletteId;
          paletteSelectEl.value = data.paletteId;
        }
        if (data.paletteId === 'custom' && Array.isArray(data.customPalette)) {
          customPalette = data.customPalette;
        }
        buildColorPaletteUI();
        resetCanvasState();
        gridData = data.data.slice();
        drawGrid();
        pushHistory();
        updateBomUI();
        autoSave();
        showToast('工程已载入');
      } catch (err) {
        showToast('载入失败: ' + err.message);
      }
    };
    reader.readAsText(file);
    this.value = '';
  });

  function autoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      try {
        localStorage.setItem('pixel_autosave_v2', JSON.stringify({
          gridW: gridW,
          gridH: gridH,
          data: gridData,
          paletteId: currentPaletteId,
          customPalette: customPalette
        }));
      } catch (err) {}
    }, 800);
  }

  function loadAutoSave() {
    try {
      var s = localStorage.getItem('pixel_autosave_v2') || localStorage.getItem('pixel_autosave');
      if (!s) return false;
      var d = JSON.parse(s);
      var w = d.gridW || d.gridSize;
      var h = d.gridH || d.gridSize;
      if (w && h && Array.isArray(d.data) && d.data.length === w * h) {
        gridW = w; gridH = h;
        customWEl.value = w; customHEl.value = h;
        if (d.paletteId) {
          currentPaletteId = d.paletteId;
          paletteSelectEl.value = d.paletteId;
        }
        if (Array.isArray(d.customPalette)) customPalette = d.customPalette;
        buildColorPaletteUI();
        resetCanvasState();
        gridData = d.data.slice();
        drawGrid();
        pushHistory();
        updateBomUI();
        return true;
      }
    } catch (err) {}
    return false;
  }

  /* ============================================================
   * 控件事件
   * ============================================================ */
  gridSizeSelect.addEventListener('change', function () {
    var v = parseInt(this.value, 10) || 32;
    applyGridSize(v, v, true);
  });

  btnApplySize.addEventListener('click', function () {
    var w = parseInt(customWEl.value, 10);
    var h = parseInt(customHEl.value, 10);
    if (!w || !h) { showToast('请输入有效的宽和高'); return; }
    if (keepRatioEl.checked && gridW && gridH) {
      // 以宽为准调整高
      h = Math.max(4, Math.round(w * gridH / gridW));
      customHEl.value = h;
    }
    applyGridSize(w, h, true);
  });

  paletteSelectEl.addEventListener('change', function () {
    currentPaletteId = this.value;
    buildColorPaletteUI();
    updateColorUI(currentColor);
    autoSave();
  });

  paletteListEl.addEventListener('click', function (e) {
    var sw = e.target.closest('.px-color-swatch');
    if (!sw) return;
    updateColorUI(sw.dataset.color);
    if (currentTool === 'eraser' || currentTool === 'pan') {
      switchTool('pen');
    }
  });

  showGridEl.addEventListener('change', function () { showGrid = this.checked; drawGrid(); });
  showMajorEl.addEventListener('change', function () { showMajor = this.checked; drawGrid(); });
  showCoordsEl.addEventListener('change', function () { showCoords = this.checked; drawGrid(); });
  showCodesEl.addEventListener('change', function () { showCodes = this.checked; drawGrid(); });
  showCheckerEl.addEventListener('change', function () { showChecker = this.checked; drawGrid(); });

  viewToggleBtn.addEventListener('click', function () {
    if (!originalImage) { showToast('请先导入底图后再对比原图'); return; }
    showingOriginal = !showingOriginal;
    originalHintEl.hidden = !showingOriginal;
    drawGrid();
    requestAnimationFrame(initKonvaLayer);
  });

  brushSizeSelect.addEventListener('change', function () {
    currentBrushSize = parseInt(this.value, 10) || 1;
  });
  mirrorModeSelect.addEventListener('change', function () {
    mirrorMode = this.value;
    updateGuides();
  });
  shapeFillCheckbox.addEventListener('change', function () {
    fillShapeMode = this.checked;
  });

  function switchTool(tool) {
    currentTool = tool;
    toolBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
    viewportEl.classList.toggle('tool-pan', tool === 'pan');
    lastPaintedCell = null;
    dragStart = null;
    clearPreview();
  }

  toolBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTool(this.dataset.tool);
    });
  });

  colorPicker.addEventListener('input', function () {
    updateColorUI(this.value);
    if (currentTool === 'eraser' || currentTool === 'pan') switchTool('pen');
  });

  btnClear.addEventListener('click', function () {
    if (window.confirm('确定要清空画板吗？')) {
      pushHistory();
      gridData.fill(null);
      drawGrid();
      updateBomUI();
      autoSave();
    }
  });

  /* 缩放按钮 */
  zoomOutBtn.addEventListener('click', function () {
    zoom = Math.max(0.05, zoom / 1.2);
    applyTransform();
  });
  zoomInBtn.addEventListener('click', function () {
    zoom = Math.min(24, zoom * 1.2);
    applyTransform();
  });
  zoomFitBtn.addEventListener('click', fitView);
  zoom100Btn.addEventListener('click', setZoom100);

  bomSortEl.addEventListener('change', updateBomUI);
  btnBomRefresh.addEventListener('click', updateBomUI);

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        if (e.shiftKey) btnRedo.click(); else btnUndo.click();
      } else if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        btnRedo.click();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        btnExport.click();
      }
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      fitView();
    } else if (e.key === '0') {
      e.preventDefault();
      setZoom100();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      showGridEl.checked = !showGridEl.checked;
      showGrid = showGridEl.checked;
      drawGrid();
    } else if (e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      btnExportChartPng.click();
    }
  });

  /* 窗口尺寸变化：适配视图，不重置网格 */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resizeCanvasElement();
      fitView();
      requestAnimationFrame(initKonvaLayer);
    }, 120);
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildColorPaletteUI();
  updateColorUI(currentColor);
  switchTool('pen');
  if (!loadAutoSave()) {
    gridW = 32; gridH = 32;
    customWEl.value = 32; customHEl.value = 32;
    resetCanvasState();
  }
  updateSizeLabels();
  updateBomUI();
})();
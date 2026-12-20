/* js/math-editor.js —— 数学公式编辑器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var inputEl         = $('me-input');
  var previewEl       = $('me-preview');
  var previewMetaEl   = $('me-preview-meta');
  var charCountEl     = $('me-charcount');
  var toastEl         = $('me-toast');
  var historyEl       = $('me-history');
  var historyClear    = $('me-history-clear');

  var displayBlockEl  = $('me-display-block');
  var displayInlineEl = $('me-display-inline');
  var fontSizeEl      = $('me-font-size');
  var pngScaleEl      = $('me-png-scale');
  var showBorderEl    = $('me-show-border');

  var btnCopyLatex    = $('me-copy-latex');
  var btnCopySvg      = $('me-copy-svg');
  var btnDlSvg        = $('me-download-svg');
  var btnDlPng        = $('me-download-png');
  var btnSample       = $('me-sample');
  var btnClear        = $('me-clear');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.me-tab'));
  var panes = {
    input:   $('me-pane-input'),
    preview: $('me-pane-preview')
  };

  /* ---------- 状态 ---------- */
  var activePane = 'input';
  var mathJaxReady = false;
  var lastSvg = null;
  var lastLatex = '';
  var renderTimer = null;
  var composing = false;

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
      navigator.clipboard.writeText(text).then(function () {
        toast('已复制到剪贴板');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); }
    catch (e) { toast('复制失败，请手动选择复制'); }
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
   * Tab 切换
   * ============================================================ */
  function setPane(name) {
    activePane = name;
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.dataset.pane === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
    if (name === 'preview') {
      renderPreview();
    }
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setPane(t.dataset.pane); });
  });

  /* ============================================================
   * MathJax 就绪检测
   * ============================================================ */
  function checkMathJax() {
    if (window.MathJax && window.MathJax.startup && window.MathJax.startup.promise) {
      window.MathJax.startup.promise.then(function () {
        mathJaxReady = true;
        updatePreviewMeta();
        renderPreview();
      }).catch(function (err) {
        previewMetaEl.textContent = 'MathJax 初始化失败：' + (err && err.message || err);
      });
      return true;
    }
    return false;
  }

  function initMathJax() {
    if (checkMathJax()) return;
    var attempts = 0;
    var timer = setInterval(function () {
      attempts++;
      if (checkMathJax()) {
        clearInterval(timer);
      } else if (attempts > 300) {
        clearInterval(timer);
        previewMetaEl.textContent = '⚠️ MathJax 未加载，请检查 js/libs/mathjax-tex-svg.js';
      }
    }, 50);
  }

  /* ============================================================
   * 预览渲染
   * ============================================================ */
  function getDisplayMode() {
    return displayInlineEl.checked ? 'inline' : 'block';
  }

  function renderPreview() {
    var latex = inputEl.value.trim();
    updateCharCount();

    if (!latex) {
      previewEl.innerHTML = '<div class="me-preview-empty">等待输入…</div>';
      previewMetaEl.textContent = mathJaxReady ? '就绪' : 'MathJax 加载中…';
      lastSvg = null;
      lastLatex = '';
      return;
    }

    if (!mathJaxReady || !window.MathJax || typeof window.MathJax.tex2svg !== 'function') {
      previewEl.innerHTML = '<div class="me-preview-empty">MathJax 加载中…</div>';
      previewMetaEl.textContent = 'MathJax 加载中…';
      return;
    }

    try {
      var display = getDisplayMode() === 'block';
      var container = window.MathJax.tex2svg(latex, { display: display });
      var svg = container.querySelector ? container.querySelector('svg') : null;

      previewEl.innerHTML = '';
      if (svg) {
        var wrapper = document.createElement('div');
        wrapper.style.display = display ? 'block' : 'inline-block';
        wrapper.appendChild(container);
        previewEl.appendChild(wrapper);
        lastSvg = svg;
        lastLatex = latex;

        // 更新尺寸
        var bb = svg.getBoundingClientRect();
        previewMetaEl.textContent = '已渲染 · ' + Math.round(bb.width) + ' × ' + Math.round(bb.height) + ' px';

        pushHistory(latex);
      } else {
        previewEl.appendChild(container);
        lastSvg = null;
        lastLatex = latex;
        previewMetaEl.textContent = '已渲染（无 SVG）';
      }
    } catch (err) {
      previewEl.innerHTML = '<div class="me-preview-empty" style="color:var(--theme-danger)">⚠️ 渲染失败：' +
        escapeHtml(err && err.message ? err.message : '未知错误') + '</div>';
      previewMetaEl.textContent = '渲染出错';
      lastSvg = null;
    }
  }

  function updatePreviewMeta() {
    if (!mathJaxReady) {
      previewMetaEl.textContent = 'MathJax 加载中…';
    } else if (!inputEl.value.trim()) {
      previewMetaEl.textContent = '就绪';
    }
  }

  function updateCharCount() {
    var v = inputEl.value;
    charCountEl.textContent = v.length + ' 字符';
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 300);
  }

  /* ============================================================
   * 历史记录（localStorage）
   * ============================================================ */
  var HISTORY_KEY = 'math_editor_history_v1';
  var historyData = [];
  var HISTORY_MAX = 20;
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, HISTORY_MAX);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, HISTORY_MAX)));
    } catch (e) {}
  }

  function pushHistory(latex) {
    if (!latex || latex.length > 500) return;
    if (historyData[0] === latex) return;
    var idx = historyData.indexOf(latex);
    if (idx !== -1) historyData.splice(idx, 1);
    historyData.unshift(latex);
    if (historyData.length > HISTORY_MAX) historyData.length = HISTORY_MAX;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!historyData.length) {
      historyEl.innerHTML = '<div class="me-history-empty">暂无记录</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      html += '<div class="me-history-item" data-idx="' + idx + '" title="' + escapeHtml(h) + '">' +
        escapeHtml(h) + '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.me-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var latex = historyData[idx];
    if (!latex) return;
    inputEl.value = latex;
    scheduleRender();
    toast('已载入历史');
  });

  historyClear.addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 插入到光标处
   * ============================================================ */
  function insertAtCursor(text, cursorOffset) {
    var start = inputEl.selectionStart;
    var end = inputEl.selectionEnd;
    var before = inputEl.value.substring(0, start);
    var after = inputEl.value.substring(end);
    inputEl.value = before + text + after;
    var newPos = start + text.length;
    if (typeof cursorOffset === 'number') newPos = start + cursorOffset;
    inputEl.focus();
    inputEl.setSelectionRange(newPos, newPos);
    scheduleRender();
  }

  /* ============================================================
   * 模板 / 符号数据
   * ============================================================ */
  var TEMPLATES = {
    'me-tpl-struct': [
      { name: '分数',    latex: '\\frac{}{}',       offset: 6 },
      { name: '根号',    latex: '\\sqrt{}',         offset: 6 },
      { name: 'n 次根',  latex: '\\sqrt[n]{}',      offset: 8 },
      { name: '指数',    latex: '^{}',              offset: 2 },
      { name: '下标',    latex: '_{}',              offset: 2 },
      { name: '上下标',  latex: '_{}^{}',           offset: 2 },
      { name: '向量',    latex: '\\vec{}',          offset: 5 },
      { name: '加粗',    latex: '\\mathbf{}',       offset: 8 },
      { name: '括号',    latex: '\\left( \\right)', offset: 6 },
      { name: '绝对值',  latex: '\\left| \\right|', offset: 6 },
      { name: '花括号',  latex: '\\left\\{ \\right\\}', offset: 8 },
      { name: '上横线',  latex: '\\overline{}',     offset: 10 }
    ],
    'me-tpl-calc': [
      { name: '积分',    latex: '\\int_{}^{} \\, dx', offset: 6 },
      { name: '定积分',  latex: '\\int_{a}^{b} f(x) \\, dx', offset: 6 },
      { name: '双重积分', latex: '\\iint_{}^{}',    offset: 7 },
      { name: '求和',    latex: '\\sum_{}^{}',      offset: 6 },
      { name: '连乘',    latex: '\\prod_{}^{}',     offset: 7 },
      { name: '极限',    latex: '\\lim_{x \\to 0}', offset: 16 },
      { name: '导数',    latex: '\\frac{d}{dx}',    offset: 6 },
      { name: '偏导',    latex: '\\frac{\\partial}{\\partial x}', offset: 6 }
    ],
    'me-tpl-matrix': [
      { name: '2×2 矩阵', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
      { name: '3×3 矩阵', latex: '\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}' },
      { name: '行列式',   latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}' },
      { name: '方程组',   latex: '\\begin{cases} x = 1 \\\\ y = 2 \\end{cases}' },
      { name: '分段函数', latex: '\\begin{cases} x, & x \\ge 0 \\\\ -x, & x < 0 \\end{cases}' },
      { name: '对齐',     latex: '\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}' }
    ],
    'me-tpl-greek': [
      { name: 'α', latex: '\\alpha' },   { name: 'β', latex: '\\beta' },
      { name: 'γ', latex: '\\gamma' },   { name: 'δ', latex: '\\delta' },
      { name: 'ε', latex: '\\epsilon' }, { name: 'ζ', latex: '\\zeta' },
      { name: 'η', latex: '\\eta' },     { name: 'θ', latex: '\\theta' },
      { name: 'ι', latex: '\\iota' },    { name: 'κ', latex: '\\kappa' },
      { name: 'λ', latex: '\\lambda' },  { name: 'μ', latex: '\\mu' },
      { name: 'ν', latex: '\\nu' },      { name: 'ξ', latex: '\\xi' },
      { name: 'ο', latex: '\\omicron' }, { name: 'π', latex: '\\pi' },
      { name: 'ρ', latex: '\\rho' },     { name: 'σ', latex: '\\sigma' },
      { name: 'τ', latex: '\\tau' },     { name: 'υ', latex: '\\upsilon' },
      { name: 'φ', latex: '\\phi' },     { name: 'χ', latex: '\\chi' },
      { name: 'ψ', latex: '\\psi' },     { name: 'ω', latex: '\\omega' },
      { name: 'Γ', latex: '\\Gamma' },   { name: 'Δ', latex: '\\Delta' },
      { name: 'Θ', latex: '\\Theta' },   { name: 'Λ', latex: '\\Lambda' },
      { name: 'Ξ', latex: '\\Xi' },      { name: 'Π', latex: '\\Pi' },
      { name: 'Σ', latex: '\\Sigma' },   { name: 'Φ', latex: '\\Phi' },
      { name: 'Ψ', latex: '\\Psi' },     { name: 'Ω', latex: '\\Omega' }
    ],
    'me-tpl-symbol': [
      { name: '±', latex: '\\pm' },   { name: '∓', latex: '\\mp' },
      { name: '×', latex: '\\times' },{ name: '÷', latex: '\\div' },
      { name: '≤', latex: '\\le' },   { name: '≥', latex: '\\ge' },
      { name: '≠', latex: '\\ne' },   { name: '≈', latex: '\\approx' },
      { name: '≡', latex: '\\equiv' },{ name: '∝', latex: '\\propto' },
      { name: '∞', latex: '\\infty' },{ name: '∈', latex: '\\in' },
      { name: '∉', latex: '\\notin' },{ name: '⊂', latex: '\\subset' },
      { name: '⊃', latex: '\\supset' },{ name: '⊆', latex: '\\subseteq' },
      { name: '∪', latex: '\\cup' },  { name: '∩', latex: '\\cap' },
      { name: '∅', latex: '\\emptyset' }, { name: '∀', latex: '\\forall' },
      { name: '∃', latex: '\\exists' },{ name: '∇', latex: '\\nabla' },
      { name: '∂', latex: '\\partial' },{ name: '√', latex: '\\sqrt{}' },
      { name: '∑', latex: '\\sum' },  { name: '∏', latex: '\\prod' },
      { name: '∫', latex: '\\int' },  { name: '∠', latex: '\\angle' },
      { name: '⊥', latex: '\\perp' }, { name: '∥', latex: '\\parallel' }
    ],
    'me-tpl-arrow': [
      { name: '→', latex: '\\to' },          { name: '←', latex: '\\leftarrow' },
      { name: '↔', latex: '\\leftrightarrow' },{ name: '⇒', latex: '\\Rightarrow' },
      { name: '⇐', latex: '\\Leftarrow' },  { name: '⇔', latex: '\\Leftrightarrow' },
      { name: '⟶', latex: '\\longrightarrow' },{ name: '⟵', latex: '\\longleftarrow' },
      { name: '⟷', latex: '\\longleftrightarrow' },{ name: '↦', latex: '\\mapsto' }
    ]
  };

  function buildTemplateButtons() {
    Object.keys(TEMPLATES).forEach(function (containerId) {
      var container = $(containerId);
      if (!container) return;
      var html = '';
      TEMPLATES[containerId].forEach(function (tpl, idx) {
        html += '<button class="me-tpl-btn" data-tpl="' + containerId + '" data-idx="' + idx +
          '" data-latex="' + escapeHtml(tpl.latex) + '"' +
          (typeof tpl.offset === 'number' ? ' data-offset="' + tpl.offset + '"' : '') +
          '>' + escapeHtml(tpl.name) + '</button>';
      });
      container.innerHTML = html;
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.me-tpl-btn');
    if (!btn) return;
    var latex = btn.dataset.latex;
    var offset = btn.dataset.offset;
    insertAtCursor(latex, offset ? parseInt(offset, 10) : undefined);
    // 如果当前是预览 tab，跳到输入
    if (activePane !== 'input') setPane('input');
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  inputEl.addEventListener('input', function () {
    if (composing) return;
    updateCharCount();
    scheduleRender();
  });
  inputEl.addEventListener('compositionstart', function () { composing = true; });
  inputEl.addEventListener('compositionend', function () {
    composing = false;
    updateCharCount();
    scheduleRender();
  });

  // 显示模式 / 字号 / 边框
  displayBlockEl.addEventListener('change', renderPreview);
  displayInlineEl.addEventListener('change', renderPreview);
  fontSizeEl.addEventListener('change', function () {
    previewEl.style.fontSize = fontSizeEl.value + 'px';
  });
  showBorderEl.addEventListener('change', function () {
    previewEl.classList.toggle('me-preview-border', showBorderEl.checked);
  });

  /* ---------- 复制 LaTeX ---------- */
  btnCopyLatex.addEventListener('click', function () {
    var latex = inputEl.value.trim();
    if (!latex) { toast('输入为空'); return; }
    copyText(latex);
  });

  /* ---------- 复制 SVG 源码 ---------- */
  btnCopySvg.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有渲染结果'); return; }
    var serializer = new XMLSerializer();
    var svgStr = serializer.serializeToString(lastSvg);
    copyText(svgStr);
  });

  /* ---------- 下载 SVG ---------- */
  btnDlSvg.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有渲染结果'); return; }
    var serializer = new XMLSerializer();
    var svgStr = serializer.serializeToString(lastSvg);
    // 注入主题颜色
    var isDark = document.body.classList.contains('theme-dark');
    var color = isDark ? '#f0e6d2' : '#3d3226';
    svgStr = svgStr.replace(/currentColor/g, color);
    downloadFile(svgStr, 'formula.svg', 'image/svg+xml;charset=utf-8');
    toast('已下载 formula.svg');
  });

  /* ---------- 下载 PNG ---------- */
  btnDlPng.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有渲染结果'); return; }
    var scale = parseInt(pngScaleEl.value, 10) || 2;
    svgToPng(lastSvg, scale, function (blob) {
      if (!blob) {
        toast('PNG 导出失败');
        return;
      }
      downloadFile(blob, 'formula.png', 'image/png');
      toast('已下载 formula.png (' + scale + '×)');
    });
  });

  function svgToPng(svg, scale, callback) {
    try {
      var serializer = new XMLSerializer();
      var svgStr = serializer.serializeToString(svg);

      // 注入颜色（根据主题）
      var isDark = document.body.classList.contains('theme-dark');
      var color = isDark ? '#f0e6d2' : '#3d3226';
      svgStr = svgStr.replace(/currentColor/g, color);

      // 获取 viewBox
      var vb = svg.getAttribute('viewBox');
      var vbParts = vb ? vb.split(/[\s,]+/).map(Number) : [0, 0, 100, 100];
      var vbW = vbParts[2] || 100;
      var vbH = vbParts[3] || 100;

      // 替换 width / height 为 viewBox 像素值
      if (/width="[^"]*"/.test(svgStr)) {
        svgStr = svgStr.replace(/width="[^"]*"/, 'width="' + vbW + '"');
      }
      if (/height="[^"]*"/.test(svgStr)) {
        svgStr = svgStr.replace(/height="[^"]*"/, 'height="' + vbH + '"');
      }

      var dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = Math.ceil(vbW * scale);
        canvas.height = Math.ceil(vbH * scale);
        var ctx = canvas.getContext('2d');
        // 透明背景
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          callback(blob);
        }, 'image/png');
      };
      img.onerror = function (err) {
        if (window.console) console.error('PNG export failed:', err);
        callback(null);
      };
      img.src = dataUrl;
    } catch (err) {
      if (window.console) console.error(err);
      callback(null);
    }
  }

  /* ---------- 示例 / 清空 ---------- */
  btnSample.addEventListener('click', function () {
    inputEl.value = '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    updateCharCount();
    renderPreview();
    toast('已填入示例');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    previewEl.innerHTML = '<div class="me-preview-empty">等待输入…</div>';
    previewMetaEl.textContent = '就绪';
    lastSvg = null;
    lastLatex = '';
    updateCharCount();
    toast('已清空');
  });

  /* ---------- 快捷键 ---------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderPreview();
      setPane('preview');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlSvg.click();
    }
  });

  /* ---------- 初始化 ---------- */
  buildTemplateButtons();
  renderHistory();
  previewEl.style.fontSize = fontSizeEl.value + 'px';
  updateCharCount();
  initMathJax();
  setTimeout(function () {
    if (mathJaxReady) renderPreview();
  }, 200);
})();
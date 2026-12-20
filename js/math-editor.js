/* js/math-editor.js —— 数学公式编辑器（升级版：MathJax/KaTeX + math.js 求值求导 + html2canvas 卡片） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl         = $('me-input');
  var previewEl       = $('me-preview');
  var previewMetaEl   = $('me-preview-meta');
  var charCountEl     = $('me-charcount');
  var toastEl         = $('me-toast');
  var historyEl       = $('me-history');
  var historyClear    = $('me-history-clear');

  var displayBlockEl  = $('me-display-block');
  var displayInlineEl = $('me-display-inline');
  var engineEl        = $('me-engine');
  var fontSizeEl      = $('me-font-size');
  var pngScaleEl      = $('me-png-scale');
  var showBorderEl    = $('me-show-border');

  var varInputsEl     = $('me-var-inputs');
  var evalResultEl    = $('me-eval-result');
  var btnEval         = $('me-btn-eval');
  var btnSimplify     = $('me-btn-simplify');
  var btnDeriv        = $('me-btn-deriv');

  // 卡片相关
  var cardTitleInput  = $('me-card-title');
  var cardWatermarkIn = $('me-card-watermark');
  var cardBgEl        = $('me-card-bg');
  var cardColorEl     = $('me-card-color');
  var cardBorderEl    = $('me-card-border');
  var cardPaddingEl   = $('me-card-padding');
  var cardRadiusEl    = $('me-card-radius');
  var cardShadowEl    = $('me-card-shadow');
  var cardEl          = $('me-card');
  var cardTitleView   = $('me-card-title-view');
  var cardBodyEl      = $('me-card-body');
  var cardFooterView  = $('me-card-footer-view');

  var btnCopyLatex    = $('me-copy-latex');
  var btnCopySvg      = $('me-copy-svg');
  var btnDlSvg        = $('me-download-svg');
  var btnDlPng        = $('me-download-png');
  var btnDlCardPng    = $('me-download-card-png');
  var btnCopyKatex    = $('me-copy-katex');
  var btnSample       = $('me-sample');
  var btnClear        = $('me-clear');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.me-tab'));
  var panes = {
    input:   $('me-pane-input'),
    preview: $('me-pane-preview'),
    card:    $('me-pane-card')
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var activePane = 'input';
  var mathJaxReady = false;
  var lastSvg = null;
  var lastLatex = '';
  var renderTimer = null;
  var composing = false;
  var currentVars = [];    // 当前识别出的变量名列表
  var varValues = {};      // 变量名 -> 输入值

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
    } else if (name === 'card') {
      renderCardPreview();
    }
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setPane(t.dataset.pane); });
  });

  /* ============================================================
   * MathJax 就绪
   * ============================================================ */
  function checkMathJax() {
    if (window.MathJax && window.MathJax.startup && window.MathJax.startup.promise) {
      window.MathJax.startup.promise.then(function () {
        mathJaxReady = true;
        updatePreviewMeta();
        if (activePane === 'preview' || activePane === 'card') {
          renderPreview();
        }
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
      if (checkMathJax()) clearInterval(timer);
      else if (attempts > 300) {
        clearInterval(timer);
        previewMetaEl.textContent = '⚠️ MathJax 未加载，请检查 js/libs/mathjax-tex-svg.js';
      }
    }, 50);
  }

  /* ============================================================
   * 预览渲染（MathJax / KaTeX）
   * ============================================================ */
  function getDisplayMode() {
    return displayInlineEl.checked ? 'inline' : 'block';
  }

  function renderPreview() {
    var latex = inputEl.value.trim();
    updateCharCount();
    updateVarInputs(latex);

    if (!latex) {
      previewEl.innerHTML = '<div class="me-preview-empty">等待输入…</div>';
      previewMetaEl.textContent = mathJaxReady ? '就绪' : 'MathJax 加载中…';
      lastSvg = null;
      lastLatex = '';
      renderCardPreview();
      return;
    }

    var engine = engineEl.value || 'mathjax';

    // KaTeX 引擎（若用户切换）
    if (engine === 'katex') {
      if (typeof window.katex === 'undefined') {
        previewEl.innerHTML = '<div class="me-preview-empty" style="color:var(--theme-danger)">⚠️ katex.min.js 未加载</div>';
        return;
      }
      try {
        var html = window.katex.renderToString(latex, {
          displayMode: getDisplayMode() === 'block',
          throwOnError: false
        });
        previewEl.innerHTML = html;
        lastSvg = null;
        lastLatex = latex;
        previewMetaEl.textContent = 'KaTeX 渲染完成（如无样式请补充 katex.min.css）';
        renderCardPreview();
        pushHistory(latex);
        return;
      } catch (err) {
        previewEl.innerHTML = '<div class="me-preview-empty" style="color:var(--theme-danger)">⚠️ KaTeX 渲染失败：' +
          escapeHtml(err.message || err) + '</div>';
        return;
      }
    }

    // 默认 MathJax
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

    renderCardPreview();
  }

  function updatePreviewMeta() {
    if (!mathJaxReady) previewMetaEl.textContent = 'MathJax 加载中…';
    else if (!inputEl.value.trim()) previewMetaEl.textContent = '就绪';
  }

  function updateCharCount() {
    charCountEl.textContent = inputEl.value.length + ' 字符';
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 280);
  }

  /* ============================================================
   * 卡片预览同步
   * ============================================================ */
  function renderCardPreview() {
    var title = cardTitleInput.value.trim() || '公式卡片';
    var watermark = cardWatermarkIn.value.trim() || '数学公式编辑器';
    cardTitleView.textContent = title;
    cardFooterView.textContent = watermark;

    cardEl.style.background = cardBgEl.value || '#ffffff';
    cardEl.style.color = cardColorEl.value || '#2a2a2a';
    cardEl.style.borderColor = cardBorderEl.value || '#d5c7a8';
    cardEl.style.padding = (parseInt(cardPaddingEl.value, 10) || 28) + 'px ' +
      Math.max(24, parseInt(cardPaddingEl.value, 10) * 1.15 || 32) + 'px';
    cardEl.style.borderRadius = (parseInt(cardRadiusEl.value, 10) || 16) + 'px';
    cardEl.classList.remove('shadow-none', 'shadow-strong');
    if (cardShadowEl.value === 'none') cardEl.classList.add('shadow-none');
    else if (cardShadowEl.value === 'strong') cardEl.classList.add('shadow-strong');

    // 卡片内公式内容
    var latex = inputEl.value.trim();
    if (!latex) {
      cardBodyEl.innerHTML = '<div class="me-preview-empty">等待输入公式…</div>';
      return;
    }

    var engine = engineEl.value || 'mathjax';
    if (engine === 'katex' && window.katex) {
      try {
        cardBodyEl.innerHTML = window.katex.renderToString(latex, {
          displayMode: true,
          throwOnError: false
        });
      } catch (e) {
        cardBodyEl.innerHTML = '<div class="me-preview-empty">渲染失败</div>';
      }
    } else if (mathJaxReady && window.MathJax && window.MathJax.tex2svg) {
      try {
        var container = window.MathJax.tex2svg(latex, { display: true });
        cardBodyEl.innerHTML = '';
        cardBodyEl.appendChild(container);
      } catch (e) {
        cardBodyEl.innerHTML = '<div class="me-preview-empty">渲染失败</div>';
      }
    }
  }

  // 卡片设置变更实时生效
  [cardTitleInput, cardWatermarkIn, cardBgEl, cardColorEl, cardBorderEl,
   cardPaddingEl, cardRadiusEl, cardShadowEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', renderCardPreview);
    el.addEventListener('change', renderCardPreview);
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'math_editor_history_v2';
  var historyData = [];
  var HISTORY_MAX = 20;
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, HISTORY_MAX);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, HISTORY_MAX))); } catch (e) {}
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
   * 光标处插入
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
   * 模板 / 符号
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
    if (activePane !== 'input') setPane('input');
  });

  /* ============================================================
   * LaTeX → math.js 表达式转换（供求值/化简/求导使用）
   * ============================================================ */
  function latexToMathExpr(latex) {
    var s = String(latex || '');
    // 去掉常见排版命令
    s = s.replace(/\\(left|right|,|;|!|quad|qquad|displaystyle|textstyle)/g, '');
    s = s.replace(/\\,/g, ' ');
    // 常见函数
    s = s.replace(/\\sin/g, 'sin').replace(/\\cos/g, 'cos').replace(/\\tan/g, 'tan')
         .replace(/\\cot/g, 'cot').replace(/\\sec/g, 'sec').replace(/\\csc/g, 'csc')
         .replace(/\\arcsin/g, 'asin').replace(/\\arccos/g, 'acos').replace(/\\arctan/g, 'atan')
         .replace(/\\ln/g, 'log').replace(/\\log/g, 'log10').replace(/\\exp/g, 'exp');
    // 常量与符号
    s = s.replace(/\\pi/g, 'pi').replace(/\\infty/g, 'Infinity');
    s = s.replace(/\\cdot/g, '*').replace(/\\times/g, '*').replace(/\\div/g, '/');
    s = s.replace(/\\le/g, '<=').replace(/\\ge/g, '>=').replace(/\\ne/g, '!=')
         .replace(/\\lt/g, '<').replace(/\\gt/g, '>').replace(/\\approx/g, '~');
    s = s.replace(/\\to/g, '->').replace(/\\rightarrow/g, '->').replace(/\\leftarrow/g, '<-');
    // 希腊字母转英文名
    var greek = ['alpha','beta','gamma','delta','epsilon','zeta','eta','theta','iota','kappa',
      'lambda','mu','nu','xi','omicron','pi','rho','sigma','tau','upsilon','phi','chi','psi','omega',
      'Gamma','Delta','Theta','Lambda','Xi','Pi','Sigma','Phi','Psi','Omega'];
    greek.forEach(function (g) {
      s = s.replace(new RegExp('\\\\' + g + '\\b', 'g'), g.toLowerCase());
    });

    // 处理 \frac{a}{b} 支持一层嵌套
    var guard = 0;
    while (/\\frac\s*\{/.test(s) && guard < 30) {
      guard++;
      s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))');
    }
    // \sqrt[n]{a} 和 \sqrt{a}
    guard = 0;
    while (/\\sqrt\s*\[/.test(s) && guard < 20) {
      guard++;
      s = s.replace(/\\sqrt\s*\[([^\[\]]+)\]\s*\{([^{}]*)\}/g, 'nthRoot($2, $1)');
    }
    guard = 0;
    while (/\\sqrt\s*\{/.test(s) && guard < 20) {
      guard++;
      s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)');
    }
    // 去剩下的 LaTeX 花括号
    s = s.replace(/\\begin\{.*?\}|\\end\{.*?\}/g, ' ');
    s = s.replace(/\\\\/g, ', ');
    s = s.replace(/[{}]/g, '');
    // 上标 ^{...} 与 ^2
    s = s.replace(/\^\{([^{}]+)\}/g, '^($1)');
    s = s.replace(/\^/g, '^');
    // 隐式乘法：2x -> 2*x, 2(x) -> 2*(x), (x)(y) -> (x)*(y), x y -> x*y
    s = s.replace(/(\d)\s*([a-zA-Z(])/g, '$1*$2');
    s = s.replace(/\)\s*\(/g, ')*(');
    s = s.replace(/([a-zA-Z])\s*\(/g, '$1('); // 函数调用保留
    // 清理多余符号
    s = s.replace(/&/g, ' ');
    s = s.trim();
    return s;
  }

  /* 提取变量名 */
  function extractVariables(expr) {
    if (!window.math) return [];
    if (!expr) return [];
    try {
      var node = window.math.parse(expr);
      var symbols = [];
      node.traverse(function (n, path, parent) {
        if (n.isSymbolNode) {
          var name = n.name;
          // 排除常量、函数名
          if (['pi', 'e', 'i', 'Infinity', 'NaN', 'true', 'false',
               'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan',
               'sqrt', 'cbrt', 'nthRoot', 'log', 'log10', 'exp', 'abs', 'pow',
               'floor', 'ceil', 'round', 'min', 'max', 'atan2', 'sinh', 'cosh', 'tanh'].indexOf(name) !== -1) {
            return;
          }
          // 排除函数被调用时的函数名（由 parent 是 FunctionNode 且 fn 就是该 symbol）
          if (parent && parent.isFunctionNode && parent.fn && parent.fn.name === name) return;
          if (symbols.indexOf(name) === -1) symbols.push(name);
        }
      });
      return symbols;
    } catch (e) {
      return [];
    }
  }

  /* 生成变量输入框 */
  function updateVarInputs(latex) {
    if (!window.math) {
      varInputsEl.innerHTML = '<div class="me-empty-small">math.js 未加载</div>';
      return;
    }
    if (!latex) {
      varInputsEl.innerHTML = '<div class="me-empty-small">输入含变量的公式后自动列出变量</div>';
      currentVars = [];
      return;
    }
    var expr = latexToMathExpr(latex);
    var vars = extractVariables(expr);

    // 若变量与之前相同，不重建 DOM，避免输入焦点丢失
    if (vars.length === currentVars.length && vars.every(function (v, i) { return v === currentVars[i]; })) {
      return;
    }
    currentVars = vars;

    if (!vars.length) {
      varInputsEl.innerHTML = '<div class="me-empty-small">当前公式无自由变量</div>';
      return;
    }

    var html = '';
    vars.forEach(function (v) {
      var oldVal = varValues[v] !== undefined ? varValues[v] : '1';
      if (varValues[v] === undefined) varValues[v] = oldVal;
      html += '<div class="me-var-row">' +
        '<span class="me-var-name">' + escapeHtml(v) + '</span>' +
        '<input class="me-var-input" data-var="' + escapeHtml(v) + '" value="' + escapeHtml(oldVal) + '">' +
        '</div>';
    });
    varInputsEl.innerHTML = html;
  }

  varInputsEl.addEventListener('input', function (e) {
    var inp = e.target.closest('.me-var-input');
    if (!inp) return;
    var name = inp.dataset.var;
    varValues[name] = inp.value;
  });

  /* 构建作用域 */
  function buildScope() {
    var scope = {};
    currentVars.forEach(function (v) {
      var raw = varValues[v];
      var num = parseFloat(raw);
      scope[v] = isNaN(num) ? (raw || 0) : num;
    });
    return scope;
  }

  function renderEvalRows(rows) {
    var html = '';
    rows.forEach(function (r) {
      html += '<div class="me-eval-row">' +
        '<span class="me-eval-k">' + escapeHtml(r.k) + '</span>' +
        '<span class="me-eval-v">' + escapeHtml(r.v) + '</span>' +
        '</div>';
    });
    evalResultEl.innerHTML = html;
  }

  /* 求值 / 化简 / 求导 */
  btnEval.addEventListener('click', function () {
    if (!window.math) { toast('math.js 未加载'); return; }
    var latex = inputEl.value.trim();
    if (!latex) { toast('请先输入公式'); return; }
    var expr = latexToMathExpr(latex);
    try {
      var scope = buildScope();
      var result = window.math.evaluate(expr, scope);
      var str = (typeof result === 'object' && result.toString) ? result.toString() : String(result);
      // 若为复数或分数，尝试格式化
      if (result && result.toFixed && typeof result.toFixed === 'function') {
        try { str = result.toFixed(6); } catch (e) {}
      }
      renderEvalRows([
        { k: '转换表达式', v: expr },
        { k: '求值结果', v: str }
      ]);
      toast('计算完成');
    } catch (err) {
      renderEvalRows([
        { k: '转换表达式', v: expr || '(空)' },
        { k: '错误', v: err.message || String(err) }
      ]);
      toast('无法求值：' + (err.message || err));
    }
  });

  btnSimplify.addEventListener('click', function () {
    if (!window.math) { toast('math.js 未加载'); return; }
    var latex = inputEl.value.trim();
    if (!latex) { toast('请先输入公式'); return; }
    var expr = latexToMathExpr(latex);
    try {
      var simplified = window.math.simplify(expr);
      var str = simplified.toString();
      var latexOut = '';
      try { latexOut = simplified.toTex(); } catch (e) {}
      renderEvalRows([
        { k: '原表达式', v: expr },
        { k: '化简结果', v: str },
        { k: 'LaTeX', v: latexOut || '—' }
      ]);
      toast('化简完成');
    } catch (err) {
      renderEvalRows([{ k: '错误', v: err.message || String(err) }]);
      toast('无法化简：' + (err.message || err));
    }
  });

  btnDeriv.addEventListener('click', function () {
    if (!window.math) { toast('math.js 未加载'); return; }
    var latex = inputEl.value.trim();
    if (!latex) { toast('请先输入公式'); return; }
    var expr = latexToMathExpr(latex);
    try {
      var d = window.math.derivative(expr, 'x');
      var dSimp = window.math.simplify(d);
      var latexOut = '';
      try { latexOut = dSimp.toTex(); } catch (e) {}
      renderEvalRows([
        { k: '关于 x 求导', v: dSimp.toString() },
        { k: 'LaTeX', v: latexOut || '—' }
      ]);
      toast('求导完成');
    } catch (err) {
      renderEvalRows([{ k: '错误', v: err.message || String(err) }]);
      toast('求导失败：' + (err.message || err));
    }
  });

  /* ============================================================
   * 导出功能
   * ============================================================ */
  function buildSvgWithColor(svgEl, color) {
    var serializer = new XMLSerializer();
    var svgStr = serializer.serializeToString(svgEl);
    svgStr = svgStr.replace(/currentColor/g, color || '#2a2a2a');
    return svgStr;
  }

  btnCopyLatex.addEventListener('click', function () {
    var latex = inputEl.value.trim();
    if (!latex) { toast('输入为空'); return; }
    copyText(latex);
  });

  btnCopySvg.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有 MathJax SVG 渲染结果'); return; }
    var isDark = document.body.classList.contains('theme-dark');
    var svgStr = buildSvgWithColor(lastSvg, isDark ? '#f0e6d2' : '#2a2a2a');
    copyText(svgStr);
  });

  btnDlSvg.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有 MathJax SVG 渲染结果'); return; }
    var isDark = document.body.classList.contains('theme-dark');
    var svgStr = buildSvgWithColor(lastSvg, isDark ? '#f0e6d2' : '#2a2a2a');
    downloadFile(svgStr, 'formula.svg', 'image/svg+xml;charset=utf-8');
    toast('已下载 formula.svg');
  });

  btnDlPng.addEventListener('click', function () {
    if (!lastSvg) { toast('还没有 MathJax SVG 渲染结果'); return; }
    var scale = parseInt(pngScaleEl.value, 10) || 2;
    var isDark = document.body.classList.contains('theme-dark');
    svgToPng(lastSvg, scale, isDark ? '#f0e6d2' : '#2a2a2a', function (blob) {
      if (!blob) { toast('PNG 导出失败'); return; }
      downloadFile(blob, 'formula.png', 'image/png');
      toast('已下载 formula.png (' + scale + '×)');
    });
  });

  // 卡片 PNG 导出（html2canvas）
  btnDlCardPng.addEventListener('click', function () {
    if (!inputEl.value.trim()) { toast('请先输入公式'); return; }
    if (typeof window.html2canvas !== 'function') {
      toast('html2canvas.min.js 未加载');
      return;
    }
    renderCardPreview();
    var scale = parseInt(pngScaleEl.value, 10) || 2;
    toast('正在生成卡片 PNG...');
    setTimeout(function () {
      window.html2canvas(cardEl, {
        scale: scale,
        backgroundColor: null,
        useCORS: true,
        logging: false
      }).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('卡片 PNG 导出失败'); return; }
          downloadFile(blob, 'formula-card-' + Date.now() + '.png', 'image/png');
          toast('已下载卡片 PNG (' + scale + '×)');
        }, 'image/png');
      }).catch(function (err) {
        toast('卡片导出失败：' + (err.message || err));
      });
    }, 120);
  });

  // 复制 KaTeX HTML
  btnCopyKatex.addEventListener('click', function () {
    var latex = inputEl.value.trim();
    if (!latex) { toast('输入为空'); return; }
    if (!window.katex) { toast('katex.min.js 未加载'); return; }
    try {
      var html = window.katex.renderToString(latex, {
        displayMode: getDisplayMode() === 'block',
        throwOnError: false
      });
      copyText(html);
    } catch (err) {
      toast('KaTeX 转换失败：' + (err.message || err));
    }
  });

  function svgToPng(svg, scale, color, callback) {
    try {
      var svgStr = buildSvgWithColor(svg, color);
      var vb = svg.getAttribute('viewBox');
      var vbParts = vb ? vb.split(/[\s,]+/).map(Number) : [0, 0, 100, 100];
      var vbW = vbParts[2] || 100;
      var vbH = vbParts[3] || 100;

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
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) { callback(blob); }, 'image/png');
      };
      img.onerror = function () { callback(null); };
      img.src = dataUrl;
    } catch (err) {
      callback(null);
    }
  }

  /* ============================================================
   * 输入事件与设置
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

  displayBlockEl.addEventListener('change', renderPreview);
  displayInlineEl.addEventListener('change', renderPreview);
  engineEl.addEventListener('change', renderPreview);
  fontSizeEl.addEventListener('change', function () {
    previewEl.style.fontSize = fontSizeEl.value + 'px';
  });
  showBorderEl.addEventListener('change', function () {
    previewEl.classList.toggle('me-preview-border', showBorderEl.checked);
  });

  btnSample.addEventListener('click', function () {
    inputEl.value = '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}';
    cardTitleInput.value = '二次方程求根公式';
    cardWatermarkIn.value = '数学公式编辑器';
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
    currentVars = [];
    varInputsEl.innerHTML = '<div class="me-empty-small">输入含变量的公式后自动列出变量</div>';
    evalResultEl.innerHTML = '<div class="me-empty-small">支持 \frac、\sqrt、^ 等代数表达式</div>';
    updateCharCount();
    renderCardPreview();
    toast('已清空');
  });

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderPreview();
      setPane('preview');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlSvg.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildTemplateButtons();
  renderHistory();
  previewEl.style.fontSize = fontSizeEl.value + 'px';
  updateCharCount();
  renderCardPreview();
  initMathJax();
  setTimeout(function () {
    if (mathJaxReady) renderPreview();
  }, 200);
})();
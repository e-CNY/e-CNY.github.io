/* js/fancy-text.js —— 特殊文本生成器（升级版：60+ 样式 + OpenCC 简繁 + Zalgo + 卡片导出） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl       = $('ft-input');
  var searchEl      = $('ft-search');
  var catsEl        = $('ft-cats');
  var gridEl        = $('ft-grid');
  var emptyEl       = $('ft-empty');
  var statsEl       = $('ft-stats');
  var toastEl       = $('ft-toast');

  var openccEl      = $('ft-opencc');
  var trimEl        = $('ft-trim');
  var collapseEl    = $('ft-collapse-space');
  var upperEl       = $('ft-upper');
  var lowerEl       = $('ft-lower');
  var zalgoEl       = $('ft-zalgo');
  var zalgoValEl    = $('ft-zalgo-val');
  var zalgoDirEl    = $('ft-zalgo-dir');
  var charStatsEl   = $('ft-char-stats');

  var btnCopyAll    = $('ft-copy-all');
  var btnDlAll      = $('ft-download-all');
  var btnFavOnly    = $('ft-fav-only');
  var btnDlFav      = $('ft-download-fav');
  var btnSample     = $('ft-sample');
  var btnClear      = $('ft-clear');

  // 卡片导出
  var cardBgEl      = $('ft-card-bg');
  var cardColorEl   = $('ft-card-color');
  var cardScaleEl   = $('ft-card-scale');
  var cardTitleIn   = $('ft-card-title');
  var cardWatermarkIn = $('ft-card-watermark');
  var btnPreviewCard = $('ft-preview-card');
  var cardModal     = $('ft-card-modal');
  var cardClose     = $('ft-card-close');
  var cardBox       = $('ft-card-box');
  var cardTitleEl   = $('ft-card-title-el');
  var cardTextEl    = $('ft-card-text-el');
  var cardWatermarkEl = $('ft-card-watermark-el');
  var cardDownload  = $('ft-card-download');
  var cardTipEl     = $('ft-card-tip');

  // 历史
  var historySection = $('ft-history-section');
  var historyListEl  = $('ft-history-list');
  var historyClearEl = $('ft-history-clear');

  /* ============================================================
   * 收藏与历史存储
   * ============================================================ */
  var FAV_KEY = 'fancy_text_favs_v2';
  var INPUT_HISTORY_KEY = 'fancy_text_input_history_v1';

  var favs = [];
  try {
    var saved = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (Array.isArray(saved)) favs = saved;
  } catch (e) { favs = []; }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {}
  }

  var inputHistory = [];
  try {
    var savedIH = JSON.parse(localStorage.getItem(INPUT_HISTORY_KEY) || '[]');
    if (Array.isArray(savedIH)) inputHistory = savedIH.slice(0, 12);
  } catch (e) { inputHistory = []; }

  /* ============================================================
   * 工具函数
   * ============================================================ */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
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
   * Unicode 映射表
   * ============================================================ */
  function makeMap(upperStart, lowerStart, digitStart, upperExc, lowerExc) {
    var map = {};
    var i;
    if (upperStart !== null) {
      for (i = 0; i < 26; i++) map[String.fromCharCode(65 + i)] = String.fromCodePoint(upperStart + i);
    }
    if (lowerStart !== null) {
      for (i = 0; i < 26; i++) map[String.fromCharCode(97 + i)] = String.fromCodePoint(lowerStart + i);
    }
    if (digitStart !== null) {
      for (i = 0; i < 10; i++) map[String.fromCharCode(48 + i)] = String.fromCodePoint(digitStart + i);
    }
    if (upperExc) for (var k in upperExc) if (upperExc.hasOwnProperty(k)) map[k] = upperExc[k];
    if (lowerExc) for (var k2 in lowerExc) if (lowerExc.hasOwnProperty(k2)) map[k2] = lowerExc[k2];
    return map;
  }
  function applyMap(text, map) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += map.hasOwnProperty(ch) ? map[ch] : ch;
    }
    return out;
  }

  var MAP_BOLD       = makeMap(0x1D400, 0x1D41A, 0x1D7CE);
  var MAP_ITALIC     = makeMap(0x1D434, 0x1D44E, null, { 'h': '\u210E' });
  var MAP_BOLD_ITAL  = makeMap(0x1D468, 0x1D482, null);
  var MAP_SCRIPT     = makeMap(0x1D49C, 0x1D4B6, null,
    { 'B': '\u212C', 'E': '\u2130', 'F': '\u2131', 'H': '\u210B', 'I': '\u2110', 'L': '\u2112', 'M': '\u2133', 'R': '\u211B' },
    { 'e': '\u212F', 'g': '\u210A', 'o': '\u2134' });
  var MAP_BOLD_SCRIPT = makeMap(0x1D4D0, 0x1D4EA, null);
  var MAP_FRAKTUR    = makeMap(0x1D504, 0x1D51E, null,
    { 'C': '\u212D', 'H': '\u210C', 'I': '\u2111', 'R': '\u211C', 'Z': '\u2128' });
  var MAP_BOLD_FRKT  = makeMap(0x1D56C, 0x1D586, null);
  var MAP_DBL_STRUCK = makeMap(0x1D538, 0x1D552, null,
    { 'C': '\u2102', 'H': '\u210D', 'N': '\u2115', 'P': '\u2119', 'Q': '\u211A', 'R': '\u211D', 'Z': '\u2124' });
  var MAP_SANS       = makeMap(0x1D5A0, 0x1D5BA, 0x1D7E2);
  var MAP_SANS_BOLD  = makeMap(0x1D5D4, 0x1D5EE, 0x1D7EC);
  var MAP_SANS_ITAL  = makeMap(0x1D608, 0x1D622, null);
  var MAP_SANS_BI    = makeMap(0x1D63C, 0x1D656, null);
  var MAP_MONO       = makeMap(0x1D670, 0x1D68A, 0x1D7F6);
  var MAP_FULLWIDTH  = makeMap(0xFF21, 0xFF41, 0xFF10);
  var MAP_CIRCLED    = makeMap(0x24B6, 0x24D0, null);
  var MAP_CIRCLED_NEG = makeMap(0x1F150, null, null); // 黑色圆圈大写
  var MAP_PAREN      = makeMap(null, 0x249C, null);
  var MAP_SQUARED    = makeMap(0x1F130, null, null);
  var MAP_REGIONAL   = makeMap(0x1F1E6, 0x1F1E6, null);

  var SMALL_CAPS = {
    'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ', 'f': 'ꜰ', 'g': 'ɢ',
    'h': 'ʜ', 'i': 'ɪ', 'j': 'ᴊ', 'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ',
    'o': 'ᴏ', 'p': 'ᴘ', 'q': 'q', 'r': 'ʀ', 's': 'ꜱ', 't': 'ᴛ', 'u': 'ᴜ',
    'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ'
  };
  function toSmallCaps(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += (SMALL_CAPS[ch.toLowerCase()] || ch);
    }
    return out;
  }

  var SUPERSCRIPT = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    'a': 'ᵃ', 'b': 'ᵇ', 'c': 'ᶜ', 'd': 'ᵈ', 'e': 'ᵉ', 'f': 'ᶠ', 'g': 'ᵍ', 'h': 'ʰ', 'i': 'ⁱ', 'j': 'ʲ',
    'k': 'ᵏ', 'l': 'ˡ', 'm': 'ᵐ', 'n': 'ⁿ', 'o': 'ᵒ', 'p': 'ᵖ', 'q': 'q', 'r': 'ʳ', 's': 'ˢ', 't': 'ᵗ',
    'u': 'ᵘ', 'v': 'ᵛ', 'w': 'ʷ', 'x': 'ˣ', 'y': 'ʸ', 'z': 'ᶻ',
    '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾'
  };
  function toSuperscript(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += (SUPERSCRIPT[ch.toLowerCase()] || ch);
    }
    return out;
  }

  var SUBSCRIPT = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    'a': 'ₐ', 'e': 'ₑ', 'h': 'ₕ', 'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ', 'n': 'ₙ',
    'o': 'ₒ', 'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ',
    '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎'
  };
  function toSubscript(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += (SUBSCRIPT[ch.toLowerCase()] || ch);
    }
    return out;
  }

  var UPSIDE_DOWN = {
    'a': 'ɐ', 'b': 'q', 'c': 'ɔ', 'd': 'p', 'e': 'ə', 'f': 'ɟ', 'g': 'ƃ',
    'h': 'ɥ', 'i': 'ᴉ', 'j': 'ɾ', 'k': 'ʞ', 'l': 'l', 'm': 'ɯ', 'n': 'u',
    'o': 'o', 'p': 'd', 'q': 'b', 'r': 'ɹ', 's': 's', 't': 'ʇ', 'u': 'n',
    'v': 'ʌ', 'w': 'ʍ', 'x': 'x', 'y': 'ʎ', 'z': 'z',
    'A': '∀', 'B': '𐐒', 'C': 'Ɔ', 'D': '◖', 'E': 'Ǝ', 'F': 'Ⅎ', 'G': 'פ',
    'H': 'H', 'I': 'I', 'J': 'ſ', 'K': 'ʞ', 'L': '˥', 'M': 'W', 'N': 'N',
    'O': 'O', 'P': 'Ԁ', 'Q': 'Ό', 'R': 'ᴚ', 'S': 'S', 'T': '⊥', 'U': '∩',
    'V': 'Λ', 'W': 'M', 'X': 'X', 'Y': '⅄', 'Z': 'Z',
    '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„',
    '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{'
  };
  function toUpsideDown(text) {
    var out = '';
    for (var i = text.length - 1; i >= 0; i--) {
      var ch = text.charAt(i);
      out += (UPSIDE_DOWN[ch] || ch);
    }
    return out;
  }

  function applyCombining(text, code) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += ch;
      if (ch !== ' ' && ch !== '\n' && ch !== '\t') {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }

  function toSpaced(text, sep) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      if (i > 0) out += sep;
      out += text.charAt(i);
    }
    return out;
  }

  function reverseText(text) {
    return text.split('').reverse().join('');
  }

  function reverseWords(text) {
    return text.split(/\s+/).filter(Boolean).reverse().join(' ');
  }

  function alternateCase(text) {
    var out = '';
    var upper = true;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (/[a-zA-Z]/.test(ch)) {
        out += upper ? ch.toUpperCase() : ch.toLowerCase();
        upper = !upper;
      } else {
        out += ch;
      }
    }
    return out;
  }

  /* ============================================================
   * 样式清单（60+ 种）
   * ============================================================ */
  var STYLES = [
    // ---- 字体 ----
    { id: 'bold',             name: '粗体',       cat: '字体', fn: function (t) { return applyMap(t, MAP_BOLD); } },
    { id: 'italic',           name: '斜体',       cat: '字体', fn: function (t) { return applyMap(t, MAP_ITALIC); } },
    { id: 'bold-italic',      name: '粗斜体',     cat: '字体', fn: function (t) { return applyMap(t, MAP_BOLD_ITAL); } },
    { id: 'sans',             name: '无衬线体',   cat: '字体', fn: function (t) { return applyMap(t, MAP_SANS); } },
    { id: 'sans-bold',        name: '无衬线粗体', cat: '字体', fn: function (t) { return applyMap(t, MAP_SANS_BOLD); } },
    { id: 'sans-italic',      name: '无衬线斜体', cat: '字体', fn: function (t) { return applyMap(t, MAP_SANS_ITAL); } },
    { id: 'sans-bold-italic', name: '无衬线粗斜', cat: '字体', fn: function (t) { return applyMap(t, MAP_SANS_BI); } },
    { id: 'mono',             name: '等宽体',     cat: '字体', fn: function (t) { return applyMap(t, MAP_MONO); } },
    { id: 'small-caps',       name: '小号大写',   cat: '字体', fn: toSmallCaps },
    { id: 'fullwidth',        name: '全角体',     cat: '字体', fn: function (t) { return applyMap(t, MAP_FULLWIDTH); } },
    { id: 'superscript',      name: '上标',       cat: '字体', fn: toSuperscript },
    { id: 'subscript',        name: '下标',       cat: '字体', fn: toSubscript },

    // ---- 花体 ----
    { id: 'script',        name: '手写体',   cat: '花体', fn: function (t) { return applyMap(t, MAP_SCRIPT); } },
    { id: 'bold-script',   name: '粗手写体', cat: '花体', fn: function (t) { return applyMap(t, MAP_BOLD_SCRIPT); } },
    { id: 'fraktur',       name: '哥特花体', cat: '花体', fn: function (t) { return applyMap(t, MAP_FRAKTUR); } },
    { id: 'bold-fraktur',  name: '粗哥特体', cat: '花体', fn: function (t) { return applyMap(t, MAP_BOLD_FRKT); } },
    { id: 'double-struck', name: '双线体',   cat: '花体', fn: function (t) { return applyMap(t, MAP_DBL_STRUCK); } },

    // ---- 装饰字符 ----
    { id: 'circled',      name: '圆圈字母', cat: '装饰', fn: function (t) { return applyMap(t, MAP_CIRCLED); } },
    { id: 'circled-neg',  name: '黑圈大写', cat: '装饰', fn: function (t) { return applyMap(t.toUpperCase(), MAP_CIRCLED_NEG); } },
    { id: 'paren',        name: '括号字母', cat: '装饰', fn: function (t) { return applyMap(t, MAP_PAREN); } },
    { id: 'squared',      name: '方块字母', cat: '装饰', fn: function (t) { return applyMap(t.toUpperCase(), MAP_SQUARED); } },
    { id: 'regional',     name: '地区指示符', cat: '装饰', fn: function (t) { return applyMap(t.toUpperCase(), MAP_REGIONAL); } },
    { id: 'upside-down',  name: '倒置翻转', cat: '装饰', fn: toUpsideDown },
    { id: 'reverse',      name: '字符反转', cat: '装饰', fn: reverseText },
    { id: 'reverse-words',name: '单词反转', cat: '装饰', fn: reverseWords },
    { id: 'alt-case',     name: '大小写交替', cat: '装饰', fn: alternateCase },

    // ---- 分隔符 ----
    { id: 'spaced',       name: '字间空格', cat: '分隔', fn: function (t) { return toSpaced(t, ' '); } },
    { id: 'sep-dot',      name: '字间圆点', cat: '分隔', fn: function (t) { return toSpaced(t, '·'); } },
    { id: 'sep-dash',     name: '字间横线', cat: '分隔', fn: function (t) { return toSpaced(t, '-'); } },
    { id: 'sep-underscore', name: '字间下划线', cat: '分隔', fn: function (t) { return toSpaced(t, '_'); } },
    { id: 'sep-slash',    name: '字间斜杠', cat: '分隔', fn: function (t) { return toSpaced(t, '/'); } },
    { id: 'sep-star',     name: '字间星号', cat: '分隔', fn: function (t) { return toSpaced(t, '★'); } },
    { id: 'sep-heart',    name: '字间爱心', cat: '分隔', fn: function (t) { return toSpaced(t, '♡'); } },
    { id: 'sep-sparkle',  name: '字间星芒', cat: '分隔', fn: function (t) { return toSpaced(t, '✦'); } },
    { id: 'sep-wave',     name: '字间波浪', cat: '分隔', fn: function (t) { return toSpaced(t, '~'); } },
    { id: 'sep-bar',      name: '字间竖线', cat: '分隔', fn: function (t) { return toSpaced(t, '|'); } },

    // ---- 修饰线 ----
    { id: 'strike',          name: '删除线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0336); } },
    { id: 'underline',       name: '下划线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0332); } },
    { id: 'double-underline',name: '双下划线', cat: '修饰', fn: function (t) { return applyCombining(t, 0x0333); } },
    { id: 'wavy',            name: '波浪线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0330); } },
    { id: 'slashed',         name: '斜杠删除', cat: '修饰', fn: function (t) { return applyCombining(t, 0x0338); } },
    { id: 'overline',        name: '上划线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0305); } },

    // ---- 边框 ----
    { id: 'box-star',    name: '星星框',   cat: '边框', fn: function (t) { return '✦ ' + t + ' ✦'; } },
    { id: 'box-heart',   name: '爱心框',   cat: '边框', fn: function (t) { return '♡ ' + t + ' ♡'; } },
    { id: 'box-flower',  name: '花朵框',   cat: '边框', fn: function (t) { return '✿ ' + t + ' ✿'; } },
    { id: 'box-arrow',   name: '箭头框',   cat: '边框', fn: function (t) { return '▶ ' + t + ' ◀'; } },
    { id: 'box-corner',  name: '方括号',   cat: '边框', fn: function (t) { return '【' + t + '】'; } },
    { id: 'box-jp',      name: '日式括号', cat: '边框', fn: function (t) { return '「' + t + '」'; } },
    { id: 'box-jp2',     name: '日式双括', cat: '边框', fn: function (t) { return '『' + t + '』'; } },
    { id: 'box-line',    name: '线框',     cat: '边框', fn: function (t) { return '═══ ' + t + ' ═══'; } },
    { id: 'box-wave',    name: '波纹框',   cat: '边框', fn: function (t) { return '〜 ' + t + ' 〜'; } },
    { id: 'box-sparkle', name: '闪光框',   cat: '边框', fn: function (t) { return '⋆｡°✩ ' + t + ' ✩°｡⋆'; } },
    { id: 'box-crane',   name: '鹤纹框',   cat: '边框', fn: function (t) { return '彡 ' + t + ' 彡'; } },
    { id: 'box-tibetan', name: '藏纹框',   cat: '边框', fn: function (t) { return '༺ ' + t + ' ༻'; } },
    { id: 'box-tibetan2',name: '藏纹花框', cat: '边框', fn: function (t) { return '꧁ ' + t + ' ꧂'; } },
    { id: 'box-cloud',   name: '云朵框',   cat: '边框', fn: function (t) { return '☁︎ ' + t + ' ☁︎'; } },
    { id: 'box-music',   name: '音符框',   cat: '边框', fn: function (t) { return '♪ ' + t + ' ♪'; } },
    { id: 'box-moon',    name: '月牙框',   cat: '边框', fn: function (t) { return '☾ ' + t + ' ☽'; } },
    { id: 'box-diamond', name: '菱形框',   cat: '边框', fn: function (t) { return '❖ ' + t + ' ❖'; } },
    { id: 'box-cross',   name: '十字框',   cat: '边框', fn: function (t) { return '✚ ' + t + ' ✚'; } },
    { id: 'box-quote',   name: '引号装饰', cat: '边框', fn: function (t) { return '“' + t + '”'; } },

    // ---- Zalgo ----
    { id: 'zalgo',       name: 'Zalgo 重影', cat: '特效', fn: function (t) { return applyZalgo(t); } }
  ];

  /* ============================================================
   * Zalgo 生成
   * ============================================================ */
  var ZALGO_UP = [0x030d,0x030e,0x0304,0x0305,0x033f,0x0311,0x0306,0x0310,0x0352,0x0357,0x0350,0x0347,0x031a];
  var ZALGO_DOWN = [0x0316,0x0317,0x0318,0x0319,0x031c,0x031d,0x031e,0x031f,0x0320,0x0324,0x0325,0x0326,0x0329,0x032a,0x032b,0x032c,0x032d,0x032e,0x032f,0x0330,0x0331,0x0332,0x0333];
  var ZALGO_MID = [0x0315,0x031b,0x0340,0x0341,0x0358,0x0321,0x0322,0x0327,0x0328,0x0334,0x0335,0x0336,0x034f,0x035c,0x035d,0x035e,0x035f,0x0360,0x0362,0x0363,0x0364,0x0365,0x0366,0x0367,0x0368,0x0369,0x036a,0x036b,0x036c,0x036d,0x036e,0x036f];

  function applyZalgo(text) {
    var level = parseInt(zalgoEl.value, 10) || 0;
    if (level <= 0) return text;
    var dir = zalgoDirEl.value || 'both';
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      out += ch;
      if (ch === ' ' || ch === '\n' || ch === '\t') continue;
      var count = level;
      for (var j = 0; j < count; j++) {
        if (dir === 'up' || dir === 'both') out += String.fromCharCode(ZALGO_UP[Math.floor(Math.random() * ZALGO_UP.length)]);
        if (dir === 'down' || dir === 'both') out += String.fromCharCode(ZALGO_DOWN[Math.floor(Math.random() * ZALGO_DOWN.length)]);
        if (dir === 'middle') out += String.fromCharCode(ZALGO_MID[Math.floor(Math.random() * ZALGO_MID.length)]);
      }
    }
    return out;
  }

  /* ============================================================
   * OpenCC 简繁转换
   * ============================================================ */
  var converterCache = {};
  function getOpenCCConverter(mode) {
    if (mode === 'none' || !window.OpenCC) return null;
    if (converterCache[mode]) return converterCache[mode];
    try {
      if (mode === 'cn2tw' && window.OpenCC.Converter) {
        converterCache[mode] = window.OpenCC.Converter({ from: 'cn', to: 'tw' });
      } else if (mode === 'cn2hk' && window.OpenCC.Converter) {
        converterCache[mode] = window.OpenCC.Converter({ from: 'cn', to: 'hk' });
      } else if (mode === 'tw2cn' && window.OpenCC.Converter) {
        converterCache[mode] = window.OpenCC.Converter({ from: 'tw', to: 'cn' });
      }
    } catch (e) {}
    return converterCache[mode] || null;
  }

  function preprocessText(raw) {
    var text = String(raw || '');
    if (trimEl.checked) text = text.trim();
    if (collapseEl.checked) text = text.replace(/\s+/g, ' ');
    if (upperEl.checked) text = text.toUpperCase();
    if (lowerEl.checked) text = text.toLowerCase();

    var mode = openccEl.value;
    if (mode !== 'none') {
      var conv = getOpenCCConverter(mode);
      if (conv) {
        try { text = conv(text); } catch (e) {}
      }
    }
    return text;
  }

  /* ============================================================
   * 状态
   * ============================================================ */
  var activeCat = 'all';
  var favOnly = false;
  var query = '';
  var renderTimer = null;
  var selectedStyle = null;

  /* ============================================================
   * 分类按钮
   * ============================================================ */
  function buildCats() {
    var cats = ['all'];
    STYLES.forEach(function (s) {
      if (cats.indexOf(s.cat) === -1) cats.push(s.cat);
    });
    var html = '';
    cats.forEach(function (c) {
      var label = c === 'all' ? '全部' : c;
      html += '<button type="button" class="ft-cat' + (c === activeCat ? ' active' : '') +
        '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(label) + '</button>';
    });
    catsEl.innerHTML = html;
  }

  function getFiltered() {
    return STYLES.filter(function (s) {
      if (activeCat !== 'all' && s.cat !== activeCat) return false;
      if (favOnly && favs.indexOf(s.id) === -1) return false;
      if (query) {
        var haystack = (s.name + ' ' + s.id + ' ' + s.cat).toLowerCase();
        if (haystack.indexOf(query) === -1) return false;
      }
      return true;
    });
  }

  function getStyleById(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i];
    return null;
  }

  function generateForStyle(style, rawText) {
    var text = preprocessText(rawText);
    if (!text) return '';
    try {
      var out = style.fn(text);
      // 如果除了内置 zalgo 以外的样式，用户在面板开了 Zalgo，则再叠加
      if (style.id !== 'zalgo' && (parseInt(zalgoEl.value, 10) || 0) > 0) {
        out = applyZalgo(out);
      }
      return out;
    } catch (e) {
      return text;
    }
  }

  /* ============================================================
   * 字符统计
   * ============================================================ */
  function updateCharStats() {
    var raw = inputEl.value;
    var chars = raw.length;
    var codePoints = Array.from ? Array.from(raw).length : raw.length;
    var bytes = 0;
    try {
      bytes = new TextEncoder().encode(raw).length;
    } catch (e) {
      bytes = encodeURIComponent(raw).replace(/%[0-9A-F]{2}|./g, 'x').length;
    }
    charStatsEl.textContent = chars + ' 字符 · ' + codePoints + ' 码点 · ' + bytes + ' 字节';
  }

  /* ============================================================
   * 渲染网格
   * ============================================================ */
  function renderGrid() {
    var rawText = inputEl.value;
    var text = preprocessText(rawText);
    var list = getFiltered();

    if (!list.length) {
      gridEl.innerHTML = '';
      emptyEl.hidden = false;
      statsEl.textContent = '共 0 种样式';
      return;
    }
    emptyEl.hidden = true;

    var html = '';
    list.forEach(function (style) {
      var previewHtml;
      if (!text) {
        previewHtml = '<span class="ft-placeholder">输入文字后显示预览</span>';
      } else {
        try {
          var out = generateForStyle(style, rawText);
          previewHtml = escapeHtml(out);
        } catch (e) {
          previewHtml = escapeHtml(text);
        }
      }
      var isFav = favs.indexOf(style.id) !== -1;
      var isSel = selectedStyle === style.id;
      html += '<div class="ft-card' + (isSel ? ' selected' : '') + '" data-id="' + style.id + '">' +
        '<div class="ft-card-head">' +
          '<span class="ft-card-name">' + escapeHtml(style.name) + '</span>' +
          '<span class="ft-card-cat">' + escapeHtml(style.cat) + '</span>' +
          '<button class="ft-fav' + (isFav ? ' on' : '') + '" data-fav="' + style.id +
            '" title="收藏" type="button">' + (isFav ? '⭐' : '☆') + '</button>' +
        '</div>' +
        '<div class="ft-preview">' + previewHtml + '</div>' +
        '<div class="ft-card-foot">' +
          '<button class="ft-copy-btn" data-copy="' + style.id + '" type="button">📋 复制</button>' +
          '<button class="ft-card-img-btn" data-card="' + style.id + '" type="button">🖼️ 卡片</button>' +
        '</div>' +
      '</div>';
    });
    gridEl.innerHTML = html;

    statsEl.textContent = '共 ' + list.length + ' 种样式' +
      (text ? ' · 输入 ' + text.length + ' 字符' : ' · 未输入');
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderGrid, 150);
  }

  /* ============================================================
   * 卡片预览与 PNG 导出
   * ============================================================ */
  function openCardModal(styleId) {
    var style = getStyleById(styleId);
    if (!style) return;
    var raw = inputEl.value;
    var text = preprocessText(raw);
    if (!text) { toast('请先输入文字'); return; }

    selectedStyle = styleId;
    var generated = generateForStyle(style, raw);

    cardTitleEl.textContent = (cardTitleIn.value.trim() || '特殊文本 · ' + style.name);
    cardTextEl.textContent = generated;
    cardWatermarkEl.textContent = cardWatermarkIn.value.trim() || '特殊文本生成器';

    cardBox.setAttribute('data-bg', cardBgEl.value || 'ocean');
    cardBox.style.color = cardColorEl.value || '#ffffff';
    // 如果选了纸张背景且没改色，用默认深色
    if (cardBgEl.value === 'paper' && cardColorEl.value === '#ffffff') {
      cardBox.style.color = '#3d3226';
    }

    cardTipEl.textContent = '当前样式：' + style.name + ' · 内容：' + generated.slice(0, 24) + (generated.length > 24 ? '…' : '');
    cardModal.hidden = false;
    renderGrid();
  }

  function closeCardModal() {
    cardModal.hidden = true;
  }

  btnPreviewCard.addEventListener('click', function () {
    if (!inputEl.value.trim()) { toast('请先输入文字'); return; }
    if (selectedStyle) {
      openCardModal(selectedStyle);
    } else {
      var first = getFiltered()[0];
      if (!first) { toast('请选择至少一种样式'); return; }
      openCardModal(first.id);
    }
  });
  cardClose.addEventListener('click', closeCardModal);
  cardModal.addEventListener('click', function (e) {
    if (e.target === cardModal) closeCardModal();
  });

  // 卡片设置实时更新
  [cardBgEl, cardColorEl, cardTitleIn, cardWatermarkIn].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () {
      if (!cardModal.hidden) {
        cardTitleEl.textContent = cardTitleIn.value.trim() || '特殊文本卡片';
        cardWatermarkEl.textContent = cardWatermarkIn.value.trim() || '特殊文本生成器';
        cardBox.setAttribute('data-bg', cardBgEl.value || 'ocean');
        cardBox.style.color = cardColorEl.value || '#ffffff';
      }
    });
    el.addEventListener('change', function () {
      if (!cardModal.hidden) {
        cardBox.setAttribute('data-bg', cardBgEl.value || 'ocean');
        cardBox.style.color = cardColorEl.value || '#ffffff';
      }
    });
  });

  cardDownload.addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function') {
      toast('html2canvas.min.js 未加载');
      return;
    }
    var scale = parseInt(cardScaleEl.value, 10) || 2;
    toast('正在生成卡片 PNG...');
    setTimeout(function () {
      window.html2canvas(cardBox, {
        scale: scale,
        backgroundColor: null,
        useCORS: true,
        logging: false
      }).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('卡片生成失败'); return; }
          downloadFile(blob, 'fancy-card-' + Date.now() + '.png', 'image/png');
          toast('已下载卡片 PNG (' + scale + '×)');
        }, 'image/png');
      }).catch(function (err) {
        toast('卡片导出失败：' + (err.message || err));
      });
    }, 100);
  });

  /* ============================================================
   * 输入历史
   * ============================================================ */
  function saveInputHistory(text) {
    text = String(text || '').trim();
    if (!text) return;
    var idx = inputHistory.indexOf(text);
    if (idx !== -1) inputHistory.splice(idx, 1);
    inputHistory.unshift(text);
    if (inputHistory.length > 12) inputHistory.length = 12;
    try { localStorage.setItem(INPUT_HISTORY_KEY, JSON.stringify(inputHistory)); } catch (e) {}
    renderInputHistory();
  }

  function renderInputHistory() {
    if (!inputHistory.length) {
      historySection.hidden = true;
      historyListEl.innerHTML = '';
      return;
    }
    historySection.hidden = false;
    var html = '';
    inputHistory.forEach(function (h, idx) {
      html += '<button class="ft-history-chip" data-idx="' + idx + '" title="' + escapeHtml(h) + '">' +
        escapeHtml(h) + '</button>';
    });
    historyListEl.innerHTML = html;
  }

  historyListEl.addEventListener('click', function (e) {
    var chip = e.target.closest('.ft-history-chip');
    if (!chip) return;
    var idx = parseInt(chip.dataset.idx, 10);
    if (isNaN(idx)) return;
    var text = inputHistory[idx];
    if (!text) return;
    inputEl.value = text;
    updateCharStats();
    renderGrid();
    toast('已载入历史输入');
  });

  historyClearEl.addEventListener('click', function () {
    inputHistory = [];
    try { localStorage.removeItem(INPUT_HISTORY_KEY); } catch (e) {}
    renderInputHistory();
    toast('已清空输入历史');
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  inputEl.addEventListener('input', function () {
    updateCharStats();
    scheduleRender();
  });
  inputEl.addEventListener('change', function () {
    if (inputEl.value.trim()) saveInputHistory(inputEl.value);
  });

  // 预处理与转换监听
  [openccEl, trimEl, collapseEl, upperEl, lowerEl, zalgoDirEl].forEach(function (el) {
    if (el) el.addEventListener('change', renderGrid);
  });
  zalgoEl.addEventListener('input', function () {
    zalgoValEl.textContent = this.value;
    scheduleRender();
  });

  searchEl.addEventListener('input', function () {
    query = searchEl.value.trim().toLowerCase();
    scheduleRender();
  });

  catsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.ft-cat');
    if (!btn) return;
    activeCat = btn.dataset.cat;
    buildCats();
    renderGrid();
  });

  gridEl.addEventListener('click', function (e) {
    var cardImgBtn = e.target.closest('[data-card]');
    if (cardImgBtn) {
      openCardModal(cardImgBtn.dataset.card);
      return;
    }
    var copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      var style = getStyleById(copyBtn.dataset.copy);
      if (!style) return;
      var text = inputEl.value.trim();
      if (!text) { toast('请先输入文字'); return; }
      try {
        copyText(generateForStyle(style, text));
      } catch (err) {
        toast('生成失败：' + (err && err.message ? err.message : '未知错误'));
      }
      return;
    }
    var favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      var id = favBtn.dataset.fav;
      var idx = favs.indexOf(id);
      if (idx === -1) favs.push(id);
      else favs.splice(idx, 1);
      saveFavs();
      renderGrid();
      return;
    }
    var card = e.target.closest('.ft-card');
    if (card) {
      selectedStyle = card.dataset.id;
      renderGrid();
    }
  });

  btnCopyAll.addEventListener('click', function () {
    var raw = inputEl.value.trim();
    if (!raw) { toast('请先输入文字'); return; }
    var list = getFiltered();
    if (!list.length) { toast('当前筛选下没有样式'); return; }
    var lines = [];
    list.forEach(function (style) {
      var out;
      try { out = generateForStyle(style, raw); } catch (e) { out = raw; }
      lines.push('【' + style.name + '】 ' + out);
    });
    copyText(lines.join('\n'));
    toast('已复制 ' + list.length + ' 种样式');
  });

  btnDlAll.addEventListener('click', function () {
    var raw = inputEl.value.trim();
    if (!raw) { toast('请先输入文字'); return; }
    var list = getFiltered();
    if (!list.length) { toast('当前筛选下没有样式'); return; }
    var lines = ['输入文本：', preprocessText(raw), '', '====================', ''];
    list.forEach(function (style) {
      var out;
      try { out = generateForStyle(style, raw); } catch (e) { out = raw; }
      lines.push('【' + style.name + '】（' + style.cat + '）');
      lines.push(out);
      lines.push('');
    });
    downloadFile(lines.join('\n'), 'fancy-text.txt', 'text/plain;charset=utf-8');
    toast('已下载 fancy-text.txt');
  });

  btnDlFav.addEventListener('click', function () {
    var raw = inputEl.value.trim();
    if (!raw) { toast('请先输入文字'); return; }
    if (!favs.length) { toast('还没有收藏样式'); return; }
    var lines = ['输入文本：', preprocessText(raw), '', '=== 已收藏样式 ===', ''];
    favs.forEach(function (id) {
      var style = getStyleById(id);
      if (!style) return;
      var out;
      try { out = generateForStyle(style, raw); } catch (e) { out = raw; }
      lines.push('【' + style.name + '】' + out);
    });
    downloadFile(lines.join('\n'), 'fancy-text-favorites.txt', 'text/plain;charset=utf-8');
    toast('已下载收藏样式');
  });

  btnSample.addEventListener('click', function () {
    inputEl.value = 'Hello 你好 2024';
    updateCharStats();
    renderGrid();
    saveInputHistory(inputEl.value);
    toast('已填入示例文字');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    searchEl.value = '';
    query = '';
    updateCharStats();
    renderGrid();
    toast('已清空');
  });

  btnFavOnly.addEventListener('click', function () {
    favOnly = !favOnly;
    btnFavOnly.classList.toggle('on', favOnly);
    btnFavOnly.textContent = favOnly ? '⭐ 只看收藏（开）' : '⭐ 只看收藏';
    renderGrid();
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnCopyAll.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlAll.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildCats();
  renderInputHistory();
  updateCharStats();
  renderGrid();
})();
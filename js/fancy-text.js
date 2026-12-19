/* js/fancy-text.js —— 特殊文本生成器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var inputEl     = $('ft-input');
  var searchEl    = $('ft-search');
  var catsEl      = $('ft-cats');
  var gridEl      = $('ft-grid');
  var emptyEl     = $('ft-empty');
  var statsEl     = $('ft-stats');
  var toastEl     = $('ft-toast');
  var btnCopyAll  = $('ft-copy-all');
  var btnDownload = $('ft-download');
  var btnSample   = $('ft-sample');
  var btnClear    = $('ft-clear');
  var btnFavOnly  = $('ft-fav-only');

  /* ---------- 收藏 ---------- */
  var FAV_KEY = 'fancy_text_favs_v1';
  var favs = [];
  try {
    var saved = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (Array.isArray(saved)) favs = saved;
  } catch (e) { favs = []; }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {}
  }

  /* ---------- 工具函数 ---------- */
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

  /* ============================================================
   * Unicode 映射表
   * ============================================================ */
  function makeMap(upperStart, lowerStart, digitStart, upperExc, lowerExc) {
    var map = {};
    var i;
    if (upperStart !== null) {
      for (i = 0; i < 26; i++) {
        map[String.fromCharCode(65 + i)] = String.fromCodePoint(upperStart + i);
      }
    }
    if (lowerStart !== null) {
      for (i = 0; i < 26; i++) {
        map[String.fromCharCode(97 + i)] = String.fromCodePoint(lowerStart + i);
      }
    }
    if (digitStart !== null) {
      for (i = 0; i < 10; i++) {
        map[String.fromCharCode(48 + i)] = String.fromCodePoint(digitStart + i);
      }
    }
    if (upperExc) for (var k in upperExc) if (upperExc.hasOwnProperty(k)) map[k] = upperExc[k];
    if (lowerExc) for (var k2 in lowerExc) if (lowerExc.hasOwnProperty(k2)) map[k2] = lowerExc[k2];
    return map;
  }

  function applyMap(text, map) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      out += (map.hasOwnProperty(ch) ? map[ch] : ch);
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
  var MAP_PAREN      = makeMap(null, 0x249C, null);
  var MAP_SQUARED    = makeMap(0x1F130, null, null);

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
    'u': 'ᵘ', 'v': 'ᵛ', 'w': 'ʷ', 'x': 'ˣ', 'y': 'ʸ', 'z': 'ᶻ'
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
    'o': 'ₒ', 'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ'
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

  /* ============================================================
   * 样式清单（41 种）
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

    // ---- 装饰 ----
    { id: 'circled',      name: '圆圈字母', cat: '装饰', fn: function (t) { return applyMap(t, MAP_CIRCLED); } },
    { id: 'paren',        name: '括号字母', cat: '装饰', fn: function (t) { return applyMap(t, MAP_PAREN); } },
    { id: 'squared',      name: '方块字母', cat: '装饰', fn: function (t) { return applyMap(t.toUpperCase(), MAP_SQUARED); } },
    { id: 'upside-down',  name: '倒置翻转', cat: '装饰', fn: toUpsideDown },
    { id: 'spaced',       name: '字间空格', cat: '装饰', fn: function (t) { return toSpaced(t, ' '); } },
    { id: 'spaced-dot',   name: '字间圆点', cat: '装饰', fn: function (t) { return toSpaced(t, '·'); } },

    // ---- 修饰 ----
    { id: 'strike',          name: '删除线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0336); } },
    { id: 'underline',       name: '下划线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0332); } },
    { id: 'double-underline',name: '双下划线', cat: '修饰', fn: function (t) { return applyCombining(t, 0x0333); } },
    { id: 'wavy',            name: '波浪线',   cat: '修饰', fn: function (t) { return applyCombining(t, 0x0330); } },
    { id: 'slashed',         name: '斜杠删除', cat: '修饰', fn: function (t) { return applyCombining(t, 0x0338); } },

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
    { id: 'box-tibetan2',name: '藏纹花框', cat: '边框', fn: function (t) { return '꧁ ' + t + ' ꧂'; } }
  ];

  /* ============================================================
   * 状态
   * ============================================================ */
  var activeCat = 'all';
  var favOnly = false;
  var query = '';
  var renderTimer = null;

  /* ---------- 生成分类按钮 ---------- */
  function buildCats() {
    var cats = ['all'];
    STYLES.forEach(function (s) {
      if (cats.indexOf(s.cat) === -1) cats.push(s.cat);
    });
    var html = '';
    cats.forEach(function (c) {
      var label = c === 'all' ? '全部' : c;
      html += '<button type="button" class="ft-cat' +
        (c === activeCat ? ' active' : '') +
        '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(label) + '</button>';
    });
    catsEl.innerHTML = html;
  }

  /* ---------- 过滤 ---------- */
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

  /* ---------- 渲染网格 ---------- */
  function renderGrid() {
    var text = inputEl.value.trim();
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
          previewHtml = escapeHtml(style.fn(text));
        } catch (e) {
          previewHtml = escapeHtml(text);
        }
      }
      var isFav = favs.indexOf(style.id) !== -1;
      html += '<div class="ft-card" data-id="' + style.id + '">' +
        '<div class="ft-card-head">' +
          '<span class="ft-card-name">' + escapeHtml(style.name) + '</span>' +
          '<span class="ft-card-cat">' + escapeHtml(style.cat) + '</span>' +
          '<button class="ft-fav' + (isFav ? ' on' : '') + '" data-fav="' + style.id +
            '" title="收藏" type="button">' + (isFav ? '⭐' : '☆') + '</button>' +
        '</div>' +
        '<div class="ft-preview">' + previewHtml + '</div>' +
        '<div class="ft-card-foot">' +
          '<button class="ft-copy-btn" data-copy="' + style.id + '" type="button">📋 复制</button>' +
        '</div>' +
      '</div>';
    });
    gridEl.innerHTML = html;

    statsEl.textContent = '共 ' + list.length + ' 种样式' +
      (text ? ' · 输入 ' + text.length + ' 字' : ' · 未输入');
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderGrid, 150);
  }

  function getStyleById(id) {
    for (var i = 0; i < STYLES.length; i++) {
      if (STYLES[i].id === id) return STYLES[i];
    }
    return null;
  }

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  inputEl.addEventListener('input', scheduleRender);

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
    // 复制单条
    var copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      var style = getStyleById(copyBtn.dataset.copy);
      if (!style) return;
      var text = inputEl.value.trim();
      if (!text) { toast('请先输入文字'); return; }
      try {
        copyText(style.fn(text));
      } catch (err) {
        toast('生成失败：' + (err && err.message ? err.message : '未知错误'));
      }
      return;
    }
    // 收藏切换
    var favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      var id = favBtn.dataset.fav;
      var idx = favs.indexOf(id);
      if (idx === -1) favs.push(id);
      else favs.splice(idx, 1);
      saveFavs();
      renderGrid();
    }
  });

  btnCopyAll.addEventListener('click', function () {
    var text = inputEl.value.trim();
    if (!text) { toast('请先输入文字'); return; }
    var list = getFiltered();
    if (!list.length) { toast('当前筛选下没有样式'); return; }
    var lines = [];
    list.forEach(function (style) {
      var out;
      try { out = style.fn(text); } catch (e) { out = text; }
      lines.push('【' + style.name + '】 ' + out);
    });
    copyText(lines.join('\n'));
    toast('已复制 ' + list.length + ' 种样式');
  });

  btnDownload.addEventListener('click', function () {
    var text = inputEl.value.trim();
    if (!text) { toast('请先输入文字'); return; }
    var list = getFiltered();
    if (!list.length) { toast('当前筛选下没有样式'); return; }
    var lines = ['输入文本：', text, '', '====================', ''];
    list.forEach(function (style) {
      var out;
      try { out = style.fn(text); } catch (e) { out = text; }
      lines.push('【' + style.name + '】（' + style.cat + '）');
      lines.push(out);
      lines.push('');
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'fancy-text.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('已下载 fancy-text.txt');
  });

  btnSample.addEventListener('click', function () {
    inputEl.value = 'Hello 你好 2024';
    renderGrid();
    toast('已填入示例文字');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    searchEl.value = '';
    query = '';
    renderGrid();
    toast('已清空');
  });

  btnFavOnly.addEventListener('click', function () {
    favOnly = !favOnly;
    btnFavOnly.classList.toggle('on', favOnly);
    btnFavOnly.textContent = favOnly ? '⭐ 只看收藏（开）' : '⭐ 只看收藏';
    renderGrid();
  });

  /* ---------- 快捷键 ---------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnCopyAll.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDownload.click();
    }
  });

  /* ---------- 初始化 ---------- */
  buildCats();
  renderGrid();
})();
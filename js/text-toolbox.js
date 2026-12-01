(function () {
  'use strict';

  // ================= 通用工具 =================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  // ================= 模式切换 =================
  var modeBtns = document.querySelectorAll('.tt-mode-btn');
  var modeContents = document.querySelectorAll('.tt-mode-content');

  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      modeBtns.forEach(function (b) { b.classList.remove('active'); });
      modeContents.forEach(function (c) { c.classList.remove('active'); });
      this.classList.add('active');
      document.getElementById('mode-' + this.dataset.mode).classList.add('active');
    });
  });

  // ================= 单文本处理相关元素 =================
  var inEl = document.getElementById('txt-in');
  var outEl = document.getElementById('txt-out');
  var statIn = document.getElementById('stat-in');
  var statOut = document.getElementById('stat-out');
  var statsInBox = document.getElementById('char-stats-in');
  var statsOutBox = document.getElementById('char-stats-out');
  var inBox = document.getElementById('tt-in-box');

  // 弹窗相关
  var modal = document.getElementById('tt-modal');
  var modalTitle = document.getElementById('tt-modal-title');
  var modalBody = document.getElementById('tt-modal-body');
  var modalConfirm = document.getElementById('tt-modal-confirm');

  window.closeModal = function() {
    modal.style.display = 'none';
  };

  function showModal(title, fields, callback) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    fields.forEach(function(f) {
      var label = document.createElement('label');
      label.textContent = f.label;
      var input = document.createElement('input');
      input.type = f.type || 'text';
      input.id = 'tt-modal-input-' + f.id;
      input.placeholder = f.placeholder || '';
      input.value = f.value || '';
      modalBody.appendChild(label);
      modalBody.appendChild(input);
    });

    modalConfirm.onclick = function() {
      var result = {};
      fields.forEach(function(f) {
        result[f.id] = document.getElementById('tt-modal-input-' + f.id).value;
      });
      modal.style.display = 'none';
      if (callback) callback(result);
    };
    modal.style.display = 'flex';
    setTimeout(function() {
      var firstInput = modalBody.querySelector('input');
      if (firstInput) firstInput.focus();
    }, 50);
  }

  function updateStats() {
    function getStats(str) {
      var lines = str ? str.split('\n').length : 0;
      var chinese = (str.match(/[\u4e00-\u9fa5]/g) || []).length;
      var letters = (str.match(/[a-zA-Z]/g) || []).length;
      var numbers = (str.match(/\d/g) || []).length;
      var punctuation = (str.match(/[\u3000-\u303F\uFF00-\uFFEF!-\/:-@\[-`{-~]/g) || []).length;
      var spaces = (str.match(/\s/g) || []).length;
      return { chars: str.length, lines: lines, zh: chinese, en: letters, num: numbers, punct: punctuation, sp: spaces };
    }
    var sIn = getStats(inEl.value);
    var sOut = getStats(outEl.value);
    statIn.textContent = sIn.chars + ' 字 / ' + sIn.lines + ' 行';
    statOut.textContent = sOut.chars + ' 字 / ' + sOut.lines + ' 行';
    statsInBox.innerHTML = '<span>中文字符: <b>' + sIn.zh + '</b></span><span>英文字母: <b>' + sIn.en + '</b></span><span>数字: <b>' + sIn.num + '</b></span><span>标点: <b>' + sIn.punct + '</b></span><span>空格: <b>' + sIn.sp + '</b></span>';
    statsOutBox.innerHTML = '<span>中文字符: <b>' + sOut.zh + '</b></span><span>英文字母: <b>' + sOut.en + '</b></span><span>数字: <b>' + sOut.num + '</b></span><span>标点: <b>' + sOut.punct + '</b></span><span>空格: <b>' + sOut.sp + '</b></span>';
  }

  inEl.addEventListener('input', updateStats);
  outEl.addEventListener('input', updateStats);

  function getLines() { return inEl.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n'); }
  function setOut(str) { outEl.value = str; updateStats(); }

  // ================= 依赖兜底（原页面依赖 lodash / he，缺失时自动降级） =================
  function hasLodash() { return typeof _ !== 'undefined' && _ && typeof _.camelCase === 'function'; }
  function hasHe() { return typeof he !== 'undefined' && he && typeof he.decode === 'function' && typeof he.encode === 'function'; }
  function camelCaseStr(s) {
    if (hasLodash()) return _.camelCase(s);
    return s.replace(/[_-\s]+(.)?/g, function (m, c) { return c ? c.toUpperCase() : ''; }).replace(/^[A-Z]/, function (c) { return c.toLowerCase(); });
  }
  function snakeCaseStr(s) {
    if (hasLodash()) return _.snakeCase(s);
    return s.replace(/([a-z\d])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase();
  }
  function kebabCaseStr(s) {
    if (hasLodash()) return _.kebabCase(s);
    return s.replace(/([a-z\d])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').toLowerCase();
  }
  function countBy(arr) {
    var m = {};
    arr.forEach(function (k) { m[k] = (m[k] || 0) + 1; });
    return m;
  }

  // --- 单文本功能集（原网页功能，逻辑保持不变） ---
  window.txtDedupe = function () { setOut(Array.from(new Set(getLines())).join('\n')); showToast('已去重'); };
  window.txtSort = function (type) {
    var lines = getLines();
    if (type === 'len') lines.sort(function(a, b) { return a.length - b.length; });
    else {
      var options = { numeric: true, sensitivity: 'base' };
      if (type === 'asc') lines.sort(function(a, b) { return a.localeCompare(b, undefined, options); });
      else lines.sort(function(a, b) { return b.localeCompare(a, undefined, options); });
    }
    setOut(lines.join('\n')); showToast('排序完成');
  };
  window.txtShuffle = function () {
    var lines = getLines();
    for (var i = lines.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = lines[i]; lines[i] = lines[j]; lines[j] = temp;
    }
    setOut(lines.join('\n')); showToast('已随机打乱');
  };
  window.txtLineNumber = function () { setOut(getLines().map(function(l, i) { return (i + 1) + '. ' + l; }).join('\n')); showToast('已添加行号'); };
  window.txtRemoveEmpty = function () { setOut(getLines().filter(function(l) { return l.trim() !== ''; }).join('\n')); showToast('已去除空行'); };
  window.txtMergeLines = function () { setOut(getLines().map(function(l) { return l.trim(); }).filter(Boolean).join(' ')); showToast('已合并为一行'); };
  window.txtReverseLines = function () { setOut(getLines().reverse().join('\n')); showToast('行顺序已反转'); };

  window.txtCase = function (type) {
    var str = inEl.value;
    if (type === 'upper') str = str.toUpperCase();
    else if (type === 'lower') str = str.toLowerCase();
    else if (type === 'title') str = str.replace(/\b\w/g, function(c) { return c.toUpperCase(); });
    else if (type === 'toggle') str = str.replace(/[a-zA-Z]/g, function(c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); });
    setOut(str);
  };
  window.txtReverse = function () { setOut(inEl.value.split('').reverse().join('')); };
  window.txtFullHalf = function (type) {
    var str = inEl.value;
    if (type === 'half') str = str.replace(/[\uFF01-\uFF5E]/g, function(ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, ' ');
    else str = str.replace(/[\u0021-\u007E]/g, function(ch) { return String.fromCharCode(ch.charCodeAt(0) + 0xFEE0); }).replace(/ /g, '\u3000');
    setOut(str); showToast(type === 'half' ? '已全转半' : '已半转全');
  };
  window.txtNaming = function (type) {
    setOut(getLines().map(function(l) {
      var trimmed = l.trim(); if (!trimmed) return l;
      if (type === 'camel') return camelCaseStr(trimmed);
      if (type === 'snake') return snakeCaseStr(trimmed);
      if (type === 'kebab') return kebabCaseStr(trimmed);
      return l;
    }).join('\n')); showToast('命名转换完成');
  };

  window.txtTrim = function () { setOut(getLines().map(function(l) { return l.trim(); }).join('\n')); showToast('已去首尾空格'); };
  window.txtRemoveAllSpaces = function () { setOut(inEl.value.replace(/\s+/g, '')); showToast('已去所有空格'); };
  window.txtMergeSpaces = function () { setOut(inEl.value.replace(/[ \t]+/g, ' ')); showToast('已合并连续空格'); };
  window.txtRemoveHtml = function () {
    var text = inEl.value;
    if (hasHe()) text = he.decode(text);
    setOut(text.replace(/<[^>]+>/g, '')); showToast('已去HTML标签并解码实体');
  };
  window.txtRemovePunctuation = function () { setOut(inEl.value.replace(/[\u3000-\u303F\uFF00-\uFFEF\s~!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/g, '')); showToast('已去标点符号'); };

  window.txtFilterLines = function () {
    showModal('关键词过滤', [{ id: 'keyword', label: '要匹配的关键词', placeholder: '例如: error' }, { id: 'action', label: '操作 (1=保留, 0=删除)', value: '1' }], function(res) {
      var keyword = res.keyword, keep = res.action !== '0';
      if (!keyword) return setOut(inEl.value);
      setOut(getLines().filter(function(l) { return (l.indexOf(keyword) !== -1) === keep; }).join('\n')); showToast('过滤完成');
    });
  };
  window.txtFilterByLength = function () {
    showModal('按行长度过滤', [{ id: 'min', label: '最小长度', value: '0', type: 'number' }, { id: 'max', label: '最大长度', value: '9999', type: 'number' }], function(res) {
      var min = parseInt(res.min) || 0, max = parseInt(res.max) || 9999;
      setOut(getLines().filter(function(l) { return l.length >= min && l.length <= max; }).join('\n')); showToast('过滤完成');
    });
  };
  window.txtExtractColumn = function () {
    showModal('提取指定列', [{ id: 'col', label: '提取第几列 (从 1 开始)', value: '1', type: 'number' }, { id: 'sep', label: '分隔符 (留空默认全空白符)', value: '' }], function(res) {
      var colIdx = parseInt(res.col) - 1; if (colIdx < 0) return showToast('列号必须大于 0');
      var sep = res.sep === '' ? /\s+/ : (res.sep === '\\t' ? '\t' : res.sep);
      setOut(getLines().map(function(line) {
        if (!line) return '';
        var parts = line.trim().split(sep);
        return parts[colIdx] !== undefined ? parts[colIdx] : '';
      }).filter(function(l) { return l !== ''; }).join('\n')); showToast('提取完成');
    });
  };

  window.txtExtractEmails = function () { var m = inEl.value.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到邮箱'); };
  window.txtExtractUrls = function () { var m = inEl.value.match(/https?:\/\/[^\s]+/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到网址'); };
  window.txtExtractPhone = function () { var m = inEl.value.match(/1[3-9]\d{9}/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到手机号'); };
  window.txtExtractIP = function () { var m = inEl.value.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到IP'); };

  window.txtRegexReplace = function () {
    showModal('正则替换', [{ id: 'find', label: '查找正则', placeholder: '\\d+' }, { id: 'replace', label: '替换为', placeholder: '$&' }, { id: 'flags', label: '修饰符', value: 'g' }], function(res) {
      try { setOut(inEl.value.replace(new RegExp(res.find, res.flags), res.replace)); showToast('替换完成'); } catch (e) { showToast('正则错误'); }
    });
  };
  window.txtRegexExtract = function () {
    showModal('正则提取', [{ id: 'find', label: '提取正则', placeholder: '\\d+' }, { id: 'flags', label: '修饰符', value: 'g' }], function(res) {
      try { var m = inEl.value.match(new RegExp(res.find, res.flags)); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到匹配'); } catch (e) { showToast('正则错误'); }
    });
  };

  window.txtWordFrequency = function () {
    var text = inEl.value; if (!text) return;
    var words = text.match(/[a-zA-Z]+/g) || []; var zh = text.match(/[\u4e00-\u9fa5]/g) || [];
    var freq = countBy(words.concat(zh));
    var sorted = Object.keys(freq).map(function(k) { return { w: k, c: freq[k] }; }).sort(function(a, b) { return b.c - a.c; }).slice(0, 50);
    setOut('--- 词频统计 (Top 50) ---\n' + sorted.map(function(i) { return i.c + '\t' + i.w; }).join('\n')); showToast('统计完成');
  };

  window.txtWrap = function () { setOut(getLines().map(function(l) { return l ? '"' + l + '"' : '""'; }).join('\n')); showToast('已添加双引号'); };
  window.txtAddPrefixSuffix = function (type) {
    showModal('添加' + (type === 'prefix' ? '前缀' : '后缀'), [{ id: 'text', label: '请输入内容' }], function(res) {
      setOut(getLines().map(function(l) { return type === 'prefix' ? res.text + l : l + res.text; }).join('\n')); showToast('添加完成');
    });
  };

  window.txtBase64 = function (type) {
    try { type === 'encode' ? setOut(btoa(unescape(encodeURIComponent(inEl.value)))) : setOut(decodeURIComponent(escape(atob(inEl.value)))); showToast('Base64 成功'); } catch (e) { setOut('❌ 编码/解码失败'); }
  };
  window.txtUrlEncode = function () { setOut(encodeURIComponent(inEl.value)); showToast('URL 编码成功'); };
  window.txtUrlDecode = function () { try { setOut(decodeURIComponent(inEl.value)); showToast('URL 解码成功'); } catch (e) { setOut('❌ 解码失败'); } };
  window.txtUnicode = function (type) {
    type === 'encode' ? setOut(inEl.value.split('').map(function(c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }).join('')) : setOut(inEl.value.replace(/\\u([0-9a-fA-F]{4})/g, function(m, g) { return String.fromCharCode(parseInt(g, 16)); }));
    showToast('Unicode 成功');
  };
  window.txtHtmlEntity = function (type) {
    if (!hasHe()) return showToast('he.js 未加载');
    type === 'encode' ? setOut(he.encode(inEl.value)) : setOut(he.decode(inEl.value));
    showToast('HTML实体成功');
  };

  var fileInput = document.getElementById('file-input');
  window.txtImport = function () { fileInput.click(); };
  fileInput.addEventListener('change', function (e) {
    if (e.target.files[0]) readFile(e.target.files[0]);
    this.value = '';
  });
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function(evt) {
    inBox.addEventListener(evt, function(e) { e.preventDefault(); e.stopPropagation(); });
  });
  inBox.addEventListener('dragover', function() { inBox.classList.add('dragover'); });
  inBox.addEventListener('dragleave', function() { inBox.classList.remove('dragover'); });
  inBox.addEventListener('drop', function(e) {
    inBox.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) readFile(e.dataTransfer.files[0]);
  });
  function readFile(file) {
    if (file.size > 20 * 1024 * 1024) return showToast('文件过大 (限 20MB)');
    var r = new FileReader(); r.onload = function(evt) { inEl.value = evt.target.result; updateStats(); showToast('导入成功'); }; r.readAsText(file);
  }

  window.copyResult = function () {
    if (!outEl.value) return showToast('结果为空');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(outEl.value).then(function () { showToast('✅ 已复制'); }).catch(function () { outEl.select(); document.execCommand('copy'); showToast('✅ 已复制'); });
    } else { outEl.select(); document.execCommand('copy'); showToast('✅ 已复制'); }
  };
  window.txtDownload = function () {
    var text = outEl.value || inEl.value; if (!text) return showToast('没有内容');
    var blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'text_export_' + Date.now() + '.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a); showToast('已导出');
  };
  window.txtClear = function () { inEl.value = ''; outEl.value = ''; updateStats(); showToast('已清空'); };

  // =====================================================================
  // ============== 新增：对应 Python 版的单文本功能（原地写入） ==============
  // =====================================================================
  var STORE_KEY = 'tt_single_backup_v1';
  function backupOriginal() {
    try { sessionStorage.setItem(STORE_KEY, inEl.value); } catch (e) {}
  }
  function applyInPlace(newText, toastMsg) {
    backupOriginal();
    inEl.value = newText;
    outEl.value = '';
    updateStats();
    if (toastMsg) showToast(toastMsg);
  }
  function valOr(id, def) {
    var el = document.getElementById(id);
    return el && el.value !== '' ? el.value : def;
  }
  function checked(id) {
    var el = document.getElementById(id);
    return !!el && el.checked;
  }
  function escRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // --- 清理与过滤：留空行 / 合并为一行 / 反转字符 / 引号 / 前后缀 ---
  window.txtKeepEmpty = function () {
    var lines = getLines();
    var raw = inEl.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var onlyEmpty = lines.length && lines.every(function (l) { return l.trim() === ''; });
    if (onlyEmpty || raw === '') return showToast('没有可还原的空行');
    var kept = raw.split('\n').map(function (l, i) { return l.trim() === '' ? '' : (lines[i] !== undefined ? lines[i] : l); });
    applyInPlace(kept.join('\n'), '已保留空行');
  };
  window.txtMergeOneLine = function () {
    var sep = valOr('param-sep', '');
    applyInPlace(getLines().map(function (l) { return l.trim(); }).filter(Boolean).join(sep), '已合并为一行');
  };
  window.txtReverseChar = function () { applyInPlace(inEl.value.split('').reverse().join(''), '字符顺序已反转'); };
  window.txtQuoteLines = function () { applyInPlace(getLines().map(function (l) { return l ? '"' + l + '"' : '""'; }).join('\n'), '已添加双引号'); };
  window.txtUnquoteLines = function () {
    applyInPlace(getLines().map(function (l) { return l.replace(/^["']|["']$/g, ''); }).join('\n'), '已去除首尾引号');
  };
  window.txtAddPrefixInline = function () {
    showModal('添加前缀（直接改到输入区）', [{ id: 'text', label: '前缀内容' }], function (res) {
      applyInPlace(getLines().map(function (l) { return res.text + l; }).join('\n'), '已添加前缀');
    });
  };
  window.txtAddSuffixInline = function () {
    showModal('添加后缀（直接改到输入区）', [{ id: 'text', label: '后缀内容' }], function (res) {
      applyInPlace(getLines().map(function (l) { return l + res.text; }).join('\n'), '已添加后缀');
    });
  };

  // --- 新增：JSON / CSV ---
  window.txtJsonFormat = function () {
    try {
      var obj = JSON.parse(inEl.value);
      applyInPlace(JSON.stringify(obj, null, 2), '✅ JSON 合法，已格式化');
      showToast('✅ JSON 合法，已格式化');
    } catch (e) {
      setOut('❌ JSON 错误：' + e.message); showToast('❌ JSON 校验失败');
    }
  };
  window.txtJsonMinify = function () {
    try {
      applyInPlace(JSON.stringify(JSON.parse(inEl.value)), '✅ 已压缩');
      showToast('✅ 已压缩为单行 JSON');
    } catch (e) { setOut('❌ JSON 错误：' + e.message); showToast('❌ JSON 解析失败'); }
  };
  window.txtCsvToJson = function () {
    try {
      var sep = valOr('param-csv-sep', ',');
      var lines = getLines().filter(function (l) { return l.trim() !== ''; });
      if (!lines.length) return showToast('没有内容');
      var head = lines[0].split(sep);
      var rows = lines.slice(1).map(function (l) {
        var cells = l.split(sep); var o = {};
        head.forEach(function (h, i) { o[h.trim()] = (cells[i] !== undefined ? cells[i] : '').trim(); });
        return o;
      });
      applyInPlace(JSON.stringify(rows, null, 2), '✅ CSV → JSON 完成');
      showToast('✅ CSV → JSON 完成');
    } catch (e) { setOut('❌ 转换失败：' + e.message); }
  };
  window.txtJsonToCsv = function () {
    try {
      var sep = valOr('param-csv-sep', ',');
      var arr = JSON.parse(inEl.value);
      if (!Array.isArray(arr)) return setOut('❌ 顶层需要是数组对象');
      var keys = [];
      arr.forEach(function (o) { Object.keys(o || {}).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); }); });
      var out = [keys.join(sep)];
      arr.forEach(function (o) {
        out.push(keys.map(function (k) { var v = o[k]; return v === undefined || v === null ? '' : String(v); }).join(sep));
      });
      applyInPlace(out.join('\n'), '✅ JSON → CSV 完成');
      showToast('✅ JSON → CSV 完成');
    } catch (e) { setOut('❌ 转换失败：' + e.message); }
  };

  // --- 新增：换行符 / BOM（对输入区文本生效） ---
  window.txtCrlf2Lf = function () { applyInPlace(inEl.value.replace(/\r\n/g, '\n'), '已统一为 LF'); };
  window.txtLf2Crlf = function () { applyInPlace(inEl.value.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'), '已统一为 CRLF'); };
  window.txtAddBom = function () {
    if (inEl.value.charCodeAt(0) === 0xFEFF) return showToast('已有 BOM');
    applyInPlace('\uFEFF' + inEl.value, '已添加 BOM');
  };
  window.txtRemoveBom = function () {
    if (inEl.value.charCodeAt(0) !== 0xFEFF) return showToast('没有 BOM');
    applyInPlace(inEl.value.slice(1), '已去除 BOM');
  };

  // --- 新增：撤销（还原为本次会话中最后一次原地修改前的内容） ---
  window.txtUndo = function () {
    try {
      var prev = sessionStorage.getItem(STORE_KEY);
      if (prev === null || prev === undefined) return showToast('没有可撤销的操作');
      applyInPlace(prev, '已撤销，恢复为修改前内容');
    } catch (e) { showToast('撤销失败'); }
  };

  // --- 新增：参数区占位符插入 ---
  function insertAtCursor(id, text) {
    var el = document.getElementById(id);
    if (!el) return;
    var s = el.selectionStart || 0, e2 = el.selectionEnd || 0;
    el.value = el.value.slice(0, s) + text + el.value.slice(e2);
    el.focus();
    try { el.setSelectionRange(s + text.length, s + text.length); } catch (err) {}
  }
  window.txtInsertParam = function (token) { insertAtCursor('param-text', token); };

  document.addEventListener('DOMContentLoaded', function () {
    var btnParam = document.getElementById('btn-param-apply');
    if (btnParam) btnParam.addEventListener('click', function () {
      var tpl = valOr('param-text', '');
      if (!tpl) return showToast('请先填写模板');
      var d = new Date();
      var date = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      var n = 0;
      var out = getLines().map(function (l) {
        n++;
        return tpl.replace(/\{n\}/g, l).replace(/\{num\}/g, n).replace(/\{date\}/g, date);
      }).join('\n');
      applyInPlace(out, '参数已应用');
    });
    var btnUndo = document.getElementById('btn-undo-inline');
    if (btnUndo) btnUndo.addEventListener('click', function () { window.txtUndo(); });
  });

  updateStats(); // 初始统计

  // =====================================================================
  // ==================== 批量文件处理模式逻辑 ====================
  // =====================================================================

  var FORMAT_GROUPS = {
    "★ 常用格式合集（前100）": null,
    "网页 / 标记（14）": ["html", "htm", "xhtml", "css", "svg", "xml", "rss", "atom", "mathml", "webmanifest", "manifest", "hta", "mht", "url"],
    "编程语言（27）": ["js", "mjs", "cjs", "ts", "py", "pyw", "php", "java", "c", "h", "cpp", "hpp", "cc", "cs", "go", "rs", "rb", "swift", "kt", "kts", "scala", "dart", "lua", "pl", "pm", "r", "jl"],
    "配置 / 数据（18）": ["json", "jsonc", "json5", "ndjson", "yaml", "yml", "toml", "csv", "tsv", "ini", "cfg", "conf", "config", "env", "properties", "plist", "gitignore", "editorconfig"],
    "模板 / 前端 / 样式（24）": ["scss", "sass", "less", "stylus", "styl", "vue", "jsx", "tsx", "ejs", "hbs", "handlebars", "twig", "jade", "pug", "haml", "erb", "blade", "mustache", "liquid", "vue3", "svelte", "astro", "htm", "xht"],
    "其他工程文件（17）": ["sql", "graphql", "gql", "proto", "makefile", "dockerfile", "gitignore", "dockerignore", "map", "lock", "log", "txt", "md", "markdown", "rst", "tex", "bib"]
  };
  var ALL_EXTS = new Set();
  Object.values(FORMAT_GROUPS).forEach(function(exts) {
    if (exts) exts.forEach(function(e) { ALL_EXTS.add(e); });
  });

  var batchFiles = []; // 存 { file, path, ext, content, isChanged, newPath }
  var batchLog = document.getElementById('batch-log');
  var batchFooter = document.getElementById('batch-footer');
  var batchStats = document.getElementById('batch-stats');
  var btnDownloadZip = document.getElementById('btn-batch-download');
  var lastZipName = 'processed_files_' + Date.now() + '.zip';

  var dropZone = document.getElementById('batch-drop-zone');
  var fileInputDir = document.getElementById('batch-file-input');
  var fileInputMulti = document.getElementById('batch-file-input-multi');

  var batchGroup = document.getElementById('batch-group');
  var batchExt = document.getElementById('batch-ext');

  // 初始化格式下拉框
  Object.keys(FORMAT_GROUPS).forEach(function(k) {
    var opt = document.createElement('option'); opt.value = k; opt.textContent = k; batchGroup.appendChild(opt);
  });
  function updateBatchExtOptions() {
    var group = batchGroup.value; batchExt.innerHTML = '';
    if (FORMAT_GROUPS[group] === null) {
      batchExt.innerHTML = '<option value="all">（全部格式）</option>';
    } else {
      batchExt.innerHTML = '<option value="group">（本组全部）</option>';
      FORMAT_GROUPS[group].forEach(function(ext) {
        var opt = document.createElement('option'); opt.value = ext; opt.textContent = '.' + ext; batchExt.appendChild(opt);
      });
    }
  }
  batchGroup.addEventListener('change', updateBatchExtOptions);
  updateBatchExtOptions();

  function addLog(msg, type) {
    var div = document.createElement('div');
    div.className = 'log-' + (type || 'info');
    div.textContent = msg;
    batchLog.appendChild(div);
    batchLog.scrollTop = batchLog.scrollHeight;
  }

  function showFooter(name) {
    if (name) lastZipName = name;
    batchFooter.style.display = 'flex';
  }

  // 拖拽逻辑（保持原逻辑不变）
  dropZone.addEventListener('click', function(e) {
    if (e.target.tagName === 'INPUT') return;
    fileInputDir.click();
  });
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function(evt) {
    dropZone.addEventListener(evt, function(e) { e.preventDefault(); e.stopPropagation(); });
  });
  dropZone.addEventListener('dragover', function() { this.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', function() { this.classList.remove('dragover'); });
  dropZone.addEventListener('drop', function(e) {
    this.classList.remove('dragover');
    handleDrop(e);
  });

  fileInputDir.addEventListener('change', function(e) {
    if (e.target.files.length > 0) processBatchFiles(Array.from(e.target.files));
    this.value = '';
  });
  fileInputMulti.addEventListener('change', function(e) {
    if (e.target.files.length > 0) processBatchFiles(Array.from(e.target.files));
    this.value = '';
  });

  // ================= 拖拽与读取逻辑 =================
  async function handleDrop(e) {
    var items = e.dataTransfer.items;
    var files = [];

    if (items && items.length > 0) {
      var promises = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'file') {
          if (items[i].getAsFileSystemHandle) {
            try {
              var handlePromise = items[i].getAsFileSystemHandle();
              if (handlePromise) {
                promises.push(processHandle(handlePromise, files));
              }
            } catch(err) { console.warn('getAsFileSystemHandle error:', err); }
          } else if (items[i].webkitGetAsEntry) {
            try {
              var entry = items[i].webkitGetAsEntry();
              if (entry) promises.push(traverseFileTree(entry, files));
            } catch(err) { console.warn('webkitGetAsEntry error:', err); }
          }
        }
      }

      if (promises.length > 0) {
        batchLog.innerHTML = '<div class="log-info">正在读取文件，请稍候...</div>';
        await Promise.all(promises).catch(function(err){ console.warn('读取中断:', err); });
      }
    }

    if (files.length === 0 && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      files = Array.from(e.dataTransfer.files);
    }

    if (files.length > 0) {
      processBatchFiles(files);
    } else {
      showToast('未检测到有效文件或文件夹，请点击此处手动选择文件夹');
      if(batchLog) batchLog.innerHTML = '<div class="log-info">就绪...</div>';
    }
  }

  // 新版 FileSystemHandle 递归解析
  async function processHandle(handlePromise, files) {
    try {
      var handle = await handlePromise;
      if (!handle) return;
      if (handle.kind === 'file') {
        var f = await handle.getFile();
        f.customPath = handle.name;
        files.push(f);
      } else if (handle.kind === 'directory') {
        for await (var entry of handle.values()) {
          await processHandle(Promise.resolve(entry), files);
        }
      }
    } catch (err) { console.warn('processHandle error:', err); }
  }

  // 旧版 webkitGetAsEntry 递归解析
  function traverseFileTree(entry, files) {
    return new Promise(function(resolve) {
      try {
        if (entry.isFile) {
          entry.file(function(file) {
            file.customPath = entry.fullPath || file.name;
            files.push(file);
            resolve();
          }, function() { resolve(); });
        } else if (entry.isDirectory) {
          var reader = entry.createReader();
          var readEntries = function() {
            reader.readEntries(function(entries) {
              if (entries.length === 0) {
                resolve();
              } else {
                var promises = [];
                for (var i = 0; i < entries.length; i++) {
                  promises.push(traverseFileTree(entries[i], files));
                }
                Promise.all(promises).then(readEntries).catch(function() {
                  readEntries();
                });
              }
            }, function(err) { resolve(); });
          };
          readEntries();
        } else {
          resolve();
        }
      } catch (e) { resolve(); }
    });
  }

  function processBatchFiles(files) {
    var skipDirs = ['node_modules', '.git', '.svn', '__pycache__', 'dist', 'build', '.idea', '.vscode'];
    var validFiles = files.filter(function(f) {
      var p = (f.customPath || f.webkitRelativePath || f.name).toLowerCase();
      return !skipDirs.some(function(d) { return p.includes('/' + d + '/') || p.startsWith(d + '/'); });
    });

    if (validFiles.length === 0) return showToast('未找到有效文件');

    batchFiles = validFiles.map(function(f) {
      var path = f.customPath || f.webkitRelativePath || f.name;
      if (path.startsWith('/')) path = path.slice(1);
      return { file: f, path: path, ext: f.name.split('.').pop().toLowerCase(), content: null, isChanged: false, newPath: null };
    });

    var totalSize = batchFiles.reduce(function(acc, f) { return acc + f.file.size; }, 0);
    document.getElementById('batch-file-count').textContent = batchFiles.length;
    document.getElementById('batch-file-size').textContent = (totalSize / 1024 / 1024).toFixed(2);
    batchStats.style.display = 'flex';
    batchFooter.style.display = 'none';
    batchLog.innerHTML = '<div class="log-info">已加载 ' + batchFiles.length + ' 个文件，请配置上方操作后执行。</div>';
  }

  document.getElementById('btn-batch-clear').addEventListener('click', function() {
    batchFiles = [];
    batchStats.style.display = 'none';
    batchFooter.style.display = 'none';
    batchLog.innerHTML = '<div class="log-info">已清空</div>';
  });

  // 辅助：读文本（多编码兜底：UTF-8 → GBK，对应 Python read_text_auto）
  function decodeBytes(buf) {
    var u8 = new Uint8Array(buf);
    if (u8.length >= 3 && u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) {
      return { text: new TextDecoder('utf-8').decode(u8.subarray(3)), enc: 'utf-8-sig' };
    }
    try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(u8), enc: 'utf-8' }; } catch (e) {}
    try { return { text: new TextDecoder('gbk').decode(u8), enc: 'gbk' }; } catch (e) {}
    return { text: new TextDecoder('utf-8').decode(u8), enc: 'utf-8(忽略错误)' };
  }
  function readFileAsText(file) {
    return file.arrayBuffer().then(function(buf) { return decodeBytes(buf).text; });
  }
  function readFileAsTextInfo(file) {
    return file.arrayBuffer().then(function(buf) { return decodeBytes(buf); });
  }
  // 辅助：检测二进制（对应 Python is_binary_file）
  var BINARY_EXT = new Set(['jpg','jpeg','png','gif','webp','ico','bmp','tiff','psd','mp3','mp4','wav','avi','mov','flv','mkv','aac','ogg','zip','rar','7z','gz','tar','bz2','xz','tgz','exe','dll','so','dylib','bin','o','a','lib','msi','ttf','otf','woff','woff2','eot','db','sqlite','sqlite3','docx','xlsx','pptx','pdf','class','jar','apk','wasm','pyc','pyd']);
  function isBinaryFile(file) {
    if (BINARY_EXT.has((file.name.split('.').pop() || '').toLowerCase())) return Promise.resolve(true);
    return file.slice(0, 4096).arrayBuffer().then(function(buf) {
      var arr = new Uint8Array(buf);
      if (arr.indexOf(0) !== -1) return true;
      var nonprint = 0;
      for (var i = 0; i < arr.length; i++) { if (arr[i] < 7 || (arr[i] > 13 && arr[i] < 32)) nonprint++; }
      return arr.length > 0 && (nonprint / arr.length) > 0.30;
    });
  }

  // ---------- 格式匹配（对应 Python match_ext） ----------
  function matchExt(ext, group, sel, allExts) {
    if (sel === 'all') return allExts.has(ext) || ext === 'txt' || ext === 'md';
    if (sel === 'group') return true;
    return ext === sel;
  }
  function currentFilter() {
    var group = batchGroup.value;
    var sel = batchExt.value || 'all';
    var allExts = FORMAT_GROUPS[group] || ALL_EXTS;
    var skipMin = checked('batch-skip-min');
    return function(item) {
      if (skipMin && item.file.name.indexOf('.min.') !== -1) return false;
      if (group === '★ 常用格式合集（前100）') {
        if (sel !== 'all' && item.ext !== sel) return false;
        return true;
      }
      if (!matchExt(item.ext, group, sel, allExts || ALL_EXTS)) return false;
      return true;
    };
  }

  // ================= ① 批量替换内容 =================
  document.getElementById('btn-run-batch-replace').addEventListener('click', async function() {
    if (!batchFiles.length) return showToast('请先选择文件夹或文件');
    var find = document.getElementById('batch-find').value;
    var replace = document.getElementById('batch-replace').value;
    var useRegex = checked('batch-regex');
    var matchCase = checked('batch-case');
    var dryRun = checked('batch-dry');
    var makeBak = checked('batch-bak');
    var filt = currentFilter();

    if (!find) return showToast('请先填写原文本');

    batchLog.innerHTML = '';
    addLog('==== ' + (dryRun ? '干跑预览（不写入）' : '执行替换') + ' ====', 'info');
    var targets = batchFiles.filter(filt);
    var hitFiles = 0, totalHits = 0;

    for (var i = 0; i < targets.length; i++) {
      var item = targets[i];
      if (await isBinaryFile(item.file)) continue;
      var info = await readFileAsTextInfo(item.file);
      var text = info.text;
      var newText = text, hits = 0;
      if (useRegex) {
        try {
          var re = new RegExp(find, (matchCase ? 'g' : 'gi') + (find.indexOf('$') !== -1 ? '' : ''));
          hits = (text.match(new RegExp(find, matchCase ? 'g' : 'gi')) || []).length;
          newText = text.replace(re, replace);
        } catch (e) { addLog('正则错误：' + e.message, 'err'); continue; }
      } else {
        if (!matchCase) {
          var low = text.toLowerCase(), lf = find.toLowerCase();
          var idx = 0;
          while ((idx = low.indexOf(lf, idx)) !== -1) { hits++; idx += lf.length; }
          if (hits) newText = text.replace(new RegExp(escRegExp(find), 'gi'), function () { return replace; });
        } else {
          hits = text.split(find).length - 1;
          if (hits) newText = text.split(find).join(replace);
        }
      }
      if (hits) {
        hitFiles++; totalHits += hits;
        addLog('[' + hits + '处] ' + item.path, 'ok');
        if (!dryRun) {
          if (makeBak && item.bak === undefined) item.bak = text;
          item.content = newText; item.isChanged = true;
        }
      }
    }
    addLog('完成：' + hitFiles + ' 个文件，共 ' + totalHits + ' 处替换' + (dryRun ? '（预览模式，未写入）' : ''), hitFiles ? 'ok' : 'warn');
    if (!dryRun && hitFiles) showFooter('replaced_' + Date.now() + '.zip');
  });

  document.getElementById('btn-undo-replace').addEventListener('click', async function() {
    if (!batchFiles.length) return showToast('请先选择文件夹或文件');
    var cnt = 0;
    for (var i = 0; i < batchFiles.length; i++) {
      var item = batchFiles[i];
      if (item.bak !== undefined) {
        item.content = item.bak; item.isChanged = true; item.bak = undefined; cnt++;
      }
    }
    addLog('已用本次会话备份还原 ' + cnt + ' 个文件', 'ok');
    if (cnt) showFooter('restored_' + Date.now() + '.zip');
  });

  // ================= ② 批量重命名文件 =================
  document.getElementById('btn-run-batch-rename').addEventListener('click', async function() {
    if (!batchFiles.length) return showToast('请先选择文件夹或文件');
    var discard = checked('batch-discard');
    var find = document.getElementById('batch-find2').value;
    var repl = document.getElementById('batch-repl2').value;
    var prefix = document.getElementById('batch-prefix').value;
    var suffix = document.getElementById('batch-suffix').value;
    var extnew = document.getElementById('batch-extnew').value.trim();
    var startNum = parseInt(document.getElementById('batch-start').value) || 1;
    var numfmt = document.getElementById('batch-numfmt').value || "_{:03d}";
    var addNum = checked('batch-addnum');
    var caseMode = document.getElementById('batch-case2').value || 'keep';
    var contains = document.getElementById('batch-contains').value;
    var excludes = (document.getElementById('batch-exclude').value || '').split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean);
    var onlyExts = (document.getElementById('batch-exts').value || '').split(/[,，]/).map(function(s){return s.trim().toLowerCase().replace(/^\./,'');}).filter(Boolean);
    var d = new Date();
    var dateStr = d.getFullYear() + String(d.getMonth()+1).padStart(2,'0') + String(d.getDate()).padStart(2,'0');

    var list = batchFiles.filter(function(item) {
      var name = item.file.name;
      if (excludes.some(function(p) { return name === p || (p.indexOf('*') !== -1 && new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*') + '$').test(name)); })) return false;
      if (onlyExts.length && onlyExts.indexOf(item.ext) === -1) return false;
      if (contains && name.indexOf(contains) === -1) return false;
      return true;
    });

    batchLog.innerHTML = '';
    addLog('正在预览重命名...', 'info');
    var used = new Set(), seq = 0;
    list.forEach(function(item) {
      var name = item.file.name;
      var dot = name.lastIndexOf('.');
      var stem = dot > 0 ? name.substring(0, dot) : name;
      var origExt = dot > 0 ? name.substring(dot + 1) : '';
      var numStr = String(startNum + seq);
      var m = numfmt.match(/\{:0(\d+)d\}/);
      if (m) numStr = numfmt.replace(m[0], String(startNum + seq).padStart(parseInt(m[1]), '0'));

      if (discard) stem = '';
      else if (find) stem = stem.split(find).join(repl);
      else if (repl) stem = repl;

      stem = prefix + stem + suffix;
      if (addNum && numfmt.indexOf('{num}') === -1 && numfmt.indexOf('{:0') === -1) stem = stem + numStr;
      stem = stem.replace(/\{n\}/g, discard ? '' : (dot > 0 ? name.substring(0, dot) : name))
                 .replace(/\{ext\}/g, origExt)
                 .replace(/\{num\}/g, numStr)
                 .replace(/\{date\}/g, dateStr);
      if (caseMode === 'lower') stem = stem.toLowerCase();
      else if (caseMode === 'upper') stem = stem.toUpperCase();
      else if (caseMode === 'title') stem = stem.charAt(0).toUpperCase() + stem.slice(1);
      stem = stem.replace(/[\\/:*?"<>|]/g, '_').trim();
      if (!stem) stem = (addNum ? 'file' + numStr : 'file');

      var finalExt = extnew ? extnew.replace(/^\./, '') : origExt;
      var finalName = stem + (finalExt ? '.' + finalExt : '');
      var cand = finalName, k = 1;
      while (used.has(cand)) { cand = stem + '_' + (k++) + (finalExt ? '.' + finalExt : ''); }
      used.add(cand);

      var dir = item.path.substring(0, item.path.lastIndexOf('/') + 1);
      var newPath = dir + cand;
      if (newPath !== item.path) {
        item.newPath = newPath;
        addLog(item.path + '  →  ' + newPath, 'ok');
      } else {
        item.newPath = null;
      }
      seq++;
    });
    addLog(seq ? ('预览完成。共涉及 ' + seq + ' 个文件，请点击底部导出。') : '没有文件需要重命名。', seq ? 'info' : 'warn');
    if (seq) showFooter('renamed_' + Date.now() + '.zip');
  });

  // ================= ④-A 编码转换 / 换行符 / BOM =================
  document.getElementById('btn-run-encoding').addEventListener('click', async function() {
    if (!batchFiles.length) return showToast('请先选择文件夹或文件');
    var targetEnc = document.getElementById('enc-target').value;
    var newlineMode = document.getElementById('enc-newline').value;
    var bomMode = document.getElementById('enc-bom').value;
    var filt = currentFilter();
    var targets = batchFiles.filter(filt);
    batchLog.innerHTML = '';
    addLog('正在转换编码...', 'info');
    var cnt = 0;
    for (var i = 0; i < targets.length; i++) {
      var item = targets[i];
      if (await isBinaryFile(item.file)) continue;
      var info = await readFileAsTextInfo(item.file);
      var text = info.text;
      if (newlineMode === 'lf') text = text.replace(/\r\n/g, '\n');
      else if (newlineMode === 'crlf') text = text.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
      if (bomMode === 'add' && text.charCodeAt(0) !== 0xFEFF) text = '\uFEFF' + text;
      else if (bomMode === 'remove' && text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
      var label = targetEnc === 'utf-8' ? 'text/plain;charset=UTF-8' : 'text/plain;charset=GBK';
      item.blob = new Blob([text], { type: label });
      item.encLabel = targetEnc;
      item.isChanged = true; item.content = null;
      addLog(item.path + '  →  ' + targetEnc.toUpperCase() + '（原编码 ' + info.enc + '）', 'ok');
      cnt++;
    }
    addLog('完成：' + cnt + ' 个文件', cnt ? 'ok' : 'warn');
    if (cnt) showFooter('encoded_' + Date.now() + '.zip');
  });

  // ================= ④-B 合并文本文件 =================
  document.getElementById('btn-run-merge').addEventListener('click', async function() {
    if (!batchFiles.length) return showToast('请先选择文件夹或文件');
    var exts = (document.getElementById('merge-exts').value || '').split(/[,，]/).map(function(s){return s.trim().toLowerCase().replace(/^\./,'');}).filter(Boolean);
    var withHeader = checked('merge-header');
    var horizontal = checked('merge-horizontal');
    var hSpace = checked('merge-hspace');
    var vBlank = checked('merge-vblank');
    var candidates = batchFiles.filter(function(item) {
      if (exts.length && exts.indexOf(item.ext) === -1) return false;
      return true;
    }).sort(function(a, b) { return a.path.localeCompare(b.path); });

    batchLog.innerHTML = '';
    addLog('正在合并...', 'info');
    var parts = [], cnt = 0;
    for (var i = 0; i < candidates.length; i++) {
      var item = candidates[i];
      if (await isBinaryFile(item.file)) continue;
      var text = (await readFileAsText(item.file)).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      if (horizontal) {
        var joined = text.split('\n').map(function(l){return l.trim();}).filter(Boolean).join(hSpace ? ' ' : '');
        parts.push((withHeader ? '===== ' + item.file.name + ' =====' + (hSpace ? ' ' : '') : '') + joined);
      } else {
        var body = text.replace(/\n+$/, '');
        var seg = (withHeader ? '===== ' + item.file.name + ' =====\n' : '') + body;
        parts.push(seg);
      }
      cnt++;
    }
    var outText = horizontal ? parts.join(hSpace ? ' ' : '') : parts.join(vBlank ? '\n\n' : '\n');
    var mode = (withHeader ? '含文件头 ' : '无文件头 ') + (horizontal ? (hSpace ? '横向·空格分隔' : '横向·直接相连') : (vBlank ? '纵向·文件间空行' : '纵向·无空行'));
    mergeResult = outText;
    addLog('已合并 ' + cnt + ' 个文件 → ' + (document.getElementById('merge-name').value || 'merged.txt') + '（' + mode + '）', 'ok');
    if (cnt) showFooter('merge_' + Date.now() + '.zip');
  });
  var mergeResult = null;

  // ================= 导出 ZIP（保持原打包逻辑，支持 rename/编码/合并产物） =================
  btnDownloadZip.addEventListener('click', async function() {
    if (typeof JSZip === 'undefined') return showToast('JSZip 未加载');

    this.disabled = true;
    this.textContent = '⏳ 正在打包...';

    var zip = new JSZip();

    if (mergeResult !== null) {
      var mname = (document.getElementById('merge-name').value || 'merged.txt').replace(/[\\/:*?"<>|]/g, '_');
      zip.file(mname, mergeResult);
      mergeResult = null;
    } else {
      for (var i = 0; i < batchFiles.length; i++) {
        var item = batchFiles[i];
        var finalPath = item.newPath || item.path;
        if (item.blob) {
          zip.file(finalPath, item.blob);
        } else if (item.isChanged && item.content !== null) {
          zip.file(finalPath, item.content);
        } else {
          zip.file(finalPath, item.file);
        }
      }
    }

    try {
      var content = await zip.generateAsync({ type: 'blob' });
      if (window.saveAs) {
        window.saveAs(content, lastZipName || ('processed_files_' + Date.now() + '.zip'));
      } else {
        var url = URL.createObjectURL(content);
        var a = document.createElement('a');
        a.href = url; a.download = lastZipName || 'processed_files.zip';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      showToast('打包下载成功！');
      batchFooter.style.display = 'none';
    } catch(e) {
      showToast('打包失败: ' + e.message);
    } finally {
      this.disabled = false;
      this.textContent = '📦 打包下载处理后的文件 (ZIP)';
    }
  });

  // ================= ③ 拆分 / 目录树 / 模板：走同一套 ZIP 下载 =================
  async function downloadTextAsZip(text, zipName, innerName) {
    if (typeof JSZip === 'undefined') {
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      if (window.saveAs) return window.saveAs(blob, innerName);
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = innerName;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
      return;
    }
    var zip = new JSZip();
    zip.file(innerName, text);
    var content = await zip.generateAsync({ type: 'blob' });
    if (window.saveAs) window.saveAs(content, zipName);
    else {
      var u = URL.createObjectURL(content);
      var el = document.createElement('a'); el.href = u; el.download = zipName;
      document.body.appendChild(el); el.click(); document.body.removeChild(el); URL.revokeObjectURL(u);
    }
    showToast('已导出 ZIP');
  }
  function pickFilesForSingle() {
    var exts = (document.getElementById('param-exts').value || '').split(/[,，]/).map(function(s){return s.trim().toLowerCase().replace(/^\./,'');}).filter(Boolean);
    if (!batchFiles.length) return null;
    return batchFiles.filter(function(item) { return !exts.length || exts.indexOf(item.ext) !== -1; })
                     .sort(function(a, b) { return a.path.localeCompare(b.path); });
  }
  window.txtSplitLines = async function () {
    var n = parseInt(valOr('param-n', '100'), 10) || 100;
    var list = pickFilesForSingle();
    if (!list || !list.length) return showToast('请先在 ④ 批量文件处理 选择文件夹');
    if (typeof JSZip === 'undefined') return showToast('JSZip 未加载');
    var zip = new JSZip();
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      if (await isBinaryFile(list[i].file)) continue;
      var lines = (await readFileAsText(list[i].file)).replace(/\r\n/g, '\n').split('\n');
      var base = list[i].file.name.replace(/\.[^.]+$/, '');
      for (var p = 0; p * n < lines.length; p++) {
        zip.file(base + '/part_' + (p + 1) + '.txt', lines.slice(p * n, (p + 1) * n).join('\n'));
        total++;
      }
    }
    var content = await zip.generateAsync({ type: 'blob' });
    if (window.saveAs) window.saveAs(content, 'split_' + Date.now() + '.zip');
    showToast('已拆分 ' + total + ' 个分片');
  };
  window.txtExportTree = function () {
    if (!batchFiles.length) return showToast('请先在 ④ 批量文件处理 选择文件夹');
    var tree = {};
    batchFiles.forEach(function(item) {
      var parts = item.path.split('/'); var cur = tree;
      parts.forEach(function(p, i) {
        if (i === parts.length - 1) { cur[p] = null; }
        else { cur[p] = cur[p] || {}; cur = cur[p]; }
      });
    });
    var lines = [];
    (function walk(node, prefix) {
      var keys = Object.keys(node);
      keys.forEach(function(k, i) {
        var last = i === keys.length - 1;
        lines.push(prefix + (last ? '└─ ' : '├─ ') + k);
        if (node[k]) walk(node[k], prefix + (last ? '   ' : '│  '));
      });
    })(tree, '');
    setOut(lines.join('\n'));
    downloadTextAsZip(lines.join('\n'), 'dir_tree_' + Date.now() + '.zip', '目录树.txt');
  };
  window.txtTemplateBatch = async function () {
    var tpl = valOr('param-tpl', '');
    if (!tpl) return showToast('请先填写模板内容（用 {{name}} 占位）');
    var list = pickFilesForSingle();
    if (!list || !list.length) return showToast('请先在 ④ 批量文件处理 选择文件夹');
    if (typeof JSZip === 'undefined') return showToast('JSZip 未加载');
    var zip = new JSZip(); var cnt = 0;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var body = await readFileAsText(item.file);
      var out = tpl.replace(/\{\{name\}\}/g, item.file.name.replace(/\.[^.]+$/, ''))
                   .replace(/\{\{ext\}\}/g, item.ext)
                   .replace(/\{\{path\}\}/g, item.path)
                   .replace(/\{\{content\}\}/g, body);
      zip.file('tpl_' + item.file.name.replace(/\.[^.]+$/, '') + '.' + (valOr('param-tplext', 'txt')), out);
      cnt++;
    }
    var content = await zip.generateAsync({ type: 'blob' });
    if (window.saveAs) window.saveAs(content, 'template_' + Date.now() + '.zip');
    showToast('已生成 ' + cnt + ' 个文件');
  };

  // ================= ④-C 文本对比（diff.min.js，零新增依赖） =================
  var diffTextA = document.getElementById('diff-text-a');
  var diffTextB = document.getElementById('diff-text-b');
  var diffResult = document.getElementById('diff-result');
  var diffLogEl = document.getElementById('diff-log');
  var diffSimEl = document.getElementById('diff-sim');
  var diffLastChanges = null;   // 最近一次 diff 的 changes（用于导出/写入③）
  var diffLastNameB = 'B.txt';

  function diffHasLib() { return typeof Diff !== 'undefined' && Diff && typeof Diff.diffLines === 'function'; }

  function diffAddLog(msg, type) {
    if (!diffLogEl) return;
    var span = document.createElement('span');
    span.className = type ? ('log-' + type) : 'log-info';
    span.textContent = msg + '\n';
    diffLogEl.appendChild(span);
    diffLogEl.scrollTop = diffLogEl.scrollHeight;
  }
  function diffUpdateStat(id, str) {
    var el = document.getElementById(id);
    if (!el) return;
    var lines = str ? str.split('\n').length : 0;
    el.textContent = str.length + ' 字 / ' + lines + ' 行';
  }
  if (diffTextA) diffTextA.addEventListener('input', function () { diffUpdateStat('diff-stat-a', diffTextA.value); scheduleDiffLive(); });
  if (diffTextB) diffTextB.addEventListener('input', function () { diffUpdateStat('diff-stat-b', diffTextB.value); scheduleDiffLive(); });

  // 简易兜底 diff（diff.min.js 未加载时使用）：返回 [{value, added, removed}]
  function fallbackDiff(a, b, byLine) {
    if (byLine) {
      var A = a.split('\n'), B = b.split('\n'), out = [], i, j;
      var map = {};
      for (j = 0; j < B.length; j++) map[B[j]] = (map[B[j]] || 0) + 1;
      for (i = 0; i < A.length; i++) {
        if (map[A[i]]) { map[A[i]]--; out.push({ value: A[i] + '\n', ctx: true }); }
        else out.push({ value: A[i] + '\n', removed: true });
      }
      var seen = {};
      for (i = 0; i < A.length; i++) { if (!seen[A[i]]) { seen[A[i]] = (A.filter(function(x){return x===A[i];}).length); } }
      var emitted = {};
      for (j = 0; j < B.length; j++) {
        var cntA = (seen[B[j]] || 0), used = emitted[B[j]] || 0;
        if (used >= cntA) out.push({ value: B[j] + '\n', added: true });
        emitted[B[j]] = used + 1;
      }
      return out;
    }
    return [{ value: a, removed: true }, { value: b, added: true }];
  }

  function granOpts() {
    var byLine = document.querySelector('input[name="diff-gran"]:checked');
    byLine = byLine ? byLine.value === 'line' : true;
    return {
      byLine: byLine,
      ignoreWs: !!(document.getElementById('diff-ignore-ws') && document.getElementById('diff-ignore-ws').checked),
      ignoreCase: !!(document.getElementById('diff-ignore-case') && document.getElementById('diff-ignore-case').checked)
    };
  }
  function normText(s, o) {
    if (o.ignoreCase) s = s.toLowerCase();
    if (o.ignoreWs) s = s.replace(/[ \t]+/g, '').replace(/\r/g, '');
    return s;
  }

  // 计算相似度：相同部分字符数 / 总字符数（等价于 difflib SequenceMatcher.ratio 思路）
  function computeSimilarity(changes) {
    var same = 0, total = 0;
    changes.forEach(function (c) {
      var len = (c.value || '').length;
      if (c.added || c.removed) total += len;
      else { same += len; total += len; }
    });
    if (total === 0) return 1;
    return same / total;
  }

  function runDiff() {
    if (!diffTextA || !diffTextB) return;
    var a = diffTextA.value, b = diffTextB.value;
    if (!a && !b) { showToast('请先填写两段文本或选择文件'); return; }
    var o = granOpts();
    var na = normText(a, o), nb = normText(b, o);
    var changes;
    if (diffHasLib()) {
      changes = o.byLine ? Diff.diffLines(na, nb) : Diff.diffChars(na, nb);
    } else {
      changes = fallbackDiff(na, nb, o.byLine);
      diffAddLog('diff.min.js 未加载，已使用内置兜底算法', 'warn');
    }
    diffLastChanges = changes;
    diffLastNameB = (document.getElementById('diff-file-b').value || 'B.txt').split(/[\\/]/).pop() || 'B.txt';
    var sim = computeSimilarity(changes);
    if (diffSimEl) diffSimEl.textContent = (sim * 100).toFixed(2) + '%';
    renderDiffResult(changes, o.byLine);
    highlightEditors(changes, o.byLine);
    diffAddLog('文本对比完成：相似度 ' + (sim * 100).toFixed(2) + '%（' + (o.byLine ? '按行' : '按字符') + '）', 'ok');
    showToast('对比完成，相似度 ' + (sim * 100).toFixed(2) + '%');
  }

  // 结果区：统一差异风格，绿=新增 / 红=删除 / 橙=改动标记
  function renderDiffResult(changes, byLine) {
    if (!diffResult) return;
    diffResult.innerHTML = '';
    var shown = 0;
    changes.forEach(function (c) {
      var val = c.value || '';
      if (byLine) val = val.replace(/\n$/, '');
      if (!val && !c.added && !c.removed) return;
      var span = document.createElement('span');
      if (c.added) { span.className = 'diff-add'; span.textContent = (c.removed ? '' : '+') + val; }
      else if (c.removed) { span.className = 'diff-del'; span.textContent = '-' + val; }
      else { span.className = 'diff-ctx'; span.textContent = ' ' + val; }
      diffResult.appendChild(span);
      diffResult.appendChild(document.createTextNode('\n'));
      shown++;
      if (shown > 2000) return; // 防爆量
    });
    diffResult.scrollTop = 0;
  }

  // 双编辑框行内高亮：把差异投影到 textarea 背后的高亮层
  // 文本1(A) 中仅在 A 出现的片段标红(删除)，文本2(B) 中仅在 B 出现的片段标绿(新增)
  function escapeHtml(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n$/, ''); }
  function highlightEditors(changes, byLine) {
    var hlA = document.getElementById('diff-hl-a');
    var hlB = document.getElementById('diff-hl-b');
    if (!hlA || !hlB) return;
    var bufA = [], bufB = [];
    (changes || []).forEach(function (c) {
      var raw = c.value || '';
      var seg = escapeHtml(raw);
      var tail = /\n$/.test(raw) ? '\n' : '';
      if (c.removed && c.added) {           // 改动：A 红、B 绿
        bufA.push('<span class="hl-del">' + seg + '</span>' + tail);
        bufB.push('<span class="hl-add">' + seg + '</span>' + tail);
      } else if (c.removed) {               // 仅 A 有的删除行
        bufA.push('<span class="hl-del">' + seg + '</span>' + tail);
      } else if (c.added) {                 // 仅 B 有的新增行
        bufB.push('<span class="hl-add">' + seg + '</span>' + tail);
      } else {                              // 相同内容两边都显示
        bufA.push(seg + tail);
        bufB.push(seg + tail);
      }
    });
    hlA.innerHTML = bufA.join('') + (bufA.join('').slice(-1) === '\n' ? ' ' : '');
    hlB.innerHTML = bufB.join('') + (bufB.join('').slice(-1) === '\n' ? ' ' : '');
    hlA.scrollTop = 0; hlB.scrollTop = 0;
  }
  // 编辑框滚动时同步高亮层，保证底色与文字对齐
  function syncHighlight(which) {
    var ta = document.getElementById('diff-text-' + which);
    var hl = document.getElementById('diff-hl-' + which);
    if (!ta || !hl) return;
    ta.addEventListener('scroll', function () { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
  }
  syncHighlight('a'); syncHighlight('b');

  // 实时高亮：输入即刷新编辑框内红/绿底色与相似度（防抖 200ms），行为与“对比与视图”一致
  var diffLiveTimer = null;
  function runDiffLive() {
    if (!diffTextA || !diffTextB) return;
    var a = diffTextA.value, b = diffTextB.value;
    if (!a && !b) {
      if (diffSimEl) diffSimEl.textContent = '—';
      return;
    }
    var o = granOpts();
    var na = normText(a, o), nb = normText(b, o);
    var changes;
    if (diffHasLib()) {
      changes = o.byLine ? Diff.diffLines(na, nb) : Diff.diffChars(na, nb);
    } else {
      changes = fallbackDiff(na, nb, o.byLine);
    }
    diffLastChanges = changes;
    var sim = computeSimilarity(changes);
    if (diffSimEl) diffSimEl.textContent = (sim * 100).toFixed(2) + '%';
    highlightEditors(changes, o.byLine);
    renderDiffResult(changes, o.byLine);
  }
  function scheduleDiffLive() {
    clearTimeout(diffLiveTimer);
    diffLiveTimer = setTimeout(runDiffLive, 200);
  }
  // 选项变化即时重算（仅在已有内容时）
  ['diff-ignore-ws', 'diff-ignore-case'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function () { if (diffTextA && diffTextA.value) runDiffLive(); });
  });
  document.querySelectorAll('input[name="diff-gran"]').forEach(function (r) {
    r.addEventListener('change', function () { if (diffTextA && diffTextA.value) runDiffLive(); });
  });

  function buildUnifiedPatch() {
    var a = diffTextA.value, b = diffTextB.value;
    var nameA = (document.getElementById('diff-file-a').value || 'A.txt').split(/[\\/]/).pop() || 'A.txt';
    var nameB = diffLastNameB || 'B.txt';
    if (diffHasLib() && Diff.createTwoFilesPatch) {
      return Diff.createTwoFilesPatch(nameA, nameB, a, b, '', '');
    }
    // 兜底：手工拼统一差异
    var lines = ['--- ' + nameA, '+++ ' + nameB, '@@ @@'];
    (diffLastChanges || []).forEach(function (c) {
      var val = (c.value || '').replace(/\n$/, '');
      if (c.added) lines.push('+' + val);
      else if (c.removed) lines.push('-' + val);
      else lines.push(' ' + val);
    });
    return lines.join('\n');
  }

  function buildSideBySideHtml() {
    var changes = diffLastChanges || [];
    var rows = [], aBuf = [], bBuf = [];
    function flush() {
      if (aBuf.length || bBuf.length) {
        rows.push('<tr><td class="l"><pre>' + aBuf.join('') + '</pre></td><td class="r"><pre>' + bBuf.join('') + '</pre></td></tr>');
        aBuf = []; bBuf = [];
      }
    }
    changes.forEach(function (c) {
      var val = c.value || '';
      var esc = val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (c.removed) { flush(); rows.push('<tr><td class="l del"><pre>' + esc + '</pre></td><td class="r"></td></tr>'); }
      else if (c.added) { flush(); rows.push('<tr><td class="l"></td><td class="r add"><pre>' + esc + '</pre></td></tr>'); }
      else { aBuf.push(esc); bBuf.push(esc); }
    });
    flush();
    return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>文本对比</title>' +
      '<style>body{font-family:Consolas,monospace;background:#1e2430;color:#c7d0e0;padding:16px;}' +
      'table{border-collapse:collapse;width:100%;}td{width:50%;vertical-align:top;border:1px solid #333;padding:4px 8px;white-space:pre-wrap;}' +
      'pre{margin:0;font:inherit;}.add{background:rgba(31,170,107,.18);color:#1faa6b;}.del{background:rgba(217,75,75,.18);color:#d94b4b;}' +
      'h2{color:#8a94a6;}</style></head><body><h2>文本对比（相似度 ' + (diffSimEl ? diffSimEl.textContent : '—') + '）</h2>' +
      '<table>' + rows.join('') + '</table></body></html>';
  }

  function downloadBlob(content, filename, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    if (window.saveAs) return window.saveAs(blob, filename);
    var url = URL.createObjectURL(blob);
    var el = document.createElement('a'); el.href = url; el.download = filename;
    document.body.appendChild(el); el.click(); document.body.removeChild(el); URL.revokeObjectURL(url);
  }

  function exportDiffTxt() {
    if (!diffLastChanges) { showToast('请先执行对比'); return; }
    downloadBlob(buildUnifiedPatch(), 'diff_' + Date.now() + '.txt');
    diffAddLog('已导出对比报告 TXT', 'ok');
  }
  async function exportDiffHtml() {
    if (!diffLastChanges) { showToast('请先执行对比'); return; }
    var html = buildSideBySideHtml();
    // 沿用打包下载：优先走 ZIP，无 JSZip 时直接下载 HTML
    if (typeof JSZip !== 'undefined') {
      var zip = new JSZip();
      zip.file('diff_' + Date.now() + '.html', html);
      var content = await zip.generateAsync({ type: 'blob' });
      if (window.saveAs) window.saveAs(content, 'diff_' + Date.now() + '.zip');
      else {
        var u = URL.createObjectURL(content); var el = document.createElement('a');
        el.href = u; el.download = 'diff_' + Date.now() + '.zip'; document.body.appendChild(el); el.click(); document.body.removeChild(el); URL.revokeObjectURL(u);
      }
    } else {
      downloadBlob(html, 'diff_' + Date.now() + '.html', 'text/html;charset=utf-8');
    }
    diffAddLog('已导出并排 HTML', 'ok');
  }

  function pickDiffFile(which) {
    var input = document.getElementById(which === 'a' ? 'diff-input-a' : 'diff-input-b');
    if (input) input.click();
  }
  function bindDiffPick(btnId, inputId, pathId, textId, statId) {
    var btn = document.getElementById(btnId);
    var input = document.getElementById(inputId);
    if (!btn || !input) return;
    btn.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var pathEl = document.getElementById(pathId);
      if (pathEl) pathEl.value = f.name;
      if (f.size > 20 * 1024 * 1024) { showToast('文件过大 (限 20MB)'); return; }
      readFileAsText(f).then(function (txt) {
        var ta = document.getElementById(textId);
        if (ta) ta.value = txt.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        diffUpdateStat(statId, ta ? ta.value : '');
        diffAddLog('已载入 ' + (which(pathId)) + '：' + f.name, 'ok');
      })['catch'](function () { diffAddLog('无法读取文件：' + f.name, 'err'); });
      this.value = '';
    });
  }
  function which(pathId) { return pathId === 'diff-file-a' ? 'A' : 'B'; }
  bindDiffPick('btn-diff-pick-a', 'diff-input-a', 'diff-file-a', 'diff-text-a', 'diff-stat-a');
  bindDiffPick('btn-diff-pick-b', 'diff-input-b', 'diff-file-b', 'diff-text-b', 'diff-stat-b');

  var btnRunDiff = document.getElementById('btn-run-diff');
  if (btnRunDiff) btnRunDiff.addEventListener('click', runDiff);
  var btnDiffTxt = document.getElementById('btn-diff-export-txt');
  if (btnDiffTxt) btnDiffTxt.addEventListener('click', exportDiffTxt);
  var btnDiffHtml = document.getElementById('btn-diff-export-html');
  if (btnDiffHtml) btnDiffHtml.addEventListener('click', exportDiffHtml);
  var btnDiffClear = document.getElementById('btn-diff-clear');
  if (btnDiffClear) btnDiffClear.addEventListener('click', function () {
    if (diffTextA) diffTextA.value = '';
    if (diffTextB) diffTextB.value = '';
    document.getElementById('diff-file-a').value = '';
    document.getElementById('diff-file-b').value = '';
    if (diffResult) diffResult.innerHTML = '';
    if (diffLogEl) diffLogEl.innerHTML = '';
    if (document.getElementById('diff-hl-a')) document.getElementById('diff-hl-a').innerHTML = '';
    if (document.getElementById('diff-hl-b')) document.getElementById('diff-hl-b').innerHTML = '';
    if (diffSimEl) diffSimEl.textContent = '—';
    diffUpdateStat('diff-stat-a', ''); diffUpdateStat('diff-stat-b', '');
    diffLastChanges = null;
    showToast('已清空');
  });

})();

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

  // 撤销栈（原地修改用）
  var undoStack = [];
  function pushUndo() { if (inEl) undoStack.push(inEl.value); if (undoStack.length > 50) undoStack.shift(); }

  // 弹窗相关
  var modal = document.getElementById('tt-modal');
  var modalTitle = document.getElementById('tt-modal-title');
  var modalBody = document.getElementById('tt-modal-body');
  var modalConfirm = document.getElementById('tt-modal-confirm');

  window.closeModal = function () { modal.style.display = 'none'; };

  function showModal(title, fields, callback) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    fields.forEach(function (f) {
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
    modalConfirm.onclick = function () {
      var result = {};
      fields.forEach(function (f) { result[f.id] = document.getElementById('tt-modal-input-' + f.id).value; });
      modal.style.display = 'none';
      if (callback) callback(result);
    };
    modal.style.display = 'flex';
    setTimeout(function () { var firstInput = modalBody.querySelector('input'); if (firstInput) firstInput.focus(); }, 50);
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

  // ================= 依赖兜底 =================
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
  function countBy(arr) { var m = {}; arr.forEach(function (k) { m[k] = (m[k] || 0) + 1; }); return m; }

  // --- 单文本功能集 ---
  window.txtDedupe = function () { pushUndo(); setOut(Array.from(new Set(getLines())).join('\n')); showToast('已去重'); };
  window.txtSort = function (type) {
    pushUndo();
    var lines = getLines();
    if (type === 'len') lines.sort(function (a, b) { return a.length - b.length; });
    else {
      var options = { numeric: true, sensitivity: 'base' };
      if (type === 'asc') lines.sort(function (a, b) { return a.localeCompare(b, undefined, options); });
      else lines.sort(function (a, b) { return b.localeCompare(a, undefined, options); });
    }
    setOut(lines.join('\n')); showToast('排序完成');
  };
  window.txtShuffle = function () {
    pushUndo();
    var lines = getLines();
    for (var i = lines.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = lines[i]; lines[i] = lines[j]; lines[j] = t; }
    setOut(lines.join('\n')); showToast('已随机打乱');
  };
  window.txtLineNumber = function () { pushUndo(); setOut(getLines().map(function (l, i) { return (i + 1) + '. ' + l; }).join('\n')); showToast('已添加行号'); };
  window.txtRemoveEmpty = function () { pushUndo(); setOut(getLines().filter(function (l) { return l.trim() !== ''; }).join('\n')); showToast('已去除空行'); };
  window.txtKeepEmpty = function () { pushUndo(); setOut(getLines().map(function (l) { return l.trim() === '' ? '' : l; }).join('\n')); showToast('已保留空行（去空白内容）'); };
  window.txtMergeLines = function () { pushUndo(); setOut(getLines().map(function (l) { return l.trim(); }).filter(Boolean).join(' ')); showToast('已合并为一行'); };
  window.txtMergeOneLine = function () { pushUndo(); setOut(inEl.value.replace(/\r\n/g, '\n').replace(/\n/g, '')); showToast('已合并为单行（去全部换行）'); };
  window.txtReverseLines = function () { pushUndo(); setOut(getLines().reverse().join('\n')); showToast('行顺序已反转'); };
  window.txtReverseChar = function () { pushUndo(); setOut(inEl.value.split('').reverse().join('')); showToast('字符已反转'); };
  window.txtQuoteLines = function () { pushUndo(); setOut(getLines().map(function (l) { return l ? '"' + l + '"' : '""'; }).join('\n')); showToast('已添加双引号'); };
  window.txtUnquoteLines = function () { pushUndo(); setOut(getLines().map(function (l) { return l.replace(/^["']|["']$/g, ''); }).join('\n')); showToast('已去双引号'); };

  window.txtCase = function (type) {
    pushUndo();
    var str = inEl.value;
    if (type === 'upper') str = str.toUpperCase();
    else if (type === 'lower') str = str.toLowerCase();
    else if (type === 'title') str = str.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    else if (type === 'toggle') str = str.replace(/[a-zA-Z]/g, function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); });
    setOut(str);
  };
  window.txtReverse = function () { pushUndo(); setOut(inEl.value.split('').reverse().join('')); };
  window.txtFullHalf = function (type) {
    pushUndo();
    var str = inEl.value;
    if (type === 'half') str = str.replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, ' ');
    else str = str.replace(/[\u0021-\u007E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) + 0xFEE0); }).replace(/ /g, '\u3000');
    setOut(str); showToast(type === 'half' ? '已全转半' : '已半转全');
  };
  window.txtNaming = function (type) {
    pushUndo();
    setOut(getLines().map(function (l) {
      var trimmed = l.trim(); if (!trimmed) return l;
      if (type === 'camel') return camelCaseStr(trimmed);
      if (type === 'snake') return snakeCaseStr(trimmed);
      if (type === 'kebab') return kebabCaseStr(trimmed);
      return l;
    }).join('\n')); showToast('命名转换完成');
  };

  window.txtTrim = function () { pushUndo(); setOut(getLines().map(function (l) { return l.trim(); }).join('\n')); showToast('已去首尾空格'); };
  window.txtRemoveAllSpaces = function () { pushUndo(); setOut(inEl.value.replace(/\s+/g, '')); showToast('已去所有空格'); };
  window.txtMergeSpaces = function () { pushUndo(); setOut(inEl.value.replace(/[ \t]+/g, ' ')); showToast('已合并连续空格'); };
  window.txtRemoveHtml = function () {
    pushUndo();
    var text = inEl.value;
    if (hasHe()) text = he.decode(text);
    setOut(text.replace(/<[^>]+>/g, '')); showToast('已去HTML标签并解码实体');
  };
  window.txtRemovePunctuation = function () { pushUndo(); setOut(inEl.value.replace(/[\u3000-\u303F\uFF00-\uFFEF\s~!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/g, '')); showToast('已去标点符号'); };

  window.txtFilterLines = function () {
    showModal('关键词过滤', [{ id: 'keyword', label: '要匹配的关键词', placeholder: '例如: error' }, { id: 'action', label: '操作 (1=保留, 0=删除)', value: '1' }], function (res) {
      pushUndo();
      var keyword = res.keyword, keep = res.action !== '0';
      if (!keyword) return setOut(inEl.value);
      setOut(getLines().filter(function (l) { return (l.indexOf(keyword) !== -1) === keep; }).join('\n')); showToast('过滤完成');
    });
  };
  window.txtFilterByLength = function () {
    showModal('按行长度过滤', [{ id: 'min', label: '最小长度', value: '0', type: 'number' }, { id: 'max', label: '最大长度', value: '9999', type: 'number' }], function (res) {
      pushUndo();
      var min = parseInt(res.min) || 0, max = parseInt(res.max) || 9999;
      setOut(getLines().filter(function (l) { return l.length >= min && l.length <= max; }).join('\n')); showToast('过滤完成');
    });
  };
  window.txtExtractColumn = function () {
    showModal('提取指定列', [{ id: 'col', label: '提取第几列 (从 1 开始)', value: '1', type: 'number' }, { id: 'sep', label: '分隔符 (留空默认全空白符)', value: '' }], function (res) {
      var colIdx = parseInt(res.col) - 1; if (colIdx < 0) return showToast('列号必须大于 0');
      var sep = res.sep === '' ? /\s+/ : (res.sep === '\\t' ? '\t' : res.sep);
      setOut(getLines().map(function (line) {
        if (!line) return '';
        var parts = line.trim().split(sep);
        return parts[colIdx] !== undefined ? parts[colIdx] : '';
      }).filter(function (l) { return l !== ''; }).join('\n')); showToast('提取完成');
    });
  };

  window.txtExtractEmails = function () { var m = inEl.value.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到邮箱'); };
  window.txtExtractUrls = function () { var m = inEl.value.match(/https?:\/\/[^\s]+/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到网址'); };
  window.txtExtractPhone = function () { var m = inEl.value.match(/1[3-9]\d{9}/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到手机号'); };
  window.txtExtractIP = function () { var m = inEl.value.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到IP'); };

  window.txtRegexReplace = function () {
    showModal('正则替换', [{ id: 'find', label: '查找正则', placeholder: '\\d+' }, { id: 'replace', label: '替换为', placeholder: '$&' }, { id: 'flags', label: '修饰符', value: 'g' }], function (res) {
      pushUndo();
      try { setOut(inEl.value.replace(new RegExp(res.find, res.flags), res.replace)); showToast('替换完成'); } catch (e) { showToast('正则错误'); }
    });
  };
  window.txtRegexExtract = function () {
    showModal('正则提取', [{ id: 'find', label: '提取正则', placeholder: '\\d+' }, { id: 'flags', label: '修饰符', value: 'g' }], function (res) {
      try { var m = inEl.value.match(new RegExp(res.find, res.flags)); setOut(m ? Array.from(new Set(m)).join('\n') : ''); showToast(m ? '提取成功' : '未找到匹配'); } catch (e) { showToast('正则错误'); }
    });
  };

  window.txtWordFrequency = function () {
    var text = inEl.value; if (!text) return;
    var words = text.match(/[a-zA-Z]+/g) || []; var zh = text.match(/[\u4e00-\u9fa5]/g) || [];
    var freq = countBy(words.concat(zh));
    var sorted = Object.keys(freq).map(function (k) { return { w: k, c: freq[k] }; }).sort(function (a, b) { return b.c - a.c; }).slice(0, 50);
    setOut('--- 词频统计 (Top 50) ---\n' + sorted.map(function (i) { return i.c + '\t' + i.w; }).join('\n')); showToast('统计完成');
  };

  window.txtWrap = function () { pushUndo(); setOut(getLines().map(function (l) { return l ? '"' + l + '"' : '""'; }).join('\n')); showToast('已添加双引号'); };
  window.txtAddPrefixSuffix = function (type) {
    showModal('添加' + (type === 'prefix' ? '前缀' : '后缀'), [{ id: 'text', label: '请输入内容' }], function (res) {
      pushUndo();
      setOut(getLines().map(function (l) { return type === 'prefix' ? res.text + l : l + res.text; }).join('\n')); showToast('添加完成');
    });
  };
  window.txtAddPrefixInline = function () {
    showModal('加前缀', [{ id: 'text', label: '前缀内容' }], function (res) { pushUndo(); setOut(getLines().map(function (l) { return res.text + l; }).join('\n')); showToast('已加前缀'); });
  };
  window.txtAddSuffixInline = function () {
    showModal('加后缀', [{ id: 'text', label: '后缀内容' }], function (res) { pushUndo(); setOut(getLines().map(function (l) { return l + res.text; }).join('\n')); showToast('已加后缀'); });
  };

  window.txtBase64 = function (type) {
    pushUndo();
    try { type === 'encode' ? setOut(btoa(unescape(encodeURIComponent(inEl.value)))) : setOut(decodeURIComponent(escape(atob(inEl.value)))); showToast('Base64 成功'); } catch (e) { setOut('❌ 编码/解码失败'); }
  };
  window.txtUrlEncode = function () { pushUndo(); setOut(encodeURIComponent(inEl.value)); showToast('URL 编码成功'); };
  window.txtUrlDecode = function () { pushUndo(); try { setOut(decodeURIComponent(inEl.value)); showToast('URL 解码成功'); } catch (e) { setOut('❌ 解码失败'); } };
  window.txtUnicode = function (type) {
    pushUndo();
    type === 'encode' ? setOut(inEl.value.split('').map(function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }).join('')) : setOut(inEl.value.replace(/\\u([0-9a-fA-F]{4})/g, function (m, g) { return String.fromCharCode(parseInt(g, 16)); }));
    showToast('Unicode 成功');
  };
  window.txtHtmlEntity = function (type) {
    if (!hasHe()) return showToast('he.js 未加载');
    pushUndo();
    type === 'encode' ? setOut(he.encode(inEl.value)) : setOut(he.decode(inEl.value));
    showToast('HTML实体成功');
  };

  // JSON / CSV
  window.txtJsonFormat = function () { pushUndo(); try { setOut(JSON.stringify(JSON.parse(inEl.value), null, 2)); showToast('已格式化'); } catch (e) { showToast('JSON 解析失败'); } };
  window.txtJsonMinify = function () { pushUndo(); try { setOut(JSON.stringify(JSON.parse(inEl.value))); showToast('已压缩'); } catch (e) { showToast('JSON 解析失败'); } };
  window.txtCsvToJson = function () {
    pushUndo();
    var sep = (document.getElementById('param-csv-sep') || {}).value || ',';
    var lines = getLines().filter(Boolean);
    if (!lines.length) return showToast('无内容');
    var head = lines[0].split(sep);
    var arr = lines.slice(1).map(function (l) { var p = l.split(sep); var o = {}; head.forEach(function (h, i) { o[h.trim()] = (p[i] !== undefined ? p[i].trim() : ''); }); return o; });
    setOut(JSON.stringify(arr, null, 2)); showToast('CSV→JSON 完成');
  };
  window.txtJsonToCsv = function () {
    pushUndo();
    try {
      var data = JSON.parse(inEl.value); if (!Array.isArray(data)) return showToast('需为数组');
      var sep = (document.getElementById('param-csv-sep') || {}).value || ',';
      var keys = []; data.forEach(function (o) { Object.keys(o).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); }); });
      var rows = [keys.join(sep)];
      data.forEach(function (o) { rows.push(keys.map(function (k) { return o[k] !== undefined && o[k] !== null ? String(o[k]) : ''; }).join(sep)); });
      setOut(rows.join('\n')); showToast('JSON→CSV 完成');
    } catch (e) { showToast('JSON 解析失败'); }
  };

  // 换行符 / BOM
  window.txtCrlf2Lf = function () { pushUndo(); setOut(inEl.value.replace(/\r\n/g, '\n')); showToast('CRLF→LF'); };
  window.txtLf2Crlf = function () { pushUndo(); setOut(inEl.value.replace(/\r?\n/g, '\r\n')); showToast('LF→CRLF'); };
  window.txtAddBom = function () { pushUndo(); if (inEl.value.charCodeAt(0) !== 0xFEFF) setOut('\uFEFF' + inEl.value); showToast('已加 BOM'); };
  window.txtRemoveBom = function () { pushUndo(); setOut(inEl.value.replace(/^\uFEFF/, '')); showToast('已去 BOM'); };

  // 拆分 / 目录树 / 模板
  window.txtSplitLines = function () {
    var n = parseInt((document.getElementById('param-n') || {}).value) || 100;
    var lines = getLines(); var chunks = [];
    for (var i = 0; i < lines.length; i += n) chunks.push(lines.slice(i, i + n).join('\n'));
    setOut(chunks.join('\n\n===== 拆分块 =====\n\n')); showToast('已按 ' + n + ' 行拆分（预览）');
  };
  window.txtExportTree = function () { showToast('目录树导出在浏览器端需文件夹上传，请使用批量模式'); };
  window.txtTemplateBatch = function () { showToast('模板批量生成请在批量模式使用'); };

  window.txtInsertParam = function (token) {
    var p = document.getElementById('param-text');
    if (p) { p.value += token; p.focus(); }
  };
  window.txtAddPrefix = window.txtAddPrefixInline;
  window.txtAddSuffix = window.txtAddSuffixInline;

  window.txtKeepEmptyOnly = window.txtKeepEmpty;

  // 撤销
  window.txtUndo = function () {
    if (!undoStack.length) return showToast('没有可撤销的操作');
    inEl.value = undoStack.pop(); updateStats(); showToast('已撤销');
  };

  // 导入 / 导出 / 清空
  var fileInput = document.getElementById('file-input');
  window.txtImport = function () { if (fileInput) fileInput.click(); };
  if (fileInput) {
    fileInput.addEventListener('change', function (e) { if (e.target.files[0]) readFile(e.target.files[0]); this.value = ''; });
  }
  if (inBox) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (evt) {
      inBox.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); });
    });
    inBox.addEventListener('dragover', function () { inBox.classList.add('dragover'); });
    inBox.addEventListener('dragleave', function () { inBox.classList.remove('dragover'); });
    inBox.addEventListener('drop', function (e) { inBox.classList.remove('dragover'); if (e.dataTransfer.files.length > 0) readFile(e.dataTransfer.files[0]); });
  }
  function readFile(file) {
    if (file.size > 20 * 1024 * 1024) return showToast('文件过大 (限 20MB)');
    var r = new FileReader(); r.onload = function (evt) { pushUndo(); inEl.value = evt.target.result; updateStats(); showToast('导入成功'); }; r.readAsText(file);
  }

  window.copyResult = function () {
    if (!outEl.value) return showToast('结果为空');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(outEl.value).then(function () { showToast('✅ 已复制'); }).catch(function () { outEl.select(); document.execCommand('copy'); showToast('✅ 已复制'); });
    } else { outEl.select(); document.execCommand('copy'); showToast('✅ 已复制'); }
  };
  window.txtDownload = function () {
    var text = outEl.value || inEl.value;
    if (!text) return showToast('无内容可导出');
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '导出文本.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    showToast('✅ 已导出 TXT');
  };
  window.txtClear = function () { pushUndo(); inEl.value = ''; outEl.value = ''; updateStats(); showToast('已清空'); };

  var undoBtn = document.getElementById('btn-undo-inline');
  if (undoBtn) undoBtn.addEventListener('click', function () { window.txtUndo(); });

  var paramApply = document.getElementById('btn-param-apply');
  if (paramApply) paramApply.addEventListener('click', function () { showToast('参数已就绪'); });

  updateStats();

  /* ================= ③ 扫描 ZIP 导出文件名（IIFE 隔离，可整段拷入） ================= */
  (function () {
    function $(id) { return document.getElementById(id); }
    function log(msg, cls) { var box = $('zipLog'); if (!box) return; var s = document.createElement('span'); if (cls) s.className = cls; s.textContent = msg + '\n'; box.appendChild(s); box.scrollTop = box.scrollHeight; }
    function clearLog() { var box = $('zipLog'); if (box) box.innerHTML = ''; }

    var zipObj = null, lastNames = [];

    function wildcardToRegExp(p) { p = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'); return new RegExp('^' + p + '$', 'i'); }
    function splitCsv(s) { return (s || '').split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean); }

    function loadZipFile(file) {
      if (!window.JSZip) { showToast('JSZip 未加载，无法解压'); log('❌ JSZip 未加载', 'log-err'); return; }
      if (file.size > 200 * 1024 * 1024) { showToast('ZIP 过大（限 200MB）'); log('❌ ZIP 超过 200MB', 'log-err'); return; }
      clearLog(); log('正在本地解压：' + file.name + '（' + (file.size / 1048576).toFixed(2) + ' MB）…', 'log-info');
      var fr = new FileReader();
      fr.onload = function (e) {
        JSZip.loadAsync(e.target.result).then(function (zip) {
          zipObj = zip; lastNames = [];
          var total = 0, dirs = 0;
          zip.forEach(function (p, f) { if (f.dir) dirs++; else total++; });
          $('zipCount').innerHTML = '已加载 <b>' + total + '</b> 个文件 / ' + dirs + ' 个目录';
          log('✅ 解压完成：文件 ' + total + ' 个，目录 ' + dirs + ' 个', 'log-ok');
          showToast('ZIP 已加载，点「扫描预览」');
        }).catch(function (err) { log('❌ 解压失败：' + err.message, 'log-err'); showToast('解压失败，文件可能已损坏'); });
      };
      fr.readAsArrayBuffer(file);
    }

    function scanNames() {
      if (!zipObj) { showToast('请先上传 ZIP'); log('⚠️ 尚未加载 ZIP', 'log-warn'); return []; }
      var recur = $('zipRecur').checked, keepExt = $('zipKeepExt').checked,
        doSort = $('zipSort').checked, uniq = $('zipUniq').checked,
        fullPath = $('zipFullPath').checked, quote = $('zipQuote').checked;
      var exts = splitCsv($('zipExts').value).map(function (e) { return e.replace(/^\./, '').toLowerCase(); });
      var contains = ($('zipContains').value || '').trim().toLowerCase();
      var excludes = splitCsv($('zipExclude').value).map(wildcardToRegExp);
      var out = [];
      zipObj.forEach(function (path, f) {
        if (f.dir) return;
        var p = path.replace(/\\/g, '/');
        var base = p.split('/').pop();
        if (/^__MACOSX\//.test(p) || /(^|\/)\.DS_Store$/i.test(p) || /Thumbs\.db$/i.test(base)) return;
        if (!recur && p.indexOf('/') !== -1) return;
        var ext = (base.split('.').pop() || '').toLowerCase();
        if (exts.length && exts.indexOf(ext) === -1) return;
        if (contains && base.toLowerCase().indexOf(contains) === -1) return;
        var hitEx = false; for (var i = 0; i < excludes.length; i++) { if (excludes[i].test(base)) { hitEx = true; break; } } if (hitEx) return;
        var name = fullPath ? p : base;
        if (!keepExt) { var d = name.lastIndexOf('.'); if (d > 0 && (fullPath ? name.slice(d).indexOf('/') === -1 : true)) name = name.slice(0, d); }
        if (quote) name = '"' + name + '"';
        out.push(name);
      });
      if (doSort) out.sort(function (a, b) { return a.toLowerCase().localeCompare(b.toLowerCase()); });
      if (uniq) out = out.filter(function (v, i, a) { return a.indexOf(v) === i; });
      return out;
    }

    function joinNames(arr) {
      var layout = $('zipLayout').value;
      if (layout === 'v') return arr.join('\n');
      if (layout === 'h') return arr.join(',');
      if (layout === 'hs') return arr.join(', ');
      var sep = $('zipSep').value; if (sep === '') sep = ',';
      return arr.join(sep);
    }

    function bind() {
      var drop = $('zipDrop'), input = $('zipInput');
      if (drop && input) {
        drop.addEventListener('click', function () { input.click(); });
        input.addEventListener('change', function (e) { if (e.target.files[0]) loadZipFile(e.target.files[0]); this.value = ''; });
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); }); });
        drop.addEventListener('dragover', function () { drop.classList.add('dragover'); });
        drop.addEventListener('dragleave', function () { drop.classList.remove('dragover'); });
        drop.addEventListener('drop', function (e) { drop.classList.remove('dragover'); if (e.dataTransfer.files[0]) loadZipFile(e.dataTransfer.files[0]); });
      }
      var layout = $('zipLayout'), sep = $('zipSep');
      if (layout) layout.addEventListener('change', function () { sep.style.display = (this.value === 'custom') ? 'inline-block' : 'none'; });
      var scanBtn = $('zipScanBtn');
      if (scanBtn) scanBtn.addEventListener('click', function () {
        if (!zipObj) { showToast('请先上传 ZIP'); return; }
        lastNames = scanNames(); $('zipPreview').value = joinNames(lastNames);
        log('扫描完成：匹配 ' + lastNames.length + ' 个文件', 'log-ok');
        if (!lastNames.length) log('提示：没有匹配项，检查过滤条件', 'log-warn');
        showToast('扫描到 ' + lastNames.length + ' 个文件');
      });
      var expBtn = $('zipExportBtn');
      if (expBtn) expBtn.addEventListener('click', function () {
        if (!lastNames.length) { lastNames = scanNames(); $('zipPreview').value = joinNames(lastNames); }
        if (!lastNames.length) { showToast('没有可导出的文件名'); return; }
        var blob = new Blob([joinNames(lastNames)], { type: 'text/plain;charset=utf-8' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '文件名列表.txt';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        log('已导出 文件名列表.txt（' + lastNames.length + ' 项，UTF-8）', 'log-ok'); showToast('✅ 已导出 TXT');
      });
      var clr = $('zipClearBtn');
      if (clr) clr.addEventListener('click', function () {
        zipObj = null; lastNames = []; if ($('zipPreview')) $('zipPreview').value = '';
        if ($('zipCount')) $('zipCount').textContent = '未加载 ZIP'; clearLog(); log('已清除', 'log-sub'); showToast('已清除');
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  })();
  /* ================= /新增 ③ ================= */

})();

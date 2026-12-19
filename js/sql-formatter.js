/* js/sql-formatter.js —— SQL 格式化与美化器 */
(function () {
  'use strict';

  /* ---------- DOM ---------- */
  function $(id) { return document.getElementById(id); }

  var inputEl       = $('sf-input');
  var outputEl      = $('sf-output');
  var outputMetaEl  = $('sf-output-meta');
  var statsEl       = $('sf-stats');
  var toastEl       = $('sf-toast');
  var dialectEl     = $('sf-dialect');
  var tabWidthEl    = $('sf-tab-width');
  var linesEl       = $('sf-lines-between');
  var exprWidthEl   = $('sf-expression-width');
  var exprWidthVal  = $('sf-expression-width-val');
  var keywordNewlineEl  = $('sf-keyword-newline');
  var commaNewlineEl    = $('sf-comma-newline');
  var operatorNewlineEl = $('sf-operator-newline');
  var logicalNewlineEl  = $('sf-logical-newline');
  var preserveBlankEl   = $('sf-preserve-blank');

  var btnFormat   = $('sf-format');
  var btnCompress = $('sf-compress');
  var btnCopy     = $('sf-copy');
  var btnDownload = $('sf-download');
  var btnUndo     = $('sf-undo');
  var btnRedo     = $('sf-redo');
  var btnSample   = $('sf-sample');
  var btnClear    = $('sf-clear');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.sf-tab'));
  var panes = {
    input: $('sf-pane-input'),
    output: $('sf-pane-output')
  };

  /* ---------- 状态 ---------- */
  var history = [];
  var historyIndex = -1;
  var MAX_HISTORY = 50;
  var lastOutput = '';
  var composing = false;

  /* ---------- 工具 ---------- */
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function getCase() {
    var checked = document.querySelector('input[name="sf-case"]:checked');
    return checked ? checked.value : 'upper';
  }

  /* ---------- 读取选项 → sqlFormatter 配置 ---------- */
  function buildOptions() {
    var opts = {
      language: dialectEl.value,
      tabWidth: parseInt(tabWidthEl.value, 10) || 2,
      keywordCase: getCase() === 'preserve' ? 'preserve' : getCase(),
      linesBetweenQueries: parseInt(linesEl.value, 10) || 2,
      expressionWidth: parseInt(exprWidthEl.value, 10) || 50
    };

    // sql-formatter 的选项控制（不同版本选项名可能略有差异，做兼容映射）
    opts.keywordNewline = keywordNewlineEl.checked;
    opts.commaNewline = commaNewlineEl.checked;
    opts.operatorNewline = operatorNewlineEl.checked;
    opts.logicalOperatorNewline = logicalNewlineEl.checked;
    opts.preserveBlankLines = preserveBlankEl.checked;

    return opts;
  }

  /* ---------- 核心：格式化 ---------- */
  function doFormat(compress) {
    var sql = inputEl.value.trim();
    if (!sql) { toast('请先输入 SQL'); return; }

    if (typeof window.sqlFormatter === 'undefined' ||
        typeof window.sqlFormatter.format !== 'function') {
      toast('SQL 库未加载，请检查 js/libs/sql-formatter.min.js');
      return;
    }

    var result;
    try {
      if (compress) {
        // 压缩：用最小化选项，并做额外空白折叠
        result = window.sqlFormatter.format(sql, {
          language: dialectEl.value,
          keywordCase: getCase() === 'preserve' ? 'preserve' : getCase(),
          tabWidth: 0,
          linesBetweenQueries: 0,
          expressionWidth: 1000000
        });
        // 进一步压缩：去掉换行、多余空格
        result = result
          .replace(/\s*\n\s*/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
      } else {
        result = window.sqlFormatter.format(sql, buildOptions());
      }
    } catch (err) {
      outputEl.textContent = sql;
      outputMetaEl.textContent = '⚠️ 格式化失败，已保留原文。' +
        (err && err.message ? '（' + err.message + '）' : '');
      lastOutput = sql;
      switchToOutput();
      return;
    }

    outputEl.textContent = result;
    lastOutput = result;
    updateOutputMeta(result);
    updateStats(result);
    switchToOutput();

    // 记录历史（仅记录格式化后的结果到输入区，实现撤销）
    pushHistory(result);
    toast(compress ? '已压缩' : '已格式化');
  }

  /* ---------- 输出元信息 ---------- */
  function updateOutputMeta(text) {
    var lines = text.split('\n').length;
    outputMetaEl.textContent = '输出：' + lines + ' 行 · ' + text.length + ' 字符';
  }

  function updateStats(text) {
    var lines = text ? text.split('\n').length : 0;
    var chars = text ? text.length : 0;
    var words = text ? (text.match(/\S+/g) || []).length : 0;
    statsEl.textContent = '行数 ' + lines + ' · 字符 ' + chars + ' · 词数 ' + words;
  }

  /* ---------- 历史（撤销/重做） ---------- */
  function pushHistory(text) {
    // 如果和当前历史节点相同，不重复压栈
    if (historyIndex >= 0 && history[historyIndex] === text) return;
    // 截断当前节点之后的历史
    history = history.slice(0, historyIndex + 1);
    history.push(text);
    if (history.length > MAX_HISTORY) history.shift();
    historyIndex = history.length - 1;
    syncHistoryButtons();
  }

  function undo() {
    if (historyIndex <= 0) return;
    historyIndex--;
    var text = history[historyIndex];
    outputEl.textContent = text;
    lastOutput = text;
    updateOutputMeta(text);
    updateStats(text);
    syncHistoryButtons();
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    historyIndex++;
    var text = history[historyIndex];
    outputEl.textContent = text;
    lastOutput = text;
    updateOutputMeta(text);
    updateStats(text);
    syncHistoryButtons();
  }

  function syncHistoryButtons() {
    btnUndo.disabled = historyIndex <= 0;
    btnRedo.disabled = historyIndex >= history.length - 1;
  }

  /* ---------- Tab 切换 ---------- */
  function switchToOutput() {
    setActivePane('output');
  }

  function setActivePane(name) {
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.dataset.pane === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }

  /* ---------- 事件绑定 ---------- */
  btnFormat.addEventListener('click', function () { doFormat(false); });
  btnCompress.addEventListener('click', function () { doFormat(true); });

  btnCopy.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可复制的结果'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastOutput).then(function () {
        toast('已复制到剪贴板');
      }).catch(function () { fallbackCopy(lastOutput); });
    } else {
      fallbackCopy(lastOutput);
    }
  });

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

  btnDownload.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可下载的结果'); return; }
    var blob = new Blob([lastOutput], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'formatted.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('已下载 formatted.sql');
  });

  btnUndo.addEventListener('click', undo);
  btnRedo.addEventListener('click', redo);

  btnSample.addEventListener('click', function () {
    inputEl.value = [
      'select u.id,u.name,count(o.id) as order_count,sum(o.amount) as total',
      'from users u left join orders o on o.user_id=u.id',
      'where u.status="active" and o.created_at>="2024-01-01"',
      'group by u.id,u.name having count(o.id)>3 order by total desc limit 20;'
    ].join('\n');
    updateStats(inputEl.value);
    toast('已载入示例 SQL');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    outputEl.textContent = '';
    outputMetaEl.textContent = '';
    lastOutput = '';
    history = [];
    historyIndex = -1;
    syncHistoryButtons();
    updateStats('');
    setActivePane('input');
    toast('已清空');
  });

  // Tab 点击
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setActivePane(t.dataset.pane); });
  });

  // 输入区实时统计（防抖）
  var statTimer = null;
  inputEl.addEventListener('input', function () {
    if (composing) return;
    clearTimeout(statTimer);
    statTimer = setTimeout(function () { updateStats(inputEl.value); }, 200);
  });
  inputEl.addEventListener('compositionstart', function () { composing = true; });
  inputEl.addEventListener('compositionend', function () {
    composing = false;
    updateStats(inputEl.value);
  });

  // 拖入 .sql 文件
  inputEl.addEventListener('dragover', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = 'var(--theme-accent)';
  });
  inputEl.addEventListener('dragleave', function () {
    inputEl.style.borderColor = '';
  });
  inputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = '';
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.sql$/i.test(f.name)) { toast('请拖入 .sql 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      updateStats(inputEl.value);
      toast('已载入 ' + f.name);
    };
    reader.readAsText(f);
  });

  // expressionWidth 滑块显示
  exprWidthEl.addEventListener('input', function () {
    exprWidthVal.textContent = exprWidthEl.value;
  });

  // 快捷键
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      doFormat(false);
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      doFormat(true);
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'S' || e.key === 's')) {
      e.preventDefault();
      btnDownload.click();
    }
  });

  /* ---------- 初始化 ---------- */
  updateStats('');
  syncHistoryButtons();
  updateOutputMeta('');
})();
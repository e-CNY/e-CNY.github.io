/* js/sql-formatter.js —— 数据库格式美化（升级版：高亮 + 结构分析 + 模板 + 双栏同步） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl         = $('sf-input');
  var inputLinenosEl  = $('sf-input-linenos');
  var inputMetaEl     = $('sf-input-meta');
  var outputEl        = $('sf-output');
  var outputCodeEl    = $('sf-output-code');
  var outputLinenosEl = $('sf-output-linenos');
  var outputMetaEl    = $('sf-output-meta');
  var statsEl         = $('sf-stats');
  var toastEl         = $('sf-toast');

  var workbenchEl     = $('sf-workbench');
  var paneInputEl     = $('sf-pane-input');
  var paneOutputEl    = $('sf-pane-output');
  var analyzeViewEl   = $('sf-analyze-view');

  var dialectEl       = $('sf-dialect');
  var tabWidthEl      = $('sf-tab-width');
  var linesEl         = $('sf-lines-between');
  var exprWidthEl     = $('sf-expression-width');
  var exprWidthVal    = $('sf-expression-width-val');
  var keywordNewlineEl  = $('sf-keyword-newline');
  var commaNewlineEl    = $('sf-comma-newline');
  var operatorNewlineEl = $('sf-operator-newline');
  var logicalNewlineEl  = $('sf-logical-newline');
  var preserveBlankEl   = $('sf-preserve-blank');
  var uppercaseIdentEl  = $('sf-uppercase-ident');

  var btnFormat       = $('sf-format');
  var btnCompress     = $('sf-compress');
  var btnUppercase    = $('sf-uppercase');
  var btnLowercase    = $('sf-lowercase');
  var btnRemoveBlank  = $('sf-remove-blank');
  var btnTrimLines    = $('sf-trim-lines');
  var btnSplitStmt    = $('sf-split-statements');

  var btnCopy         = $('sf-copy');
  var btnCopyHtml     = $('sf-copy-html');
  var btnDownload     = $('sf-download');
  var btnDownloadHtml = $('sf-download-html');
  var btnDownloadJson = $('sf-download-json');
  var btnDownloadCsv  = $('sf-download-csv');
  var btnUndo         = $('sf-undo');
  var btnRedo         = $('sf-redo');
  var btnSample       = $('sf-sample');
  var btnClear        = $('sf-clear');

  var btnImport       = $('sf-import-btn');
  var fileInput       = $('sf-file-input');

  var modeBtns        = Array.prototype.slice.call(document.querySelectorAll('.sf-mode-btn'));
  var tplGridEl       = $('sf-tpl-grid');

  var analysisBasicEl = $('sf-analysis-basic');
  var analysisTablesEl = $('sf-analysis-tables');
  var analysisKeywordsEl = $('sf-analysis-keywords');
  var analysisStmtsEl = $('sf-analysis-statements');
  var stmtCountEl     = $('sf-stmt-count');

  /* ============================================================
   * 状态
   * ============================================================ */
  var history = [];
  var historyIndex = -1;
  var MAX_HISTORY = 50;
  var lastOutput = '';
  var lastFormatted = '';
  var composing = false;
  var currentView = 'split'; // split | output | analyze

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
  function getCase() {
    var checked = document.querySelector('input[name="sf-case"]:checked');
    return checked ? checked.value : 'upper';
  }

  /* ============================================================
   * 行号与滚动同步
   * ============================================================ */
  function updateLinenos(text, el) {
    var lines = (text || '').split('\n').length;
    var out = [];
    for (var i = 1; i <= lines; i++) out.push(i);
    el.textContent = out.join('\n');
  }

  function updateMeta() {
    var inText = inputEl.value;
    var inLines = inText ? inText.split('\n').length : 0;
    inputMetaEl.textContent = inLines + ' 行';
    updateLinenos(inText, inputLinenosEl);

    var outLines = lastOutput ? lastOutput.split('\n').length : 0;
    outputMetaEl.textContent = outLines + ' 行';
    updateLinenos(lastOutput, outputLinenosEl);

    var chars = inText.length;
    var words = inText ? (inText.match(/\S+/g) || []).length : 0;
    statsEl.textContent = '行数 ' + inLines + ' · 字符 ' + chars + ' · 词数 ' + words;
  }

  // 输入滚动同步行号
  inputEl.addEventListener('scroll', function () {
    inputLinenosEl.scrollTop = inputEl.scrollTop;
  });
  outputEl.addEventListener('scroll', function () {
    outputLinenosEl.scrollTop = outputEl.scrollTop;
  });

  // 双栏垂直同步滚动
  var syncingScroll = false;
  inputEl.addEventListener('scroll', function () {
    if (syncingScroll || currentView !== 'split') return;
    syncingScroll = true;
    var ratio = inputEl.scrollTop / Math.max(1, inputEl.scrollHeight - inputEl.clientHeight);
    outputEl.scrollTop = ratio * (outputEl.scrollHeight - outputEl.clientHeight);
    outputLinenosEl.scrollTop = outputEl.scrollTop;
    syncingScroll = false;
  });
  outputEl.addEventListener('scroll', function () {
    if (syncingScroll || currentView !== 'split') return;
    syncingScroll = true;
    var ratio = outputEl.scrollTop / Math.max(1, outputEl.scrollHeight - outputEl.clientHeight);
    inputEl.scrollTop = ratio * (inputEl.scrollHeight - inputEl.clientHeight);
    inputLinenosEl.scrollTop = inputEl.scrollTop;
    syncingScroll = false;
  });

  /* ============================================================
   * 语法高亮
   * ============================================================ */
  function highlightSQL(sql) {
    if (!sql) return '';
    if (window.hljs && typeof window.hljs.highlight === 'function') {
      try {
        var lang = 'sql';
        if (dialectEl.value === 'plsql') lang = 'plsql';
        else if (dialectEl.value === 'transactsql') lang = 'sql';
        var res = window.hljs.highlight(sql, { language: lang, ignoreIllegals: true });
        return res.value;
      } catch (e) {}
    }
    return fallbackHighlight(sql);
  }

  // 兜底正则高亮
  function fallbackHighlight(sql) {
    var escaped = escapeHtml(sql);
    // 注释
    escaped = escaped.replace(/(--[^\n]*|\/\*[\s\S]*?\*\/)/g, '<span class="hljs-comment">$1</span>');
    // 字符串
    escaped = escaped.replace(/('(?:[^'\\]|\\.)*')/g, '<span class="hljs-string">$1</span>');
    // 数字
    escaped = escaped.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="hljs-number">$1</span>');
    // 关键字
    var kw = /\b(SELECT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|CROSS|ON|AS|GROUP|BY|ORDER|ASC|DESC|HAVING|LIMIT|OFFSET|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|INDEX|VIEW|UNION|ALL|DISTINCT|CASE|WHEN|THEN|ELSE|END|WITH|RECURSIVE|OVER|PARTITION|PRIMARY|KEY|FOREIGN|REFERENCES|DEFAULT|CONSTRAINT|IF|EXISTS|COUNT|SUM|AVG|MIN|MAX)\b/gi;
    escaped = escaped.replace(kw, '<span class="hljs-keyword">$1</span>');
    return escaped;
  }

  /* ============================================================
   * 核心格式化
   * ============================================================ */
  function buildOptions() {
    return {
      language: dialectEl.value || 'sql',
      tabWidth: parseInt(tabWidthEl.value, 10) || 2,
      keywordCase: getCase(),
      linesBetweenQueries: parseInt(linesEl.value, 10) || 2,
      expressionWidth: parseInt(exprWidthEl.value, 10) || 50,
      keywordNewline: keywordNewlineEl.checked,
      logicalOperatorNewline: logicalNewlineEl.checked,
      preserveBlankLines: preserveBlankEl.checked
    };
  }

  function customPostProcess(sql, compress) {
    if (compress) return sql;
    // 额外后处理：逗号换行、运算符换行、保留/去空行
    if (commaNewlineEl.checked) {
      sql = sql.replace(/,\s*/g, ',\n');
    }
    if (operatorNewlineEl.checked) {
      sql = sql.replace(/\s*([+\-*/=<>!]+)\s*/g, '\n$1 ');
    }
    if (!preserveBlankEl.checked) {
      sql = sql.replace(/\n{3,}/g, '\n\n');
    }
    if (uppercaseIdentEl.checked) {
      // 仅对所有大写关键字之外的内容保持不动，这里保守处理：将全部字母转大写（可选功能）
      sql = sql.toUpperCase();
    }
    return sql;
  }

  function doFormat(compress, silent) {
    var sql = inputEl.value.trim();
    if (!sql) { if (!silent) toast('请先输入 SQL'); return; }

    var result;
    if (typeof window.sqlFormatter !== 'undefined' && typeof window.sqlFormatter.format === 'function') {
      try {
        if (compress) {
          result = window.sqlFormatter.format(sql, {
            language: dialectEl.value || 'sql',
            keywordCase: getCase(),
            tabWidth: 0,
            linesBetweenQueries: 0,
            expressionWidth: 1000000
          });
          result = result.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
        } else {
          result = window.sqlFormatter.format(sql, buildOptions());
          result = customPostProcess(result, false);
        }
      } catch (err) {
        // 出错回退保留原文
        result = sql;
        outputMetaEl.textContent = '⚠️ 格式化出错：' + (err && err.message || err);
      }
    } else {
      // 库未加载时的简易兜底
      if (compress) {
        result = sql.replace(/\s+/g, ' ').trim();
      } else {
        result = sql
          .replace(/\s+(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN)\s+/gi, '\n$1 ')
          .replace(/\s+(AND|OR)\s+/gi, '\n  $1 ')
          .trim();
      }
    }

    lastOutput = result;
    lastFormatted = result;
    outputCodeEl.innerHTML = highlightSQL(result);
    updateMeta();
    analyzeSQL(result);
    updateHistoryButtons();
    if (!silent) toast(compress ? '已压缩' : '已格式化');
  }

  /* ============================================================
   * SQL 结构分析
   * ============================================================ */
  function extractTables(sql) {
    var map = {};
    if (!sql) return [];
    var re = /\b(?:FROM|JOIN|INTO|UPDATE)\s+([`"\[\]\w.]+)/gi;
    var m;
    while ((m = re.exec(sql)) !== null) {
      var name = m[1].replace(/[`"\[\]]/g, '');
      if (!name) continue;
      if (/^\($/.test(name)) continue;
      map[name] = (map[name] || 0) + 1;
    }
    return Object.keys(map).map(function (k) {
      return { name: k, count: map[k] };
    }).sort(function (a, b) { return b.count - a.count; });
  }

  function countKeywords(sql) {
    var kws = ['SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN',
      'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP',
      'UNION', 'DISTINCT', 'CASE', 'WITH'];
    var result = [];
    kws.forEach(function (kw) {
      var re = new RegExp('\\b' + kw.replace(/\s+/g, '\\s+') + '\\b', 'gi');
      var matches = sql.match(re);
      if (matches && matches.length) {
        result.push({ kw: kw, count: matches.length });
      }
    });
    return result.sort(function (a, b) { return b.count - a.count; });
  }

  function splitStatements(sql) {
    if (!sql) return [];
    // 按分号拆分（简单忽略字符串内分号）
    var stmts = [];
    var cur = '';
    var inStr = false;
    for (var i = 0; i < sql.length; i++) {
      var ch = sql[i];
      if (ch === "'" && sql[i - 1] !== '\\') inStr = !inStr;
      if (ch === ';' && !inStr) {
        var t = cur.trim();
        if (t) stmts.push(t + ';');
        cur = '';
      } else {
        cur += ch;
      }
    }
    var last = cur.trim();
    if (last) stmts.push(last);
    return stmts;
  }

  function analyzeSQL(sql) {
    sql = sql || '';

    // 基础统计
    var chars = sql.length;
    var lines = sql ? sql.split('\n').length : 0;
    var words = sql ? (sql.match(/\S+/g) || []).length : 0;
    var stmts = splitStatements(sql);
    stmtCountEl.textContent = stmts.length;

    analysisBasicEl.innerHTML = '<div class="sf-kv-grid">' +
      '<div class="sf-kv"><span class="sf-k">字符数</span><span class="sf-v">' + chars.toLocaleString() + '</span></div>' +
      '<div class="sf-kv"><span class="sf-k">行数</span><span class="sf-v">' + lines + '</span></div>' +
      '<div class="sf-kv"><span class="sf-k">词数</span><span class="sf-v">' + words + '</span></div>' +
      '<div class="sf-kv"><span class="sf-k">语句数</span><span class="sf-v">' + stmts.length + '</span></div>' +
      '</div>';

    // 表
    var tables = extractTables(sql);
    if (!tables.length) {
      analysisTablesEl.innerHTML = '<div style="color:var(--theme-text-faint)">未提取到表名</div>';
    } else {
      var tHtml = '<div class="sf-tag-list">';
      tables.forEach(function (t) {
        tHtml += '<span class="sf-tag" data-table="' + escapeHtml(t.name) + '">' +
          escapeHtml(t.name) + '<span class="cnt">×' + t.count + '</span></span>';
      });
      tHtml += '</div>';
      analysisTablesEl.innerHTML = tHtml;
    }

    // 关键字
    var kws = countKeywords(sql);
    if (!kws.length) {
      analysisKeywordsEl.innerHTML = '<div style="color:var(--theme-text-faint)">未识别到关键字</div>';
    } else {
      var kHtml = '<div class="sf-tag-list">';
      kws.forEach(function (k) {
        kHtml += '<span class="sf-tag">' + escapeHtml(k.kw) + '<span class="cnt">×' + k.count + '</span></span>';
      });
      kHtml += '</div>';
      analysisKeywordsEl.innerHTML = kHtml;
    }

    // 语句拆分列表
    if (!stmts.length) {
      analysisStmtsEl.innerHTML = '<div style="color:var(--theme-text-faint)">暂无语句</div>';
    } else {
      var sHtml = '';
      stmts.forEach(function (st, idx) {
        sHtml += '<div class="sf-stmt-item">' +
          '<button class="sf-stmt-copy" data-idx="' + idx + '" type="button">复制</button>' +
          '<div style="padding-right:54px">' + escapeHtml(st) + '</div>' +
          '</div>';
      });
      analysisStmtsEl.innerHTML = sHtml;
    }
  }

  // 语句拆分里的复制按钮
  analysisStmtsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.sf-stmt-copy');
    if (!btn) return;
    var idx = parseInt(btn.dataset.idx, 10);
    var stmts = splitStatements(lastOutput || inputEl.value);
    if (stmts[idx]) {
      copyText(stmts[idx]);
    }
  });

  /* ============================================================
   * 视图切换
   * ============================================================ */
  function setView(mode) {
    currentView = mode;
    modeBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    if (mode === 'analyze') {
      workbenchEl.style.display = 'none';
      analyzeViewEl.hidden = false;
      analyzeSQL(lastOutput || inputEl.value);
    } else {
      workbenchEl.style.display = '';
      analyzeViewEl.hidden = true;
      workbenchEl.classList.toggle('mode-output', mode === 'output');
    }
  }
  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.dataset.mode); });
  });

  /* ============================================================
   * 历史记录（撤销/重做）
   * ============================================================ */
  function pushHistory(text) {
    if (historyIndex >= 0 && history[historyIndex] === text) return;
    history = history.slice(0, historyIndex + 1);
    history.push(text);
    if (history.length > MAX_HISTORY) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    btnUndo.disabled = historyIndex <= 0;
    btnRedo.disabled = historyIndex >= history.length - 1;
  }
  function undo() {
    if (historyIndex <= 0) return;
    historyIndex--;
    var text = history[historyIndex];
    outputCodeEl.innerHTML = highlightSQL(text);
    lastOutput = text;
    updateMeta();
    updateHistoryButtons();
    toast('已撤销');
  }
  function redo() {
    if (historyIndex >= history.length - 1) return;
    historyIndex++;
    var text = history[historyIndex];
    outputCodeEl.innerHTML = highlightSQL(text);
    lastOutput = text;
    updateMeta();
    updateHistoryButtons();
    toast('已重做');
  }

  /* ============================================================
   * 批量处理按钮
   * ============================================================ */
  function transformInput(fn) {
    var v = inputEl.value;
    if (!v.trim()) { toast('输入为空'); return; }
    inputEl.value = fn(v);
    updateMeta();
    doFormat(false, true);
    toast('已处理');
  }

  btnUppercase.addEventListener('click', function () {
    transformInput(function (s) { return s.toUpperCase(); });
  });
  btnLowercase.addEventListener('click', function () {
    transformInput(function (s) { return s.toLowerCase(); });
  });
  btnRemoveBlank.addEventListener('click', function () {
    transformInput(function (s) { return s.split(/\r?\n/).filter(function (l) { return l.trim(); }).join('\n'); });
  });
  btnTrimLines.addEventListener('click', function () {
    transformInput(function (s) { return s.split(/\r?\n/).map(function (l) { return l.trim(); }).join('\n'); });
  });
  btnSplitStmt.addEventListener('click', function () {
    var stmts = splitStatements(inputEl.value);
    if (!stmts.length) { toast('没有可拆分的语句'); return; }
    inputEl.value = stmts.join('\n\n');
    updateMeta();
    doFormat(false, true);
    setView('analyze');
    toast('已按分号拆分 ' + stmts.length + ' 条语句');
  });

  /* ============================================================
   * 模板库
   * ============================================================ */
  var TEMPLATES = {
    basic: 'select id, name, email, created_at\nfrom users\nwhere status = \'active\' and age >= 18\norder by created_at desc\nlimit 20;',
    join: 'select u.id, u.name, o.order_no, o.amount, o.created_at\nfrom users u\nleft join orders o on o.user_id = u.id and o.status = \'paid\'\nwhere u.status = \'active\'\norder by o.created_at desc;',
    cte: 'with active_users as (\n  select id, name from users where status = \'active\'\n),\nuser_orders as (\n  select user_id, count(*) as order_count, sum(amount) as total_amount\n  from orders\ngroup by user_id\n)\nselect a.id, a.name, coalesce(u.order_count, 0) as orders, coalesce(u.total_amount, 0) as total\nfrom active_users a\nleft join user_orders u on u.user_id = a.id;',
    window: 'select id, name, department, salary,\n  row_number() over (partition by department order by salary desc) as rn,\n  rank() over (order by salary desc) as salary_rank,\n  avg(salary) over (partition by department) as dept_avg_salary\nfrom employees;',
    aggregate: 'select department, count(*) as emp_count, avg(salary) as avg_salary, max(salary) as max_salary\nfrom employees\nwhere hire_date >= \'2020-01-01\'\ngroup by department\nhaving count(*) > 3\norder by avg_salary desc;',
    pagination: 'select id, title, created_at\nfrom articles\nwhere published = 1\norder by created_at desc, id desc\nlimit 20 offset 0;',
    insert: 'insert into users (name, email, status, created_at)\nvalues\n  (\'Alice\', \'alice@example.com\', \'active\', now()),\n  (\'Bob\', \'bob@example.com\', \'active\', now()),\n  (\'Charlie\', \'charlie@example.com\', \'pending\', now());',
    update: 'update orders\nset status = \'cancelled\', updated_at = now()\nwhere status = \'pending\' and created_at < \'2024-01-01\';',
    ddl: 'create table products (\n  id bigint primary key auto_increment,\n  name varchar(120) not null,\n  price decimal(10,2) not null default 0.00,\n  stock int not null default 0,\n  created_at timestamp not null default current_timestamp,\n  index idx_name (name)\n);',
    'case': 'select id, name,\n  case\n    when score >= 90 then \'A\'\n    when score >= 80 then \'B\'\n    when score >= 60 then \'C\'\n    else \'D\'\n  end as grade\nfrom students;'
  };

  tplGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.sf-tpl-btn');
    if (!btn) return;
    var tpl = TEMPLATES[btn.dataset.tpl];
    if (!tpl) return;
    inputEl.value = tpl;
    updateMeta();
    doFormat(false, true);
    pushHistory(lastOutput);
    toast('已插入模板：' + btn.textContent);
  });

  /* ============================================================
   * 导入 / 导出
   * ============================================================ */
  btnImport.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) {
      var f = fileInput.files[0];
      var reader = new FileReader();
      reader.onload = function (ev) {
        inputEl.value = ev.target.result;
        updateMeta();
        doFormat(false, true);
        toast('已导入 ' + f.name);
      };
      reader.readAsText(f);
    }
    fileInput.value = '';
  });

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
    if (!/\.(sql|txt)$/i.test(f.name)) { toast('请拖入 .sql 或 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      updateMeta();
      doFormat(false, true);
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
  });

  btnCopy.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可复制的结果'); return; }
    copyText(lastOutput);
  });

  btnCopyHtml.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可复制的结果'); return; }
    copyText('<pre><code class="language-sql">' + highlightSQL(lastOutput) + '</code></pre>');
  });

  btnDownload.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可下载的结果'); return; }
    downloadFile(lastOutput, 'formatted.sql', 'text/plain;charset=utf-8');
    toast('已下载 formatted.sql');
  });

  btnDownloadHtml.addEventListener('click', function () {
    if (!lastOutput) { toast('还没有可下载的结果'); return; }
    var hl = highlightSQL(lastOutput);
    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>SQL 格式化结果</title>\n<style>\n' +
      'body{margin:0;padding:24px;background:#fdf8ec;color:#3d3226;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;}\n' +
      '.box{max-width:1100px;margin:0 auto;background:#fff;border:1px solid #ddcfb3;border-radius:12px;padding:20px;}\n' +
      'pre{margin:0;overflow:auto;font-family:"SF Mono",Consolas,monospace;font-size:13.5px;line-height:1.65;}\n' +
      '.hljs-keyword{color:#2563eb;font-weight:600;}.hljs-string{color:#15803d;}.hljs-number{color:#b45309;}.hljs-comment{color:#9ca3af;font-style:italic;}.hljs-built_in{color:#9333ea;}\n' +
      '</style>\n</head>\n<body>\n<div class="box"><pre><code class="language-sql">' + hl + '</code></pre></div>\n</body>\n</html>';
    downloadFile(html, 'formatted-sql.html', 'text/html;charset=utf-8');
    toast('已下载高亮 HTML');
  });

  btnDownloadJson.addEventListener('click', function () {
    var sql = lastOutput || inputEl.value;
    if (!sql.trim()) { toast('暂无数据'); return; }
    var payload = {
      dialect: dialectEl.value,
      chars: sql.length,
      lines: sql.split('\n').length,
      statements: splitStatements(sql),
      tables: extractTables(sql),
      keywords: countKeywords(sql),
      sql: sql
    };
    downloadFile(JSON.stringify(payload, null, 2), 'sql-analysis.json', 'application/json;charset=utf-8');
    toast('已下载分析 JSON');
  });

  btnDownloadCsv.addEventListener('click', function () {
    var sql = lastOutput || inputEl.value;
    if (!sql.trim()) { toast('暂无数据'); return; }
    var rows = [];
    var tables = extractTables(sql);
    var keywords = countKeywords(sql);
    rows.push(['类别', '名称', '数量']);
    tables.forEach(function (t) { rows.push(['表', t.name, t.count]); });
    keywords.forEach(function (k) { rows.push(['关键字', k.kw, k.count]); });

    var csv = '';
    if (window.Papa && typeof window.Papa.unparse === 'function') {
      csv = window.Papa.unparse(rows);
    } else {
      csv = rows.map(function (r) { return r.join(','); }).join('\n');
    }
    downloadFile(csv, 'sql-analysis.csv', 'text/csv;charset=utf-8');
    toast('已下载分析 CSV');
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  btnFormat.addEventListener('click', function () {
    doFormat(false);
    pushHistory(lastOutput);
  });
  btnCompress.addEventListener('click', function () {
    doFormat(true);
    pushHistory(lastOutput);
  });
  btnUndo.addEventListener('click', undo);
  btnRedo.addEventListener('click', redo);

  btnSample.addEventListener('click', function () {
    inputEl.value = [
      'select u.id, u.name, count(o.id) as order_count, sum(o.amount) as total',
      'from users u left join orders o on o.user_id = u.id',
      'where u.status = \'active\' and o.created_at >= \'2024-01-01\'',
      'group by u.id, u.name having count(o.id) > 3 order by total desc limit 20;'
    ].join('\n');
    updateMeta();
    doFormat(false, true);
    pushHistory(lastOutput);
    toast('已载入示例 SQL');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    lastOutput = '';
    lastFormatted = '';
    outputCodeEl.innerHTML = '';
    history = [];
    historyIndex = -1;
    updateHistoryButtons();
    updateMeta();
    analyzeSQL('');
    toast('已清空');
  });

  inputEl.addEventListener('input', function () {
    if (composing) return;
    updateMeta();
    // 输入停顿后自动预览高亮格式化
    clearTimeout(inputEl._t);
    inputEl._t = setTimeout(function () {
      if (inputEl.value.trim()) doFormat(false, true);
    }, 450);
  });
  inputEl.addEventListener('compositionstart', function () { composing = true; });
  inputEl.addEventListener('compositionend', function () {
    composing = false;
    updateMeta();
    if (inputEl.value.trim()) doFormat(false, true);
  });

  exprWidthEl.addEventListener('input', function () {
    exprWidthVal.textContent = exprWidthEl.value;
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        btnFormat.click();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault();
        btnCompress.click();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        btnDownload.click();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnFormat.click();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      btnCompress.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'S' || e.key === 's')) {
      e.preventDefault();
      btnDownload.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  updateMeta();
  updateHistoryButtons();
  analyzeSQL('');
})();
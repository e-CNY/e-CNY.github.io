/* js/jsonpath-query.js —— 数据路径查询器（JSONPath / JMESPath） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 工具
   * ============================================================ */
  var toastEl = $('jp-toast');
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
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
    setTimeout(function () { URL.revokeObjectURL(url); }, 100);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function isObject(v) {
    return v !== null && typeof v === 'object';
  }

  /* ============================================================
   * 示例数据（经典书店 JSON）
   * ============================================================ */
  var SAMPLE_JSON = {
    store: {
      book: [
        { category: 'reference', author: 'Nigel Rees', title: 'Sayings of the Century', price: 8.95, isbn: '978-0-553-21311-5', tags: ['classic', 'quotes'] },
        { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99, isbn: '978-0-14-118696-0', tags: ['war', 'classic'] },
        { category: 'fiction', author: 'Herman Melville', title: 'Moby Dick', price: 8.99, isbn: '978-0-553-21311-5', tags: ['sea', 'classic'] },
        { category: 'fiction', author: 'J. R. R. Tolkien', title: 'The Lord of the Rings', price: 22.99, isbn: '978-0-618-64015-7', tags: ['fantasy'] }
      ],
      bicycle: {
        color: 'red',
        price: 19.95,
        parts: { chain: 'steel', gears: 24, brake: 'disc' }
      },
      owner: { name: '张三', age: 32, email: 'owner@example.com' }
    },
    expensive: 10,
    users: [
      { name: '李四', age: 25, active: true, roles: ['admin', 'user'], profile: { city: '上海', vip: true } },
      { name: '王五', age: 19, active: false, roles: ['guest'], profile: { city: '北京', vip: false } },
      { name: '赵六', age: 41, active: true, roles: ['user'], profile: { city: '深圳', vip: true } }
    ]
  };

  /* ============================================================
   * 内置模板
   * ============================================================ */
  var TEMPLATES = {
    jsonpath: [
      '$.store.book[*].author',
      '$..author',
      '$.store.*',
      '$.store..price',
      '$..book[2]',
      '$..book[(@.length-1)]',
      '$..book[-1:]',
      '$..book[0,1]',
      '$..book[:2]',
      '$..book[?(@.isbn)]',
      '$..book[?(@.price<10)]',
      '$..book[?(@.price >= 10)]',
      '$..book[?(@.category=="fiction")]',
      '$..book[?(@.tags.indexOf("classic")>=0)]',
      '$..*',
      '$..[?(@.age > 20)]',
      '$.users[*].name',
      '$.users[?(@.active==true)].name',
      '$.users[?(@.profile.vip==true)].name',
      '$.users[*].roles[*]',
      '$.store.bicycle.color',
      '$.store.bicycle.parts.gears'
    ],
    jmespath: [
      'store.book[*].author',
      'store.book[?price < `10`].title',
      'store.book[?price >= `10`].title',
      'store.book[?category == \'fiction\'].title',
      'store.book[*].{title: title, price: price}',
      'store.book[].title',
      'length(store.book)',
      'max_by(store.book, &price).title',
      'min_by(store.book, &price).title',
      'sort_by(store.book, &price)[*].title',
      'store.book[*].[title, price]',
      'users[?active == `true`].name',
      'users[*].profile.city',
      'users[?profile.vip == `true`].name',
      'store.book[0:2].title',
      'store.bicycle.parts',
      'users[?age > `20`].{name: name, age: age}',
      'sum(store.book[*].price)',
      'avg(store.book[*].price)',
      'store.book[?contains(tags, \'classic\')].title'
    ]
  };

  /* ============================================================
   * 自定义模板（localStorage）
   * ============================================================ */
  var CUSTOM_KEY = 'jsonpath_custom_templates_v1';
  var customTemplates = { jsonpath: [], jmespath: [] };

  function loadCustomTemplates() {
    try {
      var raw = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        ['jsonpath', 'jmespath'].forEach(function (engine) {
          var arr = Array.isArray(raw[engine]) ? raw[engine] : [];
          customTemplates[engine] = arr.filter(function (x) {
            return typeof x === 'string' && x.trim();
          }).slice(0, 80);
        });
      }
    } catch (e) {
      customTemplates = { jsonpath: [], jmespath: [] };
    }
  }

  function saveCustomTemplates() {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(customTemplates));
    } catch (e) {}
  }

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    engine: 'jsonpath',
    query: '$.store.book[*].author',
    jsonText: '',
    parsed: null,
    result: null,
    unique: false,
    sortKeys: false,
    maxResults: 500,
    indent: 2,
    activeTab: 'json',
    templateFilter: 'all'
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var engineGridEl   = $('jp-engine-grid');
  var queryInputEl   = $('jp-query');
  var runBtn         = $('jp-run');
  var queryHintEl    = $('jp-query-hint');
  var templateEl     = $('jp-templates');
  var templateSearchEl = $('jp-template-search');
  var templateFilterEl = $('jp-template-filter');
  var saveTemplateBtn = $('jp-save-template');
  var exportTemplatesBtn = $('jp-export-templates');
  var importTemplatesInput = $('jp-import-templates');

  var uniqueEl       = $('jp-unique');
  var sortKeysEl     = $('jp-sort-keys');
  var maxResultsEl   = $('jp-max-results');
  var indentEl       = $('jp-indent');

  var copyResultBtn  = $('jp-copy-result');
  var copyPathsBtn   = $('jp-copy-paths');
  var dlJsonBtn      = $('jp-dl-json');
  var dlPathsBtn     = $('jp-dl-paths');
  var copyFirstBtn   = $('jp-copy-first');
  var clearJsonBtn   = $('jp-clear-json');

  var historyEl      = $('jp-history');
  var historyCountEl = $('jp-history-count');
  var historyClearBtn= $('jp-history-clear');
  var statsEl        = $('jp-stats');

  var loadSampleBtn  = $('jp-load-sample');
  var formatJsonBtn  = $('jp-format-json');
  var pasteJsonBtn   = $('jp-paste-json');
  var fileInput      = $('jp-file-input');

  var jsonInputEl    = $('jp-json-input');
  var inputErrorEl   = $('jp-input-error');

  var resultMetaEl   = $('jp-result-meta');
  var outputJsonEl   = $('jp-output-json');
  var outputPathsEl  = $('jp-output-paths');
  var outputRawEl    = $('jp-output-raw');

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.jp-tab'));
  var panes = {
    json:  $('jp-pane-json'),
    paths: $('jp-pane-paths'),
    raw:   $('jp-pane-raw')
  };

  /* ============================================================
   * JSON 解析（容错）
   * ============================================================ */
  function preprocessJson(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    s = s.replace(/^\uFEFF/, '');
    s = s.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*/g, function (m, str) { return str ? str : ''; });
    s = s.replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\//g, function (m, str) { return str ? str : ''; });
    s = s.replace(/,\s*([}\]])/g, '$1');
    s = s.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'(?=\s*[:,\}\]])/g, function (m, inner) {
      return '"' + inner.replace(/"/g, '\\"') + '"';
    });
    s = s.replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3');
    return s;
  }

  function parseJsonInput() {
    var text = jsonInputEl.value;
    inputErrorEl.hidden = true;
    if (!text.trim()) {
      inputErrorEl.hidden = false;
      inputErrorEl.textContent = '请输入 JSON 数据';
      return null;
    }
    try {
      return JSON.parse(text);
    } catch (firstErr) {
      try {
        var fixed = preprocessJson(text);
        return JSON.parse(fixed);
      } catch (secondErr) {
        inputErrorEl.hidden = false;
        inputErrorEl.textContent = 'JSON 解析失败：' + firstErr.message;
        return null;
      }
    }
  }

  /* ============================================================
   * 引擎适配
   * ============================================================ */
  function hasJmesPath() {
    return !!(window.jmespath && typeof window.jmespath.search === 'function');
  }

  function queryJsonPath(data, expr) {
    var results = [];
    var paths = [];

    if (typeof window.JSONPath === 'function') {
      try {
        var res = window.JSONPath({
          path: expr,
          json: data,
          resultType: 'all',
          wrap: true
        });
        if (Array.isArray(res)) {
          res.forEach(function (item) {
            if (item && Object.prototype.hasOwnProperty.call(item, 'value')) {
              results.push(item.value);
              paths.push(item.path || '');
            } else {
              results.push(item);
              paths.push('');
            }
          });
          return { values: results, paths: paths };
        }
      } catch (e) {}
    }

    if (window.JSONPath && typeof window.JSONPath.JSONPath === 'function') {
      try {
        var res2 = window.JSONPath.JSONPath({ path: expr, json: data, resultType: 'all' });
        if (Array.isArray(res2)) {
          res2.forEach(function (item) {
            if (item && Object.prototype.hasOwnProperty.call(item, 'value')) {
              results.push(item.value);
              paths.push(item.path || '');
            } else {
              results.push(item);
              paths.push('');
            }
          });
          return { values: results, paths: paths };
        }
      } catch (e) {}
    }

    if (window.jsonpath && typeof window.jsonpath.query === 'function') {
      if (typeof window.jsonpath.nodes === 'function') {
        try {
          var nodes = window.jsonpath.nodes(data, expr);
          if (Array.isArray(nodes)) {
            nodes.forEach(function (n) {
              results.push(n.value);
              paths.push(Array.isArray(n.path) ? ('$' + n.path.map(function (seg) {
                return typeof seg === 'number' ? '[' + seg + ']' : '.' + seg;
              }).join('')) : String(n.path || ''));
            });
            return { values: results, paths: paths };
          }
        } catch (e) {}
      }
      var vals = window.jsonpath.query(data, expr);
      if (Array.isArray(vals)) {
        return { values: vals, paths: vals.map(function () { return ''; }) };
      }
      return { values: [vals], paths: [''] };
    }

    if (typeof window.JSONPath === 'function') {
      var out = window.JSONPath(expr, data);
      if (Array.isArray(out)) return { values: out, paths: out.map(function () { return ''; }) };
      return { values: [out], paths: [''] };
    }

    throw new Error('JSONPath 库未加载或接口不兼容');
  }

  function queryJmesPath(data, expr) {
    if (!hasJmesPath()) throw new Error('JMESPath 库未加载，请检查 js/libs/jmespath.min.js');
    var res = window.jmespath.search(data, expr);
    var values = [];
    var paths = [];
    if (Array.isArray(res)) {
      res.forEach(function (v, idx) {
        values.push(v);
        paths.push('[' + idx + ']');
      });
    } else {
      values.push(res);
      paths.push('$');
    }
    return { values: values, paths: paths };
  }

  /* ============================================================
   * 结果处理
   * ============================================================ */
  function sortObjectKeys(obj) {
    if (!isObject(obj)) return obj;
    if (Array.isArray(obj)) return obj.map(sortObjectKeys);
    var keys = Object.keys(obj).sort();
    var out = {};
    keys.forEach(function (k) { out[k] = sortObjectKeys(obj[k]); });
    return out;
  }

  function dedupeWithPaths(values, paths) {
    var seen = {};
    var outValues = [];
    var outPaths = [];
    values.forEach(function (v, idx) {
      var key;
      try { key = JSON.stringify(v); } catch (e) { key = String(v); }
      if (key === undefined) key = 'undefined';
      if (!seen[key]) {
        seen[key] = true;
        outValues.push(v);
        outPaths.push(paths[idx] || '');
      }
    });
    return { values: outValues, paths: outPaths };
  }

  function isSimplePrimitive(v) {
    return v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
  }

  /* ============================================================
   * 执行查询
   * ============================================================ */
  var queryTimer = null;

  function runQuery(fromUser) {
    state.engine = getActiveEngine();
    state.query = queryInputEl.value.trim();
    state.unique = uniqueEl.checked;
    state.sortKeys = sortKeysEl.checked;
    state.maxResults = Math.max(1, parseInt(maxResultsEl.value, 10) || 500);
    state.indent = parseInt(indentEl.value, 10);

    inputErrorEl.hidden = true;
    if (!jsonInputEl.value.trim()) {
      resetOutput('等待输入 JSON');
      return;
    }

    var data = parseJsonInput();
    if (data === null) {
      resetOutput('JSON 解析错误');
      return;
    }
    state.parsed = data;

    if (!state.query) {
      resetOutput('请输入查询表达式');
      return;
    }

    var t0 = performance.now();
    var rawResult;
    try {
      if (state.engine === 'jsonpath') {
        rawResult = queryJsonPath(data, state.query);
      } else {
        rawResult = queryJmesPath(data, state.query);
      }
    } catch (err) {
      resetOutput('查询错误');
      outputJsonEl.textContent = '// 查询失败\n// ' + (err && err.message || err);
      outputPathsEl.innerHTML = '<div class="jp-empty-small">查询出错：' + escapeHtml(err && err.message || err) + '</div>';
      outputRawEl.textContent = '';
      resultMetaEl.textContent = '查询出错';
      statsEl.textContent = '错误：' + (err && err.message || err);
      toast('查询失败：' + (err && err.message || err));
      return;
    }

    var duration = performance.now() - t0;
    var values = rawResult.values || [];
    var paths = rawResult.paths || [];

    if (values.length > state.maxResults) {
      values = values.slice(0, state.maxResults);
      paths = paths.slice(0, state.maxResults);
    }

    if (state.sortKeys) {
      values = values.map(sortObjectKeys);
    }
    if (state.unique) {
      var deduped = dedupeWithPaths(values, paths);
      values = deduped.values;
      paths = deduped.paths;
    }

    state.result = {
      values: values,
      paths: paths,
      count: values.length,
      duration: duration,
      engine: state.engine,
      query: state.query
    };

    renderResult();

    if (fromUser) {
      pushHistory(state.jsonText, state.engine, state.query);
      toast('查询完成：' + values.length + ' 条结果 · ' + duration.toFixed(1) + 'ms');
    }
  }

  function resetOutput(meta) {
    outputJsonEl.textContent = '';
    outputRawEl.textContent = '';
    outputPathsEl.innerHTML = '<div class="jp-empty-small">查询后显示匹配路径</div>';
    resultMetaEl.textContent = meta || '尚未查询';
    statsEl.textContent = meta || '等待输入';
    state.result = null;
  }

  /* ============================================================
   * 结果渲染
   * ============================================================ */
  function formatJson(value) {
    if (state.indent === 0) {
      try { return JSON.stringify(value); } catch (e) { return String(value); }
    }
    try {
      return JSON.stringify(value, null, state.indent);
    } catch (e) {
      return String(value);
    }
  }

  function renderResult() {
    var r = state.result;
    if (!r) return;

    var displayValue;
    if (r.values.length === 1) {
      displayValue = r.values[0];
    } else {
      displayValue = r.values;
    }

    var jsonStr = formatJson(displayValue);
    outputJsonEl.textContent = jsonStr;
    if (window.hljs && typeof window.hljs.highlight === 'function') {
      try {
        var hl = window.hljs.highlight(jsonStr, { language: 'json', ignoreIllegals: true });
        outputJsonEl.innerHTML = hl.value;
      } catch (e) {}
    }

    var rawLines = r.values.map(function (v) {
      if (isSimplePrimitive(v)) return String(v);
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    });
    outputRawEl.textContent = rawLines.join('\n');

    if (!r.paths.length || r.paths.every(function (p) { return !p; })) {
      outputPathsEl.innerHTML = '<div class="jp-empty-small">当前引擎或库未提供匹配路径信息' +
        (r.engine === 'jmespath' ? '（JMESPath 仅返回结果，不返回路径）' : '') + '</div>';
    } else {
      var html = '';
      r.paths.forEach(function (p, idx) {
        var v = r.values[idx];
        var preview;
        if (isSimplePrimitive(v)) preview = String(v);
        else {
          try { preview = JSON.stringify(v); } catch (e) { preview = String(v); }
          if (preview.length > 60) preview = preview.slice(0, 60) + '…';
        }
        html += '<div class="jp-path-item" data-path="' + escapeHtml(p || '') + '" title="点击复制路径">' +
          '<span class="jp-path-idx">#' + (idx + 1) + '</span>' +
          '<span class="jp-path-str">' + escapeHtml(p || '—') + '</span>' +
          '<span class="jp-path-val" title="' + escapeHtml(preview) + '">' + escapeHtml(preview) + '</span>' +
          '</div>';
      });
      outputPathsEl.innerHTML = html;
    }

    resultMetaEl.textContent = r.count + ' 条结果 · ' + r.duration.toFixed(1) + ' ms · ' + (r.engine === 'jsonpath' ? 'JSONPath' : 'JMESPath');
    statsEl.textContent = '结果 ' + r.count + ' 条 · ' + r.duration.toFixed(1) + ' ms';
  }

  /* ============================================================
   * 引擎切换 & 模板
   * ============================================================ */
  function getActiveEngine() {
    var btn = engineGridEl.querySelector('.jp-engine-btn.active');
    return btn ? btn.dataset.engine : 'jsonpath';
  }

  function getTemplateList() {
    var builtin = (TEMPLATES[state.engine] || []).map(function (expr) {
      return { expr: expr, custom: false };
    });
    var custom = (customTemplates[state.engine] || []).map(function (expr) {
      return { expr: expr, custom: true };
    });
    var all = builtin.concat(custom);
    var q = templateSearchEl ? templateSearchEl.value.trim().toLowerCase() : '';
    var filter = state.templateFilter || 'all';

    return all.filter(function (item) {
      if (filter === 'builtin' && item.custom) return false;
      if (filter === 'custom' && !item.custom) return false;
      if (q && item.expr.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function buildTemplates() {
    var list = getTemplateList();
    if (!list.length) {
      templateEl.innerHTML = '<div class="jp-empty-small">没有匹配的模板</div>';
      return;
    }

    var html = '';
    list.forEach(function (item) {
      var expr = item.expr;
      html += '<div class="jp-tpl-wrap" data-expr="' + escapeHtml(expr) + '" data-custom="' + (item.custom ? '1' : '0') + '">' +
        '<button type="button" class="jp-tpl' + (item.custom ? ' custom' : '') + '" data-expr="' + escapeHtml(expr) + '" title="点击填入并查询：' + escapeHtml(expr) + '">' +
          '<span class="jp-tpl-text">' + escapeHtml(expr) + '</span>' +
        '</button>' +
        '<button type="button" class="jp-tpl-copy" title="复制表达式" aria-label="复制表达式">📋</button>' +
        (item.custom ? '<button type="button" class="jp-tpl-del" title="删除自定义模板" aria-label="删除自定义模板">✕</button>' : '') +
      '</div>';
    });
    templateEl.innerHTML = html;
  }

  function saveCurrentTemplate() {
    var expr = queryInputEl.value.trim();
    if (!expr) { toast('表达式为空'); return; }

    var engine = state.engine;
    var builtin = TEMPLATES[engine] || [];
    var arr = customTemplates[engine] || [];

    if (builtin.indexOf(expr) >= 0 || arr.indexOf(expr) >= 0) {
      toast('模板已存在');
      return;
    }

    arr.unshift(expr);
    customTemplates[engine] = arr.slice(0, 80);
    saveCustomTemplates();
    buildTemplates();
    toast('已收藏当前表达式');
  }

  function deleteCustomTemplate(expr) {
    var engine = state.engine;
    var arr = customTemplates[engine] || [];
    customTemplates[engine] = arr.filter(function (x) { return x !== expr; });
    saveCustomTemplates();
    buildTemplates();
    toast('已删除自定义模板');
  }

  engineGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.jp-engine-btn');
    if (!btn) return;
    var engine = btn.dataset.engine;
    if (engine === state.engine) return;

    state.engine = engine;
    Array.prototype.forEach.call(engineGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });

    if (engine === 'jmespath') {
      queryInputEl.value = 'store.book[*].author';
      queryHintEl.textContent = 'JMESPath 语法，支持 projections、filters、functions（如 sort_by、contains）。';
    } else {
      queryInputEl.value = '$.store.book[*].author';
      queryHintEl.textContent = 'JSONPath 语法，支持 $.. 递归、[*] 通配、[?(@.price<10)] 过滤。';
    }

    buildTemplates();
    runQuery(false);
  });

  templateEl.addEventListener('click', function (e) {
    var del = e.target.closest('.jp-tpl-del');
    if (del) {
      var wrapDel = del.closest('.jp-tpl-wrap');
      if (wrapDel) deleteCustomTemplate(wrapDel.dataset.expr);
      return;
    }

    var copyBtn = e.target.closest('.jp-tpl-copy');
    if (copyBtn) {
      var wrapCopy = copyBtn.closest('.jp-tpl-wrap');
      if (wrapCopy) copyText(wrapCopy.dataset.expr);
      return;
    }

    var btn = e.target.closest('.jp-tpl');
    if (!btn) return;
    queryInputEl.value = btn.dataset.expr;
    runQuery(true);
  });

  if (templateSearchEl) {
    templateSearchEl.addEventListener('input', function () {
      buildTemplates();
    });
  }

  if (templateFilterEl) {
    templateFilterEl.addEventListener('click', function (e) {
      var chip = e.target.closest('.jp-chip');
      if (!chip) return;
      state.templateFilter = chip.dataset.filter || 'all';
      Array.prototype.forEach.call(templateFilterEl.querySelectorAll('.jp-chip'), function (c) {
        c.classList.toggle('active', c === chip);
      });
      buildTemplates();
    });
  }

  if (saveTemplateBtn) {
    saveTemplateBtn.addEventListener('click', saveCurrentTemplate);
  }

  if (exportTemplatesBtn) {
    exportTemplatesBtn.addEventListener('click', function () {
      var payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        custom: customTemplates,
        builtin: TEMPLATES
      };
      downloadBlob(
        new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
        'jsonpath-templates-' + Date.now() + '.json'
      );
      toast('已导出模板 JSON');
    });
  }

  if (importTemplatesInput) {
    importTemplatesInput.addEventListener('change', function () {
      var f = this.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var data = JSON.parse(ev.target.result);
          var src = (data && data.custom) ? data.custom : data;
          if (!src || typeof src !== 'object') throw new Error('格式不正确');

          var added = 0;
          ['jsonpath', 'jmespath'].forEach(function (engine) {
            var arr = Array.isArray(src[engine]) ? src[engine] : [];
            arr.forEach(function (expr) {
              if (typeof expr !== 'string') return;
              expr = expr.trim();
              if (!expr) return;
              var target = customTemplates[engine];
              var builtin = TEMPLATES[engine] || [];
              if (target.indexOf(expr) === -1 && builtin.indexOf(expr) === -1) {
                target.push(expr);
                added++;
              }
            });
          });

          saveCustomTemplates();
          buildTemplates();
          toast('模板已导入，新增 ' + added + ' 条');
        } catch (err) {
          toast('导入失败：' + err.message);
        }
      };
      reader.readAsText(f);
      this.value = '';
    });
  }

  /* ============================================================
   * Tab 切换
   * ============================================================ */
  function setTab(name) {
    state.activeTab = name;
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.dataset.tab); });
  });

  /* ============================================================
   * 输入事件
   * ============================================================ */
  queryInputEl.addEventListener('input', function () {
    clearTimeout(queryTimer);
    queryTimer = setTimeout(function () { runQuery(false); }, 220);
  });
  queryInputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      runQuery(true);
    }
  });

  jsonInputEl.addEventListener('input', function () {
    clearTimeout(queryTimer);
    queryTimer = setTimeout(function () { runQuery(false); }, 300);
  });

  [uniqueEl, sortKeysEl].forEach(function (el) {
    el.addEventListener('change', function () { runQuery(false); });
  });
  maxResultsEl.addEventListener('change', function () { runQuery(false); });
  indentEl.addEventListener('change', function () { runQuery(false); });

  runBtn.addEventListener('click', function () { runQuery(true); });

  /* ============================================================
   * 示例 / 格式化 / 清空 / 粘贴 / 导入
   * ============================================================ */
  function loadSample() {
    jsonInputEl.value = JSON.stringify(SAMPLE_JSON, null, 2);
    state.engine = 'jsonpath';
    Array.prototype.forEach.call(engineGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.engine === 'jsonpath');
    });
    state.query = '$.store.book[*].author';
    queryInputEl.value = state.query;
    queryHintEl.textContent = 'JSONPath 语法，支持 $.. 递归、[*] 通配、[?(@.price<10)] 过滤。';
    buildTemplates();
    runQuery(false);
    resultMetaEl.textContent = '已载入书店示例';
    toast('已载入示例 JSON');
  }
  loadSampleBtn.addEventListener('click', loadSample);

  formatJsonBtn.addEventListener('click', function () {
    var data = parseJsonInput();
    if (data === null) return;
    jsonInputEl.value = JSON.stringify(data, null, 2);
    toast('已格式化 JSON');
    runQuery(false);
  });

  clearJsonBtn.addEventListener('click', function () {
    jsonInputEl.value = '';
    inputErrorEl.hidden = true;
    resetOutput('等待输入 JSON');
    toast('已清空 JSON');
  });

  pasteJsonBtn.addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (text) {
        jsonInputEl.value = text;
        runQuery(false);
        toast('已从剪贴板读取');
      }).catch(function () { toast('无法读取剪贴板，请手动粘贴'); });
    } else {
      toast('当前浏览器不支持读取剪贴板');
    }
  });

  fileInput.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      jsonInputEl.value = e.target.result;
      runQuery(false);
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
    this.value = '';
  });

  jsonInputEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  jsonInputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.(json|txt)$/i.test(f.name)) { toast('请拖入 .json 或 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      jsonInputEl.value = ev.target.result;
      runQuery(false);
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
  });

  /* ============================================================
   * 复制与下载
   * ============================================================ */
  function getResultJsonString() {
    if (!state.result) return '';
    var val = state.result.values.length === 1 ? state.result.values[0] : state.result.values;
    return formatJson(val);
  }
  function getPathsString() {
    if (!state.result) return '';
    return state.result.paths.filter(Boolean).join('\n');
  }

  copyResultBtn.addEventListener('click', function () {
    if (!state.result) { toast('还没有查询结果'); return; }
    copyText(getResultJsonString());
  });

  copyPathsBtn.addEventListener('click', function () {
    if (!state.result) { toast('还没有查询结果'); return; }
    var text = getPathsString();
    if (!text) { toast('当前引擎未返回路径'); return; }
    copyText(text);
  });

  copyFirstBtn.addEventListener('click', function () {
    if (!state.result || !state.result.values.length) { toast('还没有查询结果'); return; }
    var v = state.result.values[0];
    if (isSimplePrimitive(v)) copyText(String(v));
    else copyText(formatJson(v));
  });

  dlJsonBtn.addEventListener('click', function () {
    if (!state.result) { toast('还没有查询结果'); return; }
    var val = state.result.values.length === 1 ? state.result.values[0] : state.result.values;
    var payload = {
      engine: state.result.engine,
      query: state.result.query,
      count: state.result.count,
      durationMs: Number(state.result.duration.toFixed(2)),
      result: val
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      'jsonpath-result-' + Date.now() + '.json'
    );
    toast('已下载结果 JSON');
  });

  dlPathsBtn.addEventListener('click', function () {
    if (!state.result) { toast('还没有查询结果'); return; }
    var text = getPathsString();
    if (!text) { toast('当前引擎未返回路径'); return; }
    downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'jsonpath-paths-' + Date.now() + '.txt');
    toast('已下载路径 TXT');
  });

  /* 路径点击复制 */
  outputPathsEl.addEventListener('click', function (e) {
    var item = e.target.closest('.jp-path-item');
    if (!item) return;
    var p = item.dataset.path;
    if (p) copyText(p);
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'jsonpath_query_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function pushHistory(jsonText, engine, query) {
    if (!query) return;
    var preview = engine + ' | ' + query;
    if (historyData[0] && historyData[0].engine === engine && historyData[0].query === query && historyData[0].jsonText === jsonText) return;
    historyData = historyData.filter(function (h) {
      return !(h.engine === engine && h.query === query);
    });
    historyData.unshift({
      engine: engine,
      query: query,
      jsonText: jsonText,
      preview: preview,
      time: Date.now()
    });
    if (historyData.length > 20) historyData.length = 20;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    historyCountEl.textContent = historyData.length;
    if (!historyData.length) {
      historyEl.innerHTML = '<div class="jp-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="jp-history-item" data-idx="' + idx + '" title="' + escapeHtml(h.preview) + '">' +
        ts + ' · ' + escapeHtml(h.preview) + '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.jp-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    if (h.jsonText) jsonInputEl.value = h.jsonText;
    if (h.engine) {
      state.engine = h.engine;
      Array.prototype.forEach.call(engineGridEl.children, function (b) {
        b.classList.toggle('active', b.dataset.engine === h.engine);
      });
      buildTemplates();
    }
    queryInputEl.value = h.query || '';
    runQuery(false);
    toast('已恢复历史查询');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runQuery(true);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runQuery(true);
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      copyResultBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      dlJsonBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  loadCustomTemplates();
  buildTemplates();
  renderHistory();

  if (!jsonInputEl.value.trim()) {
    loadSample();
  }
})();
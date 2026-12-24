/* js/type-generator.js —— 类型声明生成器（JSON → TS / Zod / JSON Schema / JSDoc） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('tg-toast');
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

  /* ============================================================
   * 模板数据
   * ============================================================ */
  var TEMPLATES = {
    user: {
      id: 1,
      name: '张三',
      email: 'zhangsan@example.com',
      age: 28,
      active: true,
      createdAt: '2024-01-15T08:30:00Z',
      tags: ['vip', 'new'],
      profile: {
        avatar: 'https://example.com/avatar.png',
        bio: '热爱技术，专注前端开发',
        website: 'https://www.example.com'
      },
      address: {
        province: '上海',
        city: '上海',
        zip: '200000',
        details: '浦东新区张江路 88 号'
      }
    },
    product: [
      {
        id: 'P001',
        name: '星辰云 Pro 套餐',
        price: 99.00,
        currency: 'CNY',
        stock: 1000,
        onSale: true,
        specs: { cpu: '4核', memory: '8GB', disk: '100GB SSD' },
        tags: ['热销', '企业级']
      },
      {
        id: 'P002',
        name: '星辰云 基础版',
        price: 29.00,
        currency: 'CNY',
        stock: 5000,
        onSale: true,
        specs: { cpu: '2核', memory: '4GB', disk: '50GB SSD' },
        tags: ['入门']
      }
    ],
    api: {
      code: 0,
      message: 'success',
      data: {
        total: 100,
        page: 1,
        pageSize: 20,
        list: [
          { id: 1, title: '文章 A', createdAt: '2024-01-01' },
          { id: 2, title: '文章 B', createdAt: '2024-01-02' }
        ]
      },
      requestId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
    },
    config: {
      app: { name: '我的应用', version: '1.0.0', env: 'production' },
      server: { host: '0.0.0.0', port: 8080, cors: true },
      database: { host: 'localhost', port: 5432, user: 'admin', password: '******' },
      features: { analytics: true, darkMode: true, notifications: false }
    },
    order: {
      orderId: 'ORD-20240115-001',
      customer: { id: 1, name: '张三', phone: '13800138000', address: { province: '上海', city: '上海', street: '张江路 88 号' } },
      items: [
        { productId: 'P001', name: '星辰云 Pro', price: 99, quantity: 2, subtotal: 198 },
        { productId: 'P002', name: '星辰云 基础版', price: 29, quantity: 1, subtotal: 29 }
      ],
      total: 227,
      status: 'paid',
      paidAt: '2024-01-15T10:30:00Z',
      remark: null
    },
    mixed: {
      id: 1,
      value: [1, 'two', true, null, { a: 1 }],
      results: [
        { type: 'success', data: { id: 1, name: 'A' } },
        { type: 'error', message: 'failed', code: 500 }
      ],
      meta: { count: 2, timestamp: 1705314600000 }
    }
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl      = $('tg-input');
  var inputErrorEl = $('tg-input-error');
  var codeInnerEl  = $('tg-code-inner');
  var schemaInnerEl= $('tg-schema-inner');
  var codeStatusEl = $('tg-code-status');
  var codeStatsEl  = $('tg-code-stats');
  var statsEl      = $('tg-stats');
  var fieldsTreeEl = $('tg-fields-tree');

  var tplGridEl    = $('tg-tpl-grid');
  var rootNameEl   = $('tg-root-name');
  var outputFormatEl = $('tg-output-format');
  var propStyleEl  = $('tg-prop-style');
  var indentEl     = $('tg-indent');
  var optionalEl   = $('tg-optional');
  var readonlyEl   = $('tg-readonly');
  var exportEl     = $('tg-export');
  var semicolonEl  = $('tg-semicolon');
  var splitEl      = $('tg-split');
  var isoDateEl    = $('tg-iso-date');
  var nullableEl   = $('tg-nullable');
  var commentsEl   = $('tg-comments');
  var checkTsEl    = $('tg-check-ts');

  var generateBtn  = $('tg-generate');
  var copyBtn      = $('tg-copy');
  var dlTsBtn      = $('tg-download-ts');
  var dlSchemaBtn  = $('tg-download-schema');
  var dlHtmlBtn    = $('tg-download-html');
  var clearBtn     = $('tg-clear');
  var pasteBtn     = $('tg-paste-btn');
  var fileInput    = $('tg-file-input');
  var historyEl    = $('tg-history');
  var historyCountEl = $('tg-history-count');
  var historyClearBtn = $('tg-history-clear');

  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.tg-tab-btn'));
  var panes = {
    input: $('tg-pane-input'),
    code: $('tg-pane-code'),
    fields: $('tg-pane-fields'),
    schema: $('tg-pane-schema')
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var lastCode = '';
  var lastSchema = '';
  var lastData = null;
  var renderTimer = null;
  var activeTab = 'input';

  /* ============================================================
   * 解析 JSON（容错）
   * ============================================================ */
  function preprocessJson(text) {
    var s = String(text || '').trim();
    if (!s) return '';
    // 去 BOM
    s = s.replace(/^\uFEFF/, '');
    // 去 // 注释（不误伤字符串内）
    s = s.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*/g, function (m, str) {
      return str ? str : '';
    });
    // 去 /* */ 注释
    s = s.replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\//g, function (m, str) {
      return str ? str : '';
    });
    // 去掉尾部多余逗号（} 或 ] 前的逗号）
    s = s.replace(/,\s*([}\]])/g, '$1');
    // 单引号键/值 → 双引号
    s = s.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'(?=\s*[:,\}\]])/g, function (m, inner) {
      return '"' + inner.replace(/"/g, '\\"') + '"';
    });
    // 键名不加引号 → 加双引号（例如 { name: "x" }）
    s = s.replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3');
    return s;
  }

  function parseInputSamples(text) {
    // 多份 JSON 样本用 --- 分隔
    var segments = String(text || '').split(/^\s*---\s*$/m).map(function (s) { return s.trim(); }).filter(Boolean);
    var samples = [];
    var errors = [];
    segments.forEach(function (seg, idx) {
      var fixed = preprocessJson(seg);
      if (!fixed) return;
      try {
        var obj = JSON.parse(fixed);
        samples.push(obj);
      } catch (err) {
        errors.push('样本 ' + (idx + 1) + ' 解析失败：' + err.message);
      }
    });
    if (segments.length === 0) {
      return { samples: [], errors: ['输入为空'] };
    }
    if (samples.length === 0 && errors.length) {
      return { samples: [], errors: errors };
    }
    return { samples: samples, errors: [] };
  }

  /* ============================================================
   * 类型推断与合并
   * ============================================================ */
  function isISOString(s) {
    if (typeof s !== 'string') return false;
    return /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(s);
  }

  function classifyPrimitive(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v; // string | number | boolean | undefined
  }

  function describeValueType(v, allowIsoDate) {
    if (v === null) return 'null';
    var t = typeof v;
    if (t === 'string') {
      if (allowIsoDate && isISOString(v)) return 'Date';
      return 'string';
    }
    if (t === 'number') return 'number';
    if (t === 'boolean') return 'boolean';
    if (Array.isArray(v)) return 'array';
    if (t === 'object') return 'object';
    return 'unknown';
  }

  /* 合并两个类型描述 */
  function mergeTypeDescs(a, b) {
    if (!a) return b;
    if (!b) return a;

    // 基础类型
    if (a.kind === 'primitive' && b.kind === 'primitive') {
      if (a.type === b.type) return { kind: 'primitive', type: a.type };
      var set = {};
      set[a.type] = true;
      set[b.type] = true;
      var list = Object.keys(set);
      // 如果包含 null 和其他类型，仍作为联合保留
      return { kind: 'union', types: list };
    }

    if (a.kind === 'union') {
      var arrA = a.types.slice();
      if (b.kind === 'union') {
        b.types.forEach(function (t) { if (arrA.indexOf(t) === -1) arrA.push(t); });
      } else if (b.kind === 'primitive') {
        if (arrA.indexOf(b.type) === -1) arrA.push(b.type);
      } else {
        // 遇到 object/array 时，把 kind 提升
        if (b.kind === 'object') {
          var existingObj = a.obj || null;
          return {
            kind: 'union',
            types: arrA,
            obj: existingObj ? mergeObjects(existingObj, b.obj) : b.obj,
            array: a.array || null
          };
        }
        if (b.kind === 'array') {
          return {
            kind: 'union',
            types: arrA,
            obj: a.obj || null,
            array: a.array ? mergeArrayTypes(a.array, b.array) : b.array
          };
        }
      }
      return { kind: 'union', types: arrA, obj: a.obj || null, array: a.array || null };
    }

    if (b.kind === 'union') {
      var arrB = b.types.slice();
      if (a.kind === 'primitive' && arrB.indexOf(a.type) === -1) arrB.push(a.type);
      return {
        kind: 'union',
        types: arrB,
        obj: a.obj || b.obj || null,
        array: a.array || b.array || null
      };
    }

    if (a.kind === 'object' && b.kind === 'object') {
      return { kind: 'object', obj: mergeObjects(a.obj, b.obj) };
    }

    if (a.kind === 'array' && b.kind === 'array') {
      return { kind: 'array', array: mergeArrayTypes(a.array, b.array) };
    }

    // 不同 kind：转为 union 标记
    return {
      kind: 'union',
      types: ['mixed'],
      obj: a.obj || b.obj || null,
      array: a.array || b.array || null
    };
  }

  function mergeObjects(oA, oB) {
    var keys = {};
    Object.keys(oA).forEach(function (k) { keys[k] = true; });
    Object.keys(oB).forEach(function (k) { keys[k] = true; });

    var result = {};
    Object.keys(keys).forEach(function (k) {
      var inA = Object.prototype.hasOwnProperty.call(oA, k);
      var inB = Object.prototype.hasOwnProperty.call(oB, k);
      if (inA && inB) {
        result[k] = {
          desc: mergeTypeDescs(oA[k].desc, oB[k].desc),
          optional: oA[k].optional && oB[k].optional
        };
      } else if (inA) {
        result[k] = { desc: oA[k].desc, optional: true };
      } else {
        result[k] = { desc: oB[k].desc, optional: true };
      }
    });
    return result;
  }

  function mergeArrayTypes(a, b) {
    return { item: mergeTypeDescs(a.item, b.item) };
  }

  /* 从值构造类型描述 */
  function describeValue(v, options) {
    if (v === null) return { kind: 'primitive', type: 'null' };
    if (Array.isArray(v)) {
      if (v.length === 0) {
        return { kind: 'array', array: { item: { kind: 'primitive', type: 'unknown' } } };
      }
      var itemDesc = null;
      v.forEach(function (item) {
        var d = describeValue(item, options);
        itemDesc = itemDesc ? mergeTypeDescs(itemDesc, d) : d;
      });
      return { kind: 'array', array: { item: itemDesc } };
    }
    if (typeof v === 'object') {
      var obj = {};
      Object.keys(v).forEach(function (k) {
        obj[k] = { desc: describeValue(v[k], options), optional: false };
      });
      return { kind: 'object', obj: obj };
    }
    var t = classifyPrimitive(v);
    if (t === 'string' && options && options.isoDate && isISOString(v)) {
      return { kind: 'primitive', type: 'Date' };
    }
    return { kind: 'primitive', type: t };
  }

  function describeSamples(samples, options) {
    var desc = null;
    samples.forEach(function (sample, idx) {
      var d = describeValue(sample, options);
      desc = desc ? mergeTypeDescs(desc, d) : d;
    });
    return desc;
  }

  /* ============================================================
   * 命名风格转换
   * ============================================================ */
  function toCamelCase(s) {
    return String(s).replace(/[-_\s]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; })
      .replace(/^[A-Z]/, function (c) { return c.toLowerCase(); });
  }
  function toPascalCase(s) {
    var c = toCamelCase(s);
    return c.charAt(0).toUpperCase() + c.slice(1);
  }
  function toSnakeCase(s) {
    return String(s)
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[-\s]+/g, '_')
      .replace(/__+/g, '_')
      .toLowerCase();
  }
  function toKebabCase(s) {
    return String(s)
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[_\s]+/g, '-')
      .replace(/--+/g, '-')
      .toLowerCase();
  }

  function transformPropName(name, style) {
    if (style === 'preserve') return name;
    if (style === 'camel') return toCamelCase(name);
    if (style === 'pascal') return toPascalCase(name);
    if (style === 'snake') return toSnakeCase(name);
    if (style === 'kebab') return toKebabCase(name);
    return name;
  }

  function safeIdentifier(name) {
    var s = String(name || '').trim();
    if (!s) return 'Field';
    // 如果不是合法 TS 标识符，则转 PascalCase 并替换非法字符
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s)) {
      s = s.replace(/[^A-Za-z0-9_$]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; });
      if (!s) s = 'Field';
      if (/^[0-9]/.test(s)) s = 'T' + s;
      s = s.charAt(0).toUpperCase() + s.slice(1);
    }
    return s;
  }

  function quoteKeyIfNeeded(name) {
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) return name;
    return "'" + String(name).replace(/'/g, "\\'") + "'";
  }

  /* ============================================================
   * TS 类型转换与命名拆分
   * ============================================================ */
  function buildTypeRegistry(desc, rootName, options) {
    var registry = []; // [{ name, kind, obj, array }]
    var usedNames = {};
    var indentUnit = options.indentStr;

    function uniqueName(base) {
      base = safeIdentifier(base);
      if (!usedNames[base]) { usedNames[base] = true; return base; }
      var i = 2;
      while (usedNames[base + i]) i++;
      usedNames[base + i] = true;
      return base + i;
    }

    function registerObject(obj, suggestedName, depth) {
      var name = uniqueName(suggestedName);
      var entry = { name: name, kind: 'object', obj: obj, optional: 'all' };
      registry.push(entry);

      // 处理子字段
      Object.keys(obj).forEach(function (k) {
        var child = obj[k];
        processType(child.desc, capitalizeFieldName(k), depth + 1);
      });

      return name;
    }

    function capitalizeFieldName(k) {
      return safeIdentifier(toPascalCase(k));
    }

    function processType(d, suggestedName, depth) {
      if (!d) return 'unknown';
      if (d.kind === 'primitive') return d.type;
      if (d.kind === 'array') {
        var itemDesc = d.array && d.array.item ? d.array.item : { kind: 'primitive', type: 'unknown' };
        var inner = processType(itemDesc, suggestedName + 'Item', depth + 1);
        if (inner.indexOf(' ') !== -1 || inner.indexOf('|') !== -1 || inner.indexOf('&') !== -1) {
          return '(' + inner + ')[]';
        }
        return inner + '[]';
      }
      if (d.kind === 'object') {
        if (!options.split) {
          // 扁平内联
          var lines = [];
          Object.keys(d.obj).forEach(function (k) {
            var c = d.obj[k];
            var typeStr = processType(c.desc, safeIdentifier(toPascalCase(k)), depth + 1);
            var propName = transformPropName(k, options.propStyle);
            var propKey = quoteKeyIfNeeded(propName);
            var optionalMark = (options.optional === 'all' || (options.optional === 'mixed' && c.optional)) ? '?' : '';
            var ro = options.readonly ? 'readonly ' : '';
            lines.push(indentUnit.repeat(depth + 1) + ro + propKey + optionalMark + ': ' + typeStr + (options.semicolon ? ';' : ''));
          });
          return '{\n' + lines.join('\n') + '\n' + indentUnit.repeat(depth) + '}';
        } else {
          var name = registerObject(d.obj, suggestedName, depth);
          return name;
        }
      }
      if (d.kind === 'union') {
        var types = [];
        if (d.types) d.types.forEach(function (t) {
          if (t === 'mixed') return;
          if (t === 'null' && !options.nullable) return;
          if (types.indexOf(t) === -1) types.push(t);
        });
        if (d.obj && options.split) {
          var objName = registerObject(d.obj, suggestedName, depth);
          if (types.indexOf(objName) === -1) types.push(objName);
        } else if (d.obj) {
          var inlineObj = processType({ kind: 'object', obj: d.obj }, suggestedName, depth);
          if (types.indexOf(inlineObj) === -1) types.push(inlineObj);
        }
        if (d.array) {
          var arrType = processType({ kind: 'array', array: d.array }, suggestedName + 'Item', depth);
          if (types.indexOf(arrType) === -1) types.push(arrType);
        }
        if (!types.length) return 'unknown';
        if (types.length === 1) return types[0];
        return types.join(' | ');
      }
      return 'unknown';
    }

    return {
      registry: registry,
      processType: processType,
      registerRoot: function (rootDesc) {
        return processType(rootDesc, rootName, 0);
      }
    };
  }

  /* ============================================================
   * 生成 TS 代码
   * ============================================================ */
  function generateTypeScript(rootDesc, options) {
    var rootName = safeIdentifier(options.rootName || 'Root');
    var indentUnit = ' '.repeat(options.indent || 2);
    var opts = Object.assign({}, options, { indentStr: indentUnit });

    var builder = buildTypeRegistry(rootDesc, rootName, opts);

    // 处理根类型
    var rootTypeStr = '';
    var rootInterfaceName = rootName;
    var rootIsPrimitiveOrArray = false;

    if (rootDesc.kind === 'object' && opts.split) {
      builder.registerRoot(rootDesc);
      rootTypeStr = rootName;
    } else if (rootDesc.kind === 'object' && !opts.split) {
      rootIsPrimitiveOrArray = true;
      rootTypeStr = builder.processType(rootDesc, rootName, 0);
    } else {
      rootIsPrimitiveOrArray = true;
      rootTypeStr = builder.processType(rootDesc, rootName + 'Item', 0);
    }

    var parts = [];

    // 头部注释
    if (opts.comments) {
      parts.push('// 由类型声明生成器自动生成');
      parts.push('// 根类型：' + rootName + ' · 样本数：' + options.sampleCount + ' · 格式：' + options.outputFormat);
      parts.push('');
    }

    // interface / type 声明
    if (opts.outputFormat === 'interface') {
      if (rootIsPrimitiveOrArray) {
        parts.push((opts.export ? 'export ' : '') + 'type ' + rootName + ' = ' + rootTypeStr + (opts.semicolon ? ';' : ''));
      } else {
        // 先输出子 interface（逆序，根在后）
        var childInterfaces = builder.registry.filter(function (r) { return r.name !== rootName; });
        // 由于 child 可能嵌套更深，先输出深层
        var sortedChildren = childInterfaces.slice().sort(function (a, b) {
          return countDepth(b.obj) - countDepth(a.obj);
        });
        sortedChildren.forEach(function (r) {
          if (opts.comments) parts.push('// 字段对象：' + r.name);
          parts.push((opts.export ? 'export ' : '') + 'interface ' + r.name + ' {');
          Object.keys(r.obj).forEach(function (k) {
            var c = r.obj[k];
            var typeStr = builder.processType(c.desc, safeIdentifier(toPascalCase(k)), 1);
            var propName = transformPropName(k, opts.propStyle);
            var propKey = quoteKeyIfNeeded(propName);
            var optionalMark = (opts.optional === 'all' || (opts.optional === 'mixed' && c.optional)) ? '?' : '';
            var ro = opts.readonly ? 'readonly ' : '';
            parts.push(indentUnit + ro + propKey + optionalMark + ': ' + typeStr + (opts.semicolon ? ';' : ''));
          });
          parts.push('}');
          parts.push('');
        });

        // 根接口
        parts.push((opts.export ? 'export ' : '') + 'interface ' + rootName + ' {');
        Object.keys(rootDesc.obj).forEach(function (k) {
          var c = rootDesc.obj[k];
          var typeStr = builder.processType(c.desc, safeIdentifier(toPascalCase(k)), 1);
          var propName = transformPropName(k, opts.propStyle);
          var propKey = quoteKeyIfNeeded(propName);
          var optionalMark = (opts.optional === 'all' || (opts.optional === 'mixed' && c.optional)) ? '?' : '';
          var ro = opts.readonly ? 'readonly ' : '';
          parts.push(indentUnit + ro + propKey + optionalMark + ': ' + typeStr + (opts.semicolon ? ';' : ''));
        });
        parts.push('}');
      }
    } else if (opts.outputFormat === 'type') {
      // 先子后根
      var childTypes = builder.registry.filter(function (r) { return r.name !== rootName; });
      var sortedChildTypes = childTypes.slice().sort(function (a, b) {
        return countDepth(b.obj) - countDepth(a.obj);
      });
      sortedChildTypes.forEach(function (r) {
        parts.push((opts.export ? 'export ' : '') + 'type ' + r.name + ' = {');
        Object.keys(r.obj).forEach(function (k) {
          var c = r.obj[k];
          var typeStr = builder.processType(c.desc, safeIdentifier(toPascalCase(k)), 1);
          var propName = transformPropName(k, opts.propStyle);
          var propKey = quoteKeyIfNeeded(propName);
          var optionalMark = (opts.optional === 'all' || (opts.optional === 'mixed' && c.optional)) ? '?' : '';
          var ro = opts.readonly ? 'readonly ' : '';
          parts.push(indentUnit + ro + propKey + optionalMark + ': ' + typeStr + (opts.semicolon ? ';' : ''));
        });
        parts.push('}' + (opts.semicolon ? ';' : ''));
        parts.push('');
      });

      if (rootDesc.kind === 'object' && opts.split) {
        parts.push((opts.export ? 'export ' : '') + 'type ' + rootName + ' = {');
        Object.keys(rootDesc.obj).forEach(function (k) {
          var c = rootDesc.obj[k];
          var typeStr = builder.processType(c.desc, safeIdentifier(toPascalCase(k)), 1);
          var propName = transformPropName(k, opts.propStyle);
          var propKey = quoteKeyIfNeeded(propName);
          var optionalMark = (opts.optional === 'all' || (opts.optional === 'mixed' && c.optional)) ? '?' : '';
          var ro = opts.readonly ? 'readonly ' : '';
          parts.push(indentUnit + ro + propKey + optionalMark + ': ' + typeStr + (opts.semicolon ? ';' : ''));
        });
        parts.push('}' + (opts.semicolon ? ';' : ''));
      } else {
        parts.push((opts.export ? 'export ' : '') + 'type ' + rootName + ' = ' + rootTypeStr + (opts.semicolon ? ';' : ''));
      }
    } else if (opts.outputFormat === 'zod') {
      // Zod schema 生成
      parts = [];
      parts.push('// Zod schema 由类型声明生成器自动生成');
      parts.push('import { z } from "zod";');
      parts.push('');

      var zodSub = builder.registry.filter(function (r) { return r.name !== rootName; });
      var sortedZodSub = zodSub.slice().sort(function (a, b) { return countDepth(b.obj) - countDepth(a.obj); });

      function toZodExpr(d) {
        if (!d) return 'z.unknown()';
        if (d.kind === 'primitive') {
          if (d.type === 'string') return 'z.string()';
          if (d.type === 'number') return 'z.number()';
          if (d.type === 'boolean') return 'z.boolean()';
          if (d.type === 'null') return 'z.null()';
          if (d.type === 'Date') return 'z.string().datetime()';
          return 'z.unknown()';
        }
        if (d.kind === 'array') {
          var item = toZodExpr(d.array && d.array.item);
          return 'z.array(' + item + ')';
        }
        if (d.kind === 'object') {
          var keys = Object.keys(d.obj).map(function (k) {
            var c = d.obj[k];
            var propName = transformPropName(k, opts.propStyle);
            var expr = toZodExpr(c.desc);
            var optional = (opts.optional === 'all' || (opts.optional === 'mixed' && c.optional));
            if (optional) expr += '.optional()';
            return quoteKeyIfNeeded(propName) + ': ' + expr;
          });
          return 'z.object({\n' + indentUnit + keys.join(',\n' + indentUnit) + '\n' + indentUnit + '})';
        }
        if (d.kind === 'union') {
          var unionParts = [];
          if (d.types) d.types.forEach(function (t) {
            if (t === 'string') unionParts.push('z.string()');
            else if (t === 'number') unionParts.push('z.number()');
            else if (t === 'boolean') unionParts.push('z.boolean()');
            else if (t === 'null' && opts.nullable) unionParts.push('z.null()');
            else if (t === 'Date') unionParts.push('z.string().datetime()');
          });
          if (d.obj) unionParts.push(toZodExpr({ kind: 'object', obj: d.obj }));
          if (d.array) unionParts.push(toZodExpr({ kind: 'array', array: d.array }));
          if (!unionParts.length) return 'z.unknown()';
          return 'z.union([' + unionParts.join(', ') + '])';
        }
        return 'z.unknown()';
      }

      // 子 schema
      sortedZodSub.forEach(function (r) {
        parts.push('export const ' + r.name + 'Schema = ' + toZodExpr({ kind: 'object', obj: r.obj }) + ';');
        parts.push('export type ' + r.name + ' = z.infer<typeof ' + r.name + 'Schema>;');
        parts.push('');
      });

      // 根 schema
      parts.push('export const ' + rootName + 'Schema = ' + toZodExpr(rootDesc) + ';');
      parts.push('export type ' + rootName + ' = z.infer<typeof ' + rootName + 'Schema>;');
    } else if (opts.outputFormat === 'jsdoc') {
      // JSDoc @typedef 输出
      parts = [];
      parts.push('/**');
      parts.push(' * 自动生成的 JSDoc 类型');
      parts.push(' */');
      parts.push('');
      var typedefs = [];
      var subObjs = builder.registry.filter(function (r) { return r.name !== rootName; });
      var sortedSubObjs = subObjs.slice().sort(function (a, b) { return countDepth(b.obj) - countDepth(a.obj); });

      function toJsdocType(d) {
        if (!d) return '*';
        if (d.kind === 'primitive') {
          if (d.type === 'string') return 'string';
          if (d.type === 'number') return 'number';
          if (d.type === 'boolean') return 'boolean';
          if (d.type === 'null') return 'null';
          return 'string';
        }
        if (d.kind === 'array') return 'Array<' + toJsdocType(d.array && d.array.item) + '>';
        if (d.kind === 'object') return 'Object';
        if (d.kind === 'union') {
          var ts = [];
          if (d.types) d.types.forEach(function (t) { if (t !== 'mixed') ts.push(t === 'Date' ? 'string' : t); });
          return ts.join('|') || '*';
        }
        return '*';
      }

      sortedSubObjs.forEach(function (r) {
        typedefs.push('/**');
        typedefs.push(' * @typedef {Object} ' + r.name);
        Object.keys(r.obj).forEach(function (k) {
          var c = r.obj[k];
          var propName = transformPropName(k, opts.propStyle);
          typedefs.push(' * @property {' + toJsdocType(c.desc) + '} ' + propName);
        });
        typedefs.push(' */');
        typedefs.push('');
      });

      parts = parts.concat(typedefs);

      parts.push('/**');
      parts.push(' * @typedef {Object} ' + rootName);
      if (rootDesc.kind === 'object') {
        Object.keys(rootDesc.obj).forEach(function (k) {
          var c = rootDesc.obj[k];
          var propName = transformPropName(k, opts.propStyle);
          parts.push(' * @property {' + toJsdocType(c.desc) + '} ' + propName);
        });
      }
      parts.push(' */');
    }

    return parts.join('\n');
  }

  function countDepth(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    var max = 0;
    Object.keys(obj).forEach(function (k) {
      var c = obj[k];
      if (!c || !c.desc) return;
      var d = 0;
      if (c.desc.kind === 'object') d = 1 + countDepth(c.desc.obj);
      else if (c.desc.kind === 'array' && c.desc.array && c.desc.array.item && c.desc.array.item.kind === 'object') {
        d = 1 + countDepth(c.desc.array.item.obj);
      } else if (c.desc.kind === 'union' && c.desc.obj) {
        d = 1 + countDepth(c.desc.obj);
      }
      if (d > max) max = d;
    });
    return max;
  }

  /* ============================================================
   * JSON Schema 输出
   * ============================================================ */
  function generateJsonSchema(rootDesc, rootName) {
    function schemaFromDesc(d) {
      if (!d) return {};
      if (d.kind === 'primitive') {
        if (d.type === 'string') return { type: 'string' };
        if (d.type === 'number') return { type: 'number' };
        if (d.type === 'boolean') return { type: 'boolean' };
        if (d.type === 'null') return { type: 'null' };
        if (d.type === 'Date') return { type: 'string', format: 'date-time' };
        return {};
      }
      if (d.kind === 'array') {
        return {
          type: 'array',
          items: schemaFromDesc(d.array && d.array.item)
        };
      }
      if (d.kind === 'object') {
        var props = {};
        var required = [];
        Object.keys(d.obj).forEach(function (k) {
          var c = d.obj[k];
          props[k] = schemaFromDesc(c.desc);
          if (!c.optional && !(d.obj[k].desc && d.obj[k].desc.type === 'null')) {
            required.push(k);
          }
        });
        var s = { type: 'object', properties: props };
        if (required.length) s.required = required;
        return s;
      }
      if (d.kind === 'union') {
        var anyOf = [];
        if (d.types) d.types.forEach(function (t) {
          if (t === 'string') anyOf.push({ type: 'string' });
          else if (t === 'number') anyOf.push({ type: 'number' });
          else if (t === 'boolean') anyOf.push({ type: 'boolean' });
          else if (t === 'null') anyOf.push({ type: 'null' });
          else if (t === 'Date') anyOf.push({ type: 'string', format: 'date-time' });
        });
        if (d.obj) anyOf.push(schemaFromDesc({ kind: 'object', obj: d.obj }));
        if (d.array) anyOf.push(schemaFromDesc({ kind: 'array', array: d.array }));
        if (!anyOf.length) return {};
        if (anyOf.length === 1) return anyOf[0];
        return { anyOf: anyOf };
      }
      return {};
    }

    var rootSchema = schemaFromDesc(rootDesc);
    return {
      $schema: 'http://json-schema.org/draft-07/schema#',
      $id: 'https://example.com/schema/' + rootName + '.json',
      title: rootName,
      description: 'Generated by 类型声明生成器',
      ...rootSchema
    };
  }

  /* ============================================================
   * 字段树渲染
   * ============================================================ */
  function renderFieldTree(rootDesc) {
    if (!rootDesc) {
      fieldsTreeEl.innerHTML = '<div class="tg-empty-small">没有可展示的字段</div>';
      return;
    }

    function typeLabel(d) {
      if (!d) return 'unknown';
      if (d.kind === 'primitive') return d.type;
      if (d.kind === 'array') {
        var item = d.array && d.array.item;
        return 'Array<' + (item ? typeLabel(item) : 'unknown') + '>';
      }
      if (d.kind === 'object') return 'Object';
      if (d.kind === 'union') {
        var list = [];
        if (d.types) d.types.forEach(function (t) { if (t !== 'mixed') list.push(t === 'Date' ? 'Date' : t); });
        if (d.obj) list.push('Object');
        if (d.array) list.push(typeLabel({ kind: 'array', array: d.array }));
        return list.join(' | ');
      }
      return 'unknown';
    }

    function renderNode(key, c, depth, optional) {
      var propName = transformPropName(key, propStyleEl.value);
      var desc = c.desc;
      var label = typeLabel(desc);
      var optMark = (optional || (c.optional && optionalEl.value === 'mixed') || optionalEl.value === 'all') ? '?' : '';
      var html = '<div class="tg-field-node" style="margin-left:' + (depth * 16) + 'px;">';
      html += '<div class="tg-field-line">' +
        '<span class="tg-field-key">' + escapeHtml(propName) + optMark + '</span>' +
        '<span class="tg-field-type">' + escapeHtml(label) + '</span>';
      if (c.optional) html += '<span class="tg-field-meta">（部分样本中缺失）</span>';
      html += '</div>';

      if (desc && desc.kind === 'object' && desc.obj) {
        Object.keys(desc.obj).forEach(function (k2) {
          html += renderNode(k2, desc.obj[k2], depth + 1, false);
        });
      }
      if (desc && desc.kind === 'array' && desc.array && desc.array.item && desc.array.item.kind === 'object' && desc.array.item.obj) {
        html += '<div class="tg-field-node" style="margin-left:' + ((depth + 1) * 16) + 'px;">' +
          '<div class="tg-field-line"><span class="tg-field-key">[item]</span><span class="tg-field-type">Object</span></div>';
        Object.keys(desc.array.item.obj).forEach(function (k3) {
          html += renderNode(k3, desc.array.item.obj[k3], depth + 2, false);
        });
        html += '</div>';
      }
      if (desc && desc.kind === 'union' && desc.obj) {
        html += '<div class="tg-field-node" style="margin-left:' + ((depth + 1) * 16) + 'px;">' +
          '<div class="tg-field-line"><span class="tg-field-key">[object branch]</span><span class="tg-field-type">Object</span></div>';
        Object.keys(desc.obj).forEach(function (k4) {
          html += renderNode(k4, desc.obj[k4], depth + 2, false);
        });
        html += '</div>';
      }
      html += '</div>';
      return html;
    }

    var html = '';
    if (rootDesc.kind === 'object' && rootDesc.obj) {
      Object.keys(rootDesc.obj).forEach(function (k) {
        html += renderNode(k, rootDesc.obj[k], 0, false);
      });
    } else if (rootDesc.kind === 'array' && rootDesc.array && rootDesc.array.item && rootDesc.array.item.kind === 'object' && rootDesc.array.item.obj) {
      html += '<div class="tg-field-node"><div class="tg-field-line"><span class="tg-field-key">[Array]</span><span class="tg-field-type">Object[]</span></div>';
      Object.keys(rootDesc.array.item.obj).forEach(function (k) {
        html += renderNode(k, rootDesc.array.item.obj[k], 1, false);
      });
      html += '</div>';
    } else {
      html += '<div class="tg-field-node"><div class="tg-field-line"><span class="tg-field-key">root</span><span class="tg-field-type">' + escapeHtml(typeLabel(rootDesc)) + '</span></div></div>';
    }

    fieldsTreeEl.innerHTML = html || '<div class="tg-empty-small">没有可展示的字段</div>';
  }

  /* ============================================================
   * 类型脚本语法检查
   * ============================================================ */
  function checkTypeScriptSyntax(code) {
    if (!window.ts || typeof window.ts.transpileModule !== 'function') return null;
    try {
      var result = window.ts.transpileModule(code, {
        compilerOptions: { target: 'es2017', module: 'es2015', strict: false },
        reportDiagnostics: true
      });
      if (result && result.diagnostics && result.diagnostics.length) {
        var msgs = result.diagnostics.slice(0, 3).map(function (d) {
          var msg = typeof d.messageText === 'string' ? d.messageText : (d.messageText && d.messageText.messageText) || '语法错误';
          return msg;
        });
        return { ok: false, message: msgs.join('；') };
      }
      return { ok: true, message: 'TypeScript 语法检查通过' };
    } catch (err) {
      return { ok: false, message: err.message || '语法检查失败' };
    }
  }

  /* ============================================================
   * 主流程
   * ============================================================ */
  function generateAll(fromUser) {
    var text = inputEl.value;
    inputErrorEl.hidden = true;

    if (!text.trim()) {
      codeInnerEl.textContent = '';
      schemaInnerEl.textContent = '';
      codeStatusEl.textContent = '等待输入 JSON';
      codeStatusEl.className = 'tg-code-status';
      codeStatsEl.textContent = '';
      statsEl.textContent = '等待输入 JSON';
      renderFieldTree(null);
      lastCode = '';
      lastSchema = '';
      lastData = null;
      return;
    }

    var parsed = parseInputSamples(text);
    if (parsed.errors.length) {
      inputErrorEl.hidden = false;
      inputErrorEl.textContent = parsed.errors.join('\n');
      codeStatusEl.textContent = 'JSON 解析错误';
      codeStatusEl.className = 'tg-code-status err';
      codeStatsEl.textContent = '';
      statsEl.textContent = 'JSON 解析错误';
      return;
    }

    var options = {
      rootName: rootNameEl.value.trim() || 'Root',
      outputFormat: outputFormatEl.value,
      propStyle: propStyleEl.value,
      indent: parseInt(indentEl.value, 10) || 2,
      optional: optionalEl.value,
      readonly: readonlyEl.checked,
      export: exportEl.checked,
      semicolon: semicolonEl.checked,
      split: splitEl.checked,
      isoDate: isoDateEl.checked,
      nullable: nullableEl.checked,
      comments: commentsEl.checked,
      sampleCount: parsed.samples.length
    };

    var rootDesc = describeSamples(parsed.samples, { isoDate: options.isoDate });
    lastData = rootDesc;

    var code = '';
    var schema = '';

    if (options.outputFormat === 'jsonschema') {
      var schemaObj = generateJsonSchema(rootDesc, safeIdentifier(options.rootName));
      schema = JSON.stringify(schemaObj, null, options.indent);
      code = schema;
    } else {
      code = generateTypeScript(rootDesc, options);
      var schemaObj2 = generateJsonSchema(rootDesc, safeIdentifier(options.rootName));
      schema = JSON.stringify(schemaObj2, null, options.indent);
    }

    lastCode = code;
    lastSchema = schema;

    // 高亮渲染
    if (window.hljs && typeof window.hljs.highlight === 'function') {
      try {
        var lang = options.outputFormat === 'jsonschema' ? 'json' : 'typescript';
        var hl = window.hljs.highlight(code, { language: lang, ignoreIllegals: true });
        codeInnerEl.innerHTML = hl.value;
      } catch (e) {
        codeInnerEl.textContent = code;
      }
      try {
        var hl2 = window.hljs.highlight(schema, { language: 'json', ignoreIllegals: true });
        schemaInnerEl.innerHTML = hl2.value;
      } catch (e) {
        schemaInnerEl.textContent = schema;
      }
    } else {
      codeInnerEl.textContent = code;
      schemaInnerEl.textContent = schema;
    }

    // 语法检查
    if (checkTsEl.checked && options.outputFormat !== 'jsonschema') {
      var chk = checkTypeScriptSyntax(code);
      if (chk) {
        if (chk.ok) {
          codeStatusEl.textContent = '✓ ' + chk.message;
          codeStatusEl.className = 'tg-code-status ok';
        } else {
          codeStatusEl.textContent = '⚠ ' + chk.message;
          codeStatusEl.className = 'tg-code-status err';
        }
      } else {
        codeStatusEl.textContent = '已生成';
        codeStatusEl.className = 'tg-code-status';
      }
    } else {
      codeStatusEl.textContent = '已生成';
      codeStatusEl.className = 'tg-code-status';
    }

    var lines = code.split('\n').length;
    codeStatsEl.textContent = lines + ' 行 · ' + code.length + ' 字符';
    statsEl.textContent = '样本 ' + parsed.samples.length + ' 份 · 根类型 ' + safeIdentifier(options.rootName) + ' · 输出 ' + options.outputFormat;

    renderFieldTree(rootDesc);

    if (fromUser) {
      pushHistory(text);
      toast('已生成类型代码');
    }
  }

  function scheduleGenerate() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { generateAll(false); }, 260);
  }

  /* ============================================================
   * 标签切换
   * ============================================================ */
  function setTab(name) {
    activeTab = name;
    tabBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.pane === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }
  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      setTab(b.dataset.pane);
      if (b.dataset.pane !== 'input') generateAll(false);
    });
  });

  /* ============================================================
   * 模板应用
   * ============================================================ */
  function applyTemplate(key) {
    var t = TEMPLATES[key];
    if (!t) return;
    inputEl.value = JSON.stringify(t, null, 2);
    Array.prototype.forEach.call(tplGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.tpl === key);
    });
    rootNameEl.value = ({
      user: 'User',
      product: 'Product',
      api: 'ApiResponse',
      config: 'AppConfig',
      order: 'Order',
      mixed: 'MixedData'
    })[key] || 'Root';
    generateAll(true);
    setTab('code');
  }

  tplGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.tg-tpl-btn');
    if (!btn) return;
    applyTemplate(btn.dataset.tpl);
  });

  /* ============================================================
   * 输入与设置事件
   * ============================================================ */
  inputEl.addEventListener('input', function () {
    scheduleGenerate();
  });

  [
    rootNameEl, outputFormatEl, propStyleEl, indentEl, optionalEl,
    readonlyEl, exportEl, semicolonEl, splitEl, isoDateEl, nullableEl, commentsEl, checkTsEl
  ].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', scheduleGenerate);
    el.addEventListener('change', scheduleGenerate);
  });

  generateBtn.addEventListener('click', function () {
    generateAll(true);
  });

  copyBtn.addEventListener('click', function () {
    if (!lastCode) { toast('还没有生成代码'); return; }
    copyText(lastCode);
  });

  dlTsBtn.addEventListener('click', function () {
    if (!lastCode) { toast('还没有生成代码'); return; }
    var rootName = safeIdentifier(rootNameEl.value.trim() || 'Root');
    downloadBlob(new Blob([lastCode], { type: 'text/plain;charset=utf-8' }), rootName.toLowerCase() + '.ts');
    toast('已下载 .ts 文件');
  });

  dlSchemaBtn.addEventListener('click', function () {
    if (!lastSchema) { toast('还没有生成 Schema'); return; }
    var rootName = safeIdentifier(rootNameEl.value.trim() || 'Root');
    downloadBlob(new Blob([lastSchema], { type: 'application/json;charset=utf-8' }), rootName.toLowerCase() + '.schema.json');
    toast('已下载 Schema JSON');
  });

  dlHtmlBtn.addEventListener('click', function () {
    if (!lastCode) { toast('还没有生成代码'); return; }
    var rootName = safeIdentifier(rootNameEl.value.trim() || 'Root');
    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>类型声明报告 - ' + escapeHtml(rootName) + '</title>\n' +
      '<style>\n' +
      'body{margin:0;background:#fdf8ec;color:#3d3226;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;}\n' +
      '.wrap{max-width:1100px;margin:0 auto;}\n' +
      'h1{font-size:1.3rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;color:#6b5d47;margin-bottom:16px;}\n' +
      'pre{background:#fff;border:1px solid #ddcfb3;border-radius:12px;padding:18px;overflow:auto;font-family:"SF Mono",Consolas,monospace;font-size:13px;line-height:1.6;}\n' +
      'h2{font-size:1rem;margin:22px 0 8px;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>🧬 类型声明报告 · ' + escapeHtml(rootName) + '</h1>\n' +
      '<div class="sub">生成时间：' + new Date().toLocaleString() + ' · 输出格式：' + escapeHtml(outputFormatEl.value) + '</div>\n' +
      '<h2>生成代码</h2>\n<pre>' + escapeHtml(lastCode) + '</pre>\n' +
      '<h2>JSON Schema</h2>\n<pre>' + escapeHtml(lastSchema) + '</pre>\n' +
      '</div>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), rootName.toLowerCase() + '-type-report.html');
    toast('已导出 HTML 报告');
  });

  clearBtn.addEventListener('click', function () {
    inputEl.value = '';
    inputErrorEl.hidden = true;
    generateAll(false);
    setTab('input');
    toast('已清空');
  });

  pasteBtn.addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (text) {
        inputEl.value = text;
        generateAll(true);
        setTab('input');
        toast('已从剪贴板读取');
      }).catch(function () {
        toast('无法读取剪贴板，请手动粘贴');
      });
    } else {
      toast('当前浏览器不支持读取剪贴板');
    }
  });

  fileInput.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      inputEl.value = e.target.result;
      generateAll(true);
      setTab('code');
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
    this.value = '';
  });

  /* 拖入 JSON */
  inputEl.addEventListener('dragover', function (e) {
    e.preventDefault();
  });
  inputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.(json|txt)$/i.test(f.name)) { toast('请拖入 .json 或 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      generateAll(true);
      setTab('code');
      toast('已导入 ' + f.name);
    };
    reader.readAsText(f);
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'type_generator_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function pushHistory(text) {
    text = String(text || '').trim();
    if (!text) return;
    var preview = text.length > 60 ? text.slice(0, 60).replace(/\s+/g, ' ') + '…' : text.replace(/\s+/g, ' ');
    historyData = historyData.filter(function (h) { return h.full !== text; });
    historyData.unshift({ full: text, preview: preview, time: Date.now() });
    if (historyData.length > 20) historyData.length = 20;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    historyCountEl.textContent = historyData.length;
    if (!historyData.length) {
      historyEl.innerHTML = '<div class="tg-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="tg-history-item" data-idx="' + idx + '" title="' + escapeHtml(h.full) + '">' +
        ts + ' · ' + escapeHtml(h.preview) +
        '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.tg-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    inputEl.value = h.full;
    generateAll(false);
    setTab('code');
    toast('已载入历史');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 自动保存设置与输入
   * ============================================================ */
  var STORAGE_KEY = 'type_generator_state_v1';
  var saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          input: inputEl.value,
          rootName: rootNameEl.value,
          outputFormat: outputFormatEl.value,
          propStyle: propStyleEl.value,
          indent: indentEl.value,
          optional: optionalEl.value,
          readonly: readonlyEl.checked,
          export: exportEl.checked,
          semicolon: semicolonEl.checked,
          split: splitEl.checked,
          isoDate: isoDateEl.checked,
          nullable: nullableEl.checked,
          comments: commentsEl.checked,
          checkTs: checkTsEl.checked
        }));
      } catch (e) {}
    }, 600);
  }

  inputEl.addEventListener('input', scheduleSave);
  [rootNameEl, outputFormatEl, propStyleEl, indentEl, optionalEl,
   readonlyEl, exportEl, semicolonEl, splitEl, isoDateEl, nullableEl, commentsEl, checkTsEl
  ].forEach(function (el) {
    if (el) {
      el.addEventListener('input', scheduleSave);
      el.addEventListener('change', scheduleSave);
    }
  });

  function loadState() {
    try {
      var s = localStorage.getItem(STORAGE_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d || typeof d !== 'object') return false;
      if (typeof d.input === 'string' && d.input) inputEl.value = d.input;
      if (typeof d.rootName === 'string') rootNameEl.value = d.rootName;
      if (typeof d.outputFormat === 'string') outputFormatEl.value = d.outputFormat;
      if (typeof d.propStyle === 'string') propStyleEl.value = d.propStyle;
      if (typeof d.indent === 'string') indentEl.value = d.indent;
      if (typeof d.optional === 'string') optionalEl.value = d.optional;
      readonlyEl.checked = !!d.readonly;
      exportEl.checked = d.export !== false;
      semicolonEl.checked = d.semicolon !== false;
      splitEl.checked = d.split !== false;
      isoDateEl.checked = !!d.isoDate;
      nullableEl.checked = d.nullable !== false;
      commentsEl.checked = d.comments !== false;
      checkTsEl.checked = d.checkTs !== false;
      return !!inputEl.value;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        generateAll(true);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      generateAll(true);
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      copyBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      dlTsBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  renderHistory();
  if (!loadState()) {
    applyTemplate('user');
  } else {
    generateAll(false);
  }
  setTab('code');
})();
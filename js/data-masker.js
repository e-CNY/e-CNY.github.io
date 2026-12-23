/* js/data-masker.js —— 数据脱敏处理器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('dm-toast');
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

  /* ============================================================
   * 敏感字段类型定义
   * ============================================================ */
  var FIELD_TYPES = {
    name:       { label: '姓名',         regex: /^[\u4e00-\u9fa5·]{2,5}$/, sensitive: true },
    phone:      { label: '手机号',       regex: /^1[3-9]\d{9}$/, sensitive: true },
    idcard:     { label: '身份证',       regex: /^\d{17}[\dXx]$|^\d{15}$/, sensitive: true },
    email:      { label: '邮箱',         regex: /^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/, sensitive: true },
    bankcard:   { label: '银行卡',       regex: /^\d{16,19}$/, sensitive: true },
    address:    { label: '地址',         regex: /[\u4e00-\u9fa5]{2,}.*(省|市|区|县|路|街|号|楼|室)/, sensitive: true },
    company:    { label: '公司',         regex: /(公司|企业|集团|有限|科技|股份|工作室|中心)/, sensitive: true },
    ip:         { label: 'IP 地址',      regex: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/, sensitive: true },
    url:        { label: 'URL',          regex: /^https?:\/\/\S+/i, sensitive: false },
    plate:      { label: '车牌号',       regex: /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-Z][A-Z0-9]{4,5}[A-Z0-9挂学警]?$/, sensitive: true },
    date:       { label: '日期',         regex: /^\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?$/, sensitive: false },
    creditcode: { label: '统一社会信用代码', regex: /^[0-9A-Z]{18}$/, sensitive: true },
    qq:         { label: 'QQ/微信',      regex: /^\d{5,12}$/, sensitive: true },
    passport:   { label: '护照/通行证',  regex: /^[A-Z]?\d{7,9}$/, sensitive: true },
    number:     { label: '数字',         regex: /^\d+$/, sensitive: false },
    text:       { label: '文本',         regex: null, sensitive: false }
  };

  /* 表头关键词 -> 字段类型 */
  var HEADER_HINTS = {
    '姓名': 'name', '名字': 'name', '联系人': 'name', '客户名': 'name', 'username': 'name', 'name': 'name',
    '手机': 'phone', '手机号': 'phone', '电话': 'phone', '联系电话': 'phone', 'phone': 'phone', 'mobile': 'phone', 'tel': 'phone',
    '身份证': 'idcard', '身份证号': 'idcard', '证件号': 'idcard', 'idcard': 'idcard', 'id_card': 'idcard',
    '邮箱': 'email', '邮件': 'email', 'email': 'email', 'mail': 'email', 'e-mail': 'email',
    '银行': 'bankcard', '银行卡': 'bankcard', '卡号': 'bankcard', 'bank': 'bankcard', 'card_no': 'bankcard',
    '地址': 'address', '住址': 'address', '详细地址': 'address', 'address': 'address', 'addr': 'address',
    '公司': 'company', '企业': 'company', '单位': 'company', 'company': 'company', 'org': 'company',
    'ip': 'ip', 'ip地址': 'ip', 'ip_addr': 'ip',
    'url': 'url', '网址': 'url', 'link': 'url',
    '车牌': 'plate', '车牌号': 'plate', 'plate': 'plate',
    '日期': 'date', '时间': 'date', 'date': 'date', 'time': 'date', 'created_at': 'date',
    'qq': 'qq', '微信': 'qq', 'wechat': 'qq', 'wx': 'qq',
    '护照': 'passport', '通行证': 'passport'
  };

  /* ============================================================
   * 假数据生成（一致性保证）
   * ============================================================ */
  var SURNAMES = '李王张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤';
  var GIVEN_CHARS = '伟芳娜秀敏静丽强磊军洋勇艳杰涛明超霞平刚桂英华玉兰春梅文辉力龙飞鹏建志晓东健俊峰亮斌浩宇欣怡子涵雨轩梓晨思彤佳琪可欣一诺';
  var EMAIL_DOMAINS = ['example.com', 'test.com', 'demo.org', 'mail.example', 'fake.net'];
  var COMPANIES = ['星辰科技', '晨光实业', '金石数据', '云海网络', '蓝鲸信息', '云端科技', '未来智能', '天马行空', '风林火山', '极光互动'];
  var CITIES = ['北京', '上海', '广州', '深圳', '杭州', '成都', '武汉', '西安', '南京', '重庆'];
  var DISTRICTS = ['朝阳区', '海淀区', '浦东新区', '天河区', '西湖区', '武侯区', '洪山区', '雁塔区', '鼓楼区', '渝中区'];
  var STREETS = ['人民路', '建设街', '科技路', '创业大道', '长江街', '解放路', '中山路', '和平路', '复兴路', '新华路'];

  var fakeCache = {};

  function prng(seedStr) {
    var s = 0;
    for (var i = 0; i < seedStr.length; i++) {
      s = (s * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function fakeValue(type, original, consistent) {
    if (consistent) {
      var key = type + '|' + original;
      if (fakeCache[key]) return fakeCache[key];
    }
    var rng = prng(type + '|' + original + '|' + (consistent ? '' : Math.random()));
    var result = '';

    if (type === 'name') {
      var s = SURNAMES[Math.floor(rng() * SURNAMES.length)];
      var gLen = 1 + Math.floor(rng() * 2);
      for (var i = 0; i < gLen; i++) s += GIVEN_CHARS[Math.floor(rng() * GIVEN_CHARS.length)];
      result = s;
    } else if (type === 'phone') {
      var prefixes = ['138','139','150','151','152','157','158','159','186','187','188','189','130','131','132','155','156','185','133','153','180','181','189'];
      var p = prefixes[Math.floor(rng() * prefixes.length)];
      var tail = '';
      for (var j = 0; j < 8; j++) tail += Math.floor(rng() * 10);
      result = p + tail;
    } else if (type === 'idcard') {
      var area = ['110105','310101','440106','330106','510107','420111','610113'];
      var a = area[Math.floor(rng() * area.length)];
      var y = 1960 + Math.floor(rng() * 40);
      var m = 1 + Math.floor(rng() * 12);
      var d = 1 + Math.floor(rng() * 28);
      var seq = '';
      for (var k = 0; k < 3; k++) seq += Math.floor(rng() * 10);
      var body = a + y + pad2(m) + pad2(d) + seq;
      var weights = [7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];
      var codes = ['1','0','X','9','8','7','6','5','4','3','2'];
      var sum = 0;
      for (var n = 0; n < 17; n++) sum += parseInt(body[n], 10) * weights[n];
      result = body + codes[sum % 11];
    } else if (type === 'email') {
      var u = 'user' + Math.floor(rng() * 100000);
      var dom = EMAIL_DOMAINS[Math.floor(rng() * EMAIL_DOMAINS.length)];
      result = u + '@' + dom;
    } else if (type === 'bankcard') {
      var bin = '6222' + String(Math.floor(rng() * 900000) + 100000);
      var mid = '';
      for (var bi = 0; bi < 9; bi++) mid += Math.floor(rng() * 10);
      var pre = bin + mid;
      // Luhn 校验位
      var s2 = 0, dbl = false;
      for (var li = pre.length - 1; li >= 0; li--) {
        var digit = parseInt(pre[li], 10);
        if (dbl) { digit *= 2; if (digit > 9) digit -= 9; }
        s2 += digit;
        dbl = !dbl;
      }
      var chk = (10 - (s2 % 10)) % 10;
      result = pre + chk;
    } else if (type === 'address') {
      var city = CITIES[Math.floor(rng() * CITIES.length)];
      var dist = DISTRICTS[Math.floor(rng() * DISTRICTS.length)];
      var street = STREETS[Math.floor(rng() * STREETS.length)];
      var num = 1 + Math.floor(rng() * 200);
      result = city + dist + street + num + '号';
    } else if (type === 'company') {
      result = COMPANIES[Math.floor(rng() * COMPANIES.length)] + '有限公司';
    } else if (type === 'ip') {
      var parts = [];
      for (var ipi = 0; ipi < 4; ipi++) parts.push(Math.floor(rng() * 254) + 1);
      result = parts.join('.');
    } else if (type === 'url') {
      result = 'https://example.com/' + Math.floor(rng() * 100000);
    } else if (type === 'plate') {
      var provs = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼';
      var prov = provs[Math.floor(rng() * provs.length)];
      var letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
      var letters2 = '';
      for (var pli = 0; pli < 5; pli++) {
        if (rng() > 0.5) letters2 += letters[Math.floor(rng() * letters.length)];
        else letters2 += Math.floor(rng() * 10);
      }
      result = prov + 'A' + letters2;
    } else if (type === 'date') {
      var yy = 2020 + Math.floor(rng() * 5);
      var mm = 1 + Math.floor(rng() * 12);
      var dd = 1 + Math.floor(rng() * 28);
      result = yy + '-' + pad2(mm) + '-' + pad2(dd);
    } else if (type === 'creditcode') {
      var chars = '0123456789ABCDEFGHJKLMNPQRTUWXY';
      result = '';
      for (var cci = 0; cci < 18; cci++) result += chars[Math.floor(rng() * chars.length)];
    } else if (type === 'qq') {
      result = String(Math.floor(rng() * 900000000) + 100000000);
    } else if (type === 'passport') {
      var pl = String.fromCharCode(65 + Math.floor(rng() * 26));
      var pn = '';
      for (var ppi = 0; ppi < 8; ppi++) pn += Math.floor(rng() * 10);
      result = pl + pn;
    } else {
      result = randomSameFormat(original, consistent);
    }

    if (consistent) fakeCache[key] = result;
    return result;
  }

  function randomSameFormat(original, consistent) {
    var result = '';
    for (var i = 0; i < original.length; i++) {
      var c = original[i];
      if (/\d/.test(c)) result += Math.floor(Math.random() * 10);
      else if (/[a-z]/.test(c)) result += String.fromCharCode(97 + Math.floor(Math.random() * 26));
      else if (/[A-Z]/.test(c)) result += String.fromCharCode(65 + Math.floor(Math.random() * 26));
      else if (/[\u4e00-\u9fa5]/.test(c)) result += GIVEN_CHARS[Math.floor(Math.random() * GIVEN_CHARS.length)];
      else result += c;
    }
    return result;
  }

  /* ============================================================
   * 哈希
   * ============================================================ */
  function hashValue(str, algo, salt) {
    var s = String(str) + (salt || '');
    if (!window.CryptoJS) return 'HASH:' + s.length;
    try {
      if (algo === 'sha1') return window.CryptoJS.SHA1(s).toString();
      if (algo === 'sha256') return window.CryptoJS.SHA256(s).toString();
      return window.CryptoJS.MD5(s).toString();
    } catch (e) {
      return 'HASH';
    }
  }

  /* ============================================================
   * 掩码
   * ============================================================ */
  function maskValue(str, keepFront, keepBack, maskChar, maskLenMode) {
    str = String(str == null ? '' : str);
    if (!str) return '';
    var len = str.length;
    var front = Math.max(0, keepFront || 0);
    var back = Math.max(0, keepBack || 0);
    maskChar = maskChar || '*';
    var midLen = len - front - back;
    if (midLen <= 0) {
      // 无法保留前后，直接全部掩码
      if (maskLenMode === '3') return new Array(4).join(maskChar);
      if (maskLenMode === '6') return new Array(7).join(maskChar);
      return new Array(len + 1).join(maskChar);
    }
    var maskStr;
    if (maskLenMode === '3') maskStr = new Array(4).join(maskChar);
    else if (maskLenMode === '6') maskStr = new Array(7).join(maskChar);
    else maskStr = new Array(midLen + 1).join(maskChar);
    return str.substring(0, front) + maskStr + (back > 0 ? str.substring(len - back) : '');
  }

  /* ============================================================
   * 策略应用
   * ============================================================ */
  function applyStrategy(value, fieldRule, globalOpts) {
    var str = String(value == null ? '' : value);
    if (str === '') return '';
    var strategy = fieldRule.strategy || globalOpts.defaultStrategy;
    var keepFront = (fieldRule.keepFront !== undefined ? fieldRule.keepFront : globalOpts.keepFront);
    var keepBack = (fieldRule.keepBack !== undefined ? fieldRule.keepBack : globalOpts.keepBack);
    var maskChar = globalOpts.maskChar;
    var maskLen = globalOpts.maskLen;
    var type = fieldRule.type || 'text';

    if (strategy === 'keep') return str;
    if (strategy === 'delete') return '';
    if (strategy === 'replace') return globalOpts.replaceText || '***';
    if (strategy === 'hash') return hashValue(str, globalOpts.hashAlgo, globalOpts.hashSalt);
    if (strategy === 'fake') return fakeValue(type, str, globalOpts.consistentFake);
    if (strategy === 'random') return randomSameFormat(str, globalOpts.consistentFake);
    if (strategy === 'mask') return maskValue(str, keepFront, keepBack, maskChar, maskLen);
    return str;
  }

  /* ============================================================
   * 字段类型识别
   * ============================================================ */
  function detectHeaderType(header) {
    if (!header) return null;
    var key = String(header).toLowerCase().replace(/[\s_\-]+/g, '');
    if (HEADER_HINTS[key]) return HEADER_HINTS[key];
    // 尝试直接匹配
    var h = String(header);
    for (var k in HEADER_HINTS) {
      if (h.indexOf(k) !== -1) return HEADER_HINTS[k];
    }
    return null;
  }

  function detectColumnType(header, values) {
    // 优先表头
    var hType = detectHeaderType(header);
    if (hType) return hType;

    // 再看样本值
    var samples = [];
    for (var i = 0; i < Math.min(values.length, 20); i++) {
      var v = String(values[i] == null ? '' : values[i]).trim();
      if (v) samples.push(v);
    }
    if (!samples.length) return 'text';

    var counts = {};
    for (var typeId in FIELD_TYPES) {
      if (typeId === 'text' || typeId === 'number') continue;
      var def = FIELD_TYPES[typeId];
      if (!def.regex) continue;
      var hit = 0;
      for (var j = 0; j < samples.length; j++) {
        if (def.regex.test(samples[j])) hit++;
      }
      if (hit / samples.length >= 0.6) {
        counts[typeId] = hit;
      }
    }
    var bestType = null, bestHit = 0;
    for (var tid in counts) {
      if (counts[tid] > bestHit) { bestHit = counts[tid]; bestType = tid; }
    }
    if (bestType) return bestType;

    // 纯数字
    var numHit = 0;
    for (var n = 0; n < samples.length; n++) {
      if (/^-?\d+(\.\d+)?$/.test(samples[n])) numHit++;
    }
    if (numHit / samples.length >= 0.8) return 'number';

    return 'text';
  }

  /* ============================================================
   * 输入解析
   * ============================================================ */
  function detectInputMode(text, forceMode) {
    if (forceMode && forceMode !== 'auto') return forceMode;
    var t = String(text || '').trim();
    if (!t) return 'text';
    if ((t.startsWith('{') || t.startsWith('[')) && (t.endsWith('}') || t.endsWith(']'))) {
      try { JSON.parse(t); return 'json'; } catch (e) {}
    }
    // CSV 检测：有逗号/制表符分隔的行
    var lines = t.split(/\r?\n/).slice(0, 5);
    if (lines.length >= 2) {
      var firstCommas = (lines[0].match(/[,，\t]/g) || []).length;
      var secondCommas = (lines[1].match(/[,，\t]/g) || []).length;
      if (firstCommas >= 1 && secondCommas >= 1) return 'csv';
    }
    return 'text';
  }

  function parseCSV(text) {
    if (window.Papa && typeof window.Papa.parse === 'function') {
      try {
        var res = window.Papa.parse(text, { skipEmptyLines: true });
        var rows = res.data || [];
        if (rows.length) {
          var headers = rows[0].map(function (h, i) { return String(h == null ? '' : h).trim() || ('列' + (i + 1)); });
          var dataRows = rows.slice(1);
          return { headers: headers, rows: dataRows };
        }
      } catch (e) {}
    }
    // 兜底
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    var headers = (lines[0] || '').split(/[,，\t]/).map(function (s, i) { return s.trim() || ('列' + (i + 1)); });
    var dataRows = lines.slice(1).map(function (l) { return l.split(/[,，\t]/).map(function (s) { return s.trim(); }); });
    return { headers: headers, rows: dataRows };
  }

  /* ============================================================
   * 主状态
   * ============================================================ */
  var state = {
    parsed: null,      // { mode, headers, rows } | { mode, json } | { mode, text }
    fieldRules: {},    // 字段名 -> { type, strategy, keepFront, keepBack }
    result: null,      // { masked: ..., stats: ... }
    currentTab: 'input'
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var inputEl        = $('dm-input');
  var inputModeEl    = $('dm-input-mode');
  var inputErrorEl   = $('dm-input-error');
  var fileInput      = $('dm-file-input');
  var inputHintEl    = $('dm-input-hint');
  var toolbarInfoEl  = $('dm-toolbar-info');
  var statsEl        = $('dm-stats');
  var tplGridEl      = $('dm-tpl-grid');

  var defaultStrategyEl = $('dm-default-strategy');
  var keepFrontEl       = $('dm-keep-front');
  var keepBackEl        = $('dm-keep-back');
  var maskCharEl        = $('dm-mask-char');
  var maskLenEl         = $('dm-mask-len');
  var hashAlgoEl        = $('dm-hash-algo');
  var replaceTextEl     = $('dm-replace-text');
  var hashSaltEl        = $('dm-hash-salt');
  var autoDetectEl      = $('dm-auto-detect');
  var consistentFakeEl  = $('dm-consistent-fake');

  var fieldRulesSectionEl = $('dm-field-rules-section');
  var fieldRulesEl        = $('dm-field-rules');
  var fieldCountEl        = $('dm-field-count');
  var customRegexEl       = $('dm-custom-regex');

  var processBtn     = $('dm-process');
  var copyBtn        = $('dm-copy');
  var dlCsvBtn       = $('dm-dl-csv');
  var dlJsonBtn      = $('dm-dl-json');
  var dlXlsxBtn      = $('dm-dl-xlsx');
  var dlHtmlBtn      = $('dm-dl-html');
  var clearBtn       = $('dm-clear');

  var compareEmptyEl = $('dm-compare-empty');
  var compareWrapEl  = $('dm-compare-wrap');
  var statsEmptyEl   = $('dm-stats-empty');
  var statsGridEl    = $('dm-stats-grid');

  var historyEl      = $('dm-history-list');
  var historyCountEl = $('dm-history-count');
  var historyClearBtn= $('dm-history-clear');

  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.dm-tab-btn'));
  var panes = {
    input:   $('dm-pane-input'),
    compare: $('dm-pane-compare'),
    stats:   $('dm-pane-stats')
  };

  /* ============================================================
   * 表单参数收集
   * ============================================================ */
  function collectGlobalOpts() {
    return {
      defaultStrategy: defaultStrategyEl.value,
      keepFront: parseInt(keepFrontEl.value, 10) || 0,
      keepBack: parseInt(keepBackEl.value, 10) || 0,
      maskChar: maskCharEl.value || '*',
      maskLen: maskLenEl.value,
      hashAlgo: hashAlgoEl.value,
      hashSalt: hashSaltEl.value || '',
      replaceText: replaceTextEl.value || '***',
      autoDetect: autoDetectEl.checked,
      consistentFake: consistentFakeEl.checked
    };
  }

  /* ============================================================
   * 字段级规则 UI
   * ============================================================ */
  function renderFieldRules(headers, rows) {
    if (!headers || !headers.length) {
      fieldRulesEl.innerHTML = '<div class="dm-empty-small">识别到表格后在此显示字段规则</div>';
      fieldCountEl.textContent = '0';
      return;
    }
    fieldCountEl.textContent = headers.length;

    var html = '';
    headers.forEach(function (h, idx) {
      var colValues = rows.map(function (r) { return r[idx]; }).filter(function (v) { return v != null && v !== ''; });
      var autoType = autoDetectEl.checked ? detectColumnType(h, colValues) : 'text';
      var existing = state.fieldRules[h];
      if (!existing) {
        existing = state.fieldRules[h] = {
          type: autoType,
          strategy: '', // 留空 = 跟随全局
          keepFront: undefined,
          keepBack: undefined
        };
      } else if (autoDetectEl.checked && !existing._userSetType) {
        existing.type = autoType;
      }
      var typeDef = FIELD_TYPES[existing.type] || FIELD_TYPES.text;
      var isSens = typeDef.sensitive;

      var strategyOptions = [
        { v: '', label: '跟随全局（' + defaultStrategyEl.value + '）' },
        { v: 'mask', label: '掩码' },
        { v: 'replace', label: '全替换' },
        { v: 'hash', label: '哈希' },
        { v: 'fake', label: '假数据' },
        { v: 'random', label: '同格式随机' },
        { v: 'delete', label: '删除' },
        { v: 'keep', label: '不脱敏' }
      ];
      var stratHtml = '';
      strategyOptions.forEach(function (o) {
        stratHtml += '<option value="' + o.v + '"' + (existing.strategy === o.v ? ' selected' : '') + '>' + escapeHtml(o.label) + '</option>';
      });

      var typeOptionsHtml = '';
      Object.keys(FIELD_TYPES).forEach(function (tid) {
        typeOptionsHtml += '<option value="' + tid + '"' + (existing.type === tid ? ' selected' : '') + '>' + FIELD_TYPES[tid].label + '</option>';
      });

      html += '<div class="dm-field-row" data-col="' + escapeHtml(h) + '" data-idx="' + idx + '">' +
        '<div class="dm-field-head">' +
          '<span class="dm-field-name" title="' + escapeHtml(h) + '">' + escapeHtml(h) + '</span>' +
          '<span class="dm-field-type' + (isSens ? ' sensitive' : '') + '">' + (isSens ? '敏感 · ' : '') + typeDef.label + '</span>' +
        '</div>' +
        '<div class="dm-field-controls">' +
          '<select class="dm-select-sm dm-field-type-select" title="字段类型">' + typeOptionsHtml + '</select>' +
          '<select class="dm-select-sm dm-field-strategy-select" title="脱敏策略">' + stratHtml + '</select>' +
        '</div>' +
        '<div class="dm-field-controls">' +
          '<input type="number" class="dm-field-num dm-field-front" min="0" max="20" placeholder="前" value="' + (existing.keepFront !== undefined ? existing.keepFront : '') + '" title="保留前 N 位">' +
          '<input type="number" class="dm-field-num dm-field-back" min="0" max="20" placeholder="后" value="' + (existing.keepBack !== undefined ? existing.keepBack : '') + '" title="保留后 N 位">' +
        '</div>' +
      '</div>';
    });
    fieldRulesEl.innerHTML = html;
  }

  fieldRulesEl.addEventListener('change', function (e) {
    var row = e.target.closest('.dm-field-row');
    if (!row) return;
    var col = row.dataset.col;
    var rule = state.fieldRules[col];
    if (!rule) return;

    if (e.target.classList.contains('dm-field-type-select')) {
      rule.type = e.target.value;
      rule._userSetType = true;
    } else if (e.target.classList.contains('dm-field-strategy-select')) {
      rule.strategy = e.target.value;
    } else if (e.target.classList.contains('dm-field-front')) {
      var v = parseInt(e.target.value, 10);
      rule.keepFront = isNaN(v) ? undefined : v;
    } else if (e.target.classList.contains('dm-field-back')) {
      var v2 = parseInt(e.target.value, 10);
      rule.keepBack = isNaN(v2) ? undefined : v2;
    }
  });

  fieldRulesEl.addEventListener('input', function (e) {
    var row = e.target.closest('.dm-field-row');
    if (!row) return;
    var col = row.dataset.col;
    var rule = state.fieldRules[col];
    if (!rule) return;
    if (e.target.classList.contains('dm-field-front')) {
      var v = parseInt(e.target.value, 10);
      rule.keepFront = isNaN(v) ? undefined : v;
    } else if (e.target.classList.contains('dm-field-back')) {
      var v2 = parseInt(e.target.value, 10);
      rule.keepBack = isNaN(v2) ? undefined : v2;
    }
  });

  /* ============================================================
   * 自定义正则解析
   * ============================================================ */
  function parseCustomRegex(text, globalOpts) {
    var rules = [];
    var lines = String(text || '').split(/\r?\n/);
    lines.forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var m = line.match(/^(.+?)\s*=>\s*(.*)$/);
      if (!m) return;
      var pattern = m[1];
      var replacement = m[2];
      var regex;
      try { regex = new RegExp(pattern, 'g'); }
      catch (e) { return; }
      var isHash = replacement.indexOf('{hash}') !== -1;
      var actualReplace = replacement.replace('{hash}', 'HASH');
      rules.push({ regex: regex, replacement: replacement, isHash: isHash });
    });
    return rules;
  }

  function applyCustomRegex(text, rules, globalOpts) {
    if (!rules.length) return text;
    var result = text;
    rules.forEach(function (rule) {
      result = result.replace(rule.regex, function (match, ...groups) {
        if (rule.isHash) {
          var hashPart = hashValue(match, globalOpts.hashAlgo, globalOpts.hashSalt);
          return rule.replacement.replace('{hash}', hashPart);
        } else {
          var idx = 1;
          return rule.replacement.replace(/\$(\d+)/g, function (_, n) {
            return groups[parseInt(n, 10) - 1] || '';
          });
        }
      });
    });
    return result;
  }

  /* ============================================================
   * 模式处理
   * ============================================================ */

  /* --- CSV 表格 --- */
  function processCSV(headers, rows, globalOpts, customRules) {
    var maskedRows = [];
    var stats = {};
    var totalCells = 0;
    var maskedCells = 0;

    rows.forEach(function (row, rIdx) {
      var newRow = [];
      headers.forEach(function (h, cIdx) {
        var value = row[cIdx] == null ? '' : row[cIdx];
        var fieldRule = state.fieldRules[h] || { type: 'text', strategy: '' };
        var isSensitive = FIELD_TYPES[fieldRule.type] && FIELD_TYPES[fieldRule.type].sensitive;
        var shouldMask = isSensitive;
        if (fieldRule.strategy === 'keep') shouldMask = false;
        else if (fieldRule.strategy && fieldRule.strategy !== 'keep') shouldMask = true;

        var newVal = value;
        if (value !== '' && (shouldMask || fieldRule.strategy)) {
          newVal = applyStrategy(value, fieldRule, globalOpts);
          totalCells++;
          maskedCells++;
          stats[fieldRule.type] = (stats[fieldRule.type] || 0) + 1;
        }
        // 应用自定义正则到所有单元格
        if (typeof newVal === 'string' && customRules.length) {
          newVal = applyCustomRegex(newVal, customRules, globalOpts);
        }
        newRow.push(newVal);
      });
      maskedRows.push(newRow);
    });

    return {
      mode: 'csv',
      headers: headers,
      original: rows,
      masked: maskedRows,
      stats: stats,
      totalCells: totalCells,
      maskedCells: maskedCells
    };
  }

  /* --- JSON --- */
  function processJSON(obj, globalOpts, customRules) {
    var stats = {};
    var totalCells = 0;
    var maskedCells = 0;

    function maskAny(value, keyHint) {
      if (value === null || value === undefined) return value;
      if (Array.isArray(value)) {
        return value.map(function (item) { return maskAny(item, keyHint); });
      }
      if (typeof value === 'object') {
        var result = {};
        for (var k in value) {
          if (!Object.prototype.hasOwnProperty.call(value, k)) continue;
          result[k] = maskAny(value[k], k);
        }
        return result;
      }
      // 原始值
      var str = String(value);
      if (str === '') return value;

      var detected = keyHint ? detectHeaderType(keyHint) : null;
      if (!detected) {
        // 根据值内容识别
        for (var tid in FIELD_TYPES) {
          if (tid === 'text' || tid === 'number') continue;
          var def = FIELD_TYPES[tid];
          if (def.regex && def.regex.test(str)) {
            detected = tid;
            break;
          }
        }
      }
      if (!detected) detected = 'text';

      var fieldRule = state.fieldRules[keyHint] || { type: detected, strategy: '' };
      var isSensitive = FIELD_TYPES[fieldRule.type] && FIELD_TYPES[fieldRule.type].sensitive;
      var shouldMask = isSensitive || (fieldRule.strategy && fieldRule.strategy !== 'keep');

      var newVal = value;
      if (shouldMask) {
        newVal = applyStrategy(str, fieldRule, globalOpts);
        totalCells++;
        maskedCells++;
        stats[fieldRule.type] = (stats[fieldRule.type] || 0) + 1;
      }
      if (typeof newVal === 'string' && customRules.length) {
        newVal = applyCustomRegex(newVal, customRules, globalOpts);
      }
      return newVal;
    }

    var maskedObj = maskAny(obj, null);

    return {
      mode: 'json',
      original: obj,
      masked: maskedObj,
      stats: stats,
      totalCells: totalCells,
      maskedCells: maskedCells
    };
  }

  /* --- 纯文本 --- */
  function processText(text, globalOpts, customRules) {
    var result = text;
    var stats = {};
    var totalCells = 0;
    var maskedCells = 0;

    // 1. 应用敏感类型正则
    var order = ['idcard', 'phone', 'email', 'bankcard', 'creditcode', 'ip', 'url', 'plate', 'address', 'name', 'qq', 'passport'];
    order.forEach(function (typeId) {
      var def = FIELD_TYPES[typeId];
      if (!def || !def.regex) return;
      var rule = state.fieldRules['__text__' + typeId] || { type: typeId, strategy: '' };
      var strategy = rule.strategy || globalOpts.defaultStrategy;
      if (strategy === 'keep') return;

      var regex = new RegExp(def.regex.source, 'g');
      result = result.replace(regex, function (match) {
        maskedCells++;
        stats[typeId] = (stats[typeId] || 0) + 1;
        return applyStrategy(match, { type: typeId, strategy: strategy, keepFront: rule.keepFront, keepBack: rule.keepBack }, globalOpts);
      });
    });

    // 2. 应用自定义正则
    if (customRules.length) {
      result = applyCustomRegex(result, customRules, globalOpts);
    }

    return {
      mode: 'text',
      original: text,
      masked: result,
      stats: stats,
      totalCells: totalCells,
      maskedCells: maskedCells
    };
  }

  /* ============================================================
   * 主处理流程
   * ============================================================ */
  function processAll() {
    var text = inputEl.value;
    inputErrorEl.hidden = true;

    if (!text.trim()) {
      toast('请先输入数据');
      return;
    }

    var globalOpts = collectGlobalOpts();
    var customRules = parseCustomRegex(customRegexEl.value, globalOpts);
    var mode = detectInputMode(text, inputModeEl.value);

    try {
      if (mode === 'json') {
        var parsed;
        try { parsed = JSON.parse(text); }
        catch (e) {
          // 尝试简单修复
          var fixed = text.replace(/,\s*([}\]])/g, '$1').replace(/'/g, '"');
          parsed = JSON.parse(fixed);
        }
        if (state.fieldRules['__json_parsed__'] !== JSON.stringify(parsed).length) {
          // 每次不同解析，重置字段规则以重新识别
        }
        // 收集 JSON 所有 key 供字段规则使用
        collectJsonKeys(parsed);
        renderFieldRulesFromJson(parsed);
        state.result = processJSON(parsed, globalOpts, customRules);
      } else if (mode === 'csv') {
        var table = parseCSV(text);
        if (!table.headers.length) {
          toast('CSV 没有有效数据');
          return;
        }
        renderFieldRules(table.headers, table.rows);
        state.result = processCSV(table.headers, table.rows, globalOpts, customRules);
      } else {
        // 纯文本模式
        renderTextFieldRules();
        state.result = processText(text, globalOpts, customRules);
      }

      renderCompare();
      renderStats();
      setTab('compare');
      pushHistory(text);

      toolbarInfoEl.textContent = '完成：脱敏 ' + state.result.maskedCells + ' 处';
      statsEl.textContent = '脱敏 ' + state.result.maskedCells + ' 处 · 类型 ' + Object.keys(state.result.stats).length + ' 种';
      toast('脱敏完成');
    } catch (err) {
      inputErrorEl.hidden = false;
      inputErrorEl.textContent = '解析失败：' + (err.message || err);
      toast('解析失败：' + (err.message || err));
    }
  }

  function collectJsonKeys(obj) {
    // 只是静态收集，不修改状态
  }

  function renderFieldRulesFromJson(obj) {
    var keysSet = {};
    function walk(o) {
      if (o === null || o === undefined) return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (typeof o === 'object') {
        for (var k in o) {
          if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
          keysSet[k] = (keysSet[k] || 0) + 1;
          walk(o[k]);
        }
      }
    }
    walk(obj);
    var headers = Object.keys(keysSet);
    var dummyRows = headers.map(function (k) { return []; });

    // 对每个 key 用 JSON 中实际值做样本检测
    var samplesByKey = {};
    function walk2(o, parentKey) {
      if (o === null || o === undefined) return;
      if (Array.isArray(o)) { o.forEach(function (item) { walk2(item, parentKey); }); return; }
      if (typeof o === 'object') {
        for (var k in o) {
          if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
          var v = o[k];
          if (typeof v !== 'object') {
            (samplesByKey[k] = samplesByKey[k] || []).push(v);
          } else {
            walk2(v, k);
          }
        }
      }
    }
    walk2(obj, null);

    var html = '';
    fieldCountEl.textContent = headers.length;
    headers.forEach(function (h) {
      var samples = samplesByKey[h] || [];
      var autoType = autoDetectEl.checked ? detectColumnType(h, samples) : 'text';
      var existing = state.fieldRules[h];
      if (!existing) {
        existing = state.fieldRules[h] = { type: autoType, strategy: '', keepFront: undefined, keepBack: undefined };
      } else if (autoDetectEl.checked && !existing._userSetType) {
        existing.type = autoType;
      }
      var typeDef = FIELD_TYPES[existing.type] || FIELD_TYPES.text;
      var isSens = typeDef.sensitive;

      var strategyOptions = [
        { v: '', label: '跟随全局' },
        { v: 'mask', label: '掩码' },
        { v: 'replace', label: '全替换' },
        { v: 'hash', label: '哈希' },
        { v: 'fake', label: '假数据' },
        { v: 'random', label: '同格式随机' },
        { v: 'delete', label: '删除' },
        { v: 'keep', label: '不脱敏' }
      ];
      var stratHtml = '';
      strategyOptions.forEach(function (o) {
        stratHtml += '<option value="' + o.v + '"' + (existing.strategy === o.v ? ' selected' : '') + '>' + o.label + '</option>';
      });
      var typeOptionsHtml = '';
      Object.keys(FIELD_TYPES).forEach(function (tid) {
        typeOptionsHtml += '<option value="' + tid + '"' + (existing.type === tid ? ' selected' : '') + '>' + FIELD_TYPES[tid].label + '</option>';
      });

      html += '<div class="dm-field-row" data-col="' + escapeHtml(h) + '">' +
        '<div class="dm-field-head">' +
          '<span class="dm-field-name" title="' + escapeHtml(h) + '">' + escapeHtml(h) + '</span>' +
          '<span class="dm-field-type' + (isSens ? ' sensitive' : '') + '">' + (isSens ? '敏感 · ' : '') + typeDef.label + '</span>' +
        '</div>' +
        '<div class="dm-field-controls">' +
          '<select class="dm-select-sm dm-field-type-select">' + typeOptionsHtml + '</select>' +
          '<select class="dm-select-sm dm-field-strategy-select">' + stratHtml + '</select>' +
        '</div>' +
        '<div class="dm-field-controls">' +
          '<input type="number" class="dm-field-num dm-field-front" min="0" max="20" placeholder="前" value="' + (existing.keepFront !== undefined ? existing.keepFront : '') + '">' +
          '<input type="number" class="dm-field-num dm-field-back" min="0" max="20" placeholder="后" value="' + (existing.keepBack !== undefined ? existing.keepBack : '') + '">' +
        '</div>' +
      '</div>';
    });
    fieldRulesEl.innerHTML = html || '<div class="dm-empty-small">JSON 中没有可识别的字段</div>';
  }

  function renderTextFieldRules() {
    fieldCountEl.textContent = '文本模式';
    fieldRulesEl.innerHTML = '<div class="dm-empty-small">纯文本模式按全局策略识别并脱敏，无需字段规则</div>';
  }

  /* ============================================================
   * 渲染对比
   * ============================================================ */
  function renderCompare() {
    var r = state.result;
    if (!r) {
      compareEmptyEl.hidden = false;
      compareWrapEl.hidden = true;
      return;
    }
    compareEmptyEl.hidden = true;
    compareWrapEl.hidden = false;

    if (r.mode === 'csv') {
      var html = '<div class="dm-compare-grid">';
      // 原始
      html += '<div class="dm-compare-col">' +
        '<div class="dm-compare-title">原始数据（' + r.original.length + ' 行）</div>' +
        buildTableHtml(r.headers, r.original, null) +
        '</div>';
      // 脱敏后
      html += '<div class="dm-compare-col">' +
        '<div class="dm-compare-title after">脱敏后数据</div>' +
        buildTableHtml(r.headers, r.masked, r.original) +
        '</div>';
      html += '</div>';
      compareWrapEl.innerHTML = html;
    } else if (r.mode === 'json') {
      var html2 = '<div class="dm-compare-text">' +
        '<div><div class="dm-compare-title">原始 JSON</div>' +
        '<pre class="dm-compare-pre">' + escapeHtml(JSON.stringify(r.original, null, 2)) + '</pre></div>' +
        '<div><div class="dm-compare-title after">脱敏后 JSON</div>' +
        '<pre class="dm-compare-pre after">' + escapeHtml(JSON.stringify(r.masked, null, 2)) + '</pre></div>' +
        '</div>';
      compareWrapEl.innerHTML = html2;
    } else {
      var html3 = '<div class="dm-compare-text">' +
        '<div><div class="dm-compare-title">原始文本</div>' +
        '<pre class="dm-compare-pre">' + escapeHtml(r.original) + '</pre></div>' +
        '<div><div class="dm-compare-title after">脱敏后文本</div>' +
        '<pre class="dm-compare-pre after">' + escapeHtml(r.masked) + '</pre></div>' +
        '</div>';
      compareWrapEl.innerHTML = html3;
    }
  }

  function buildTableHtml(headers, rows, originalRows) {
    var html = '<table class="dm-compare-table"><thead><tr><th>#</th>';
    headers.forEach(function (h) { html += '<th>' + escapeHtml(h) + '</th>'; });
    html += '</tr></thead><tbody>';
    var maxRows = Math.min(rows.length, 500);
    for (var i = 0; i < maxRows; i++) {
      html += '<tr>';
      html += '<td class="row-idx">' + (i + 1) + '</td>';
      headers.forEach(function (h, idx) {
        var v = rows[i][idx] == null ? '' : String(rows[i][idx]);
        var changed = originalRows && originalRows[i][idx] != null && String(originalRows[i][idx]) !== v;
        html += '<td class="' + (changed ? 'masked' : 'unchanged') + '">' + escapeHtml(v) + '</td>';
      });
      html += '</tr>';
    }
    if (rows.length > maxRows) {
      html += '<tr><td colspan="' + (headers.length + 1) + '" style="text-align:center;color:var(--theme-text-faint);">仅显示前 ' + maxRows + ' 行（共 ' + rows.length + ' 行）</td></tr>';
    }
    html += '</tbody></table>';
    return html;
  }

  /* ============================================================
   * 渲染统计
   * ============================================================ */
  function renderStats() {
    var r = state.result;
    if (!r) {
      statsEmptyEl.hidden = false;
      statsGridEl.hidden = true;
      return;
    }
    statsEmptyEl.hidden = true;
    statsGridEl.hidden = false;

    var total = 0;
    for (var t in r.stats) total += r.stats[t];

    var cards = '';
    cards += '<div class="dm-stat-card">' +
      '<div class="dm-stat-title">脱敏总数</div>' +
      '<div class="dm-stat-value">' + r.maskedCells + '</div>' +
      '<div class="dm-stat-sub">处敏感数据已脱敏</div>' +
      '</div>';

    cards += '<div class="dm-stat-card">' +
      '<div class="dm-stat-title">识别类型数</div>' +
      '<div class="dm-stat-value">' + Object.keys(r.stats).length + '</div>' +
      '<div class="dm-stat-sub">敏感字段类型</div>' +
      '</div>';

    if (r.mode === 'csv') {
      cards += '<div class="dm-stat-card">' +
        '<div class="dm-stat-title">数据行数</div>' +
        '<div class="dm-stat-value">' + r.original.length + '</div>' +
        '<div class="dm-stat-sub">' + r.headers.length + ' 列</div>' +
        '</div>';
    }

    // 类型分布
    cards += '<div class="dm-stat-card" style="grid-column: 1 / -1;">' +
      '<div class="dm-stat-title">字段类型分布</div>' +
      '<div class="dm-type-list">';
    if (Object.keys(r.stats).length) {
      Object.keys(r.stats).sort(function (a, b) { return r.stats[b] - r.stats[a]; }).forEach(function (tid) {
        var def = FIELD_TYPES[tid] || { label: tid };
        cards += '<div class="dm-type-item">' +
          '<span class="dm-type-name">' + escapeHtml(def.label) + '</span>' +
          '<span class="dm-type-cnt">' + r.stats[tid] + ' 处</span>' +
          '</div>';
      });
    } else {
      cards += '<div class="dm-type-item"><span class="dm-type-name">未识别到敏感字段</span><span class="dm-type-cnt">0</span></div>';
    }
    cards += '</div></div>';

    statsGridEl.innerHTML = cards;
  }

  /* ============================================================
   * 标签切换
   * ============================================================ */
  function setTab(name) {
    state.currentTab = name;
    tabBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }
  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.dataset.tab); });
  });

  /* ============================================================
   * 导出
   * ============================================================ */
  copyBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r) { toast('还没有脱敏结果'); return; }
    var text;
    if (r.mode === 'csv') {
      text = [r.headers.join(',')].concat(r.masked.map(function (row) { return row.map(function (c) { return String(c == null ? '' : c).replace(/,/g, '，').replace(/\n/g, ' '); }).join(','); })).join('\n');
    } else if (r.mode === 'json') {
      text = JSON.stringify(r.masked, null, 2);
    } else {
      text = r.masked;
    }
    copyText(text);
  });

  dlCsvBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r) { toast('还没有脱敏结果'); return; }
    if (r.mode === 'csv') {
      var rows = [r.headers].concat(r.masked);
      var csv;
      if (window.Papa && typeof window.Papa.unparse === 'function') {
        csv = window.Papa.unparse(rows);
      } else {
        csv = rows.map(function (row) {
          return row.map(function (c) {
            c = String(c == null ? '' : c);
            return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
          }).join(',');
        }).join('\n');
      }
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'masked-' + Date.now() + '.csv');
      toast('已下载 masked.csv');
    } else {
      var txt = r.masked;
      if (typeof txt !== 'string') txt = JSON.stringify(txt, null, 2);
      downloadBlob(new Blob([txt], { type: 'text/plain;charset=utf-8' }), 'masked-' + Date.now() + '.txt');
      toast('已下载 masked.txt');
    }
  });

  dlJsonBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r) { toast('还没有脱敏结果'); return; }
    var data;
    if (r.mode === 'csv') {
      data = { headers: r.headers, rows: r.masked };
    } else if (r.mode === 'json') {
      data = r.masked;
    } else {
      data = { text: r.masked };
    }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), 'masked-' + Date.now() + '.json');
    toast('已下载 masked.json');
  });

  dlXlsxBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r) { toast('还没有脱敏结果'); return; }
    if (!window.XLSX) { toast('xlsx.full.min.js 未加载'); return; }

    var wb = window.XLSX.utils.book_new();
    var ws;
    if (r.mode === 'csv') {
      var aoa = [r.headers].concat(r.masked);
      ws = window.XLSX.utils.aoa_to_sheet(aoa);
    } else if (r.mode === 'json') {
      var jsonArr = Array.isArray(r.masked) ? r.masked : [r.masked];
      ws = window.XLSX.utils.json_to_sheet(jsonArr);
    } else {
      var textLines = String(r.masked).split(/\r?\n/).map(function (l) { return [l]; });
      ws = window.XLSX.utils.aoa_to_sheet(textLines);
    }
    window.XLSX.utils.book_append_sheet(wb, ws, '脱敏结果');
    window.XLSX.writeFile(wb, 'masked-' + Date.now() + '.xlsx');
    toast('已下载 masked.xlsx');
  });

  dlHtmlBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r) { toast('还没有脱敏结果'); return; }
    var globalOpts = collectGlobalOpts();
    var ruleRows = [];
    Object.keys(state.fieldRules).forEach(function (col) {
      var rule = state.fieldRules[col];
      var def = FIELD_TYPES[rule.type] || { label: rule.type };
      ruleRows.push('<tr><td>' + escapeHtml(col) + '</td><td>' + escapeHtml(def.label) + '</td><td>' + escapeHtml(rule.strategy || '跟随全局') + '</td></tr>');
    });

    var maskedText = '';
    if (r.mode === 'csv') {
      var aoa = [r.headers].concat(r.masked);
      maskedText = aoa.map(function (row) { return row.join(' , '); }).join('\n');
    } else if (r.mode === 'json') {
      maskedText = JSON.stringify(r.masked, null, 2);
    } else {
      maskedText = r.masked;
    }

    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>数据脱敏报告</title>\n<style>\n' +
      'body{margin:0;background:#fdf8ec;color:#3d3226;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;}\n' +
      '.wrap{max-width:1100px;margin:0 auto;}\n' +
      'h1{font-size:1.3rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;color:#6b5d47;margin-bottom:16px;}\n' +
      'h2{font-size:1rem;margin:20px 0 8px;}\n' +
      'table{width:100%;border-collapse:collapse;font-size:.78rem;background:#fff;}\n' +
      'th,td{padding:6px 10px;border:1px solid #ddcfb3;text-align:left;font-family:"SF Mono",Consolas,monospace;}\n' +
      'th{background:#fdf8ec;color:#6b5d47;}\n' +
      'pre{background:#fff;border:1px solid #ddcfb3;border-radius:10px;padding:14px;overflow:auto;font-family:"SF Mono",Consolas,monospace;font-size:.78rem;line-height:1.6;white-space:pre-wrap;}\n' +
      '.stat{display:inline-block;padding:6px 14px;border-radius:999px;background:#fdf8ec;border:1px solid #ddcfb3;margin-right:6px;font-size:.76rem;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>🎭 数据脱敏报告</h1>\n' +
      '<div class="sub">生成时间：' + new Date().toLocaleString() + ' · 模式：' + escapeHtml(r.mode) + '</div>\n' +
      '<h2>脱敏统计</h2>\n' +
      '<div><span class="stat">脱敏总数：' + r.maskedCells + '</span>' +
      '<span class="stat">类型数：' + Object.keys(r.stats).length + '</span>' +
      '<span class="stat">全局策略：' + escapeHtml(globalOpts.defaultStrategy) + '</span></div>\n' +
      '<h2>字段规则</h2>\n<table><thead><tr><th>字段</th><th>类型</th><th>策略</th></tr></thead><tbody>' + (ruleRows.join('') || '<tr><td colspan="3">文本模式</td></tr>') + '</tbody></table>\n' +
      '<h2>脱敏后结果</h2>\n<pre>' + escapeHtml(maskedText) + '</pre>\n' +
      '</div>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'masked-report-' + Date.now() + '.html');
    toast('已导出 HTML 报告');
  });

  clearBtn.addEventListener('click', function () {
    inputEl.value = '';
    state.parsed = null;
    state.result = null;
    state.fieldRules = {};
    inputErrorEl.hidden = true;
    fieldRulesEl.innerHTML = '<div class="dm-empty-small">识别到表格后在此显示字段规则</div>';
    fieldCountEl.textContent = '0';
    compareEmptyEl.hidden = false;
    compareWrapEl.hidden = true;
    statsEmptyEl.hidden = false;
    statsGridEl.hidden = true;
    toolbarInfoEl.textContent = '就绪';
    statsEl.textContent = '等待输入';
    toast('已清空');
  });

  /* ============================================================
   * 预设模板
   * ============================================================ */
  var TEMPLATES = {
    users: '姓名,手机号,邮箱,身份证号,地址\n张三,13800138000,zhangsan@example.com,11010519491231002X,上海市浦东新区张江路88号\n李四,13900139000,lisi@example.com,110105194912310033,北京市海淀区中关村大街1号\n王五,13700137000,wangwu@example.com,310101199001011234,广州市天河区天河路100号',
    orders: '订单号,客户姓名,手机号,收货地址,金额,下单时间\nORD-2024-001,张三,13800138000,上海市浦东新区张江路88号,299.00,2024-01-15 10:30:00\nORD-2024-002,李四,13900139000,北京市海淀区中关村大街1号,199.00,2024-01-16 14:20:00\nORD-2024-003,王五,13700137000,广州市天河区天河路100号,499.00,2024-01-17 09:15:00',
    employees: '工号,姓名,手机,邮箱,部门,入职日期\nE001,张三,13800138000,zhangsan@company.com,技术部,2020-03-15\nE002,李四,13900139000,lisi@company.com,市场部,2021-06-20\nE003,王五,13700137000,wangwu@company.com,人事部,2019-09-01',
    customers: '会话ID,客户姓名,联系方式,反馈内容,时间\nCS-001,张三,13800138000,产品质量很好，非常满意,2024-01-15\nCS-002,李四,13900139000,物流速度有点慢，希望改进,2024-01-16\nCS-003,王五,13700137000,客服态度热情，点赞,2024-01-17',
    logs: '[2024-01-15 10:30:15] 用户 张三(13800138000) 登录成功，IP: 192.168.1.100\n[2024-01-15 10:31:22] 用户 李四(13900139000) 访问页面 /profile，邮箱 lisi@example.com\n[2024-01-15 10:32:10] 订单支付成功，订单号 ORD-2024-001，金额 ¥299.00\n[2024-01-15 10:33:45] 用户 王五(13700137000) 上传文件 a.jpg，大小 2.3MB',
    apiJson: '{\n  "code": 0,\n  "message": "success",\n  "data": {\n    "user": {\n      "id": 1001,\n      "name": "张三",\n      "phone": "13800138000",\n      "email": "zhangsan@example.com",\n      "idCard": "11010519491231002X",\n      "address": "上海市浦东新区张江路88号",\n      "ip": "192.168.1.100"\n    },\n    "orders": [\n      { "orderId": "ORD-2024-001", "amount": 299.00, "status": "paid" }\n    ]\n  }\n}'
  };

  tplGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.dm-tpl-btn');
    if (!btn) return;
    var key = btn.dataset.tpl;
    var t = TEMPLATES[key];
    if (!t) return;
    inputEl.value = t;
    Array.prototype.forEach.call(tplGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    inputModeEl.value = (key === 'logs') ? 'text' : (key === 'apiJson' ? 'json' : 'csv');
    // 清空旧字段规则（模板变化后重新识别）
    state.fieldRules = {};
    setTab('input');
    toast('已填入模板：' + btn.textContent);
    setTimeout(processAll, 100);
  });

  /* ============================================================
   * 文件导入
   * ============================================================ */
  fileInput.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var name = (f.name || '').toLowerCase();
    if (/\.(xlsx|xls)$/.test(name)) {
      if (!window.XLSX) { toast('xlsx.full.min.js 未加载'); return; }
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var data = new Uint8Array(e.target.result);
          var wb = window.XLSX.read(data, { type: 'array' });
          var sheetName = wb.SheetNames[0];
          var sheet = wb.Sheets[sheetName];
          var csv = window.XLSX.utils.sheet_to_csv(sheet);
          inputEl.value = csv;
          inputModeEl.value = 'csv';
          state.fieldRules = {};
          toast('已导入 ' + f.name);
          setTimeout(processAll, 100);
        } catch (err) {
          toast('Excel 解析失败：' + (err.message || err));
        }
      };
      reader.readAsArrayBuffer(f);
    } else {
      var reader2 = new FileReader();
      reader2.onload = function (e) {
        inputEl.value = e.target.result;
        inputModeEl.value = 'auto';
        state.fieldRules = {};
        toast('已导入 ' + f.name);
        setTimeout(processAll, 100);
      };
      reader2.readAsText(f);
    }
    this.value = '';
  });

  inputEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  inputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      var dt = new DataTransfer();
      dt.items.add(e.dataTransfer.files[0]);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change'));
    }
  });

  /* ============================================================
   * 主按钮
   * ============================================================ */
  processBtn.addEventListener('click', processAll);

  /* 自动识别开关变化时，重新识别字段 */
  autoDetectEl.addEventListener('change', function () {
    // 清掉自动识别的缓存，重新识别
    Object.keys(state.fieldRules).forEach(function (k) {
      if (!state.fieldRules[k]._userSetType) {
        delete state.fieldRules[k];
      }
    });
    if (inputEl.value.trim()) {
      setTimeout(processAll, 100);
    }
  });

  /* 全局策略变化时，若此前没有结果，提示 */
  defaultStrategyEl.addEventListener('change', function () {
    if (inputEl.value.trim() && state.result) {
      setTimeout(processAll, 100);
    }
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'data_masker_history_v1';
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
      historyEl.innerHTML = '<div class="dm-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="dm-history-item" data-idx="' + idx + '" title="' + escapeHtml(h.full) + '">' +
        ts + ' · ' + escapeHtml(h.preview) + '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.dm-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    inputEl.value = h.full;
    state.fieldRules = {};
    processAll();
    toast('已载入历史');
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
        processAll();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      processAll();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      copyBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      dlCsvBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  renderHistory();
  setTab('input');

  // 自动载入示例
  (function initDefault() {
    var stored = null;
    try { stored = localStorage.getItem('data_masker_draft_v1'); } catch (e) {}
    if (stored) {
      inputEl.value = stored;
    } else {
      inputEl.value = TEMPLATES.users;
    }
    setTimeout(processAll, 100);
  })();

  // 自动保存草稿
  var draftTimer = null;
  inputEl.addEventListener('input', function () {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem('data_masker_draft_v1', inputEl.value); } catch (e) {}
    }, 800);
  });
})();
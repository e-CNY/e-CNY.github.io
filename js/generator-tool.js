/* js/generator-tool.js - Chance.js 增强版 */
(function () {
  'use strict';

  /* ================= 常量 ================= */
  var THEME_KEY = 'generator_tool_theme_v2';
  var HISTORY_KEY = 'generator_tool_history_v2';
  var MAX_HISTORY = 50;

  var CROCKFORD32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var NANOID_ALPHABET = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';

  // 初始化 Chance.js (如果可用)
  var chance = window.Chance ? new window.Chance() : null;

  /* ================= DOM ================= */
  function $(id) { return document.getElementById(id); }

  var els = {};
  function cacheEls() {
    els.tabs = document.querySelectorAll('.gn-tab');
    els.panels = document.querySelectorAll('.gn-panel');
    
    els.btnHistory = $('btn-history');
    els.historyCount = $('history-count');
    els.btnTheme = $('btn-theme');

    // ID & 调色板
    els.idList = $('id-list');
    els.paletteContainer = $('palette-container');
    els.btnGenPalette = $('btn-gen-palette');

    // Mock
    els.mockFilters = $('mock-filters');
    els.mockList = $('mock-list');

    // 批量
    els.batchCount = $('batch-count');
    els.batchFormat = $('batch-format');
    els.batchFields = $('batch-fields');
    els.btnBatchGen = $('btn-batch-gen');
    els.btnBatchCopy = $('btn-batch-copy');
    els.btnBatchDownload = $('btn-batch-download');
    els.batchOutput = $('batch-output');

    // 密码
    els.pwdLen = $('pwd-len');
    els.pwdLenVal = $('pwd-len-val');
    els.pwdUpper = $('pwd-upper');
    els.pwdLower = $('pwd-lower');
    els.pwdNum = $('pwd-num');
    els.pwdSym = $('pwd-sym');
    els.pwdNoAmbiguous = $('pwd-no-ambiguous');
    els.pwdNoSimilar = $('pwd-no-similar');
    els.pwdRequireAll = $('pwd-require-all');
    els.pwdExclude = $('pwd-exclude');
    els.pwdBatchSeg = $('pwd-batch-seg');
    els.btnGenPwd = $('btn-gen-pwd');
    els.pwdOutputs = $('pwd-outputs');

    // 短语
    els.phraseWords = $('phrase-words');
    els.phraseSep = $('phrase-sep');
    els.phraseCap = $('phrase-cap');
    els.phraseNumber = $('phrase-number');
    els.phraseSymbol = $('phrase-symbol');
    els.btnGenPhrase = $('btn-gen-phrase');
    els.phraseOutputs = $('phrase-outputs');

    // 历史
    els.drawer = $('drawer');
    els.drawerBackdrop = $('drawer-backdrop');
    els.drawerClose = $('drawer-close');
    els.drawerList = $('drawer-list');
    els.clearHistory = $('clear-history');

    els.toast = $('gn-toast');
  }

  /* ================= 状态 ================= */
  var state = {
    theme: 'light',
    mockFilter: 'all',
    pwdBatch: 1,
    history: []
  };

  var toastTimer = null;

  /* ================= 工具 ================= */
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 1600);
  }

  function copyText(text) {
    if (!text) { showToast('没有可复制内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast('✅ 已复制'); }).catch(function () { fallbackCopy(text); });
    } else { fallbackCopy(text); }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta); showToast('✅ 已复制');
    } catch (e) { showToast('❌ 复制失败'); }
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ================= 加密安全随机 ================= */
  function randomBytes(n) {
    var bytes = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(bytes); }
    else { for (var i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256); }
    return bytes;
  }
  function randomInt(max) {
    if (max <= 0) return 0;
    var limit = Math.floor(0xFFFFFFFF / max) * max;
    var arr = new Uint32Array(1);
    do {
      if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(arr); }
      else { arr[0] = Math.floor(Math.random() * 0xFFFFFFFF); }
    } while (arr[0] >= limit);
    return arr[0] % max;
  }
  function randomIntRange(min, max) { return min + randomInt(max - min + 1); }
  function pick(arr) { return arr[randomInt(arr.length)]; }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ================= ID 生成 ================= */
  function uuidv4() {
    var bytes = randomBytes(16);
    bytes[6] = (bytes[6] & 0x0F) | 0x40;
    bytes[8] = (bytes[8] & 0x3F) | 0x80;
    var hex = [];
    for (var i = 0; i < 16; i++) hex.push(bytes[i].toString(16).padStart(2, '0'));
    var h = hex.join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function uuidv7() {
    var bytes = randomBytes(16);
    var ts = BigInt(Date.now());
    bytes[0] = Number((ts >> 40n) & 0xFFn); bytes[1] = Number((ts >> 32n) & 0xFFn);
    bytes[2] = Number((ts >> 24n) & 0xFFn); bytes[3] = Number((ts >> 16n) & 0xFFn);
    bytes[4] = Number((ts >> 8n) & 0xFFn);  bytes[5] = Number(ts & 0xFFn);
    bytes[6] = (bytes[6] & 0x0F) | 0x70;
    bytes[8] = (bytes[8] & 0x3F) | 0x80;
    var hex = [];
    for (var i = 0; i < 16; i++) hex.push(bytes[i].toString(16).padStart(2, '0'));
    var h = hex.join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function encodeCrockford32(value, length) {
    var out = '';
    for (var i = 0; i < length; i++) { out = CROCKFORD32[value % 32] + out; value = Math.floor(value / 32); }
    return out;
  }
  function generateULID() {
    var timeStr = encodeCrockford32(Date.now(), 10);
    var rand = randomBytes(16), randStr = '';
    for (var i = 0; i < 16; i++) randStr += CROCKFORD32[rand[i] % 32];
    return timeStr + randStr;
  }
  var SNOWFLAKE_EPOCH = 1288834974657n;
  var snowflakeWorkerId = BigInt(randomIntRange(0, 1023));
  var snowflakeLastTime = 0n, snowflakeSeq = 0n;
  function generateSnowflake() {
    var now = BigInt(Date.now());
    if (now === snowflakeLastTime) {
      snowflakeSeq = (snowflakeSeq + 1n) & 4095n;
      if (snowflakeSeq === 0n) { while (BigInt(Date.now()) <= snowflakeLastTime) {} now = BigInt(Date.now()); }
    } else { snowflakeSeq = 0n; }
    snowflakeLastTime = now;
    var timestamp = now - SNOWFLAKE_EPOCH;
    return ((timestamp << 22n) | (snowflakeWorkerId << 12n) | snowflakeSeq).toString();
  }
  function nanoid(size) {
    size = size || 21; var rand = randomBytes(size), id = '';
    for (var i = 0; i < size; i++) id += NANOID_ALPHABET[rand[i] & 63];
    return id;
  }
  function cuid2() {
    var t = Date.now().toString(36), rand = '';
    for (var i = 0; i < 20; i++) rand += 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36)];
    return 'c' + t + rand;
  }
  var objectIdCounter = randomInt(0xFFFFFF);
  function objectId() {
    var ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0'), rand = '';
    for (var i = 0; i < 10; i++) rand += '0123456789abcdef'[randomInt(16)];
    objectIdCounter = (objectIdCounter + 1) & 0xFFFFFF;
    return ts + rand + objectIdCounter.toString(16).padStart(6, '0');
  }

  var ID_GENERATORS = [
    { key: 'uuid', label: 'UUID v4', desc: '通用唯一标识', gen: uuidv4 },
    { key: 'uuidv7', label: 'UUID v7', desc: '时间有序', gen: uuidv7 },
    { key: 'ulid', label: 'ULID', desc: '26 位 Base32', gen: generateULID },
    { key: 'snowflake', label: 'Snowflake', desc: '分布式 ID', gen: generateSnowflake },
    { key: 'nanoid', label: 'NanoID', desc: 'URL 安全短 ID', gen: function () { return nanoid(21); } },
    { key: 'cuid2', label: 'CUID2', desc: '抗碰撞', gen: cuid2 },
    { key: 'objectid', label: 'ObjectId', desc: 'MongoDB Hex', gen: objectId }
  ];

  function renderIdList() {
    els.idList.innerHTML = ID_GENERATORS.map(function (g) {
      return '<div class="gn-id-item"><div class="gn-id-label"><span>' + escapeHtml(g.label) + '</span><span class="gn-id-desc">' + escapeHtml(g.desc) + '</span></div>' +
        '<div class="gn-id-value-wrap"><div class="gn-id-value" data-key="' + g.key + '"></div><button class="gn-id-gen-btn" data-key="' + g.key + '">生成</button></div></div>';
    }).join('');
  }
  function generateId(key) {
    var g = ID_GENERATORS.find(function (x) { return x.key === key; });
    if (!g) return;
    var value = g.gen();
    var target = els.idList.querySelector('.gn-id-value[data-key="' + key + '"]');
    if (target) target.textContent = value;
    addHistory('id', g.label, value);
  }

  /* ================= 调色板 ================= */
  function generatePalette() {
    var colors = [];
    if (chance) {
      var baseHue = chance.integer({ min: 0, max: 360 });
      for (var i = 0; i < 5; i++) {
        var c = chance.color({ format: 'hex' });
        colors.push(c);
      }
    } else {
      for (var j = 0; j < 5; j++) colors.push('#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'));
    }
    
    els.paletteContainer.innerHTML = colors.map(function(c) {
      return '<div class="gn-color-block" style="background:' + c + '" data-color="' + c + '"><span class="gn-color-hex">' + c.toUpperCase() + '</span></div>';
    }).join('');
  }

  /* ================= Mock 数据 (Chance + 原生) ================= */
  var MOCK_DATA = {
    name_cn: { label: '中文名', categories: ['cn'], gen: function () {
      var surnames = '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章云苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳鲍史唐费廉岑薛雷贺倪汤滕殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹姚邵湛汪祁毛禹狄米贝明臧计伏成戴谈宋茅庞熊纪舒屈项祝董梁杜阮蓝闵席季麻强贾路娄危江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡凌霍虞万支柯昝管卢莫经房裘缪干解应宗丁宣邓郁单杭洪包诸左石崔吉钮龚程嵇邢滑裴陆荣翁荀羊於惠甄曲家封芮羿储靳汲邴糜松井段富巫乌焦巴弓牧隗山谷车侯宓蓬全郗班仰秋仲伊宫宁仇栾暴甘钭历戎祖武符刘景詹束龙叶幸司韶郜黎蓟薄印宿白怀蒲邰从鄂索咸籍赖卓蔺屠蒙池乔阴胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍却璩桑桂濮牛寿通边扈燕冀郏浦尚农温别庄晏柴瞿阎充慕连茹习宦艾鱼容向古易慎戈廖庾终暨居衡步都耿满弘匡国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷訾辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公'.split('');
      var names = '伟强军洋勇杰涛明超刚平辉健斌龙飞鹏磊峰帅浩康乐凡晨轩泽宇睿昊子浩然明轩子涵鹏飞俊杰志强建国建华德胜文博芳娜敏静秀英艳娟霞秀兰丽燕洁梅琳婷雅静雅琪思婷雨欣欣怡梓涵紫萱诗涵语嫣诗琪悦静怡雅涵雨萱梦琪雪欣'.split('');
      return pick(surnames) + pick(names);
    }},
    name_en: { label: '英文名', categories: ['en'], gen: function () { return chance ? chance.name() : 'John Doe'; } },
    email: { label: '邮箱', categories: ['all'], gen: function () { return chance ? chance.email() : 'test@example.com'; } },
    phone_cn: { label: '手机号 (中)', categories: ['cn'], gen: function () {
      var prefixes = ['130','131','132','133','134','135','136','137','138','139','145','147','149','150','151','152','153','155','156','157','158','159','166','170','171','172','173','175','176','177','178','180','181','182','183','184','185','186','187','188','189','191','198','199'];
      return pick(prefixes) + String(randomIntRange(10000000, 99999999));
    }},
    phone_en: { label: '手机号 (美)', categories: ['en'], gen: function () { return chance ? chance.phone() : '+1-555-0199'; } },
    company_cn: { label: '公司名 (中)', categories: ['cn'], gen: function () {
      return pick(['北京','上海','深圳','广州','杭州','成都']) + pick(['科技','网络','数据','智能','软件']) + pick(['有限公司','股份有限公司']);
    }},
    company_en: { label: '公司名 (英)', categories: ['en'], gen: function () { return chance ? chance.company() : 'Acme Corp'; } },
    address_cn: { label: '地址 (中)', categories: ['cn'], gen: function () {
      return pick(['北京市朝阳区','上海市浦东新区','广东省深圳市南山区','浙江省杭州市西湖区']) + pick(['中山路','人民路','科技大道']) + String(randomIntRange(1, 999)) + '号';
    }},
    address_en: { label: '地址 (美)', categories: ['en'], gen: function () { return chance ? chance.address() : '123 Main St, Springfield'; } },
    ipv4: { label: 'IPv4', categories: ['network'], gen: function () { return chance ? chance.ip() : '192.168.1.1'; } },
    ipv6: { label: 'IPv6', categories: ['network'], gen: function () { return chance ? chance.ipv6() : '2001:0db8:85a3:0000:0000:8a2e:0370:7334'; } },
    mac: { label: 'MAC 地址', categories: ['network'], gen: function () { return chance ? chance.mac_address() : '00:1B:44:11:3A:B7'; } },
    url: { label: 'URL', categories: ['network'], gen: function () { return chance ? chance.url() : 'https://example.com'; } },
    date: { label: '日期时间', categories: ['misc'], gen: function () {
      return chance ? chance.date({ string: true }) + ' ' + chance.hour({ twentyfour: true }) + ':' + chance.minute() : new Date().toISOString();
    }},
    coords: { label: '经纬度', categories: ['misc'], gen: function () { return chance ? chance.coordinates() : '40.7128, -74.0060'; } }
  };

  var MOCK_FILTERS = [
    { key: 'all', label: '全部' }, { key: 'cn', label: '🇨🇳 中国' }, { key: 'en', label: '🇺🇸 英文' }, { key: 'network', label: '🌐 网络' }, { key: 'misc', label: '🔧 其他' }
  ];

  function renderMockFilters() {
    els.mockFilters.innerHTML = MOCK_FILTERS.map(function (f) {
      return '<button class="gn-mock-filter' + (f.key === state.mockFilter ? ' active' : '') + '" data-filter="' + f.key + '">' + escapeHtml(f.label) + '</button>';
    }).join('');
  }

  function renderMockList() {
    var keys = Object.keys(MOCK_DATA);
    if (state.mockFilter !== 'all') {
      keys = keys.filter(function (k) { return MOCK_DATA[k].categories.indexOf(state.mockFilter) > -1 || MOCK_DATA[k].categories.indexOf('all') > -1; });
    }
    els.mockList.innerHTML = keys.map(function (key) {
      var item = MOCK_DATA[key];
      return '<div class="gn-mock-item"><span class="gn-mock-label">' + escapeHtml(item.label) + '</span><span class="gn-mock-value" data-key="' + key + '"></span><button class="gn-mock-gen" data-key="' + key + '">🎲</button></div>';
    }).join('');
    keys.forEach(function (key) { generateMock(key, true); });
  }

  function generateMock(key, silent) {
    var item = MOCK_DATA[key];
    if (!item) return;
    var value = item.gen();
    var target = els.mockList.querySelector('.gn-mock-value[data-key="' + key + '"]');
    if (target) target.textContent = value;
    if (!silent) addHistory('mock', item.label, value);
    return value;
  }

  /* ================= 批量生成 ================= */
  function generateBatch() {
    var count = parseInt(els.batchCount.value, 10) || 10;
    count = Math.max(1, Math.min(500, count));
    var format = els.batchFormat.value;
    var fields = Array.prototype.map.call(els.batchFields.querySelectorAll('input:checked'), function(el) { return el.value; });
    
    if (fields.length === 0) { showToast('请至少选择一个字段'); return; }

    var data = [];
    for (var i = 0; i < count; i++) {
      var row = {};
      fields.forEach(function(f) {
        if (f === 'name') row.name = chance ? chance.name() : 'John Doe';
        else if (f === 'email') row.email = chance ? chance.email() : 'test@example.com';
        else if (f === 'phone') row.phone = chance ? chance.phone() : '+1-555-0199';
        else if (f === 'company') row.company = chance ? chance.company() : 'Acme Corp';
        else if (f === 'address') row.address = chance ? chance.address() : '123 Main St';
        else if (f === 'date') row.date = chance ? chance.date({ string: true }) : new Date().toISOString();
      });
      data.push(row);
    }

    var output = '';
    if (format === 'json') {
      output = JSON.stringify(data, null, 2);
    } else {
      // CSV
      var headers = fields.join(',');
      var rows = data.map(function(row) {
        return fields.map(function(f) {
          var val = String(row[f] || '');
          return val.indexOf(',') > -1 ? '"' + val + '"' : val;
        }).join(',');
      });
      output = headers + '\n' + rows.join('\n');
    }
    
    els.batchOutput.value = output;
    els.btnBatchCopy.disabled = false;
    els.btnBatchDownload.disabled = false;
    showToast('✅ 已生成 ' + count + ' 条数据');
  }

  /* ================= 密码生成 ================= */
  var CHARSETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz',
    num: '0123456789', sym: '!@#$%^&*()_+-=[]{}|;:,.<>?'
  };
  var AMBIGUOUS = 'O0oIl1|`\'"';
  var SIMILAR_SYMBOLS = '`\'"|';

  function buildCharset() {
    var charset = '', excluded = els.pwdExclude.value || '';
    if (els.pwdUpper.checked) charset += CHARSETS.upper;
    if (els.pwdLower.checked) charset += CHARSETS.lower;
    if (els.pwdNum.checked) charset += CHARSETS.num;
    if (els.pwdSym.checked) charset += CHARSETS.sym;

    var filterChars = '';
    if (els.pwdNoAmbiguous.checked) filterChars += AMBIGUOUS;
    if (els.pwdNoSimilar.checked) filterChars += SIMILAR_SYMBOLS;
    filterChars += excluded;

    if (filterChars) {
      var filtered = '';
      for (var i = 0; i < charset.length; i++) {
        if (filterChars.indexOf(charset[i]) === -1) filtered += charset[i];
      }
      charset = filtered;
    }
    return charset;
  }

  function generatePassword() {
    var len = parseInt(els.pwdLen.value, 10) || 16;
    var charset = buildCharset();
    if (!charset) return null;

    var required = [];
    if (els.pwdRequireAll.checked) {
      var types = [];
      if (els.pwdUpper.checked) types.push(CHARSETS.upper);
      if (els.pwdLower.checked) types.push(CHARSETS.lower);
      if (els.pwdNum.checked) types.push(CHARSETS.num);
      if (els.pwdSym.checked) types.push(CHARSETS.sym);
      types.forEach(function (type) {
        var avail = '';
        for (var i = 0; i < type.length; i++) if (charset.indexOf(type[i]) >= 0) avail += type[i];
        if (avail.length > 0) required.push(avail[randomInt(avail.length)]);
      });
    }

    var remaining = len - required.length;
    if (remaining < 0) return null;

    var chars = required.slice();
    for (var i = 0; i < remaining; i++) chars.push(charset[randomInt(charset.length)]);
    return shuffle(chars).join('');
  }

  function calcEntropy(pwd, charsetSize) { return pwd ? pwd.length * Math.log2(charsetSize || 1) : 0; }

  function getCrackTime(bits) {
    // 假设 100 亿次/秒
    var combos = Math.pow(2, bits);
    var seconds = combos / 1e10;
    if (seconds < 1) return '瞬间';
    if (seconds < 60) return seconds.toFixed(1) + ' 秒';
    if (seconds < 3600) return (seconds / 60).toFixed(1) + ' 分钟';
    if (seconds < 86400) return (seconds / 3600).toFixed(1) + ' 小时';
    if (seconds < 31536000) return (seconds / 86400).toFixed(1) + ' 天';
    var years = seconds / 31536000;
    if (years > 1e9) return '> 10 亿年 (宇宙尺度)';
    return years.toFixed(1) + ' 年';
  }

  function getStrengthInfo(bits) {
    if (bits >= 100) return { text: '极强', color: '#2e7d32', pct: 100 };
    if (bits >= 80) return { text: '非常强', color: '#4caf50', pct: 88 };
    if (bits >= 60) return { text: '强', color: '#7ba05b', pct: 72 };
    if (bits >= 40) return { text: '中等', color: '#f1c40f', pct: 50 };
    if (bits >= 25) return { text: '较弱', color: '#e67e22', pct: 32 };
    return { text: '弱', color: '#a8452a', pct: 16 };
  }

  function renderPwdCards(passwords) {
    var charset = buildCharset(), charsetSize = charset.length;
    els.pwdOutputs.innerHTML = passwords.map(function (pwd) {
      var entropy = calcEntropy(pwd, charsetSize), info = getStrengthInfo(entropy);
      return '<div class="gn-pwd-card"><div class="gn-pwd-value-row"><div class="gn-pwd-value" data-pwd-copy="' + escapeHtml(pwd) + '">' + escapeHtml(pwd) + '</div><button class="gn-pwd-copy" data-copy="' + escapeHtml(pwd) + '">📋</button></div>' +
        '<div class="gn-strength-row"><div class="gn-strength-bar-wrap"><div class="gn-strength-bar" style="width:' + info.pct + '%;background:' + info.color + ';"></div></div>' +
        '<span class="gn-strength-text" style="color:' + info.color + ';">' + info.text + ' · ' + entropy.toFixed(1) + ' bits</span>' +
        '<span class="gn-crack-time" title="假设每秒 100 亿次破解">⏳ ' + getCrackTime(entropy) + '</span></div></div>';
    }).join('');
    passwords.forEach(function (p) { addHistory('password', '密码', p); });
  }

  function doGeneratePasswords() {
    var results = [];
    for (var i = 0; i < state.pwdBatch; i++) {
      var pwd = generatePassword();
      if (pwd) results.push(pwd);
    }
    if (results.length > 0) { renderPwdCards(results); showToast('✅ 已生成 ' + results.length + ' 个密码'); }
  }

  /* ================= Diceware 短语 ================= */
  var DICEWARE_WORDS = ('able acid acorn acre act actor adapt adopt adult after again age agree ahead aim air alarm album alert alien align alive allow alone alpha altar amber amount ample anchor angel anger angle angry animal ankle answer ant antenna any apart apple april arch arctic area arena argue arise armor army around arrow artist ash aspect asset atlas atom attic aunt author autumn avoid awake award aware axis away baby back bacon badge bad bag bake balance ball bamboo banana band bank banner bar bare barn barrel base basic basket bat batch bath battle bay beach bean bear beard beat beauty beaver bed bee beef beer begin bell belly belt bench bend berry best bet better beyond bicycle bid big bike bill bind bird birth biscuit bit bite bitter black blade blame blanket blast blaze bleach blend bless blind blink block bloom blow blue blur blush board boat body boil bold bolt bomb bone book boost boot border born boss both bottle bottom bounce bow bowl box boy brain brake branch brand brass brave bread break breeze brick bridge brief bright bring brisk broad broken bronze brook broom brother brown brush bubble bucket bud buffalo build bulb bulk bullet bundle bunker burden burger burst bus bush business busy butter button buyer buzz cabbage cabin cable cactus cage cake calf call calm camel camera camp canal candle candy cannon canoe canvas canyon capable capital captain car carbon card care cargo carpet carry cart case cash castle casual cat catalog catch cause cave cedar ceiling celery cement census cereal certain chain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chess chest chicken chief child chill chimney chip choice choose chop chorus chose chunk cider cigar cinema circle circus citizen city civil claim clap class claw clay clean clear clerk clever click client cliff climb clinic clip clock close cloth cloud clover club clue coach coal coast coat code coffee coil coin cold collar collect colony color column comb combat come comet comfort comic common company compass concert concrete conduct cone confer connect consider console copper copy coral core corn correct cost cotton couch cough could council count country couple courage course court cousin cover coyote crack craft crane crash crate crawl crazy cream create credit creek crew cricket crime crisp critic crop cross crowd crown cruise crumble crunch crush crystal cube culture cup curious current curtain curve custom cycle daily dairy daisy dance danger dare dark dash data date dawn day deal debate debris decade decide deck declare decor deer defend define degree delay deliver demand denial dentist deny depart depend deposit depth deputy derive desert design desk despair detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover dish dismiss display distance divide divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drive drop drum dry duck dumb dune during dust duty dwarf dynamic eager eagle early earn easily east easy echo ecology economy edge edit educate effort egg eight either elbow elder elect elegant element elephant elevator elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase erode error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect expire explain expose express extend extra eye fabric face fact factor fade faint faith fall false fame family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frozen fruit fuel fun funny furnace fury future gadget gain galaxy gallery game gap garage garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym habit hair half hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore ill illegal image imitate immense immune impact impose improve impulse inch include income increase index indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn lawsuit layer lazy leader leaf learn leave leg legal legend leisure lemon lend length lens leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must mutual myself mystery myth naive name napkin narrow nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear number nurse nut oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent price pride primary print priority prison private prize problem process produce profit program project promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural sad saddle sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless usual utility vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra zero zone zoo').split(' ');
  DICEWARE_WORDS = Array.from(new Set(DICEWARE_WORDS.filter(function (w) { return w.length > 0; })));

  function generatePhrase() {
    var count = parseInt(els.phraseWords.value, 10) || 4;
    var sep = els.phraseSep.value, words = [];
    for (var i = 0; i < count; i++) {
      var word = pick(DICEWARE_WORDS);
      if (els.phraseCap.checked) word = word.charAt(0).toUpperCase() + word.slice(1);
      words.push(word);
    }
    var phrase = words.join(sep);
    if (els.phraseNumber.checked) phrase += sep + randomIntRange(0, 99);
    if (els.phraseSymbol.checked) phrase += pick(['!', '@', '#', '$', '%', '&', '*', '?']);

    var entropy = count * Math.log2(DICEWARE_WORDS.length);
    if (els.phraseNumber.checked) entropy += Math.log2(100);
    if (els.phraseSymbol.checked) entropy += Math.log2(8);
    return { phrase: phrase, entropy: entropy, wordCount: count };
  }

  function renderPhraseCard(info) {
    var strength = getStrengthInfo(info.entropy);
    els.phraseOutputs.innerHTML = '<div class="gn-pwd-card"><div class="gn-pwd-value-row"><div class="gn-pwd-value" data-pwd-copy="' + escapeHtml(info.phrase) + '">' + escapeHtml(info.phrase) + '</div><button class="gn-pwd-copy" data-copy="' + escapeHtml(info.phrase) + '">📋</button></div>' +
      '<div class="gn-strength-row"><div class="gn-strength-bar-wrap"><div class="gn-strength-bar" style="width:' + strength.pct + '%;background:' + strength.color + ';"></div></div>' +
      '<span class="gn-strength-text" style="color:' + strength.color + ';">' + strength.text + ' · ' + info.entropy.toFixed(1) + ' bits · ' + info.wordCount + ' 词</span>' +
      '<span class="gn-crack-time" title="假设每秒 100 亿次破解">⏳ ' + getCrackTime(info.entropy) + '</span></div></div>';
    addHistory('phrase', '短语', info.phrase);
  }

  /* ================= 历史记录 ================= */
  function loadHistory() {
    try { state.history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') || []; }
    catch (e) { state.history = []; }
    if (!Array.isArray(state.history)) state.history = [];
    updateHistoryCount();
  }
  function saveHistory() { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(0, MAX_HISTORY))); } catch (e) {} }
  function updateHistoryCount() { if (els.historyCount) els.historyCount.textContent = state.history.length; }
  function addHistory(type, label, value) {
    if (!value) return;
    state.history = state.history.filter(function (h) { return !(h.type === type && h.value === value); });
    state.history.unshift({ type: type, label: label, value: value, ts: Date.now() });
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    saveHistory(); updateHistoryCount();
  }
  function renderDrawer() {
    if (state.history.length === 0) { els.drawerList.innerHTML = '<p class="gn-drawer-empty">暂无记录</p>'; return; }
    els.drawerList.innerHTML = state.history.map(function (h, i) {
      var d = new Date(h.ts);
      var time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      return '<div class="gn-drawer-item" data-idx="' + i + '"><div class="gn-drawer-item-type"><span>' + escapeHtml(h.label) + '</span><span>' + time + '</span></div><div class="gn-drawer-item-value">' + escapeHtml(h.value) + '</div></div>';
    }).join('');
  }
  function openDrawer() { renderDrawer(); els.drawerBackdrop.hidden = false; els.drawer.classList.add('open'); }
  function closeDrawer() { els.drawerBackdrop.hidden = true; els.drawer.classList.remove('open'); }

  /* ================= 主题 ================= */
  function loadTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === 'dark' || t === 'light') state.theme = t;
    } catch (e) {}
    applyTheme();
  }
  function applyTheme() {
    document.body.classList.toggle('theme-dark', state.theme === 'dark');
    if (els.btnTheme) els.btnTheme.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    // Tabs
    els.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        els.tabs.forEach(function (t) { t.classList.remove('active'); });
        els.panels.forEach(function (p) { p.classList.remove('active'); });
        this.classList.add('active');
        document.getElementById(this.dataset.target).classList.add('active');
      });
    });

    // 全局复制
    document.addEventListener('click', function(e) {
      var copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) { copyText(copyBtn.dataset.copy); return; }
      var pwdVal = e.target.closest('.gn-pwd-value');
      if (pwdVal && pwdVal.dataset.pwdCopy) { copyText(pwdVal.dataset.pwdCopy); return; }
      var colorBlock = e.target.closest('.gn-color-block');
      if (colorBlock) { copyText(colorBlock.dataset.color); return; }
      var mockVal = e.target.closest('.gn-mock-value');
      if (mockVal && mockVal.textContent) { copyText(mockVal.textContent); return; }
      var idVal = e.target.closest('.gn-id-value');
      if (idVal && idVal.textContent) { copyText(idVal.textContent); return; }
    });

    // ID 生成
    els.idList.addEventListener('click', function (e) {
      var genBtn = e.target.closest('.gn-id-gen-btn');
      if (genBtn) { e.preventDefault(); generateId(genBtn.dataset.key); }
    });

    // 调色板
    if (els.btnGenPalette) els.btnGenPalette.addEventListener('click', generatePalette);

    // Mock 筛选
    els.mockFilters.addEventListener('click', function (e) {
      var btn = e.target.closest('.gn-mock-filter');
      if (!btn) return;
      state.mockFilter = btn.dataset.filter;
      renderMockFilters(); renderMockList();
    });

    // Mock 重新生成
    els.mockList.addEventListener('click', function (e) {
      var genBtn = e.target.closest('.gn-mock-gen');
      if (genBtn) { e.preventDefault(); generateMock(genBtn.dataset.key, false); }
    });

    // 批量生成
    els.btnBatchGen.addEventListener('click', generateBatch);
    els.btnBatchCopy.addEventListener('click', function() { copyText(els.batchOutput.value); });
    els.btnBatchDownload.addEventListener('click', function() {
      var content = els.batchOutput.value;
      var mime = els.batchFormat.value === 'json' ? 'application/json' : 'text/csv';
      var ext = els.batchFormat.value === 'json' ? '.json' : '.csv';
      var blob = new Blob([content], { type: mime + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'mock-data-' + Date.now() + ext;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function() { URL.revokeObjectURL(url); }, 800);
      showToast('⬇️ 已下载数据文件');
    });

    // 密码逻辑
    els.pwdLen.addEventListener('input', function () { els.pwdLenVal.textContent = this.value; });
    els.pwdBatchSeg.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-count]');
      if (!btn) return;
      Array.prototype.forEach.call(this.children, function (b) { b.classList.toggle('active', b === btn); });
      state.pwdBatch = parseInt(btn.dataset.count, 10) || 1;
    });
    els.btnGenPwd.addEventListener('click', doGeneratePasswords);
    els.btnGenPhrase.addEventListener('click', function() { renderPhraseCard(generatePhrase()); showToast('✅ 短语已生成'); });

    // 主题
    els.btnTheme.addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, state.theme); } catch (e) {}
      applyTheme();
    });

    // 历史
    els.btnHistory.addEventListener('click', openDrawer);
    els.drawerClose.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.drawer.classList.contains('open')) closeDrawer();
    });
    els.drawerList.addEventListener('click', function (e) {
      var item = e.target.closest('.gn-drawer-item');
      if (!item) return;
      var h = state.history[parseInt(item.dataset.idx, 10)];
      if (h) copyText(h.value);
    });
    els.clearHistory.addEventListener('click', function () {
      if (!confirm('清空全部历史记录？')) return;
      state.history = []; saveHistory(); updateHistoryCount(); renderDrawer(); showToast('🗑 已清空历史');
    });
  }

  /* ================= 初始化 ================= */
  function init() {
    cacheEls();
    loadTheme();
    loadHistory();
    bindEvents();

    renderIdList();
    ID_GENERATORS.forEach(function(g) { generateId(g.key); }); // 初始生成一遍
    generatePalette();
    
    renderMockFilters();
    renderMockList();

    doGeneratePasswords();
    renderPhraseCard(generatePhrase());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
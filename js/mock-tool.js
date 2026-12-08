/* js/mock-tool.js - Chance.js 增强版（修复版）
 * 修复要点：
 *  1. 删除 <script defer> 依赖：改为 DOMContentLoaded / 立即执行 兜底，双击本地页面必定初始化。
 *  2. 所有事件绑定改为安全绑定 on()：元素不存在只跳过，不再因一个 null 中断全部初始化。
 *  3. 「🆔 随机数据」生成逻辑整体加 try/catch，单个字段生成失败不会整批失败；
 *     点「生成数据」必定有响应（无字段时自动勾选默认字段并提示）。
 *  4. Chance 不可用时也保证中文姓名/地址/公司等为本地字典结果，不会抛异常。
 */
(function () {
  'use strict';

  /* ================= 常量 & 库检测 ================= */
  var THEME_KEY = 'mock_tool_theme_v2';
  var HISTORY_KEY = 'mock_tool_history_v2';
  var MAX_HISTORY = 50;

  var chance = null;
  try { if (window.Chance) chance = new window.Chance(); } catch (e) { chance = null; }

  /* ================= 原生加密安全随机 (作为 Fallback) ================= */
  function randomBytes(n) {
    var bytes = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(bytes); }
    else { for (var i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256); }
    return bytes;
  }
  function randomInt(max) {
    max = Math.floor(max);
    if (max <= 0) return 0;
    if (max > 0xFFFFFFFF) return Math.floor(Math.random() * max);
    var limit = Math.floor(0xFFFFFFFF / max) * max;
    var arr = new Uint32Array(1);
    do {
      if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(arr); }
      else { arr[0] = Math.floor(Math.random() * 0xFFFFFFFF); }
    } while (arr[0] >= limit);
    return arr[0] % max;
  }
  function randomIntRange(min, max) { min = Math.floor(min); max = Math.floor(max); if (max < min) { var t = min; min = max; max = t; } return min + randomInt(max - min + 1); }
  function randomFloat() {
    var arr = new Uint32Array(1);
    if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(arr); }
    else { arr[0] = Math.floor(Math.random() * 0xFFFFFFFF); }
    return arr[0] / 0xFFFFFFFF;
  }
  function pick(arr) { if (!arr || !arr.length) return ''; return arr[randomInt(arr.length)]; }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randomInt(i + 1); var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ================= DOM 工具 ================= */
  function $(id) { return document.getElementById(id); }
  function on(el, evt, fn) {
    if (!el || typeof el.addEventListener !== 'function') return false;
    el.addEventListener(evt, fn);
    return true;
  }
  function onId(id, evt, fn) { return on($(id), evt, fn); }
  function setText(el, s) { if (el) el.textContent = s; }
  function valOf(el) { return el ? el.value : ''; }
  function checkedOf(el) { return !!(el && el.checked); }

  var els = {};
  function cacheEls() {
    els.tabs = $('mk-tabs');
    els.btnHistory = $('btn-history');
    els.historyCount = $('history-count');
    els.btnTheme = $('btn-theme');
    els.toast = $('mk-toast');

    // Mock
    els.mockCount = $('mock-count');
    els.mockCountSeg = $('mock-count-seg');
    els.mockFields = $('mock-fields');
    els.btnSelectAll = $('btn-select-all');
    els.btnSelectNone = $('btn-select-none');
    els.btnPresetCn = $('btn-select-preset-cn');
    els.btnPresetEcom = $('btn-select-preset-ecom');
    els.mockFormatSeg = $('mock-format-seg');
    els.mockTableName = $('mock-table-name');
    els.btnGenMock = $('btn-gen-mock');
    els.mockOutput = $('mock-output');
    els.mockOutputInfo = $('mock-output-info');
    els.btnMockCopy = $('btn-mock-copy');
    els.btnMockDownload = $('btn-mock-download');

    // Lottery
    els.lotteryInput = $('lottery-input');
    els.lotteryMeta = $('lottery-meta');
    els.lotteryCount = $('lottery-count');
    els.lotteryUnique = $('lottery-unique');
    els.lotteryAnimate = $('lottery-animate');
    els.btnLottery = $('btn-lottery');
    els.btnLotteryReset = $('btn-lottery-reset');
    els.btnLotteryDemo = $('btn-lottery-demo');
    els.btnLotteryClear = $('btn-lottery-clear');
    els.lotteryDisplay = $('lottery-display');
    els.lotteryHistory = $('lottery-history');

    // Dice
    els.diceQuick = $('dice-quick');
    els.diceN = $('dice-n');
    els.diceM = $('dice-m');
    els.diceModifier = $('dice-modifier');
    els.btnRollCustom = $('btn-roll-custom');
    els.btnDdStats = $('btn-dd-stats');
    els.btnClearDice = $('btn-clear-dice');
    els.diceDisplay = $('dice-display');
    els.diceHistory = $('dice-history');
    els.diceHistoryCount = $('dice-history-count');

    // Text
    els.textType = $('text-type');
    els.textCount = $('text-count');
    els.textLen = $('text-len');
    els.btnGenText = $('btn-gen-text');
    els.btnCopyText = $('btn-copy-text');
    els.textOutput = $('text-output');

    // Hash
    els.hashInput = $('hash-input');
    els.btnGenHash = $('btn-gen-hash');
    els.hashResults = $('hash-results');

    // Random
    els.rndIntMin = $('rnd-int-min');
    els.rndIntMax = $('rnd-int-max');
    els.rndIntCount = $('rnd-int-count');
    els.btnRndInt = $('btn-rnd-int');
    els.rndIntOutput = $('rnd-int-output');
    els.rndFloatMin = $('rnd-float-min');
    els.rndFloatMax = $('rnd-float-max');
    els.rndFloatDec = $('rnd-float-dec');
    els.btnRndFloat = $('btn-rnd-float');
    els.rndFloatOutput = $('rnd-float-output');
    els.rndStrLen = $('rnd-str-len');
    els.rndStrCharset = $('rnd-str-charset');
    els.btnRndStr = $('btn-rnd-str');
    els.rndStrOutput = $('rnd-str-output');
    els.btnRndColor = $('btn-rnd-color');
    els.btnRndColorBatch = $('btn-rnd-color-batch');
    els.rndColorOutput = $('rnd-color-output');
    els.rndUuidCount = $('rnd-uuid-count');
    els.btnRndUuid = $('btn-rnd-uuid');
    els.rndUuidOutput = $('rnd-uuid-output');
    els.btnCoin = $('btn-coin');
    els.btnDie6 = $('btn-die-6');
    els.btnDie20 = $('btn-die-20');
    els.rndCoinOutput = $('rnd-coin-output');

    // Drawer
    els.drawer = $('drawer');
    els.drawerBackdrop = $('drawer-backdrop');
    els.drawerClose = $('drawer-close');
    els.drawerList = $('drawer-list');
    els.clearHistory = $('clear-history');
  }

  /* ================= 状态 ================= */
  var state = {
    theme: 'light',
    mockFormat: 'json',
    history: [],
    lotteryOptions: [],
    lotteryResults: [],
    diceHistory: []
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
      navigator.clipboard.writeText(text).then(function () { showToast('✅ 已复制'); })['catch'](function () { fallbackCopy(text); });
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
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function downloadFile(content, filename, mime) {
    try {
      var blob = new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 800);
      showToast('📥 已下载 ' + filename);
    } catch (e) { showToast('❌ 下载失败'); }
  }
  function numOf(input, def, min, max) {
    var v = parseFloat(input && input.value);
    if (isNaN(v)) v = def;
    if (typeof min === 'number' && v < min) v = min;
    if (typeof max === 'number' && v > max) v = max;
    return v;
  }
  function simpleHash(str, len) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; }
    var s = h.toString(16);
    while (s.length < len) s += (h = ((h << 5) + h + i) >>> 0).toString(16);
    return s.slice(0, len);
  }

  /* ================= 数据字典 ================= */
  var SURNAMES = ['赵','钱','孙','李','周','吴','郑','王','冯','陈','褚','卫','蒋','沈','韩','杨','朱','秦','许','何','吕','施','张','孔','曹','严','华','金','魏','陶','姜','戚','谢','邹','喻','柏','水','窦','章','云','苏','潘','葛','奚','范','彭','郎','鲁','韦','昌','马','苗','凤','花','方','俞','任','袁','柳','鲍','史','唐','费','廉','岑','薛','雷','贺','倪','汤','滕','殷','罗','毕','郝','邬','安','常','乐','于','时','傅','皮','卞','齐','康','伍','余','元','卜','顾','孟','平','黄','和','穆','萧','尹','欧阳','司马','诸葛','上官','东方','独孤','慕容'];
  var MALE_NAMES = ['伟','强','军','洋','勇','杰','涛','明','超','刚','平','辉','健','斌','龙','飞','鹏','磊','峰','帅','浩','康','乐','凡','晨','轩','泽','宇','睿','昊','子轩','浩然','泽宇','明轩','子涵','鹏飞','俊杰','志强','建国','建华','德胜','文博'];
  var FEMALE_NAMES = ['芳','娜','敏','静','秀英','艳','娟','霞','秀兰','丽','燕','凤','洁','梅','琳','婷','雅静','雅琪','思婷','雨欣','欣怡','梓涵','紫萱','诗涵','语嫣','诗琪','悦','静怡','雅涵','雨萱','梦琪','雪欣'];
  var EMAIL_DOMAINS = ['gmail.com','qq.com','163.com','126.com','outlook.com','yahoo.com','foxmail.com','sina.com','sohu.com','hotmail.com','icloud.com','protonmail.com'];
  var COMPANIES = ['字节跳动','腾讯科技','阿里巴巴','百度在线','美团点评','滴滴出行','网易','京东','小米','华为技术','蚂蚁金服','拼多多','快手','哔哩哔哩','携程','饿了么','微博','360','京东数字科技','顺丰速运','三一重工','中国移动','中国联通','中国电信','招商银行','工商银行','建设银行','平安保险'];
  var JOBS = ['前端工程师','后端开发','全栈工程师','产品经理','UI设计师','UX设计师','测试工程师','运维工程师','项目经理','HR','运营专员','数据分析师','算法工程师','架构师','CTO','CEO','COO','CFO','市场经理','销售经理','客服专员','设计师','内容编辑','视频编辑','数据工程师','DBA','安全工程师','技术支持','产品助理','商务经理'];
  var DEPARTMENTS = ['技术部','产品部','设计部','市场部','销售部','运营部','人事部','财务部','法务部','客服部','数据部','行政部','采购部','研发部','测试部','运维部'];
  var PROVINCES = ['北京市','上海市','广东省','江苏省','浙江省','山东省','河南省','四川省','湖北省','福建省','湖南省','安徽省','河北省','陕西省','辽宁省','江西省','重庆市','天津市','广西壮族自治区','云南省','贵州省','山西省','吉林省','黑龙江省','内蒙古自治区','新疆维吾尔自治区','甘肃省','海南省','宁夏回族自治区','青海省','西藏自治区'];
  var CITIES = ['朝阳区','海淀区','浦东新区','天河区','西湖区','鼓楼区','历下区','锦江区','江汉区','思明区','雨花区','蜀山区','长安区','和平区','渝中区','南开区','海珠区','越秀区','建邺区','滨江区'];
  var STREETS = ['中山路','人民路','解放路','建设路','和平路','新华路','长江路','黄河路','文化路','学府路','光明路','朝阳路','春风路','迎宾路','世纪大道','金融街','科技园','软件园','创业路','创新大道'];
  var PHONE_PREFIXES = ['130','131','132','133','134','135','136','137','138','139','145','147','149','150','151','152','153','155','156','157','158','159','166','170','171','172','173','175','176','177','178','180','181','182','183','184','185','186','187','188','189','191','198','199'];
  var URL_PROTOCOLS = ['https://','http://'];
  var URL_DOMAINS = ['example.com','test.org','demo.net','site.io','api.dev','app.co','github.com','stackoverflow.com','mozilla.org','wikipedia.org'];
  var URL_PATHS = ['/','/api/users','/docs/getting-started','/products/123','/blog/post/hello','/search?q=test','/images/logo.png','/about','/contact','/pricing'];
  var PRODUCT_ADJ = ['智能','便携','无线','高清','迷你','旗舰','轻薄','静音','快充','多功能'];
  var PRODUCT_NOUN = ['蓝牙耳机','机械键盘','运动手表','扫地机器人','投影仪','充电宝','保温杯','显示器','路由器','空气炸锅','电动牙刷','行车记录仪'];
  var UA_POOL = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; SM-S9180) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
  ];
  var PLATE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

  /* ================= Mock 字段定义 ================= */
  var MOCK_FIELDS = [
    { key: 'name', label: '中文姓名', group: 'person' },
    { key: 'enName', label: '英文姓名', group: 'person' },
    { key: 'gender', label: '性别', group: 'person' },
    { key: 'age', label: '年龄', group: 'person' },
    { key: 'birthday', label: '生日', group: 'person' },
    { key: 'phone', label: '手机号', group: 'contact' },
    { key: 'email', label: '邮箱', group: 'contact' },
    { key: 'idcard', label: '身份证号', group: 'id' },
    { key: 'username', label: '用户名', group: 'id' },
    { key: 'password', label: '随机密码', group: 'id' },
    { key: 'company', label: '公司名称', group: 'work' },
    { key: 'job', label: '职位', group: 'work' },
    { key: 'department', label: '部门', group: 'work' },
    { key: 'province', label: '省份', group: 'address' },
    { key: 'city', label: '城市/区', group: 'address' },
    { key: 'address', label: '详细地址', group: 'address' },
    { key: 'zipcode', label: '邮编', group: 'address' },
    { key: 'coords', label: '经纬度', group: 'address' },
    { key: 'timezone', label: '时区', group: 'address' },
    { key: 'ip', label: 'IPv4 地址', group: 'network' },
    { key: 'ipv6', label: 'IPv6 地址', group: 'network' },
    { key: 'mac', label: 'MAC 地址', group: 'network' },
    { key: 'url', label: 'URL', group: 'network' },
    { key: 'domain', label: '域名', group: 'network' },
    { key: 'ua', label: 'User Agent', group: 'network' },
    { key: 'bankcard', label: '银行卡号', group: 'finance' },
    { key: 'creditcard', label: '信用卡号', group: 'finance' },
    { key: 'price', label: '价格', group: 'finance' },
    { key: 'amount', label: '金额', group: 'finance' },
    { key: 'productName', label: '产品名', group: 'ecom' },
    { key: 'productSku', label: '商品编码', group: 'ecom' },
    { key: 'orderId', label: '订单号', group: 'ecom' },
    { key: 'trackingNo', label: '物流单号', group: 'ecom' },
    { key: 'color', label: '颜色 HEX', group: 'misc' },
    { key: 'uuid', label: 'UUID', group: 'misc' },
    { key: 'hash', label: 'MD5 / SHA1', group: 'misc' },
    { key: 'datetime', label: '日期时间', group: 'misc' },
    { key: 'timestamp', label: 'Unix 时间戳', group: 'misc' },
    { key: 'plateNo', label: '车牌号', group: 'misc' },
    { key: 'isbn', label: 'ISBN', group: 'misc' }
  ];

  var MOCK_PRESETS = {
    cn: ['name', 'gender', 'age', 'phone', 'email', 'province', 'address'],
    ecom: ['orderId', 'productName', 'productSku', 'amount', 'trackingNo', 'datetime']
  };

  var DEFAULT_FIELDS = ['name', 'gender', 'age', 'phone', 'email'];

  /* ================= 安全的 Chance 调用 ================= */
  function ccall(fnName, args, fallbackFn) {
    if (chance && typeof chance[fnName] === 'function') {
      try {
        var v = chance[fnName].apply(chance, args);
        if (v !== undefined && v !== null && v !== '') return v;
      } catch (e) {}
    }
    return fallbackFn();
  }
  function randHex(len) {
    var s = '';
    while (s.length < len) s += randomInt(0x1000000).toString(16).padStart(6, '0');
    return s.slice(0, len).toUpperCase();
  }
  function luhn(prefix) {
    var digits = prefix.split('').map(Number);
    for (var i = digits.length - 1; i >= 0; i--) {
      var d = digits[i];
      if ((digits.length - i) % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
      digits[i] = d;
    }
    var sum = digits.reduce(function (a, b) { return a + b; }, 0);
    return prefix + ((10 - (sum % 10)) % 10);
  }

  /* ================= Mock 生成器 (Chance + 原生) ================= */
  var MOCK_GENERATORS = {
    name: function () {
      var gender = randomInt(2) === 0 ? 'male' : 'female';
      var cn = pick(SURNAMES) + (gender === 'male' ? pick(MALE_NAMES) : pick(FEMALE_NAMES));
      return ccall('name', [{ nationality: 'zh' }], function () { return cn; }) || cn;
    },
    enName: function () {
      return ccall('name', [{}], function () { return pick(['John','Jane','Mike','Alice','David','Emma']) + ' ' + pick(['Doe','Smith','Lee','Brown','Wilson']); });
    },
    gender: function () { return randomInt(2) === 0 ? '男' : '女'; },
    age: function () { return ccall('age', [{ type: 'adult' }], function () { return randomIntRange(18, 65); }); },
    birthday: function () {
      return ccall('birthday', [{ string: true }], function () {
        var y = randomIntRange(1960, 2005), m = randomIntRange(1, 12), d = randomIntRange(1, 28);
        return y + '-' + pad2(m) + '-' + pad2(d);
      });
    },
    phone: function () {
      var fb = function () { return pick(PHONE_PREFIXES) + String(randomIntRange(10000000, 99999999)); };
      var v = ccall('phone', [{ formatted: false }], fb);
      return String(v).replace(/\D/g, '') || fb();
    },
    email: function () {
      var fb = function () { return pick(['user','test','info','hello']) + randomIntRange(1, 9999) + '@' + pick(EMAIL_DOMAINS); };
      return ccall('email', [{}], fb) || fb();
    },
    idcard: function () {
      var base = pick(['110101','310101','440106','320102','370102']) +
        String(randomIntRange(1960, 2005)) + pad2(randomIntRange(1, 12)) + pad2(randomIntRange(1, 28)) + String(randomIntRange(1000, 9999));
      var weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2], checkCodes = '10X98765432';
      var sum = 0; for (var i = 0; i < 17; i++) sum += parseInt(base[i], 10) * weights[i];
      return base + checkCodes[sum % 11];
    },
    username: function () {
      var fb = function () { return pick(['user','admin','dev','tester']) + randomIntRange(1, 9999); };
      return ccall('twitter', [{}], fb) || fb();
    },
    password: function () {
      var pool = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%^&*';
      var s = '';
      for (var i = 0; i < 16; i++) s += pool.charAt(randomInt(pool.length));
      return s;
    },
    company: function () {
      var fb = function () { return pick(COMPANIES); };
      var v = ccall('company', [{}], fb);
      return (v && v !== 'Company' && v !== 'Company Name') ? v : fb();
    },
    job: function () {
      var fb = function () { return pick(JOBS); };
      var v = ccall('profession', [{}], fb);
      return (v && v !== 'Profession') ? v : fb();
    },
    department: function () { return pick(DEPARTMENTS); },
    province: function () {
      var fb = function () { return pick(PROVINCES); };
      var v = ccall('state', [{}], fb);
      return (v && v !== 'State') ? v : fb();
    },
    city: function () {
      var fb = function () { return pick(CITIES); };
      var v = ccall('city', [{}], fb);
      return (v && v !== 'City') ? v : fb();
    },
    address: function () {
      var fb = function () { return pick(PROVINCES) + pick(CITIES) + pick(STREETS) + randomIntRange(1, 999) + '号'; };
      var v = ccall('address', [{}], fb);
      return (v && v !== 'Address') ? v : fb();
    },
    zipcode: function () { return String(randomIntRange(100000, 999999)); },
    coords: function () {
      var fb = function () { return (randomIntRange(-9000, 9000) / 100).toFixed(4) + ', ' + (randomIntRange(-18000, 18000) / 100).toFixed(4); };
      return ccall('coordinates', [{}], fb) || fb();
    },
    timezone: function () { return ccall('timezone', [{}], function () { return 'Asia/Shanghai'; }); },
    ip: function () { return ccall('ip', [{}], function () { return randomIntRange(1, 223) + '.' + randomInt(256) + '.' + randomInt(256) + '.' + randomIntRange(1, 254); }); },
    ipv6: function () {
      var fb = function () { return '2001:0db8:' + randHex(4) + ':' + randHex(4) + ':' + randHex(4) + ':' + randHex(4) + ':' + randHex(4); };
      return ccall('ipv6', [{}], fb) || fb();
    },
    mac: function () {
      var fb = function () { return '00:1B:44:' + randHex(2) + ':' + randHex(2) + ':' + randHex(2); };
      var v = ccall('mac_address', [{}], fb);
      return (v || fb()).toUpperCase();
    },
    url: function () {
      var fb = function () { return pick(URL_PROTOCOLS) + pick(URL_DOMAINS) + pick(URL_PATHS); };
      var v = ccall('url', [{}], fb);
      return (v && v !== 'http://domain.com/path') ? v : fb();
    },
    domain: function () {
      var fb = function () { return pick(URL_DOMAINS); };
      var v = ccall('domain', [{}], fb);
      return (v && v !== 'domain.com') ? v : fb();
    },
    ua: function () { return pick(UA_POOL); },
    bankcard: function () { return luhn('62' + String(randomIntRange(100000000000, 999999999999))); },
    creditcard: function () { return luhn(String(randomIntRange(400000000000, 499999999999))); },
    price: function () { return (randomIntRange(1, 99999) / 100).toFixed(2); },
    amount: function () { return (randomIntRange(1000, 9999999) / 100).toFixed(2); },
    productName: function () { return pick(PRODUCT_ADJ) + pick(PRODUCT_NOUN); },
    productSku: function () { return 'SKU-' + randHex(8); },
    orderId: function () { return 'ORD' + Date.now().toString(36).toUpperCase() + String(randomIntRange(100, 999)); },
    trackingNo: function () { return pick(['SF','YT','ZT','JD','EMS','DBL']) + String(randomIntRange(100000000000, 999999999999)); },
    color: function () {
      var fb = function () { return '#' + randHex(6); };
      var v = ccall('color', [{ format: 'hex' }], fb);
      return (v || fb()).toUpperCase();
    },
    uuid: function () {
      var fb = function () {
        var h = randHex(16);
        return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20, 32);
      };
      return ccall('guid', [{}], fb) || fb();
    },
    hash: function () { return randHex(32).toLowerCase(); },
    datetime: function () {
      var d = new Date(Date.now() - randomIntRange(0, 365 * 86400000));
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    },
    timestamp: function () { return Date.now() - randomIntRange(0, 365 * 86400000); },
    plateNo: function () {
      var letter = PLATE_LETTERS.charAt(randomInt(PLATE_LETTERS.length));
      var tail = '';
      for (var i = 0; i < 5; i++) {
        tail += (randomInt(2) === 0 ? PLATE_LETTERS.charAt(randomInt(PLATE_LETTERS.length)) : String(randomInt(10)));
      }
      return pick(PROVINCES.slice(0, 18)).charAt(0) + letter + tail;
    },
    isbn: function () {
      var p = '978' + String(randomIntRange(100000000, 999999999));
      var w = [1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3], sum = 0;
      for (var i = 0; i < 12; i++) sum += parseInt(p[i], 10) * w[i];
      return p + ((10 - (sum % 10)) % 10);
    }
  };

  /* ================= Mock 数据渲染与生成 ================= */
  function getSelectedFields() {
    var selected = [];
    if (!els.mockFields) return selected;
    els.mockFields.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      if (cb.checked && cb.dataset.key) selected.push(cb.dataset.key);
    });
    return selected;
  }

  function setFieldsCheck(keys) {
    if (!els.mockFields) return;
    els.mockFields.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      cb.checked = keys.indexOf(cb.dataset.key) >= 0;
    });
  }

  function generateMockData() {
    try {
      var count = Math.round(numOf(els.mockCount, 10, 1, 1000));
      if (els.mockCount) els.mockCount.value = count;
      setSegActive('mock-count-seg', '[data-n]', String(count));

      var fields = getSelectedFields();
      if (fields.length === 0) {
        setFieldsCheck(DEFAULT_FIELDS);
        fields = getSelectedFields();
        showToast('未选择字段，已自动勾选默认字段');
      }

      var rows = [];
      for (var i = 0; i < count; i++) {
        var row = {};
        fields.forEach(function (key) {
          var gen = MOCK_GENERATORS[key];
          if (!gen) return;
          try { row[key] = gen(); }
          catch (err) { row[key] = ''; }
        });
        rows.push(row);
      }

      var output = formatOutput(rows, fields, (els.mockTableName && els.mockTableName.value.trim()) || 'data');
      if (els.mockOutput) els.mockOutput.value = output;
      setText(els.mockOutputInfo, '✅ 已生成 ' + rows.length + ' 条 × ' + fields.length + ' 字段');
      if (els.btnMockCopy) els.btnMockCopy.hidden = false;
      if (els.btnMockDownload) els.btnMockDownload.hidden = false;

      addHistory('mock', '生成数据', count + ' 条 × ' + fields.length + ' 字段', output);
    } catch (e) {
      setText(els.mockOutputInfo, '❌ 生成失败：' + (e && e.message ? e.message : e));
      showToast('❌ 生成失败，详见输出信息');
    }
  }

  function setSegActive(segId, selector, value) {
    var seg = $(segId);
    if (!seg) return;
    seg.querySelectorAll(selector).forEach(function (b) {
      b.classList.toggle('active', b.dataset.n === value || b.dataset.format === value);
    });
  }

  function formatOutput(rows, fields, tableName) {
    switch (state.mockFormat) {
      case 'csv': return formatCSV(rows, fields);
      case 'sql': return formatSQL(rows, fields, tableName);
      case 'ts': return formatTS(rows, fields, tableName);
      case 'yaml': return formatYAML(rows);
      case 'markdown': return formatMarkdown(rows, fields);
      case 'html': return formatHTML(rows, fields);
      default: return JSON.stringify(rows, null, 2);
    }
  }

  function formatCSV(rows, fields) {
    var lines = [fields.join(',')];
    rows.forEach(function (row) {
      var vals = fields.map(function (f) {
        var v = row[f]; if (v == null) return '';
        var s = String(v);
        if (s.indexOf(',') >= 0 || s.indexOf('"') >= 0 || s.indexOf('\n') >= 0) s = '"' + s.replace(/"/g, '""') + '"';
        return s;
      });
      lines.push(vals.join(','));
    });
    return lines.join('\r\n');
  }

  function formatSQL(rows, fields, tableName) {
    var lines = ['-- Table: ' + tableName, '-- Rows: ' + rows.length, ''];
    var cols = fields.map(function (f) { return '`' + f + '`'; }).join(', ');
    rows.forEach(function (row) {
      var vals = fields.map(function (f) {
        var v = row[f]; if (v == null) return 'NULL';
        if (typeof v === 'number') return v;
        return "'" + String(v).replace(/'/g, "''") + "'";
      }).join(', ');
      lines.push('INSERT INTO `' + tableName + '` (' + cols + ') VALUES (' + vals + ');');
    });
    return lines.join('\n');
  }

  function formatTS(rows, fields, tableName) {
    var lines = ['// Interface for ' + tableName];
    var interfaceName = tableName.charAt(0).toUpperCase() + tableName.slice(1);
    lines.push('export interface ' + interfaceName + ' {');
    fields.forEach(function (f) {
      var type = ['age', 'price', 'amount', 'timestamp'].indexOf(f) >= 0 ? 'number' : 'string';
      lines.push('  ' + f + ': ' + type + ';');
    });
    lines.push('}', '', 'export const ' + tableName + ': ' + interfaceName + '[] = ' + JSON.stringify(rows, null, 2) + ';');
    return lines.join('\n');
  }

  function formatYAML(rows) {
    var lines = [];
    rows.forEach(function (row) {
      var first = true;
      Object.keys(row).forEach(function (k) {
        var prefix = first ? '- ' : '  '; first = false;
        var v = row[k], valStr;
        if (v == null) valStr = 'null';
        else if (typeof v === 'number') valStr = String(v);
        else {
          var s = String(v);
          if (/[:\-\n"']/.test(s) || s.trim() !== s) valStr = '"' + s.replace(/"/g, '\\"') + '"';
          else valStr = s;
        }
        lines.push(prefix + k + ': ' + valStr);
      });
    });
    return lines.join('\n');
  }

  function formatMarkdown(rows, fields) {
    var lines = ['| ' + fields.join(' | ') + ' |', '| ' + fields.map(function () { return '---'; }).join(' | ') + ' |'];
    rows.forEach(function (row) {
      lines.push('| ' + fields.map(function (f) { return String(row[f] == null ? '' : row[f]).replace(/\|/g, '\\|'); }).join(' | ') + ' |');
    });
    return lines.join('\n');
  }

  function formatHTML(rows, fields) {
    var html = '<table border="1" cellpadding="5" cellspacing="0">\n  <thead>\n    <tr>';
    fields.forEach(function (f) { html += '<th>' + f + '</th>'; });
    html += '</tr>\n  </thead>\n  <tbody>\n';
    rows.forEach(function (row) {
      html += '    <tr>';
      fields.forEach(function (f) { html += '<td>' + escapeHtml(row[f]) + '</td>'; });
      html += '</tr>\n';
    });
    html += '  </tbody>\n</table>';
    return html;
  }

  function renderMockFields() {
    if (!els.mockFields) return;
    var html = '';
    MOCK_FIELDS.forEach(function (f) {
      var checked = DEFAULT_FIELDS.indexOf(f.key) >= 0 ? ' checked' : '';
      html += '<label><input type="checkbox" data-key="' + f.key + '"' + checked + '> ' + escapeHtml(f.label) + '</label>';
    });
    els.mockFields.innerHTML = html;
  }

  /* ================= 抽奖 ================= */
  function parseLotteryInput() {
    if (!els.lotteryInput) return [];
    var lines = els.lotteryInput.value.split('\n'), options = [];
    lines.forEach(function (line) {
      line = line.trim(); if (!line) return;
      var parts = line.split(/[,，\t]/), name = parts[0].trim(), weight = 1;
      if (parts.length > 1) { var w = parseFloat(parts[1]); if (!isNaN(w) && w > 0) weight = w; }
      options.push({ name: name, weight: weight });
    });
    return options;
  }
  function syncLotteryOptions() {
    state.lotteryOptions = parseLotteryInput().map(function (o) { return { name: o.name, weight: o.weight, removed: false }; });
    updateLotteryMeta();
  }
  function updateLotteryMeta() {
    var opts = state.lotteryOptions;
    if (!els.lotteryMeta) return;
    var removed = opts.filter(function (o) { return o.removed; }).length;
    var active = opts.length - removed;
    els.lotteryMeta.textContent = opts.length + ' 个选项' + (removed > 0 ? ' · 已移除 ' + removed + ' · 剩余 ' + active : '');
  }
  function setLotteryDisplay(html, clsAdd, clsRemove) {
    if (!els.lotteryDisplay) return;
    if (clsRemove) els.lotteryDisplay.classList.remove.apply(els.lotteryDisplay.classList, clsRemove);
    if (clsAdd) els.lotteryDisplay.classList.add.apply(els.lotteryDisplay.classList, clsAdd);
    els.lotteryDisplay.innerHTML = html;
  }
  function doLottery() {
    syncLotteryOptions();
    var available = state.lotteryOptions.filter(function (o) { return !o.removed; });
    if (available.length === 0) { showToast('❌ 请输入抽奖选项'); return; }

    var count = Math.round(numOf(els.lotteryCount, 1, 1, Math.min(50, available.length)));
    if (els.lotteryCount) els.lotteryCount.value = count;
    var unique = checkedOf(els.lotteryUnique), animate = checkedOf(els.lotteryAnimate);
    var winners = [], pool = available.slice();
    for (var i = 0; i < count; i++) {
      if (pool.length === 0) break;
      var winner = pickWeighted(pool);
      winners.push(winner);
      if (unique) { pool = pool.filter(function (o) { return o !== winner; }); winner.removed = true; }
    }
    if (winners.length === 0) return;

    if (animate) {
      setLotteryDisplay('🎰 抽取中...', ['rolling'], ['winner']);
      var allNames = state.lotteryOptions.map(function (o) { return o.name; });
      if (allNames.length === 0) { finishLottery(winners); return; }
      var steps = 0, maxSteps = 20 + randomInt(15);
      var interval = setInterval(function () {
        steps++;
        setLotteryDisplay('🎰 ' + escapeHtml(pick(allNames)));
        if (steps >= maxSteps) { clearInterval(interval); finishLottery(winners); }
      }, 60);
    } else { finishLottery(winners); }
  }
  function pickWeighted(pool) {
    var total = 0; pool.forEach(function (o) { total += o.weight; });
    var r = randomFloat() * total, acc = 0;
    for (var i = 0; i < pool.length; i++) { acc += pool[i].weight; if (r < acc) return pool[i]; }
    return pool[pool.length - 1];
  }
  function finishLottery(winners) {
    var html = winners.length === 1
      ? ('🏆 ' + escapeHtml(winners[0].name))
      : ('🏆 ' + winners.length + ' 位中奖者<br>' + winners.map(function (w) { return escapeHtml(w.name); }).join(' · '));
    setLotteryDisplay(html, ['winner'], ['rolling']);
    winners.forEach(function (w) { state.lotteryResults.push(w.name); });
    renderLotteryHistory(); updateLotteryMeta(); showToast('🎉 抽奖完成！');
  }
  function renderLotteryHistory() {
    if (!els.lotteryHistory) return;
    if (state.lotteryResults.length === 0) { els.lotteryHistory.innerHTML = ''; return; }
    els.lotteryHistory.innerHTML = state.lotteryResults.map(function (name, i) {
      return '<div class="mk-lottery-item"><span class="mk-lottery-idx">#' + (i + 1) + '</span><span class="mk-lottery-name">' + escapeHtml(name) + '</span></div>';
    }).join('');
  }

  /* ================= 骰子 ================= */
  function renderDiceQuick() {
    if (!els.diceQuick) return;
    els.diceQuick.innerHTML = [4, 6, 8, 10, 12, 20, 100].map(function (d) {
      return '<button data-max="' + d + '" type="button">D' + d + '</button>';
    }).join('');
  }
  function rollDice(n, m, modifier) {
    n = Math.round(n); m = Math.round(m); modifier = Math.round(modifier) || 0;
    if (n < 1 || n > 20 || m < 2 || m > 100) { showToast('❌ 骰子范围：1-20 个，每颗 2-100 面'); return; }
    if (!els.diceDisplay) return;
    var rolls = [], sum = 0;
    for (var i = 0; i < n; i++) { var r = randomIntRange(1, m); rolls.push(r); sum += r; }
    var total = sum + modifier;

    els.diceDisplay.innerHTML = '<div class="mk-dice-big">' + total + '</div><div class="mk-dice-detail">' +
      rolls.map(function (r) { return '<span class="mk-dice-each">' + r + '</span>'; }).join('+') +
      (modifier !== 0 ? ' ' + (modifier > 0 ? '+' : '') + modifier : '') + ' = ' + total + '</div>';
    els.diceDisplay.classList.add('rolling');
    setTimeout(function () { if (els.diceDisplay) els.diceDisplay.classList.remove('rolling'); }, 300);

    state.diceHistory.unshift({ n: n, m: m, rolls: rolls, sum: sum, modifier: modifier, total: total, ts: Date.now() });
    if (state.diceHistory.length > 30) state.diceHistory.length = 30;
    renderDiceHistory();
  }
  function renderDiceHistory() {
    if (!els.diceHistory) return;
    setText(els.diceHistoryCount, state.diceHistory.length + ' 次');
    if (state.diceHistory.length === 0) { els.diceHistory.innerHTML = ''; return; }
    els.diceHistory.innerHTML = state.diceHistory.map(function (h, i) {
      return '<div class="mk-dice-item"><span class="mk-dice-idx">#' + (state.diceHistory.length - i) + '</span><span class="mk-dice-name">' +
        h.n + 'd' + h.m + (h.modifier !== 0 ? (h.modifier > 0 ? '+' : '') + h.modifier : '') +
        ' [' + h.rolls.join(',') + ']</span><span class="mk-dice-sum">= ' + h.total + '</span></div>';
    }).join('');
  }

  /* ================= 文本占位 ================= */
  var TEXT_WORDS = ['lorem','ipsum','dolor','sit','amet','consectetur','adipiscing','elit','sed','do','eiusmod','tempor','incididunt','ut','labore','et','dolore','magna','aliqua','enim','ad','minim','veniam','quis','nostrud','exercitation','ullamco','laboris','nisi','aliquip','ex','ea','commodo','consequat'];
  var TEXT_CN = ['随着','数字化','转型的不断深入','企业对于数据','质量的要求','越来越高','在实际业务场景中','我们需要','大量结构化的','测试数据来验证','系统的稳定性','与可靠性','通过自动化工具','生成占位文本','可以显著提升','前端联调效率','同时避免','使用真实用户数据','带来的合规风险','因此','本工具提供了','多种文本类型','供开发者','自由选择'];
  var TEXT_NEWS = ['近日','记者从相关部门获悉','本地区','在经济运行方面','持续保持','稳中向好的态势','多位专家表示','新一轮政策','将重点支持','中小企业发展','并推动产业','结构优化升级','与此同时','消费市场','活力明显增强','线上线下融合','进一步加快','预计下季度','各项指标','将继续改善'];
  var TEXT_TECH = ['本模块负责处理','核心业务流程','通过异步队列','实现任务解耦','建议在调用前','完成参数校验','并检查返回码','若出现超时','应设置合理的','重试策略与','退避机制','生产环境中','需开启结构化日志','并对关键指标','进行埋点监控','以便快速','定位并排查','线上异常问题'];

  function makeSentence(pool, minWords, maxWords) {
    var n = randomIntRange(minWords, maxWords), words = [];
    for (var i = 0; i < n; i++) words.push(pick(pool));
    var s = words.join('');
    return s.charAt(0).toUpperCase() + s.slice(1) + '。';
  }
  function makeEnSentence(minWords, maxWords) {
    var n = randomIntRange(minWords, maxWords), words = [];
    for (var i = 0; i < n; i++) words.push(pick(TEXT_WORDS));
    var s = words.join(' ');
    return s.charAt(0).toUpperCase() + s.slice(1) + '.';
  }
  function generateText() {
    var type = valOf(els.textType) || 'lorem-en';
    var count = Math.round(numOf(els.textCount, 3, 1, 50));
    var len = Math.round(numOf(els.textLen, 5, 1, 100));
    if (els.textCount) els.textCount.value = count;
    if (els.textLen) els.textLen.value = len;

    var paras = [];
    for (var p = 0; p < count; p++) {
      var sents = [];
      for (var s = 0; s < len; s++) {
        if (type === 'lorem-en') sents.push(makeEnSentence(8, 14));
        else if (type === 'lorem-cn') sents.push(makeSentence(TEXT_CN, 8, 16));
        else if (type === 'news') sents.push(makeSentence(TEXT_NEWS, 8, 16));
        else sents.push(makeSentence(TEXT_TECH, 8, 16));
      }
      paras.push(sents.join(type === 'lorem-en' ? ' ' : ''));
    }
    var out = paras.join(type === 'lorem-en' ? '\n\n' : '\n\n');
    if (els.textOutput) els.textOutput.value = out;
    showToast('✅ 已生成 ' + count + ' 段文本');
  }

  /* ================= 哈希编码 ================= */
  function bytesOf(str) {
    if (window.TextEncoder) { try { return new TextEncoder().encode(str); } catch (e) {} }
    var b = [], i;
    for (i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) b.push(c);
      else if (c < 0x800) b.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else b.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return new Uint8Array(b);
  }
  function toHex(bytes) {
    return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function sha1Hex(bytes) {
    var l = bytes.length, bitLenHi = (l >>> 29), bitLenLo = (l << 3) >>> 0;
    var blocks = ((l + 8) >>> 6) + 1;
    var w = new Uint32Array(80), H = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
    var padded = new Uint8Array(blocks * 64);
    padded.set(bytes); padded[l] = 0x80;
    var dv = new DataView(padded.buffer);
    dv.setUint32(blocks * 64 - 8, bitLenHi, false);
    dv.setUint32(blocks * 64 - 4, bitLenLo, false);
    for (var b = 0; b < blocks; b++) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(b * 64 + i * 4, false);
      for (i = 16; i < 80; i++) {
        var t = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
        w[i] = ((t << 1) | (t >>> 31)) >>> 0;
      }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4];
      for (i = 0; i < 80; i++) {
        var f, k;
        if (i < 20) { f = (bb & c) | ((~bb) & d); k = 0x5A827999; }
        else if (i < 40) { f = bb ^ c ^ d; k = 0x6ED9EBA1; }
        else if (i < 60) { f = (bb & c) | (bb & d) | (c & d); k = 0x8F1BBCDC; }
        else { f = bb ^ c ^ d; k = 0xCA62C1D6; }
        var temp = (((a << 5) | (a >>> 27)) >>> 0) + f + e + k + w[i];
        temp = temp >>> 0;
        e = d; d = c; c = ((bb << 30) | (bb >>> 2)) >>> 0; bb = a; a = temp;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + bb) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0; H[4] = (H[4] + e) >>> 0;
    }
    return H.map(function (h) { return ('00000000' + h.toString(16)).slice(-8); }).join('');
  }
  function fnv1aHex(bytes) {
    var h = 0x811C9DC5;
    for (var i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function generateHashAndEncode() {
    var text = valOf(els.hashInput);
    if (!els.hashResults) return;
    if (!text) { showToast('请先输入内容'); return; }
    var bytes = bytesOf(text);
    var md5note = '(非加密 MD5)';
    var rows = [
      { label: '字符数', value: String(text.length) },
      { label: '字节数', value: String(bytes.length) },
      { label: 'SHA-1', value: sha1Hex(bytes) },
      { label: 'FNV-1a', value: fnv1aHex(bytes) },
      { label: '简易哈希', value: simpleHash(text, 32) + ' ' + md5note },
      { label: 'Base64', value: btoa(String.fromCharCode.apply(null, bytes)) },
      { label: 'URL 编码', value: encodeURIComponent(text) },
      { label: 'HTML 转义', value: escapeHtml(text) },
      { label: 'Hex', value: toHex(bytes) }
    ];
    els.hashResults.innerHTML = rows.map(function (r) {
      return '<div class="mk-hash-row"><span class="mk-hash-label">' + r.label + '</span>' +
        '<span class="mk-hash-value">' + escapeHtml(r.value) + '</span>' +
        '<button class="mk-mini-btn" type="button" data-copy="' + escapeHtml(r.value) + '">复制</button></div>';
    }).join('');
    showToast('✅ 已生成哈希与编码');
  }

  /* ================= 随机值 ================= */
  function generateRandomInt() {
    if (!els.rndIntOutput) return;
    var min = Math.round(numOf(els.rndIntMin, 1)), max = Math.round(numOf(els.rndIntMax, 100));
    var count = Math.round(numOf(els.rndIntCount, 1, 1, 100));
    if (max < min) { var t = min; min = max; max = t; }
    if (els.rndIntMin) els.rndIntMin.value = min;
    if (els.rndIntMax) els.rndIntMax.value = max;
    if (els.rndIntCount) els.rndIntCount.value = count;
    var out = [];
    for (var i = 0; i < count; i++) out.push(randomIntRange(min, max));
    els.rndIntOutput.textContent = out.length === 1 ? String(out[0]) : out.join(', ');
    els.rndIntOutput.dataset.copy = out.join(', ');
  }
  function generateRandomFloat() {
    if (!els.rndFloatOutput) return;
    var min = numOf(els.rndFloatMin, 0), max = numOf(els.rndFloatMax, 1);
    var dec = Math.round(numOf(els.rndFloatDec, 2, 0, 10));
    if (max < min) { var t = min; min = max; max = t; }
    var v = min + randomFloat() * (max - min);
    els.rndFloatOutput.textContent = v.toFixed(dec);
    els.rndFloatOutput.dataset.copy = v.toFixed(dec);
  }
  function generateRandomString() {
    if (!els.rndStrOutput) return;
    var len = Math.round(numOf(els.rndStrLen, 16, 1, 200));
    var mode = valOf(els.rndStrCharset) || 'alnum';
    if (els.rndStrLen) els.rndStrLen.value = len;
    var pool;
    switch (mode) {
      case 'lower': pool = 'abcdefghijklmnopqrstuvwxyz'; break;
      case 'upper': pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; break;
      case 'num': pool = '0123456789'; break;
      case 'hex': pool = '0123456789abcdef'; break;
      case 'base58': pool = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; break;
      case 'emoji': pool = '😀😁😂🤣😊😉😍😎🤩🥳🍀🌟🎉🔥🚀💖🎈🍉🥑⚡🌈'; break;
      default: pool = 'ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    }
    var s = '';
    for (var i = 0; i < len; i++) s += pool.charAt(randomInt(pool.length));
    els.rndStrOutput.textContent = s;
    els.rndStrOutput.dataset.copy = s;
  }
  function colorItem(hex) {
    return '<div class="mk-color-item" style="background:' + hex + '" data-copy="' + hex + '" title="点击复制">' +
      '<span style="color:' + (isDark(hex) ? '#fff' : '#333') + '">' + hex + '</span></div>';
  }
  function isDark(hex) {
    var h = hex.replace('#', '');
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
  }
  function generateRandomColor(batch) {
    if (!els.rndColorOutput) return;
    var n = batch ? 5 : 1, html = '';
    for (var i = 0; i < n; i++) html += colorItem('#' + randHex(6));
    els.rndColorOutput.innerHTML = html;
  }
  function generateUUIDs() {
    if (!els.rndUuidOutput) return;
    var count = Math.round(numOf(els.rndUuidCount, 5, 1, 100));
    if (els.rndUuidCount) els.rndUuidCount.value = count;
    var out = [];
    for (var i = 0; i < count; i++) out.push(MOCK_GENERATORS.uuid());
    els.rndUuidOutput.value = out.join('\n');
    els.rndUuidOutput.dataset.copy = out.join('\n');
    showToast('✅ 已生成 ' + count + ' 个 UUID');
  }

  /* ================= 历史 / 主题 / 抽屉 ================= */
  function loadTheme() {
    try { state.theme = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {}
    applyTheme();
  }
  function applyTheme() {
    document.body.classList.toggle('theme-dark', state.theme === 'dark');
    if (els.btnTheme) els.btnTheme.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }
  function loadHistory() {
    try { state.history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') || []; } catch (e) { state.history = []; }
    updateHistoryCount();
  }
  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(0, MAX_HISTORY))); } catch (e) {}
  }
  function updateHistoryCount() { setText(els.historyCount, state.history.length); }
  function addHistory(type, label, summary, fullValue) {
    state.history.unshift({ type: type, label: label, summary: summary, value: String(fullValue).slice(0, 20000), ts: Date.now() });
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    saveHistory(); updateHistoryCount(); renderDrawer();
  }
  function renderDrawer() {
    if (!els.drawerList) return;
    if (state.history.length === 0) { els.drawerList.innerHTML = '<p style="opacity:.6;text-align:center;padding:20px">暂无历史</p>'; return; }
    els.drawerList.innerHTML = state.history.map(function (h, i) {
      var d = new Date(h.ts);
      var time = pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      return '<div class="mk-drawer-item" data-idx="' + i + '" title="点击复制">' +
        '<span class="mk-drawer-item-label">' + escapeHtml(h.label) + '</span>' +
        '<span class="mk-drawer-item-summary">' + escapeHtml(h.summary || '') + '</span>' +
        '<span class="mk-drawer-item-time">' + time + '</span></div>';
    }).join('');
  }
  function openDrawer() {
    renderDrawer();
    if (els.drawerBackdrop) els.drawerBackdrop.hidden = false;
    if (els.drawer) els.drawer.classList.add('open');
  }
  function closeDrawer() {
    if (els.drawerBackdrop) els.drawerBackdrop.hidden = true;
    if (els.drawer) els.drawer.classList.remove('open');
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    // Tabs
    on(els.tabs, 'click', function (e) {
      var btn = e.target.closest ? e.target.closest('.mk-tab') : null;
      if (!btn) return;
      Array.prototype.forEach.call(els.tabs.children, function (b) { b.classList.toggle('active', b === btn); });
      document.querySelectorAll('.mk-panel').forEach(function (p) { p.classList.toggle('active', p.id === btn.dataset.target); });
    });

    on(els.btnTheme, 'click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, state.theme); } catch (e) {}
      applyTheme();
    });
    on(els.btnHistory, 'click', openDrawer);
    on(els.drawerClose, 'click', closeDrawer);
    on(els.drawerBackdrop, 'click', closeDrawer);
    on(document, 'keydown', function (e) { if (e.key === 'Escape' && els.drawer && els.drawer.classList.contains('open')) closeDrawer(); });
    on(els.clearHistory, 'click', function () {
      if (!window.confirm('清空全部历史记录？')) return;
      state.history = []; saveHistory(); updateHistoryCount(); renderDrawer(); showToast('🗑 已清空历史');
    });
    on(els.drawerList, 'click', function (e) {
      var item = e.target.closest ? e.target.closest('.mk-drawer-item') : null;
      if (!item) return;
      var h = state.history[parseInt(item.dataset.idx, 10)];
      if (h && h.value) copyText(h.value);
    });

    // Mock
    on(els.mockCountSeg, 'click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-n]') : null;
      if (!btn) return;
      setSegActive('mock-count-seg', '[data-n]', btn.dataset.n);
      els.mockCount.value = btn.dataset.n;
    });
    on(els.mockFormatSeg, 'click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-format]') : null;
      if (!btn) return;
      setSegActive('mock-format-seg', '[data-format]', btn.dataset.format);
      state.mockFormat = btn.dataset.format || 'json';
    });
    on(els.btnSelectAll, 'click', function () { setFieldsCheck(MOCK_FIELDS.map(function (f) { return f.key; })); });
    on(els.btnSelectNone, 'click', function () { setFieldsCheck([]); });
    on(els.btnPresetCn, 'click', function () { setFieldsCheck(MOCK_PRESETS.cn); });
    on(els.btnPresetEcom, 'click', function () { setFieldsCheck(MOCK_PRESETS.ecom); });
    on(els.btnGenMock, 'click', generateMockData);
    on(els.btnMockCopy, 'click', function () { copyText(valOf(els.mockOutput)); });
    on(els.btnMockDownload, 'click', function () {
      var f = state.mockFormat;
      var ext = f === 'json' ? 'json' : f === 'csv' ? 'csv' : f === 'html' ? 'html' : f === 'ts' ? 'ts' : f === 'yaml' ? 'yaml' : f === 'markdown' ? 'md' : f === 'sql' ? 'sql' : 'txt';
      downloadFile(valOf(els.mockOutput), 'mock-data.' + ext, 'text/plain');
    });

    // Lottery
    on(els.lotteryInput, 'input', syncLotteryOptions);
    on(els.btnLotteryDemo, 'click', function () {
      els.lotteryInput.value = '张三\n李四\n王五,3\n赵六,2\n钱七\n孙八\n周九';
      syncLotteryOptions();
    });
    on(els.btnLotteryClear, 'click', function () {
      els.lotteryInput.value = ''; state.lotteryOptions = []; state.lotteryResults = [];
      setLotteryDisplay('<div class="mk-winner-hint">🎯 点击「开始抽取」</div>', null, ['winner', 'rolling']);
      renderLotteryHistory(); updateLotteryMeta();
    });
    on(els.btnLottery, 'click', doLottery);
    on(els.btnLotteryReset, 'click', function () {
      state.lotteryOptions.forEach(function (o) { o.removed = false; });
      state.lotteryResults = [];
      setLotteryDisplay('<div class="mk-winner-hint">🎯 点击「开始抽取」</div>', null, ['winner', 'rolling']);
      renderLotteryHistory(); updateLotteryMeta(); showToast('✅ 已重置');
    });

    // Dice
    on(els.diceQuick, 'click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-max]') : null;
      if (!btn) return;
      rollDice(1, parseInt(btn.dataset.max, 10) || 6, 0);
    });
    on(els.btnRollCustom, 'click', function () {
      rollDice(Math.round(numOf(els.diceN, 1, 1, 20)), Math.round(numOf(els.diceM, 6, 2, 100)), Math.round(numOf(els.diceModifier, 0, -100, 100)));
    });
    on(els.btnDdStats, 'click', function () {
      if (!els.diceDisplay) return;
      var stats = [];
      for (var i = 0; i < 6; i++) {
        var rolls = [randomIntRange(1, 6), randomIntRange(1, 6), randomIntRange(1, 6), randomIntRange(1, 6)];
        rolls.sort(function (a, b) { return a - b; });
        stats.push(rolls[1] + rolls[2] + rolls[3]); // 4d6 drop lowest
      }
      els.diceDisplay.innerHTML = '<div class="mk-dice-big" style="font-size:2rem;">⚔️ D&D</div><div class="mk-dice-detail" style="font-size:1rem;">力量: ' + stats[0] + ' | 敏捷: ' + stats[1] + ' | 体质: ' + stats[2] + '<br>智力: ' + stats[3] + ' | 感知: ' + stats[4] + ' | 魅力: ' + stats[5] + '</div>';
      showToast('✅ 属性已生成');
    });
    on(els.btnClearDice, 'click', function () {
      state.diceHistory = []; renderDiceHistory();
      if (els.diceDisplay) els.diceDisplay.innerHTML = '<div class="mk-winner-hint">🎲 点击左侧开始投掷</div>';
      showToast('已清空历史');
    });

    // Text
    on(els.btnGenText, 'click', generateText);
    on(els.btnCopyText, 'click', function () { copyText(valOf(els.textOutput)); });

    // Hash
    on(els.btnGenHash, 'click', generateHashAndEncode);

    // Random
    on(els.btnRndInt, 'click', generateRandomInt);
    on(els.btnRndFloat, 'click', generateRandomFloat);
    on(els.btnRndStr, 'click', generateRandomString);
    on(els.btnRndColor, 'click', function () { generateRandomColor(false); });
    on(els.btnRndColorBatch, 'click', function () { generateRandomColor(true); });
    on(els.btnRndUuid, 'click', generateUUIDs);
    on(els.btnCoin, 'click', function () {
      if (!els.rndCoinOutput) return;
      var r = randomInt(2) === 0 ? '正面 (Heads)' : '反面 (Tails)';
      els.rndCoinOutput.textContent = '🪙 ' + r; els.rndCoinOutput.dataset.copy = r;
    });
    on(els.btnDie6, 'click', function () {
      if (!els.rndCoinOutput) return;
      var r = randomIntRange(1, 6); els.rndCoinOutput.textContent = '🎲 D6: ' + r; els.rndCoinOutput.dataset.copy = String(r);
    });
    on(els.btnDie20, 'click', function () {
      if (!els.rndCoinOutput) return;
      var r = randomIntRange(1, 20); els.rndCoinOutput.textContent = '🎲 D20: ' + r; els.rndCoinOutput.dataset.copy = String(r);
    });

    // 全局复制代理
    on(document, 'click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (el && el.dataset.copy) copyText(el.dataset.copy);
    });
  }

  /* ================= 初始化 ================= */
  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    try {
      cacheEls();
      loadTheme();
      loadHistory();
      bindEvents();
      renderMockFields();
      renderDiceQuick();
      renderLotteryHistory();
      renderDiceHistory();
      updateLotteryMeta();
    } catch (e) {
      showToast('初始化异常：' + (e && e.message ? e.message : e));
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

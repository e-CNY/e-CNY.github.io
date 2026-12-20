/* js/id-validator.js —— 证件号码校验器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var inputEl        = $('iv-input');
  var resultEl       = $('iv-result');
  var toastEl        = $('iv-toast');
  var statsEl        = $('iv-stats');
  var charCountEl    = $('iv-charcount');
  var inputLabelEl   = $('iv-input-label');
  var inputHintEl    = $('iv-input-hint');
  var modeListEl     = $('iv-mode-list');
  var historyEl      = $('iv-history');
  var historyClear   = $('iv-history-clear');

  var btnValidate    = $('iv-validate');
  var btnCopy        = $('iv-copy');
  var btnDlTxt       = $('iv-download-txt');
  var btnDlCsv       = $('iv-download-csv');
  var btnSample      = $('iv-sample');
  var btnClear       = $('iv-clear');

  /* ---------- 状态 ---------- */
  var activeMode = 'auto';
  var lastResultText = '';
  var lastResultData = null;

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
  function downloadFile(content, filename, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* ============================================================
   * 数据表
   * ============================================================ */
  var PROVINCES = {
    '11': '北京市', '12': '天津市', '13': '河北省', '14': '山西省', '15': '内蒙古自治区',
    '21': '辽宁省', '22': '吉林省', '23': '黑龙江省',
    '31': '上海市', '32': '江苏省', '33': '浙江省', '34': '安徽省', '35': '福建省',
    '36': '江西省', '37': '山东省',
    '41': '河南省', '42': '湖北省', '43': '湖南省', '44': '广东省',
    '45': '广西壮族自治区', '46': '海南省',
    '50': '重庆市', '51': '四川省', '52': '贵州省', '53': '云南省', '54': '西藏自治区',
    '61': '陕西省', '62': '甘肃省', '63': '青海省', '64': '宁夏回族自治区', '65': '新疆维吾尔自治区',
    '71': '台湾省', '81': '香港特别行政区', '82': '澳门特别行政区',
    '91': '国外'
  };

  var ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  var PHONE_PREFIX = {
    // 移动
    '134': '移动', '135': '移动', '136': '移动', '137': '移动', '138': '移动',
    '139': '移动', '147': '移动', '148': '移动', '150': '移动', '151': '移动',
    '152': '移动', '157': '移动', '158': '移动', '159': '移动', '172': '移动',
    '178': '移动', '182': '移动', '183': '移动', '184': '移动', '187': '移动',
    '188': '移动', '195': '移动', '197': '移动', '198': '移动',
    // 联通
    '130': '联通', '131': '联通', '132': '联通', '145': '联通', '146': '联通',
    '155': '联通', '156': '联通', '166': '联通', '167': '联通', '171': '联通',
    '175': '联通', '176': '联通', '185': '联通', '186': '联通', '196': '联通',
    // 电信
    '133': '电信', '149': '电信', '153': '电信', '173': '电信', '174': '电信',
    '177': '电信', '180': '电信', '181': '电信', '189': '电信', '190': '电信',
    '191': '电信', '193': '电信', '199': '电信',
    // 广电
    '192': '广电',
    // 虚拟运营商
    '162': '虚拟', '165': '虚拟', '170': '虚拟'
  };

  var CARD_TYPES = [
    { name: 'Visa',        test: function (n) { return /^4/.test(n); } },
    { name: 'MasterCard',  test: function (n) { return /^(5[1-5]|2[2-7])/.test(n); } },
    { name: 'AMEX',        test: function (n) { return /^3[47]/.test(n); } },
    { name: 'JCB',         test: function (n) { return /^35/.test(n); } },
    { name: 'Discover',    test: function (n) { return /^(6011|65|64[4-9]|622)/.test(n); } },
    { name: 'Diners Club', test: function (n) { return /^(30[0-5]|36|38)/.test(n); } },
    { name: 'UnionPay',    test: function (n) { return /^62/.test(n); } }
  ];

  var VIN_COUNTRY = {
    '1': '美国', '4': '美国', '5': '美国',
    '2': '加拿大', '3': '墨西哥', '9': '巴西',
    'J': '日本', 'K': '韩国', 'L': '中国', 'M': '印度',
    'S': '英国', 'V': '法国', 'W': '德国', 'Y': '瑞典', 'Z': '意大利'
  };

  var VIN_YEAR = {
    'A': 2010, 'B': 2011, 'C': 2012, 'D': 2013, 'E': 2014,
    'F': 2015, 'G': 2016, 'H': 2017, 'J': 2018, 'K': 2019,
    'L': 2020, 'M': 2021, 'N': 2022, 'P': 2023, 'R': 2024,
    'S': 2025, 'T': 2026, 'V': 2027, 'W': 2028, 'X': 2029,
    'Y': 2030
  };

  /* ============================================================
   * 日期 / 星座 / 生肖
   * ============================================================ */
  function isValidDate(y, m, d) {
    if (y < 1900 || y > 2100) return false;
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > 31) return false;
    var dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  function calculateAge(y, m, d) {
    var now = new Date();
    var age = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) {
      age--;
    }
    return age;
  }
  function getZodiac(year) {
    var idx = (year - 1900) % 12;
    if (idx < 0) idx += 12;
    return ZODIACS[idx];
  }
  function getConstellation(m, d) {
    var cusp = [
      [1, 20, '水瓶座'], [2, 19, '双鱼座'], [3, 21, '白羊座'], [4, 20, '金牛座'],
      [5, 21, '双子座'], [6, 22, '巨蟹座'], [7, 23, '狮子座'], [8, 23, '处女座'],
      [9, 23, '天秤座'], [10, 24, '天蝎座'], [11, 23, '射手座'], [12, 22, '摩羯座']
    ];
    var c = cusp[0][2];
    for (var i = 0; i < cusp.length; i++) {
      if (m === cusp[i][0] && d >= cusp[i][1]) { c = cusp[i][2]; break; }
      if (m === cusp[i][0] && d < cusp[i][1]) {
        c = (i === 0) ? '摩羯座' : cusp[i - 1][2];
        break;
      }
      if (m > cusp[i][0]) c = cusp[i][2];
    }
    return c;
  }

  /* ============================================================
   * 1. 身份证校验（18 位 / 15 位）
   * ============================================================ */
  function validateIdCard(id) {
    id = String(id || '').trim().toUpperCase();
    if (/^\d{17}[\dX]$/.test(id)) {
      return validateIdCard18(id);
    }
    if (/^\d{15}$/.test(id)) {
      return validateIdCard15(id);
    }
    return { valid: false, reason: '格式不是 15 位或 18 位' };
  }

  function validateIdCard18(id) {
    var weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    var checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    var sum = 0;
    for (var i = 0; i < 17; i++) {
      sum += parseInt(id[i], 10) * weights[i];
    }
    var expected = checkCodes[sum % 11];
    var actual = id[17];
    if (expected !== actual) {
      return { valid: false, reason: '校验码不匹配（应为 ' + expected + '，实际 ' + actual + '）' };
    }
    return parseIdCardInfo(id, 18);
  }

  function validateIdCard15(id) {
    // 15 位老身份证转换为 18 位
    var id18 = id.substr(0, 6) + '19' + id.substr(6, 9);
    var weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    var checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    var sum = 0;
    for (var i = 0; i < 17; i++) {
      sum += parseInt(id18[i], 10) * weights[i];
    }
    var expected = checkCodes[sum % 11];
    id18 += expected;
    var info = parseIdCardInfo(id18, 18);
    if (info.valid) {
      info.info.unshift({ key: '备注', val: '15 位老身份证，等价于 18 位：' + id18 });
    }
    return info;
  }

  function parseIdCardInfo(id18, len) {
    var provinceCode = id18.substr(0, 2);
    var province = PROVINCES[provinceCode] || '未知省份';
    var year = parseInt(id18.substr(6, 4), 10);
    var month = parseInt(id18.substr(10, 2), 10);
    var day = parseInt(id18.substr(12, 2), 10);
    if (!isValidDate(year, month, day)) {
      return { valid: false, reason: '出生日期无效：' + year + '-' + pad(month) + '-' + pad(day) };
    }
    var gender = parseInt(id18[16], 10) % 2 === 1 ? '男' : '女';
    var age = calculateAge(year, month, day);
    var zodiac = getZodiac(year);
    var constellation = getConstellation(month, day);

    var info = [
      { key: '号码', val: id18 },
      { key: '籍贯省份', val: province },
      { key: '出生日期', val: year + '-' + pad(month) + '-' + pad(day) },
      { key: '年龄', val: age + ' 岁' },
      { key: '性别', val: gender },
      { key: '生肖', val: zodiac },
      { key: '星座', val: constellation }
    ];
    return { valid: true, info: info };
  }

  /* ============================================================
   * 2. Luhn 算法
   * ============================================================ */
  function luhnCheck(num) {
    var digits = String(num).replace(/\D/g, '');
    if (!digits) return false;
    var sum = 0;
    var isDouble = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var d = parseInt(digits[i], 10);
      if (isDouble) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      isDouble = !isDouble;
    }
    return sum % 10 === 0;
  }

  /* ============================================================
   * 3. 银行卡
   * ============================================================ */
  function validateBankCard(num) {
    var digits = String(num).replace(/[\s-]/g, '');
    if (!/^\d{12,19}$/.test(digits)) {
      return { valid: false, reason: '卡号应为 12-19 位数字' };
    }
    if (!luhnCheck(digits)) {
      return { valid: false, reason: 'Luhn 校验失败，卡号可能无效' };
    }
    var type = '未知卡种';
    for (var i = 0; i < CARD_TYPES.length; i++) {
      if (CARD_TYPES[i].test(digits)) { type = CARD_TYPES[i].name; break; }
    }
    var grouped = digits.replace(/(.{4})/g, '$1 ').trim();
    return {
      valid: true,
      info: [
        { key: '卡号', val: grouped },
        { key: '卡种', val: type },
        { key: '位数', val: digits.length + ' 位' },
        { key: 'Luhn 校验', val: '通过' }
      ]
    };
  }

  /* ============================================================
   * 4. 手机号（中国大陆）
   * ============================================================ */
  function validatePhone(num) {
    var digits = String(num).trim();
    if (!/^1[3-9]\d{9}$/.test(digits)) {
      return { valid: false, reason: '格式应为 1[3-9]xxxxxxxxx（11 位）' };
    }
    var prefix = digits.substr(0, 3);
    var op = PHONE_PREFIX[prefix] || '未知运营商';
    return {
      valid: true,
      info: [
        { key: '手机号', val: digits },
        { key: '运营商', val: op },
        { key: '号段', val: prefix + '****' },
        { key: '位数', val: '11 位' }
      ]
    };
  }

  /* ============================================================
   * 5. 统一社会信用代码（GB 32100-2015）
   * ============================================================ */
  var CC_CHARS = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  var CC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];

  function validateCreditCode(code) {
    code = String(code || '').trim().toUpperCase();
    if (code.length !== 18) {
      return { valid: false, reason: '信用代码应为 18 位' };
    }
    for (var i = 0; i < 18; i++) {
      if (CC_CHARS.indexOf(code[i]) === -1) {
        return { valid: false, reason: '第 ' + (i + 1) + ' 位字符 "' + code[i] + '" 不合法（应为数字或 ' + CC_CHARS + ' 中的字符）' };
      }
    }
    var sum = 0;
    for (var j = 0; j < 17; j++) {
      var v = CC_CHARS.indexOf(code[j]);
      sum += v * CC_WEIGHTS[j];
    }
    var mod = sum % 31;
    var checkChar = mod === 0 ? '0' : CC_CHARS[31 - mod];
    if (checkChar !== code[17]) {
      return { valid: false, reason: '校验位不匹配（应为 ' + checkChar + '，实际 ' + code[17] + '）' };
    }
    var regDept = { '1': '机构编制', '5': '民政', '9': '工商', 'Y': '其他' }[code[0]] || '未知';
    var orgType = code[1];
    var region = code.substr(2, 6);
    return {
      valid: true,
      info: [
        { key: '信用代码', val: code },
        { key: '登记部门', val: regDept },
        { key: '机构类型', val: orgType },
        { key: '行政区划', val: region },
        { key: '校验位', val: checkChar + '（通过）' }
      ]
    };
  }

  /* ============================================================
   * 6. 组织机构代码（GB 11714-1997）
   * ============================================================ */
  var OC_CHARS = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  var OC_WEIGHTS = [3, 7, 9, 10, 5, 8, 4, 2];

  function validateOrgCode(code) {
    code = String(code || '').trim().toUpperCase();
    // 允许 XXXXXXXX-X 或 XXXXXXXX
    code = code.replace(/-/g, '');
    if (code.length !== 9) {
      return { valid: false, reason: '组织机构代码应为 9 位（XXXXXXX-X）' };
    }
    for (var i = 0; i < 8; i++) {
      if (OC_CHARS.indexOf(code[i]) === -1) {
        return { valid: false, reason: '第 ' + (i + 1) + ' 位字符不合法' };
      }
    }
    var sum = 0;
    for (var j = 0; j < 8; j++) {
      sum += OC_CHARS.indexOf(code[j]) * OC_WEIGHTS[j];
    }
    var c9 = 11 - (sum % 11);
    if (c9 === 10) c9 = 'X';
    else if (c9 === 11) c9 = '0';
    else c9 = String(c9);
    if (c9 !== code[8]) {
      return { valid: false, reason: '校验位不匹配（应为 ' + c9 + '，实际 ' + code[8] + '）' };
    }
    return {
      valid: true,
      info: [
        { key: '组织机构代码', val: code.substr(0, 8) + '-' + code[8] },
        { key: '校验位', val: c9 + '（通过）' }
      ]
    };
  }

  /* ============================================================
   * 7. ISBN-10 / ISBN-13
   * ============================================================ */
  function validateISBN(code) {
    code = String(code || '').replace(/[-\s]/g, '').toUpperCase();
    if (code.length === 10) return validateISBN10(code);
    if (code.length === 13) return validateISBN13(code);
    return { valid: false, reason: 'ISBN 应为 10 位或 13 位' };
  }

  function validateISBN10(code) {
    if (!/^\d{9}[\dX]$/.test(code)) {
      return { valid: false, reason: 'ISBN-10 格式应为 9 位数字 + 数字或 X' };
    }
    var sum = 0;
    for (var i = 0; i < 9; i++) {
      sum += parseInt(code[i], 10) * (10 - i);
    }
    var last = code[9] === 'X' ? 10 : parseInt(code[9], 10);
    sum += last * 1;
    if (sum % 11 !== 0) {
      return { valid: false, reason: 'ISBN-10 校验失败（sum % 11 ≠ 0）' };
    }
    return {
      valid: true,
      info: [
        { key: 'ISBN-10', val: code },
        { key: '校验', val: '通过' }
      ]
    };
  }

  function validateISBN13(code) {
    if (!/^\d{13}$/.test(code)) {
      return { valid: false, reason: 'ISBN-13 格式应为 13 位数字' };
    }
    var sum = 0;
    for (var i = 0; i < 12; i++) {
      sum += parseInt(code[i], 10) * (i % 2 === 0 ? 1 : 3);
    }
    var check = (10 - (sum % 10)) % 10;
    if (check !== parseInt(code[12], 10)) {
      return { valid: false, reason: 'ISBN-13 校验位不匹配（应为 ' + check + '，实际 ' + code[12] + '）' };
    }
    var prefix = code.substr(0, 3);
    var area = prefix === '978' || prefix === '979' ? 'Bookland（图书）' : '未知';
    return {
      valid: true,
      info: [
        { key: 'ISBN-13', val: code },
        { key: 'EAN 前缀', val: prefix + '（' + area + '）' },
        { key: '校验', val: '通过' }
      ]
    };
  }

  /* ============================================================
   * 8. ISSN
   * ============================================================ */
  function validateISSN(code) {
    code = String(code || '').replace(/[-\s]/g, '').toUpperCase();
    if (!/^\d{7}[\dX]$/.test(code)) {
      return { valid: false, reason: 'ISSN 格式应为 7 位数字 + 数字或 X' };
    }
    var sum = 0;
    for (var i = 0; i < 7; i++) {
      sum += parseInt(code[i], 10) * (8 - i);
    }
    var last = code[7] === 'X' ? 10 : parseInt(code[7], 10);
    sum += last * 1;
    if (sum % 11 !== 0) {
      return { valid: false, reason: 'ISSN 校验失败（sum % 11 ≠ 0）' };
    }
    return {
      valid: true,
      info: [
        { key: 'ISSN', val: code.substr(0, 4) + '-' + code.substr(4) },
        { key: '校验', val: '通过' }
      ]
    };
  }

  /* ============================================================
   * 9. VIN 车辆识别码（ISO 3779）
   * ============================================================ */
  var VIN_VAL = {
    '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
    'A': 1, 'B': 2, 'C': 3, 'D': 4, 'E': 5, 'F': 6, 'G': 7, 'H': 8,
    'J': 1, 'K': 2, 'L': 3, 'M': 4, 'N': 5, 'P': 7, 'R': 9,
    'S': 2, 'T': 3, 'U': 4, 'V': 5, 'W': 6, 'X': 7, 'Y': 8, 'Z': 9
  };
  var VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

  function validateVIN(vin) {
    vin = String(vin || '').trim().toUpperCase();
    if (vin.length !== 17) {
      return { valid: false, reason: 'VIN 应为 17 位' };
    }
    if (/[IOQ]/i.test(vin)) {
      return { valid: false, reason: 'VIN 不能包含 I、O、Q' };
    }
    if (!/^[0-9A-HJ-NPR-Z]{17}$/.test(vin)) {
      return { valid: false, reason: '包含非法字符' };
    }
    var sum = 0;
    for (var i = 0; i < 17; i++) {
      var v = VIN_VAL[vin[i]];
      if (v === undefined) v = 0;
      sum += v * VIN_WEIGHTS[i];
    }
    var mod = sum % 11;
    var check = (mod === 10) ? 'X' : String(mod);
    if (check !== vin[8]) {
      return { valid: false, reason: '校验位不匹配（应为 ' + check + '，实际 ' + vin[8] + '）' };
    }
    var country = VIN_COUNTRY[vin[0]] || '未知';
    var yearCode = vin[9];
    var year = VIN_YEAR[yearCode] || '未知';
    return {
      valid: true,
      info: [
        { key: 'VIN', val: vin },
        { key: '生产国家', val: country },
        { key: '车型年', val: year },
        { key: '校验位', val: check + '（通过）' }
      ]
    };
  }

  /* ============================================================
   * 10. IMEI
   * ============================================================ */
  function validateIMEI(num) {
    var digits = String(num || '').replace(/[\s-]/g, '');
    if (!/^\d{15}$/.test(digits)) {
      return { valid: false, reason: 'IMEI 应为 15 位数字' };
    }
    if (!luhnCheck(digits)) {
      return { valid: false, reason: 'Luhn 校验失败，IMEI 可能无效' };
    }
    return {
      valid: true,
      info: [
        { key: 'IMEI', val: digits },
        { key: 'TAC 前 8 位', val: digits.substr(0, 8) },
        { key: 'Luhn 校验', val: '通过' }
      ]
    };
  }

  /* ============================================================
   * 11. MAC 地址
   * ============================================================ */
  function validateMAC(addr) {
    var s = String(addr || '').trim();
    var normalized = s.replace(/[:\-]/g, '').toUpperCase();
    if (!/^[0-9A-F]{12}$/.test(normalized)) {
      return { valid: false, reason: 'MAC 应为 12 位十六进制（xx:xx:xx:xx:xx:xx 或 xx-xx-...）' };
    }
    var oui = normalized.substr(0, 6);
    var group = (parseInt(normalized[1], 16) & 1) === 1 ? '组播' : '单播';
    var local = (parseInt(normalized[1], 16) & 2) === 2 ? '本地管理' : '全局管理';
    var formatted = normalized.replace(/(.{2})/g, '$1:').replace(/:$/, '').toUpperCase();
    return {
      valid: true,
      info: [
        { key: 'MAC 地址', val: formatted },
        { key: 'OUI 前 3 字节', val: oui },
        { key: '地址类型', val: group + ' / ' + local }
      ]
    };
  }

  /* ============================================================
   * 12. 中国护照 / 通行证
   * ============================================================ */
  function validatePassport(code) {
    code = String(code || '').trim().toUpperCase();
    // 中国护照：E + 8 位（新版）、G + 8 位（旧版）
    if (/^[EG]\d{8}$/.test(code)) {
      var type = code[0] === 'E' ? '电子普通护照（2012 版）' : '普通护照（旧版）';
      return {
        valid: true,
        info: [
          { key: '护照号', val: code },
          { key: '类型', val: type }
        ]
      };
    }
    // 港澳居民来往内地通行证（回乡证）
    if (/^[HM]\d{8}$/.test(code) || /^[HM]\d{10}$/.test(code)) {
      return {
        valid: true,
        info: [
          { key: '证件号', val: code },
          { key: '类型', val: '港澳居民来往内地通行证（回乡证）' },
          { key: '备注', val: code.length === 10 ? '新版' : '旧版' }
        ]
      };
    }
    // 大陆居民往来港澳通行证
    if (/^C\d{8}$/.test(code)) {
      return {
        valid: true,
        info: [
          { key: '证件号', val: code },
          { key: '类型', val: '大陆居民往来港澳通行证' }
        ]
      };
    }
    // 台湾居民来往大陆通行证（台胞证）
    if (/^\d{8}$/.test(code)) {
      return {
        valid: true,
        info: [
          { key: '证件号', val: code },
          { key: '类型', val: '台湾居民来往大陆通行证（台胞证）' }
        ]
      };
    }
    return { valid: false, reason: '无法识别的证件格式（支持：E/G+8 位护照、H/M+8/10 位回乡证、C+8 位港澳通行证、8 位台胞证）' };
  }

  /* ============================================================
   * 智能识别
   * ============================================================ */
  function detectType(s) {
    s = String(s || '').trim();
    if (/^\d{17}[\dXx]$/.test(s)) return 'idcard';
    if (/^\d{15}$/.test(s)) return 'idcard';
    if (/^1[3-9]\d{9}$/.test(s)) return 'phone';
    if (/^\d{16,19}$/.test(s)) return 'bankcard';
    if (/^[0-9A-HJ-NPR-Z]{17}$/i.test(s)) return 'vin';
    if (/^\d{15}$/.test(s)) return 'imei';
    if (/^[0-9A-Z]{18}$/i.test(s) && !/^\d{17}[\dX]$/.test(s)) return 'creditcode';
    if (/^\d{13}$/.test(s)) return 'isbn';
    if (/^\d{9}[\dXx]$/.test(s)) return 'isbn';
    if (/^\d{7}[\dXx]$/.test(s)) return 'issn';
    if (/^[0-9A-Z]{8}-?[0-9A-Z]$/i.test(s)) return 'orgcode';
    if (/^([0-9A-Fa-f]{2}[:\-]){5}[0-9A-Fa-f]{2}$/.test(s)) return 'mac';
    if (/^[EG]\d{8}$/i.test(s)) return 'passport';
    if (/^[HM]\d{8,10}$/i.test(s)) return 'passport';
    if (/^C\d{8}$/i.test(s)) return 'passport';
    if (/^\d{8}$/.test(s)) return 'passport';
    return 'unknown';
  }

  /* ============================================================
   * 类型列表配置
   * ============================================================ */
  var MODES = [
    { id: 'auto',        name: '🎯 智能识别',   desc: '自动判断' },
    { id: 'idcard',      name: '🪪 身份证',     desc: '18/15 位' },
    { id: 'bankcard',    name: '💳 银行卡',     desc: 'Luhn' },
    { id: 'phone',       name: '📱 手机号',     desc: '中国大陆' },
    { id: 'creditcode',  name: '🏢 信用代码',   desc: 'GB 32100' },
    { id: 'orgcode',     name: '🏗️ 组织机构',   desc: 'GB 11714' },
    { id: 'isbn',        name: '📚 ISBN',       desc: '10/13 位' },
    { id: 'issn',        name: '📰 ISSN',       desc: '8 位' },
    { id: 'vin',         name: '🚗 VIN 车架',   desc: 'ISO 3779' },
    { id: 'imei',        name: '📞 IMEI',       desc: '15 位' },
    { id: 'mac',         name: '🌐 MAC 地址',   desc: '12 位 hex' },
    { id: 'passport',    name: '🛂 护照通行证', desc: '中港澳台' }
  ];

  function buildModes() {
    var html = '';
    MODES.forEach(function (m) {
      html += '<button type="button" class="iv-mode' + (m.id === activeMode ? ' active' : '') +
        '" data-mode="' + m.id + '">' +
        '<span>' + escapeHtml(m.name) + '</span>' +
        '<span class="iv-mode-desc">' + escapeHtml(m.desc) + '</span>' +
        '</button>';
    });
    modeListEl.innerHTML = html;
  }

  function setMode(id) {
    activeMode = id;
    var btns = modeListEl.querySelectorAll('.iv-mode');
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.toggle('active', b.dataset.mode === id);
    });
    // 更新提示
    if (id === 'auto') {
      inputLabelEl.textContent = '输入号码（单条或多行批量，自动识别类型）';
      inputHintEl.textContent = '自动判断号码类型后校验';
    } else {
      var mode = null;
      for (var i = 0; i < MODES.length; i++) {
        if (MODES[i].id === id) { mode = MODES[i]; break; }
      }
      inputLabelEl.textContent = '输入' + (mode ? mode.name.replace(/^[^ ]+ /, '') : '') + '号码（单条或多行批量）';
      inputHintEl.textContent = '按所选类型校验每个号码';
    }
  }

  modeListEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.iv-mode');
    if (!btn) return;
    setMode(btn.dataset.mode);
  });

  /* ============================================================
   * 校验分发
   * ============================================================ */
  function validateOne(input, mode) {
    input = String(input || '').trim();
    if (!input) return { valid: false, reason: '空输入' };

    if (mode === 'auto') {
      var detected = detectType(input);
      if (detected === 'unknown') {
        return { valid: false, reason: '无法识别号码类型（可能是未知格式）' };
      }
      mode = detected;
    }

    if (mode === 'idcard')     return validateIdCard(input);
    if (mode === 'bankcard')   return validateBankCard(input);
    if (mode === 'phone')      return validatePhone(input);
    if (mode === 'creditcode') return validateCreditCode(input);
    if (mode === 'orgcode')    return validateOrgCode(input);
    if (mode === 'isbn')       return validateISBN(input);
    if (mode === 'issn')       return validateISSN(input);
    if (mode === 'vin')        return validateVIN(input);
    if (mode === 'imei')       return validateIMEI(input);
    if (mode === 'mac')        return validateMAC(input);
    if (mode === 'passport')   return validatePassport(input);

    return { valid: false, reason: '不支持的类型' };
  }

  /* ============================================================
   * 渲染单条结果
   * ============================================================ */
  function renderSingleResult(input, result) {
    var html = '';
    if (result.valid) {
      html += '<div class="iv-status ok">✓ 校验通过</div>';
      if (result.info) {
        result.info.forEach(function (row) {
          html += '<div class="iv-result-row">' +
            '<span class="iv-result-key">' + escapeHtml(row.key) + '</span>' +
            '<span class="iv-result-val' + (row.big ? ' big' : '') + '">' + escapeHtml(row.val) + '</span>' +
            '</div>';
        });
      }
    } else {
      html += '<div class="iv-status fail">✗ 校验失败</div>';
      html += '<div class="iv-result-row">' +
        '<span class="iv-result-key">输入</span>' +
        '<span class="iv-result-val">' + escapeHtml(input) + '</span>' +
        '</div>';
      html += '<div class="iv-reason">⚠️ ' + escapeHtml(result.reason || '未知错误') + '</div>';
    }
    return html;
  }

  /* ============================================================
   * 渲染批量结果
   * ============================================================ */
  function renderBatchResult(items) {
    var total = items.length;
    var okCount = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].result.valid) okCount++;
    }
    var failCount = total - okCount;

    var html = '<div class="iv-batch-summary">' +
      '<div class="iv-batch-summary-item"><span>总数</span><span class="num">' + total + '</span></div>' +
      '<div class="iv-batch-summary-item"><span>通过</span><span class="num ok">' + okCount + '</span></div>' +
      '<div class="iv-batch-summary-item"><span>失败</span><span class="num fail">' + failCount + '</span></div>' +
      '</div>';

    html += '<div class="iv-batch-table-wrap"><table class="iv-batch-table">' +
      '<thead><tr>' +
      '<th>#</th><th>号码</th><th>状态</th><th>详情</th>' +
      '</tr></thead><tbody>';

    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var r = it.result;
      var statusCell, detailCell;
      if (r.valid) {
        statusCell = '<td class="ok">✓ 通过</td>';
        var detail = '';
        if (r.info && r.info.length) {
          detail = r.info.map(function (x) { return x.key + ': ' + x.val; }).join(' · ');
        }
        detailCell = '<td class="reason">' + escapeHtml(detail) + '</td>';
      } else {
        statusCell = '<td class="fail">✗ 失败</td>';
        detailCell = '<td class="reason">' + escapeHtml(r.reason || '') + '</td>';
      }
      html += '<tr>' +
        '<td class="rownum">' + (j + 1) + '</td>' +
        '<td>' + escapeHtml(it.input) + '</td>' +
        statusCell +
        detailCell +
        '</tr>';
    }

    html += '</tbody></table></div>';
    return html;
  }

  /* ============================================================
   * 主流程
   * ============================================================ */
  function validateAll() {
    var raw = inputEl.value;
    if (!raw.trim()) {
      resultEl.innerHTML = '<div class="iv-result-empty">请先输入号码</div>';
      statsEl.textContent = '等待输入';
      lastResultText = '';
      lastResultData = null;
      return;
    }

    var lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s; });

    if (lines.length === 1) {
      // 单条
      var res = validateOne(lines[0], activeMode);
      resultEl.innerHTML = renderSingleResult(lines[0], res);

      // 构建文本结果
      var txt = '';
      if (res.valid) {
        txt = '✓ 校验通过\n';
        if (res.info) res.info.forEach(function (x) { txt += x.key + '：' + x.val + '\n'; });
      } else {
        txt = '✗ 校验失败\n原因：' + (res.reason || '未知') + '\n';
      }
      lastResultText = txt;
      lastResultData = { mode: activeMode, input: lines[0], result: res };
      statsEl.textContent = res.valid ? '✓ 校验通过' : '✗ 校验失败';
    } else {
      // 批量
      var items = [];
      for (var i = 0; i < lines.length; i++) {
        items.push({ input: lines[i], result: validateOne(lines[i], activeMode) });
      }
      resultEl.innerHTML = renderBatchResult(items);

      var txt2 = '';
      var okCount = 0;
      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        if (it.result.valid) {
          okCount++;
          txt2 += (j + 1) + '. ' + it.input + '：✓ 通过\n';
        } else {
          txt2 += (j + 1) + '. ' + it.input + '：✗ ' + (it.result.reason || '失败') + '\n';
        }
      }
      lastResultText = txt2;
      lastResultData = { mode: activeMode, items: items };
      statsEl.textContent = '批量 ' + items.length + ' 条 · 通过 ' + okCount + ' / 失败 ' + (items.length - okCount);
    }
  }

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'id_validator_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function pushHistory(text, mode) {
    if (!text) return;
    var preview = text.length > 40 ? text.substr(0, 40) + '…' : text;
    historyData = historyData.filter(function (h) { return h.text !== preview; });
    historyData.unshift({ text: preview, full: text, mode: mode, time: Date.now() });
    if (historyData.length > 20) historyData.length = 20;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!historyData.length) {
      historyEl.innerHTML = '<div class="iv-history-empty">暂无记录</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      html += '<div class="iv-history-item" data-idx="' + idx + '" title="' +
        escapeHtml(h.full) + '">' + escapeHtml(h.text) + '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.iv-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    inputEl.value = h.full;
    if (h.mode) setMode(h.mode);
    updateCharCount();
    validateAll();
    toast('已载入历史');
  });

  historyClear.addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 输入事件
   * ============================================================ */
  var composing = false;
  inputEl.addEventListener('compositionstart', function () { composing = true; });
  inputEl.addEventListener('compositionend', function () {
    composing = false;
    updateCharCount();
    // 智能模式下自动校验
    if (activeMode === 'auto') validateAll();
  });
  inputEl.addEventListener('input', function () {
    updateCharCount();
    if (composing) return;
    // 智能模式下实时校验
    if (activeMode === 'auto') {
      clearTimeout(inputEl._t);
      inputEl._t = setTimeout(function () { validateAll(); }, 250);
    }
  });

  function updateCharCount() {
    charCountEl.textContent = inputEl.value.length + ' 字符';
  }

  /* ============================================================
   * 按钮
   * ============================================================ */
  btnValidate.addEventListener('click', function () {
    validateAll();
    // 记录历史
    var raw = inputEl.value.trim();
    if (raw) pushHistory(raw, activeMode);
    toast('已校验');
  });

  btnCopy.addEventListener('click', function () {
    if (!lastResultText) { toast('还没有可复制的结果'); return; }
    copyText(lastResultText);
  });

  btnDlTxt.addEventListener('click', function () {
    if (!lastResultText) { toast('还没有可下载的结果'); return; }
    downloadFile(lastResultText, 'id-validation.txt', 'text/plain;charset=utf-8');
    toast('已下载 id-validation.txt');
  });

  btnDlCsv.addEventListener('click', function () {
    if (!lastResultData) { toast('还没有可导出的结果'); return; }
    var csv = 'input,valid,info\n';
    if (lastResultData.items) {
      lastResultData.items.forEach(function (it) {
        var info = '';
        if (it.result.valid) {
          info = (it.result.info || []).map(function (x) { return x.key + '=' + x.val; }).join('; ');
        } else {
          info = it.result.reason || '';
        }
        csv += quoteCSV(it.input) + ',' + (it.result.valid ? 'true' : 'false') + ',' + quoteCSV(info) + '\n';
      });
    } else if (lastResultData.input) {
      var info2 = '';
      if (lastResultData.result.valid) {
        info2 = (lastResultData.result.info || []).map(function (x) { return x.key + '=' + x.val; }).join('; ');
      } else {
        info2 = lastResultData.result.reason || '';
      }
      csv += quoteCSV(lastResultData.input) + ',' + (lastResultData.result.valid ? 'true' : 'false') + ',' + quoteCSV(info2) + '\n';
    }
    downloadFile(csv, 'id-validation.csv', 'text/csv;charset=utf-8');
    toast('已下载 id-validation.csv');
  });

  function quoteCSV(s) {
    s = String(s == null ? '' : s);
    if (/[",\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  btnSample.addEventListener('click', function () {
    if (activeMode === 'idcard') {
      inputEl.value = '11010519491231002X';
    } else if (activeMode === 'bankcard') {
      inputEl.value = '6222021234567890123';
    } else if (activeMode === 'phone') {
      inputEl.value = '13800138000';
    } else if (activeMode === 'creditcode') {
      inputEl.value = '91350100M000100Y43';
    } else if (activeMode === 'orgcode') {
      inputEl.value = '12345678-9';
    } else if (activeMode === 'isbn') {
      inputEl.value = '978-7-5327-6580-0';
    } else if (activeMode === 'issn') {
      inputEl.value = '2049-3630';
    } else if (activeMode === 'vin') {
      inputEl.value = '1HGCM82633A004352';
    } else if (activeMode === 'imei') {
      inputEl.value = '353918052798659';
    } else if (activeMode === 'mac') {
      inputEl.value = '00:1A:2B:3C:4D:5E';
    } else if (activeMode === 'passport') {
      inputEl.value = 'E12345678';
    } else {
      // auto
      inputEl.value = '11010519491231002X\n13800138000\n6222021234567890123';
    }
    updateCharCount();
    validateAll();
    pushHistory(inputEl.value.trim(), activeMode);
    toast('已填入示例');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    resultEl.innerHTML = '<div class="iv-result-empty">填入号码后点"校验"</div>';
    statsEl.textContent = '等待输入';
    lastResultText = '';
    lastResultData = null;
    updateCharCount();
    toast('已清空');
  });

  /* ---------- 快捷键 ---------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnValidate.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlTxt.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildModes();
  setMode('auto');
  renderHistory();
  updateCharCount();
})();
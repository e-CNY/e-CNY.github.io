/* js/unit-tool.js - Big.js + uri-js 增强版（修复 URL 解析） */
(function () {
  'use strict';

  /* ================= 库检测 ================= */
  var Big = window.Big || null;
  var URI = window.URI || null;

  /* ================= 工具 ================= */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('un-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  function copyText(text) {
    if (!text) { showToast('没有可复制的内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✅ 已复制');
    } catch (e) { showToast('❌ 复制失败'); }
  }

  function fmt(n) {
    if (!isFinite(n)) return '—';
    if (n === 0) return '0';
    var abs = Math.abs(n);
    if (abs >= 1e15 || (abs < 1e-6 && abs > 0)) return n.toExponential(4);
    var s = parseFloat(n.toPrecision(10)).toString();
    var parts = s.split('.');
    if (parts[0] && parts[0] !== '-' && parts[0] !== '') {
      var neg = parts[0].charAt(0) === '-';
      var numStr = neg ? parts[0].slice(1) : parts[0];
      numStr = numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      parts[0] = (neg ? '-' : '') + numStr;
    }
    return parts.join('.');
  }

  /* ================= 主题 ================= */
  var themeKey = 'un_theme_v1';
  var theme = 'light';
  try { theme = localStorage.getItem(themeKey) || 'light'; } catch (e) {}
  function applyTheme() {
    document.body.classList.toggle('theme-dark', theme === 'dark');
    $('btn-theme').textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  applyTheme();
  $('btn-theme').addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey, theme); } catch (e) {}
    applyTheme();
  });

  /* ================= 复制全局代理 ================= */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-copy]');
    if (!btn) return;
    var target = $(btn.dataset.copy);
    if (!target) return;
    var text = (target.value !== undefined && target.value !== null) ? target.value : (target.textContent || '');
    text = text.trim();
    if (!text) { showToast('没有可复制的内容'); return; }
    copyText(text);
  });

  /* ================= 1. 进制转换（支持小数 - Big.js 增强） ================= */
  var baseInputs = {
    10: $('base-10'),
    16: $('base-16'),
    2: $('base-2'),
    8: $('base-8')
  };
  var baseCustomN = $('base-custom-n');
  var baseCustom = $('base-custom');
  var baseError = $('base-error');

  function decimalToBaseStr(decStr, baseStr, precision) {
    var base = parseInt(baseStr, 10);
    if (decStr === '0' || !decStr) return '';
    var chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var res = '';
    if (Big) {
      var d = new Big('0.' + decStr);
      var b = new Big(base);
      var count = 0;
      while (d.c[0] !== undefined && count < (precision || 16)) {
        d = d.times(b);
        var intPart = d.round(0, 0); // ROUND_DOWN
        res += chars[parseInt(intPart.toString(), 10)];
        d = d.minus(intPart);
        count++;
      }
      return res;
    } else {
      var v = parseFloat('0.' + decStr);
      if (isNaN(v)) return '';
      var cnt = 0;
      while (v > 0 && cnt < (precision || 16)) {
        v *= base;
        var i = Math.floor(v);
        res += chars[i];
        v -= i;
        cnt++;
      }
      return res;
    }
  }

  function parseBase(value, base) {
    value = String(value || '').trim();
    if (!value) return { ok: true, value: 0n, decStr: '' };

    if (base === 16 && /^0x/i.test(value)) value = value.slice(2);
    if (base === 2 && /^0b/i.test(value)) value = value.slice(2);
    if (base === 8 && /^0o/i.test(value)) value = value.slice(2);

    var neg = value.startsWith('-');
    if (neg) value = value.slice(1);
    value = value.replace(/\s+/g, '').toUpperCase();
    if (!value) return { ok: true, value: 0n, decStr: '' };

    var parts = value.split('.');
    var intPart = parts[0];
    var decPart = parts[1] || '';

    var chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var valid = chars.slice(0, base);
    
    var result = 0n;
    var bigBase = BigInt(base);
    for (var i = 0; i < intPart.length; i++) {
      var idx = valid.indexOf(intPart[i]);
      if (idx === -1) return { ok: false, badChar: intPart[i] };
      result = result * bigBase + BigInt(idx);
    }

    var decResultStr = '';
    if (decPart) {
      for (var j = 0; j < decPart.length; j++) {
        if (valid.indexOf(decPart[j]) === -1) return { ok: false, badChar: decPart[j] };
      }
      var decVal = new Big(0);
      if (Big) {
        for (var k = 0; k < decPart.length; k++) {
          var charIdx = valid.indexOf(decPart[k]);
          decVal = decVal.plus(new Big(charIdx).times(new Big(base).pow(-(k+1))));
        }
        decResultStr = decVal.toString().split('.')[1] || '';
      } else {
        var num = 0;
        for (var k2 = 0; k2 < decPart.length; k2++) {
          num += valid.indexOf(decPart[k2]) * Math.pow(base, -(k2+1));
        }
        decResultStr = num.toString().split('.')[1] || '';
      }
    }

    return { ok: true, value: neg ? -result : result, neg: neg, decStr: decResultStr };
  }

  function toBaseStr(bigNum, decStr, neg, base) {
    if (bigNum === 0n && (!decStr || decStr === '0')) return '0';
    var n = neg ? -bigNum : bigNum;
    var bigBase = BigInt(base);
    var chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    
    var outInt = '';
    if (n > 0n) {
      while (n > 0n) {
        var r = Number(n % bigBase);
        outInt = chars[r] + outInt;
        n = n / bigBase;
      }
    } else {
      outInt = '0';
    }

    var outDec = decStr ? decimalToBaseStr(decStr, base, 16) : '';
    var res = outInt + (outDec ? '.' + outDec : '');
    return (neg ? '-' : '') + res;
  }

  function updateBases(sourceKey) {
    baseError.hidden = true;

    var raw = '';
    var fromBase = 10;
    if (sourceKey === 'custom') {
      raw = baseCustom.value;
      fromBase = Math.max(2, Math.min(36, parseInt(baseCustomN.value, 10) || 36));
    } else {
      raw = baseInputs[sourceKey].value;
      fromBase = parseInt(sourceKey, 10);
    }

    if (!raw.trim()) {
      Object.keys(baseInputs).forEach(function (k) {
        if (k !== String(sourceKey)) baseInputs[k].value = '';
      });
      if (sourceKey !== 'custom') baseCustom.value = '';
      return;
    }

    var parsed = parseBase(raw, fromBase);
    if (!parsed.ok) {
      baseError.hidden = false;
      baseError.textContent = '❌ 字符 "' + parsed.badChar + '" 不是 ' + fromBase + ' 进制的有效数字';
      return;
    }

    var neg = parsed.neg || false;
    var decStr = parsed.decStr || '';
    
    Object.keys(baseInputs).forEach(function (k) {
      if (k === String(sourceKey)) return;
      baseInputs[k].value = toBaseStr(parsed.value, decStr, neg, parseInt(k, 10));
    });

    var cn = Math.max(2, Math.min(36, parseInt(baseCustomN.value, 10) || 36));
    if (sourceKey !== 'custom') {
      baseCustom.value = toBaseStr(parsed.value, decStr, neg, cn);
    }
  }

  Object.keys(baseInputs).forEach(function (k) {
    baseInputs[k].addEventListener('input', function () { updateBases(k); });
  });
  baseCustom.addEventListener('input', function () { updateBases('custom'); });
  baseCustomN.addEventListener('input', function () { updateBases('custom'); });

  baseInputs['10'].value = '255';
  updateBases('10');

  /* ================= 2. 单位换算（Big.js 高精度增强） ================= */
  var UNITS = {
    length: {
      name: '📏 长度',
      items: {
        nm: { f: '1e-9', label: '纳米 (nm)' },
        μm: { f: '1e-6', label: '微米 (μm)' },
        mm: { f: '1e-3', label: '毫米 (mm)' },
        cm: { f: '1e-2', label: '厘米 (cm)' },
        m: { f: '1', label: '米 (m)' },
        km: { f: '1000', label: '千米 (km)' },
        in: { f: '0.0254', label: '英寸 (in)' },
        ft: { f: '0.3048', label: '英尺 (ft)' },
        yd: { f: '0.9144', label: '码 (yd)' },
        mi: { f: '1609.344', label: '英里 (mi)' },
        nmi: { f: '1852', label: '海里 (nmi)' }
      }
    },
    weight: {
      name: '⚖️ 重量',
      items: {
        mg: { f: '1e-6', label: '毫克 (mg)' },
        g: { f: '1e-3', label: '克 (g)' },
        kg: { f: '1', label: '千克 (kg)' },
        t: { f: '1000', label: '吨 (t)' },
        oz: { f: '0.028349523125', label: '盎司 (oz)' },
        lb: { f: '0.45359237', label: '磅 (lb)' }
      }
    },
    storage: {
      name: '💾 存储',
      items: {
        B: { f: '1', label: '字节 (B)' },
        KB: { f: '1024', label: '千字节 (KB)' },
        MB: { f: '1048576', label: '兆字节 (MB)' },
        GB: { f: '1073741824', label: '吉字节 (GB)' },
        TB: { f: '1099511627776', label: '太字节 (TB)' },
        PB: { f: '1125899906842624', label: '拍字节 (PB)' }
      }
    },
    temperature: {
      name: '🌡️ 温度',
      special: 'temperature',
      items: {
        C: { label: '摄氏度 (℃)' },
        F: { label: '华氏度 (℉)' },
        K: { label: '开尔文 (K)' }
      }
    },
    speed: {
      name: '🚀 速度',
      items: {
        'm/s': { f: '1', label: '米/秒 (m/s)' },
        'km/h': { f: '0.2777777777777778', label: '千米/时 (km/h)' },
        mph: { f: '0.44704', label: '英里/时 (mph)' },
        kn: { f: '0.5144444444444445', label: '节 (kn)' }
      }
    },
    area: {
      name: '📐 面积',
      items: {
        'mm²': { f: '1e-6', label: '平方毫米 (mm²)' },
        'cm²': { f: '1e-4', label: '平方厘米 (cm²)' },
        'm²': { f: '1', label: '平方米 (m²)' },
        'km²': { f: '1e6', label: '平方千米 (km²)' },
        '公顷': { f: '10000', label: '公顷 (ha)' },
        '亩': { f: '666.6666666666666', label: '亩' },
        'ft²': { f: '0.09290304', label: '平方英尺 (ft²)' },
        'acre': { f: '4046.8564224', label: '英亩 (ac)' }
      }
    },
    volume: {
      name: '🧪 体积',
      items: {
        mL: { f: '1e-6', label: '毫升 (mL)' },
        L: { f: '1e-3', label: '升 (L)' },
        'm³': { f: '1', label: '立方米 (m³)' },
        'cm³': { f: '1e-6', label: '立方厘米 (cm³)' },
        gal: { f: '0.003785411784', label: '美制加仑 (gal)' },
        qt: { f: '0.000946352946', label: '美制夸脱 (qt)' },
        pt: { f: '0.000473176473', label: '美制品脱 (pt)' },
        cup: { f: '0.0002365882365', label: '美制杯 (cup)' },
        floz: { f: '0.0000295735295625', label: '美制液盎司 (fl oz)' }
      }
    },
    time: {
      name: '⏱️ 时间',
      items: {
        ms: { f: '1e-3', label: '毫秒 (ms)' },
        s: { f: '1', label: '秒 (s)' },
        min: { f: '60', label: '分钟 (min)' },
        h: { f: '3600', label: '小时 (h)' },
        d: { f: '86400', label: '天 (d)' },
        w: { f: '604800', label: '周 (w)' },
        mon: { f: '2592000', label: '月 (30 天)' },
        yr: { f: '31536000', label: '年 (365 天)' }
      }
    },
    energy: {
      name: '⚡ 能量',
      items: {
        J: { f: '1', label: '焦耳 (J)' },
        kJ: { f: '1000', label: '千焦 (kJ)' },
        cal: { f: '4.184', label: '卡 (cal)' },
        kcal: { f: '4184', label: '千卡 (kcal)' },
        kWh: { f: '3600000', label: '千瓦时 (kWh)' },
        eV: { f: '1.602176634e-19', label: '电子伏 (eV)' },
        BTU: { f: '1055.05585262', label: '英热单位 (BTU)' }
      }
    },
    pressure: {
      name: '💨 压力',
      items: {
        Pa: { f: '1', label: '帕斯卡 (Pa)' },
        kPa: { f: '1000', label: '千帕 (kPa)' },
        MPa: { f: '1e6', label: '兆帕 (MPa)' },
        bar: { f: '100000', label: '巴 (bar)' },
        psi: { f: '6894.757293168', label: '磅力/平方英寸 (psi)' },
        atm: { f: '101325', label: '标准大气压 (atm)' },
        mmHg: { f: '133.322387415', label: '毫米汞柱 (mmHg)' }
      }
    },
    angle: {
      name: '📐 角度',
      items: {
        deg: { f: '1', label: '度 (°)' },
        rad: { f: '57.29577951308232', label: '弧度 (rad)' },
        grad: { f: '0.9', label: '百分度 (grad)' },
        turn: { f: '360', label: '圈 (turn)' }
      }
    },
    dev: {
      name: '💻 CSS 单位',
      special: 'dev',
      items: {
        px: { label: '像素 (px)' },
        pt: { label: '点 (pt)' },
        pc: { label: '派卡 (pc)' },
        in: { label: '英寸 (in)' },
        cm: { label: '厘米 (cm)' },
        mm: { label: '毫米 (mm)' },
        rem: { label: 'rem' },
        em: { label: 'em' }
      }
    }
  };

  var unitTypeEl = $('unit-type');
  var unitFromEl = $('unit-from');
  var unitInputEl = $('unit-input');
  var unitTableBody = document.querySelector('#unit-table tbody');
  var devRootRow = $('dev-root-row');
  var devRootSize = $('dev-root-size');
  var currentUnitFrom = 'm';

  Object.keys(UNITS).forEach(function (k) {
    var opt = document.createElement('option');
    opt.value = k;
    opt.textContent = UNITS[k].name;
    unitTypeEl.appendChild(opt);
  });
  unitTypeEl.value = 'length';

  function buildFromOptions(type) {
    var data = UNITS[type];
    var keys = Object.keys(data.items);
    unitFromEl.innerHTML = '';
    keys.forEach(function (k) {
      var opt = document.createElement('option');
      opt.value = k;
      opt.textContent = data.items[k].label;
      unitFromEl.appendChild(opt);
    });
    if (keys.indexOf(currentUnitFrom) >= 0) {
      unitFromEl.value = currentUnitFrom;
    } else {
      var midIdx = Math.min(2, keys.length - 1);
      unitFromEl.value = keys[midIdx];
      currentUnitFrom = keys[midIdx];
    }
    devRootRow.hidden = data.special !== 'dev';
  }

  function getDevFactors() {
    var root = parseFloat(devRootSize.value) || 16;
    if (root <= 0) root = 16;
    return {
      px: '1',
      pt: '1.3333333333333333',
      pc: '16',
      in: '96',
      cm: '37.79527559055118',
      mm: '3.779527559055118',
      rem: String(root),
      em: String(root)
    };
  }

  function convertToBase(type, unit, valueStr) {
    var data = UNITS[type];
    var B = Big || function(v){ return { toNumber: function(){ return Number(v); }, toString: function(){ return String(v); }, plus: function(o){ return B(Number(v) + Number(o)); }, minus: function(o){ return B(Number(v) - Number(o)); }, times: function(o){ return B(Number(v) * Number(o)); }, div: function(o){ return B(Number(v) / Number(o)); } }; };
    var v = new B(valueStr);
    
    if (data.special === 'temperature') {
      var f = v.toNumber();
      if (unit === 'F') return new B((f - 32) * 5 / 9);
      if (unit === 'K') return new B(f - 273.15);
      return v;
    }
    if (data.special === 'dev') {
      var factors = getDevFactors();
      return v.times(new B(factors[unit]));
    }
    return v.times(new B(data.items[unit].f));
  }

  function convertFromBase(type, unit, baseVal) {
    var data = UNITS[type];
    var B = Big || function(v){ return { toNumber: function(){ return Number(v); }, toString: function(){ return String(v); }, plus: function(o){ return B(Number(v) + Number(o)); }, minus: function(o){ return B(Number(v) - Number(o)); }, times: function(o){ return B(Number(v) * Number(o)); }, div: function(o){ return B(Number(v) / Number(o)); } }; };
    
    if (data.special === 'temperature') {
      var f = baseVal.toNumber();
      if (unit === 'F') return new B(f * 9 / 5 + 32);
      if (unit === 'K') return new B(f + 273.15);
      return baseVal;
    }
    if (data.special === 'dev') {
      var factors = getDevFactors();
      return baseVal.div(new B(factors[unit]));
    }
    return baseVal.div(new B(data.items[unit].f));
  }

  function renderUnitTable() {
    var type = unitTypeEl.value;
    var data = UNITS[type];
    var fromUnit = unitFromEl.value;
    currentUnitFrom = fromUnit;
    
    var inputVal = unitInputEl.value.trim() || '0';
    
    var baseVal;
    try {
      baseVal = convertToBase(type, fromUnit, inputVal);
    } catch(e) {
      baseVal = convertToBase(type, fromUnit, '0');
    }
    
    var keys = Object.keys(data.items);
    unitTableBody.innerHTML = '';
    keys.forEach(function (k) {
      var val = convertFromBase(type, k, baseVal);
      var displayVal;
      if (val.toString().length > 20 || Math.abs(val.toNumber()) > 1e15 || (Math.abs(val.toNumber()) < 1e-6 && Math.abs(val.toNumber()) > 0)) {
         displayVal = val.toNumber().toExponential(6);
      } else {
         displayVal = val.toString();
         if (displayVal.indexOf('.') > -1) {
           displayVal = displayVal.replace(/0+$/, '').replace(/\.$/, '');
         }
      }
      
      var tr = document.createElement('tr');
      if (k === fromUnit) tr.className = 'active';
      tr.innerHTML =
        '<td>' + esc(data.items[k].label) + '</td>' +
        '<td>' + esc(displayVal) + '</td>' +
        '<td><button class="un-copy-icon" data-copy-val="' + esc(displayVal) + '" type="button" title="复制">📋</button></td>';
      tr.addEventListener('click', function (e) {
        if (e.target.closest('.un-copy-icon')) return;
        currentUnitFrom = k;
        buildFromOptions(type);
        renderUnitTable();
      });
      unitTableBody.appendChild(tr);
    });

    unitTableBody.querySelectorAll('[data-copy-val]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        copyText(btn.dataset.copyVal);
      });
    });
  }

  unitTypeEl.addEventListener('change', function () {
    buildFromOptions(unitTypeEl.value);
    renderUnitTable();
  });
  unitFromEl.addEventListener('change', function () {
    currentUnitFrom = unitFromEl.value;
    renderUnitTable();
  });
  unitInputEl.addEventListener('input', renderUnitTable);
  devRootSize.addEventListener('input', renderUnitTable);

  buildFromOptions('length');
  renderUnitTable();

  /* ================= 3. 中文数字 ================= */
  var CN_DIGITS_LOWER = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var CN_DIGITS_UPPER = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  var CN_UNITS_LOWER = ['', '十', '百', '千'];
  var CN_UNITS_UPPER = ['', '拾', '佰', '仟'];

  function numberToChinese(num, format) {
    if (format === 'money') return moneyToChinese(num);

    var isUpper = format === 'upper';
    var digits = isUpper ? CN_DIGITS_UPPER : CN_DIGITS_LOWER;
    var units = isUpper ? CN_UNITS_UPPER : CN_UNITS_LOWER;

    if (num === 0) return digits[0];
    if (num < 0) return '负' + numberToChinese(-num, format);

    var result = '';

    if (num >= 1e8) {
      var yi = Math.floor(num / 1e8);
      result += numberToChinese(yi, format) + '亿';
      num = num % 1e8;
      if (num > 0 && num < 1e7) result += digits[0];
    }
    if (num >= 1e4) {
      var wan = Math.floor(num / 1e4);
      result += numberToChinese(wan, format) + '万';
      num = num % 1e4;
      if (num > 0 && num < 1000) result += digits[0];
    }
    if (num >= 1000) {
      result += digits[Math.floor(num / 1000)] + units[3];
      num = num % 1000;
      if (num > 0 && num < 100) result += digits[0];
    }
    if (num >= 100) {
      result += digits[Math.floor(num / 100)] + units[2];
      num = num % 100;
      if (num > 0 && num < 10) result += digits[0];
    }
    if (num >= 10) {
      result += digits[Math.floor(num / 10)] + units[1];
      num = num % 10;
    }
    if (num > 0) {
      result += digits[num];
    }

    if (!isUpper) {
      result = result.replace(/^一十/, '十');
    }
    return result;
  }

  function moneyToChinese(num) {
    if (num === 0) return '零元整';
    if (num < 0) return '负' + moneyToChinese(-num);

    var digits = CN_DIGITS_UPPER;
    var totalFen = Math.round(num * 100);
    var yuan = Math.floor(totalFen / 100);
    var fen = totalFen % 100;
    var jiao = Math.floor(fen / 10);
    var f2 = fen % 10;

    var result = '';
    if (yuan > 0) {
      result = numberToChinese(yuan, 'upper') + '元';
    }

    if (jiao > 0) {
      result += digits[jiao] + '角';
      if (f2 > 0) result += digits[f2] + '分';
    } else if (f2 > 0) {
      if (yuan > 0) result += '零';
      result += digits[f2] + '分';
    } else if (yuan > 0) {
      result += '整';
    } else {
      result = '零元整';
    }
    return result;
  }

  function parseGroup(s) {
    var digitMap = { '零': 0, '〇': 0, '一': 1, '壹': 1, '二': 2, '两': 2, '贰': 2, '三': 3, '叁': 3, '四': 4, '肆': 4, '五': 5, '伍': 5, '六': 6, '陆': 6, '七': 7, '柒': 7, '八': 8, '捌': 8, '九': 9, '玖': 9 };
    var smallUnits = { '十': 10, '拾': 10, '百': 100, '佰': 100, '千': 1000, '仟': 1000 };
    var total = 0, num = 0, hasDigit = false;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (digitMap[c] !== undefined) { num = digitMap[c]; hasDigit = true; }
      else if (smallUnits[c] !== undefined) {
        if (num === 0 && !hasDigit) num = 1;
        total += num * smallUnits[c];
        num = 0; hasDigit = false;
      }
    }
    total += num;
    return total;
  }

  function chineseToNumber(cn) {
    cn = String(cn).trim();
    if (!cn) return null;
    var intPart = cn, decPart = '';
    var dotIdx = cn.indexOf('点');
    if (dotIdx >= 0) { intPart = cn.substring(0, dotIdx); decPart = cn.substring(dotIdx + 1); }
    var digitMap = { '零': 0, '〇': 0, '一': 1, '壹': 1, '二': 2, '两': 2, '贰': 2, '三': 3, '叁': 3, '四': 4, '肆': 4, '五': 5, '伍': 5, '六': 6, '陆': 6, '七': 7, '柒': 7, '八': 8, '捌': 8, '九': 9, '玖': 9 };
    var result = 0, remaining = intPart;
    var idx = remaining.indexOf('亿');
    while (idx >= 0) {
      var pre = remaining.substring(0, idx);
      result = (result + parseGroup(pre)) * 1e8;
      remaining = remaining.substring(idx + 1);
      idx = remaining.indexOf('亿');
    }
    idx = remaining.indexOf('万');
    while (idx >= 0) {
      var preW = remaining.substring(0, idx);
      result += parseGroup(preW) * 1e4;
      remaining = remaining.substring(idx + 1);
      idx = remaining.indexOf('万');
    }
    result += parseGroup(remaining);
    if (decPart) {
      var dec = 0, mul = 0.1;
      for (var i = 0; i < decPart.length; i++) {
        var c = decPart[i];
        if (digitMap[c] !== undefined) { dec += digitMap[c] * mul; mul /= 10; }
      }
      result += dec;
    }
    return result;
  }

  document.querySelectorAll('.un-cn-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.un-cn-tab').forEach(function (t) { t.classList.remove('active'); });
      document.querySelectorAll('.un-cn-panel').forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      var panel = document.querySelector('.un-cn-panel[data-panel="' + tab.dataset.tab + '"]');
      if (panel) panel.classList.add('active');
    });
  });

  function updateCnNum() {
    var num = parseFloat($('cn-num-input').value);
    var format = (document.querySelector('input[name="cn-format"]:checked') || {}).value || 'lower';
    var out = $('cn-num-result');
    if (isNaN(num)) { out.textContent = ''; return; }
    try { out.textContent = numberToChinese(num, format); }
    catch (e) { out.textContent = '转换失败'; }
  }
  $('cn-num-input').addEventListener('input', updateCnNum);
  document.querySelectorAll('input[name="cn-format"]').forEach(function (r) {
    r.addEventListener('change', updateCnNum);
  });
  updateCnNum();

  function updateCnStr() {
    var str = $('cn-str-input').value;
    var out = $('cn-str-result');
    if (!str.trim()) { out.textContent = ''; return; }
    try {
      var num = chineseToNumber(str);
      if (num === null || isNaN(num)) out.textContent = '❌ 无法解析';
      else out.textContent = fmt(num);
    } catch (e) { out.textContent = '❌ 解析失败'; }
  }
  $('cn-str-input').addEventListener('input', updateCnStr);
  updateCnStr();

  /* ================= 4. 罗马数字 ================= */
  var romanNumEl = $('roman-num');
  var romanStrEl = $('roman-str');
  var romanDetail = $('roman-detail');

  var ROMAN_MAP = [
    { sym: 'M', val: 1000 }, { sym: 'CM', val: 900 }, { sym: 'D', val: 500 }, { sym: 'CD', val: 400 },
    { sym: 'C', val: 100 }, { sym: 'XC', val: 90 }, { sym: 'L', val: 50 }, { sym: 'XL', val: 40 },
    { sym: 'X', val: 10 }, { sym: 'IX', val: 9 }, { sym: 'V', val: 5 }, { sym: 'IV', val: 4 }, { sym: 'I', val: 1 }
  ];

  function toRoman(num) {
    if (num <= 0 || num >= 4000) return '';
    var result = '';
    for (var i = 0; i < ROMAN_MAP.length; i++) {
      while (num >= ROMAN_MAP[i].val) {
        result += ROMAN_MAP[i].sym;
        num -= ROMAN_MAP[i].val;
      }
    }
    return result;
  }

  function fromRoman(str) {
    str = String(str).trim().toUpperCase();
    if (!str) return 0;
    if (!/^[IVXLCDM]+$/.test(str)) return null;
    var valMap = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    var result = 0;
    for (var i = 0; i < str.length; i++) {
      var cur = valMap[str[i]];
      var next = i + 1 < str.length ? valMap[str[i + 1]] : 0;
      if (cur < next) result -= cur;
      else result += cur;
    }
    return result;
  }

  function updateRomanFromNum() {
    var num = parseInt(romanNumEl.value, 10);
    if (isNaN(num)) { romanStrEl.value = ''; romanDetail.innerHTML = ''; return; }
    if (num < 1 || num > 3999) {
      romanStrEl.value = '';
      romanDetail.innerHTML = '<span style="color:var(--un-strong);">❌ 罗马数字仅支持 1-3999</span>';
      return;
    }
    var r = toRoman(num);
    romanStrEl.value = r;
    romanDetail.innerHTML = '解析：' + num + ' = <b>' + r + '</b>';
  }

  function updateRomanFromStr() {
    var str = romanStrEl.value;
    var num = fromRoman(str);
    if (num === null) { romanDetail.innerHTML = '<span style="color:var(--un-strong);">❌ 包含非法字符</span>'; return; }
    if (num === 0) { romanDetail.innerHTML = ''; romanNumEl.value = ''; return; }
    if (num > 3999) { romanDetail.innerHTML = '<span style="color:var(--un-strong);">⚠️ 超出范围</span>'; return; }
    romanNumEl.value = num;
    var parts = [], remaining = num;
    for (var i = 0; i < ROMAN_MAP.length; i++) {
      var count = 0;
      while (remaining >= ROMAN_MAP[i].val) {
        remaining -= ROMAN_MAP[i].val; count++;
      }
      if (count > 0) parts.push(ROMAN_MAP[i].sym + '×' + count);
    }
    romanDetail.innerHTML = '解析：<b>' + str.toUpperCase() + '</b> = ' + num +
      '<br><span style="font-size:.8rem;color:var(--un-text-muted);">' + parts.join(' + ') + '</span>';
  }

  romanNumEl.addEventListener('input', updateRomanFromNum);
  romanStrEl.addEventListener('input', updateRomanFromStr);
  $('roman-swap').addEventListener('click', function () {
    if (!isNaN(parseInt(romanNumEl.value, 10))) {
      romanStrEl.focus(); romanStrEl.select();
    } else {
      romanNumEl.focus(); romanNumEl.select();
    }
  });
  updateRomanFromNum();

  /* ================= 5. 字符编码 ================= */
  var charInputEl = $('char-input');
  var charListEl = $('char-list');

  function showCharInfo(input) {
    input = String(input || '').trim();
    charListEl.innerHTML = '';
    if (!input) return;

    var codePoint = null, char = null;
    if (/^U\+[0-9a-fA-F]{1,6}$/.test(input)) codePoint = parseInt(input.slice(2), 16);
    else if (/^0x[0-9a-fA-F]{1,6}$/i.test(input)) codePoint = parseInt(input.slice(2), 16);
    else if (/^\d+$/.test(input) && input.length >= 2) codePoint = parseInt(input, 10);
    else if (/^[0-9a-fA-F]{4,6}$/.test(input) && /[a-fA-F]/.test(input)) codePoint = parseInt(input, 16);
    else { char = input; codePoint = char.codePointAt(0); }

    if (codePoint !== null && (isNaN(codePoint) || codePoint < 0 || codePoint > 0x10FFFF)) {
      charListEl.innerHTML = '<div class="un-char-row"><span class="un-char-value">❌ 码点超出有效范围</span></div>';
      return;
    }
    if (!char && codePoint !== null) {
      try { char = String.fromCodePoint(codePoint); }
      catch (e) { charListEl.innerHTML = '<div class="un-char-row"><span class="un-char-value">❌ 无法转换</span></div>'; return; }
    }

    var utf8Bytes = [];
    try {
      var bytes = new TextEncoder().encode(char);
      for (var i = 0; i < bytes.length; i++) utf8Bytes.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
    } catch (e) {}

    var urlEncoded = '';
    try { urlEncoded = encodeURIComponent(char); } catch (e) { urlEncoded = '—'; }

    var rows = [
      { label: '字符', value: char, highlight: true },
      { label: 'Unicode', value: 'U+' + codePoint.toString(16).toUpperCase().padStart(4, '0') },
      { label: '十进制', value: String(codePoint) },
      { label: '十六进制', value: '0x' + codePoint.toString(16).toUpperCase() },
      { label: '八进制', value: '0o' + codePoint.toString(8) },
      { label: '二进制', value: '0b' + codePoint.toString(2) },
      { label: 'UTF-8', value: utf8Bytes.length ? utf8Bytes.join(' ') + '（' + utf8Bytes.length + ' 字节）' : '—' },
      { label: 'HTML', value: '&#' + codePoint + ';' },
      { label: 'URL', value: urlEncoded }
    ];

    rows.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'un-char-row';
      row.innerHTML = '<span class="un-char-label">' + esc(r.label) + '</span>' +
        '<span class="un-char-value' + (r.highlight ? ' highlight' : '') + '">' + esc(r.value) + '</span>' +
        '<button class="un-copy-icon" data-copy-val="' + esc(r.value) + '" type="button">📋</button>';
      charListEl.appendChild(row);
    });

    charListEl.querySelectorAll('[data-copy-val]').forEach(function (btn) {
      btn.addEventListener('click', function () { copyText(btn.dataset.copyVal); });
    });
  }
  charInputEl.addEventListener('input', function () { showCharInfo(charInputEl.value); });
  showCharInfo('A');

  /* ================= 6. 颜色格式 ================= */
  var colorInputEl = $('color-input');
  var colorSwatchEl = $('color-swatch');
  var colorHexBigEl = $('color-hex-big');
  var colorListEl = $('color-list');

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100;
    var r, g, b;
    if (s === 0) r = g = b = l;
    else {
      var hue2rgb = function (p, q, t) {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1 / 3);
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
  }
  function parseColor(input) {
    input = String(input || '').trim();
    if (!input) return null;
    var m = input.match(/^#?([0-9a-fA-F]{3})$/);
    if (m) {
      var h = m[1];
      return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16) };
    }
    m = input.match(/^#?([0-9a-fA-F]{6})$/);
    if (m) {
      var h6 = m[1];
      return { r: parseInt(h6.slice(0, 2), 16), g: parseInt(h6.slice(2, 4), 16), b: parseInt(h6.slice(4, 6), 16) };
    }
    m = input.match(/^rgba?\s*\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/i);
    if (m) return { r: clamp(+m[1], 0, 255), g: clamp(+m[2], 0, 255), b: clamp(+m[3], 0, 255) };
    m = input.match(/^(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})$/);
    if (m) return { r: clamp(+m[1], 0, 255), g: clamp(+m[2], 0, 255), b: clamp(+m[3], 0, 255) };
    m = input.match(/^hsla?\s*\(\s*([\d.]+)\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%/i);
    if (m) return hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    return null;
  }

  function updateColor() {
    var rgb = parseColor(colorInputEl.value);
    colorListEl.innerHTML = '';
    if (!rgb) {
      colorSwatchEl.style.background = 'transparent';
      colorHexBigEl.textContent = '—';
      colorListEl.innerHTML = '<div class="un-color-row"><span class="un-color-value" style="color:var(--un-strong);">❌ 无法识别</span></div>';
      return;
    }
    var r = rgb.r, g = rgb.g, b = rgb.b;
    var hex = '#' + [r, g, b].map(function (v) { return v.toString(16).toUpperCase().padStart(2, '0'); }).join('');
    var hsl = rgbToHsl(r, g, b);
    colorSwatchEl.style.background = hex;
    colorHexBigEl.textContent = hex;
    var rows = [
      { label: 'HEX', value: hex },
      { label: 'RGB', value: 'rgb(' + r + ', ' + g + ', ' + b + ')' },
      { label: 'HSL', value: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)' }
    ];
    rows.forEach(function (row) {
      var el = document.createElement('div');
      el.className = 'un-color-row';
      el.innerHTML = '<span class="un-color-label">' + esc(row.label) + '</span>' +
        '<span class="un-color-value">' + esc(row.value) + '</span>' +
        '<button class="un-copy-icon" data-copy-val="' + esc(row.value) + '" type="button">📋</button>';
      colorListEl.appendChild(el);
    });
    colorListEl.querySelectorAll('[data-copy-val]').forEach(function (btn) {
      btn.addEventListener('click', function () { copyText(btn.dataset.copyVal); });
    });
  }
  colorInputEl.addEventListener('input', updateColor);
  updateColor();

  /* ================= 7. URL 解析与重构（uri-js） ================= */
  var urlInput = $('url-input');
  var urlPartsTable = $('url-parts-table');
  var urlQueryTable = $('url-query-table');
  var urlOutput = $('url-output');
  var urlParams = [];

  function renderUrl() {
    var urlStr = urlInput.value.trim();
    if (!urlStr) return;
    
    if (URI && typeof URI.parse === 'function') {
      try {
        var parsed = URI.parse(urlStr);
        var scheme = parsed.scheme || '';
        var userinfo = parsed.userinfo || '';
        var host = parsed.host || '';
        var port = parsed.port || '';
        var path = parsed.path || '';
        var query = parsed.query || '';
        var fragment = parsed.fragment || '';

        var html = '';
        html += '<tr><td>协议</td><td><input class="un-url-part" data-part="scheme" value="' + esc(scheme) + '"></td></tr>';
        html += '<tr><td>用户信息</td><td><input class="un-url-part" data-part="userinfo" value="' + esc(userinfo) + '"></td></tr>';
        html += '<tr><td>主机</td><td><input class="un-url-part" data-part="host" value="' + esc(host) + '"></td></tr>';
        html += '<tr><td>端口</td><td><input class="un-url-part" data-part="port" value="' + esc(port) + '"></td></tr>';
        html += '<tr><td>路径</td><td><input class="un-url-part" data-part="path" value="' + esc(path) + '"></td></tr>';
        html += '<tr><td>锚点</td><td><input class="un-url-part" data-part="fragment" value="' + esc(fragment) + '"></td></tr>';
        urlPartsTable.innerHTML = html;

        urlParams = [];
        if (query) {
          query.split('&').forEach(function (kv) {
            if (!kv) return;
            var eq = kv.indexOf('=');
            if (eq > -1) urlParams.push({ k: decodeURIComponent(kv.slice(0, eq)), v: decodeURIComponent(kv.slice(eq + 1)) });
            else urlParams.push({ k: decodeURIComponent(kv), v: '' });
          });
        }
        renderQueryTable();
        rebuildUrl();
      } catch(e) {
        urlPartsTable.innerHTML = '<tr><td colspan="2" style="color:var(--un-strong);">❌ URL 格式错误或不完整</td></tr>';
        urlQueryTable.innerHTML = '';
        urlOutput.value = '';
      }
    } else {
      // 原生降级
      try {
        var u = new URL(urlStr);
        urlPartsTable.innerHTML = '<tr><td>协议</td><td><input class="un-url-part" readonly value="' + esc(u.protocol.replace(':','')) + '"></td></tr>' +
          '<tr><td>主机</td><td><input class="un-url-part" readonly value="' + esc(u.hostname) + '"></td></tr>' +
          '<tr><td>端口</td><td><input class="un-url-part" readonly value="' + esc(u.port) + '"></td></tr>' +
          '<tr><td>路径</td><td><input class="un-url-part" readonly value="' + esc(u.pathname) + '"></td></tr>' +
          '<tr><td>查询</td><td><input class="un-url-part" readonly value="' + esc(u.search) + '"></td></tr>' +
          '<tr><td>锚点</td><td><input class="un-url-part" readonly value="' + esc(u.hash) + '"></td></tr>';
        urlQueryTable.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--un-text-faint);">仅 uri-js 支持动态重构</td></tr>';
        urlOutput.value = urlStr;
      } catch(e) {
        urlPartsTable.innerHTML = '<tr><td colspan="2" style="color:var(--un-strong);">❌ 无法解析该 URL</td></tr>';
        urlQueryTable.innerHTML = '';
        urlOutput.value = '';
      }
    }
  }

  function renderQueryTable() {
    var html = '';
    urlParams.forEach(function (p, idx) {
      html += '<tr>';
      html += '<td><input class="un-url-param-k" data-idx="' + idx + '" value="' + esc(p.k) + '"></td>';
      html += '<td><input class="un-url-param-v" data-idx="' + idx + '" value="' + esc(p.v) + '"></td>';
      html += '<td><button class="un-copy-icon un-url-param-del" data-idx="' + idx + '" type="button" title="删除">✕</button></td>';
      html += '</tr>';
    });
    urlQueryTable.innerHTML = html;
  }

  function rebuildUrl() {
    if (!URI || typeof URI.serialize !== 'function') return;
    var parts = {};
    urlPartsTable.querySelectorAll('.un-url-part').forEach(function (inp) {
      var val = inp.value.trim();
      if (val) parts[inp.dataset.part] = val;
      else delete parts[inp.dataset.part];
    });
    
    var q = urlParams.map(function (p) {
      if (p.k && p.v) return encodeURIComponent(p.k) + '=' + encodeURIComponent(p.v);
      if (p.k) return encodeURIComponent(p.k);
      return '';
    }).filter(Boolean).join('&');
    
    if (q) parts.query = q;
    else delete parts.query;
    
    try {
      urlOutput.value = URI.serialize(parts);
    } catch(e) {
      urlOutput.value = '❌ 无法构建 URL';
    }
  }

  urlInput.addEventListener('input', renderUrl);
  
  urlPartsTable.addEventListener('input', function (e) {
    if (e.target.classList.contains('un-url-part')) rebuildUrl();
  });
  
  urlQueryTable.addEventListener('input', function (e) {
    var target = e.target;
    if (target.classList.contains('un-url-param-k') || target.classList.contains('un-url-param-v')) {
      var idx = parseInt(target.dataset.idx, 10);
      if (target.classList.contains('un-url-param-k')) urlParams[idx].k = target.value;
      else urlParams[idx].v = target.value;
      rebuildUrl();
    }
  });

  urlQueryTable.addEventListener('click', function (e) {
    if (e.target.classList.contains('un-url-param-del')) {
      var idx = parseInt(e.target.dataset.idx, 10);
      urlParams.splice(idx, 1);
      renderQueryTable();
      rebuildUrl();
    }
  });

  $('url-add-param').addEventListener('click', function () {
    urlParams.push({ k: '', v: '' });
    renderQueryTable();
    rebuildUrl();
  });

  $('url-input').value = 'https://example.com:8080/path/to/page?name=test&id=123#section';
  renderUrl();

  /* ================= 8. Base64 / URI 编解码 ================= */
  var b64Input = $('b64-input');
  var b64Output = $('b64-output');
  var b64Mode = $('b64-mode');

  function updateB64() {
    var str = b64Input.value;
    var mode = b64Mode.value;
    try {
      if (mode === 'b64e') {
        b64Output.value = btoa(unescape(encodeURIComponent(str)));
      } else if (mode === 'b64d') {
        b64Output.value = decodeURIComponent(escape(atob(str)));
      } else if (mode === 'url-safe-e') {
        var base64 = btoa(unescape(encodeURIComponent(str)));
        b64Output.value = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      } else if (mode === 'url-safe-d') {
        var base64Url = str.replace(/-/g, '+').replace(/_/g, '/');
        while (base64Url.length % 4) base64Url += '=';
        b64Output.value = decodeURIComponent(escape(atob(base64Url)));
      } else if (mode === 'url-e') {
        b64Output.value = encodeURIComponent(str);
      } else if (mode === 'url-d') {
        b64Output.value = decodeURIComponent(str);
      }
    } catch (e) {
      b64Output.value = '❌ 转换失败，请检查输入格式';
    }
  }

  b64Input.addEventListener('input', updateB64);
  b64Mode.addEventListener('change', function() {
    if (b64Mode.value.endsWith('d')) {
      if (b64Input.placeholder.indexOf('输入文本') > -1) b64Input.placeholder = '输入编码后的字符串...';
    } else {
      b64Input.placeholder = '输入文本...';
    }
    updateB64();
  });

})();
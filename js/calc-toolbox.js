/* js/calc-toolbox.js - math.js + Decimal.js 增强版 */
(function () {
  'use strict';

  /* ================= 库检测 ================= */
  var math = window.math || null;
  var Dec  = window.Decimal || null;

  function toD(n) { return Dec ? new Dec(n) : n; }
  function toN(d) {
    if (Dec && d && typeof d.toNumber === 'function') return d.toNumber();
    return d;
  }

  /* ================= 工具函数 ================= */
  function $(id) { return document.getElementById(id); }
  function num(el) {
    if (!el) return 0;
    var v = parseFloat(el.value);
    return isNaN(v) ? 0 : v;
  }
  function fmt(n, digits) {
    if (!isFinite(n)) return '—';
    if (digits === undefined) digits = 2;
    var p = Math.pow(10, digits);
    var r = Math.round(n * p) / p;
    return r.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }
  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('ct-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  /* ================= 复制 ================= */
  function copyText(text) {
    if (!text) { showToast('没有可复制内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制到剪贴板');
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
      showToast('✅ 已复制到剪贴板');
    } catch (e) { showToast('❌ 复制失败'); }
  }

  /* ================= 1. 科学计算器（math.js 增强） ================= */
  function safeEval(expr) {
    if (math) {
      try {
        return math.evaluate(String(expr));
      } catch (e) {
        throw new Error(e.message || '表达式错误');
      }
    }
    // fallback：原实现
    var replaced = String(expr)
      .replace(/π/g, 'Math.PI')
      .replace(/\bpi\b/gi, 'Math.PI')
      .replace(/\bsqrt\b/gi, 'Math.sqrt')
      .replace(/\babs\b/gi, 'Math.abs')
      .replace(/\bsin\b/gi, 'Math.sin')
      .replace(/\bcos\b/gi, 'Math.cos')
      .replace(/\btan\b/gi, 'Math.tan')
      .replace(/\blog\b/gi, 'Math.log10')
      .replace(/\bln\b/gi, 'Math.log')
      .replace(/\bexp\b/gi, 'Math.exp')
      .replace(/\bfloor\b/gi, 'Math.floor')
      .replace(/\bceil\b/gi, 'Math.ceil')
      .replace(/\bround\b/gi, 'Math.round')
      .replace(/\bpow\b/gi, 'Math.pow')
      .replace(/\^/g, '**');
    var stripped = replaced.replace(/Math\.\w+/g, '').replace(/\bPI\b|\bE\b/g, '');
    if (!/^[\d\s+\-*/().,]*$/.test(stripped)) {
      throw new Error('表达式包含非法字符');
    }
    // eslint-disable-next-line no-new-func
    var fn = Function('"use strict";return (' + replaced + ')');
    return fn();
  }

  function calcExpr() {
    var expr = $('calc-expr').value.trim();
    var resEl = $('calc-res');
    if (!expr) { resEl.textContent = '= 0'; return; }
    try {
      var v = safeEval(expr);
      if (math) {
        if (typeof v === 'number') {
          resEl.textContent = '= ' + (isFinite(v) ? fmt(v, 10) : String(v));
        } else if (v && typeof v === 'object') {
          var formatted = math.format(v, { notation: 'auto', precision: 12, lowerExp: -6, upperExp: 12 });
          resEl.textContent = '= ' + formatted;
        } else {
          resEl.textContent = '= ' + String(v);
        }
      } else {
        if (typeof v !== 'number' || !isFinite(v)) {
          resEl.textContent = '= ' + String(v);
        } else {
          resEl.textContent = '= ' + fmt(v, 6);
        }
      }
    } catch (e) {
      resEl.textContent = '❌ ' + e.message;
    }
  }

  /* ================= 2. 统计（增强） ================= */
  function calcStat() {
    var str = $('stat-input').value;
    var arr = str.split(/[\s,，]+/).filter(Boolean).map(Number);
    var resEl = $('stat-res');
    if (arr.length === 0 || arr.some(isNaN)) {
      resEl.innerHTML = '<span style="color:#a8452a;">请输入有效数字</span>';
      return;
    }

    var n = arr.length;
    var sum = arr.reduce(function (a, b) { return a + b; }, 0);
    var mean = sum / n;
    var sorted = arr.slice().sort(function (a, b) { return a - b; });
    var median = n % 2 === 0
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      : sorted[Math.floor(n / 2)];
    var min = sorted[0], max = sorted[n - 1], range = max - min;

    var sampleVar = n > 1
      ? arr.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0) / (n - 1)
      : 0;
    var sampleStd = Math.sqrt(sampleVar);
    var popVar = n > 0
      ? arr.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0) / n
      : 0;
    var popStd = Math.sqrt(popVar);

    var freq = {};
    arr.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; });
    var maxFreq = 0;
    for (var k in freq) if (freq[k] > maxFreq) maxFreq = freq[k];
    var modes = [];
    if (maxFreq > 1) {
      for (var k2 in freq) if (freq[k2] === maxFreq) modes.push(k2);
    }
    var modeStr = modes.length ? modes.join(', ') : '无';

    function med(list) {
      var m = list.length;
      if (m === 0) return 0;
      var mid = Math.floor(m / 2);
      return m % 2 === 0 ? (list[mid - 1] + list[mid]) / 2 : list[mid];
    }
    var midIdx = Math.floor(n / 2);
    var lowerHalf = sorted.slice(0, midIdx);
    var upperHalf = n % 2 === 0 ? sorted.slice(midIdx) : sorted.slice(midIdx + 1);
    var q1 = med(lowerHalf), q3 = med(upperHalf);
    var iqr = q3 - q1;

    var geoMean = null, harmMean = null;
    if (arr.every(function (v) { return v > 0; })) {
      geoMean = Math.pow(arr.reduce(function (a, v) { return a * v; }, 1), 1 / n);
      harmMean = n / arr.reduce(function (a, v) { return a + 1 / v; }, 0);
    }

    var skewness = null, kurtosis = null;
    if (n > 2 && popStd > 0) {
      var m3 = arr.reduce(function (a, x) { return a + Math.pow(x - mean, 3); }, 0) / n;
      var m4 = arr.reduce(function (a, x) { return a + Math.pow(x - mean, 4); }, 0) / n;
      skewness = m3 / Math.pow(popStd, 3);
      kurtosis = m4 / Math.pow(popVar, 2) - 3;
    }

    var html = [
      '数量: <b>' + n + '</b> · 总和: <b>' + fmt(sum, 4) + '</b>',
      '均值: <b>' + fmt(mean, 4) + '</b> · 中位数: <b>' + fmt(median, 4) + '</b>',
      '众数: <b>' + escHtml(modeStr) + '</b>',
      '最小: ' + fmt(min, 4) + ' · 最大: ' + fmt(max, 4) + ' · 极差: ' + fmt(range, 4),
      '样本标准差: <b>' + fmt(sampleStd, 4) + '</b> · 方差: ' + fmt(sampleVar, 4),
      '总体标准差: ' + fmt(popStd, 4) + ' · 方差: ' + fmt(popVar, 4),
      'Q1: ' + fmt(q1, 4) + ' · Q3: ' + fmt(q3, 4) + ' · IQR: ' + fmt(iqr, 4)
    ];
    if (geoMean !== null) {
      html.push('几何平均: ' + fmt(geoMean, 4) + ' · 调和平均: ' + fmt(harmMean, 4));
    }
    if (skewness !== null) {
      html.push('偏度: ' + fmt(skewness, 3) + ' · 峰度: ' + fmt(kurtosis, 3));
    }
    resEl.innerHTML = html.join('<br>');
  }

  /* ================= 3. 进制转换（增强） ================= */
  function calcBase() {
    var raw = $('base-input').value.trim();
    var src = parseInt($('base-src').value, 10);
    var resEl = $('base-res');
    if (!raw) { resEl.innerHTML = '请输入数字'; return; }

    var dec;
    // math.js 支持 0b/0o/0x 前缀
    if (math && /^-?0[xXbBoO]/.test(raw)) {
      try { dec = math.evaluate(raw); }
      catch (e) { dec = NaN; }
    } else {
      dec = parseInt(raw, src);
    }
    if (isNaN(dec)) {
      resEl.innerHTML = '<span style="color:#a8452a;">无效输入（支持负数、0x/0b/0o 前缀）</span>';
      return;
    }

    // 处理负数
    var absDec = Math.abs(dec);
    var sign = dec < 0 ? '-' : '';

    resEl.innerHTML =
      '十进制: <b>' + dec + '</b><br>' +
      '二进制: <code>' + sign + absDec.toString(2) + '</code><br>' +
      '八进制: <code>' + sign + absDec.toString(8) + '</code><br>' +
      '十六进制: <code>' + sign + absDec.toString(16).toUpperCase() + '</code>';
  }

  /* ================= 4. GCD/LCM ================= */
  function calcGcd() {
    var a = Math.abs(parseInt($('gcd-a').value, 10));
    var b = Math.abs(parseInt($('gcd-b').value, 10));
    var resEl = $('gcd-res');
    if (!a || !b) { resEl.innerHTML = '请输入两个正整数'; return; }

    function gcd(x, y) { while (y) { var t = y; y = x % y; x = t; } return x; }
    var g = gcd(a, b);
    var l = a / g * b;
    resEl.innerHTML =
      '最大公约数 GCD(A, B): <b>' + g + '</b><br>' +
      '最小公倍数 LCM(A, B): <b>' + l + '</b>';
  }

  /* ================= 5. 质因数分解 ================= */
  function calcPrime() {
    var n = parseInt($('prime-input').value, 10);
    var resEl = $('prime-res');
    if (!n || n < 2 || n > 1e6) {
      resEl.innerHTML = '请输入 2 到 1,000,000 之间的整数';
      return;
    }
    var orig = n;
    var factors = [];
    var divisor = 2;
    while (n > 1 && divisor * divisor <= n) {
      while (n % divisor === 0) { factors.push(divisor); n /= divisor; }
      divisor++;
    }
    if (n > 1) factors.push(n);

    var grouped = {};
    factors.forEach(function (f) { grouped[f] = (grouped[f] || 0) + 1; });
    var expr = Object.keys(grouped).sort(function (a, b) { return +a - +b; })
      .map(function (f) { return +f + (grouped[f] > 1 ? '^' + grouped[f] : ''); })
      .join(' × ');

    var isPrime = factors.length === 1 && factors[0] === orig;
    var divisors = [];
    if (orig <= 100000) {
      for (var i = 1; i * i <= orig; i++) {
        if (orig % i === 0) {
          divisors.push(i);
          if (i !== orig / i) divisors.push(orig / i);
        }
      }
      divisors.sort(function (a, b) { return a - b; });
    }

    resEl.innerHTML =
      '<b>' + orig + '</b> = ' + escHtml(expr) + '<br>' +
      (isPrime ? '✅ 这是一个<b>质数</b>' : '共 ' + factors.length + ' 个质因数') +
      (divisors.length ? '<br>所有约数（' + divisors.length + ' 个）: ' +
        '<span style="font-size:.82rem;">' + divisors.join(', ') + '</span>' : '');
  }

  /* ================= 6. 矩阵运算（math.js） ================= */
  var matrixMode = 'add';
  function calcMatrix() {
    var resEl = $('mtx-res');
    if (!math) {
      resEl.innerHTML = '<span style="color:#a8452a;">需要 math.js 支持（math.js 未加载）</span>';
      return;
    }
    var aStr = $('mtx-a').value.trim();
    var bStr = $('mtx-b').value.trim();
    try {
      var A = math.evaluate(aStr);
      var B = math.evaluate(bStr);
      var result;
      switch (matrixMode) {
        case 'add':   result = math.add(A, B); break;
        case 'sub':   result = math.subtract(A, B); break;
        case 'mul':   result = math.multiply(A, B); break;
        case 'det':   result = math.det(A); break;
        case 'inv':   result = math.inv(A); break;
        case 'trans': result = math.transpose(A); break;
        default: throw new Error('未知操作');
      }
      var fmted = math.format(result, { notation: 'auto', precision: 8 });
      resEl.innerHTML = '<code style="font-size:.9rem;">' + escHtml(fmted) + '</code>';
    } catch (e) {
      resEl.innerHTML = '<span style="color:#a8452a;">❌ ' + escHtml(e.message) + '</span>';
    }
  }

  /* ================= 7. 方程求解（math.js） ================= */
  var eqMode = 'quad';
  function calcEquation() {
    var resEl = $('eq-res');
    if (eqMode === 'quad') {
      var a = num($('eq-a')), b = num($('eq-b')), c = num($('eq-c'));
      if (a === 0) {
        if (b === 0) {
          resEl.innerHTML = c === 0 ? '方程有无数解' : '方程无解';
        } else {
          resEl.innerHTML = '退化为一元一次方程：<br>x = <b>' + fmt(-c / b, 8) + '</b>';
        }
        return;
      }
      var delta = b * b - 4 * a * c;
      if (delta > 0) {
        var x1 = (-b + Math.sqrt(delta)) / (2 * a);
        var x2 = (-b - Math.sqrt(delta)) / (2 * a);
        resEl.innerHTML =
          '判别式 Δ = <b>' + fmt(delta, 6) + '</b> &gt; 0，两个不同实根<br>' +
          'x₁ = <b>' + fmt(x1, 8) + '</b><br>' +
          'x₂ = <b>' + fmt(x2, 8) + '</b>';
      } else if (delta === 0) {
        resEl.innerHTML = '判别式 Δ = 0，两个相同实根<br>x = <b>' + fmt(-b / (2 * a), 8) + '</b>';
      } else {
        var real = -b / (2 * a);
        var imag = Math.sqrt(-delta) / (2 * a);
        resEl.innerHTML =
          '判别式 Δ = <b>' + fmt(delta, 6) + '</b> &lt; 0，一对共轭复根<br>' +
          'x₁ = <b>' + fmt(real, 6) + ' + ' + fmt(imag, 6) + 'i</b><br>' +
          'x₂ = <b>' + fmt(real, 6) + ' − ' + fmt(imag, 6) + 'i</b>';
      }
    } else {
      // 二元一次方程组
      if (!math) {
        resEl.innerHTML = '<span style="color:#a8452a;">需要 math.js 支持</span>';
        return;
      }
      try {
        var e1 = $('eq-e1').value.trim();
        var e2 = $('eq-e2').value.trim();
        // 用有限差分法提取系数
        function parseEq(eq) {
          var parts = eq.split('=');
          if (parts.length !== 2) throw new Error('方程格式错误：缺少 =');
          var fExpr = '(' + parts[0] + ') - (' + parts[1] + ')';
          return math.compile(fExpr);
        }
        var c1 = parseEq(e1), c2 = parseEq(e2);
        var vars = ['x', 'y'];
        var A = [], bVec = [];
        [c1, c2].forEach(function (compiled) {
          var s0 = { x: 0, y: 0 };
          var cVal = compiled.evaluate(s0);
          var s1 = { x: 1, y: 0 };
          var s2 = { x: 0, y: 1 };
          var ax = compiled.evaluate(s1) - cVal;
          var ay = compiled.evaluate(s2) - cVal;
          A.push([ax, ay]);
          bVec.push(-cVal);
        });
        var sol = math.lusolve(A, bVec);
        var xs = toN(sol[0][0] || 0), ys = toN(sol[1][0] || 0);
        resEl.innerHTML =
          '系数矩阵：<code>' + escHtml(JSON.stringify(A)) + '</code><br>' +
          '常数向量：<code>' + escHtml(JSON.stringify(bVec)) + '</code><br><br>' +
          'x = <b>' + fmt(xs, 8) + '</b><br>' +
          'y = <b>' + fmt(ys, 8) + '</b>';
      } catch (e) {
        resEl.innerHTML = '<span style="color:#a8452a;">❌ ' + escHtml(e.message) + '</span>';
      }
    }
  }

  /* ================= 8. 函数绘图（math.js + Canvas） ================= */
  function plotFunction() {
    var resEl = $('plot-res') || document.createElement('div');
    if (!math) {
      alert('需要 math.js 支持（math.js 未加载）');
      return;
    }
    var exprStr = ($('plot-expr').value || '').trim();
    if (!exprStr) return;
    var xMin = parseFloat($('plot-xmin').value);
    var xMax = parseFloat($('plot-xmax').value);
    if (isNaN(xMin) || isNaN(xMax) || xMin >= xMax) return;

    var compiled;
    try {
      compiled = math.compile(exprStr);
    } catch (e) {
      alert('❌ 表达式错误：' + e.message);
      return;
    }

    var canvas = $('plot-canvas');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // 采样
    var samples = [];
    var N = 500;
    for (var i = 0; i <= N; i++) {
      var x = xMin + (xMax - xMin) * i / N;
      var y = null;
      try {
        var val = compiled.evaluate({ x: x });
        if (typeof val === 'number' && isFinite(val)) y = val;
      } catch (e) { /* ignore */ }
      samples.push({ x: x, y: y });
    }

    var validYs = samples.filter(function (s) { return s.y !== null; }).map(function (s) { return s.y; });
    if (validYs.length === 0) { alert('无有效数据点'); return; }
    var yMin = Math.min.apply(null, validYs);
    var yMax = Math.max.apply(null, validYs);
    yMin = Math.max(yMin, -1e5); yMax = Math.min(yMax, 1e5);
    if (yMax - yMin < 0.01) { yMin -= 1; yMax += 1; }

    var pad = 34;
    var plotW = W - pad * 2, plotH = H - pad * 2;

    function toX(x) { return pad + (x - xMin) / (xMax - xMin) * plotW; }
    function toY(y) { return pad + plotH - (y - yMin) / (yMax - yMin) * plotH; }

    var style = getComputedStyle(document.body);
    var textColor = style.getPropertyValue('--ct-text').trim() || '#3d3226';
    var borderColor = style.getPropertyValue('--ct-card-border').trim() || '#ddcfb3';
    var accentColor = style.getPropertyValue('--ct-accent').trim() || '#7ba05b';

    // 网格
    ctx.strokeStyle = borderColor;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1;
    for (var gi = 1; gi < 10; gi++) {
      var gx = pad + (gi / 10) * plotW;
      var gy = pad + (gi / 10) * plotH;
      ctx.beginPath(); ctx.moveTo(gx, pad); ctx.lineTo(gx, H - pad); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, gy); ctx.lineTo(W - pad, gy); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 坐标轴
    ctx.strokeStyle = textColor;
    ctx.lineWidth = 1.5;
    var axisY = toY(0);
    if (axisY >= pad && axisY <= H - pad) {
      ctx.beginPath(); ctx.moveTo(pad, axisY); ctx.lineTo(W - pad, axisY); ctx.stroke();
    }
    var axisX = toX(0);
    if (axisX >= pad && axisX <= W - pad) {
      ctx.beginPath(); ctx.moveTo(axisX, pad); ctx.lineTo(axisX, H - pad); ctx.stroke();
    }

    // 曲线
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    var started = false;
    for (var si = 0; si < samples.length; si++) {
      var s = samples[si];
      if (s.y === null) { started = false; continue; }
      var px = toX(s.x), py = toY(s.y);
      if (py < pad - 10 || py > H - pad + 10) { started = false; continue; }
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 坐标标签
    ctx.fillStyle = textColor;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(fmt(xMin, 2), pad, H - pad + 6);
    ctx.fillText(fmt(xMax, 2), W - pad, H - pad + 6);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(fmt(yMax, 2), pad - 4, pad);
    ctx.fillText(fmt(yMin, 2), pad - 4, H - pad);
  }

  /* ================= 9. 单位换算 ================= */
  var UNIT_FACTORS = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852 },
    mass: { kg: 1, g: 0.001, mg: 0.000001, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 },
    volume: { m3: 1, L: 0.001, mL: 0.000001, gal: 0.003785411784, qt: 0.000946352946, cup: 0.0002365882365, floz: 0.0000295735295625 },
    area: { m2: 1, km2: 1000000, cm2: 0.0001, ha: 10000, acre: 4046.8564224, ft2: 0.09290304 },
    time: { s: 1, min: 60, h: 3600, d: 86400, wk: 604800, yr: 31536000 },
    speed: { mps: 1, kph: 1 / 3.6, mph: 0.44704, knot: 0.514444 },
    data: { B: 1, KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024, TB: 1024 * 1024 * 1024 * 1024 }
  };
  var UNIT_LABELS = {
    length: { m: '米 (m)', km: '千米 (km)', cm: '厘米 (cm)', mm: '毫米 (mm)', mi: '英里 (mi)', yd: '码 (yd)', ft: '英尺 (ft)', 'in': '英寸 (in)', nmi: '海里 (nmi)' },
    mass: { kg: '千克 (kg)', g: '克 (g)', mg: '毫克 (mg)', t: '吨 (t)', lb: '磅 (lb)', oz: '盎司 (oz)', st: '英石 (st)' },
    temperature: { degC: '摄氏度 (°C)', degF: '华氏度 (°F)', K: '开尔文 (K)' },
    volume: { m3: '立方米 (m³)', L: '升 (L)', mL: '毫升 (mL)', gal: '加仑(美)', qt: '夸脱(美)', cup: '杯(美)', floz: '液盎司(美)' },
    area: { m2: '平方米 (m²)', km2: '平方千米', cm2: '平方厘米', ha: '公顷 (ha)', acre: '英亩', ft2: '平方英尺' },
    time: { s: '秒 (s)', min: '分钟 (min)', h: '小时 (h)', d: '天 (d)', wk: '周 (wk)', yr: '年 (365天)' },
    speed: { mps: '米/秒', kph: '千米/时', mph: '英里/时', knot: '节' },
    data: { B: '字节 (B)', KB: '千字节 (KB)', MB: '兆字节 (MB)', GB: '吉字节 (GB)', TB: '太字节 (TB)' }
  };

  function initUnitSelects() {
    var cat = $('unit-cat').value;
    var fromSel = $('unit-from'), toSel = $('unit-to');
    var labels = UNIT_LABELS[cat];
    if (!labels) return;
    fromSel.innerHTML = ''; toSel.innerHTML = '';
    var keys = Object.keys(labels);
    keys.forEach(function (k, idx) {
      var opt1 = new Option(labels[k], k);
      var opt2 = new Option(labels[k], k);
      fromSel.add(opt1);
      toSel.add(opt2);
      if (idx === 0) fromSel.value = k;
      if (idx === 1 || keys.length === 1) toSel.value = k;
    });
  }

  function convertTemp(val, from, to) {
    var K;
    if (from === 'degC') K = val + 273.15;
    else if (from === 'degF') K = (val - 32) * 5 / 9 + 273.15;
    else K = val;
    if (to === 'degC') return K - 273.15;
    if (to === 'degF') return (K - 273.15) * 9 / 5 + 32;
    return K;
  }

  function calcUnit() {
    var val = parseFloat($('unit-val').value);
    var from = $('unit-from').value;
    var to = $('unit-to').value;
    var cat = $('unit-cat').value;
    var resEl = $('unit-res');
    if (isNaN(val)) { resEl.innerHTML = '请输入数值'; return; }

    var result, fromLabel, toLabel;
    if (cat === 'temperature') {
      result = convertTemp(val, from, to);
      fromLabel = UNIT_LABELS.temperature[from];
      toLabel = UNIT_LABELS.temperature[to];
    } else {
      var factors = UNIT_FACTORS[cat];
      if (!factors || !factors[from] || !factors[to]) {
        resEl.innerHTML = '<span style="color:#a8452a;">❌ 不支持的单位</span>';
        return;
      }
      result = val * factors[from] / factors[to];
      fromLabel = UNIT_LABELS[cat][from];
      toLabel = UNIT_LABELS[cat][to];
    }
    resEl.innerHTML =
      fmt(val, 6) + ' ' + fromLabel + '<br>=' +
      '<b style="font-size:1.2rem;"> ' + fmt(result, 8) + '</b> ' + toLabel;
  }

  /* ================= 10. 排列组合 ================= */
  function calcCombination() {
    var n = parseInt($('cmb-n').value, 10);
    var r = parseInt($('cmb-r').value, 10);
    var resEl = $('cmb-res');
    if (isNaN(n) || isNaN(r) || n < 0 || r < 0 || r > n || n > 170) {
      resEl.innerHTML = '需要 0 ≤ r ≤ n ≤ 170';
      return;
    }
    function factorial(k) {
      var res = 1n;
      for (var i = 2n; i <= BigInt(k); i++) res *= i;
      return res;
    }
    function permut(a, b) {
      var res = 1n;
      var bigA = BigInt(a);
      for (var i = 0n; i < BigInt(b); i++) res *= (bigA - i);
      return res;
    }
    var P = permut(n, r);
    var C = r === 0 ? 1n : P / factorial(r);
    var F = factorial(n);
    var sfx = '';
    if (n >= 20) sfx = ' <span style="color:#a8452a;font-size:.75rem;">(大数)</span>';
    resEl.innerHTML =
      'P(' + n + ', ' + r + ') 排列 = <b>' + P.toLocaleString() + '</b>' + (r >= 20 ? sfx : '') + '<br>' +
      'C(' + n + ', ' + r + ') 组合 = <b>' + C.toLocaleString() + '</b>' + (r >= 20 ? sfx : '') + '<br>' +
      'n! = <b>' + F.toLocaleString() + '</b>' + sfx;
  }

  /* ================= 11. 随机数 ================= */
  function calcRandom() {
    var type = $('rnd-type').value;
    var count = parseInt($('rnd-count').value, 10) || 1;
    count = Math.max(1, Math.min(100, count));
    var min = parseFloat($('rnd-min').value) || 0;
    var max = parseFloat($('rnd-max').value) || 100;
    var resEl = $('rnd-res');

    function randSecure() {
      if (window.crypto && window.crypto.getRandomValues) {
        var buf = new Uint32Array(1);
        window.crypto.getRandomValues(buf);
        return buf[0] / 0xFFFFFFFF;
      }
      return Math.random();
    }

    if (type === 'uuid') {
      var uuids = [];
      for (var u = 0; u < count; u++) {
        var uuid;
        if (window.crypto && window.crypto.randomUUID) {
          uuid = window.crypto.randomUUID();
        } else {
          uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = (randSecure() * 16) | 0;
            var v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
          });
        }
        uuids.push(uuid);
      }
      resEl.innerHTML = uuids.map(function (u) { return '<code>' + u + '</code>'; }).join('<br>');
      return;
    }

    if (max < min) { var t = min; min = max; max = t; }

    var nums = [];
    for (var i = 0; i < count; i++) {
      if (type === 'int') {
        var range = max - min + 1;
        nums.push(Math.floor(randSecure() * range) + min);
      } else {
        nums.push((randSecure() * (max - min) + min).toFixed(2));
      }
    }
    resEl.innerHTML = nums.map(function (n) { return '<code>' + n + '</code>'; }).join(' · ');
  }

  /* ================= 12. 房贷（decimal.js 精算） ================= */
  var loanMode = 'benxi';
  function calcLoan() {
    var amount = num($('loan-amount')) * 10000;
    var rate = num($('loan-rate')) / 100 / 12;
    var months = parseInt($('loan-years').value, 10) * 12;
    var resEl = $('loan-res');
    if (!amount || !months) { resEl.innerHTML = '参数不能为空'; return; }
    if (rate < 0) { resEl.innerHTML = '年利率不能为负'; return; }

    if (loanMode === 'benxi') {
      var monthly;
      if (Dec) {
        try {
          var dA = toD(amount), dR = toD(rate), dM = toD(months);
          if (rate === 0) {
            monthly = toN(dA.div(dM));
          } else {
            var factor = dR.plus(1).pow(dM);
            monthly = toN(dA.times(dR).times(factor).div(factor.minus(1)));
          }
        } catch (e) {
          var factor2 = Math.pow(1 + rate, months);
          monthly = amount * rate * factor2 / (factor2 - 1);
        }
      } else {
        if (rate === 0) monthly = amount / months;
        else {
          var f = Math.pow(1 + rate, months);
          monthly = amount * rate * f / (f - 1);
        }
      }
      var total = monthly * months;
      var interest = total - amount;
      resEl.innerHTML =
        '每月月供: <b>' + fmt(monthly, 2) + '</b> 元<br>' +
        '总还款: ' + fmt(total, 2) + ' 元<br>' +
        '总利息: <b style="color:#a8452a;">' + fmt(interest, 2) + '</b> 元<br>' +
        '还款月数: ' + months + ' 期';
    } else {
      var principalPart = amount / months;
      var firstInterest = amount * rate;
      var firstPayment = principalPart + firstInterest;
      var lastPayment = principalPart + principalPart * rate;
      var totalInterest = rate > 0 ? amount * rate * (months + 1) / 2 : 0;
      var totalPay = amount + totalInterest;
      resEl.innerHTML =
        '首月还款: <b>' + fmt(firstPayment, 2) + '</b> 元<br>' +
        '末月还款: <b>' + fmt(lastPayment, 2) + '</b> 元<br>' +
        '每月递减: ' + fmt(principalPart * rate, 2) + ' 元<br>' +
        '总还款: ' + fmt(totalPay, 2) + ' 元<br>' +
        '总利息: <b style="color:#a8452a;">' + fmt(totalInterest, 2) + '</b> 元';
    }
  }

  /* ================= 13. 贷款对比 ================= */
  function calcCompare() {
    var amount = num($('cmp-amount')) * 10000;
    var rate = num($('cmp-rate')) / 100 / 12;
    var months = parseInt($('cmp-years').value, 10) * 12;
    var resEl = $('cmp-res');
    if (!amount || !months) { resEl.innerHTML = '参数无效'; return; }
    if (rate < 0) { resEl.innerHTML = '年利率不能为负'; return; }

    var benxiMonthly;
    if (rate === 0) benxiMonthly = amount / months;
    else {
      var factor = Math.pow(1 + rate, months);
      benxiMonthly = amount * rate * factor / (factor - 1);
    }
    var benxiTotal = benxiMonthly * months;
    var benxiInterest = benxiTotal - amount;

    var benjinPrincipal = amount / months;
    var benjinFirst = benjinPrincipal + amount * rate;
    var benjinTotal = amount + amount * rate * (months + 1) / 2;
    var benjinInterest = benjinTotal - amount;

    var diffInterest = benxiInterest - benjinInterest;
    var diffTotal = benxiTotal - benjinTotal;

    resEl.innerHTML = [
      '📊 <b>等额本息</b>',
      '月供（每月相同）: <b>' + fmt(benxiMonthly, 2) + '</b> 元',
      '总利息: <span style="color:#a8452a;font-weight:700;">' + fmt(benxiInterest, 2) + '</span> 元',
      '总还款: ' + fmt(benxiTotal, 2) + ' 元',
      '',
      '📉 <b>等额本金</b>',
      '首月月供: <b>' + fmt(benjinFirst, 2) + '</b> 元',
      '每月递减: ' + fmt(benjinPrincipal * rate, 2) + ' 元',
      '总利息: <span style="color:#7ba05b;font-weight:700;">' + fmt(benjinInterest, 2) + '</span> 元',
      '总还款: ' + fmt(benjinTotal, 2) + ' 元',
      '',
      '💡 <b>差异</b>',
      '等额本金比等额本息少付利息: <b style="color:#7ba05b;">' + fmt(diffInterest, 2) + '</b> 元',
      '但前期首月月供多付: <b>' + fmt(benjinFirst - benxiMonthly, 2) + '</b> 元'
    ].join('<br>');
  }

  /* ================= 14. 现值/未来值 ================= */
  var pvMode = 'fv';
  function calcPV() {
    var val = num($('pv-val'));
    var rate = num($('pv-rate')) / 100;
    var years = num($('pv-years'));
    var resEl = $('pv-res');
    if (!val || years <= 0) { resEl.innerHTML = '参数无效'; return; }
    if (rate <= -1) { resEl.innerHTML = '年利率需 > -100%'; return; }

    if (pvMode === 'fv') {
      var fv;
      if (Dec) {
        try { fv = toN(toD(val).times(toD(1 + rate).pow(years))); }
        catch (e) { fv = val * Math.pow(1 + rate, years); }
      } else { fv = val * Math.pow(1 + rate, years); }
      var gain = fv - val;
      resEl.innerHTML =
        '当前金额: ' + fmt(val, 2) + ' 元<br>' +
        '年利率: ' + fmt(rate * 100, 3) + '%<br>' +
        '年数: ' + years + ' 年<br><br>' +
        '未来值 FV = <b style="color:#7ba05b;font-size:1.15rem;">' + fmt(fv, 2) + '</b> 元<br>' +
        '增值: <b>' + fmt(gain, 2) + '</b> 元 (' + fmt((gain / val) * 100, 2) + '%)';
    } else {
      var pv;
      if (Dec) {
        try { pv = toN(toD(val).div(toD(1 + rate).pow(years))); }
        catch (e) { pv = val / Math.pow(1 + rate, years); }
      } else { pv = val / Math.pow(1 + rate, years); }
      resEl.innerHTML =
        '未来金额: ' + fmt(val, 2) + ' 元<br>' +
        '折现率: ' + fmt(rate * 100, 3) + '%<br>' +
        '年数: ' + years + ' 年<br><br>' +
        '现值 PV = <b style="color:#a8452a;font-size:1.15rem;">' + fmt(pv, 2) + '</b> 元<br>' +
        '（即今天存 ' + fmt(pv, 2) + ' 元，' + years + ' 年后可达 ' + fmt(val, 2) + ' 元）';
    }
  }

  /* ================= 15. 存款复利（decimal.js） ================= */
  function calcCI() {
    var P = num($('ci-p'));
    var r = num($('ci-r')) / 100;
    var t = num($('ci-t'));
    var m = parseInt($('ci-freq').value, 10) || 1;
    var resEl = $('ci-res');
    if (!P || !t || r < 0) { resEl.innerHTML = '参数不能为空'; return; }

    var A, interest, ear;
    if (Dec) {
      try {
        var dP = toD(P), dR = toD(r), dT = toD(t), dM = toD(m);
        var base = dR.div(dM).plus(1);
        A = toN(dP.times(base.pow(toN(dM.times(dT)))));
        interest = A - P;
        ear = toN(base.pow(toN(dM)).minus(1)) * 100;
      } catch (e) { A = null; }
    }
    if (A === null || A === undefined) {
      A = P * Math.pow(1 + r / m, m * t);
      interest = A - P;
      ear = (Math.pow(1 + r / m, m) - 1) * 100;
    }

    resEl.innerHTML =
      '最终本息合计: <b>' + fmt(A, 2) + '</b> 元<br>' +
      '获得利息: <b style="color:#a8452a;">' + fmt(interest, 2) + '</b> 元<br>' +
      '实际年化收益率 (EAR): <b>' + fmt(ear, 4) + '%</b>';
  }

  /* ================= 16. 基金定投（decimal.js） ================= */
  var dcaMode = 'end';
  function calcDCA() {
    var Pmt = num($('dca-m'));
    var r = num($('dca-r')) / 100 / 12;
    var n = num($('dca-y')) * 12;
    var resEl = $('dca-res');
    if (!Pmt || !n) { resEl.innerHTML = '参数不能为空'; return; }

    var FV;
    if (Dec) {
      try {
        if (r === 0) {
          FV = Pmt * n;
        } else {
          var dPmt = toD(Pmt), dR = toD(r), dN = toD(n);
          var factor = dR.plus(1).pow(dN).minus(1);
          FV = toN(dPmt.times(factor).div(dR));
          if (dcaMode === 'begin') FV = FV * (1 + r);
        }
      } catch (e) { FV = null; }
    }
    if (FV === null || FV === undefined) {
      if (r === 0) FV = Pmt * n;
      else {
        var factor2 = Math.pow(1 + r, n) - 1;
        FV = Pmt * factor2 / r;
        if (dcaMode === 'begin') FV *= (1 + r);
      }
    }
    var principal = Pmt * n;
    var interest = FV - principal;

    resEl.innerHTML =
      '累计投入本金: <b>' + fmt(principal, 2) + '</b> 元<br>' +
      '预计期末总资产: <b style="color:#7ba05b;">' + fmt(FV, 2) + '</b> 元<br>' +
      '预计总收益: <b style="color:#7ba05b;">' + fmt(interest, 2) + '</b> 元<br>' +
      '投入回报倍数: <b>' + fmt(FV / principal, 2) + '×</b>' +
      (dcaMode === 'begin' ? '<br><span style="color:#a8452a;font-size:.82rem;">（期初投入 = 月初扣款）</span>' : '');
  }

  /* ================= 17. 股票补仓 ================= */
  function calcStock() {
    var q1 = num($('st-qty1'));
    var c1 = num($('st-cost1'));
    var q2 = num($('st-qty2'));
    var c2 = num($('st-cost2'));
    var resEl = $('st-res');
    if (q1 + q2 === 0) { resEl.innerHTML = '总股数不能为 0'; return; }

    var totalCost = q1 * c1 + q2 * c2;
    var totalQty = q1 + q2;
    var newCost = totalCost / totalQty;

    resEl.innerHTML =
      '总投入成本: <b>' + fmt(totalCost, 2) + '</b> 元<br>' +
      '总持仓数量: ' + fmt(totalQty, 0) + ' 股<br>' +
      '补仓后摊薄成本价: <b style="color:#a8452a;">' + fmt(newCost, 3) + '</b> 元 / 股';
  }

  /* ================= 18. ROI ================= */
  function calcROI() {
    var cost = num($('roi-cost'));
    var val = num($('roi-value'));
    var resEl = $('roi-res');
    if (!cost) { resEl.innerHTML = '初始投入不能为 0'; return; }

    var profit = val - cost;
    var roi = (profit / cost) * 100;
    var color = roi >= 0 ? '#7ba05b' : '#a8452a';
    resEl.innerHTML =
      '净利润: <b style="color:' + color + ';">' + fmt(profit, 2) + '</b> 元<br>' +
      '投资回报率 (ROI): <b style="color:' + color + ';">' + fmt(roi, 2) + '%</b>';
  }

  /* ================= 19. CAGR（decimal.js） ================= */
  function calcCAGR() {
    var start = num($('cagr-start'));
    var end = num($('cagr-end'));
    var years = num($('cagr-years'));
    var resEl = $('cagr-res');
    if (!start || years <= 0) { resEl.innerHTML = '起始值需 > 0，年数需 > 0'; return; }
    if (end <= 0) { resEl.innerHTML = '终止值需 > 0'; return; }

    var cagr, growth, mult;
    if (Dec) {
      try {
        var ratio = toD(end).div(toD(start));
        cagr = toN(ratio.pow(toN(toD(1).div(toD(years)))).minus(1)) * 100;
        growth = toN(ratio.minus(1)) * 100;
        mult = toN(ratio);
      } catch (e) {
        cagr = (Math.pow(end / start, 1 / years) - 1) * 100;
        growth = (end / start - 1) * 100;
        mult = end / start;
      }
    } else {
      cagr = (Math.pow(end / start, 1 / years) - 1) * 100;
      growth = (end / start - 1) * 100;
      mult = end / start;
    }

    resEl.innerHTML =
      'CAGR (年复合增长率): <b style="color:#a8452a;font-size:1.1rem;">' + fmt(cagr, 4) + '%</b><br>' +
      '总增长率: ' + fmt(growth, 2) + '%<br>' +
      '最终倍数: <b>' + fmt(mult, 4) + '×</b>';
  }

  /* ================= 20. 个税 ================= */
  function calcTax() {
    var salary = num($('tax-salary'));
    var deduct = num($('tax-deduct'));
    var resEl = $('tax-res');
    if (!salary) { resEl.innerHTML = '请输入月薪'; return; }
    if (deduct < 0) deduct = 0;

    var taxable = salary - deduct - 5000;
    if (taxable <= 0) {
      resEl.innerHTML =
        '免税额度内<br>' +
        '实际到手工资: <b style="color:#7ba05b;">' + fmt(salary - deduct, 2) + '</b> 元';
      return;
    }

    var tax;
    if (taxable <= 3000) tax = taxable * 0.03;
    else if (taxable <= 12000) tax = taxable * 0.10 - 210;
    else if (taxable <= 25000) tax = taxable * 0.20 - 1410;
    else if (taxable <= 35000) tax = taxable * 0.25 - 2660;
    else if (taxable <= 55000) tax = taxable * 0.30 - 4410;
    else if (taxable <= 80000) tax = taxable * 0.35 - 7160;
    else tax = taxable * 0.45 - 15160;

    var net = salary - deduct - tax;
    var effectiveRate = tax / salary * 100;

    resEl.innerHTML =
      '应纳税所得额: ' + fmt(taxable, 2) + ' 元<br>' +
      '应缴个税: <b style="color:#a8452a;">' + fmt(tax, 2) + '</b> 元<br>' +
      '实际到手工资: <b style="color:#7ba05b;">' + fmt(net, 2) + '</b> 元<br>' +
      '实际税率: ' + fmt(effectiveRate, 2) + '%';
  }

  /* ================= 21. 折扣/满减 ================= */
  var discountMode = 'zhe';
  function calcDiscount() {
    var price = num($('ds-price'));
    var resEl = $('ds-res');
    if (!price || price < 0) { resEl.innerHTML = '请输入有效原价'; return; }

    var finalPrice, save, pct;

    if (discountMode === 'zhe') {
      var rate = num($('ds-rate'));
      if (!rate || rate <= 0 || rate > 10) {
        resEl.innerHTML = '折扣需在 0-10 之间（8.5 表示 8.5 折）';
        return;
      }
      finalPrice = price * (rate / 10);
      save = price - finalPrice;
      pct = (1 - rate / 10) * 100;

      resEl.innerHTML =
        '折后价格: <b>' + fmt(finalPrice, 2) + '</b> 元<br>' +
        '为您节省: <b style="color:#7ba05b;">' + fmt(save, 2) + '</b> 元<br>' +
        '相当于: <b>' + fmt(pct, 1) + '% OFF</b>';
    } else {
      var threshold = num($('ds-threshold'));
      var cut = num($('ds-cut'));
      if (!threshold || !cut || threshold <= 0) {
        resEl.innerHTML = '请输入有效的满减门槛与减免金额';
        return;
      }
      if (price >= threshold) {
        finalPrice = Math.max(0, price - cut);
        save = price - finalPrice;
      } else {
        finalPrice = price;
        save = 0;
      }
      resEl.innerHTML =
        '原价: ' + fmt(price, 2) + ' 元<br>' +
        '活动: 满 ' + fmt(threshold, 2) + ' 减 ' + fmt(cut, 2) + ' 元' +
        (save > 0 ? '<br>✅ 满足满减条件' : '<br>⚠️ 未满足满减门槛') +
        '<br>' +
        '实付金额: <b style="color:#a8452a;">' + fmt(finalPrice, 2) + '</b> 元<br>' +
        '为您节省: <b style="color:#7ba05b;">' + fmt(save, 2) + '</b> 元';
    }
  }

  /* ================= 22. 日期天数差 ================= */
  function calcDate() {
    var fromStr = $('date-from').value;
    var toStr = $('date-to').value;
    var resEl = $('date-res');
    if (!fromStr || !toStr) { resEl.innerHTML = '请选择两个日期'; return; }

    var d1 = new Date(fromStr + 'T00:00:00');
    var d2 = new Date(toStr + 'T00:00:00');
    if (isNaN(d1) || isNaN(d2)) { resEl.innerHTML = '日期格式错误'; return; }

    var ms = d2 - d1;
    var days = Math.round(ms / 86400000);
    var absDays = Math.abs(days);
    var weeks = absDays / 7;
    var months = absDays / 30.44;
    var years = absDays / 365.25;

    var start = new Date(Math.min(d1, d2));
    var end = new Date(Math.max(d1, d2));
    var workdays = 0;
    var cur = new Date(start);
    while (cur <= end) {
      var dow = cur.getDay();
      if (dow !== 0 && dow !== 6) workdays++;
      cur.setDate(cur.getDate() + 1);
    }
    var weekends = absDays + 1 - workdays;

    resEl.innerHTML =
      (days >= 0 ? '结束日期比开始日期晚 ' : '结束日期比开始日期早 ') +
      '<b style="color:#a8452a;">' + absDays + '</b> 天<br>' +
      '约 ' + fmt(weeks, 1) + ' 周 · ' + fmt(months, 1) + ' 个月 · ' + fmt(years, 2) + ' 年<br>' +
      '期间工作日: <b>' + workdays + '</b> 天 · 周末: ' + weekends + ' 天';
  }

  /* ================= 23. 日期推算 ================= */
  function calcDateAdd() {
    var fromStr = $('days-from').value;
    var days = parseInt($('days-count').value, 10);
    var mode = $('days-mode').value;
    var resEl = $('days-res');

    if (!fromStr) { resEl.innerHTML = '请选择起始日期'; return; }
    if (isNaN(days)) { resEl.innerHTML = '请输入天数'; return; }

    var d = new Date(fromStr + 'T00:00:00');
    if (isNaN(d)) { resEl.innerHTML = '日期格式错误'; return; }

    if (mode === 'workday') {
      var dir = days >= 0 ? 1 : -1;
      var remaining = Math.abs(days);
      var skipped = 0;
      while (remaining > 0) {
        d.setDate(d.getDate() + dir);
        var dow = d.getDay();
        if (dow !== 0 && dow !== 6) remaining--;
        else skipped++;
      }
    } else {
      d.setDate(d.getDate() + days);
    }

    var weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    var fmtDate = d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
    var wd = '星期' + weekdays[d.getDay()];

    resEl.innerHTML =
      '从 <b>' + fromStr + '</b> 起 ' + (days >= 0 ? '往后 ' : '往前 ') +
      Math.abs(days) + ' 个' + (mode === 'workday' ? '工作日' : '自然日') + '：<br>' +
      '<b style="font-size:1.15rem;color:#a8452a;">' + fmtDate + ' ' + wd + '</b>';
  }

  /* ================= 24. 分页 ================= */
  function calcPage() {
    var cur = parseInt($('pg-current').value, 10);
    var size = parseInt($('pg-size').value, 10);
    var resEl = $('pg-res');
    if (!cur || cur < 1 || !size || size < 1) {
      resEl.innerHTML = '页码和每页条数必须 > 0';
      return;
    }
    var offset = (cur - 1) * size;
    resEl.innerHTML =
      'OFFSET: <b>' + offset + '</b> · LIMIT: <b>' + size + '</b><br>' +
      'SQL 示例: <code>SELECT * FROM table LIMIT ' + size + ' OFFSET ' + offset + ';</code>';
  }

  /* ================= 25. BMI ================= */
  function calcBMI() {
    var h = parseFloat($('bmi-h').value);
    var w = parseFloat($('bmi-w').value);
    var resEl = $('bmi-res');
    if (!h || !w || h <= 0 || w <= 0) { resEl.innerHTML = '请输入有效的身高和体重'; return; }

    var bmi = w / Math.pow(h / 100, 2);
    var cat, color;
    if (bmi < 18.5) { cat = '偏瘦'; color = '#5b9bd5'; }
    else if (bmi < 24) { cat = '正常'; color = '#7ba05b'; }
    else if (bmi < 28) { cat = '超重'; color = '#e8a53d'; }
    else { cat = '肥胖'; color = '#e74c3c'; }

    var hM = h / 100;
    var minW = 18.5 * hM * hM;
    var maxW = 24 * hM * hM;
    var diff = 0;
    if (w < minW) diff = minW - w;
    else if (w > maxW) diff = w - maxW;

    resEl.innerHTML =
      'BMI = <b style="color:' + color + ';font-size:1.2rem;">' + bmi.toFixed(2) + '</b> ' +
      '<span style="color:' + color + ';font-weight:700;">（' + cat + '）</span><br>' +
      '健康体重范围: <b>' + minW.toFixed(1) + ' – ' + maxW.toFixed(1) + ' kg</b><br>' +
      (diff > 0 ? '建议' + (w < minW ? '增重 ' : '减重 ') + '<b>' + diff.toFixed(1) + '</b> kg<br>' : '') +
      '<span style="color:#a0947c;font-size:.82rem;">中国标准：18.5-24 正常 · 24-28 超重 · ≥28 肥胖</span>';
  }

  /* ================= 事件绑定 ================= */
  function bind(id, fn) {
    var el = $(id);
    if (el) el.addEventListener('click', fn);
  }

  bind('btn-calc', calcExpr);
  bind('btn-stat', calcStat);
  bind('btn-base', calcBase);
  bind('btn-gcd', calcGcd);
  bind('btn-prime', calcPrime);
  bind('btn-mtx', calcMatrix);
  bind('btn-eq', calcEquation);
  bind('btn-plot', plotFunction);
  bind('btn-unit', calcUnit);
  bind('btn-cmb', calcCombination);
  bind('btn-rnd', calcRandom);
  bind('btn-loan', calcLoan);
  bind('btn-cmp', calcCompare);
  bind('btn-pv', calcPV);
  bind('btn-ci', calcCI);
  bind('btn-dca', calcDCA);
  bind('btn-stock', calcStock);
  bind('btn-roi', calcROI);
  bind('btn-cagr', calcCAGR);
  bind('btn-tax', calcTax);
  bind('btn-discount', calcDiscount);
  bind('btn-date', calcDate);
  bind('btn-days', calcDateAdd);
  bind('btn-pg', calcPage);
  bind('btn-bmi', calcBMI);

  /* 回车快捷键 */
  var ENTER_MAP = {
    'calc-expr': 'btn-calc',
    'base-input': 'btn-base',
    'gcd-a': 'btn-gcd',
    'gcd-b': 'btn-gcd',
    'prime-input': 'btn-prime',
    'loan-amount': 'btn-loan',
    'loan-rate': 'btn-loan',
    'loan-years': 'btn-loan',
    'cmp-amount': 'btn-cmp',
    'cmp-rate': 'btn-cmp',
    'cmp-years': 'btn-cmp',
    'pv-val': 'btn-pv',
    'pv-rate': 'btn-pv',
    'pv-years': 'btn-pv',
    'ci-p': 'btn-ci',
    'ci-r': 'btn-ci',
    'ci-t': 'btn-ci',
    'dca-m': 'btn-dca',
    'dca-r': 'btn-dca',
    'dca-y': 'btn-dca',
    'st-qty1': 'btn-stock',
    'st-cost1': 'btn-stock',
    'st-qty2': 'btn-stock',
    'st-cost2': 'btn-stock',
    'roi-cost': 'btn-roi',
    'roi-value': 'btn-roi',
    'cagr-start': 'btn-cagr',
    'cagr-end': 'btn-cagr',
    'cagr-years': 'btn-cagr',
    'tax-salary': 'btn-tax',
    'tax-deduct': 'btn-tax',
    'ds-price': 'btn-discount',
    'ds-rate': 'btn-discount',
    'ds-threshold': 'btn-discount',
    'ds-cut': 'btn-discount',
    'pg-current': 'btn-pg',
    'pg-size': 'btn-pg',
    'days-count': 'btn-days',
    'bmi-h': 'btn-bmi',
    'bmi-w': 'btn-bmi',
    'cmb-n': 'btn-cmb',
    'cmb-r': 'btn-cmb',
    'eq-a': 'btn-eq',
    'eq-b': 'btn-eq',
    'eq-c': 'btn-eq',
    'eq-e1': 'btn-eq',
    'eq-e2': 'btn-eq',
    'unit-val': 'btn-unit',
    'rnd-min': 'btn-rnd',
    'rnd-max': 'btn-rnd',
    'rnd-count': 'btn-rnd',
    'plot-expr': 'btn-plot'
  };
  Object.keys(ENTER_MAP).forEach(function (inputId) {
    var el = $(inputId);
    if (!el) return;
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var btn = $(ENTER_MAP[inputId]);
        if (btn) btn.click();
      }
    });
  });

  /* 模式切换 */
  function bindModeSwitch(segId, callback) {
    var seg = $(segId);
    if (!seg) return;
    seg.addEventListener('click', function (e) {
      var btn = e.target.closest('.ct-mode-btn');
      if (!btn) return;
      Array.prototype.forEach.call(seg.children, function (b) {
        b.classList.toggle('active', b === btn);
      });
      callback(btn.dataset.mode);
    });
  }

  bindModeSwitch('loan-mode', function (mode) {
    loanMode = mode;
    calcLoan();
  });
  bindModeSwitch('dca-mode', function (mode) {
    dcaMode = mode;
    calcDCA();
  });
  bindModeSwitch('pv-mode', function (mode) {
    pvMode = mode;
    calcPV();
  });
  bindModeSwitch('mtx-mode', function (mode) {
    matrixMode = mode;
    var bRow = $('mtx-b-row');
    if (bRow) bRow.hidden = (mode === 'det' || mode === 'inv' || mode === 'trans');
    calcMatrix();
  });
  bindModeSwitch('eq-mode', function (mode) {
    eqMode = mode;
    var quadFields = $('eq-quad-fields');
    var linFields = $('eq-linear-fields');
    if (quadFields) quadFields.hidden = mode !== 'quad';
    if (linFields) linFields.hidden = mode !== 'linear';
    calcEquation();
  });
  bindModeSwitch('discount-mode', function (mode) {
    discountMode = mode;
    var zheRow = $('ds-row-zhe');
    var mjRow = $('ds-row-manjian');
    var mjRow2 = $('ds-row-manjian2');
    if (mode === 'zhe') {
      zheRow.hidden = false;
      mjRow.hidden = true;
      mjRow2.hidden = true;
    } else {
      zheRow.hidden = true;
      mjRow.hidden = false;
      mjRow2.hidden = false;
    }
    calcDiscount();
  });

  /* 随机数类型切换 */
  var rndType = $('rnd-type');
  if (rndType) {
    rndType.addEventListener('change', function () {
      var minRow = $('rnd-min-row'), maxRow = $('rnd-max-row');
      var hide = rndType.value === 'uuid';
      if (minRow) minRow.style.display = hide ? 'none' : '';
      if (maxRow) maxRow.style.display = hide ? 'none' : '';
    });
  }

  /* 单位类别切换 */
  var unitCat = $('unit-cat');
  if (unitCat) {
    unitCat.addEventListener('change', initUnitSelects);
  }

  /* 复制按钮 */
  document.querySelectorAll('.ct-copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var card = btn.closest('.ct-card');
      if (!card) return;
      var box = card.querySelector('.ct-result, .ct-result-box');
      if (!box) { showToast('没有可复制的内容'); return; }
      var text = box.innerText.replace(/^=\s*/, '').trim();
      if (!text) { showToast('暂无结果'); return; }
      copyText(text);
    });
  });

  /* 主题 */
  var themeKey = 'ct_theme';
  var currentTheme = 'light';
  function applyTheme() {
    document.body.classList.toggle('theme-dark', currentTheme === 'dark');
    var btn = $('btn-theme');
    if (btn) btn.textContent = currentTheme === 'dark' ? '☀️' : '🌙';
  }
  try { currentTheme = localStorage.getItem(themeKey) || 'light'; } catch (e) { /* ignore */ }
  applyTheme();
  var themeBtn = $('btn-theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      currentTheme = currentTheme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(themeKey, currentTheme); } catch (e) { /* ignore */ }
      applyTheme();
      plotFunction();
    });
  }

  /* 分类标签 */
  var currentCat = 'all';
  var currentSearch = '';

  function filterCards() {
    var cards = document.querySelectorAll('.ct-card');
    var visible = 0;
    cards.forEach(function (card) {
      var catMatch = currentCat === 'all' || card.dataset.cat === currentCat;
      var searchTarget = (card.textContent + ' ' + (card.dataset.search || '')).toLowerCase();
      var searchMatch = !currentSearch || searchTarget.indexOf(currentSearch) >= 0;
      var show = catMatch && searchMatch;
      card.classList.toggle('hidden', !show);
      if (show) visible++;
    });
    var empty = $('ct-empty');
    if (empty) empty.hidden = visible > 0;
  }

  var tabs = $('ct-tabs');
  if (tabs) {
    tabs.addEventListener('click', function (e) {
      var btn = e.target.closest('.ct-tab');
      if (!btn) return;
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.classList.toggle('active', b === btn);
      });
      currentCat = btn.dataset.cat || 'all';
      filterCards();
    });
  }

  var searchInput = $('ct-search');
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      currentSearch = searchInput.value.trim().toLowerCase();
      filterCards();
    });
  }

  /* 日期默认值 */
  function fmtDateStr(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function initDates() {
    var today = new Date();
    var from = $('date-from');
    var to = $('date-to');
    if (from && !from.value) from.value = fmtDateStr(today);
    if (to && !to.value) {
      to.value = fmtDateStr(new Date(today.getTime() + 30 * 86400000));
    }
    var daysFrom = $('days-from');
    if (daysFrom && !daysFrom.value) daysFrom.value = fmtDateStr(today);
  }

  /* 初始化 */
  initDates();
  initUnitSelects();
  filterCards();

  // 首次渲染空提示
  var plotCanvas = $('plot-canvas');
  if (plotCanvas) {
    var ctx = plotCanvas.getContext('2d');
    ctx.fillStyle = '#a0947c';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('点击"绘制图像"生成函数曲线', plotCanvas.width / 2, plotCanvas.height / 2);
  }
})();
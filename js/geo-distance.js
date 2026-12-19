/* js/geo-distance.js —— 坐标距离计算器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var algoEl        = $('gd-algo');
  var unitEl        = $('gd-unit');
  var precisionEl   = $('gd-precision');
  var precisionVal  = $('gd-precision-val');
  var cityFromEl    = $('gd-city-from');
  var cityToEl      = $('gd-city-to');

  var btnCalc       = $('gd-calc');
  var btnCopy       = $('gd-copy');
  var btnDlJson     = $('gd-download-json');
  var btnDlCsv      = $('gd-download-csv');
  var btnSample     = $('gd-sample');
  var btnClear      = $('gd-clear');
  var toastEl       = $('gd-toast');
  var statsEl       = $('gd-stats');
  var historyEl     = $('gd-history');
  var historyClear  = $('gd-history-clear');

  var modes = Array.prototype.slice.call(document.querySelectorAll('.gd-mode'));
  var panes = {};
  Array.prototype.forEach.call(document.querySelectorAll('.gd-pane'), function (p) {
    panes[p.dataset.pane] = p;
  });

  /* 两点模式输入 */
  var lat1El = $('gd-lat1'), lng1El = $('gd-lng1');
  var lat2El = $('gd-lat2'), lng2El = $('gd-lng2');
  var resultTwoPointEl = $('gd-result-two-point');

  /* 多点 */
  var mpInputEl = $('gd-mp-input');
  var resultMpEl = $('gd-result-multi-point');

  /* 多边形 */
  var pgInputEl = $('gd-pg-input');
  var resultPgEl = $('gd-result-polygon');

  /* 坐标系 */
  var cvLatEl = $('gd-cv-lat'), cvLngEl = $('gd-cv-lng');
  var cvFromEl = $('gd-cv-from'), cvToEl = $('gd-cv-to');
  var resultCvEl = $('gd-result-convert');

  /* 批量 */
  var batchInputEl = $('gd-batch-input');
  var resultBatchEl = $('gd-result-batch');

  /* ---------- 状态 ---------- */
  var activeMode = 'two-point';
  var lastResult = null;
  var lastResultMode = null;

  /* ---------- 城市预设 ---------- */
  var CITIES = [
    { name: '北京', lat: 39.9042, lng: 116.4074 },
    { name: '上海', lat: 31.2304, lng: 121.4737 },
    { name: '广州', lat: 23.1291, lng: 113.2644 },
    { name: '深圳', lat: 22.5431, lng: 114.0579 },
    { name: '杭州', lat: 30.2741, lng: 120.1551 },
    { name: '成都', lat: 30.5728, lng: 104.0668 },
    { name: '重庆', lat: 29.5630, lng: 106.5516 },
    { name: '武汉', lat: 30.5928, lng: 114.3055 },
    { name: '西安', lat: 34.3416, lng: 108.9398 },
    { name: '南京', lat: 32.0603, lng: 118.7969 },
    { name: '香港', lat: 22.3193, lng: 114.1694 },
    { name: '台北', lat: 25.0330, lng: 121.5654 },
    { name: '东京', lat: 35.6762, lng: 139.6503 },
    { name: '纽约', lat: 40.7128, lng: -74.0060 },
    { name: '伦敦', lat: 51.5074, lng: -0.1278 },
    { name: '巴黎', lat: 48.8566, lng: 2.3522 },
    { name: '悉尼', lat: -33.8688, lng: 151.2093 },
    { name: '莫斯科', lat: 55.7558, lng: 37.6173 },
    { name: '洛杉矶', lat: 34.0522, lng: -118.2437 },
    { name: '新加坡', lat: 1.3521, lng: 103.8198 }
  ];

  /* ============================================================
   * 工具函数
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
  function getPrecision() {
    return parseInt(precisionEl.value, 10) || 3;
  }
  function roundTo(n, p) {
    var f = Math.pow(10, p);
    return Math.round(n * f) / f;
  }

  /* ============================================================
   * 坐标解析（DD 和 DMS 都支持）
   * ============================================================ */
  function parseCoord(str) {
    if (str == null) return NaN;
    str = String(str).trim();
    if (!str) return NaN;

    // 有 ° 符号 → 尝试 DMS
    if (str.indexOf('°') !== -1) {
      var m = str.match(/([+-]?[\d.]+)\s*[°d]\s*([\d.]+)?\s*['m′]?\s*([\d.]+)?\s*["s″]?\s*([NSEWnsew])?/);
      if (!m) return NaN;
      var d = parseFloat(m[1]) || 0;
      var mi = parseFloat(m[2]) || 0;
      var s = parseFloat(m[3]) || 0;
      var val = Math.abs(d) + mi / 60 + s / 3600;
      if (d < 0 || m[4] === 'S' || m[4] === 's' || m[4] === 'W' || m[4] === 'w') val = -val;
      return val;
    }

    // 纯数字 → DD
    var dd = parseFloat(str);
    return isNaN(dd) ? NaN : dd;
  }

  function ddToDms(dd, isLat) {
    if (isNaN(dd)) return '';
    var dir = dd >= 0 ? (isLat ? 'N' : 'E') : (isLat ? 'S' : 'W');
    var abs = Math.abs(dd);
    var deg = Math.floor(abs);
    var minFloat = (abs - deg) * 60;
    var min = Math.floor(minFloat);
    var sec = ((minFloat - min) * 60).toFixed(2);
    return deg + '°' + min + '′' + sec + '″' + dir;
  }

  /* ============================================================
   * 距离算法
   * ============================================================ */
  function toRad(d) { return d * Math.PI / 180; }
  function toDeg(r) { return r * 180 / Math.PI; }

  var R_MEAN = 6371000;         // 平均半径（米）
  var R_SPHERE = 6371008.8;     // 球面

  // Haversine（大圆距离）
  function haversine(lat1, lng1, lat2, lng2) {
    var φ1 = toRad(lat1), φ2 = toRad(lat2);
    var Δφ = toRad(lat2 - lat1);
    var Δλ = toRad(lng2 - lng1);
    var a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R_MEAN * c;
  }

  // 球面（另一种写法，同半径 6371008.8）
  function sphereDist(lat1, lng1, lat2, lng2) {
    var φ1 = toRad(lat1), φ2 = toRad(lat2);
    var cosD = Math.sin(φ1) * Math.sin(φ2) +
               Math.cos(φ1) * Math.cos(φ2) * Math.cos(toRad(lng2 - lng1));
    cosD = Math.max(-1, Math.min(1, cosD));
    return R_SPHERE * Math.acos(cosD);
  }

  // Vincenty（椭球面，WGS84）
  function vincenty(lat1, lng1, lat2, lng2) {
    var a = 6378137.0, b = 6356752.314245, f = 1 / 298.257223563;
    var L = toRad(lng2 - lng1);
    var U1 = Math.atan((1 - f) * Math.tan(toRad(lat1)));
    var U2 = Math.atan((1 - f) * Math.tan(toRad(lat2)));
    var sinU1 = Math.sin(U1), cosU1 = Math.cos(U1);
    var sinU2 = Math.sin(U2), cosU2 = Math.cos(U2);

    var lambda = L, lambdaP, iterLimit = 100;
    var sinLambda, cosLambda, sinSigma, cosSigma, sigma, sinAlpha, cosSqAlpha, cos2SigmaM, C;

    do {
      sinLambda = Math.sin(lambda);
      cosLambda = Math.cos(lambda);
      sinSigma = Math.sqrt((cosU2 * sinLambda) * (cosU2 * sinLambda) +
        (cosU1 * sinU2 - sinU1 * cosU2 * cosLambda) *
        (cosU1 * sinU2 - sinU1 * cosU2 * cosLambda));
      if (sinSigma === 0) return 0;
      cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
      sigma = Math.atan2(sinSigma, cosSigma);
      sinAlpha = cosU1 * cosU2 * sinLambda / sinSigma;
      cosSqAlpha = 1 - sinAlpha * sinAlpha;
      cos2SigmaM = cosSqAlpha !== 0 ? cosSigma - 2 * sinU1 * sinU2 / cosSqAlpha : 0;
      C = f / 16 * cosSqAlpha * (4 + f * (4 - 3 * cosSqAlpha));
      lambdaP = lambda;
      lambda = L + (1 - C) * f * sinAlpha *
        (sigma + C * sinSigma * (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
    } while (Math.abs(lambda - lambdaP) > 1e-12 && --iterLimit > 0);

    if (iterLimit === 0) return NaN;

    var uSq = cosSqAlpha * (a * a - b * b) / (b * b);
    var A = 1 + uSq / 16384 * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq)));
    var B = uSq / 1024 * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)));
    var Δσ = B * sinSigma * (cos2SigmaM + B / 4 * (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) -
      B / 6 * cos2SigmaM * (-3 + 4 * sinSigma * sinSigma) * (-3 + 4 * cos2SigmaM * cos2SigmaM)));
    return b * A * (sigma - Δσ);
  }

  // 欧几里得（近似，平地）
  function euclideanDist(lat1, lng1, lat2, lng2) {
    var dLat = toRad(lat2 - lat1) * R_MEAN;
    var avgLat = toRad((lat1 + lat2) / 2);
    var dLng = toRad(lng2 - lng1) * R_MEAN * Math.cos(avgLat);
    return Math.sqrt(dLat * dLat + dLng * dLng);
  }

  function calcDistance(lat1, lng1, lat2, lng2) {
    var algo = algoEl.value;
    if (algo === 'vincenty') return vincenty(lat1, lng1, lat2, lng2);
    if (algo === 'sphere')   return sphereDist(lat1, lng1, lat2, lng2);
    if (algo === 'euclidean') return euclideanDist(lat1, lng1, lat2, lng2);
    return haversine(lat1, lng1, lat2, lng2);
  }

  /* ---------- 单位换算 ---------- */
  function convertUnit(meters, unit) {
    if (unit === 'm')   return meters;
    if (unit === 'km')  return meters / 1000;
    if (unit === 'mi')  return meters / 1609.344;
    if (unit === 'nmi') return meters / 1852;
    if (unit === 'ft')  return meters / 0.3048;
    return meters / 1000;
  }
  function unitLabel(u) {
    return { m: 'm', km: 'km', mi: 'mi', nmi: 'nmi', ft: 'ft' }[u] || 'km';
  }

  /* ---------- 方位角 ---------- */
  function bearing(lat1, lng1, lat2, lng2) {
    var φ1 = toRad(lat1), φ2 = toRad(lat2);
    var Δλ = toRad(lng2 - lng1);
    var y = Math.sin(Δλ) * Math.cos(φ2);
    var x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    var θ = Math.atan2(y, x);
    return (toDeg(θ) + 360) % 360;
  }

  function compassDirection(deg) {
    var dirs = ['正北', '东北偏北', '东北', '东北偏东', '正东', '东南偏东', '东南', '东南偏南',
                '正南', '西南偏南', '西南', '西南偏西', '正西', '西北偏西', '西北', '西北偏北'];
    var idx = Math.round(deg / 22.5) % 16;
    return dirs[idx];
  }

  /* ============================================================
   * 坐标系转换
   * ============================================================ */
  function outOfChina(lat, lng) {
    return (lng < 72.004 || lng > 137.8347) || (lat < 0.8293 || lat > 55.8271);
  }

  function transformLat(x, y) {
    var ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0;
    ret += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0;
    return ret;
  }
  function transformLng(x, y) {
    var ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
    ret += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0;
    ret += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0;
    return ret;
  }

  function wgs84ToGcj02(lat, lng) {
    if (outOfChina(lat, lng)) return [lat, lng];
    var a = 6378245.0, ee = 0.00669342162296594323;
    var dLat = transformLat(lng - 105.0, lat - 35.0);
    var dLng = transformLng(lng - 105.0, lat - 35.0);
    var radLat = lat / 180.0 * Math.PI;
    var magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
    dLng = (dLng * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);
    return [lat + dLat, lng + dLng];
  }

  function gcj02ToWgs84(lat, lng) {
    if (outOfChina(lat, lng)) return [lat, lng];
    var g = wgs84ToGcj02(lat, lng);
    return [lat * 2 - g[0], lng * 2 - g[1]];
  }

  var X_PI = 3.14159265358979324 * 3000.0 / 180.0;

  function gcj02ToBd09(lat, lng) {
    var z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * X_PI);
    var theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * X_PI);
    return [z * Math.sin(theta) + 0.006, z * Math.cos(theta) + 0.0065];
  }

  function bd09ToGcj02(lat, lng) {
    var x = lng - 0.0065, y = lat - 0.006;
    var z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
    var theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
    return [z * Math.sin(theta), z * Math.cos(theta)];
  }

  function convertCoord(lat, lng, from, to) {
    if (from === to) return [lat, lng];
    var g;
    if (from === 'wgs84') g = wgs84ToGcj02(lat, lng);
    else if (from === 'gcj02') g = [lat, lng];
    else if (from === 'bd09') g = bd09ToGcj02(lat, lng);
    else return [lat, lng];

    if (to === 'gcj02') return g;
    if (to === 'wgs84') return gcj02ToWgs84(g[0], g[1]);
    if (to === 'bd09') return gcj02ToBd09(g[0], g[1]);
    return g;
  }

  /* ============================================================
   * 多边形面积（球面）
   * ============================================================ */
  function polygonArea(points) {
    if (!points || points.length < 3) return 0;
    var R = R_MEAN;
    var total = 0;
    for (var i = 0; i < points.length; i++) {
      var p1 = points[i];
      var p2 = points[(i + 1) % points.length];
      total += toRad(p2.lng - p1.lng) *
               (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
    }
    return Math.abs(total) * R * R / 2;
  }

  /* ============================================================
   * 结果渲染
   * ============================================================ */
  function renderResultRow(key, val, big) {
    return '<div class="gd-result-row">' +
      '<span class="gd-result-key">' + escapeHtml(key) + '</span>' +
      '<span class="gd-result-val' + (big ? ' big' : '') + '">' + escapeHtml(val) + '</span>' +
      '</div>';
  }

  function renderError(el, msg) {
    el.innerHTML = '<div class="gd-result-error">⚠️ ' + escapeHtml(msg) + '</div>';
  }

  /* ============================================================
   * 模式 1：两点距离
   * ============================================================ */
  function calcTwoPoint() {
    var lat1 = parseCoord(lat1El.value);
    var lng1 = parseCoord(lng1El.value);
    var lat2 = parseCoord(lat2El.value);
    var lng2 = parseCoord(lng2El.value);

    if (isNaN(lat1) || isNaN(lng1) || isNaN(lat2) || isNaN(lng2)) {
      renderError(resultTwoPointEl, '请输入 4 个有效坐标');
      return;
    }
    if (lat1 < -90 || lat1 > 90 || lat2 < -90 || lat2 > 90) {
      renderError(resultTwoPointEl, '纬度必须在 -90 到 90 之间');
      return;
    }

    var distM = calcDistance(lat1, lng1, lat2, lng2);
    var dist = convertUnit(distM, unitEl.value);
    var unit = unitLabel(unitEl.value);
    var prec = getPrecision();
    var brg = bearing(lat1, lng1, lat2, lng2);
    var revBrg = (brg + 180) % 360;

    var html = '';
    html += renderResultRow('距离（' + unit + '）', roundTo(dist, prec) + ' ' + unit, true);
    html += renderResultRow('距离（米）', roundTo(distM, 2) + ' m');
    html += renderResultRow('方位角', roundTo(brg, 2) + '°（' + compassDirection(brg) + '）');
    html += renderResultRow('反方位角', roundTo(revBrg, 2) + '°（' + compassDirection(revBrg) + '）');
    html += renderResultRow('起点', lat1.toFixed(6) + ', ' + lng1.toFixed(6));
    html += renderResultRow('起点 DMS', ddToDms(lat1, true) + ' ' + ddToDms(lng1, false));
    html += renderResultRow('终点', lat2.toFixed(6) + ', ' + lng2.toFixed(6));
    html += renderResultRow('终点 DMS', ddToDms(lat2, true) + ' ' + ddToDms(lng2, false));

    resultTwoPointEl.innerHTML = html;
    lastResult = { mode: 'two-point', distM: distM, dist: dist, unit: unit, bearing: brg,
      points: [[lat1, lng1], [lat2, lng2]] };
    lastResultMode = 'two-point';

    var summary = '两点 ' + roundTo(dist, prec) + ' ' + unit;
    statsEl.textContent = summary;
    addHistory(summary, function () {
      lat1El.value = lat1; lng1El.value = lng1;
      lat2El.value = lat2; lng2El.value = lng2;
      setMode('two-point');
      calcTwoPoint();
    });
    return lastResult;
  }

  /* ============================================================
   * 模式 2：多点路径
   * ============================================================ */
  function parsePointList(text) {
    var lines = text.split(/\r?\n/);
    var points = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.split(/[,，\t]/);
      if (parts.length < 2) continue;
      var lat = parseCoord(parts[0]);
      var lng = parseCoord(parts[1]);
      if (isNaN(lat) || isNaN(lng)) continue;
      points.push({ lat: lat, lng: lng });
    }
    return points;
  }

  function calcMultiPoint() {
    var points = parsePointList(mpInputEl.value);
    if (points.length < 2) {
      renderError(resultMpEl, '至少需要 2 个点');
      return;
    }

    var unit = unitLabel(unitEl.value);
    var prec = getPrecision();
    var totalM = 0;
    var segs = [];

    for (var i = 1; i < points.length; i++) {
      var dM = calcDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
      totalM += dM;
      segs.push({ i: i, from: points[i - 1], to: points[i], distM: dM });
    }

    var total = convertUnit(totalM, unitEl.value);

    var html = '';
    html += renderResultRow('总距离（' + unit + '）', roundTo(total, prec) + ' ' + unit, true);
    html += renderResultRow('总距离（米）', roundTo(totalM, 2) + ' m');
    html += renderResultRow('点数', points.length + ' 个');
    html += renderResultRow('段数', segs.length + ' 段');
    html += '<div class="gd-segment-list">';
    for (var j = 0; j < segs.length; j++) {
      var s = segs[j];
      var sd = convertUnit(s.distM, unitEl.value);
      html += '<div class="gd-segment-row">' +
        '<span class="gd-segment-num">#' + s.i + '</span>' +
        '<span class="gd-segment-coord">' + s.from.lat.toFixed(4) + ',' + s.from.lng.toFixed(4) +
          ' → ' + s.to.lat.toFixed(4) + ',' + s.to.lng.toFixed(4) + '</span>' +
        '<span class="gd-segment-dist">' + roundTo(sd, prec) + ' ' + unit + '</span>' +
        '</div>';
    }
    html += '</div>';
    resultMpEl.innerHTML = html;

    lastResult = { mode: 'multi-point', totalM: totalM, total: total, unit: unit, segments: segs, points: points };
    lastResultMode = 'multi-point';

    var summary = points.length + ' 点 · 总 ' + roundTo(total, prec) + ' ' + unit;
    statsEl.textContent = summary;
    addHistory(summary, function () {
      mpInputEl.value = points.map(function (p) { return p.lat + ',' + p.lng; }).join('\n');
      setMode('multi-point');
      calcMultiPoint();
    });
    return lastResult;
  }

  /* ============================================================
   * 模式 3：多边形面积
   * ============================================================ */
  function calcPolygon() {
    var points = parsePointList(pgInputEl.value);
    if (points.length < 3) {
      renderError(resultPgEl, '至少需要 3 个顶点');
      return;
    }

    var areaM2 = polygonArea(points);
    var areaKm2 = areaM2 / 1e6;
    var areaHa = areaM2 / 1e4;
    var areaMi2 = areaM2 / 2589988.11;
    var prec = getPrecision();

    // 周长
    var perimM = 0;
    for (var i = 0; i < points.length; i++) {
      var p1 = points[i];
      var p2 = points[(i + 1) % points.length];
      perimM += calcDistance(p1.lat, p1.lng, p2.lat, p2.lng);
    }
    var perim = convertUnit(perimM, unitEl.value);
    var unit = unitLabel(unitEl.value);

    var html = '';
    html += renderResultRow('面积（平方公里）', roundTo(areaKm2, prec) + ' km²', true);
    html += renderResultRow('面积（平方米）', roundTo(areaM2, 2) + ' m²');
    html += renderResultRow('面积（公顷）', roundTo(areaHa, prec) + ' ha');
    html += renderResultRow('面积（平方英里）', roundTo(areaMi2, prec) + ' mi²');
    html += renderResultRow('周长（' + unit + '）', roundTo(perim, prec) + ' ' + unit);
    html += renderResultRow('周长（米）', roundTo(perimM, 2) + ' m');
    html += renderResultRow('顶点数', points.length + ' 个');

    resultPgEl.innerHTML = html;

    lastResult = { mode: 'polygon', areaM2: areaM2, areaKm2: areaKm2, perimeterM: perimM, points: points };
    lastResultMode = 'polygon';

    var summary = '面积 ' + roundTo(areaKm2, prec) + ' km² · 周长 ' + roundTo(perim, prec) + ' ' + unit;
    statsEl.textContent = summary;
    addHistory(summary, function () {
      pgInputEl.value = points.map(function (p) { return p.lat + ',' + p.lng; }).join('\n');
      setMode('polygon');
      calcPolygon();
    });
    return lastResult;
  }

  /* ============================================================
   * 模式 4：坐标系转换
   * ============================================================ */
  function calcConvert() {
    var lat = parseCoord(cvLatEl.value);
    var lng = parseCoord(cvLngEl.value);
    if (isNaN(lat) || isNaN(lng)) {
      renderError(resultCvEl, '请输入有效的经纬度');
      return;
    }
    var from = cvFromEl.value;
    var to = cvToEl.value;

    var result = convertCoord(lat, lng, from, to);
    var outLat = result[0], outLng = result[1];
    var prec = getPrecision();

    var fromLabel = { wgs84: 'WGS84', gcj02: 'GCJ02', bd09: 'BD09' }[from];
    var toLabel = { wgs84: 'WGS84', gcj02: 'GCJ02', bd09: 'BD09' }[to];

    var html = '';
    html += renderResultRow('源（' + fromLabel + '）', lat.toFixed(6) + ', ' + lng.toFixed(6));
    html += renderResultRow('目标（' + toLabel + '）', outLat.toFixed(6) + ', ' + outLng.toFixed(6), true);
    html += renderResultRow('目标 DMS', ddToDms(outLat, true) + ' ' + ddToDms(outLng, false));
    html += renderResultRow('纬度偏移', roundTo(outLat - lat, 6) + '°');
    html += renderResultRow('经度偏移', roundTo(outLng - lng, 6) + '°');

    if (outOfChina(lat, lng)) {
      html += renderResultRow('提示', '位于中国境外，GCJ02 转换不生效');
    }

    resultCvEl.innerHTML = html;

    lastResult = { mode: 'convert', from: from, to: to, in: [lat, lng], out: [outLat, outLng] };
    lastResultMode = 'convert';

    var summary = fromLabel + ' → ' + toLabel + ' · ' + outLat.toFixed(4) + ',' + outLng.toFixed(4);
    statsEl.textContent = summary;
    addHistory(summary, function () {
      cvLatEl.value = lat; cvLngEl.value = lng;
      cvFromEl.value = from; cvToEl.value = to;
      setMode('convert');
      calcConvert();
    });
    return lastResult;
  }

  /* ============================================================
   * 模式 5：批量 CSV
   * ============================================================ */
  function calcBatch() {
    var text = batchInputEl.value.trim();
    if (!text) {
      renderError(resultBatchEl, '请输入 CSV 数据');
      return;
    }

    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    var rows = [];
    var hasHeader = false;

    // 检测表头
    if (lines.length && /[a-zA-Z]/.test(lines[0].split(/[,，]/)[0])) {
      hasHeader = true;
    }

    var startIdx = hasHeader ? 1 : 0;
    for (var i = startIdx; i < lines.length; i++) {
      var parts = lines[i].split(/[,，\t]/).map(function (s) { return s.trim(); });
      if (parts.length < 4) continue;
      var lat1 = parseCoord(parts[0]);
      var lng1 = parseCoord(parts[1]);
      var lat2 = parseCoord(parts[2]);
      var lng2 = parseCoord(parts[3]);
      if (isNaN(lat1) || isNaN(lng1) || isNaN(lat2) || isNaN(lng2)) continue;
      var dM = calcDistance(lat1, lng1, lat2, lng2);
      var d = convertUnit(dM, unitEl.value);
      rows.push({
        lat1: lat1, lng1: lng1, lat2: lat2, lng2: lng2,
        distM: dM, dist: d, row: i + 1
      });
    }

    if (!rows.length) {
      renderError(resultBatchEl, '没有识别到有效数据行（需要 4 列：lat1,lng1,lat2,lng2）');
      return;
    }

    var unit = unitLabel(unitEl.value);
    var prec = getPrecision();

    var html = '<div class="gd-batch-table-wrap"><table class="gd-batch-table">' +
      '<thead><tr>' +
      '<th>行号</th><th>起点</th><th>终点</th><th>距离(' + unit + ')</th>' +
      '</tr></thead><tbody>';
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      html += '<tr>' +
        '<td>' + r.row + '</td>' +
        '<td>' + r.lat1.toFixed(4) + ', ' + r.lng1.toFixed(4) + '</td>' +
        '<td>' + r.lat2.toFixed(4) + ', ' + r.lng2.toFixed(4) + '</td>' +
        '<td class="num">' + roundTo(r.dist, prec) + '</td>' +
        '</tr>';
    }
    html += '</tbody></table></div>';
    resultBatchEl.innerHTML = html;

    lastResult = { mode: 'batch', rows: rows, unit: unit };
    lastResultMode = 'batch';

    var summary = '批量 ' + rows.length + ' 行';
    statsEl.textContent = summary;
    return lastResult;
  }

  /* ============================================================
   * 主调度
   * ============================================================ */
  function calculate() {
    if (activeMode === 'two-point') return calcTwoPoint();
    if (activeMode === 'multi-point') return calcMultiPoint();
    if (activeMode === 'polygon') return calcPolygon();
    if (activeMode === 'convert') return calcConvert();
    if (activeMode === 'batch') return calcBatch();
  }

  /* ============================================================
   * 模式切换
   * ============================================================ */
  function setMode(name) {
    activeMode = name;
    modes.forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }

  modes.forEach(function (b) {
    b.addEventListener('click', function () {
      setMode(b.dataset.mode);
    });
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'geo_distance_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function addHistory(summary, restoreFn) {
    // 去重
    historyData = historyData.filter(function (h) { return h.summary !== summary; });
    historyData.unshift({
      summary: summary,
      time: Date.now()
    });
    if (historyData.length > 20) historyData.length = 20;
    // restoreFn 只在本次会话可用，不存 localStorage
    historyData[0]._restore = restoreFn;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!historyData.length) {
      historyEl.innerHTML = '<div class="gd-history-empty">暂无记录</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      html += '<div class="gd-history-item" data-idx="' + idx + '">' +
        escapeHtml(h.summary) + '</div>';
    });
    historyEl.innerHTML = html;
  }

  historyEl.addEventListener('click', function (e) {
    var item = e.target.closest('.gd-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    var h = historyData[idx];
    if (h && typeof h._restore === 'function') {
      h._restore();
      toast('已恢复历史计算');
    } else {
      toast('该记录无法完整恢复（跨会话）');
    }
  });

  historyClear.addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 城市预设
   * ============================================================ */
  function initCities() {
    var html = '<option value="">起点城市…</option>';
    CITIES.forEach(function (c, i) {
      html += '<option value="' + i + '">' + c.name + '</option>';
    });
    cityFromEl.innerHTML = html;
    cityToEl.innerHTML = html.replace('起点城市', '终点城市');

    cityFromEl.addEventListener('change', function () {
      if (cityFromEl.value === '') return;
      var c = CITIES[parseInt(cityFromEl.value, 10)];
      if (c) {
        lat1El.value = c.lat;
        lng1El.value = c.lng;
      }
    });
    cityToEl.addEventListener('change', function () {
      if (cityToEl.value === '') return;
      var c = CITIES[parseInt(cityToEl.value, 10)];
      if (c) {
        lat2El.value = c.lat;
        lng2El.value = c.lng;
      }
    });
  }

  /* ============================================================
   * 复制 / 下载
   * ============================================================ */
  btnCopy.addEventListener('click', function () {
    if (!lastResult) { toast('还没有计算结果'); return; }
    var text = formatResultAsText(lastResult);
    copyText(text);
  });

  function formatResultAsText(r) {
    var lines = [];
    if (r.mode === 'two-point') {
      lines.push('两点距离：' + r.dist + ' ' + r.unit);
      lines.push('距离(米)：' + r.distM.toFixed(2) + ' m');
      lines.push('方位角：' + r.bearing.toFixed(2) + '°');
      lines.push('起点：' + r.points[0][0].toFixed(6) + ', ' + r.points[0][1].toFixed(6));
      lines.push('终点：' + r.points[1][0].toFixed(6) + ', ' + r.points[1][1].toFixed(6));
    } else if (r.mode === 'multi-point') {
      lines.push('多点路径：');
      for (var i = 0; i < r.segments.length; i++) {
        var s = r.segments[i];
        var sd = convertUnit(s.distM, r.unit);
        lines.push('  段 #' + s.i + ': ' + sd + ' ' + r.unit);
      }
      lines.push('总距离：' + r.total + ' ' + r.unit);
      lines.push('总距离(米)：' + r.totalM.toFixed(2) + ' m');
    } else if (r.mode === 'polygon') {
      lines.push('多边形面积：' + r.areaKm2.toFixed(6) + ' km²');
      lines.push('面积(平方米)：' + r.areaM2.toFixed(2) + ' m²');
      lines.push('周长(米)：' + r.perimeterM.toFixed(2) + ' m');
    } else if (r.mode === 'convert') {
      lines.push('坐标系转换：' + r.from + ' → ' + r.to);
      lines.push('源：' + r.in[0].toFixed(6) + ', ' + r.in[1].toFixed(6));
      lines.push('目标：' + r.out[0].toFixed(6) + ', ' + r.out[1].toFixed(6));
    } else if (r.mode === 'batch') {
      lines.push('批量结果：' + r.rows.length + ' 行');
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        lines.push(row.row + ': ' + row.dist + ' ' + r.unit);
      }
    }
    return lines.join('\n');
  }

  btnDlJson.addEventListener('click', function () {
    if (!lastResult) { toast('还没有计算结果'); return; }
    var json = JSON.stringify(lastResult, null, 2);
    downloadFile(json, 'geo-result.json', 'application/json;charset=utf-8');
    toast('已下载 geo-result.json');
  });

  btnDlCsv.addEventListener('click', function () {
    if (!lastResult) { toast('还没有计算结果'); return; }
    var csv = '';
    if (lastResult.mode === 'two-point') {
      csv = 'mode,lat1,lng1,lat2,lng2,dist_m,dist,bearing_deg\n';
      csv += 'two-point,' + lastResult.points[0][0] + ',' + lastResult.points[0][1] + ',' +
             lastResult.points[1][0] + ',' + lastResult.points[1][1] + ',' +
             lastResult.distM + ',' + lastResult.dist + ',' + lastResult.bearing.toFixed(4) + '\n';
    } else if (lastResult.mode === 'batch') {
      csv = 'row,lat1,lng1,lat2,lng2,dist_m,dist_' + lastResult.unit + '\n';
      for (var i = 0; i < lastResult.rows.length; i++) {
        var r = lastResult.rows[i];
        csv += r.row + ',' + r.lat1 + ',' + r.lng1 + ',' + r.lat2 + ',' + r.lng2 + ',' +
               r.distM.toFixed(2) + ',' + r.dist + '\n';
      }
    } else if (lastResult.mode === 'multi-point') {
      csv = 'seg,lat_from,lng_from,lat_to,lng_to,dist_m\n';
      for (var j = 0; j < lastResult.segments.length; j++) {
        var s = lastResult.segments[j];
        csv += s.i + ',' + s.from.lat + ',' + s.from.lng + ',' + s.to.lat + ',' + s.to.lng + ',' +
               s.distM.toFixed(2) + '\n';
      }
    } else {
      toast('该模式不支持 CSV 导出');
      return;
    }
    downloadFile(csv, 'geo-result.csv', 'text/csv;charset=utf-8');
    toast('已下载 geo-result.csv');
  });

  /* ============================================================
   * 按钮 & 快捷键
   * ============================================================ */
  btnCalc.addEventListener('click', function () {
    calculate();
  });

  btnSample.addEventListener('click', function () {
    if (activeMode === 'two-point') {
      lat1El.value = '31.2304'; lng1El.value = '121.4737';
      lat2El.value = '39.9042'; lng2El.value = '116.4074';
      cityFromEl.value = '';
      cityToEl.value = '';
      calculate();
    } else if (activeMode === 'multi-point') {
      mpInputEl.value = '31.2304,121.4737\n30.2741,120.1551\n39.9042,116.4074';
      calculate();
    } else if (activeMode === 'polygon') {
      pgInputEl.value = '30.2741,120.1551\n30.2741,120.1901\n30.2541,120.1901\n30.2541,120.1551';
      calculate();
    } else if (activeMode === 'convert') {
      cvLatEl.value = '39.9042'; cvLngEl.value = '116.4074';
      cvFromEl.value = 'wgs84'; cvToEl.value = 'gcj02';
      calculate();
    } else if (activeMode === 'batch') {
      batchInputEl.value = 'lat1,lng1,lat2,lng2\n31.2304,121.4737,39.9042,116.4074\n23.1291,113.2644,22.5431,114.0579';
      calculate();
    }
    toast('已填入示例并计算');
  });

  btnClear.addEventListener('click', function () {
    if (activeMode === 'two-point') {
      lat1El.value = ''; lng1El.value = ''; lat2El.value = ''; lng2El.value = '';
      resultTwoPointEl.innerHTML = '<div class="gd-result-empty">填入坐标后点"计算"</div>';
    } else if (activeMode === 'multi-point') {
      mpInputEl.value = '';
      resultMpEl.innerHTML = '<div class="gd-result-empty">输入点列表后点"计算"</div>';
    } else if (activeMode === 'polygon') {
      pgInputEl.value = '';
      resultPgEl.innerHTML = '<div class="gd-result-empty">输入顶点后点"计算"</div>';
    } else if (activeMode === 'convert') {
      cvLatEl.value = ''; cvLngEl.value = '';
      resultCvEl.innerHTML = '<div class="gd-result-empty">填入坐标后点"计算"</div>';
    } else if (activeMode === 'batch') {
      batchInputEl.value = '';
      resultBatchEl.innerHTML = '<div class="gd-result-empty">填入数据后点"计算"</div>';
    }
    statsEl.textContent = '等待输入';
    lastResult = null;
    toast('已清空');
  });

  precisionEl.addEventListener('input', function () {
    precisionVal.textContent = precisionEl.value;
  });

  // 拖入 CSV 文件
  batchInputEl.addEventListener('dragover', function (e) {
    e.preventDefault();
    batchInputEl.style.borderColor = 'var(--theme-accent)';
  });
  batchInputEl.addEventListener('dragleave', function () {
    batchInputEl.style.borderColor = '';
  });
  batchInputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    batchInputEl.style.borderColor = '';
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.(csv|txt)$/i.test(f.name)) { toast('请拖入 .csv 或 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      batchInputEl.value = ev.target.result;
      calcBatch();
      toast('已载入 ' + f.name);
    };
    reader.readAsText(f);
  });

  // 快捷键
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      calculate();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlJson.click();
    }
  });

  /* ---------- 初始化 ---------- */
  initCities();
  renderHistory();
  setMode('two-point');
})();
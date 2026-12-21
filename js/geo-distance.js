/* js/geo-distance.js —— 坐标距离计算器（升级版：ECharts 可视化 + Decimal 高精度 + 距离矩阵 + Geohash + Mercator） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * DOM
   * ============================================================ */
  var algoEl        = $('gd-algo');
  var unitEl        = $('gd-unit');
  var precisionEl   = $('gd-precision');
  var precisionVal  = $('gd-precision-val');
  var useDecimalEl  = $('gd-use-decimal');
  var cityFromEl    = $('gd-city-from');
  var cityToEl      = $('gd-city-to');
  var showLabelsEl  = $('gd-show-labels');
  var showGridEl    = $('gd-show-grid');
  var connectLastEl = $('gd-connect-last');

  var btnCalc       = $('gd-calc');
  var btnCopy       = $('gd-copy');
  var btnDlJson     = $('gd-download-json');
  var btnDlCsv      = $('gd-download-csv');
  var btnDlChart    = $('gd-download-chart');
  var btnClearChart = $('gd-clear-chart');
  var btnSample     = $('gd-sample');
  var btnClear      = $('gd-clear');
  var toastEl       = $('gd-toast');
  var statsEl       = $('gd-stats');
  var historyEl     = $('gd-history');
  var historyClear  = $('gd-history-clear');

  var chartEl       = $('gd-chart');
  var chartEmptyEl  = $('gd-chart-empty');
  var chartInfoEl   = $('gd-chart-info');

  var modeBtns = Array.prototype.slice.call(document.querySelectorAll('.gd-mode'));
  var panes = {};
  Array.prototype.forEach.call(document.querySelectorAll('.gd-pane'), function (p) {
    panes[p.dataset.pane] = p;
  });

  /* 两点 */
  var lat1El = $('gd-lat1'), lng1El = $('gd-lng1');
  var lat2El = $('gd-lat2'), lng2El = $('gd-lng2');
  var resultTwoPointEl = $('gd-result-two-point');

  /* 多点 */
  var mpInputEl = $('gd-mp-input');
  var resultMpEl = $('gd-result-multi-point');

  /* 多边形 */
  var pgInputEl = $('gd-pg-input');
  var resultPgEl = $('gd-result-polygon');

  /* 矩阵 */
  var mxInputEl = $('gd-mx-input');
  var resultMxEl = $('gd-result-matrix');

  /* 坐标系转换 */
  var cvLatEl = $('gd-cv-lat'), cvLngEl = $('gd-cv-lng');
  var cvFromEl = $('gd-cv-from'), cvToEl = $('gd-cv-to');
  var resultCvEl = $('gd-result-convert');
  var mercXEl = $('gd-merc-x'), mercYEl = $('gd-merc-y');
  var mercResultEl = $('gd-merc-result');

  /* Geohash */
  var ghLatEl = $('gd-gh-lat'), ghLngEl = $('gd-gh-lng');
  var ghPrecisionEl = $('gd-gh-precision');
  var ghCodeEl = $('gd-gh-code');
  var resultGhEl = $('gd-result-geohash');

  /* 批量 */
  var batchInputEl = $('gd-batch-input');
  var resultBatchEl = $('gd-result-batch');

  /* ============================================================
   * 状态
   * ============================================================ */
  var activeMode = 'two-point';
  var lastResult = null;
  var lastResultMode = null;
  var chartInstance = null;

  /* ============================================================
   * 城市预设（60+）
   * ============================================================ */
  var CITIES = [
    // 中国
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
    { name: '天津', lat: 39.3434, lng: 117.3616 },
    { name: '苏州', lat: 31.2989, lng: 120.5853 },
    { name: '郑州', lat: 34.7466, lng: 113.6253 },
    { name: '长沙', lat: 28.2282, lng: 112.9388 },
    { name: '东莞', lat: 23.0207, lng: 113.7518 },
    { name: '青岛', lat: 36.0671, lng: 120.3826 },
    { name: '沈阳', lat: 41.8057, lng: 123.4315 },
    { name: '宁波', lat: 29.8683, lng: 121.5440 },
    { name: '昆明', lat: 25.0389, lng: 102.7183 },
    { name: '合肥', lat: 31.8206, lng: 117.2272 },
    { name: '佛山', lat: 23.0219, lng: 113.1214 },
    { name: '福州', lat: 26.0745, lng: 119.2965 },
    { name: '哈尔滨', lat: 45.8038, lng: 126.5349 },
    { name: '济南', lat: 36.6512, lng: 117.1201 },
    { name: '温州', lat: 27.9938, lng: 120.6994 },
    { name: '长春', lat: 43.8171, lng: 125.3235 },
    { name: '石家庄', lat: 38.0428, lng: 114.5149 },
    { name: '常州', lat: 31.8112, lng: 119.9741 },
    { name: '泉州', lat: 24.8741, lng: 118.6757 },
    { name: '南宁', lat: 22.8170, lng: 108.3665 },
    { name: '贵阳', lat: 26.6470, lng: 106.6302 },
    { name: '南昌', lat: 28.6820, lng: 115.8579 },
    { name: '金华', lat: 29.0790, lng: 119.6474 },
    { name: '徐州', lat: 34.2044, lng: 117.2858 },
    { name: '太原', lat: 37.8706, lng: 112.5489 },
    { name: '嘉兴', lat: 30.7461, lng: 120.7555 },
    { name: '烟台', lat: 37.4638, lng: 121.4479 },
    { name: '惠州', lat: 23.1115, lng: 114.4152 },
    { name: '保定', lat: 38.8740, lng: 115.4646 },
    { name: '台州', lat: 28.6564, lng: 121.4207 },
    { name: '中山', lat: 22.5176, lng: 113.3928 },
    { name: '绍兴', lat: 30.0023, lng: 120.5810 },
    { name: '乌鲁木齐', lat: 43.8256, lng: 87.6168 },
    { name: '潍坊', lat: 36.7069, lng: 119.1618 },
    { name: '兰州', lat: 36.0611, lng: 103.8343 },
    { name: '珠海', lat: 22.2710, lng: 113.5767 },
    { name: '香港', lat: 22.3193, lng: 114.1694 },
    { name: '澳门', lat: 22.1987, lng: 113.5439 },
    { name: '台北', lat: 25.0330, lng: 121.5654 },
    { name: '拉萨', lat: 29.6520, lng: 91.1721 },
    { name: '海口', lat: 20.0440, lng: 110.3417 },
    { name: '呼和浩特', lat: 40.8414, lng: 111.7519 },
    { name: '银川', lat: 38.4872, lng: 106.2309 },
    { name: '西宁', lat: 36.6171, lng: 101.7782 },
    // 国际
    { name: '东京', lat: 35.6762, lng: 139.6503 },
    { name: '首尔', lat: 37.5665, lng: 126.9780 },
    { name: '新加坡', lat: 1.3521, lng: 103.8198 },
    { name: '曼谷', lat: 13.7563, lng: 100.5018 },
    { name: '悉尼', lat: -33.8688, lng: 151.2093 },
    { name: '纽约', lat: 40.7128, lng: -74.0060 },
    { name: '洛杉矶', lat: 34.0522, lng: -118.2437 },
    { name: '伦敦', lat: 51.5074, lng: -0.1278 },
    { name: '巴黎', lat: 48.8566, lng: 2.3522 },
    { name: '柏林', lat: 52.5200, lng: 13.4050 },
    { name: '莫斯科', lat: 55.7558, lng: 37.6173 },
    { name: '迪拜', lat: 25.2048, lng: 55.2708 },
    { name: '开罗', lat: 30.0444, lng: 31.2357 },
    { name: '里约热内卢', lat: -22.9068, lng: -43.1729 }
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
  function getPrecision() {
    return parseInt(precisionEl.value, 10) || 3;
  }
  function useDecimal() {
    return !!(useDecimalEl && useDecimalEl.checked && typeof window.Decimal === 'function');
  }
  function D(v) {
    if (useDecimal()) {
      try { return new window.Decimal(v || 0); } catch (e) {}
    }
    return null;
  }
  function roundTo(n, p) {
    if (n == null || isNaN(n)) return NaN;
    var f = Math.pow(10, p);
    return Math.round(n * f) / f;
  }
  function fmtNum(v, p) {
    if (v == null || isNaN(v)) return '--';
    return Number(v).toFixed(p);
  }

  /* ============================================================
   * 坐标解析（DD / DMS）
   * ============================================================ */
  function parseCoord(str) {
    if (str == null) return NaN;
    str = String(str).trim();
    if (!str) return NaN;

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

  var R_MEAN = 6371000;
  var R_SPHERE = 6371008.8;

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

  function sphereDist(lat1, lng1, lat2, lng2) {
    var φ1 = toRad(lat1), φ2 = toRad(lat2);
    var cosD = Math.sin(φ1) * Math.sin(φ2) +
               Math.cos(φ1) * Math.cos(φ2) * Math.cos(toRad(lng2 - lng1));
    cosD = Math.max(-1, Math.min(1, cosD));
    return R_SPHERE * Math.acos(cosD);
  }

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

  /* 单位换算（Decimal 高精度） */
  function convertUnit(meters, unit) {
    if (useDecimal()) {
      var d = D(meters);
      if (d) {
        try {
          if (unit === 'm')   return d.toNumber();
          if (unit === 'km')  return d.div(1000).toNumber();
          if (unit === 'mi')  return d.div('1609.344').toNumber();
          if (unit === 'nmi') return d.div(1852).toNumber();
          if (unit === 'ft')  return d.div('0.3048').toNumber();
        } catch (e) {}
      }
    }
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

  /* 方位角 */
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
   * Web Mercator（EPSG:3857）
   * ============================================================ */
  function lngLatToMercator(lng, lat) {
    var x = lng * 20037508.34 / 180;
    var y = Math.log(Math.tan((90 + lat) * Math.PI / 360)) / (Math.PI / 180);
    y = y * 20037508.34 / 180;
    return [x, y];
  }
  function mercatorToLngLat(x, y) {
    var lng = (x / 20037508.34) * 180;
    var lat = (y / 20037508.34) * 180;
    lat = 180 / Math.PI * (2 * Math.atan(Math.exp(lat * Math.PI / 180)) - Math.PI / 2);
    return [lng, lat];
  }

  /* ============================================================
   * Geohash 编解码
   * ============================================================ */
  var GEOHASH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

  function encodeGeohash(lat, lng, precision) {
    precision = precision || 6;
    var latRange = [-90, 90];
    var lngRange = [-180, 180];
    var hash = '';
    var bits = 0;
    var bitCount = 0;
    var isEven = true;

    while (hash.length < precision) {
      var mid;
      if (isEven) {
        mid = (lngRange[0] + lngRange[1]) / 2;
        if (lng >= mid) {
          bits = (bits << 1) | 1;
          lngRange[0] = mid;
        } else {
          bits = bits << 1;
          lngRange[1] = mid;
        }
      } else {
        mid = (latRange[0] + latRange[1]) / 2;
        if (lat >= mid) {
          bits = (bits << 1) | 1;
          latRange[0] = mid;
        } else {
          bits = bits << 1;
          latRange[1] = mid;
        }
      }
      isEven = !isEven;
      bitCount++;
      if (bitCount === 5) {
        hash += GEOHASH_BASE32.charAt(bits);
        bits = 0;
        bitCount = 0;
      }
    }
    return hash;
  }

  function decodeGeohash(hash) {
    hash = String(hash || '').trim().toLowerCase();
    if (!hash) return null;
    var latRange = [-90, 90];
    var lngRange = [-180, 180];
    var isEven = true;
    var error = false;

    for (var i = 0; i < hash.length; i++) {
      var c = hash.charAt(i);
      var cd = GEOHASH_BASE32.indexOf(c);
      if (cd === -1) { error = true; break; }
      for (var mask = 16; mask > 0; mask >>= 1) {
        var bit = (cd & mask) ? 1 : 0;
        if (isEven) {
          var midL = (lngRange[0] + lngRange[1]) / 2;
          if (bit === 1) lngRange[0] = midL;
          else lngRange[1] = midL;
        } else {
          var midA = (latRange[0] + latRange[1]) / 2;
          if (bit === 1) latRange[0] = midA;
          else latRange[1] = midA;
        }
        isEven = !isEven;
      }
    }
    if (error) return null;
    var lat = (latRange[0] + latRange[1]) / 2;
    var lng = (lngRange[0] + lngRange[1]) / 2;
    var latErr = (latRange[1] - latRange[0]) / 2;
    var lngErr = (lngRange[1] - lngRange[0]) / 2;
    return {
      lat: lat,
      lng: lng,
      latMin: latRange[0], latMax: latRange[1],
      lngMin: lngRange[0], lngMax: lngRange[1],
      latErr: latErr, lngErr: lngErr
    };
  }

  /* ============================================================
   * 多边形面积
   * ============================================================ */
  function polygonArea(points) {
    if (!points || points.length < 3) return 0;
    var R = R_MEAN;
    var total = 0;
    if (useDecimal()) {
      try {
        var totalD = D(0);
        for (var i = 0; i < points.length; i++) {
          var p1 = points[i];
          var p2 = points[(i + 1) % points.length];
          var lngDiff = toRad(p2.lng - p1.lng);
          var term = lngDiff * (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
          totalD = totalD.plus(term);
        }
        var area = totalD.abs().times(R).times(R).div(2);
        return area.toNumber();
      } catch (e) {}
    }
    for (var j = 0; j < points.length; j++) {
      var a = points[j];
      var b = points[(j + 1) % points.length];
      total += toRad(b.lng - a.lng) *
               (2 + Math.sin(toRad(a.lat)) + Math.sin(toRad(b.lat)));
    }
    return Math.abs(total) * R * R / 2;
  }

  /* ============================================================
   * ECharts 可视化
   * ============================================================ */
  function ensureChart() {
    if (!window.echarts) return null;
    if (!chartInstance) {
      chartInstance = window.echarts.init(chartEl);
    }
    return chartInstance;
  }

  function isDark() {
    return document.body.classList.contains('theme-dark');
  }

  function clearChart() {
    if (chartInstance) {
      chartInstance.clear();
      chartEmptyEl.style.display = 'flex';
      chartInfoEl.textContent = '等待计算';
    }
  }

  function renderScatterChart(points, lines, polygons, labels) {
    var chart = ensureChart();
    if (!chart) {
      chartEmptyEl.textContent = '⚠️ echarts.min.js 未加载，无法显示可视化';
      chartEmptyEl.style.display = 'flex';
      return;
    }
    if ((!points || !points.length) && (!lines || !lines.length) && (!polygons || !polygons.length)) {
      clearChart();
      return;
    }

    chartEmptyEl.style.display = 'none';
    var dark = isDark();
    var textColor = dark ? '#e5e7eb' : '#3d3226';
    var gridColor = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    var bg = dark ? '#1a1510' : '#ffffff';
    var accent = dark ? '#e0b04a' : '#8a5a2b';

    // 收集所有坐标以确定坐标轴范围
    var allLngs = [], allLats = [];
    (points || []).forEach(function (p) { allLngs.push(p.lng); allLats.push(p.lat); });
    (lines || []).forEach(function (l) {
      (l.coords || []).forEach(function (c) { allLngs.push(c[0]); allLats.push(c[1]); });
    });
    (polygons || []).forEach(function (poly) {
      poly.forEach(function (p) { allLngs.push(p.lng); allLats.push(p.lat); });
    });
    if (!allLngs.length) { clearChart(); return; }

    var minLng = Math.min.apply(null, allLngs), maxLng = Math.max.apply(null, allLngs);
    var minLat = Math.min.apply(null, allLats), maxLat = Math.max.apply(null, allLats);
    var spanLng = maxLng - minLng || 0.02;
    var spanLat = maxLat - minLat || 0.02;
    var padLng = spanLng * 0.18, padLat = spanLat * 0.18;

    var series = [];
    var colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];

    // 多边形
    (polygons || []).forEach(function (poly, idx) {
      var data = poly.map(function (p) { return [p.lng, p.lat]; });
      if (connectLastEl.checked) data.push([poly[0].lng, poly[0].lat]);
      series.push({
        type: 'line',
        data: data,
        symbol: 'none',
        lineStyle: { color: colors[idx % colors.length], width: 2 },
        areaStyle: { color: colors[idx % colors.length] + '33' },
        silent: true,
        z: 1
      });
    });

    // 路径/连线
    (lines || []).forEach(function (ln, idx) {
      if (!ln.coords || ln.coords.length < 2) return;
      var data = ln.coords.map(function (c) { return [c[0], c[1]]; });
      series.push({
        type: 'line',
        data: data,
        symbol: 'none',
        lineStyle: {
          color: ln.color || colors[idx % colors.length],
          width: 2,
          type: ln.dashed ? 'dashed' : 'solid'
        },
        z: 2
      });
    });

    // 散点
    if (points && points.length) {
      var scatterData = points.map(function (p, i) {
        return {
          value: [p.lng, p.lat],
          name: p.name || ('P' + (i + 1)),
          label: { show: !!showLabelsEl.checked, formatter: p.label || (p.name || ('P' + (i + 1))), position: 'top', color: textColor, fontSize: 10 }
        };
      });
      series.push({
        type: 'scatter',
        data: scatterData,
        symbolSize: 10,
        itemStyle: {
          color: function (params) {
            return (points[params.dataIndex] && points[params.dataIndex].color) || accent;
          },
          borderColor: '#fff',
          borderWidth: 1.5
        },
        label: { show: !!showLabelsEl.checked, color: textColor },
        emphasis: { scale: 1.5 },
        z: 5
      });
    }

    var option = {
      backgroundColor: bg,
      animation: false,
      grid: { left: 52, right: 24, top: 28, bottom: 44 },
      tooltip: {
        trigger: 'item',
        backgroundColor: dark ? 'rgba(26,21,16,0.94)' : 'rgba(255,255,255,0.96)',
        borderColor: dark ? '#4a4030' : '#ddcfb3',
        textStyle: { color: textColor, fontSize: 12 },
        formatter: function (params) {
          if (params.seriesType === 'scatter') {
            var v = params.value || [];
            return '<b>' + escapeHtml(params.name) + '</b><br>' +
              '经度：' + Number(v[0]).toFixed(6) + '<br>' +
              '纬度：' + Number(v[1]).toFixed(6);
          }
          return '';
        }
      },
      xAxis: {
        type: 'value',
        name: '经度',
        nameTextStyle: { color: textColor, fontSize: 11 },
        min: minLng - padLng,
        max: maxLng + padLng,
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: textColor, fontSize: 10, formatter: function (v) { return Number(v).toFixed(3); } },
        splitLine: { show: !!showGridEl.checked, lineStyle: { color: gridColor } }
      },
      yAxis: {
        type: 'value',
        name: '纬度',
        nameTextStyle: { color: textColor, fontSize: 11 },
        min: minLat - padLat,
        max: maxLat + padLat,
        axisLine: { lineStyle: { color: gridColor } },
        axisLabel: { color: textColor, fontSize: 10, formatter: function (v) { return Number(v).toFixed(3); } },
        splitLine: { show: !!showGridEl.checked, lineStyle: { color: gridColor } }
      },
      series: series
    };

    chart.setOption(option, true);
    chartInfoEl.textContent = '范围：经度 ' + minLng.toFixed(3) + '~' + maxLng.toFixed(3) +
      ' · 纬度 ' + minLat.toFixed(3) + '~' + maxLat.toFixed(3);
  }

  /* ============================================================
   * 结果渲染辅助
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
    lastResult = {
      mode: 'two-point', distM: distM, dist: dist, unit: unit, bearing: brg,
      points: [[lat1, lng1], [lat2, lng2]]
    };
    lastResultMode = 'two-point';

    renderScatterChart(
      [
        { lat: lat1, lng: lng1, name: '起点', label: '起点' },
        { lat: lat2, lng: lng2, name: '终点', label: '终点', color: '#ef4444' }
      ],
      [{ coords: [[lng1, lat1], [lng2, lat2]], color: '#2563eb' }],
      null
    );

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
   * 多点解析辅助
   * ============================================================ */
  function parsePointList(text) {
    var lines = text.split(/\r?\n/);
    var points = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.split(/[,，\t]+/);
      if (parts.length < 2) continue;
      var lat = parseCoord(parts[0]);
      var lng = parseCoord(parts[1]);
      if (isNaN(lat) || isNaN(lng)) continue;
      points.push({ lat: lat, lng: lng });
    }
    return points;
  }

  function parseNamedPoints(text) {
    var lines = text.split(/\r?\n/);
    var points = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.split(/[,，\t]+/);
      var name, lat, lng;
      if (parts.length >= 3) {
        var p0 = parseCoord(parts[0]);
        if (!isNaN(p0)) {
          // 纯数字三列：lat,lng,? 不使用
          lat = parseCoord(parts[0]);
          lng = parseCoord(parts[1]);
          name = 'P' + (points.length + 1);
        } else {
          name = parts[0];
          lat = parseCoord(parts[1]);
          lng = parseCoord(parts[2]);
        }
      } else if (parts.length === 2) {
        lat = parseCoord(parts[0]);
        lng = parseCoord(parts[1]);
        name = 'P' + (points.length + 1);
      } else {
        continue;
      }
      if (isNaN(lat) || isNaN(lng)) continue;
      points.push({ name: name, lat: lat, lng: lng });
    }
    return points;
  }

  /* ============================================================
   * 模式 2：多点路径
   * ============================================================ */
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
    var lineCoords = [];

    for (var i = 1; i < points.length; i++) {
      var dM = calcDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
      totalM += dM;
      segs.push({ i: i, from: points[i - 1], to: points[i], distM: dM });
    }
    points.forEach(function (p) { lineCoords.push([p.lng, p.lat]); });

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
      var segBrg = bearing(s.from.lat, s.from.lng, s.to.lat, s.to.lng);
      html += '<div class="gd-segment-row">' +
        '<span class="gd-segment-num">#' + s.i + '</span>' +
        '<span class="gd-segment-coord">' + s.from.lat.toFixed(4) + ',' + s.from.lng.toFixed(4) +
          ' → ' + s.to.lat.toFixed(4) + ',' + s.to.lng.toFixed(4) +
          ' · ' + segBrg.toFixed(1) + '°</span>' +
        '<span class="gd-segment-dist">' + roundTo(sd, prec) + ' ' + unit + '</span>' +
        '</div>';
    }
    html += '</div>';
    resultMpEl.innerHTML = html;

    var chartPoints = points.map(function (p, idx) {
      return { lat: p.lat, lng: p.lng, name: 'P' + (idx + 1), label: String(idx + 1), color: idx === 0 ? '#10b981' : (idx === points.length - 1 ? '#ef4444' : '#2563eb') };
    });
    renderScatterChart(chartPoints, [{ coords: lineCoords, color: '#8a5a2b' }], null);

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
    var areaMu = areaM2 / 666.6666667;
    var prec = getPrecision();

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
    html += renderResultRow('面积（亩）', roundTo(areaMu, prec) + ' 亩');
    html += renderResultRow('面积（平方英里）', roundTo(areaMi2, prec) + ' mi²');
    html += renderResultRow('周长（' + unit + '）', roundTo(perim, prec) + ' ' + unit);
    html += renderResultRow('周长（米）', roundTo(perimM, 2) + ' m');
    html += renderResultRow('顶点数', points.length + ' 个');

    resultPgEl.innerHTML = html;

    var chartPoints = points.map(function (p, idx) {
      return { lat: p.lat, lng: p.lng, name: 'V' + (idx + 1), label: 'V' + (idx + 1) };
    });
    renderScatterChart(chartPoints, null, [points]);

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
   * 模式 4：距离矩阵
   * ============================================================ */
  function calcMatrix() {
    var points = parseNamedPoints(mxInputEl.value);
    if (points.length < 2) {
      renderError(resultMxEl, '至少需要 2 个点');
      return;
    }
    var unit = unitLabel(unitEl.value);
    var prec = getPrecision();
    var matrix = [];
    var maxD = 0;

    for (var i = 0; i < points.length; i++) {
      var row = [];
      for (var j = 0; j < points.length; j++) {
        if (i === j) { row.push(0); continue; }
        var dM = calcDistance(points[i].lat, points[i].lng, points[j].lat, points[j].lng);
        var d = convertUnit(dM, unitEl.value);
        row.push(d);
        if (d > maxD) maxD = d;
      }
      matrix.push(row);
    }

    var html = '<div class="gd-matrix-wrap"><table class="gd-matrix-table">';
    html += '<thead><tr><th class="corner">点 \\ 点</th>';
    points.forEach(function (p) {
      html += '<th>' + escapeHtml(p.name) + '</th>';
    });
    html += '</tr></thead><tbody>';
    points.forEach(function (p, i) {
      html += '<tr><td class="rowname">' + escapeHtml(p.name) + '</td>';
      matrix[i].forEach(function (val, j) {
        if (i === j) html += '<td class="diag">—</td>';
        else html += '<td>' + roundTo(val, prec) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    resultMxEl.innerHTML = html;

    renderScatterChart(
      points.map(function (p, idx) { return { lat: p.lat, lng: p.lng, name: p.name, label: p.name }; }),
      null,
      null
    );

    lastResult = { mode: 'matrix', points: points, matrix: matrix, unit: unit };
    lastResultMode = 'matrix';

    var summary = '矩阵 ' + points.length + '×' + points.length;
    statsEl.textContent = summary;
    addHistory(summary, function () {
      mxInputEl.value = points.map(function (p) { return p.name + ',' + p.lat + ',' + p.lng; }).join('\n');
      setMode('matrix');
      calcMatrix();
    });
    return lastResult;
  }

  /* ============================================================
   * 模式 5：坐标系转换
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

    // 可视化：源点与目标点（距离远时明显，距离近时也会重叠标注）
    renderScatterChart(
      [
        { lat: lat, lng: lng, name: '源 ' + fromLabel, label: '源' },
        { lat: outLat, lng: outLng, name: '目标 ' + toLabel, label: '目标', color: '#ef4444' }
      ],
      [{ coords: [[lng, lat], [outLng, outLat]], color: '#2563eb', dashed: true }],
      null
    );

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

  /* 墨卡托按钮 */
  $('gd-merc-l2m').addEventListener('click', function () {
    var lat = parseCoord(cvLatEl.value);
    var lng = parseCoord(cvLngEl.value);
    if (isNaN(lat) || isNaN(lng)) {
      mercResultEl.textContent = '请先在上方填入有效的纬度和经度';
      return;
    }
    var xy = lngLatToMercator(lng, lat);
    mercXEl.value = xy[0].toFixed(2);
    mercYEl.value = xy[1].toFixed(2);
    mercResultEl.textContent = 'WGS84 (' + lat.toFixed(6) + ', ' + lng.toFixed(6) + ') → EPSG:3857 X=' + xy[0].toFixed(2) + 'm, Y=' + xy[1].toFixed(2) + 'm';
  });

  $('gd-merc-m2l').addEventListener('click', function () {
    var x = parseFloat(mercXEl.value);
    var y = parseFloat(mercYEl.value);
    if (isNaN(x) || isNaN(y)) {
      mercResultEl.textContent = '请输入有效的 X / Y 米制坐标';
      return;
    }
    var ll = mercatorToLngLat(x, y);
    cvLngEl.value = ll[0].toFixed(6);
    cvLatEl.value = ll[1].toFixed(6);
    mercResultEl.textContent = 'EPSG:3857 X=' + x + ', Y=' + y + ' → WGS84 经度 ' + ll[0].toFixed(6) + ', 纬度 ' + ll[1].toFixed(6);
  });

  /* ============================================================
   * 模式 6：Geohash
   * ============================================================ */
  function doGeohashEncode() {
    var lat = parseCoord(ghLatEl.value);
    var lng = parseCoord(ghLngEl.value);
    var prec = parseInt(ghPrecisionEl.value, 10) || 6;
    if (isNaN(lat) || isNaN(lng)) {
      renderError(resultGhEl, '请输入有效的纬度和经度');
      return;
    }
    if (lat < -90 || lat > 90) {
      renderError(resultGhEl, '纬度必须在 -90 到 90 之间');
      return;
    }
    var code = encodeGeohash(lat, lng, prec);
    ghCodeEl.value = code;
    var decoded = decodeGeohash(code);

    var html = '';
    html += renderResultRow('Geohash', code, true);
    html += renderResultRow('精度位数', prec + ' 位');
    html += renderResultRow('中心坐标', decoded.lat.toFixed(6) + ', ' + decoded.lng.toFixed(6));
    html += renderResultRow('经纬度误差', '±' + decoded.latErr.toFixed(6) + '°, ±' + decoded.lngErr.toFixed(6) + '°');
    resultGhEl.innerHTML = html;

    // 可视化：展示包围盒四角
    var boxPoints = [
      { lat: decoded.latMin, lng: decoded.lngMin, name: 'SW', label: '' },
      { lat: decoded.latMin, lng: decoded.lngMax, name: 'SE', label: '' },
      { lat: decoded.latMax, lng: decoded.lngMax, name: 'NE', label: '' },
      { lat: decoded.latMax, lng: decoded.lngMin, name: 'NW', label: '' }
    ];
    renderScatterChart(
      [{ lat: lat, lng: lng, name: '中心点', label: code, color: '#ef4444' }],
      null,
      [boxPoints]
    );

    lastResult = { mode: 'geohash', action: 'encode', lat: lat, lng: lng, precision: prec, code: code, decoded: decoded };
    lastResultMode = 'geohash';
    statsEl.textContent = 'Geohash ' + code;
  }

  function doGeohashDecode() {
    var code = ghCodeEl.value.trim().toLowerCase();
    if (!code) {
      renderError(resultGhEl, '请输入 Geohash 字符串');
      return;
    }
    var decoded = decodeGeohash(code);
    if (!decoded) {
      renderError(resultGhEl, '无效的 Geohash 字符串（仅允许数字和小写字母，排除 a/i/l/o）');
      return;
    }
    ghLatEl.value = decoded.lat.toFixed(6);
    ghLngEl.value = decoded.lng.toFixed(6);

    var html = '';
    html += renderResultRow('中心纬度', decoded.lat.toFixed(6), true);
    html += renderResultRow('中心经度', decoded.lng.toFixed(6), true);
    html += renderResultRow('包围盒纬度', decoded.latMin.toFixed(6) + ' ~ ' + decoded.latMax.toFixed(6));
    html += renderResultRow('包围盒经度', decoded.lngMin.toFixed(6) + ' ~ ' + decoded.lngMax.toFixed(6));
    html += renderResultRow('中心误差', '±' + decoded.latErr.toFixed(6) + '° 纬度 / ±' + decoded.lngErr.toFixed(6) + '° 经度');
    resultGhEl.innerHTML = html;

    var boxPoints = [
      { lat: decoded.latMin, lng: decoded.lngMin, name: 'SW', label: '' },
      { lat: decoded.latMin, lng: decoded.lngMax, name: 'SE', label: '' },
      { lat: decoded.latMax, lng: decoded.lngMax, name: 'NE', label: '' },
      { lat: decoded.latMax, lng: decoded.lngMin, name: 'NW', label: '' }
    ];
    renderScatterChart(
      [{ lat: decoded.lat, lng: decoded.lng, name: code, label: code, color: '#ef4444' }],
      null,
      [boxPoints]
    );

    lastResult = { mode: 'geohash', action: 'decode', code: code, decoded: decoded };
    lastResultMode = 'geohash';
    statsEl.textContent = '解码 ' + code + ' → ' + decoded.lat.toFixed(4) + ',' + decoded.lng.toFixed(4);
  }

  $('gd-gh-encode').addEventListener('click', doGeohashEncode);
  $('gd-gh-decode').addEventListener('click', doGeohashDecode);

  /* ============================================================
   * 模式 7：批量 CSV
   * ============================================================ */
  function calcBatch() {
    var text = batchInputEl.value.trim();
    if (!text) {
      renderError(resultBatchEl, '请输入 CSV 数据');
      return;
    }

    var rows = [];
    if (window.Papa && typeof window.Papa.parse === 'function') {
      var parsed = window.Papa.parse(text, { skipEmptyLines: true, dynamicTyping: false });
      rows = parsed.data || [];
    } else {
      rows = text.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) {
        return l.split(/[,，\t]/);
      });
    }

    if (!rows.length) {
      renderError(resultBatchEl, '没有解析到有效行');
      return;
    }

    // 检测表头
    var hasHeader = false;
    if (rows.length && rows[0] && rows[0].length) {
      var firstCell = String(rows[0][0] || '').trim();
      if (/[a-zA-Z\u4e00-\u9fa5]/.test(firstCell) && isNaN(parseCoord(firstCell))) {
        hasHeader = true;
      }
    }

    var startIdx = hasHeader ? 1 : 0;
    var resultRows = [];
    var unit = unitLabel(unitEl.value);
    var prec = getPrecision();

    for (var i = startIdx; i < rows.length; i++) {
      var parts = rows[i].map(function (s) { return String(s == null ? '' : s).trim(); });
      if (parts.length < 4) continue;
      var name = '';
      var offset = 0;
      if (parts.length >= 5) {
        // 第一列可能是名称
        var first = parts[0];
        if (isNaN(parseCoord(first))) {
          name = first;
          offset = 1;
        }
      }
      var lat1 = parseCoord(parts[offset]);
      var lng1 = parseCoord(parts[offset + 1]);
      var lat2 = parseCoord(parts[offset + 2]);
      var lng2 = parseCoord(parts[offset + 3]);
      if (isNaN(lat1) || isNaN(lng1) || isNaN(lat2) || isNaN(lng2)) continue;
      var dM = calcDistance(lat1, lng1, lat2, lng2);
      var d = convertUnit(dM, unitEl.value);
      var brg = bearing(lat1, lng1, lat2, lng2);
      resultRows.push({
        row: i + 1,
        name: name,
        lat1: lat1, lng1: lng1,
        lat2: lat2, lng2: lng2,
        distM: dM, dist: d, bearing: brg
      });
    }

    if (!resultRows.length) {
      renderError(resultBatchEl, '没有识别到有效数据行（需要 4 列：lat1,lng1,lat2,lng2）');
      return;
    }

    var sumDist = 0;
    resultRows.forEach(function (r) { sumDist += r.dist; });

    var html = '<div class="gd-batch-summary">' +
      '<div class="gd-batch-summary-item"><span>总行数</span><span class="num">' + resultRows.length + '</span></div>' +
      '<div class="gd-batch-summary-item"><span>距离合计</span><span class="num">' + roundTo(sumDist, prec) + ' ' + unit + '</span></div>' +
      '<div class="gd-batch-summary-item"><span>平均距离</span><span class="num">' + roundTo(sumDist / resultRows.length, prec) + ' ' + unit + '</span></div>' +
      '</div>';

    html += '<div class="gd-batch-table-wrap"><table class="gd-batch-table">' +
      '<thead><tr><th>#</th><th>名称</th><th>起点</th><th>终点</th><th>距离(' + unit + ')</th><th>方位角</th></tr></thead><tbody>';

    for (var j = 0; j < resultRows.length; j++) {
      var r = resultRows[j];
      html += '<tr>' +
        '<td>' + r.row + '</td>' +
        '<td>' + escapeHtml(r.name || '—') + '</td>' +
        '<td>' + r.lat1.toFixed(4) + ', ' + r.lng1.toFixed(4) + '</td>' +
        '<td>' + r.lat2.toFixed(4) + ', ' + r.lng2.toFixed(4) + '</td>' +
        '<td class="num">' + roundTo(r.dist, prec) + '</td>' +
        '<td class="num">' + roundTo(r.bearing, 1) + '°</td>' +
        '</tr>';
    }
    html += '</tbody></table></div>';
    resultBatchEl.innerHTML = html;

    // 可视化：所有起终点 + 连线
    var points = [];
    var lines = [];
    resultRows.forEach(function (r, idx) {
      points.push({ lat: r.lat1, lng: r.lng1, name: (r.name ? r.name + ' 起' : '起' + (idx + 1)), label: r.name || ('起' + (idx + 1)) });
      points.push({ lat: r.lat2, lng: r.lng2, name: (r.name ? r.name + ' 终' : '终' + (idx + 1)), label: '', color: '#ef4444' });
      lines.push({ coords: [[r.lng1, r.lat1], [r.lng2, r.lat2]], color: '#2563eb' });
    });
    renderScatterChart(points, lines, null);

    lastResult = { mode: 'batch', rows: resultRows, unit: unit };
    lastResultMode = 'batch';

    var summary = '批量 ' + resultRows.length + ' 行 · 合计 ' + roundTo(sumDist, prec) + ' ' + unit;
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
    if (activeMode === 'matrix') return calcMatrix();
    if (activeMode === 'convert') return calcConvert();
    if (activeMode === 'geohash') { doGeohashEncode(); return lastResult; }
    if (activeMode === 'batch') return calcBatch();
  }

  /* ============================================================
   * 模式切换
   * ============================================================ */
  function setMode(name) {
    activeMode = name;
    modeBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }

  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      setMode(b.dataset.mode);
    });
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'geo_distance_history_v2';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function addHistory(summary, restoreFn) {
    historyData = historyData.filter(function (h) { return h.summary !== summary; });
    historyData.unshift({
      summary: summary,
      time: Date.now(),
      _restore: restoreFn
    });
    if (historyData.length > 20) historyData.length = 20;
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
  function formatResultAsText(r) {
    if (!r) return '';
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
        lines.push('  段 #' + s.i + ': ' + sd.toFixed(3) + ' ' + r.unit);
      }
      lines.push('总距离：' + r.total + ' ' + r.unit);
      lines.push('总距离(米)：' + r.totalM.toFixed(2) + ' m');
    } else if (r.mode === 'polygon') {
      lines.push('多边形面积：' + r.areaKm2.toFixed(6) + ' km²');
      lines.push('面积(平方米)：' + r.areaM2.toFixed(2) + ' m²');
      lines.push('周长(米)：' + r.perimeterM.toFixed(2) + ' m');
    } else if (r.mode === 'matrix') {
      lines.push('距离矩阵：');
      r.points.forEach(function (p, i) {
        lines.push(p.name + ': ' + r.matrix[i].map(function (v) { return v.toFixed(3); }).join(', '));
      });
    } else if (r.mode === 'convert') {
      lines.push('坐标系转换：' + r.from + ' → ' + r.to);
      lines.push('源：' + r.in[0].toFixed(6) + ', ' + r.in[1].toFixed(6));
      lines.push('目标：' + r.out[0].toFixed(6) + ', ' + r.out[1].toFixed(6));
    } else if (r.mode === 'geohash') {
      if (r.action === 'encode') {
        lines.push('Geohash 编码：' + r.code);
        lines.push('中心：' + r.decoded.lat.toFixed(6) + ', ' + r.decoded.lng.toFixed(6));
      } else {
        lines.push('Geohash 解码：' + r.code);
        lines.push('中心：' + r.decoded.lat.toFixed(6) + ', ' + r.decoded.lng.toFixed(6));
      }
    } else if (r.mode === 'batch') {
      lines.push('批量结果：' + r.rows.length + ' 行');
      for (var j = 0; j < r.rows.length; j++) {
        var row = r.rows[j];
        lines.push(row.row + ': ' + row.dist + ' ' + r.unit);
      }
    }
    return lines.join('\n');
  }

  btnCopy.addEventListener('click', function () {
    if (!lastResult) { toast('还没有计算结果'); return; }
    copyText(formatResultAsText(lastResult));
  });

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
      var rows = lastResult.rows.map(function (r) {
        return {
          row: r.row,
          name: r.name || '',
          lat1: r.lat1, lng1: r.lng1,
          lat2: r.lat2, lng2: r.lng2,
          dist_m: r.distM.toFixed(2),
          dist: r.dist,
          bearing: r.bearing.toFixed(2)
        };
      });
      if (window.Papa && typeof window.Papa.unparse === 'function') {
        csv = window.Papa.unparse(rows);
      } else {
        csv = 'row,name,lat1,lng1,lat2,lng2,dist_m,dist,bearing\n';
        rows.forEach(function (r) {
          csv += [r.row, r.name, r.lat1, r.lng1, r.lat2, r.lng2, r.dist_m, r.dist, r.bearing].join(',') + '\n';
        });
      }
    } else if (lastResult.mode === 'multi-point') {
      csv = 'seg,lat_from,lng_from,lat_to,lng_to,dist_m\n';
      for (var j = 0; j < lastResult.segments.length; j++) {
        var s = lastResult.segments[j];
        csv += s.i + ',' + s.from.lat + ',' + s.from.lng + ',' + s.to.lat + ',' + s.to.lng + ',' +
               s.distM.toFixed(2) + '\n';
      }
    } else if (lastResult.mode === 'matrix') {
      var mrows = [['点'].concat(lastResult.points.map(function (p) { return p.name; }))];
      lastResult.points.forEach(function (p, i) {
        mrows.push([p.name].concat(lastResult.matrix[i].map(function (v) { return Number(v.toFixed(3)); })));
      });
      if (window.Papa && typeof window.Papa.unparse === 'function') {
        csv = window.Papa.unparse(mrows);
      } else {
        csv = mrows.map(function (r) { return r.join(','); }).join('\n');
      }
    } else {
      toast('该模式不支持 CSV 导出');
      return;
    }
    downloadFile(csv, 'geo-result.csv', 'text/csv;charset=utf-8');
    toast('已下载 geo-result.csv');
  });

  btnDlChart.addEventListener('click', function () {
    var chart = ensureChart();
    if (!chart || chartEmptyEl.style.display !== 'none') {
      toast('还没有可导出的图表');
      return;
    }
    try {
      var url = chart.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: isDark() ? '#1a1510' : '#ffffff'
      });
      if (window.saveAs) {
        var byteString = atob(url.split(',')[1]);
        var ab = new ArrayBuffer(byteString.length);
        var ia = new Uint8Array(ab);
        for (var i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
        var blob = new Blob([ab], { type: 'image/png' });
        window.saveAs(blob, 'geo-chart-' + Date.now() + '.png');
      } else {
        var a = document.createElement('a');
        a.href = url;
        a.download = 'geo-chart-' + Date.now() + '.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      toast('已下载图表 PNG');
    } catch (e) {
      toast('图表导出失败');
    }
  });

  btnClearChart.addEventListener('click', function () {
    clearChart();
    toast('已清空图表');
  });

  /* ============================================================
   * 按钮与快捷键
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
    } else if (activeMode === 'matrix') {
      mxInputEl.value = '上海,31.2304,121.4737\n杭州,30.2741,120.1551\n北京,39.9042,116.4074\n深圳,22.5431,114.0579';
      calculate();
    } else if (activeMode === 'convert') {
      cvLatEl.value = '39.9042'; cvLngEl.value = '116.4074';
      cvFromEl.value = 'wgs84'; cvToEl.value = 'gcj02';
      calculate();
    } else if (activeMode === 'geohash') {
      ghLatEl.value = '39.9042'; ghLngEl.value = '116.4074';
      ghPrecisionEl.value = '6';
      doGeohashEncode();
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
    } else if (activeMode === 'matrix') {
      mxInputEl.value = '';
      resultMxEl.innerHTML = '<div class="gd-result-empty">输入点后点"计算"生成矩阵</div>';
    } else if (activeMode === 'convert') {
      cvLatEl.value = ''; cvLngEl.value = '';
      resultCvEl.innerHTML = '<div class="gd-result-empty">填入坐标后点"计算"</div>';
    } else if (activeMode === 'geohash') {
      ghLatEl.value = ''; ghLngEl.value = ''; ghCodeEl.value = '';
      resultGhEl.innerHTML = '<div class="gd-result-empty">点击上方按钮进行编码或解码</div>';
    } else if (activeMode === 'batch') {
      batchInputEl.value = '';
      resultBatchEl.innerHTML = '<div class="gd-result-empty">填入数据后点"计算"</div>';
    }
    statsEl.textContent = '等待输入';
    lastResult = null;
    clearChart();
    toast('已清空');
  });

  precisionEl.addEventListener('input', function () {
    precisionVal.textContent = precisionEl.value;
  });

  // 批量拖入文件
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

  // 主题变化重绘图表
  new MutationObserver(function () {
    if (lastResult) {
      if (lastResultMode === 'two-point') calcTwoPoint();
      else if (lastResultMode === 'multi-point') calcMultiPoint();
      else if (lastResultMode === 'polygon') calcPolygon();
      else if (lastResultMode === 'matrix') calcMatrix();
      else if (lastResultMode === 'convert') calcConvert();
      else if (lastResultMode === 'batch') calcBatch();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      calculate();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDlJson.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  initCities();
  renderHistory();
  setMode('two-point');
})();
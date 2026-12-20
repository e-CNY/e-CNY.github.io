/* js/finance-chart.js —— 金融图表分析器（升级版：Excel/CSV + Decimal + Heikin-Ashi/VWAP/ATR + 量化评估） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('fc-toast');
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
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtNum(n, digits) {
    if (n == null || isNaN(n)) return '--';
    return Number(n).toFixed(digits === undefined ? 2 : digits);
  }
  function fmtVol(n) {
    if (!n || isNaN(n)) return '0';
    if (window.numeral) {
      return window.numeral(n).format('0.00a').toUpperCase();
    }
    if (n >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    if (n >= 1e4) return (n / 1e4).toFixed(2) + '万';
    return String(Math.round(n));
  }
  // 高精度辅助（若 Decimal 加载则用 Decimal）
  function D(v) {
    if (typeof window.Decimal === 'function') {
      try { return new window.Decimal(v || 0); } catch (e) {}
    }
    return null;
  }
  function decToNum(d, fallback) {
    if (d && typeof d.toNumber === 'function') return d.toNumber();
    return fallback;
  }

  /* ============================================================
   * 库检查
   * ============================================================ */
  if (typeof window.LightweightCharts === 'undefined') {
    $('fc-main-chart').innerHTML =
      '<div style="padding:40px;text-align:center;color:#888;">⚠️ lightweight-charts.js 未加载，请检查 js/libs/lightweight-charts.js</div>';
    return;
  }
  var LC = window.LightweightCharts;

  /* ============================================================
   * 配色方案
   * ============================================================ */
  var PALETTES = {
    classic: {
      bg: '#ffffff', text: '#333333', grid: '#f0f0f0', border: '#e0e0e0',
      up: '#ef5350', down: '#26a69a',
      ma5: '#f59e0b', ma10: '#3b82f6', ma20: '#8b5cf6', ma60: '#ec4899', ma120: '#14b8a6',
      ema12: '#06b6d4', ema26: '#f97316',
      bollUp: '#6366f1', bollMid: '#9ca3af', bollDn: '#6366f1',
      vwap: '#eab308',
      volUp: 'rgba(239,83,80,0.55)', volDn: 'rgba(38,166,154,0.55)',
      volMa5: '#f59e0b', volMa10: '#3b82f6',
      macdDif: '#3b82f6', macdDea: '#f59e0b',
      rsi6: '#f59e0b', rsi12: '#3b82f6', rsi24: '#8b5cf6',
      kdjK: '#f59e0b', kdjD: '#3b82f6', kdjJ: '#ec4899',
      atr: '#8b5cf6'
    },
    darkneon: {
      bg: '#0b0e14', text: '#d1d4dc', grid: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.12)',
      up: '#00e676', down: '#ff1744',
      ma5: '#ffd54f', ma10: '#40c4ff', ma20: '#b388ff', ma60: '#ff80ab', ma120: '#64ffda',
      ema12: '#18ffff', ema26: '#ff9e80',
      bollUp: '#80cbc4', bollMid: '#9e9e9e', bollDn: '#80cbc4',
      vwap: '#ffe082',
      volUp: 'rgba(0,230,118,0.45)', volDn: 'rgba(255,23,68,0.45)',
      volMa5: '#ffd54f', volMa10: '#40c4ff',
      macdDif: '#40c4ff', macdDea: '#ffd54f',
      rsi6: '#ffd54f', rsi12: '#40c4ff', rsi24: '#b388ff',
      kdjK: '#ffd54f', kdjD: '#40c4ff', kdjJ: '#ff80ab',
      atr: '#b388ff'
    },
    minimal: {
      bg: '#fafafa', text: '#444444', grid: '#ececec', border: '#dcdcdc',
      up: '#d32f2f', down: '#2e7d32',
      ma5: '#616161', ma10: '#1976d2', ma20: '#7b1fa2', ma60: '#c2185b', ma120: '#00796b',
      ema12: '#00838f', ema26: '#ef6c00',
      bollUp: '#5c6bc0', bollMid: '#9e9e9e', bollDn: '#5c6bc0',
      vwap: '#afb42b',
      volUp: 'rgba(211,47,47,0.45)', volDn: 'rgba(46,125,50,0.45)',
      volMa5: '#616161', volMa10: '#1976d2',
      macdDif: '#1976d2', macdDea: '#ef6c00',
      rsi6: '#ef6c00', rsi12: '#1976d2', rsi24: '#7b1fa2',
      kdjK: '#ef6c00', kdjD: '#1976d2', kdjJ: '#c2185b',
      atr: '#7b1fa2'
    },
    chinared: {
      bg: '#15110c', text: '#f0e6d2', grid: 'rgba(255,255,255,0.07)', border: 'rgba(255,255,255,0.14)',
      up: '#ff4d4f', down: '#2ecc71',
      ma5: '#fbbf24', ma10: '#60a5fa', ma20: '#c084fc', ma60: '#fb7185', ma120: '#34d399',
      ema12: '#34d399', ema26: '#f97316',
      bollUp: '#a78bfa', bollMid: '#9ca3af', bollDn: '#a78bfa',
      vwap: '#fde047',
      volUp: 'rgba(255,77,79,0.45)', volDn: 'rgba(46,204,113,0.45)',
      volMa5: '#fbbf24', volMa10: '#60a5fa',
      macdDif: '#60a5fa', macdDea: '#fbbf24',
      rsi6: '#fbbf24', rsi12: '#60a5fa', rsi24: '#c084fc',
      kdjK: '#fbbf24', kdjD: '#60a5fa', kdjJ: '#fb7185',
      atr: '#c084fc'
    },
    emerald: {
      bg: '#f8fbf9', text: '#1f2937', grid: '#e8f0eb', border: '#d5e3da',
      up: '#10b981', down: '#ef4444',
      ma5: '#d97706', ma10: '#2563eb', ma20: '#7c3aed', ma60: '#db2777', ma120: '#0d9488',
      ema12: '#0891b2', ema26: '#ea580c',
      bollUp: '#4f46e5', bollMid: '#94a3b8', bollDn: '#4f46e5',
      vwap: '#ca8a04',
      volUp: 'rgba(16,185,129,0.45)', volDn: 'rgba(239,68,68,0.45)',
      volMa5: '#d97706', volMa10: '#2563eb',
      macdDif: '#2563eb', macdDea: '#d97706',
      rsi6: '#d97706', rsi12: '#2563eb', rsi24: '#7c3aed',
      kdjK: '#d97706', kdjD: '#2563eb', kdjJ: '#db2777',
      atr: '#7c3aed'
    },
    cyber: {
      bg: '#12081f', text: '#e9d5ff', grid: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.14)',
      up: '#f472b6', down: '#38bdf8',
      ma5: '#fde047', ma10: '#22d3ee', ma20: '#a78bfa', ma60: '#fb7185', ma120: '#4ade80',
      ema12: '#4ade80', ema26: '#fb923c',
      bollUp: '#c084fc', bollMid: '#94a3b8', bollDn: '#c084fc',
      vwap: '#fde047',
      volUp: 'rgba(244,114,182,0.45)', volDn: 'rgba(56,189,248,0.45)',
      volMa5: '#fde047', volMa10: '#22d3ee',
      macdDif: '#22d3ee', macdDea: '#fde047',
      rsi6: '#fde047', rsi12: '#22d3ee', rsi24: '#a78bfa',
      kdjK: '#fde047', kdjD: '#22d3ee', kdjJ: '#fb7185',
      atr: '#c084fc'
    }
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    chartType: 'candle',
    period: '1D',
    theme: 'classic',
    customColor: false,
    upColor: '#ef5350',
    downColor: '#26a69a',
    indMA: true,
    indEMA: false,
    indBOLL: false,
    indVWAP: false,
    subVol: true,
    subMACD: true,
    subRSI: true,
    subKDJ: false,
    subATR: false,
    dataText: '',
    rawData: [],
    periodData: [],
    indicators: null,
    metrics: null,
    charts: {
      main: null,
      vol: null,
      macd: null,
      rsi: null,
      kdj: null,
      atr: null
    },
    syncingRange: false
  };

  /* ============================================================
   * 日期与数据解析
   * ============================================================ */
  function parseDateToStr(v) {
    if (v == null) return '';
    // 处理 Excel 日期序列号（如 45000）
    if (typeof v === 'number' && v > 20000 && v < 60000) {
      try {
        if (window.XLSX && window.XLSX.SSF) {
          var parsed = window.XLSX.SSF.parse_date_code(v);
          if (parsed && parsed.y) {
            return parsed.y + '-' + pad2(parsed.m) + '-' + pad2(parsed.d);
          }
        }
      } catch (e) {}
    }
    var s = String(v).trim();
    if (!s) return '';
    if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
      var parts = s.slice(0, 10).split('-');
      return parts[0] + '-' + pad2(parseInt(parts[1], 10)) + '-' + pad2(parseInt(parts[2], 10));
    }
    if (/^\d{8}$/.test(s)) {
      return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
    }
    if (/^\d{10,13}$/.test(s)) {
      var ts = parseInt(s, 10);
      if (s.length === 10) ts *= 1000;
      if (window.dayjs) {
        return window.dayjs(ts).format('YYYY-MM-DD');
      }
      var d = new Date(ts);
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }
    if (window.dayjs) {
      var dj = window.dayjs(s);
      if (dj.isValid()) return dj.format('YYYY-MM-DD');
    }
    var d2 = new Date(s.replace(/\//g, '-'));
    if (!isNaN(d2.getTime())) {
      return d2.getFullYear() + '-' + pad2(d2.getMonth() + 1) + '-' + pad2(d2.getDate());
    }
    return s;
  }

  function normalizeRowsToBars(rows) {
    var out = [];
    if (!rows || !rows.length) return out;

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r) continue;
      var time, o, h, l, c, v = 0;

      if (Array.isArray(r)) {
        if (r.length < 4) continue;
        var p0 = r[0];
        // 如果第一行是表头跳过
        if (i === 0 && typeof p0 === 'string' && /(date|time|日期|时间)/i.test(p0)) continue;
        time = parseDateToStr(p0);
        o = parseFloat(r[1]);
        h = parseFloat(r[2]);
        l = parseFloat(r[3]);
        c = r.length >= 5 ? parseFloat(r[4]) : h;
        v = r.length >= 6 ? parseFloat(r[5]) : 0;
      } else if (typeof r === 'object') {
        if (i === 0 && r.date === undefined && r.time === undefined && r['日期'] === undefined) {
          // 可能是普通对象但无日期，继续尝试
        }
        var tRaw = r.time !== undefined ? r.time : (r.date !== undefined ? r.date : (r['日期'] !== undefined ? r['日期'] : r['时间']));
        if (tRaw === undefined) {
          // 尝试用值数组
          var vals = Object.keys(r).map(function (k) { return r[k]; });
          if (vals.length >= 5) {
            time = parseDateToStr(vals[0]);
            o = parseFloat(vals[1]);
            h = parseFloat(vals[2]);
            l = parseFloat(vals[3]);
            c = parseFloat(vals[4]);
            v = vals.length >= 6 ? parseFloat(vals[5]) : 0;
          } else continue;
        } else {
          time = parseDateToStr(tRaw);
          o = parseFloat(r.open !== undefined ? r.open : (r.o !== undefined ? r.o : r['开']));
          h = parseFloat(r.high !== undefined ? r.high : (r.h !== undefined ? r.h : r['高']));
          l = parseFloat(r.low !== undefined ? r.low : (r.l !== undefined ? r.l : r['低']));
          c = parseFloat(r.close !== undefined ? r.close : (r.c !== undefined ? r.c : r['收']));
          v = parseFloat(r.volume !== undefined ? r.volume : (r.v !== undefined ? r.v : (r.vol !== undefined ? r.vol : (r['成交量'] !== undefined ? r['成交量'] : 0)))) || 0;
        }
      } else {
        continue;
      }

      if (!time || isNaN(o) || isNaN(h) || isNaN(l) || isNaN(c)) continue;
      if (h < Math.max(o, c)) h = Math.max(o, c);
      if (l > Math.min(o, c)) l = Math.min(o, c);
      out.push({
        time: time,
        open: o, high: h, low: l, close: c,
        volume: isNaN(v) ? 0 : v
      });
    }

    // 排序去重
    out.sort(function (a, b) { return a.time < b.time ? -1 : (a.time > b.time ? 1 : 0); });
    var dedup = [];
    for (var j = 0; j < out.length; j++) {
      if (dedup.length && dedup[dedup.length - 1].time === out[j].time) {
        dedup[dedup.length - 1] = out[j];
      } else {
        dedup.push(out[j]);
      }
    }
    return dedup;
  }

  function parseData(text) {
    var raw = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!raw) return [];

    // JSON 数组
    if (raw.charAt(0) === '[') {
      try {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) return normalizeRowsToBars(arr);
      } catch (e) {}
    }

    // PapaParse 解析 CSV/TSV
    if (window.Papa && typeof window.Papa.parse === 'function') {
      try {
        var res = window.Papa.parse(raw, {
          skipEmptyLines: true,
          dynamicTyping: true
        });
        if (res && Array.isArray(res.data) && res.data.length) {
          return normalizeRowsToBars(res.data);
        }
      } catch (e) {}
    }

    // 兜底手写
    var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var rows = lines.map(function (l) { return l.split(/[,，\t;]+/); });
    return normalizeRowsToBars(rows);
  }

  /* ============================================================
   * 周期重采样
   * ============================================================ */
  function resampleData(daily, period) {
    if (period === '1D' || !daily.length) return daily.slice();

    var groups = {};
    var order = [];

    daily.forEach(function (bar) {
      var key;
      if (window.dayjs) {
        var d = window.dayjs(bar.time);
        if (period === '1W') {
          var day = d.day() || 7;
          key = d.subtract(day - 1, 'day').format('YYYY-MM-DD');
        } else {
          key = d.startOf('month').format('YYYY-MM-DD');
        }
      } else {
        var dd = new Date(bar.time + 'T00:00:00');
        if (period === '1W') {
          var wd = dd.getDay() || 7;
          dd.setDate(dd.getDate() - wd + 1);
          key = dd.getFullYear() + '-' + pad2(dd.getMonth() + 1) + '-' + pad2(dd.getDate());
        } else {
          key = dd.getFullYear() + '-' + pad2(dd.getMonth() + 1) + '-01';
        }
      }

      if (!groups[key]) {
        groups[key] = {
          time: key,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
          volume: bar.volume || 0,
          _lastTime: bar.time
        };
        order.push(key);
      } else {
        var g = groups[key];
        g.high = Math.max(g.high, bar.high);
        g.low = Math.min(g.low, bar.low);
        g.close = bar.close;
        g.volume += (bar.volume || 0);
        g._lastTime = bar.time;
      }
    });

    order.sort();
    return order.map(function (k) {
      var g = groups[k];
      return {
        time: g._lastTime || g.time,
        open: g.open, high: g.high, low: g.low, close: g.close,
        volume: g.volume
      };
    });
  }

  /* ============================================================
   * Heikin-Ashi 转换
   * ============================================================ */
  function calcHeikinAshi(bars) {
    if (!bars.length) return [];
    var out = [];
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i];
      var haClose = (b.open + b.high + b.low + b.close) / 4;
      var haOpen;
      if (i === 0) {
        haOpen = (b.open + b.close) / 2;
      } else {
        haOpen = (out[i - 1].open + out[i - 1].close) / 2;
      }
      var haHigh = Math.max(b.high, haOpen, haClose);
      var haLow = Math.min(b.low, haOpen, haClose);
      out.push({
        time: b.time,
        open: haOpen,
        high: haHigh,
        low: haLow,
        close: haClose
      });
    }
    return out;
  }

  /* ============================================================
   * 技术指标计算（带 Decimal 优先）
   * ============================================================ */
  function calcSMA(bars, period) {
    var res = [];
    var sum = D(0);
    for (var i = 0; i < bars.length; i++) {
      var curD = D(bars[i].close);
      sum = sum.add(curD);
      if (i >= period) {
        sum = sum.minus(D(bars[i - period].close));
      }
      if (i >= period - 1) {
        res.push({ time: bars[i].time, value: sum.div(period).toNumber() });
      }
    }
    return res;
  }

  function calcEMA(bars, period) {
    var res = [];
    if (!bars.length) return res;
    var k = D(2).div(period + 1);
    var oneMinusK = D(1).minus(k);
    var ema = D(bars[0].close);
    res.push({ time: bars[0].time, value: ema.toNumber() });
    for (var i = 1; i < bars.length; i++) {
      ema = D(bars[i].close).times(k).plus(ema.times(oneMinusK));
      res.push({ time: bars[i].time, value: ema.toNumber() });
    }
    return res;
  }

  function calcVWAP(bars) {
    var res = [];
    var cumPV = D(0);
    var cumV = D(0);
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i];
      var tp = D(b.high).plus(b.low).plus(b.close).div(3);
      var vol = D(b.volume || 0);
      if (vol.isZero()) vol = D(1);
      cumPV = cumPV.plus(tp.times(vol));
      cumV = cumV.plus(vol);
      var vwap = cumV.isZero() ? tp : cumPV.div(cumV);
      res.push({ time: b.time, value: vwap.toNumber() });
    }
    return res;
  }

  function calcBOLL(bars, period, mult) {
    period = period || 20;
    mult = mult || 2;
    var up = [], mid = [], dn = [];
    for (var i = period - 1; i < bars.length; i++) {
      var sum = D(0);
      for (var j = i - period + 1; j <= i; j++) {
        sum = sum.plus(D(bars[j].close));
      }
      var ma = sum.div(period);
      var variance = D(0);
      for (var k = i - period + 1; k <= i; k++) {
        var diff = D(bars[k].close).minus(ma);
        variance = variance.plus(diff.times(diff));
      }
      var std = variance.div(period).sqrt();
      var offset = std.times(mult);
      var t = bars[i].time;
      up.push({ time: t, value: ma.plus(offset).toNumber() });
      mid.push({ time: t, value: ma.toNumber() });
      dn.push({ time: t, value: ma.minus(offset).toNumber() });
    }
    return { up: up, mid: mid, dn: dn };
  }

  function calcMACD(bars, fast, slow, signal) {
    fast = fast || 12; slow = slow || 26; signal = signal || 9;
    if (!bars.length) return { dif: [], dea: [], hist: [] };
    var kFast = D(2).div(fast + 1);
    var kSlow = D(2).div(slow + 1);
    var kSig = D(2).div(signal + 1);
    var oneMinusFast = D(1).minus(kFast);
    var oneMinusSlow = D(1).minus(kSlow);
    var oneMinusSig = D(1).minus(kSig);

    var emaFast = D(bars[0].close);
    var emaSlow = D(bars[0].close);
    var dea = D(0);
    var difArr = [], deaArr = [], histArr = [];

    for (var i = 0; i < bars.length; i++) {
      var c = D(bars[i].close);
      emaFast = c.times(kFast).plus(emaFast.times(oneMinusFast));
      emaSlow = c.times(kSlow).plus(emaSlow.times(oneMinusSlow));
      var dif = emaFast.minus(emaSlow);
      if (i === 0) dea = dif;
      else dea = dif.times(kSig).plus(dea.times(oneMinusSig));
      var hist = dif.minus(dea).times(2);
      difArr.push({ time: bars[i].time, value: dif.toNumber() });
      deaArr.push({ time: bars[i].time, value: dea.toNumber() });
      histArr.push({ time: bars[i].time, value: hist.toNumber() });
    }
    return { dif: difArr, dea: deaArr, hist: histArr };
  }

  function calcRSI(bars, period) {
    if (bars.length <= period) return [];
    var gains = D(0), losses = D(0);
    var res = [];
    for (var i = 1; i <= period; i++) {
      var diff = D(bars[i].close).minus(bars[i - 1].close);
      if (diff.gte(0)) gains = gains.plus(diff);
      else losses = losses.minus(diff);
    }
    var pD = D(period);
    var avgGain = gains.div(pD);
    var avgLoss = losses.div(pD);
    var rsi = avgLoss.isZero() ? D(100) : D(100).minus(D(100).div(D(1).plus(avgGain.div(avgLoss))));
    res.push({ time: bars[period].time, value: rsi.toNumber() });

    var pm1 = D(period - 1);
    for (var j = period + 1; j < bars.length; j++) {
      var d = D(bars[j].close).minus(bars[j - 1].close);
      var g = d.gt(0) ? d : D(0);
      var l = d.lt(0) ? d.abs() : D(0);
      avgGain = avgGain.times(pm1).plus(g).div(pD);
      avgLoss = avgLoss.times(pm1).plus(l).div(pD);
      rsi = avgLoss.isZero() ? D(100) : D(100).minus(D(100).div(D(1).plus(avgGain.div(avgLoss))));
      res.push({ time: bars[j].time, value: rsi.toNumber() });
    }
    return res;
  }

  function calcKDJ(bars, n, m1, m2) {
    n = n || 9; m1 = m1 || 3; m2 = m2 || 3;
    var K = D(50), Dv = D(50);
    var kArr = [], dArr = [], jArr = [];
    var m1D = D(m1), m2D = D(m2);
    for (var i = 0; i < bars.length; i++) {
      var start = Math.max(0, i - n + 1);
      var lowN = Infinity, highN = -Infinity;
      for (var j = start; j <= i; j++) {
        if (bars[j].low < lowN) lowN = bars[j].low;
        if (bars[j].high > highN) highN = bars[j].high;
      }
      var rsv;
      if (highN === lowN) {
        rsv = D(50);
      } else {
        rsv = D(bars[i].close).minus(lowN).div(highN - lowN).times(100);
      }
      K = rsv.plus(K.times(m1 - 1)).div(m1D);
      Dv = K.plus(Dv.times(m2 - 1)).div(m2D);
      var J = K.times(3).minus(Dv.times(2));
      kArr.push({ time: bars[i].time, value: K.toNumber() });
      dArr.push({ time: bars[i].time, value: Dv.toNumber() });
      jArr.push({ time: bars[i].time, value: J.toNumber() });
    }
    return { k: kArr, d: dArr, j: jArr };
  }

  function calcATRSeries(bars, period) {
    period = period || 14;
    var res = [];
    if (bars.length < 2) return res;
    var trs = [D(0)];
    for (var i = 1; i < bars.length; i++) {
      var h = D(bars[i].high), l = D(bars[i].low), pc = D(bars[i - 1].close);
      var tr1 = h.minus(l);
      var tr2 = h.minus(pc).abs();
      var tr3 = l.minus(pc).abs();
      var tr = window.Decimal ? window.Decimal.max(tr1, tr2, tr3) : Math.max(tr1.toNumber(), tr2.toNumber(), tr3.toNumber());
      trs.push(window.Decimal ? tr : D(tr));
    }
    var sum = D(0);
    for (var j = 1; j < trs.length; j++) {
      sum = sum.plus(trs[j]);
      if (j > period) sum = sum.minus(trs[j - period]);
      if (j >= period) {
        res.push({ time: bars[j].time, value: sum.div(period).toNumber() });
      }
    }
    return res;
  }

  /* ============================================================
   * 模拟行情生成
   * ============================================================ */
  function generateMockData(mode, count, basePrice) {
    count = count || 260;
    basePrice = Number(basePrice) || 100;
    var bars = [];
    var price = D(basePrice);
    var now = window.dayjs ? window.dayjs() : new Date();
    var dates = [];
    for (var i = count; i >= 0; i--) {
      var d = window.dayjs ? now.subtract(i, 'day') : new Date(now.getTime() - i * 86400000);
      var wd = window.dayjs ? d.day() : d.getDay();
      if (wd === 0 || wd === 6) continue;
      dates.push(window.dayjs ? d.format('YYYY-MM-DD') : (d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())));
    }
    dates = dates.slice(-count);

    var drift = 0.0008, vol = 0.018;
    if (mode === 'bear') { drift = -0.0012; vol = 0.02; }
    else if (mode === 'volatile') { drift = 0.0001; vol = 0.032; }
    else if (mode === 'breakout') { drift = 0.0016; vol = 0.022; }

    for (var j = 0; j < dates.length; j++) {
      if (mode === 'breakout' && j > dates.length * 0.72) {
        drift = 0.004; vol = 0.026;
      }
      var change = drift + (Math.random() - 0.5) * vol * 2;
      if (Math.random() < 0.03) change += (Math.random() - 0.5) * vol * 4;
      var openNum = price.times(1 + (Math.random() - 0.5) * vol * 0.4);
      var closeNum = window.Decimal.max(D(0.5), openNum.times(1 + change));
      var highNum = window.Decimal.max(openNum, closeNum).times(1 + Math.random() * vol * 0.9);
      var lowNum = window.Decimal.min(openNum, closeNum).times(1 - Math.random() * vol * 0.9);
      var volume = Math.round((80000 + Math.random() * 240000) * (1 + Math.abs(change) * 18));
      bars.push({
        time: dates[j],
        open: Number(openNum.toFixed(2)),
        high: Number(highNum.toFixed(2)),
        low: Number(lowNum.toFixed(2)),
        close: Number(closeNum.toFixed(2)),
        volume: volume
      });
      price = closeNum;
    }
    return bars;
  }

  function formatBarsToCSV(bars) {
    var lines = ['time,open,high,low,close,volume'];
    bars.forEach(function (b) {
      lines.push([b.time, b.open, b.high, b.low, b.close, b.volume].join(','));
    });
    return lines.join('\n');
  }

  /* ============================================================
   * 配色与图表基础
   * ============================================================ */
  function getCurrentPalette() {
    var key = state.theme;
    if (key === 'auto') {
      key = document.body.classList.contains('theme-dark') ? 'darkneon' : 'classic';
    }
    var p = Object.assign({}, PALETTES[key] || PALETTES.classic);
    if (state.customColor) {
      p.up = state.upColor;
      p.down = state.downColor;
    }
    return p;
  }

  function destroyCharts() {
    Object.keys(state.charts).forEach(function (k) {
      if (state.charts[k]) {
        try { state.charts[k].remove(); } catch (e) {}
        state.charts[k] = null;
      }
    });
  }

  function baseChartOptions(pal, height) {
    return {
      width: $('fc-main-chart').clientWidth || 800,
      height: height,
      layout: {
        background: { type: 'solid', color: pal.bg },
        textColor: pal.text,
        fontSize: 11
      },
      grid: {
        vertLines: { color: pal.grid },
        horzLines: { color: pal.grid }
      },
      rightPriceScale: {
        borderColor: pal.border,
        scaleMargins: { top: 0.08, bottom: 0.08 }
      },
      timeScale: {
        borderColor: pal.border,
        timeVisible: false,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 6
      },
      crosshair: {
        mode: LC.CrosshairMode ? LC.CrosshairMode.Normal : 0,
        vertLine: { color: pal.text, width: 1, style: 2, labelBackgroundColor: pal.bg },
        horzLine: { color: pal.text, width: 1, style: 2, labelBackgroundColor: pal.bg }
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }
    };
  }

  function syncAllCharts() {
    var list = [];
    ['main', 'vol', 'macd', 'rsi', 'kdj', 'atr'].forEach(function (k) {
      if (state.charts[k]) list.push(state.charts[k]);
    });
    if (list.length <= 1) return;

    list.forEach(function (chart) {
      chart.timeScale().subscribeVisibleLogicalRangeChange(function (range) {
        if (!range || state.syncingRange) return;
        state.syncingRange = true;
        list.forEach(function (other) {
          if (other !== chart) {
            try { other.timeScale().setVisibleLogicalRange(range); } catch (e) {}
          }
        });
        state.syncingRange = false;
      });

      chart.subscribeCrosshairMove(function (param) {
        if (!param || !param.time) {
          updateTickerFromBar(state.periodData[state.periodData.length - 1] || null, state.periodData.length - 1);
          return;
        }
        var t = param.time;
        for (var i = state.periodData.length - 1; i >= 0; i--) {
          if (state.periodData[i].time === t) {
            updateTickerFromBar(state.periodData[i], i);
            break;
          }
        }
      });
    });
  }

  function addLine(chart, data, color, width, title) {
    if (!data || !data.length) return null;
    var s = chart.addLineSeries({
      color: color,
      lineWidth: width || 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      title: title || ''
    });
    s.setData(data);
    return s;
  }

  function fitAllCharts() {
    Object.keys(state.charts).forEach(function (k) {
      var c = state.charts[k];
      if (c) {
        try { c.timeScale().fitContent(); } catch (e) {}
      }
    });
  }

  /* ============================================================
   * 量化统计评估（最大回撤 / 年化波动 / 夏普）
   * ============================================================ */
  function computeQuantMetrics(bars, ind) {
    if (!bars || bars.length < 2) return null;
    var first = bars[0], last = bars[bars.length - 1];
    var totalReturn = first.open ? ((last.close - first.open) / first.open * 100) : 0;

    // 最大回撤
    var peak = bars[0].close;
    var maxDD = 0;
    var upDays = 0, downDays = 0;
    var returns = [];

    for (var i = 1; i < bars.length; i++) {
      var prevC = bars[i - 1].close;
      var curC = bars[i].close;
      var r = prevC ? (curC - prevC) / prevC : 0;
      returns.push(r);
      if (r > 0) upDays++;
      else if (r < 0) downDays++;

      if (curC > peak) peak = curC;
      var dd = peak ? (peak - curC) / peak : 0;
      if (dd > maxDD) maxDD = dd;
    }

    // 日收益均值与标准差
    var mean = 0;
    if (returns.length) {
      var sum = 0;
      for (var j = 0; j < returns.length; j++) sum += returns[j];
      mean = sum / returns.length;
    }
    var variance = 0;
    if (returns.length > 1) {
      for (var k = 0; k < returns.length; k++) {
        variance += Math.pow(returns[k] - mean, 2);
      }
      variance /= (returns.length - 1);
    }
    var dailyStd = Math.sqrt(variance);
    var annualVol = dailyStd * Math.sqrt(252) * 100;
    // 简化夏普（无风险利率按 2% 年化）
    var annualReturn = mean * 252;
    var sharpe = dailyStd > 0 ? (annualReturn - 0.02) / (dailyStd * Math.sqrt(252)) : 0;

    // 盈亏天数比
    var winLossRatio = downDays > 0 ? (upDays / downDays) : upDays;

    return {
      totalReturn: totalReturn,
      maxDrawdown: maxDD * 100,
      annualVol: annualVol,
      sharpe: sharpe,
      upDays: upDays,
      downDays: downDays,
      winLossRatio: winLossRatio
    };
  }

  /* ============================================================
   * 主渲染
   * ============================================================ */
  function renderAll(recordHistory) {
    syncStateFromUI();

    var daily = parseData(state.dataText);
    if (!daily.length) {
      daily = generateMockData('bull', 260, 100);
      state.dataText = formatBarsToCSV(daily);
      $('fc-data').value = state.dataText;
    }
    state.rawData = daily;

    var bars = resampleData(daily, state.period);
    state.periodData = bars;

    var ind = {
      ma5: calcSMA(bars, 5),
      ma10: calcSMA(bars, 10),
      ma20: calcSMA(bars, 20),
      ma60: calcSMA(bars, 60),
      ma120: calcSMA(bars, 120),
      ema12: calcEMA(bars, 12),
      ema26: calcEMA(bars, 26),
      boll: calcBOLL(bars, 20, 2),
      vwap: calcVWAP(bars),
      volMa5: calcSMA(bars.map(function (b) { return { time: b.time, close: b.volume }; }), 5),
      volMa10: calcSMA(bars.map(function (b) { return { time: b.time, close: b.volume }; }), 10),
      macd: calcMACD(bars, 12, 26, 9),
      rsi6: calcRSI(bars, 6),
      rsi12: calcRSI(bars, 12),
      rsi24: calcRSI(bars, 24),
      kdj: calcKDJ(bars, 9, 3, 3),
      atrSeries: calcATRSeries(bars, 14),
      ha: calcHeikinAshi(bars)
    };
    state.indicators = ind;
    state.metrics = computeQuantMetrics(bars, ind);

    var pal = getCurrentPalette();
    destroyCharts();

    $('pane-vol').style.display = state.subVol ? '' : 'none';
    $('pane-macd').style.display = state.subMACD ? '' : 'none';
    $('pane-rsi').style.display = state.subRSI ? '' : 'none';
    $('pane-kdj').style.display = state.subKDJ ? '' : 'none';
    $('pane-atr').style.display = state.subATR ? '' : 'none';

    // 1. 主图
    var mainChart = LC.createChart($('fc-main-chart'), baseChartOptions(pal, 430));
    state.charts.main = mainChart;

    if (state.chartType === 'candle') {
      var candleSeries = mainChart.addCandlestickSeries({
        upColor: pal.up,
        downColor: pal.down,
        borderUpColor: pal.up,
        borderDownColor: pal.down,
        wickUpColor: pal.up,
        wickDownColor: pal.down
      });
      candleSeries.setData(bars.map(function (b) {
        return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
      }));
    } else if (state.chartType === 'ha') {
      var haSeries = mainChart.addCandlestickSeries({
        upColor: pal.up,
        downColor: pal.down,
        borderUpColor: pal.up,
        borderDownColor: pal.down,
        wickUpColor: pal.up,
        wickDownColor: pal.down
      });
      haSeries.setData(ind.ha.map(function (b) {
        return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
      }));
    } else if (state.chartType === 'line') {
      var lineSeries = mainChart.addLineSeries({
        color: pal.up,
        lineWidth: 2,
        priceLineVisible: true
      });
      lineSeries.setData(bars.map(function (b) { return { time: b.time, value: b.close }; }));
    } else if (state.chartType === 'area') {
      var areaSeries = mainChart.addAreaSeries({
        lineColor: pal.up,
        topColor: pal.up + '66',
        bottomColor: pal.up + '05',
        lineWidth: 2
      });
      areaSeries.setData(bars.map(function (b) { return { time: b.time, value: b.close }; }));
    } else if (state.chartType === 'bar') {
      var barSeries = mainChart.addBarSeries({
        upColor: pal.up,
        downColor: pal.down
      });
      barSeries.setData(bars.map(function (b) {
        return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close };
      }));
    } else if (state.chartType === 'baseline') {
      var baseVal = bars.length ? bars[0].close : 100;
      var baseSeries = mainChart.addBaselineSeries({
        baseValue: { type: 'price', price: baseVal },
        topLineColor: pal.up,
        topFillColor1: pal.up + '55',
        topFillColor2: pal.up + '10',
        bottomLineColor: pal.down,
        bottomFillColor1: pal.down + '55',
        bottomFillColor2: pal.down + '10',
        lineWidth: 2
      });
      baseSeries.setData(bars.map(function (b) { return { time: b.time, value: b.close }; }));
    }

    if (state.indMA) {
      addLine(mainChart, ind.ma5, pal.ma5, 1, 'MA5');
      addLine(mainChart, ind.ma10, pal.ma10, 1, 'MA10');
      addLine(mainChart, ind.ma20, pal.ma20, 1, 'MA20');
      addLine(mainChart, ind.ma60, pal.ma60, 1, 'MA60');
      addLine(mainChart, ind.ma120, pal.ma120, 1, 'MA120');
    }
    if (state.indEMA) {
      addLine(mainChart, ind.ema12, pal.ema12, 1, 'EMA12');
      addLine(mainChart, ind.ema26, pal.ema26, 1, 'EMA26');
    }
    if (state.indBOLL) {
      addLine(mainChart, ind.boll.up, pal.bollUp, 1, 'BOLL UP');
      addLine(mainChart, ind.boll.mid, pal.bollMid, 1, 'BOLL MID');
      addLine(mainChart, ind.boll.dn, pal.bollDn, 1, 'BOLL DN');
    }
    if (state.indVWAP) {
      addLine(mainChart, ind.vwap, pal.vwap, 2, 'VWAP');
    }

    // 2. 成交量副图
    if (state.subVol) {
      var volChart = LC.createChart($('fc-vol-chart'), baseChartOptions(pal, 145));
      state.charts.vol = volChart;
      var volSeries = volChart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: ''
      });
      volSeries.setData(bars.map(function (b) {
        return {
          time: b.time,
          value: b.volume,
          color: b.close >= b.open ? pal.volUp : pal.volDn
        };
      }));
      addLine(volChart, ind.volMa5, pal.volMa5, 1, 'VMA5');
      addLine(volChart, ind.volMa10, pal.volMa10, 1, 'VMA10');
    }

    // 3. MACD
    if (state.subMACD) {
      var macdChart = LC.createChart($('fc-macd-chart'), baseChartOptions(pal, 145));
      state.charts.macd = macdChart;
      var histSeries = macdChart.addHistogramSeries({ priceScaleId: '' });
      histSeries.setData(ind.macd.hist.map(function (h) {
        return {
          time: h.time,
          value: h.value,
          color: h.value >= 0 ? pal.volUp : pal.volDn
        };
      }));
      addLine(macdChart, ind.macd.dif, pal.macdDif, 1, 'DIF');
      addLine(macdChart, ind.macd.dea, pal.macdDea, 1, 'DEA');
    }

    // 4. RSI
    if (state.subRSI) {
      var rsiChart = LC.createChart($('fc-rsi-chart'), baseChartOptions(pal, 145));
      state.charts.rsi = rsiChart;
      var r6 = addLine(rsiChart, ind.rsi6, pal.rsi6, 1, 'RSI6');
      addLine(rsiChart, ind.rsi12, pal.rsi12, 1, 'RSI12');
      addLine(rsiChart, ind.rsi24, pal.rsi24, 1, 'RSI24');
      if (r6) {
        r6.createPriceLine({ price: 70, color: 'rgba(239,83,80,0.5)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '70' });
        r6.createPriceLine({ price: 30, color: 'rgba(38,166,154,0.5)', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '30' });
      }
    }

    // 5. KDJ
    if (state.subKDJ) {
      var kdjChart = LC.createChart($('fc-kdj-chart'), baseChartOptions(pal, 145));
      state.charts.kdj = kdjChart;
      var kS = addLine(kdjChart, ind.kdj.k, pal.kdjK, 1, 'K');
      addLine(kdjChart, ind.kdj.d, pal.kdjD, 1, 'D');
      addLine(kdjChart, ind.kdj.j, pal.kdjJ, 1, 'J');
      if (kS) {
        kS.createPriceLine({ price: 80, color: 'rgba(239,83,80,0.45)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
        kS.createPriceLine({ price: 20, color: 'rgba(38,166,154,0.45)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
      }
    }

    // 6. ATR
    if (state.subATR) {
      var atrChart = LC.createChart($('fc-atr-chart'), baseChartOptions(pal, 145));
      state.charts.atr = atrChart;
      addLine(atrChart, ind.atrSeries, pal.atr, 1, 'ATR14');
    }

    syncAllCharts();
    fitAllCharts();

    var lastBar = bars[bars.length - 1] || null;
    updateTickerFromBar(lastBar, bars.length - 1);
    updatePeriodLabel();
    updateSummary(bars, ind, state.metrics);
    updateSignals(bars, ind);

    $('fc-stats').textContent =
      '周期 ' + state.period + ' · ' + bars.length + ' 根 K 线 · 原始 ' + daily.length + ' 条日线';

    if (recordHistory) pushHistory();
  }

  /* ============================================================
   * 行情条 / 统计 / 信号
   * ============================================================ */
  function updateTickerFromBar(bar, idx) {
    if (!bar) return;
    $('tk-date').textContent = bar.time;
    $('tk-open').textContent = fmtNum(bar.open);
    $('tk-high').textContent = fmtNum(bar.high);
    $('tk-low').textContent = fmtNum(bar.low);
    $('tk-close').textContent = fmtNum(bar.close);
    var prevClose = (idx != null && idx > 0) ? state.periodData[idx - 1].close : bar.open;
    var chg = bar.close - prevClose;
    var pct = prevClose ? (chg / prevClose) * 100 : 0;
    var chgEl = $('tk-chg');
    chgEl.textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)';
    chgEl.className = 'v ' + (chg >= 0 ? 'up' : 'down');
    $('tk-vol').textContent = fmtVol(bar.volume);
  }

  function updatePeriodLabel() {
    var map = { '1D': '日线', '1W': '周线', '1M': '月线' };
    $('fc-ticker-period').textContent = (map[state.period] || state.period) + ' · ' + state.periodData.length + ' 根';
    var typeMap = { candle: 'K线', ha: '平均K线', line: '折线', area: '面积', bar: '柱线', baseline: '基准线' };
    $('tag-main').textContent = (typeMap[state.chartType] || '主图') + ' · ' + (map[state.period] || state.period);
  }

  function updateSummary(bars, ind, metrics) {
    var el = $('fc-summary-body');
    if (!bars.length) { el.textContent = '等待数据'; return; }
    var first = bars[0], last = bars[bars.length - 1];
    var high = -Infinity, low = Infinity, totalVol = 0;
    bars.forEach(function (b) {
      if (b.high > high) high = b.high;
      if (b.low < low) low = b.low;
      totalVol += (b.volume || 0);
    });
    var periodChg = first.open ? ((last.close - first.open) / first.open * 100) : 0;
    var amplitude = first.open ? ((high - low) / first.open * 100) : 0;
    var atrLast = ind.atrSeries.length ? ind.atrSeries[ind.atrSeries.length - 1].value : 0;

    var items = [
      { k: '区间开盘', v: fmtNum(first.open) },
      { k: '区间收盘', v: fmtNum(last.close) },
      { k: '区间涨跌', v: (periodChg >= 0 ? '+' : '') + periodChg.toFixed(2) + '%', cls: periodChg >= 0 ? 'bull' : 'bear' },
      { k: '区间最高', v: fmtNum(high) },
      { k: '区间最低', v: fmtNum(low) },
      { k: '区间振幅', v: amplitude.toFixed(2) + '%' },
      { k: '总成交量', v: fmtVol(totalVol) },
      { k: 'ATR(14)', v: fmtNum(atrLast) }
    ];

    if (metrics) {
      items.push({ k: '最大回撤', v: '-' + metrics.maxDrawdown.toFixed(2) + '%', cls: 'bear' });
      items.push({ k: '年化波动率', v: metrics.annualVol.toFixed(2) + '%' });
      items.push({ k: '夏普(简)', v: metrics.sharpe.toFixed(2), cls: metrics.sharpe >= 0 ? 'bull' : 'bear' });
      items.push({ k: '涨/跌天数', v: metrics.upDays + ' / ' + metrics.downDays });
    }

    var html = '<div class="fc-kv-grid">';
    items.forEach(function (it) {
      html += '<div class="fc-kv"><span class="fc-k">' + escapeHtml(it.k) + '</span>' +
        '<span class="fc-v' + (it.cls ? ' ' + it.cls : '') + '">' + escapeHtml(it.v) + '</span></div>';
    });
    html += '</div>';
    el.innerHTML = html;
  }

  function updateSignals(bars, ind) {
    var el = $('fc-signals-body');
    if (bars.length < 2) { el.textContent = '数据不足'; return; }
    var sigs = [];
    var n = bars.length;

    if (ind.ma5.length >= 2 && ind.ma10.length >= 2) {
      var m5Prev = ind.ma5[ind.ma5.length - 2].value;
      var m10Prev = ind.ma10[ind.ma10.length - 2].value;
      var m5Now = ind.ma5[ind.ma5.length - 1].value;
      var m10Now = ind.ma10[ind.ma10.length - 1].value;
      if (m5Prev <= m10Prev && m5Now > m10Now) {
        sigs.push({ label: 'MA 金叉', desc: 'MA5 上穿 MA10，短期偏强', type: 'bull' });
      } else if (m5Prev >= m10Prev && m5Now < m10Now) {
        sigs.push({ label: 'MA 死叉', desc: 'MA5 下穿 MA10，短期转弱', type: 'bear' });
      } else {
        sigs.push({
          label: m5Now >= m10Now ? '短期多头' : '短期空头',
          desc: 'MA5 ' + m5Now.toFixed(2) + ' / MA10 ' + m10Now.toFixed(2),
          type: m5Now >= m10Now ? 'bull' : 'bear'
        });
      }
    }

    if (ind.macd.hist.length >= 2) {
      var hPrev = ind.macd.hist[ind.macd.hist.length - 2].value;
      var hNow = ind.macd.hist[ind.macd.hist.length - 1].value;
      var difNow = ind.macd.dif[ind.macd.dif.length - 1].value;
      var deaNow = ind.macd.dea[ind.macd.dea.length - 1].value;
      if (difNow > deaNow && hNow > hPrev) {
        sigs.push({ label: 'MACD 多头', desc: 'DIF 在 DEA 上方且红柱放大', type: 'bull' });
      } else if (difNow < deaNow && hNow < hPrev) {
        sigs.push({ label: 'MACD 空头', desc: 'DIF 在 DEA 下方且绿柱放大', type: 'bear' });
      } else {
        sigs.push({ label: 'MACD 震荡', desc: '柱体收敛，方向待选择', type: 'neutral' });
      }
    }

    if (ind.rsi6.length) {
      var rsi = ind.rsi6[ind.rsi6.length - 1].value;
      if (rsi >= 70) sigs.push({ label: 'RSI 超买', desc: 'RSI6 = ' + rsi.toFixed(1) + '，注意回调风险', type: 'bear' });
      else if (rsi <= 30) sigs.push({ label: 'RSI 超卖', desc: 'RSI6 = ' + rsi.toFixed(1) + '，关注反弹机会', type: 'bull' });
      else sigs.push({ label: 'RSI 中性', desc: 'RSI6 = ' + rsi.toFixed(1), type: 'neutral' });
    }

    if (ind.boll.up.length) {
      var lastClose = bars[n - 1].close;
      var up = ind.boll.up[ind.boll.up.length - 1].value;
      var dn = ind.boll.dn[ind.boll.dn.length - 1].value;
      if (lastClose >= up) sigs.push({ label: '触及上轨', desc: '收盘价靠近/突破 BOLL 上轨', type: 'bear' });
      else if (lastClose <= dn) sigs.push({ label: '触及下轨', desc: '收盘价靠近/跌破 BOLL 下轨', type: 'bull' });
      else sigs.push({ label: '布林带内', desc: '价格处于通道中部', type: 'neutral' });
    }

    if (ind.vwap.length && bars.length) {
      var lastC = bars[n - 1].close;
      var vwap = ind.vwap[ind.vwap.length - 1].value;
      sigs.push({
        label: lastC >= vwap ? '位于 VWAP 上方' : '位于 VWAP 下方',
        desc: '收盘 ' + lastC.toFixed(2) + ' / VWAP ' + vwap.toFixed(2),
        type: lastC >= vwap ? 'bull' : 'bear'
      });
    }

    var html = '';
    sigs.forEach(function (s) {
      html += '<div class="fc-sig-row">' +
        '<span class="fc-sig-badge ' + s.type + '">' + escapeHtml(s.label) + '</span>' +
        '<span>' + escapeHtml(s.desc) + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  /* ============================================================
   * 文件导入（Excel / CSV / JSON / TXT）
   * ============================================================ */
  function importFile(file) {
    if (!file) return;
    var name = file.name || '';
    var ext = name.toLowerCase().split('.').pop();

    if (ext === 'xlsx' || ext === 'xls') {
      if (!window.XLSX) { toast('xlsx.full.min.js 未加载'); return; }
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var data = new Uint8Array(e.target.result);
          var workbook = window.XLSX.read(data, { type: 'array' });
          var firstSheet = workbook.SheetNames[0];
          var sheet = workbook.Sheets[firstSheet];
          var rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1 });
          var bars = normalizeRowsToBars(rows);
          if (!bars.length) { toast('Excel 中未识别到有效行情数据'); return; }
          $('fc-data').value = formatBarsToCSV(bars);
          renderAll(true);
          toast('已从 Excel 导入 ' + bars.length + ' 条行情');
        } catch (err) {
          toast('Excel 解析失败：' + (err.message || err));
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      var textReader = new FileReader();
      textReader.onload = function (e) {
        $('fc-data').value = e.target.result;
        renderAll(true);
        toast('已导入 ' + name);
      };
      textReader.readAsText(file);
    }
  }

  $('fc-import-btn').addEventListener('click', function () {
    $('fc-file-input').click();
  });
  $('fc-file-input').addEventListener('change', function () {
    if (this.files && this.files[0]) importFile(this.files[0]);
    this.value = '';
  });

  /* 拖入文本区 */
  $('fc-data').addEventListener('dragover', function (e) {
    e.preventDefault();
    this.style.borderColor = 'var(--theme-accent)';
  });
  $('fc-data').addEventListener('dragleave', function () {
    this.style.borderColor = '';
  });
  $('fc-data').addEventListener('drop', function (e) {
    e.preventDefault();
    this.style.borderColor = '';
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      importFile(e.dataTransfer.files[0]);
    }
  });

  /* ============================================================
   * 导出 Excel (.xlsx)
   * ============================================================ */
  $('fc-download-xlsx').addEventListener('click', function () {
    if (!state.periodData || !state.periodData.length) { toast('暂无数据'); return; }
    if (!window.XLSX) { toast('xlsx.full.min.js 未加载'); return; }

    try {
      var bars = state.periodData;
      var ind = state.indicators || {};

      // 辅助映射 time -> 指标值
      function mapByTime(arr) {
        var m = {};
        (arr || []).forEach(function (x) { m[x.time] = x.value; });
        return m;
      }
      var mMa5 = mapByTime(ind.ma5);
      var mMa10 = mapByTime(ind.ma10);
      var mMa20 = mapByTime(ind.ma20);
      var mMa60 = mapByTime(ind.ma60);
      var mVwap = mapByTime(ind.vwap);
      var mDif = mapByTime(ind.macd && ind.macd.dif);
      var mDea = mapByTime(ind.macd && ind.macd.dea);
      var mHist = mapByTime(ind.macd && ind.macd.hist);
      var mRsi6 = mapByTime(ind.rsi6);
      var mRsi12 = mapByTime(ind.rsi12);
      var mRsi24 = mapByTime(ind.rsi24);
      var mBollUp = mapByTime(ind.boll && ind.boll.up);
      var mBollMid = mapByTime(ind.boll && ind.boll.mid);
      var mBollDn = mapByTime(ind.boll && ind.boll.dn);

      var header = [
        '日期', '开盘', '最高', '最低', '收盘', '成交量',
        'MA5', 'MA10', 'MA20', 'MA60', 'VWAP',
        'MACD_DIF', 'MACD_DEA', 'MACD_HIST',
        'RSI6', 'RSI12', 'RSI24',
        'BOLL_UP', 'BOLL_MID', 'BOLL_DN'
      ];

      var aoa = [header];
      bars.forEach(function (b) {
        var t = b.time;
        function val(m) { return m[t] !== undefined ? Number(m[t].toFixed(4)) : ''; }
        aoa.push([
          t, b.open, b.high, b.low, b.close, b.volume,
          val(mMa5), val(mMa10), val(mMa20), val(mMa60), val(mVwap),
          val(mDif), val(mDea), val(mHist),
          val(mRsi6), val(mRsi12), val(mRsi24),
          val(mBollUp), val(mBollMid), val(mBollDn)
        ]);
      });

      var ws = window.XLSX.utils.aoa_to_sheet(aoa);
      var wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, '行情与指标');

      // 第二张表：量化统计
      if (state.metrics) {
        var mt = state.metrics;
        var summaryAoa = [
          ['指标', '数值'],
          ['周期', state.period],
          ['K线数量', bars.length],
          ['区间涨跌幅(%)', Number(mt.totalReturn.toFixed(2))],
          ['最大回撤(%)', Number(mt.maxDrawdown.toFixed(2))],
          ['年化波动率(%)', Number(mt.annualVol.toFixed(2))],
          ['简化夏普比率', Number(mt.sharpe.toFixed(3))],
          ['上涨天数', mt.upDays],
          ['下跌天数', mt.downDays],
          ['涨跌天数比', Number(mt.winLossRatio.toFixed(3))]
        ];
        var ws2 = window.XLSX.utils.aoa_to_sheet(summaryAoa);
        window.XLSX.utils.book_append_sheet(wb, ws2, '量化统计');
      }

      window.XLSX.writeFile(wb, 'finance-analysis-' + state.period + '-' + Date.now() + '.xlsx');
      toast('已导出 Excel 工作簿');
    } catch (err) {
      toast('导出 Excel 失败：' + (err.message || err));
    }
  });

  /* ============================================================
   * 截图合成与导出
   * ============================================================ */
  function captureCompositeCanvas(includeAll, scale) {
    scale = scale || 2;
    var keys = includeAll
      ? ['main', 'vol', 'macd', 'rsi', 'kdj', 'atr']
      : ['main'];
    var chartsToUse = keys.map(function (k) { return state.charts[k]; }).filter(Boolean);
    if (!chartsToUse.length) return null;

    var shots = chartsToUse.map(function (c) {
      try { return c.takeScreenshot(); } catch (e) { return null; }
    }).filter(Boolean);
    if (!shots.length) return null;

    var totalW = 0, totalH = 0;
    shots.forEach(function (sc) {
      if (sc.width > totalW) totalW = sc.width;
      totalH += sc.height;
    });

    var out = document.createElement('canvas');
    out.width = Math.round(totalW * scale);
    out.height = Math.round(totalH * scale);
    var ctx = out.getContext('2d');
    var pal = getCurrentPalette();
    ctx.scale(scale, scale);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, totalW, totalH);

    var y = 0;
    shots.forEach(function (sc) {
      ctx.drawImage(sc, 0, y, sc.width, sc.height);
      y += sc.height;
    });
    return out;
  }

  function downloadPNG() {
    if (!state.charts.main) { toast('请先渲染图表'); return; }
    var scale = parseInt($('fc-png-scale').value, 10) || 2;
    var includeAll = $('fc-png-mode').value === 'all';
    var canvas = captureCompositeCanvas(includeAll, scale);
    if (!canvas) { toast('截图失败'); return; }
    canvas.toBlob(function (blob) {
      if (!blob) { toast('PNG 生成失败'); return; }
      downloadFile(blob, 'finance-chart-' + state.period + '-' + Date.now() + '.png', 'image/png');
      toast('已下载 PNG (' + scale + '×)');
    }, 'image/png');
  }

  function downloadStandaloneHTML() {
    if (!state.charts.main) { toast('请先渲染图表'); return; }
    var canvas = captureCompositeCanvas(true, 2);
    var pngUrl = canvas ? canvas.toDataURL('image/png') : '';
    var pal = getCurrentPalette();
    var bars = state.periodData;
    var last = bars[bars.length - 1];
    var first = bars[0];
    var high = -Infinity, low = Infinity, totalVol = 0;
    bars.forEach(function (b) {
      if (b.high > high) high = b.high;
      if (b.low < low) low = b.low;
      totalVol += (b.volume || 0);
    });
    var atr14 = state.indicators && state.indicators.atrSeries.length
      ? state.indicators.atrSeries[state.indicators.atrSeries.length - 1].value : 0;

    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>金融图表分析报告 - ' + escapeHtml(state.period) + '</title>\n' +
      '<style>\n' +
      'body{margin:0;background:' + pal.bg + ';color:' + pal.text + ';font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:20px;}\n' +
      '.wrap{max-width:1180px;margin:0 auto;}\n' +
      'h1{font-size:1.25rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;opacity:.7;margin-bottom:16px;}\n' +
      '.chart-img{width:100%;height:auto;border-radius:10px;border:1px solid rgba(128,128,128,.25);display:block;}\n' +
      '.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin:18px 0;}\n' +
      '.stat{padding:10px 12px;border:1px solid rgba(128,128,128,.25);border-radius:8px;}\n' +
      '.stat .k{font-size:.72rem;opacity:.65;display:block;}\n' +
      '.stat .v{font-size:.95rem;font-weight:700;font-family:monospace;}\n' +
      'table{width:100%;border-collapse:collapse;font-size:.78rem;margin-top:12px;}\n' +
      'th,td{padding:6px 8px;border-bottom:1px solid rgba(128,128,128,.2);text-align:right;font-family:monospace;}\n' +
      'th:first-child,td:first-child{text-align:left;}\n' +
      'th{opacity:.7;font-weight:600;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>金融图表分析报告</h1>\n' +
      '<div class="sub">周期：' + escapeHtml(state.period) + ' · K线数：' + bars.length +
      ' · 生成时间：' + new Date().toLocaleString() + '</div>\n' +
      (pngUrl ? '<img class="chart-img" src="' + pngUrl + '" alt="chart">' : '') +
      '<div class="stats">\n' +
      '<div class="stat"><span class="k">区间开盘</span><span class="v">' + fmtNum(first.open) + '</span></div>\n' +
      '<div class="stat"><span class="k">最新收盘</span><span class="v">' + fmtNum(last.close) + '</span></div>\n' +
      '<div class="stat"><span class="k">区间最高</span><span class="v">' + fmtNum(high) + '</span></div>\n' +
      '<div class="stat"><span class="k">区间最低</span><span class="v">' + fmtNum(low) + '</span></div>\n' +
      '<div class="stat"><span class="k">总成交量</span><span class="v">' + fmtVol(totalVol) + '</span></div>\n' +
      '<div class="stat"><span class="k">ATR(14)</span><span class="v">' + fmtNum(atr14) + '</span></div>\n' +
      '</div>\n' +
      '<table><thead><tr><th>日期</th><th>开</th><th>高</th><th>低</th><th>收</th><th>成交量</th></tr></thead><tbody>\n' +
      bars.slice(-60).reverse().map(function (b) {
        return '<tr><td>' + escapeHtml(b.time) + '</td><td>' + fmtNum(b.open) + '</td><td>' + fmtNum(b.high) +
          '</td><td>' + fmtNum(b.low) + '</td><td>' + fmtNum(b.close) + '</td><td>' + fmtVol(b.volume) + '</td></tr>';
      }).join('\n') +
      '\n</tbody></table>\n</div>\n</body>\n</html>';

    downloadFile(html, 'finance-report-' + state.period + '-' + Date.now() + '.html', 'text/html;charset=utf-8');
    toast('已下载独立 HTML 报告');
  }

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'finance_chart_history_v2';
  var historyData = [];
  try {
    var hs = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(hs)) historyData = hs.slice(0, 15);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 15))); } catch (e) {}
  }

  function pushHistory() {
    var snap = {
      time: Date.now(),
      chartType: state.chartType,
      period: state.period,
      theme: state.theme,
      indMA: state.indMA, indEMA: state.indEMA, indBOLL: state.indBOLL, indVWAP: state.indVWAP,
      subVol: state.subVol, subMACD: state.subMACD, subRSI: state.subRSI, subKDJ: state.subKDJ, subATR: state.subATR,
      count: state.rawData.length,
      dataText: state.dataText.slice(0, 4000)
    };
    if (historyData[0] && historyData[0].dataText === snap.dataText &&
        historyData[0].period === snap.period && historyData[0].chartType === snap.chartType &&
        Math.abs(historyData[0].time - snap.time) < 2000) {
      return;
    }
    historyData.unshift(snap);
    if (historyData.length > 15) historyData.length = 15;
    saveHistoryList();
    renderHistory();
  }

  function renderHistory() {
    $('fc-history-count').textContent = historyData.length;
    var el = $('fc-history-list');
    if (!historyData.length) {
      el.innerHTML = '<div class="fc-history-empty">暂无记录</div>';
      return;
    }
    var typeMap = { candle: 'K线', ha: '平均K', line: '折线', area: '面积', bar: '柱线', baseline: '基准线' };
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="fc-history-item" data-idx="' + idx + '">' +
        '<span class="fc-history-item-title">' +
          (typeMap[h.chartType] || h.chartType) + ' · ' + h.period + ' · ' + h.count + ' 根' +
        '</span>' +
        '<span class="fc-history-item-meta">' + ts + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  $('fc-history-list').addEventListener('click', function (e) {
    var item = e.target.closest('.fc-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    state.chartType = h.chartType;
    state.period = h.period;
    state.theme = h.theme;
    state.indMA = h.indMA; state.indEMA = h.indEMA; state.indBOLL = h.indBOLL; state.indVWAP = !!h.indVWAP;
    state.subVol = h.subVol; state.subMACD = h.subMACD; state.subRSI = h.subRSI;
    state.subKDJ = h.subKDJ; state.subATR = !!h.subATR;
    state.dataText = h.dataText;
    syncUIFromState();
    renderAll(false);
    toast('已恢复历史配置');
  });

  $('fc-history-clear').addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * UI 同步
   * ============================================================ */
  function syncStateFromUI() {
    state.theme = $('fc-theme').value;
    state.customColor = $('fc-custom-color').checked;
    state.upColor = $('fc-up-color').value;
    state.downColor = $('fc-down-color').value;
    state.indMA = $('fc-ind-ma').checked;
    state.indEMA = $('fc-ind-ema').checked;
    state.indBOLL = $('fc-ind-boll').checked;
    state.indVWAP = $('fc-ind-vwap').checked;
    state.subVol = $('fc-sub-vol').checked;
    state.subMACD = $('fc-sub-macd').checked;
    state.subRSI = $('fc-sub-rsi').checked;
    state.subKDJ = $('fc-sub-kdj').checked;
    state.subATR = $('fc-sub-atr').checked;
    state.dataText = $('fc-data').value;
  }

  function syncUIFromState() {
    $('fc-theme').value = state.theme;
    $('fc-custom-color').checked = state.customColor;
    $('fc-up-color').value = state.upColor;
    $('fc-down-color').value = state.downColor;
    $('fc-ind-ma').checked = state.indMA;
    $('fc-ind-ema').checked = state.indEMA;
    $('fc-ind-boll').checked = state.indBOLL;
    $('fc-ind-vwap').checked = state.indVWAP;
    $('fc-sub-vol').checked = state.subVol;
    $('fc-sub-macd').checked = state.subMACD;
    $('fc-sub-rsi').checked = state.subRSI;
    $('fc-sub-kdj').checked = state.subKDJ;
    $('fc-sub-atr').checked = state.subATR;
    $('fc-data').value = state.dataText;

    Array.prototype.forEach.call($('fcChartTypeGrid').children, function (b) {
      b.classList.toggle('active', b.dataset.type === state.chartType);
    });
    Array.prototype.forEach.call($('fcPeriodGrid').children, function (b) {
      b.classList.toggle('active', b.dataset.period === state.period);
    });
  }

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  $('fcChartTypeGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.fc-tab');
    if (!btn) return;
    state.chartType = btn.dataset.type;
    Array.prototype.forEach.call($('fcChartTypeGrid').children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderAll(false);
  });

  $('fcPeriodGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.fc-tab');
    if (!btn) return;
    state.period = btn.dataset.period;
    Array.prototype.forEach.call($('fcPeriodGrid').children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderAll(true);
  });

  ['fc-theme', 'fc-custom-color', 'fc-up-color', 'fc-down-color',
   'fc-ind-ma', 'fc-ind-ema', 'fc-ind-boll', 'fc-ind-vwap',
   'fc-sub-vol', 'fc-sub-macd', 'fc-sub-rsi', 'fc-sub-kdj', 'fc-sub-atr'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('change', function () { renderAll(false); });
  });

  $('fc-data').addEventListener('input', function () {
    clearTimeout($('fc-data')._t);
    $('fc-data')._t = setTimeout(function () { renderAll(false); }, 400);
  });

  document.querySelectorAll('[data-gen]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.dataset.gen;
      var count = parseInt($('fc-gen-count').value, 10) || 260;
      var base = parseFloat($('fc-gen-base').value) || 100;
      var bars = generateMockData(mode, count, base);
      $('fc-data').value = formatBarsToCSV(bars);
      renderAll(true);
      toast('已生成模拟行情（' + mode + ' · ' + count + ' 根）');
    });
  });

  $('fc-sample').addEventListener('click', function () {
    var bars = generateMockData('bull', 260, 100);
    $('fc-data').value = formatBarsToCSV(bars);
    renderAll(true);
    toast('已载入示例行情');
  });

  $('fc-clear').addEventListener('click', function () {
    $('fc-data').value = '';
    destroyCharts();
    state.rawData = [];
    state.periodData = [];
    $('fc-stats').textContent = '已清空';
    toast('已清空数据');
  });

  $('fc-render').addEventListener('click', function () {
    renderAll(true);
    toast('已重新渲染');
  });

  $('fc-fit').addEventListener('click', function () {
    fitAllCharts();
    toast('已适应视图');
  });

  $('fc-download-png').addEventListener('click', downloadPNG);
  $('fc-download-html').addEventListener('click', downloadStandaloneHTML);

  $('fc-copy-csv').addEventListener('click', function () {
    if (!state.rawData.length) { toast('暂无数据'); return; }
    copyText(formatBarsToCSV(state.rawData));
  });

  $('fc-copy-json').addEventListener('click', function () {
    if (!state.indicators) { toast('暂无指标数据'); return; }
    var payload = {
      period: state.period,
      chartType: state.chartType,
      metrics: state.metrics,
      bars: state.periodData,
      indicators: state.indicators
    };
    copyText(JSON.stringify(payload, null, 2));
  });

  /* 响应式 */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = $('fc-main-chart').clientWidth || 800;
      ['main', 'vol', 'macd', 'rsi', 'kdj', 'atr'].forEach(function (k) {
        if (state.charts[k]) state.charts[k].applyOptions({ width: w });
      });
    }, 150);
  });

  new MutationObserver(function () {
    if (state.theme === 'auto') {
      renderAll(false);
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderAll(true);
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      downloadPNG();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  state.dataText = formatBarsToCSV(generateMockData('bull', 260, 100));
  syncUIFromState();
  renderHistory();
  renderAll(true);
})();
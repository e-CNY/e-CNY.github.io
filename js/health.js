/* js/health.js - 增强版（Decimal.js 高精度） */
(function () {
  'use strict';

  /* ===== Decimal.js 高精度封装 ===== */
  var D = window.Decimal || null;

  function _num(v) { return typeof v === 'number' ? v : Number(v) || 0; }
  function _add(a, b) {
    if (D) { try { return new D(a).plus(b).toNumber(); } catch (e) {} }
    return _num(a) + _num(b);
  }
  function _sub(a, b) {
    if (D) { try { return new D(a).minus(b).toNumber(); } catch (e) {} }
    return _num(a) - _num(b);
  }
  function _mul(a, b) {
    if (D) { try { return new D(a).times(b).toNumber(); } catch (e) {} }
    return _num(a) * _num(b);
  }
  function _div(a, b) {
    if (D) { try { return new D(a).div(b).toNumber(); } catch (e) {} }
    return b === 0 ? 0 : _num(a) / _num(b);
  }
  function _pow(a, b) {
    if (D) { try { return new D(a).pow(b).toNumber(); } catch (e) {} }
    return Math.pow(_num(a), _num(b));
  }
  function _sqrt(a) {
    if (D) { try { return new D(a).sqrt().toNumber(); } catch (e) {} }
    return _num(a) < 0 ? 0 : Math.sqrt(_num(a));
  }
  function _log10(a) {
    if (D) { try { return new D(a).log(10).toNumber(); } catch (e) {} }
    return _num(a) <= 0 ? 0 : Math.log10(_num(a));
  }

  var STORAGE_KEY = 'tool.health.v2';
  var HISTORY_KEY = 'tool.health.history.v1';
  var MAX_HISTORY = 30;

  /* ============ DOM ============ */
  var genderSeg      = document.getElementById('genderSeg');
  var goalSeg        = document.getElementById('goalSeg');
  var ageEl          = document.getElementById('age');
  var heightEl       = document.getElementById('height');
  var weightEl       = document.getElementById('weight');
  var waistEl        = document.getElementById('waist');
  var activityEl     = document.getElementById('activity');
  var neckEl         = document.getElementById('neck');
  var hipEl          = document.getElementById('hip');
  var restHREl       = document.getElementById('restHR');
  var bpSysEl        = document.getElementById('bpSys');
  var bpDiaEl        = document.getElementById('bpDia');
  var glucoseEl      = document.getElementById('glucose');
  var calcBtn        = document.getElementById('calcBtn');
  var resultSection  = document.getElementById('resultSection');
  var resultContainer = document.getElementById('resultContainer');

  var presetExample  = document.getElementById('presetExample');
  var clearBtn       = document.getElementById('clearBtn');
  var copyAllBtn     = document.getElementById('copyAllBtn');
  var exportCsvBtn   = document.getElementById('exportCsvBtn');
  var shareBtn       = document.getElementById('shareBtn');
  var historyBtn     = document.getElementById('historyBtn');
  var printBtn       = document.getElementById('printBtn');
  var historyCountEl = document.getElementById('historyCount');
  var historyDrawer  = document.getElementById('historyDrawer');
  var historyBackdrop = document.getElementById('historyBackdrop');
  var historyListEl  = document.getElementById('historyList');
  var historyCloseEl = document.getElementById('historyClose');
  var historyClearEl = document.getElementById('historyClear');
  var toastEl        = document.getElementById('toast');

  var state = { gender: 'male', goal: 'maintain', lastResult: null };
  var history = [];
  var toastTimer = null;

  /* ============ 基础工具 ============ */
  function clamp(v, min, max) { if (isNaN(v)) return min; return Math.max(min, Math.min(max, v)); }
  function num(el, fallback) { var v = parseFloat(el.value); return isNaN(v) ? fallback : v; }
  function fmt1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function fmt0(v) { return Math.round(v).toString(); }
  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }
  function truncate(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✅ 已复制：' + truncate(text, 24));
    } catch (e) { showToast('❌ 复制失败'); }
  }
  function copyText(text) {
    if (!text) { showToast('没有可复制内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制：' + truncate(text, 24));
      }).catch(function () { fallbackCopy(text); });
    } else { fallbackCopy(text); }
  }

  /* ============ 计算核心（Decimal） ============ */
  function calcBMI(w, h) {
    var hm = _div(h, 100);
    return _div(w, _mul(hm, hm));
  }
  function bmiCategory(bmi) {
    if (bmi < 18.5) return { tag: '偏瘦', color: 'c-blue' };
    if (bmi < 24)   return { tag: '正常', color: 'c-green' };
    if (bmi < 28)   return { tag: '超重', color: 'c-orange' };
    return { tag: '肥胖', color: 'c-red' };
  }

  function calcBMR(gender, w, h, age) {
    var base = _add(_add(_mul(10, w), _mul(6.25, h)), _mul(-5, age));
    return gender === 'male' ? _add(base, 5) : _sub(base, 161);
  }
  function calcBMRHarrisBenedict(gender, w, h, age) {
    if (gender === 'male') {
      return _add(_add(_add(88.362, _mul(13.397, w)), _mul(4.799, h)), _mul(-5.677, age));
    }
    return _add(_add(_add(447.593, _mul(9.247, w)), _mul(3.098, h)), _mul(-4.330, age));
  }
  function calcBMRKatch(lbm) { return _add(370, _mul(21.6, lbm)); }

  function calcBodyFatNavy(gender, h, waist, neck, hip) {
    try {
      if (gender === 'male') {
        if (!waist || !neck || waist <= neck) return null;
        var bf = _sub(_sub(_mul(86.010, _log10(waist - neck)), _mul(70.041, _log10(h))), -36.76);
        return (bf > 0 && bf < 70) ? bf : null;
      } else {
        if (!waist || !neck || !hip) return null;
        var sum = _sub(_add(waist, hip), neck);
        if (sum <= 0) return null;
        var bfw = _sub(_sub(_mul(163.205, _log10(sum)), _mul(97.684, _log10(h))), 78.387);
        return (bfw > 0 && bfw < 75) ? bfw : null;
      }
    } catch (e) { return null; }
  }
  /* Deurenberg（基于 BMI + 年龄） */
  function calcBodyFatDeurenberg(gender, bmi, age) {
    var sex = gender === 'male' ? 1 : 0;
    var bf = _add(_add(_mul(1.20, bmi), _mul(0.23, age)), _mul(-10.8, sex) - 5.4);
    return (bf > 0 && bf < 75) ? bf : null;
  }
  /* YMCA（基于腰围体重） */
  function calcBodyFatYMCA(gender, w, waist) {
    if (!waist) return null;
    var bf;
    if (gender === 'male') {
      bf = _add(_add(_mul(-76.76, 0), _mul(4.15, waist)), _mul(-0.082, w)) - 98.42;
    } else {
      bf = _add(_add(_mul(0, 1), _mul(4.15, waist)), _mul(-0.082, w)) - 76.76;
    }
    return (bf > 0 && bf < 75) ? bf : null;
  }
  /* CUN-BAE（西班牙队队列，基于 BMI + 年龄 + 性别） */
  function calcBodyFatCUNBAE(gender, bmi, age) {
    var sex = gender === 'male' ? 0 : 1;
    var bf = -44.988
      + 0.503 * age
      + 10.689 * sex
      + 3.172 * bmi
      - 0.026 * bmi * bmi
      + 0.181 * bmi * sex
      - 0.02 * bmi * age
      - 0.005 * bmi * bmi * sex
      + 0.00021 * bmi * bmi * age;
    return (bf > 0 && bf < 75) ? bf : null;
  }

  function bodyFatCategory(gender, bf) {
    if (gender === 'male') {
      if (bf < 6)  return { tag: '必需偏低', color: 'c-blue' };
      if (bf < 14) return { tag: '运动员', color: 'c-green' };
      if (bf < 18) return { tag: '健康', color: 'c-green' };
      if (bf < 25) return { tag: '可接受', color: 'c-orange' };
      return { tag: '偏高', color: 'c-red' };
    } else {
      if (bf < 14) return { tag: '必需偏低', color: 'c-blue' };
      if (bf < 21) return { tag: '运动员', color: 'c-green' };
      if (bf < 25) return { tag: '健康', color: 'c-green' };
      if (bf < 32) return { tag: '可接受', color: 'c-orange' };
      return { tag: '偏高', color: 'c-red' };
    }
  }

  function calcWater(w, activity) {
    var mlPerKg = 30;
    if (activity >= 1.9) mlPerKg = 40;
    else if (activity >= 1.725) mlPerKg = 38;
    else if (activity >= 1.55) mlPerKg = 35;
    else if (activity >= 1.375) mlPerKg = 33;
    return _mul(w, mlPerKg);
  }

  function calcHeartRate(age) {
    var maxHR = _sub(208, _mul(0.7, age));
    return {
      max: maxHR,
      zones: [
        { name: '热身 / 恢复', cls: 'hr-z1', low: _mul(maxHR, 0.50), high: _mul(maxHR, 0.60) },
        { name: '燃脂',         cls: 'hr-z2', low: _mul(maxHR, 0.60), high: _mul(maxHR, 0.70) },
        { name: '有氧耐力',     cls: 'hr-z3', low: _mul(maxHR, 0.70), high: _mul(maxHR, 0.80) },
        { name: '无氧 / 力量',  cls: 'hr-z4', low: _mul(maxHR, 0.80), high: _mul(maxHR, 0.90) },
        { name: '极限',         cls: 'hr-z5', low: _mul(maxHR, 0.90), high: maxHR }
      ]
    };
  }
  /* Karvonen 心率储备 */
  function calcKarvonen(age, restHR) {
    var maxHR = _sub(208, _mul(0.7, age));
    var reserve = _sub(maxHR, restHR);
    return {
      max: maxHR,
      reserve: reserve,
      zones: [
        { name: 'Z1 恢复 (50-60%)',  cls: 'hr-z1', low: _add(restHR, _mul(reserve, 0.50)), high: _add(restHR, _mul(reserve, 0.60)) },
        { name: 'Z2 燃脂 (60-70%)',  cls: 'hr-z2', low: _add(restHR, _mul(reserve, 0.60)), high: _add(restHR, _mul(reserve, 0.70)) },
        { name: 'Z3 有氧 (70-80%)',  cls: 'hr-z3', low: _add(restHR, _mul(reserve, 0.70)), high: _add(restHR, _mul(reserve, 0.80)) },
        { name: 'Z4 无氧 (80-90%)',  cls: 'hr-z4', low: _add(restHR, _mul(reserve, 0.80)), high: _add(restHR, _mul(reserve, 0.90)) },
        { name: 'Z5 极限 (90-100%)', cls: 'hr-z5', low: _add(restHR, _mul(reserve, 0.90)), high: maxHR }
      ]
    };
  }

  function calcMacros(weight, tdee, goal) {
    var factor, ppk, fatPct;
    if (goal === 'cut')       { factor = 0.8; ppk = 2.2; fatPct = 0.25; }
    else if (goal === 'bulk') { factor = 1.1; ppk = 2.0; fatPct = 0.25; }
    else                      { factor = 1.0; ppk = 1.6; fatPct = 0.30; }
    var targetCal  = _mul(tdee, factor);
    var proteinG   = _mul(weight, ppk);
    var proteinCal = _mul(proteinG, 4);
    var fatCal     = _mul(targetCal, fatPct);
    var fatG       = _div(fatCal, 9);
    var carbCal    = Math.max(0, _sub(_sub(targetCal, proteinCal), fatCal));
    var carbG      = _div(carbCal, 4);
    return { cal: targetCal, proteinG: proteinG, fatG: fatG, carbG: carbG, factor: factor };
  }

  function calcLBM(weight, bfPct) { return _mul(weight, _sub(1, _div(bfPct, 100))); }
  function calcFFMI(lbm, hCm) { var m = _div(hCm, 100); return _div(lbm, _mul(m, m)); }
  function ffmiCategory(gender, ffmi) {
    if (gender === 'male') {
      if (ffmi < 18) return { tag: '偏低', color: 'c-blue' };
      if (ffmi < 20) return { tag: '正常', color: 'c-green' };
      if (ffmi < 22) return { tag: '肌肉发达', color: 'c-teal' };
      if (ffmi < 24) return { tag: '非常发达', color: 'c-orange' };
      return { tag: '顶级水平', color: 'c-purple' };
    } else {
      if (ffmi < 15) return { tag: '偏低', color: 'c-blue' };
      if (ffmi < 17) return { tag: '正常', color: 'c-green' };
      if (ffmi < 19) return { tag: '肌肉发达', color: 'c-teal' };
      if (ffmi < 21) return { tag: '非常发达', color: 'c-orange' };
      return { tag: '顶级水平', color: 'c-purple' };
    }
  }

  function calcWHtR(waist, hCm) { return _div(waist, hCm); }
  function whtrCategory(r) {
    if (r < 0.4) return { tag: '偏瘦', color: 'c-blue' };
    if (r < 0.5) return { tag: '健康', color: 'c-green' };
    if (r < 0.6) return { tag: '腹部肥胖', color: 'c-orange' };
    return { tag: '重度腹部肥胖', color: 'c-red' };
  }

  function calcWHR(waist, hip) { return _div(waist, hip); }
  function whrCategory(gender, r) {
    if (gender === 'male') {
      if (r < 0.85) return { tag: '偏低', color: 'c-blue' };
      if (r < 0.9)  return { tag: '健康', color: 'c-green' };
      if (r < 1.0)  return { tag: '风险升高', color: 'c-orange' };
      return { tag: '高风险', color: 'c-red' };
    } else {
      if (r < 0.75) return { tag: '偏低', color: 'c-blue' };
      if (r < 0.85) return { tag: '健康', color: 'c-green' };
      if (r < 0.9)  return { tag: '风险升高', color: 'c-orange' };
      return { tag: '高风险', color: 'c-red' };
    }
  }

  /* BRI 身体圆度指数（Thomas et al. 2013） */
  function calcBRI(waistCm, heightCm) {
    if (!waistCm || !heightCm) return null;
    var w = _div(waistCm, 100);
    var h = _div(heightCm, 100);
    var twoPi = _mul(2, Math.PI);
    var wc = _div(w, twoPi);
    var a = _pow(wc, 2);
    var b = _pow(_div(h, 2), 2);
    var ratio = _div(a, b);
    if (ratio >= 1) return null;
    var inner = _sqrt(_sub(1, ratio));
    return _sub(364.2, _mul(365.5, inner));
  }
  function briCategory(bri) {
    if (bri == null) return null;
    if (bri < 3.41) return { tag: '偏瘦', color: 'c-blue' };
    if (bri < 4.45) return { tag: '健康', color: 'c-green' };
    if (bri < 5.46) return { tag: '偏高', color: 'c-orange' };
    return { tag: '高（代谢风险）', color: 'c-red' };
  }

  /* ABSI 体型指数（Krakauer & Krakauer 2012） */
  function calcABSI(waistCm, heightCm, bmi) {
    if (!waistCm || !heightCm || !bmi) return null;
    var w = _div(waistCm, 100);
    var h = _div(heightCm, 100);
    var denom = _mul(_pow(bmi, _div(2, 3)), _sqrt(h));
    if (denom <= 0) return null;
    return _div(w, denom);
  }
  function absiCategory(gender, absi) {
    if (absi == null) return null;
    if (gender === 'male') {
      if (absi < 0.070) return { tag: '偏低', color: 'c-blue' };
      if (absi < 0.080) return { tag: '正常', color: 'c-green' };
      if (absi < 0.090) return { tag: '偏高', color: 'c-orange' };
      return { tag: '高风险', color: 'c-red' };
    } else {
      if (absi < 0.065) return { tag: '偏低', color: 'c-blue' };
      if (absi < 0.075) return { tag: '正常', color: 'c-green' };
      if (absi < 0.085) return { tag: '偏高', color: 'c-orange' };
      return { tag: '高风险', color: 'c-red' };
    }
  }

  /* 脉压差 & MAP */
  function calcPulsePressure(sys, dia) { return { pp: _sub(sys, dia), map: _add(dia, _div(_sub(sys, dia), 3)) }; }
  function ppCategory(pp) {
    if (pp < 30) return { tag: '偏低', color: 'c-blue', note: '脉压差 &lt; 30 mmHg，可能与低心排量相关' };
    if (pp < 50) return { tag: '正常', color: 'c-green', note: '脉压差 30-50 mmHg 属健康范围' };
    if (pp < 60) return { tag: '偏高', color: 'c-orange', note: '脉压差 50-60 mmHg，提示动脉硬化风险' };
    return { tag: '高危', color: 'c-red', note: '脉压差 ≥ 60 mmHg，强烈提示动脉硬化，建议就医' };
  }

  /* HbA1c / eAG 换算（Nathan 2008 公式） */
  function calcHbA1c(glucoseMmol) {
    if (!glucoseMmol || glucoseMmol <= 0) return null;
    // eAG(mmol/L) = 1.59 × A1c − 2.59 → A1c = (eAG + 2.59) / 1.59
    return _div(_add(glucoseMmol, 2.59), 1.59);
  }
  function a1cCategory(a1c) {
    if (a1c == null) return null;
    if (a1c < 5.7) return { tag: '正常', color: 'c-green', note: 'HbA1c &lt; 5.7%，非糖尿病范围' };
    if (a1c < 6.5) return { tag: '糖尿病前期', color: 'c-orange', note: '5.7%-6.4% 为糖尿病前期' };
    return { tag: '疑似糖尿病', color: 'c-red', note: '≥ 6.5% 提示糖尿病，需内分泌科确诊' };
  }

  function restHRCategory(hr) {
    if (hr < 40) return { tag: '异常偏低', color: 'c-red', note: '静息心率低于 40 次/分需医学评估' };
    if (hr < 50) return { tag: '心动过缓', color: 'c-orange', note: '如果是长期运动人群属正常，否则建议检查' };
    if (hr < 60) return { tag: '运动员级', color: 'c-purple', note: '心脏效率高，通常见于长期有氧训练人群' };
    if (hr < 70) return { tag: '优秀', color: 'c-green', note: '心肺功能良好，继续保持' };
    if (hr < 80) return { tag: '良好', color: 'c-green', note: '处于健康范围内' };
    if (hr < 90) return { tag: '一般', color: 'c-orange', note: '建议增加有氧运动，改善心肺功能' };
    return { tag: '偏高', color: 'c-red', note: '静息心率持续偏高，建议咨询医生' };
  }

  function bpCategory(sys, dia) {
    if (!sys || !dia) return null;
    var sLv, dLv;
    if (sys < 90) sLv = 0;
    else if (sys < 120) sLv = 1;
    else if (sys < 140) sLv = 2;
    else if (sys < 160) sLv = 3;
    else if (sys < 180) sLv = 4;
    else sLv = 5;
    if (dia < 60) dLv = 0;
    else if (dia < 80) dLv = 1;
    else if (dia < 90) dLv = 2;
    else if (dia < 100) dLv = 3;
    else if (dia < 110) dLv = 4;
    else dLv = 5;
    if (sLv === 0 && dLv === 0) return { tag: '低血压', color: 'c-blue', note: '低于 90/60 mmHg 属于低血压范围' };
    var level = Math.max(sLv, dLv);
    if (level === 0) level = 1;
    var labels = ['低血压', '正常', '正常高值', '1 级高血压', '2 级高血压', '3 级高血压'];
    var colors = ['c-blue', 'c-green', 'c-teal', 'c-orange', 'c-red', 'c-red'];
    var notes = [
      '低于 90/60 mmHg',
      '低于 120/80 mmHg，非常理想',
      '120-139 / 80-89 mmHg，需注意生活方式',
      '140-159 / 90-99 mmHg，建议就医并改善生活方式',
      '160-179 / 100-109 mmHg，建议尽快就医',
      '≥180 / ≥110 mmHg，请立即就医'
    ];
    return { tag: labels[level], color: colors[level], note: notes[level] };
  }

  function glucoseCategory(g) {
    if (g < 3.9) return { tag: '低血糖', color: 'c-blue', note: '空腹血糖低于 3.9 mmol/L' };
    if (g < 6.1) return { tag: '正常', color: 'c-green', note: '空腹血糖 3.9-6.1 mmol/L 属于正常' };
    if (g < 7.0) return { tag: '空腹血糖受损', color: 'c-orange', note: '6.1-7.0 mmol/L，属于糖尿病前期，建议就医' };
    return { tag: '疑似糖尿病', color: 'c-red', note: '≥7.0 mmol/L，建议到内分泌科复查' };
  }

  function calcVO2max(age, restHR) {
    var maxHR = _sub(208, _mul(0.7, age));
    return _mul(15.3, _div(maxHR, restHR));
  }
  function vo2Category(gender, age, vo2) {
    var base;
    if (gender === 'male') {
      if (age < 30) base = [40, 45, 52, 60];
      else if (age < 40) base = [38, 43, 49, 57];
      else if (age < 50) base = [35, 40, 46, 53];
      else if (age < 60) base = [32, 37, 42, 50];
      else base = [28, 33, 38, 45];
    } else {
      if (age < 30) base = [36, 40, 46, 53];
      else if (age < 40) base = [34, 38, 44, 50];
      else if (age < 50) base = [31, 35, 41, 47];
      else if (age < 60) base = [28, 32, 37, 43];
      else base = [24, 28, 33, 39];
    }
    if (vo2 < base[0]) return { tag: '差', color: 'c-red' };
    if (vo2 < base[1]) return { tag: '一般', color: 'c-orange' };
    if (vo2 < base[2]) return { tag: '良好', color: 'c-teal' };
    if (vo2 < base[3]) return { tag: '优秀', color: 'c-green' };
    return { tag: '运动员级', color: 'c-purple' };
  }

  function calcBSA(hCm, wKg) { return _sqrt(_div(_mul(hCm, wKg), 3600)); }

  function calcIdealWeights(gender, hCm) {
    var inches = _div(hCm, 2.54);
    var over60 = Math.max(0, _sub(inches, 60));
    var devine   = gender === 'male' ? _add(50, _mul(2.3, over60)) : _add(45.5, _mul(2.3, over60));
    var robinson = gender === 'male' ? _add(52, _mul(1.9, over60)) : _add(49, _mul(1.7, over60));
    var miller   = gender === 'male' ? _add(56.2, _mul(1.41, over60)) : _add(53.1, _mul(1.36, over60));
    var hamwi    = gender === 'male' ? _add(48, _mul(2.7, over60)) : _add(45.5, _mul(2.2, over60));
    return {
      devine: devine, robinson: robinson, miller: miller, hamwi: hamwi,
      avg: _div(_add(_add(devine, robinson), _add(miller, hamwi)), 4)
    };
  }

  /* 增肌潜力：FFMI 自然上限 男25 女22 */
  function calcMusclePotential(gender, ffmi, heightCm, weight) {
    var limit = gender === 'male' ? 25 : 22;
    if (ffmi == null) return null;
    var h = _div(heightCm, 100);
    var targetLBM = _mul(limit, _mul(h, h));
    var gap = _sub(targetLBM, _div(weight, 1));
    // 更准：目标瘦体重 = 上限 × h²
    var lbmNow = _mul(ffmi, _mul(h, h));
    var gapKg = _sub(targetLBM, lbmNow);
    return { limit: limit, targetLBM: targetLBM, currentLBM: lbmNow, gap: gapKg };
  }

  /* 健康综合评分（保留原逻辑） */
  function calcHealthScore(gender, bmi, bf, restHR, bpSys, bpDia, glucose) {
    var scores = [];
    if (bmi != null) {
      if (bmi >= 18.5 && bmi < 24) scores.push(100);
      else if (bmi >= 17 && bmi < 18.5) scores.push(78);
      else if (bmi >= 24 && bmi < 28) scores.push(72);
      else if (bmi >= 15 && bmi < 17) scores.push(55);
      else if (bmi >= 28 && bmi < 32) scores.push(52);
      else scores.push(30);
    }
    if (bf != null) {
      var lo = gender === 'male' ? 10 : 18;
      var hi = gender === 'male' ? 18 : 25;
      if (bf >= lo && bf <= hi) scores.push(100);
      else if (bf < lo) scores.push(Math.max(50, 100 - (lo - bf) * 8));
      else scores.push(Math.max(30, 100 - (bf - hi) * 6));
    }
    if (restHR != null) {
      if (restHR >= 50 && restHR <= 70) scores.push(100);
      else if (restHR > 70 && restHR <= 80) scores.push(82);
      else if (restHR > 80 && restHR <= 90) scores.push(62);
      else if (restHR > 90) scores.push(42);
      else if (restHR >= 40 && restHR < 50) scores.push(95);
      else scores.push(50);
    }
    if (bpSys != null && bpDia != null) {
      if (bpSys < 120 && bpDia < 80 && bpSys >= 90 && bpDia >= 60) scores.push(100);
      else if (bpSys < 140 && bpDia < 90) scores.push(72);
      else if (bpSys < 160 && bpDia < 100) scores.push(50);
      else scores.push(30);
    }
    if (glucose != null) {
      if (glucose >= 3.9 && glucose < 6.1) scores.push(100);
      else if ((glucose >= 6.1 && glucose < 7) || glucose < 3.9) scores.push(60);
      else scores.push(30);
    }
    if (scores.length === 0) return null;
    var sum = 0;
    for (var i = 0; i < scores.length; i++) sum += scores[i];
    return Math.round(sum / scores.length);
  }
  function scoreCategory(s) {
    if (s == null) return { tag: '—', color: 'c-blue' };
    if (s >= 85) return { tag: '优秀', color: 'c-green' };
    if (s >= 70) return { tag: '良好', color: 'c-teal' };
    if (s >= 55) return { tag: '一般', color: 'c-orange' };
    return { tag: '偏低', color: 'c-red' };
  }

  function calcBioAge(age, restHR, bmi) {
    if (restHR == null) return null;
    var delta = _mul(_sub(restHR, 65), 0.35);
    if (bmi != null) {
      if (bmi >= 30) delta = _add(delta, 3);
      else if (bmi >= 28) delta = _add(delta, 2);
      else if (bmi >= 24) delta = _add(delta, 1);
      else if (bmi < 18.5) delta = _add(delta, 1);
    }
    var bio = _add(age, delta);
    return Math.max(10, Math.round(bio * 10) / 10);
  }

  function sleepNeed(age) {
    if (age < 6) return { h: '10-13', note: '学龄前儿童' };
    if (age < 14) return { h: '9-11', note: '学龄儿童' };
    if (age < 18) return { h: '8-10', note: '青少年' };
    if (age < 65) return { h: '7-9', note: '成年' };
    return { h: '7-8', note: '老年' };
  }
  function stepNeed(activity) {
    if (activity >= 1.9) return '12,500–15,000+';
    if (activity >= 1.725) return '10,000–12,500';
    if (activity >= 1.55) return '8,000–10,000';
    if (activity >= 1.375) return '7,000–8,000';
    return '5,000–7,000';
  }

  var MET_TABLE = [
    { name: '走路 · 4 km/h 慢走',   met: 3.0 },
    { name: '走路 · 6 km/h 快走',   met: 4.3 },
    { name: '慢跑 · 8 km/h',        met: 8.3 },
    { name: '跑步 · 10 km/h',       met: 9.8 },
    { name: '跑步 · 12 km/h',       met: 11.8 },
    { name: '骑行 · 16 km/h',       met: 5.8 },
    { name: '骑行 · 20 km/h',       met: 8.0 },
    { name: '游泳（自由泳中等）',    met: 5.8 },
    { name: '游泳（蛙泳）',          met: 5.3 },
    { name: '跳绳',                  met: 11.0 },
    { name: 'HIIT 高强度间歇',       met: 8.0 },
    { name: '力量训练（中等强度）',  met: 3.5 },
    { name: '力量训练（大重量）',    met: 6.0 },
    { name: '瑜伽',                  met: 2.5 },
    { name: '太极',                  met: 3.0 },
    { name: '羽毛球',                met: 5.5 },
    { name: '篮球',                  met: 6.5 },
    { name: '足球',                  met: 7.0 },
    { name: '网球',                  met: 7.3 },
    { name: '乒乓球',                met: 4.0 },
    { name: '广场舞',                met: 4.5 },
    { name: '爬山（坡度适中）',      met: 6.5 },
    { name: '划船机（中等）',        met: 7.0 },
    { name: '家务 · 拖地',           met: 3.0 }
  ];

  /* ============ 卡片构造 ============ */
  function cardHealthScore(score) {
    if (score == null) return '';
    var cat = scoreCategory(score);
    var circumference = 2 * Math.PI * 38;
    var offset = circumference * (1 - score / 100);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🏆 健康综合评分</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div style="display:flex;align-items:center;gap:16px;">',
          '<svg viewBox="0 0 100 100" style="width:90px;height:90px;flex-shrink:0;">',
            '<circle cx="50" cy="50" r="38" fill="none" stroke="#ecdfc4" stroke-width="10"/>',
            '<circle cx="50" cy="50" r="38" fill="none" stroke="#8a5a2b" stroke-width="10" ',
              'stroke-dasharray="' + circumference + '" ',
              'stroke-dashoffset="' + offset + '" ',
              'stroke-linecap="round" transform="rotate(-90 50 50)"/>',
          '</svg>',
          '<div style="flex:1;">',
            '<div class="card-value">' + score + '<span class="unit">/ 100</span></div>',
            '<p class="card-note">综合 BMI、体脂、静息心率、血压、血糖等指标。缺失项自动跳过，评分按实际参与项归一。</p>',
          '</div>',
        '</div>',
      '</div>'
    ].join('');
  }

  function cardBioAge(age, bioAge) {
    if (bioAge == null) return '';
    var diff = bioAge - age;
    var tag, cls;
    if (diff <= -5) { tag = '明显更年轻'; cls = 'c-green'; }
    else if (diff <= -1) { tag = '略年轻'; cls = 'c-teal'; }
    else if (diff < 1) { tag = '与实际相同'; cls = 'c-green'; }
    else if (diff < 5) { tag = '略老'; cls = 'c-orange'; }
    else { tag = '偏老'; cls = 'c-red'; }
    var hint = diff < 0
      ? '身体状态比同龄人年轻 ' + Math.abs(diff).toFixed(1) + ' 岁'
      : diff > 0
        ? '身体状态比同龄人老 ' + diff.toFixed(1) + ' 岁'
        : '与实际年龄一致';
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⏳ 生理年龄估算</div>',
          '<span class="card-tag ' + cls + '">' + tag + '</span>',
        '</div>',
        '<div class="card-value">' + bioAge.toFixed(1) + '<span class="unit">岁</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">实际年龄</div>',
            '<div class="dual-value">' + age + '<span class="u">岁</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">差值</div>',
            '<div class="dual-value">' + (diff >= 0 ? '+' : '') + diff.toFixed(1) + '<span class="u">岁</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">' + hint + '。基于静息心率 + BMI 启发式估算，仅供参考。</p>',
      '</div>'
    ].join('');
  }

  function cardBMI(bmi) {
    var cat = bmiCategory(bmi);
    var pct = clamp(((bmi - 15) / 25) * 100, 0, 100);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📏 BMI 身体质量指数</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(bmi) + '<span class="unit">kg/m²</span></div>',
        '<div class="card-bar">',
          '<div class="card-bar-seg bmi-thin"   style="flex:3.5"></div>',
          '<div class="card-bar-seg bmi-normal" style="flex:5.5"></div>',
          '<div class="card-bar-seg bmi-over"   style="flex:4"></div>',
          '<div class="card-bar-seg bmi-obese"  style="flex:12"></div>',
          '<div class="card-bar-marker" style="left:' + pct + '%"></div>',
        '</div>',
        '<div class="card-bar-labels">',
          '<span style="flex:3.5">&lt;18.5</span>',
          '<span style="flex:5.5">正常</span>',
          '<span style="flex:4">超重</span>',
          '<span style="flex:12">肥胖</span>',
        '</div>',
        '<p class="card-note">按中国成人标准：18.5-24 正常，24-28 超重，≥28 肥胖。</p>',
      '</div>'
    ].join('');
  }

  function cardBMRCompare(bmrMifflin, bmrHB, bmrKatch) {
    var rows = [
      '<tr><td>Mifflin-St Jeor</td><td>' + fmt0(bmrMifflin) + ' kcal</td></tr>',
      '<tr><td>Harris-Benedict</td><td>' + fmt0(bmrHB) + ' kcal</td></tr>'
    ];
    if (bmrKatch != null) {
      rows.push('<tr><td>Katch-McArdle（按瘦体重）</td><td>' + fmt0(bmrKatch) + ' kcal</td></tr>');
    }
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🔥 基础代谢 BMR（多公式对比）</div>',
          '<span class="card-tag c-orange">静息消耗</span>',
        '</div>',
        '<div class="card-value">' + fmt0(bmrMifflin) + '<span class="unit">kcal/天 · 推荐</span></div>',
        '<table class="compare-table"><tbody>' + rows.join('') + '</tbody></table>',
        '<p class="card-note">Mifflin-St Jeor 是当前公认最准的估算公式。Katch-McArdle 需要体脂率，对肌肉量较大的人更准确。</p>',
      '</div>'
    ].join('');
  }

  function cardTDEE(tdee) {
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⚡ 每日总消耗 TDEE</div>',
          '<span class="card-tag c-purple">活动加成</span>',
        '</div>',
        '<div class="card-value">' + fmt0(tdee) + '<span class="unit">kcal/天</span></div>',
        '<p class="card-note">维持当前体重每天需摄入的总热量（BMR × 活动系数）。</p>',
      '</div>'
    ].join('');
  }

  function cardBSA(bsa) {
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📐 体表面积 BSA</div>',
          '<span class="card-tag c-teal">Mosteller</span>',
        '</div>',
        '<div class="card-value">' + bsa.toFixed(2) + '<span class="unit">m²</span></div>',
        '<p class="card-note">临床常用指标（如某些药物剂量按体表面积计算）。成人男性约 1.9 m²，女性约 1.6 m²。</p>',
      '</div>'
    ].join('');
  }

  function cardBRI(bri) {
    if (bri == null) return '';
    var cat = briCategory(bri);
    var pct = clamp(((bri - 1) / 6) * 100, 0, 100);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⭕ 身体圆度指数 BRI</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + bri.toFixed(2) + '</div>',
        '<div class="card-bar">',
          '<div class="card-bar-seg bmi-thin"   style="flex:2"></div>',
          '<div class="card-bar-seg bmi-normal" style="flex:1"></div>',
          '<div class="card-bar-seg bmi-over"   style="flex:1"></div>',
          '<div class="card-bar-seg bmi-obese"  style="flex:1"></div>',
          '<div class="card-bar-marker" style="left:' + pct + '%"></div>',
        '</div>',
        '<div class="card-bar-labels">',
          '<span style="flex:2">&lt;3.41</span>',
          '<span style="flex:1">3.41-4.45</span>',
          '<span style="flex:1">4.45-5.46</span>',
          '<span style="flex:1">≥5.46</span>',
        '</div>',
        '<p class="card-note">BRI（2013）基于腰围和身高计算，比 BMI 更准确地反映内脏脂肪与代谢风险。<span class="num">公式：364.2 − 365.5×√(1−(腰围/2π)²/(身高/2)²)</span></p>',
      '</div>'
    ].join('');
  }

  function cardABSI(absi, gender) {
    if (absi == null) return '';
    var cat = absiCategory(gender, absi);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🎯 体型指数 ABSI</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + absi.toFixed(4) + '</div>',
        '<p class="card-note">ABSI = 腰围 / (BMI^(2/3) × 身高^(1/2))，不受身高体重影响，专门反映腹部脂肪风险。' +
          (gender === 'male' ? '男性正常 &lt;0.080' : '女性正常 &lt;0.075') + '。</p>',
      '</div>'
    ].join('');
  }

  function cardBodyFat(gender, bf) {
    if (bf == null) return '';
    var cat = bodyFatCategory(gender, bf);
    var max = gender === 'male' ? 40 : 50;
    var pct = clamp((bf / max) * 100, 0, 100);
    var segs = gender === 'male'
      ? [
          { cls: 'bf-essential', flex: 6,  label: '<6' },
          { cls: 'bf-athlete',   flex: 8,  label: '6-14' },
          { cls: 'bf-fit',       flex: 4,  label: '14-18' },
          { cls: 'bf-average',   flex: 7,  label: '18-25' },
          { cls: 'bf-obese',     flex: 15, label: '≥25' }
        ]
      : [
          { cls: 'bf-essential', flex: 14, label: '<14' },
          { cls: 'bf-athlete',   flex: 7,  label: '14-21' },
          { cls: 'bf-fit',       flex: 4,  label: '21-25' },
          { cls: 'bf-average',   flex: 7,  label: '25-32' },
          { cls: 'bf-obese',     flex: 18, label: '≥32' }
        ];
    var segHtml = segs.map(function (s) {
      return '<div class="card-bar-seg ' + s.cls + '" style="flex:' + s.flex + '"></div>';
    }).join('');
    var labelHtml = segs.map(function (s) {
      return '<span style="flex:' + s.flex + '">' + s.label + '</span>';
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">💧 体脂率估算（US Navy）</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(bf) + '<span class="unit">%</span></div>',
        '<div class="card-bar">', segHtml,
          '<div class="card-bar-marker" style="left:' + pct + '%"></div>',
        '</div>',
        '<div class="card-bar-labels">' + labelHtml + '</div>',
        '<p class="card-note">基于 US Navy 公式（腰围' + (gender === 'female' ? ' + 臀围' : '') + ' + 颈围）估算，精度约 ±3-5%。</p>',
      '</div>'
    ].join('');
  }

  function cardBodyFatCompare(gender, bfNavy, bfDeur, bfYMCA, bfCUN) {
    if (bfNavy == null && bfDeur == null && bfCUN == null) return '';
    var rows = [];
    if (bfNavy != null) rows.push('<tr><td>US Navy（腰围颈围）</td><td>' + fmt1(bfNavy) + '%</td></tr>');
    if (bfDeur != null) rows.push('<tr><td>Deurenberg（BMI+年龄）</td><td>' + fmt1(bfDeur) + '%</td></tr>');
    if (bfYMCA != null) rows.push('<tr><td>YMCA（腰围+体重）</td><td>' + fmt1(bfYMCA) + '%</td></tr>');
    if (bfCUN != null)  rows.push('<tr><td>CUN-BAE（BMI+年龄+性别）</td><td>' + fmt1(bfCUN) + '%</td></tr>');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🔬 多公式体脂率对比</div>',
          '<span class="card-tag c-teal">交叉验证</span>',
        '</div>',
        '<table class="compare-table"><tbody>' + rows.join('') + '</tbody></table>',
        '<p class="card-note">不同公式误差约 ±3-5%。若几种方法结果接近，可信度更高。US Navy 通常最准。</p>',
      '</div>'
    ].join('');
  }

  function cardLBM(lbm, weight, bf) {
    if (lbm == null) return '';
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🏋️ 瘦体重 LBM</div>',
          '<span class="card-tag c-teal">肌肉+骨骼+器官</span>',
        '</div>',
        '<div class="card-value">' + fmt1(lbm) + '<span class="unit">kg</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">脂肪量</div>',
            '<div class="dual-value">' + fmt1(_sub(weight, lbm)) + '<span class="u">kg</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">脂肪占比</div>',
            '<div class="dual-value">' + fmt1(bf) + '<span class="u">%</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">瘦体重 = 体重 × (1 − 体脂率)。增肌训练时这个数字应该稳步上升。</p>',
      '</div>'
    ].join('');
  }

  function cardFFMI(gender, ffmi) {
    if (ffmi == null) return '';
    var cat = ffmiCategory(gender, ffmi);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">💪 FFMI 去脂体重指数</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(ffmi) + '</div>',
        '<p class="card-note">FFMI = 瘦体重 / 身高²。男性自然训练上限约 25，女性约 22。数值越高说明肌肉量越多。</p>',
      '</div>'
    ].join('');
  }

  function cardMusclePotential(mp) {
    if (!mp) return '';
    var gap = mp.gap;
    var tag, cls, note;
    if (gap <= 0) { tag = '已达上限'; cls = 'c-green'; note = '瘦体重已接近甚至超过自然训练上限，继续保持。'; }
    else if (gap < 3) { tag = '潜力接近上限'; cls = 'c-teal'; note = '距离自然上限仅 ' + fmt1(gap) + ' kg 瘦体重。'; }
    else if (gap < 8) { tag = '有增长空间'; cls = 'c-orange'; note = '还可增 ' + fmt1(gap) + ' kg 瘦体重，需要长期系统训练。'; }
    else { tag = '潜力较大'; cls = 'c-purple'; note = '距离上限还有 ' + fmt1(gap) + ' kg 瘦体重空间。'; }
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📈 增肌潜力评估</div>',
          '<span class="card-tag ' + cls + '">' + tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(gap > 0 ? gap : 0) + '<span class="unit">kg 瘦体重空间</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">当前瘦体重</div>',
            '<div class="dual-value">' + fmt1(mp.currentLBM) + '<span class="u">kg</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">自然上限瘦体重</div>',
            '<div class="dual-value">' + fmt1(mp.targetLBM) + '<span class="u">kg</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">' + note + ' 自然上限按 FFMI 男 25 / 女 22 估算，需要多年系统训练 + 营养 + 睡眠才能接近。</p>',
      '</div>'
    ].join('');
  }

  function cardWHtR(ratio) {
    if (ratio == null) return '';
    var cat = whtrCategory(ratio);
    var pct = clamp(((ratio - 0.35) / 0.35) * 100, 0, 100);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📐 腰高比 WHtR</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + ratio.toFixed(2) + '</div>',
        '<div class="card-bar">',
          '<div class="card-bar-seg whtr-thin"    style="flex:1"></div>',
          '<div class="card-bar-seg whtr-healthy" style="flex:1"></div>',
          '<div class="card-bar-seg whtr-over"    style="flex:1"></div>',
          '<div class="card-bar-seg whtr-obese"   style="flex:1"></div>',
          '<div class="card-bar-marker" style="left:' + pct + '%"></div>',
        '</div>',
        '<div class="card-bar-labels">',
          '<span style="flex:1">&lt;0.4</span>',
          '<span style="flex:1">0.4-0.5</span>',
          '<span style="flex:1">0.5-0.6</span>',
          '<span style="flex:1">≥0.6</span>',
        '</div>',
        '<p class="card-note">腰围 ÷ 身高。0.5 是重要分界线，超过即提示中心性肥胖。比 BMI 更能反映腹部脂肪风险。</p>',
      '</div>'
    ].join('');
  }

  function cardWHR(gender, ratio) {
    if (ratio == null) return '';
    var cat = whrCategory(gender, ratio);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📐 腰臀比 WHR</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + ratio.toFixed(2) + '</div>',
        '<p class="card-note">腰围 ÷ 臀围。WHO 建议：男性 &lt;0.9，女性 &lt;0.85 为健康。数值越高，心血管风险越大。</p>',
      '</div>'
    ].join('');
  }

  function cardIdealWeight(heightCm, weight) {
    var h = _div(heightCm, 100);
    var minW = _mul(18.5, _mul(h, h));
    var maxW = _mul(24, _mul(h, h));
    var inRange = weight >= minW && weight <= maxW;
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⚖️ 健康体重范围</div>',
          '<span class="card-tag ' + (inRange ? 'c-green' : 'c-orange') + '">' +
            (inRange ? '在范围内' : '超出范围') + '</span>',
        '</div>',
        '<div class="card-value sm">' + fmt1(minW) + ' – ' + fmt1(maxW) +
          '<span class="unit">kg</span></div>',
        '<p class="card-note">按中国 BMI 18.5-24 反推。当前体重 <strong>' + fmt1(weight) + ' kg</strong>。</p>',
      '</div>'
    ].join('');
  }

  function cardIdealWeightFormulas(gender, heightCm) {
    var w = calcIdealWeights(gender, heightCm);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📊 理想体重（多公式）</div>',
          '<span class="card-tag c-teal">均值 ' + fmt1(w.avg) + ' kg</span>',
        '</div>',
        '<table class="compare-table">',
          '<thead><tr><th>公式</th><th style="text-align:right">结果</th></tr></thead>',
          '<tbody>',
            '<tr><td>Devine（1974）</td><td>' + fmt1(w.devine) + ' kg</td></tr>',
            '<tr><td>Robinson（1983）</td><td>' + fmt1(w.robinson) + ' kg</td></tr>',
            '<tr><td>Miller（1983）</td><td>' + fmt1(w.miller) + ' kg</td></tr>',
            '<tr><td>Hamwi（1964）</td><td>' + fmt1(w.hamwi) + ' kg</td></tr>',
          '</tbody>',
        '</table>',
        '<p class="card-note">理想体重公式源于医学剂量计算，更偏向"标准体重"而非"最好看的体重"。实际目标建议结合体脂率与肌肉量。</p>',
      '</div>'
    ].join('');
  }

  function cardTargetTime(weight, minW, maxW) {
    var html = [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🎯 目标达成时间</div>'
    ];
    if (weight > maxW) {
      var lose = _sub(weight, maxW);
      var weeks = Math.ceil(_div(lose, 0.5));
      var months = _div(weeks, 4.3).toFixed(1);
      html.push('<span class="card-tag c-orange">需减重</span></div>');
      html.push('<div class="card-value">约 ' + weeks + ' 周<span class="unit">≈ ' + months + ' 月</span></div>');
      html.push('<p class="card-note">减掉 <strong>' + fmt1(lose) + ' kg</strong> 到达健康上限 ' + fmt1(maxW) + ' kg。按每周 0.5 kg 安全速度，通常需要 ' + weeks + ' 周，切勿急功近利。</p>');
    } else if (weight < minW) {
      var gain = _sub(minW, weight);
      var weeks2 = Math.ceil(_div(gain, 0.3));
      var months2 = _div(weeks2, 4.3).toFixed(1);
      html.push('<span class="card-tag c-blue">需增重</span></div>');
      html.push('<div class="card-value">约 ' + weeks2 + ' 周<span class="unit">≈ ' + months2 + ' 月</span></div>');
      html.push('<p class="card-note">增加 <strong>' + fmt1(gain) + ' kg</strong> 到达健康下限 ' + fmt1(minW) + ' kg。按每周 0.3 kg 速度，优先增肌。</p>');
    } else {
      html.push('<span class="card-tag c-green">已达标 ✓</span></div>');
      html.push('<div class="card-value">已达标<span class="unit">✓</span></div>');
      html.push('<p class="card-note">当前体重在健康范围内（' + fmt1(minW) + ' – ' + fmt1(maxW) + ' kg），继续保持饮食与运动即可。</p>');
    }
    html.push('</div>');
    return html.join('');
  }

  /* 体重变化预测（3500 kcal ≈ 0.45 kg 脂肪） */
  function cardWeightProjection(weight, tdee, goal, macros) {
    if (!tdee || !macros) return '';
    var delta = _sub(macros.cal, tdee); // 目标摄入 - TDEE
    var kgPerWeek = _div(_mul(delta, 7), 7700); // 用 7700 kcal/kg 更准
    var cat, cls, note;
    if (Math.abs(kgPerWeek) < 0.1) { cat = '维持'; cls = 'c-green'; note = '热量基本平衡，体重将维持不变。'; }
    else if (kgPerWeek < 0) { cat = '下降趋势'; cls = 'c-orange'; note = '每周预计减 ' + fmt1(Math.abs(kgPerWeek)) + ' kg。'; }
    else { cat = '上升趋势'; cls = 'c-blue'; note = '每周预计增 ' + fmt1(kgPerWeek) + ' kg。'; }
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">📉 体重变化预测</div>',
          '<span class="card-tag ' + cls + '">' + cat + '</span>',
        '</div>',
        '<div class="card-value">' + (kgPerWeek >= 0 ? '+' : '') + kgPerWeek.toFixed(2) + '<span class="unit">kg / 周</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">目标热量</div>',
            '<div class="dual-value">' + fmt0(macros.cal) + '<span class="u">kcal</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">每日热量差</div>',
            '<div class="dual-value">' + (delta >= 0 ? '+' : '') + fmt0(delta) + '<span class="u">kcal</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">' + note + ' 按 7700 kcal ≈ 1 kg 脂肪估算，实际受水分与肌肉量影响波动。</p>',
      '</div>'
    ].join('');
  }

  function cardMacros(macros, goal) {
    var goalLabel = goal === 'cut' ? '减脂期' : goal === 'bulk' ? '增肌期' : '维持期';
    var perMeal = fmt0(_div(macros.proteinG, 3));
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🍽️ 三大营养素建议</div>',
          '<span class="card-tag c-orange">' + goalLabel + ' · ' + fmt0(macros.cal) + ' kcal</span>',
        '</div>',
        '<div class="macro-grid">',
          '<div class="macro-item macro-protein">',
            '<div class="macro-value">' + fmt0(macros.proteinG) + '<span class="u">g</span></div>',
            '<div class="macro-label">蛋白质</div>',
          '</div>',
          '<div class="macro-item macro-carb">',
            '<div class="macro-value">' + fmt0(macros.carbG) + '<span class="u">g</span></div>',
            '<div class="macro-label">碳水化合物</div>',
          '</div>',
          '<div class="macro-item macro-fat">',
            '<div class="macro-value">' + fmt0(macros.fatG) + '<span class="u">g</span></div>',
            '<div class="macro-label">脂肪</div>',
          '</div>',
        '</div>',
        '<p class="card-note">蛋白质每日约 <strong>' + fmt0(macros.proteinG) + ' g</strong>，分 3 餐每餐约 <strong>' + perMeal + ' g</strong>。优先瘦肉 / 鸡胸 / 鱼虾 / 蛋 / 豆制品；碳水优先全谷物、薯类；脂肪优先坚果、橄榄油、牛油果。</p>',
      '</div>'
    ].join('');
  }

  /* 三餐热量分配 */
  function cardCalorieBreakdown(macros, goal) {
    if (!macros) return '';
    var goalLabel = goal === 'cut' ? '减脂期' : goal === 'bulk' ? '增肌期' : '维持期';
    var meals = [
      { name: '🌅 早餐', pct: 0.30, note: '启动代谢，蛋白质占全天 25-30%' },
      { name: '☀️ 午餐', pct: 0.40, note: '主力餐，碳水与蛋白质兼顾' },
      { name: '🌙 晚餐', pct: 0.30, note: '训练后 2 小时内优先安排' }
    ];
    var rows = meals.map(function (m) {
      var cal = _mul(macros.cal, m.pct);
      var pro = _mul(macros.proteinG, m.pct);
      var carb = _mul(macros.carbG, m.pct);
      var fat = _mul(macros.fatG, m.pct);
      return [
        '<tr>',
          '<td>' + m.name + '<br><span class="cell-sub">' + m.note + '</span></td>',
          '<td class="num">' + fmt0(cal) + '</td>',
          '<td class="num">' + fmt0(pro) + '</td>',
          '<td class="num">' + fmt0(carb) + '</td>',
          '<td class="num">' + fmt0(fat) + '</td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🍱 三餐热量分配</div>',
          '<span class="card-tag c-teal">' + goalLabel + '</span>',
        '</div>',
        '<div style="overflow-x:auto;">',
        '<table class="met-table">',
          '<thead><tr>',
            '<th>餐次</th>',
            '<th style="text-align:right">千卡</th>',
            '<th style="text-align:right">蛋白(g)</th>',
            '<th style="text-align:right">碳水(g)</th>',
            '<th style="text-align:right">脂肪(g)</th>',
          '</tr></thead>',
          '<tbody>' + rows + '</tbody>',
        '</table>',
        '</div>',
        '<p class="card-note">经典 3:4:3 分配。减脂期可调整为 3:4:3 或 3:5:2；增肌期推荐 3:4:3 并加大训练后餐。训练日可将碳水 50% 集中在训练前后。</p>',
      '</div>'
    ].join('');
  }

  /* 纤维 / 钠 / 咖啡因 / 酒精 */
  function cardNutritionLimits(weight) {
    var fiber = _mul(14, _div(2000, 1000)); // 14g/1000kcal, 按 2000kcal 基准
    var fiberG = Math.round(fiber);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🧂 每日摄入建议与上限</div>',
          '<span class="card-tag c-teal">营养守则</span>',
        '</div>',
        '<table class="compare-table">',
          '<thead><tr><th>项目</th><th>推荐</th></tr></thead>',
          '<tbody>',
            '<tr><td>膳食纤维</td><td>' + fiberG + ' g（14g / 1000kcal）</td></tr>',
            '<tr><td>钠</td><td>≤ 2000 mg（WHO）</td></tr>',
            '<tr><td>添加糖</td><td>≤ 25 g（<10% 总能量）</td></tr>',
            '<tr><td>饱和脂肪</td><td>≤ 总能量 10%</td></tr>',
            '<tr><td>咖啡因</td><td>≤ 400 mg（≈ 4 杯美式）</td></tr>',
            '<tr><td>酒精（男）</td><td>≤ 2 标准杯 / 天</td></tr>',
            '<tr><td>酒精（女）</td><td>≤ 1 标准杯 / 天</td></tr>',
            '<tr><td>饮水</td><td>见上文推荐</td></tr>',
          '</tbody>',
        '</table>',
        '<p class="card-note">纤维可降胆固醇、稳定血糖。钠过量升血压。酒精无安全剂量，越少越好。1 标准杯 ≈ 14 g 纯酒精（啤酒 350ml / 红酒 150ml / 白酒 45ml）。</p>',
      '</div>'
    ].join('');
  }

  /* 睡眠周期 */
  function cardSleepCycle() {
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🌙 睡眠周期计算</div>',
          '<span class="card-tag c-purple">90 分钟周期</span>',
        '</div>',
        '<p class="card-note" style="margin-top:0;">成人一个睡眠周期约 90 分钟。建议完成 5 个周期（7.5h）+ 15 分钟入睡准备。倒推最佳入睡时间：</p>',
        '<table class="compare-table">',
          '<thead><tr><th>起床时间</th><th>推荐入睡</th></tr></thead>',
          '<tbody>',
            '<tr><td>06:00</td><td>22:15</td></tr>',
            '<tr><td>06:30</td><td>22:45</td></tr>',
            '<tr><td>07:00</td><td>23:15</td></tr>',
            '<tr><td>07:30</td><td>23:45</td></tr>',
            '<tr><td>08:00</td><td>00:15</td></tr>',
          '</tbody>',
        '</table>',
        '<p class="card-note">按 5 周期（7.5h）+ 15 min 入睡准备倒推。若周期内被叫醒，易出现"睡眠惯性"困倦。4 周期（6h）也可接受。</p>',
      '</div>'
    ].join('');
  }

  /* 跑步配速参考（从 VO2max 推导） */
  function cardRunningPace(vo2max) {
    if (vo2max == null) return '';
    // 用 %VO2max 估算可持续配速。speed(m/min) = (VO2% × VO2max - 3.5) / 0.2
    function pace(vPct) {
      var vo2 = _mul(vo2max, vPct);
      var speed = _div(_sub(vo2, 3.5), 0.2); // m/min
      if (speed <= 0) return null;
      var minPerKm = _div(1000, speed);
      var m = Math.floor(minPerKm);
      var s = Math.round(_mul(_sub(minPerKm, m), 60));
      if (s === 60) { m++; s = 0; }
      return { min: m, sec: s, kmh: _mul(_div(60, minPerKm), 1) };
    }
    var zones = [
      { name: '轻松跑 (E)',   pct: 0.65, cls: 'pace-e' },
      { name: '马拉松 (M)',   pct: 0.78, cls: 'pace-m' },
      { name: '节奏跑 (T)',   pct: 0.86, cls: 'pace-t' },
      { name: '间歇 (I)',     pct: 0.95, cls: 'pace-i' },
      { name: '重复 (R)',     pct: 1.02, cls: 'pace-r' }
    ];
    var rows = zones.map(function (z) {
      var p = pace(z.pct);
      if (!p) return '';
      var paceStr = p.min + "'" + String(p.sec).padStart(2, '0') + '"';
      return [
        '<tr>',
          '<td><span class="pace-dot ' + z.cls + '"></span>' + z.name + '</td>',
          '<td class="num">' + paceStr + ' / km</td>',
          '<td class="num">' + p.kmh.toFixed(1) + ' km/h</td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🏃 跑步配速参考</div>',
          '<span class="card-tag c-teal">基于 VO2max ' + fmt1(vo2max) + '</span>',
        '</div>',
        '<div style="overflow-x:auto;">',
        '<table class="met-table">',
          '<thead><tr>',
            '<th>训练强度</th>',
            '<th style="text-align:right">配速</th>',
            '<th style="text-align:right">时速</th>',
          '</tr></thead>',
          '<tbody>' + rows + '</tbody>',
        '</table>',
        '</div>',
        '<p class="card-note">基于 Daniels 跑步公式近似推导（speed = (VO2%×VO2max−3.5)/0.2）。E 为日常跑量，M 为马拉松配速，T 为乳酸阈值跑，I 为间歇，R 为短距离重复跑。实际配速因天气、坡度、个人状态而异。</p>',
      '</div>'
    ].join('');
  }

  /* 饮水时间表 */
  function cardWaterSchedule(waterMl) {
    if (!waterMl) return '';
    var slots = [
      { t: '07:00', pct: 0.10, note: '起床后第一杯' },
      { t: '09:30', pct: 0.15, note: '上午工作间隙' },
      { t: '12:00', pct: 0.20, note: '午餐前' },
      { t: '14:30', pct: 0.15, note: '午后提神' },
      { t: '17:00', pct: 0.15, note: '运动前' },
      { t: '19:30', pct: 0.15, note: '晚餐后' },
      { t: '21:30', pct: 0.10, note: '睡前 1 小时（少量）' }
    ];
    var rows = slots.map(function (s) {
      var ml = Math.round(_mul(waterMl, s.pct));
      return '<tr><td>' + s.t + '</td><td class="num">' + ml + ' ml</td><td><span class="cell-sub">' + s.note + '</span></td></tr>';
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⏰ 饮水时间表</div>',
          '<span class="card-tag c-teal">共 ' + fmt1(_div(waterMl, 1000)) + ' L</span>',
        '</div>',
        '<div style="overflow-x:auto;">',
        '<table class="met-table">',
          '<thead><tr><th>时间</th><th style="text-align:right">量</th><th>建议</th></tr></thead>',
          '<tbody>' + rows + '</tbody>',
        '</table>',
        '</div>',
        '<p class="card-note">少量多次优于一次性牛饮。运动日 / 高温天额外增加 500-1000 ml。睡前 1 小时减少饮水可避免夜起。</p>',
      '</div>'
    ].join('');
  }

  function cardWater(ml) {
    var liters = _div(ml, 1000);
    var cups = Math.round(_div(ml, 250));
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🚰 每日饮水推荐</div>',
          '<span class="card-tag c-teal">基础</span>',
        '</div>',
        '<div class="card-value">' + fmt1(liters) + '<span class="unit">L / 天</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">约合</div>',
            '<div class="dual-value">' + cups + '<span class="u">杯</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">每杯</div>',
            '<div class="dual-value">250<span class="u">ml</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">按体重 + 活动水平估算。运动出汗、天热时额外补充，少量多次效果最佳。</p>',
      '</div>'
    ].join('');
  }

  function cardSleep(age) {
    var s = sleepNeed(age);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">😴 推荐睡眠时长</div>',
          '<span class="card-tag c-purple">' + s.note + '</span>',
        '</div>',
        '<div class="card-value sm">' + s.h + '<span class="unit">小时 / 天</span></div>',
        '<p class="card-note">美国国家睡眠基金会建议：成年人 7-9 小时，老年人 7-8 小时。长期睡眠不足会升高肥胖、心血管风险。</p>',
      '</div>'
    ].join('');
  }

  function cardSteps(activity) {
    var s = stepNeed(activity);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">👟 每日步数建议</div>',
          '<span class="card-tag c-teal">按活动水平</span>',
        '</div>',
        '<div class="card-value sm">' + s + '<span class="unit">步 / 天</span></div>',
        '<p class="card-note">WHO 建议每周 150-300 分钟中等强度运动。步数是最容易量化的日常活动指标，目标可循序渐进。</p>',
      '</div>'
    ].join('');
  }

  function cardRestHR(hr) {
    if (hr == null) return '';
    var cat = restHRCategory(hr);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">💓 静息心率评估</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + hr + '<span class="unit">次/分</span></div>',
        '<p class="card-note">' + cat.note + '。正常成人 60-100 次/分；长期运动人群可低至 40-50。</p>',
      '</div>'
    ].join('');
  }

  function cardBP(sys, dia) {
    if (sys == null || dia == null) return '';
    var cat = bpCategory(sys, dia);
    if (!cat) return '';
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🩺 血压评估</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + sys + '/' + dia + '<span class="unit">mmHg</span></div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">收缩压（高压）</div>',
            '<div class="dual-value">' + sys + '<span class="u">mmHg</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">舒张压（低压）</div>',
            '<div class="dual-value">' + dia + '<span class="u">mmHg</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">' + cat.note + '。参考中国高血压防治指南 2024。</p>',
      '</div>'
    ].join('');
  }

  function cardPulsePressure(sys, dia) {
    if (sys == null || dia == null) return '';
    var pp = calcPulsePressure(sys, dia);
    var cat = ppCategory(pp.pp);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">💗 脉压差 &amp; 平均动脉压</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="dual">',
          '<div class="dual-item">',
            '<div class="dual-label">脉压差 PP</div>',
            '<div class="dual-value">' + fmt0(pp.pp) + '<span class="u">mmHg</span></div>',
          '</div>',
          '<div class="dual-item">',
            '<div class="dual-label">平均动脉压 MAP</div>',
            '<div class="dual-value">' + fmt0(pp.map) + '<span class="u">mmHg</span></div>',
          '</div>',
        '</div>',
        '<p class="card-note">' + cat.note + '。MAP = 舒张压 + 脉压差/3，正常 70-105 mmHg，反映器官灌注压。</p>',
      '</div>'
    ].join('');
  }

  function cardHeartZones(zones, maxHR) {
    var rows = zones.map(function (z, i) {
      return [
        '<div class="hr-zone ' + z.cls + '">',
          '<span class="hr-zone-idx">' + (i + 1) + '</span>',
          '<span class="hr-zone-name">' + z.name + '</span>',
          '<span class="hr-zone-bpm">' + Math.round(z.low) + '–' + Math.round(z.high) + ' 次/分</span>',
        '</div>'
      ].join('');
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">❤️ 心率训练区间（最大心率法）</div>',
          '<span class="card-tag c-red">最大 ' + Math.round(maxHR) + '</span>',
        '</div>',
        '<div class="hr-zones">' + rows + '</div>',
        '<p class="card-note">最大心率按 Tanaka 公式 208 − 0.7×年龄 估算（比 220-年龄 更准确）。</p>',
      '</div>'
    ].join('');
  }

  function cardKarvonen(karv) {
    if (!karv) return '';
    var rows = karv.zones.map(function (z, i) {
      return [
        '<div class="hr-zone ' + z.cls + '">',
          '<span class="hr-zone-idx">' + (i + 1) + '</span>',
          '<span class="hr-zone-name">' + z.name + '</span>',
          '<span class="hr-zone-bpm">' + Math.round(z.low) + '–' + Math.round(z.high) + '</span>',
        '</div>'
      ].join('');
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">⚡ Karvonen 心率储备法</div>',
          '<span class="card-tag c-purple">储备 ' + Math.round(karv.reserve) + '</span>',
        '</div>',
        '<div class="hr-zones">' + rows + '</div>',
        '<p class="card-note">Karvonen 公式：目标心率 = 静息心率 + (最大心率 − 静息心率) × 强度%。比单纯用最大心率百分比更精准，能反映个人心肺水平。适合长期训练者参考。</p>',
      '</div>'
    ].join('');
  }

  function cardVO2(gender, age, restHR, vo2) {
    if (vo2 == null) return '';
    var cat = vo2Category(gender, age, vo2);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🫁 最大摄氧量估算</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(vo2) + '<span class="unit">ml/kg/min</span></div>',
        '<p class="card-note">Uth-Sørensen 公式：15.3 × (最大心率 ÷ 静息心率)。反映心肺耐力，是健康与长寿的重要预测指标。误差较大，仅供参考。</p>',
      '</div>'
    ].join('');
  }

  function cardMET(weight) {
    var rows = MET_TABLE.map(function (m) {
      var perHour = Math.round(_mul(m.met, weight));
      var per30 = Math.round(_div(perHour, 2));
      return [
        '<tr>',
          '<td>' + m.name + '</td>',
          '<td class="num">' + m.met.toFixed(1) + '</td>',
          '<td class="num">' + per30 + '</td>',
          '<td class="num">' + perHour + '</td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🏃 常见运动热量消耗（按当前体重 ' + fmt1(weight) + ' kg 估算）</div>',
        '</div>',
        '<div style="overflow-x:auto;">',
        '<table class="met-table">',
          '<thead><tr>',
            '<th>运动</th>',
            '<th style="text-align:right">MET</th>',
            '<th style="text-align:right">30 分钟</th>',
            '<th style="text-align:right">1 小时</th>',
          '</tr></thead>',
          '<tbody>' + rows + '</tbody>',
        '</table>',
        '</div>',
        '<p class="card-note">MET 为代谢当量，数值越大强度越高。公式：kcal = MET × 体重(kg) × 时间(小时)。</p>',
      '</div>'
    ].join('');
  }

  function cardGlucose(g) {
    if (g == null) return '';
    var cat = glucoseCategory(g);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🩸 空腹血糖评估</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + fmt1(g) + '<span class="unit">mmol/L</span></div>',
        '<div class="card-bar">',
          '<div class="card-bar-seg bmi-thin"   style="flex:1"></div>',
          '<div class="card-bar-seg bmi-normal" style="flex:3"></div>',
          '<div class="card-bar-seg bmi-over"   style="flex:1"></div>',
          '<div class="card-bar-seg bmi-obese"  style="flex:2"></div>',
          '<div class="card-bar-marker" style="left:' + clamp((g / 10) * 100, 0, 100) + '%"></div>',
        '</div>',
        '<div class="card-bar-labels">',
          '<span style="flex:1">&lt;3.9</span>',
          '<span style="flex:3">正常</span>',
          '<span style="flex:1">受损</span>',
          '<span style="flex:2">≥7.0</span>',
        '</div>',
        '<p class="card-note">' + cat.note + '。参考中国 2 型糖尿病防治指南。建议空腹 8 小时以上采血。</p>',
      '</div>'
    ].join('');
  }

  function cardHbA1c(a1c) {
    if (a1c == null) return '';
    var cat = a1cCategory(a1c);
    return [
      '<div class="result-card">',
        '<div class="card-head">',
          '<div class="card-title">🧪 糖化血红蛋白估算（HbA1c）</div>',
          '<span class="card-tag ' + cat.color + '">' + cat.tag + '</span>',
        '</div>',
        '<div class="card-value">' + a1c.toFixed(1) + '<span class="unit">%</span></div>',
        '<p class="card-note">从空腹血糖反推（Nathan 2008 公式）。' + cat.note + '。实际 HbA1c 反映近 2-3 个月平均血糖，空腹血糖只是瞬时值，可能有偏差。建议以医院检测为准。</p>',
      '</div>'
    ].join('');
  }

  /* ============ 主计算 ============ */
  function calculate() {
    if (!ageEl.value || !heightEl.value || !weightEl.value) {
      alert('请填写年龄、身高和体重');
      return;
    }

    var age     = clamp(num(ageEl, 25), 10, 120);
    var height  = clamp(num(heightEl, 170), 100, 250);
    var weight  = clamp(num(weightEl, 65), 20, 300);
    var waist   = num(waistEl, 0);
    var neck    = num(neckEl, 0);
    var hip     = num(hipEl, 0);
    var restHR  = num(restHREl, 0);
    var bpSys   = num(bpSysEl, 0);
    var bpDia   = num(bpDiaEl, 0);
    var glucose = num(glucoseEl, 0);
    var activity= parseFloat(activityEl.value) || 1.55;

    var bmi     = calcBMI(weight, height);
    var bmr     = calcBMR(state.gender, weight, height, age);
    var bmrHB   = calcBMRHarrisBenedict(state.gender, weight, height, age);
    var tdee    = _mul(bmr, activity);
    var bodyFat = calcBodyFatNavy(state.gender, height, waist, neck, hip);
    var bfDeur  = calcBodyFatDeurenberg(state.gender, bmi, age);
    var bfYMCA  = calcBodyFatYMCA(state.gender, weight, waist);
    var bfCUN   = calcBodyFatCUNBAE(state.gender, bmi, age);
    var lbm     = bodyFat != null ? calcLBM(weight, bodyFat) : null;
    var bmrKatch = lbm != null ? calcBMRKatch(lbm) : null;
    var ffmi    = lbm != null ? calcFFMI(lbm, height) : null;
    var whtr    = waist > 0 ? calcWHtR(waist, height) : null;
    var whr     = (waist > 0 && hip > 0) ? calcWHR(waist, hip) : null;
    var bri     = calcBRI(waist, height);
    var absi    = (waist > 0) ? calcABSI(waist, height, bmi) : null;
    var waterMl = calcWater(weight, activity);
    var hr      = calcHeartRate(age);
    var karv    = (restHR > 30 && restHR < 150) ? calcKarvonen(age, restHR) : null;
    var macros  = calcMacros(weight, tdee, state.goal);
    var vo2     = (restHR > 30 && restHR < 150) ? calcVO2max(age, restHR) : null;
    var bsa     = calcBSA(height, weight);
    var h       = _div(height, 100);
    var minW    = _mul(18.5, _mul(h, h));
    var maxW    = _mul(24, _mul(h, h));
    var score   = calcHealthScore(state.gender, bmi, bodyFat, restHR || null, bpSys || null, bpDia || null, glucose || null);
    var bioAge  = calcBioAge(age, restHR || null, bmi);
    var a1c     = glucose > 0 ? calcHbA1c(glucose) : null;
    var muscleP = calcMusclePotential(state.gender, ffmi, height, weight);

    state.lastResult = {
      gender: state.gender, age: age, height: height, weight: weight,
      bmi: bmi, bmr: bmr, tdee: tdee, bodyFat: bodyFat, lbm: lbm,
      restHR: restHR, bpSys: bpSys, bpDia: bpDia, glucose: glucose, a1c: a1c,
      waterMl: waterMl, macros: macros, score: score, bioAge: bioAge,
      activity: activity, goal: state.goal, bri: bri, absi: absi,
      ffmi: ffmi, vo2: vo2
    };

    /* 顶部摘要条 */
    var summaryHtml = '<div class="summary-strip">';
    if (score != null) {
      var sc = scoreCategory(score);
      summaryHtml += '<div class="summary-tile score">' +
        '<div class="summary-tile-label">🏆 健康综合评分</div>' +
        '<div class="summary-tile-value">' + score + '<span class="unit">/ 100</span></div>' +
        '<div class="summary-tile-sub">' + sc.tag + ' · 综合 BMI / 体脂 / 心率 / 血压 / 血糖</div>' +
      '</div>';
    }
    if (bioAge != null) {
      var diff = bioAge - age;
      summaryHtml += '<div class="summary-tile age">' +
        '<div class="summary-tile-label">⏳ 生理年龄估算</div>' +
        '<div class="summary-tile-value">' + bioAge.toFixed(1) + '<span class="unit">岁</span></div>' +
        '<div class="summary-tile-sub">实际 ' + age + ' 岁 · ' +
          (diff < 0 ? '年轻 ' + Math.abs(diff).toFixed(1) + ' 岁' :
           diff > 0 ? '偏老 ' + diff.toFixed(1) + ' 岁' : '与实际一致') + '</div>' +
      '</div>';
    }
    summaryHtml += '</div>';

    var groups = [
      {
        title: '📊 身体基础',
        cards: [
          cardBMI(bmi),
          cardBMRCompare(bmr, bmrHB, bmrKatch),
          cardTDEE(tdee),
          cardBSA(bsa),
          cardBRI(bri),
          cardABSI(absi, state.gender)
        ]
      },
      {
        title: '🏃 身体成分',
        cards: [
          cardBodyFat(state.gender, bodyFat),
          cardBodyFatCompare(state.gender, bodyFat, bfDeur, bfYMCA, bfCUN),
          cardLBM(lbm, weight, bodyFat),
          cardFFMI(state.gender, ffmi),
          cardMusclePotential(muscleP),
          cardWHtR(whtr),
          cardWHR(state.gender, whr)
        ]
      },
      {
        title: '🎯 目标与营养',
        cards: [
          cardIdealWeight(height, weight),
          cardIdealWeightFormulas(state.gender, height),
          cardTargetTime(weight, minW, maxW),
          cardWeightProjection(weight, tdee, state.goal, macros),
          cardMacros(macros, state.goal),
          cardCalorieBreakdown(macros, state.goal),
          cardNutritionLimits(weight),
          cardWater(waterMl),
          cardWaterSchedule(waterMl)
        ]
      },
      {
        title: '💤 生活方式',
        cards: [
          cardSleep(age),
          cardSleepCycle(),
          cardSteps(activity)
        ]
      },
      {
        title: '❤️ 心血管健康',
        cards: [
          cardRestHR(restHR),
          cardBP(bpSys, bpDia),
          cardPulsePressure(bpSys, bpDia),
          cardVO2(state.gender, age, restHR, vo2),
          cardHeartZones(hr.zones, hr.max),
          cardKarvonen(karv)
        ]
      },
      {
        title: '🏋️ 运动消耗（按体重估算）',
        cards: [
          cardMET(weight),
          cardRunningPace(vo2)
        ],
        wide: true
      },
      {
        title: '🩺 代谢健康',
        cards: [
          cardGlucose(glucose),
          cardHbA1c(a1c)
        ]
      }
    ];

    var html = summaryHtml;
    groups.forEach(function (g) {
      var visibleCards = g.cards.filter(function (c) { return c && c.length > 0; });
      if (visibleCards.length === 0) return;
      html += '<div class="group-block">';
      html += '<h2 class="group-title">' + g.title + '</h2>';
      html += '<div class="card-grid' + (g.wide ? ' wide' : '') + '>';
      html += visibleCards.join('');
      html += '</div></div>';
    });

    if (!html) {
      alert('未能计算出结果，请检查输入');
      return;
    }

    resultContainer.innerHTML = html;
    resultSection.hidden = false;

    setTimeout(function () {
      resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);

    saveInputs();
    updateURL();
  }

  /* ============ 事件 ============ */
  genderSeg.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-value]');
    if (!btn) return;
    Array.prototype.forEach.call(genderSeg.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    state.gender = btn.dataset.value;
    document.body.classList.toggle('gender-female', state.gender === 'female');
    saveInputs();
  });

  goalSeg.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-value]');
    if (!btn) return;
    Array.prototype.forEach.call(goalSeg.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    state.goal = btn.dataset.value;
    saveInputs();
  });

  calcBtn.addEventListener('click', calculate);

  [ageEl, heightEl, weightEl, waistEl, neckEl, hipEl, restHREl, bpSysEl, bpDiaEl, glucoseEl].forEach(function (el) {
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); calculate(); }
    });
  });

  /* ============ 快捷预设 ============ */
  var PRESETS = {
    adult_male: {
      gender: 'male', age: 30, height: 175, weight: 72,
      waist: 82, neck: 38, hip: '', activity: '1.55', goal: 'maintain',
      restHR: 65, bpSys: 120, bpDia: 78, glucose: 5.2
    },
    adult_female: {
      gender: 'female', age: 28, height: 162, weight: 58,
      waist: 72, neck: 32, hip: 92, activity: '1.375', goal: 'maintain',
      restHR: 70, bpSys: 115, bpDia: 75, glucose: 4.9
    },
    athlete_male: {
      gender: 'male', age: 26, height: 178, weight: 75,
      waist: 78, neck: 40, hip: '', activity: '1.725', goal: 'bulk',
      restHR: 52, bpSys: 118, bpDia: 72, glucose: 4.8
    },
    obese_male: {
      gender: 'male', age: 45, height: 172, weight: 95,
      waist: 105, neck: 42, hip: '', activity: '1.2', goal: 'cut',
      restHR: 88, bpSys: 145, bpDia: 95, glucose: 6.8
    }
  };

  function applyPreset(preset) {
    var p = PRESETS[preset];
    if (!p) return;
    state.gender = p.gender;
    Array.prototype.forEach.call(genderSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === p.gender);
    });
    document.body.classList.toggle('gender-female', p.gender === 'female');
    ageEl.value = p.age;
    heightEl.value = p.height;
    weightEl.value = p.weight;
    waistEl.value = p.waist;
    neckEl.value = p.neck;
    hipEl.value = p.hip;
    activityEl.value = p.activity;
    state.goal = p.goal;
    Array.prototype.forEach.call(goalSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === p.goal);
    });
    restHREl.value = p.restHR;
    bpSysEl.value = p.bpSys;
    bpDiaEl.value = p.bpDia;
    glucoseEl.value = p.glucose;
    saveInputs();
    calculate();
  }

  document.querySelectorAll('.preset-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyPreset(btn.dataset.preset);
      showToast('已应用预设：' + btn.textContent.trim());
    });
  });

  presetExample.addEventListener('click', function () {
    applyPreset('adult_male');
    showToast('💡 已填入典型男性示例');
  });

  /* ============ 清空 ============ */
  clearBtn.addEventListener('click', function () {
    if (!confirm('清空所有输入？')) return;
    ageEl.value = '25';
    heightEl.value = '170';
    weightEl.value = '65';
    waistEl.value = '';
    neckEl.value = '';
    hipEl.value = '';
    restHREl.value = '';
    bpSysEl.value = '';
    bpDiaEl.value = '';
    glucoseEl.value = '';
    activityEl.value = '1.375';
    state.gender = 'male';
    state.goal = 'maintain';
    Array.prototype.forEach.call(genderSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === 'male');
    });
    Array.prototype.forEach.call(goalSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === 'maintain');
    });
    document.body.classList.remove('gender-female');
    resultSection.hidden = true;
    state.lastResult = null;
    clearURL();
    saveInputs();
    showToast('🧹 已清空');
  });

  /* ============ 复制全部 ============ */
  copyAllBtn.addEventListener('click', function () {
    var r = state.lastResult;
    if (!r) { showToast('请先计算'); return; }
    var lines = [
      '💪 健康计算器报告',
      '─────────────────',
      '性别：' + (r.gender === 'male' ? '男' : '女') + ' · 年龄：' + r.age + ' 岁 · 身高：' + r.height + ' cm · 体重：' + r.weight + ' kg',
      '活动水平系数：' + r.activity + ' · 目标：' + ({ cut: '减脂', maintain: '保持', bulk: '增肌' }[r.goal] || r.goal),
      ''
    ];
    if (r.score != null) lines.push('🏆 健康综合评分：' + r.score + ' / 100');
    if (r.bioAge != null) lines.push('⏳ 生理年龄估算：' + r.bioAge.toFixed(1) + ' 岁（实际 ' + r.age + ' 岁）');
    lines.push('📏 BMI：' + fmt1(r.bmi) + ' kg/m²');
    lines.push('🔥 BMR：' + fmt0(r.bmr) + ' kcal/天');
    lines.push('⚡ TDEE：' + fmt0(r.tdee) + ' kcal/天');
    if (r.bri != null) lines.push('⭕ BRI：' + r.bri.toFixed(2));
    if (r.absi != null) lines.push('🎯 ABSI：' + r.absi.toFixed(4));
    if (r.bodyFat != null) lines.push('💧 体脂率：' + fmt1(r.bodyFat) + '%');
    if (r.lbm != null) lines.push('🏋️ 瘦体重：' + fmt1(r.lbm) + ' kg');
    if (r.ffmi != null) lines.push('💪 FFMI：' + fmt1(r.ffmi));
    lines.push('🚰 每日饮水：' + fmt1(_div(r.waterMl, 1000)) + ' L');
    lines.push('🍽️ 三大营养素：蛋白 ' + fmt0(r.macros.proteinG) + 'g / 碳水 ' + fmt0(r.macros.carbG) + 'g / 脂肪 ' + fmt0(r.macros.fatG) + 'g（' + fmt0(r.macros.cal) + ' kcal）');
    if (r.restHR) lines.push('💓 静息心率：' + r.restHR + ' 次/分');
    if (r.bpSys && r.bpDia) lines.push('🩺 血压：' + r.bpSys + '/' + r.bpDia + ' mmHg');
    if (r.glucose) lines.push('🩸 空腹血糖：' + fmt1(r.glucose) + ' mmol/L');
    if (r.a1c) lines.push('🧪 HbA1c 估算：' + r.a1c.toFixed(1) + '%');
    if (r.vo2) lines.push('🫁 VO2max 估算：' + fmt1(r.vo2) + ' ml/kg/min');
    lines.push('');
    lines.push('⚠️ 仅供参考，不构成医疗建议。');
    copyText(lines.join('\n'));
  });

  /* ============ 导出 CSV ============ */
  exportCsvBtn.addEventListener('click', function () {
    var r = state.lastResult;
    if (!r) { showToast('请先计算'); return; }
    var lines = [];
    lines.push('项目,数值,单位');
    lines.push('性别,' + (r.gender === 'male' ? '男' : '女') + ',');
    lines.push('年龄,' + r.age + ',岁');
    lines.push('身高,' + r.height + ',cm');
    lines.push('体重,' + r.weight + ',kg');
    lines.push('活动系数,' + r.activity + ',');
    lines.push('目标,' + ({ cut: '减脂', maintain: '保持', bulk: '增肌' }[r.goal] || r.goal) + ',');
    if (r.score != null) lines.push('健康评分,' + r.score + ',/100');
    if (r.bioAge != null) lines.push('生理年龄,' + r.bioAge.toFixed(1) + ',岁');
    lines.push('BMI,' + fmt1(r.bmi) + ',kg/m²');
    lines.push('BMR,' + fmt0(r.bmr) + ',kcal/天');
    lines.push('TDEE,' + fmt0(r.tdee) + ',kcal/天');
    if (r.bri != null) lines.push('BRI,' + r.bri.toFixed(2) + ',');
    if (r.absi != null) lines.push('ABSI,' + r.absi.toFixed(4) + ',');
    if (r.bodyFat != null) lines.push('体脂率,' + fmt1(r.bodyFat) + ',%');
    if (r.lbm != null) lines.push('瘦体重,' + fmt1(r.lbm) + ',kg');
    if (r.ffmi != null) lines.push('FFMI,' + fmt1(r.ffmi) + ',');
    lines.push('每日饮水,' + fmt1(_div(r.waterMl, 1000)) + ',L');
    lines.push('目标热量,' + fmt0(r.macros.cal) + ',kcal');
    lines.push('蛋白质,' + fmt0(r.macros.proteinG) + ',g');
    lines.push('碳水化合物,' + fmt0(r.macros.carbG) + ',g');
    lines.push('脂肪,' + fmt0(r.macros.fatG) + ',g');
    if (r.restHR) lines.push('静息心率,' + r.restHR + ',次/分');
    if (r.bpSys && r.bpDia) lines.push('血压,' + r.bpSys + '/' + r.bpDia + ',mmHg');
    if (r.glucose) lines.push('空腹血糖,' + fmt1(r.glucose) + ',mmol/L');
    if (r.a1c) lines.push('HbA1c估算,' + r.a1c.toFixed(1) + ',%');
    if (r.vo2) lines.push('VO2max,' + fmt1(r.vo2) + ',ml/kg/min');

    var csv = lines.join('\r\n');
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    var d = new Date();
    var ts = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'health-' + ts + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    showToast('📤 已导出 CSV');
  });

  /* ============ 分享 ============ */
  shareBtn.addEventListener('click', function () {
    var sp = new URLSearchParams();
    sp.set('g', state.gender);
    sp.set('a', ageEl.value);
    sp.set('h', heightEl.value);
    sp.set('w', weightEl.value);
    if (waistEl.value) sp.set('wa', waistEl.value);
    if (neckEl.value) sp.set('ne', neckEl.value);
    if (hipEl.value) sp.set('hi', hipEl.value);
    sp.set('ac', activityEl.value);
    sp.set('go', state.goal);
    if (restHREl.value) sp.set('hr', restHREl.value);
    if (bpSysEl.value) sp.set('bs', bpSysEl.value);
    if (bpDiaEl.value) sp.set('bd', bpDiaEl.value);
    if (glucoseEl.value) sp.set('gl', glucoseEl.value);
    var url = location.origin + location.pathname + '#' + sp.toString();
    copyText(url);
  });

  function updateURL() {
    try {
      var sp = new URLSearchParams();
      sp.set('g', state.gender);
      sp.set('a', ageEl.value);
      sp.set('h', heightEl.value);
      sp.set('w', weightEl.value);
      if (waistEl.value) sp.set('wa', waistEl.value);
      if (neckEl.value) sp.set('ne', neckEl.value);
      if (hipEl.value) sp.set('hi', hipEl.value);
      sp.set('ac', activityEl.value);
      sp.set('go', state.goal);
      if (restHREl.value) sp.set('hr', restHREl.value);
      if (bpSysEl.value) sp.set('bs', bpSysEl.value);
      if (bpDiaEl.value) sp.set('bd', bpDiaEl.value);
      if (glucoseEl.value) sp.set('gl', glucoseEl.value);
      var url = location.pathname + '#' + sp.toString();
      history.replaceState(null, '', url);
    } catch (e) { /* ignore */ }
  }
  function clearURL() {
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
  }

  function loadFromURL() {
    try {
      var hash = location.hash.replace(/^#/, '');
      if (!hash) return false;
      var sp = new URLSearchParams(hash);
      if (sp.get('g') === 'female') {
        state.gender = 'female';
        Array.prototype.forEach.call(genderSeg.children, function (b) {
          b.classList.toggle('active', b.dataset.value === 'female');
        });
        document.body.classList.add('gender-female');
      }
      if (sp.get('a')) ageEl.value = sp.get('a');
      if (sp.get('h')) heightEl.value = sp.get('h');
      if (sp.get('w')) weightEl.value = sp.get('w');
      if (sp.get('wa')) waistEl.value = sp.get('wa');
      if (sp.get('ne')) neckEl.value = sp.get('ne');
      if (sp.get('hi')) hipEl.value = sp.get('hi');
      if (sp.get('ac')) activityEl.value = sp.get('ac');
      if (sp.get('go')) {
        state.goal = sp.get('go');
        Array.prototype.forEach.call(goalSeg.children, function (b) {
          b.classList.toggle('active', b.dataset.value === state.goal);
        });
      }
      if (sp.get('hr')) restHREl.value = sp.get('hr');
      if (sp.get('bs')) bpSysEl.value = sp.get('bs');
      if (sp.get('bd')) bpDiaEl.value = sp.get('bd');
      if (sp.get('gl')) glucoseEl.value = sp.get('gl');
      return true;
    } catch (e) { return false; }
  }

  /* ============ 持久化 ============ */
  function saveInputs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        gender: state.gender, goal: state.goal,
        age: ageEl.value, height: heightEl.value, weight: weightEl.value,
        waist: waistEl.value, neck: neckEl.value, hip: hipEl.value,
        activity: activityEl.value, restHR: restHREl.value,
        bpSys: bpSysEl.value, bpDia: bpDiaEl.value, glucose: glucoseEl.value
      }));
    } catch (e) { /* ignore */ }
  }

  function loadInputs() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d) return false;
      if (d.gender === 'female') {
        state.gender = 'female';
        Array.prototype.forEach.call(genderSeg.children, function (b) {
          b.classList.toggle('active', b.dataset.value === 'female');
        });
        document.body.classList.add('gender-female');
      }
      if (d.goal) {
        state.goal = d.goal;
        Array.prototype.forEach.call(goalSeg.children, function (b) {
          b.classList.toggle('active', b.dataset.value === d.goal);
        });
      }
      if (d.age != null) ageEl.value = d.age;
      if (d.height != null) heightEl.value = d.height;
      if (d.weight != null) weightEl.value = d.weight;
      if (d.waist != null) waistEl.value = d.waist;
      if (d.neck != null) neckEl.value = d.neck;
      if (d.hip != null) hipEl.value = d.hip;
      if (d.activity != null) activityEl.value = d.activity;
      if (d.restHR != null) restHREl.value = d.restHR;
      if (d.bpSys != null) bpSysEl.value = d.bpSys;
      if (d.bpDia != null) bpDiaEl.value = d.bpDia;
      if (d.glucose != null) glucoseEl.value = d.glucose;
      return true;
    } catch (e) { return false; }
  }

  /* ============ 历史记录 ============ */
  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (Array.isArray(arr)) history = arr;
    } catch (e) { history = []; }
  }
  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch (e) { /* ignore */ }
  }

  function renderHistory() {
    if (history.length === 0) {
      historyListEl.innerHTML = '<p class="history-empty">暂无记录</p>';
    } else {
      historyListEl.innerHTML = history.map(function (item, idx) {
        var d = new Date(item.ts);
        var time = String(d.getMonth() + 1).padStart(2, '0') + '/' +
                   String(d.getDate()).padStart(2, '0') + ' ' +
                   String(d.getHours()).padStart(2, '0') + ':' +
                   String(d.getMinutes()).padStart(2, '0');
        return '<div class="history-item" data-idx="' + idx + '">' +
          '<div class="history-meta">' +
            '<span class="history-title">' + escHtml(item.title) + '</span>' +
            '<span>' + time + '</span>' +
          '</div>' +
          '<div class="history-summary">' + escHtml(item.summary) + '</div>' +
          '<button class="history-del" data-del="' + idx + '" title="删除">✕</button>' +
        '</div>';
      }).join('');
    }
    historyCountEl.textContent = '(' + history.length + ')';
  }

  historyBtn.addEventListener('click', function () {
    historyBackdrop.hidden = false;
    historyDrawer.classList.add('open');
    renderHistory();
  });
  function closeHistory() {
    historyBackdrop.hidden = true;
    historyDrawer.classList.remove('open');
  }
  historyCloseEl.addEventListener('click', closeHistory);
  historyBackdrop.addEventListener('click', closeHistory);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && historyDrawer.classList.contains('open')) closeHistory();
  });
  historyClearEl.addEventListener('click', function () {
    if (!confirm('清空全部历史记录？')) return;
    history = []; saveHistory(); renderHistory();
    showToast('🗑 历史已清空');
  });

  historyListEl.addEventListener('click', function (e) {
    var delBtn = e.target.closest('[data-del]');
    if (delBtn) {
      var di = parseInt(delBtn.dataset.del, 10);
      if (!isNaN(di)) { history.splice(di, 1); saveHistory(); renderHistory(); }
      e.stopPropagation();
      return;
    }
    var item = e.target.closest('.history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    var rec = history[idx];
    if (!rec || !rec.data) return;
    var d = rec.data;
    state.gender = d.gender || 'male';
    state.goal = d.goal || 'maintain';
    Array.prototype.forEach.call(genderSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === state.gender);
    });
    Array.prototype.forEach.call(goalSeg.children, function (b) {
      b.classList.toggle('active', b.dataset.value === state.goal);
    });
    document.body.classList.toggle('gender-female', state.gender === 'female');
    ageEl.value = d.age;
    heightEl.value = d.height;
    weightEl.value = d.weight;
    waistEl.value = d.waist || '';
    neckEl.value = d.neck || '';
    hipEl.value = d.hip || '';
    activityEl.value = d.activity;
    restHREl.value = d.restHR || '';
    bpSysEl.value = d.bpSys || '';
    bpDiaEl.value = d.bpDia || '';
    glucoseEl.value = d.glucose || '';
    closeHistory();
    calculate();
    showToast('↩️ 已恢复记录');
  });

  var lastHistKey = '';
  var lastHistTs = 0;
  function autoSaveHistory(r) {
    var key = [r.gender, r.age, r.height, r.weight, r.bodyFat, r.restHR, r.bpSys, r.bpDia, r.glucose].join('|');
    var now = Date.now();
    if (key === lastHistKey && now - lastHistTs < 60000) return;
    lastHistKey = key;
    lastHistTs = now;

    var summary = (r.score != null ? '评分 ' + r.score + ' · ' : '') +
      'BMI ' + fmt1(r.bmi) + ' · 体脂 ' + (r.bodyFat != null ? fmt1(r.bodyFat) + '%' : '—') +
      ' · TDEE ' + fmt0(r.tdee) + ' kcal';

    history.unshift({
      ts: now,
      title: (r.gender === 'male' ? '👨 ' : '👩 ') + r.age + ' 岁 · ' + r.weight + ' kg',
      summary: summary,
      data: {
        gender: r.gender, age: r.age, height: r.height, weight: r.weight,
        waist: waistEl.value, neck: neckEl.value, hip: hipEl.value,
        activity: r.activity, goal: r.goal, restHR: r.restHR,
        bpSys: r.bpSys, bpDia: r.bpDia, glucose: r.glucose
      }
    });
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    saveHistory();
    renderHistory();
  }

  /* 包装 calculate 自动存历史 */
  var origCalculate = calculate;
  calculate = function () {
    origCalculate();
    if (state.lastResult) autoSaveHistory(state.lastResult);
  };
  calcBtn.removeEventListener('click', origCalculate);
  calcBtn.addEventListener('click', calculate);

  /* ============ 打印 ============ */
  printBtn.addEventListener('click', function () {
    if (!state.lastResult) { showToast('请先计算'); return; }
    window.print();
  });

  /* ============ 初始化 ============ */
  var fromURL = loadFromURL();
  if (!fromURL) loadInputs();
  document.body.classList.toggle('gender-female', state.gender === 'female');
  loadHistory();
  renderHistory();
})();
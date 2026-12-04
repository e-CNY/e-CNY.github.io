/* js/percentage.js */
(function () {
  'use strict';

  // 引入 Big.js，处理高精度计算
  var B = window.Big || function(v) { return { plus:function(){return this;}, minus:function(){return this;}, times:function(){return this;}, div:function(){return this;}, pow:function(){return this;}, toNumber:function(){return 0;}, toString:function(){return '0';}, eq:function(){return false;} }; };

  var STORAGE_KEY = 'tool.percentage.v3';
  var HISTORY_KEY = 'tool.percentage.history.v3';
  var MAX_HISTORY = 50;

  /* ============ DOM：主框架 ============ */
  var modeTabs        = document.getElementById('modeTabs');
  var forms           = Array.prototype.slice.call(document.querySelectorAll('.mode-form'));

  var exampleBtn      = document.getElementById('exampleBtn');
  var clearBtn        = document.getElementById('clearBtn');
  var copyBtn         = document.getElementById('copyBtn');
  var saveBtn         = document.getElementById('saveBtn');
  var historyBtn      = document.getElementById('historyBtn');
  var formatBtn       = document.getElementById('formatBtn');
  var historyCountEl  = document.getElementById('historyCount');

  var historyDrawer   = document.getElementById('historyDrawer');
  var historyBackdrop = document.getElementById('historyBackdrop');
  var historyListEl   = document.getElementById('historyList');
  var historyCloseEl  = document.getElementById('historyClose');
  var historyClearEl  = document.getElementById('historyClear');
  var historySearchEl = document.getElementById('historySearch');

  var toastEl         = document.getElementById('toast');

  /* ============ DOM：模式 1~12 ============ */
  var ofPercentEl    = document.getElementById('ofPercent');
  var ofValueEl      = document.getElementById('ofValue');
  var ofAnswerEl     = document.getElementById('ofAnswer');

  var isValueEl      = document.getElementById('isValue');
  var isTotalEl      = document.getElementById('isTotal');
  var isAnswerEl     = document.getElementById('isAnswer');

  var changeDirSeg   = document.getElementById('changeDirSeg');
  var chgBaseEl      = document.getElementById('chgBase');
  var chgPercentEl   = document.getElementById('chgPercent');
  var chgAnswerEl    = document.getElementById('chgAnswer');
  var chgDirText     = document.getElementById('chgDirText');
  var chgFormula     = document.getElementById('chgFormula');

  var diffFromEl     = document.getElementById('diffFrom');
  var diffToEl       = document.getElementById('diffTo');
  var diffAnswerEl   = document.getElementById('diffAnswer');

  var discModeSeg    = document.getElementById('discModeSeg');
  var discPriceEl    = document.getElementById('discPrice');
  var discValueEl    = document.getElementById('discValue');
  var discUnitEl     = document.getElementById('discUnit');
  var discResult     = document.getElementById('discResult');
  var discFinalEl    = document.getElementById('discFinal');
  var discSaveEl     = document.getElementById('discSave');
  var discPercentEl  = document.getElementById('discPercent');

  var tipBillEl      = document.getElementById('tipBill');
  var tipPercentEl   = document.getElementById('tipPercent');
  var tipPeopleEl    = document.getElementById('tipPeople');
  var tipResult      = document.getElementById('tipResult');
  var tipAmountEl    = document.getElementById('tipAmount');
  var tipTotalEl     = document.getElementById('tipTotal');
  var tipPerPersonEl = document.getElementById('tipPerPerson');

  var orgModeSeg     = document.getElementById('orgModeSeg');
  var orgPriceEl     = document.getElementById('orgPrice');
  var orgDiscountEl  = document.getElementById('orgDiscount');
  var orgUnitEl      = document.getElementById('orgUnit');
  var orgAnswerEl    = document.getElementById('orgAnswer');
  var orgResult      = document.getElementById('orgResult');
  var orgFinalEl     = document.getElementById('orgFinal');
  var orgSaveEl      = document.getElementById('orgSave');
  var orgPctEl       = document.getElementById('orgPct');

  var cagrStartEl    = document.getElementById('cagrStart');
  var cagrEndEl      = document.getElementById('cagrEnd');
  var cagrYearsEl    = document.getElementById('cagrYears');
  var cagrAnswerEl   = document.getElementById('cagrAnswer');
  var cagrResult     = document.getElementById('cagrResult');
  var cagrTotalEl    = document.getElementById('cagrTotal');
  var cagrMulEl      = document.getElementById('cagrMul');

  var ptDirSeg       = document.getElementById('ptDirSeg');
  var ptBaseEl       = document.getElementById('ptBase');
  var ptDeltaEl      = document.getElementById('ptDelta');
  var ptDirText      = document.getElementById('ptDirText');
  var ptAnswerEl     = document.getElementById('ptAnswer');
  var ptResult       = document.getElementById('ptResult');
  var ptRelEl        = document.getElementById('ptRel');

  var ratioAEl       = document.getElementById('ratioA');
  var ratioBEl       = document.getElementById('ratioB');
  var ratioCEl       = document.getElementById('ratioC');
  var ratioAnswerEl  = document.getElementById('ratioAnswer');
  var ratioResult    = document.getElementById('ratioResult');
  var ratioValABEl   = document.getElementById('ratioValAB');
  var ratioValCDEl   = document.getElementById('ratioValCD');

  var errActualEl    = document.getElementById('errActual');
  var errExpectedEl  = document.getElementById('errExpected');
  var errAnswerEl    = document.getElementById('errAnswer');
  var errResult      = document.getElementById('errResult');
  var errAbsEl       = document.getElementById('errAbs');
  var errAbsPctEl    = document.getElementById('errAbsPct');

  var splitTotalEl   = document.getElementById('splitTotal');
  var splitAEl       = document.getElementById('splitA');
  var splitBEl       = document.getElementById('splitB');
  var splitResult    = document.getElementById('splitResult');
  var splitAPartEl   = document.getElementById('splitAPart');
  var splitAPctEl    = document.getElementById('splitAPct');
  var splitBPartEl   = document.getElementById('splitBPart');
  var splitBPctEl    = document.getElementById('splitBPct');

  /* ============ DOM：模式 13~16 ============ */
  var marginCostEl   = document.getElementById('marginCost');
  var marginPriceEl  = document.getElementById('marginPrice');
  var marginAnswerEl = document.getElementById('marginAnswer');
  var marginResult   = document.getElementById('marginResult');
  var marginProfitEl = document.getElementById('marginProfit');
  var marginMarkupEl = document.getElementById('marginMarkup');

  var taxModeSeg     = document.getElementById('taxModeSeg');
  var taxAmountEl    = document.getElementById('taxAmount');
  var taxRateEl      = document.getElementById('taxRate');
  var taxLabel       = document.getElementById('taxLabel');
  var taxAnswerEl    = document.getElementById('taxAnswer');
  var taxResult      = document.getElementById('taxResult');
  var taxAmtEl       = document.getElementById('taxAmt');
  var taxExclEl      = document.getElementById('taxExcl');
  var taxInclEl      = document.getElementById('taxIncl');

  var cvrClickEl     = document.getElementById('cvrClick');
  var cvrConvertEl   = document.getElementById('cvrConvert');
  var cvrAnswerEl    = document.getElementById('cvrAnswer');
  var cvrResult      = document.getElementById('cvrResult');
  var cvrDropEl      = document.getElementById('cvrDrop');

  var cmpPrincipalEl = document.getElementById('cmpPrincipal');
  var cmpRateEl      = document.getElementById('cmpRate');
  var cmpYearsEl     = document.getElementById('cmpYears');
  var cmpResult      = document.getElementById('cmpResult');
  var cmpTotalEl     = document.getElementById('cmpTotal');
  var cmpInterestEl  = document.getElementById('cmpInterest');

  /* ============ 状态 ============ */
  var state = {
    mode: 'of',
    changeDir: 'add',
    discMode: 'zhe',
    orgMode: 'zhe',
    ptDir: 'add',
    taxMode: 'excl2incl',
    format: 'thousands'   // thousands | raw
  };

  var MODE_LABELS = {
    of: 'Y 的 X%',
    is: 'X 是 Y 的百分比',
    change: '增减百分比',
    diff: '变化率',
    discount: '折扣',
    tip: '小费',
    original: '反推原价',
    cagr: 'CAGR 复合增长率',
    points: '百分点加减',
    ratio: '比例换算',
    error: '误差百分比',
    split: '按比例分账',
    margin: '毛利率',
    tax: '含税/不含税',
    cvr: '转化率',
    compound: '复利终值'
  };

  var EXAMPLES = {
    of:        { ofPercent: '15', ofValue: '200' },
    is:        { isValue: '30', isTotal: '200' },
    change:    { chgBase: '200', chgPercent: '15' },
    diff:      { diffFrom: '200', diffTo: '230' },
    discount:  { discPrice: '200', discValue: '8' },
    tip:       { tipBill: '200', tipPercent: '15', tipPeople: '1' },
    original:  { orgPrice: '160', orgDiscount: '8' },
    cagr:      { cagrStart: '100', cagrEnd: '200', cagrYears: '5' },
    points:    { ptBase: '20', ptDelta: '5' },
    ratio:     { ratioA: '3', ratioB: '4', ratioC: '6' },
    error:     { errActual: '105', errExpected: '100' },
    split:     { splitTotal: '1000', splitA: '3', splitB: '2' },
    margin:    { marginCost: '60', marginPrice: '100' },
    tax:       { taxAmount: '100', taxRate: '13' },
    cvr:       { cvrClick: '1000', cvrConvert: '50' },
    compound:  { cmpPrincipal: '10000', cmpRate: '5', cmpYears: '10' }
  };

  var history = [];

  /* ============ 工具 ============ */
  function num(el) {
    if (!el) return null;
    var v = el.value.trim();
    if (!v) return null;
    try {
      return new B(v);
    } catch(e) {
      return null;
    }
  }

  function formatNumber(bigN, maxDigits) {
    if (!bigN) return '—';
    var digits = maxDigits != null ? maxDigits : 4;
    
    // 如果是 0
    if (bigN.eq(0)) return '0';

    var absVal = bigN.abs();
    var isSmall = absVal.lt(1) && absVal.gt(0);
    if (isSmall) digits = 6;

    var s = bigN.toFixed(digits);
    // 去掉尾部的 0
    s = s.replace(/\.?0+$/, '');
    if (s === '-0') s = '0';
    
    // 加上千分位
    if (state.format === 'thousands') {
      var parts = s.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      s = parts.join('.');
    }
    return s;
  }

  function formatMoney(bigN) {
    return formatNumber(bigN, 2);
  }

  function setAnswer(el, bigN, opts) {
    opts = opts || {};
    if (bigN === null || bigN === undefined) {
      el.textContent = '—';
      el.classList.add('empty');
      el.classList.remove('negative');
      return;
    }
    el.classList.remove('empty');
    var str = formatNumber(bigN, opts.digits);
    if (bigN.lt(0)) {
      if (opts.allowNegative) el.classList.add('negative');
      if (str.indexOf('-') === -1) str = '-' + str; // 补全负号
    } else {
      el.classList.remove('negative');
      if (opts.prefix && bigN.gt(0)) str = '+' + str;
    }
    
    el.textContent = (opts.prefix && bigN.gt(0) ? '' : (opts.prefix || '')) + str + (opts.suffix || '');
    if (opts.prefix === '+' && bigN.gt(0)) el.textContent = '+' + str + (opts.suffix || '');
  }

  /* ============ 各模式计算 ============ */
  function calcOf() {
    var p = num(ofPercentEl), v = num(ofValueEl);
    if (!p || !v) { setAnswer(ofAnswerEl, null); return; }
    setAnswer(ofAnswerEl, v.times(p).div(100));
  }

  function calcIs() {
    var x = num(isValueEl), y = num(isTotalEl);
    if (!x || !y || y.eq(0)) { setAnswer(isAnswerEl, null); return; }
    setAnswer(isAnswerEl, x.div(y).times(100));
  }

  function calcChange() {
    var x = num(chgBaseEl), y = num(chgPercentEl);
    if (!x || !y) { setAnswer(chgAnswerEl, null); return; }
    var rate = y.div(100);
    var mult = state.changeDir === 'add' ? new B(1).plus(rate) : new B(1).minus(rate);
    setAnswer(chgAnswerEl, x.times(mult));
  }

  function calcDiff() {
    var x = num(diffFromEl), y = num(diffToEl);
    if (!x || !y || x.eq(0)) { setAnswer(diffAnswerEl, null); return; }
    var pct = y.minus(x).div(x).times(100);
    setAnswer(diffAnswerEl, pct, { prefix: '+', allowNegative: true });
    if (pct.lt(0)) diffAnswerEl.classList.add('negative');
  }

  function calcDiscount() {
    var price = num(discPriceEl), value = num(discValueEl);
    if (!price || !value || price.lt(0) || value.lte(0)) {
      discResult.hidden = true; return;
    }
    var rate;
    if (state.discMode === 'zhe') {
      if (value.gt(10)) { discResult.hidden = true; return; }
      rate = value.div(10);
    } else {
      if (value.gt(100)) { discResult.hidden = true; return; }
      rate = value.div(100);
    }
    var finalPrice = price.times(rate);
    var saved = price.minus(finalPrice);
    var pctOff = new B(1).minus(rate).times(100);

    discResult.hidden = false;
    discFinalEl.textContent = '¥ ' + formatMoney(finalPrice);
    discSaveEl.textContent = '¥ ' + formatMoney(saved);
    discPercentEl.textContent = (state.discMode === 'zhe' ? value.toString() + ' 折 · ' : '') +
      formatNumber(pctOff, 1) + '% OFF';
  }

  function calcTip() {
    var bill = num(tipBillEl), pct = num(tipPercentEl), people = num(tipPeopleEl);
    if (!bill || !pct) { tipResult.hidden = true; return; }
    if (!people || people.lt(1)) people = new B(1);

    var tip = bill.times(pct).div(100);
    var total = bill.plus(tip);
    var per = total.div(people);

    tipResult.hidden = false;
    tipAmountEl.textContent = '¥ ' + formatMoney(tip);
    tipTotalEl.textContent = '¥ ' + formatMoney(total);
    tipPerPersonEl.textContent = '¥ ' + formatMoney(per);
  }

  function calcOriginal() {
    var price = num(orgPriceEl), value = num(orgDiscountEl);
    if (!price || !value || price.lt(0) || value.lte(0)) {
      setAnswer(orgAnswerEl, null); orgResult.hidden = true; return;
    }
    var rate;
    if (state.orgMode === 'zhe') {
      if (value.gt(10)) { setAnswer(orgAnswerEl, null); orgResult.hidden = true; return; }
      rate = value.div(10);
    } else {
      if (value.gt(100)) { setAnswer(orgAnswerEl, null); orgResult.hidden = true; return; }
      rate = value.div(100);
    }
    if (rate.eq(0)) { setAnswer(orgAnswerEl, null); orgResult.hidden = true; return; }

    var original = price.div(rate);
    var saved = original.minus(price);
    var pctOff = new B(1).minus(rate).times(100);

    setAnswer(orgAnswerEl, original);
    orgResult.hidden = false;
    orgFinalEl.textContent = '¥ ' + formatMoney(original);
    orgSaveEl.textContent = '¥ ' + formatMoney(saved);
    orgPctEl.textContent = (state.orgMode === 'zhe' ? value.toString() + ' 折 · ' : '') +
      formatNumber(pctOff, 1) + '% OFF';
  }

  function calcCAGR() {
    var start = num(cagrStartEl), end = num(cagrEndEl), yrs = num(cagrYearsEl);
    if (!start || !end || !yrs || start.lte(0) || end.lt(0) || yrs.lte(0)) {
      setAnswer(cagrAnswerEl, null); cagrResult.hidden = true; return;
    }
    
    // CAGR = (end/start)^(1/yrs) - 1
    // Big.js 原生不支持任意次幂，借助原生的 Math.pow 来算
    var ratio = end.div(start).toNumber();
    var years = yrs.toNumber();
    var cagrNum = Math.pow(ratio, 1 / years) - 1;
    var cagr = new B(cagrNum);
    
    var totalPct = end.div(start).minus(1).times(100);
    var mult = end.div(start);

    setAnswer(cagrAnswerEl, cagr.times(100), { allowNegative: true });
    cagrResult.hidden = false;
    cagrTotalEl.textContent = (totalPct.gt(0) ? '+' : '') + formatNumber(totalPct, 2) + '%';
    cagrMulEl.textContent = formatNumber(mult, 4) + '×';
  }

  function calcPoints() {
    var base = num(ptBaseEl), delta = num(ptDeltaEl);
    if (!base || !delta) {
      setAnswer(ptAnswerEl, null); ptResult.hidden = true; return;
    }
    var result = state.ptDir === 'add' ? base.plus(delta) : base.minus(delta);
    setAnswer(ptAnswerEl, result, { allowNegative: true });
    
    ptResult.hidden = false;
    var rel = base.eq(0) ? new B(0) : result.minus(base).div(base.abs()).times(100);
    ptRelEl.textContent = (rel.gt(0) ? '+' : '') + formatNumber(rel, 2) + '%';
  }

  function calcRatio() {
    var a = num(ratioAEl), b = num(ratioBEl), c = num(ratioCEl);
    if (!a || !b || !c || a.eq(0)) {
      setAnswer(ratioAnswerEl, null); ratioResult.hidden = true; return;
    }
    var d = b.times(c).div(a);
    setAnswer(ratioAnswerEl, d, { allowNegative: true });
    ratioResult.hidden = false;
    ratioValABEl.textContent = formatNumber(a) + ' : ' + formatNumber(b);
    ratioValCDEl.textContent = formatNumber(c) + ' : ' + formatNumber(d);
  }

  function calcError() {
    var actual = num(errActualEl), expected = num(errExpectedEl);
    if (!actual || !expected || expected.eq(0)) {
      setAnswer(errAnswerEl, null); errResult.hidden = true; return;
    }
    var pct = actual.minus(expected).div(expected).times(100);
    var absErr = actual.minus(expected);
    var absPct = pct.abs();

    setAnswer(errAnswerEl, pct, { prefix: '+', allowNegative: true });
    if (pct.lt(0)) errAnswerEl.classList.add('negative');

    errResult.hidden = false;
    errAbsEl.textContent = (absErr.gt(0) ? '+' : '') + formatNumber(absErr, 4);
    errAbsPctEl.textContent = formatNumber(absPct, 2) + '%';
  }

  function calcSplit() {
    var total = num(splitTotalEl), a = num(splitAEl), b = num(splitBEl);
    if (!total || !a || !b || a.lt(0) || b.lt(0) || a.plus(b).eq(0)) {
      splitResult.hidden = true; return;
    }
    var sum = a.plus(b);
    var partA = total.times(a).div(sum);
    var partB = total.times(b).div(sum);
    var pctA = a.div(sum).times(100);
    var pctB = b.div(sum).times(100);

    splitResult.hidden = false;
    splitAPartEl.textContent = '¥ ' + formatMoney(partA);
    splitAPctEl.textContent = formatNumber(pctA, 2) + '%';
    splitBPartEl.textContent = '¥ ' + formatMoney(partB);
    splitBPctEl.textContent = formatNumber(pctB, 2) + '%';
  }

  /* ============ 新增模式计算 ============ */
  function calcMargin() {
    var cost = num(marginCostEl), price = num(marginPriceEl);
    if (!cost || !price || price.eq(0)) {
      setAnswer(marginAnswerEl, null); marginResult.hidden = true; return;
    }
    var profit = price.minus(cost);
    var margin = profit.div(price).times(100);
    var markup = cost.eq(0) ? null : profit.div(cost).times(100);

    setAnswer(marginAnswerEl, margin, { allowNegative: true });
    if (margin.lt(0)) marginAnswerEl.classList.add('negative');

    marginResult.hidden = false;
    marginProfitEl.textContent = '¥ ' + formatMoney(profit);
    marginMarkupEl.textContent = markup !== null ? formatNumber(markup, 2) + '%' : '—';
  }

  function calcTax() {
    var amount = num(taxAmountEl), rate = num(taxRateEl);
    if (!amount || !rate) {
      setAnswer(taxAnswerEl, null); taxResult.hidden = true; return;
    }
    var taxRate = rate.div(100);
    var excl, incl, taxAmt;

    if (state.taxMode === 'excl2incl') {
      excl = amount;
      taxAmt = amount.times(taxRate);
      incl = amount.plus(taxAmt);
      taxLabel.textContent = '，含税价是';
    } else {
      incl = amount;
      excl = amount.div(new B(1).plus(taxRate));
      taxAmt = incl.minus(excl);
      taxLabel.textContent = '，不含税价是';
    }

    setAnswer(taxAnswerEl, state.taxMode === 'excl2incl' ? incl : excl);
    taxResult.hidden = false;
    taxAmtEl.textContent = '¥ ' + formatMoney(taxAmt);
    taxExclEl.textContent = '¥ ' + formatMoney(excl);
    taxInclEl.textContent = '¥ ' + formatMoney(incl);
  }

  function calcCVR() {
    var clicks = num(cvrClickEl), converts = num(cvrConvertEl);
    if (!clicks || !converts || clicks.eq(0)) {
      setAnswer(cvrAnswerEl, null); cvrResult.hidden = true; return;
    }
    var cvr = converts.div(clicks).times(100);
    setAnswer(cvrAnswerEl, cvr);
    
    cvrResult.hidden = false;
    var drop = clicks.minus(converts);
    cvrDropEl.textContent = formatNumber(drop) + ' 次';
  }

  function calcCompound() {
    var principal = num(cmpPrincipalEl), rate = num(cmpRateEl), years = num(cmpYearsEl);
    if (!principal || !rate || !years || principal.lt(0) || rate.lt(0) || years.lt(0)) {
      cmpResult.hidden = true; return;
    }
    var r = rate.div(100).toNumber();
    var n = years.toNumber();
    var total = principal.toNumber() * Math.pow(1 + r, n);
    
    var finalBig = new B(total);
    var interest = finalBig.minus(principal);

    cmpResult.hidden = false;
    cmpTotalEl.textContent = '¥ ' + formatMoney(finalBig);
    cmpInterestEl.textContent = '¥ ' + formatMoney(interest);
  }

  function recalc() {
    switch (state.mode) {
      case 'of':       calcOf(); break;
      case 'is':       calcIs(); break;
      case 'change':   calcChange(); break;
      case 'diff':     calcDiff(); break;
      case 'discount': calcDiscount(); break;
      case 'tip':      calcTip(); break;
      case 'original': calcOriginal(); break;
      case 'cagr':     calcCAGR(); break;
      case 'points':   calcPoints(); break;
      case 'ratio':    calcRatio(); break;
      case 'error':    calcError(); break;
      case 'split':    calcSplit(); break;
      case 'margin':   calcMargin(); break;
      case 'tax':      calcTax(); break;
      case 'cvr':      calcCVR(); break;
      case 'compound': calcCompound(); break;
    }
  }

  /* ============ 结果文本 / 摘要 ============ */
  function getResultText(mode) {
    switch (mode) {
      case 'of':       return ofAnswerEl.textContent;
      case 'is':       return isAnswerEl.textContent + '%';
      case 'change':   return chgAnswerEl.textContent;
      case 'diff':     return diffAnswerEl.textContent + '%';
      case 'discount': return '折后 ' + discFinalEl.textContent + '，节省 ' + discSaveEl.textContent;
      case 'tip':      return '小费 ' + tipAmountEl.textContent + '，每人 ' + tipPerPersonEl.textContent;
      case 'original': return '原价 ' + orgFinalEl.textContent;
      case 'cagr':     return 'CAGR ' + cagrAnswerEl.textContent + '%';
      case 'points':   return '结果 ' + ptAnswerEl.textContent + '%';
      case 'ratio':    return '? = ' + ratioAnswerEl.textContent;
      case 'error':    return '误差 ' + errAnswerEl.textContent + '%';
      case 'split':    return '第一份 ' + splitAPartEl.textContent + '，第二份 ' + splitBPartEl.textContent;
      case 'margin':   return '毛利率 ' + marginAnswerEl.textContent + '%';
      case 'tax':      return '含税 ' + taxInclEl.textContent + '，不含税 ' + taxExclEl.textContent;
      case 'cvr':      return 'CVR = ' + cvrAnswerEl.textContent + '%';
      case 'compound': return '终值 ' + cmpTotalEl.textContent + '，利息 ' + cmpInterestEl.textContent;
      default:         return '';
    }
  }

  function hasResult() {
    var txt = getResultText(state.mode);
    return txt && txt.indexOf('—') < 0;
  }

  /* ============ 模式切换 ============ */
  function setMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(modeTabs.children, function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    forms.forEach(function (f) {
      f.hidden = f.dataset.mode !== mode;
    });
    recalc();
  }

  modeTabs.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    setMode(btn.dataset.mode);
    saveInputsSoon();
  });

  /* ============ Seg 通用处理 ============ */
  function setSegValue(segEl, value) {
    if (!segEl) return;
    Array.prototype.forEach.call(segEl.children, function (b) {
      b.classList.toggle('active', b.dataset.value === value);
    });
    segEl.dataset.value = value;
  }

  function handleSeg(segEl, onChange) {
    if (!segEl) return;
    segEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-value]');
      if (!btn) return;
      setSegValue(segEl, btn.dataset.value);
      if (onChange) onChange(btn.dataset.value);
      recalc();
      saveInputsSoon();
    });
  }

  handleSeg(changeDirSeg, function (v) {
    state.changeDir = v;
    chgDirText.textContent = v === 'add' ? '增加' : '减少';
    chgFormula.textContent = v === 'add'
      ? '公式：结果 = 原值 × (1 + Y ÷ 100)'
      : '公式：结果 = 原值 × (1 − Y ÷ 100)';
  });

  handleSeg(discModeSeg, function (v) {
    state.discMode = v;
    if (v === 'zhe') {
      discUnitEl.textContent = '折';
      discValueEl.placeholder = '8';
    } else {
      discUnitEl.textContent = '%';
      discValueEl.placeholder = '80';
    }
  });

  handleSeg(orgModeSeg, function (v) {
    state.orgMode = v;
    if (v === 'zhe') {
      orgUnitEl.textContent = '折';
      orgDiscountEl.placeholder = '8';
    } else {
      orgUnitEl.textContent = '%';
      orgDiscountEl.placeholder = '80';
    }
  });

  handleSeg(ptDirSeg, function (v) {
    state.ptDir = v;
    ptDirText.textContent = v === 'add' ? '加' : '减';
  });

  handleSeg(taxModeSeg, function (v) {
    state.taxMode = v;
    calcTax();
  });

  /* ============ 快捷 Chip ============ */
  document.querySelectorAll('[data-disc]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var v = parseFloat(chip.dataset.disc);
      setSegValue(discModeSeg, 'zhe');
      state.discMode = 'zhe';
      discUnitEl.textContent = '折';
      discValueEl.value = v;
      recalc();
      saveInputsSoon();
    });
  });

  document.querySelectorAll('[data-tip]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      tipPercentEl.value = parseFloat(chip.dataset.tip);
      recalc();
      saveInputsSoon();
    });
  });

  document.querySelectorAll('[data-tax-rate]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      taxRateEl.value = parseFloat(chip.dataset.taxRate);
      recalc();
      saveInputsSoon();
    });
  });

  /* ============ 输入事件 / 键盘操作 ============ */
  function handleKeydown(e) {
    var el = e.currentTarget;
    if (e.key === 'Enter') {
      e.preventDefault();
      var form = el.closest('.mode-form');
      if (!form) return;
      var inputs = Array.prototype.slice.call(form.querySelectorAll('input'));
      var idx = inputs.indexOf(el);
      var next = inputs[(idx + 1) % inputs.length];
      if (next) { next.focus(); next.select(); }
    } else if (e.key === 'Escape') {
      el.value = '';
      recalc();
      saveInputsSoon();
    }
  }

  document.querySelectorAll('.mode-form input[type="number"]').forEach(function (el) {
    el.addEventListener('input', function () {
      recalc();
      saveInputsSoon();
    });
    el.addEventListener('keydown', handleKeydown);
  });

  /* ============ 点击结果复制 ============ */
  document.querySelectorAll('.inline-answer').forEach(function (el) {
    el.addEventListener('click', function () {
      var txt = el.textContent.trim();
      if (!txt || txt === '—') return;
      copyToClipboard(txt);
    });
  });

  /* ============ Toast ============ */
  var toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  /* ============ 复制 ============ */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✅ 已复制：' + truncate(text, 30));
    } catch (e) {
      showToast('❌ 复制失败');
    }
  }

  function copyToClipboard(text) {
    if (!text) { showToast('没有可复制的结果'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制：' + truncate(text, 30));
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function truncate(s, n) {
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  /* ============ 工具栏动作 ============ */
  exampleBtn.addEventListener('click', function () {
    var ex = EXAMPLES[state.mode];
    if (!ex) return;
    fillInputs(ex);
    recalc();
    saveInputsSoon();
    showToast('💡 已填入示例');
  });

  clearBtn.addEventListener('click', function () {
    var form = document.querySelector('.mode-form[data-mode="' + state.mode + '"]');
    if (!form) return;
    form.querySelectorAll('input').forEach(function (inp) { inp.value = ''; });
    recalc();
    saveInputsSoon();
    showToast('🧹 已清空');
  });

  copyBtn.addEventListener('click', function () {
    if (!hasResult()) { showToast('当前没有有效结果'); return; }
    copyToClipboard(getResultText(state.mode));
  });

  formatBtn.addEventListener('click', function () {
    state.format = state.format === 'thousands' ? 'raw' : 'thousands';
    updateFormatBtn();
    recalc();
    saveInputsSoon();
  });

  function updateFormatBtn() {
    formatBtn.textContent = state.format === 'thousands' ? '🔢 千分位' : '🔢 原始数字';
  }

  /* ============ 历史记录 ============ */
  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (Array.isArray(arr)) history = arr;
    } catch (e) { history = []; }
  }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch (e) {}
  }

  function renderHistory() {
    var keyword = historySearchEl.value.trim().toLowerCase();
    var filtered = history.filter(function(item) {
      if (!keyword) return true;
      var modeName = (MODE_LABELS[item.mode] || item.mode).toLowerCase();
      return modeName.indexOf(keyword) !== -1;
    });

    if (filtered.length === 0) {
      historyListEl.innerHTML = '<p class="history-empty">暂无匹配记录</p>';
    } else {
      historyListEl.innerHTML = filtered.map(function (item) {
        var origIdx = history.indexOf(item);
        var d = new Date(item.ts);
        var time = String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') + ' ' + 
                   String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        return '<div class="history-item" data-idx="' + origIdx + '">' +
          '<div class="history-meta">' +
            '<span class="history-mode">' + escHtml(MODE_LABELS[item.mode] || item.mode) + '</span>' +
            '<span class="history-time">' + time + '</span>' +
          '</div>' +
          '<div class="history-result">' + escHtml(item.summary) + '</div>' +
          '<button class="history-del" data-del="' + origIdx + '" type="button" title="删除">✕</button>' +
        '</div>';
      }).join('');
    }
    historyCountEl.textContent = '(' + history.length + ')';
  }

  historySearchEl.addEventListener('input', renderHistory);

  saveBtn.addEventListener('click', function () {
    if (!hasResult()) { showToast('当前没有有效结果'); return; }
    var rec = {
      ts: Date.now(),
      mode: state.mode,
      summary: MODE_LABELS[state.mode] + ' · ' + getResultText(state.mode),
      data: captureModeData(state.mode),
      _state: {
        changeDir: state.changeDir,
        discMode: state.discMode,
        orgMode: state.orgMode,
        ptDir: state.ptDir,
        taxMode: state.taxMode
      }
    };
    history.unshift(rec);
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    saveHistory();
    renderHistory();
    showToast('💾 已存入历史');
  });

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
    history = [];
    saveHistory();
    renderHistory();
    showToast('🗑 历史已清空');
  });

  historyListEl.addEventListener('click', function (e) {
    var delBtn = e.target.closest('[data-del]');
    if (delBtn) {
      var di = parseInt(delBtn.dataset.del, 10);
      if (!isNaN(di)) {
        history.splice(di, 1);
        saveHistory();
        renderHistory();
      }
      e.stopPropagation();
      return;
    }
    var item = e.target.closest('.history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    var rec = history[idx];
    if (!rec) return;
    restoreModeData(rec.mode, rec.data);
    if (rec._state) {
      state.changeDir = rec._state.changeDir || 'add';
      state.discMode = rec._state.discMode || 'zhe';
      state.orgMode = rec._state.orgMode || 'zhe';
      state.ptDir = rec._state.ptDir || 'add';
      state.taxMode = rec._state.taxMode || 'excl2incl';
      syncSegFromState();
    }
    setMode(rec.mode);
    closeHistory();
    showToast('↩️ 已恢复记录');
  });

  /* ============ Seg / State 同步 ============ */
  function syncSegFromState() {
    setSegValue(changeDirSeg, state.changeDir);
    setSegValue(discModeSeg, state.discMode);
    setSegValue(orgModeSeg, state.orgMode);
    setSegValue(ptDirSeg, state.ptDir);
    setSegValue(taxModeSeg, state.taxMode);

    chgDirText.textContent = state.changeDir === 'add' ? '增加' : '减少';
    chgFormula.textContent = state.changeDir === 'add'
      ? '公式：结果 = 原值 × (1 + Y ÷ 100)'
      : '公式：结果 = 原值 × (1 − Y ÷ 100)';

    discUnitEl.textContent = state.discMode === 'zhe' ? '折' : '%';
    discValueEl.placeholder = state.discMode === 'zhe' ? '8' : '80';

    orgUnitEl.textContent = state.orgMode === 'zhe' ? '折' : '%';
    orgDiscountEl.placeholder = state.orgMode === 'zhe' ? '8' : '80';

    ptDirText.textContent = state.ptDir === 'add' ? '加' : '减';
    taxLabel.textContent = state.taxMode === 'excl2incl' ? '，含税价是' : '，不含税价是';
  }

  /* ============ 持久化 ============ */
  var saveTimer = null;
  function saveInputsSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveInputs, 300);
  }

  function captureModeData(mode) {
    var form = document.querySelector('.mode-form[data-mode="' + mode + '"]');
    if (!form) return { inputs: {}, segs: {} };
    var inputs = {}, segs = {};
    form.querySelectorAll('input').forEach(function (inp) {
      if (inp.id) inputs[inp.id] = inp.value;
    });
    form.querySelectorAll('.seg').forEach(function (seg) {
      if (seg.id) segs[seg.id] = seg.dataset.value;
    });
    return { inputs: inputs, segs: segs };
  }

  function restoreModeData(mode, data) {
    if (!data) return;
    if (data.inputs) fillInputs(data.inputs);
    if (data.segs) {
      for (var id in data.segs) {
        var seg = document.getElementById(id);
        if (seg) setSegValue(seg, data.segs[id]);
      }
    }
  }

  function saveInputs() {
    try {
      var out = {};
      forms.forEach(function (form) {
        out[form.dataset.mode] = captureModeData(form.dataset.mode);
      });
      out._state = {
        mode: state.mode,
        changeDir: state.changeDir,
        discMode: state.discMode,
        orgMode: state.orgMode,
        ptDir: state.ptDir,
        taxMode: state.taxMode,
        format: state.format
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
    } catch (e) {}
  }

  function loadInputs() {
    var anyLoaded = false;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        forms.forEach(function (form) {
          var mode = form.dataset.mode;
          if (data[mode]) { restoreModeData(mode, data[mode]); anyLoaded = true; }
        });
        if (data._state) {
          if (data._state.mode &&
              Array.prototype.some.call(modeTabs.children, function (b) { return b.dataset.mode === data._state.mode; })) {
            state.mode = data._state.mode;
          }
          if (data._state.changeDir) state.changeDir = data._state.changeDir;
          if (data._state.discMode) state.discMode = data._state.discMode;
          if (data._state.orgMode) state.orgMode = data._state.orgMode;
          if (data._state.ptDir) state.ptDir = data._state.ptDir;
          if (data._state.taxMode) state.taxMode = data._state.taxMode;
          if (data._state.format) state.format = data._state.format;
        }
      }
    } catch (e) {}

    if (!anyLoaded) {
      for (var mode in EXAMPLES) fillInputs(EXAMPLES[mode]);
    }
  }

  function fillInputs(map) {
    for (var id in map) {
      var el = document.getElementById(id);
      if (el) el.value = map[id];
    }
  }

  /* ============ 初始化 ============ */
  loadHistory();
  loadInputs();
  syncSegFromState();
  updateFormatBtn();
  renderHistory();

  Array.prototype.forEach.call(modeTabs.children, function (b) {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });
  forms.forEach(function (f) {
    f.hidden = f.dataset.mode !== state.mode;
  });

  recalc();
})();
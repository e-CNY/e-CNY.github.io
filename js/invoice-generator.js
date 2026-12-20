/* js/invoice-generator.js —— 发票收据生成器（增强版：二维码/条码/PNG/PDF） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    type: 'invoice',
    docNumber: '',
    docDate: '',
    docDue: '',
    docNotes: '',
    docTerms: '',
    seller: { name: '', logo: '', address: '', phone: '', email: '', tax: '', bank: '', account: '' },
    buyer: { name: '', contact: '', phone: '', address: '', tax: '' },
    items: [{ desc: '', qty: 1, unit: '', price: 0 }],
    discountType: 'percent',
    discountValue: 0,
    shipping: 0,
    taxRate: 0,
    currencySymbol: '¥',
    style: 'white',
    paperSize: 'A4',
    lang: 'zh',
    // 新增：二维码与条码
    showQr: true,
    qrContent: 'https://pay.example.com/order/001',
    showBarcode: true,
    barcodeFormat: 'CODE128',
    barcodeContent: ''
  };

  /* ============================================================
   * 类型与语言
   * ============================================================ */
  var TYPES = [
    { id: 'invoice',  name: '发票',     zh: '发票',       en: 'INVOICE' },
    { id: 'receipt',  name: '收据',     zh: '收据',       en: 'RECEIPT' },
    { id: 'quote',    name: '报价单',   zh: '报价单',     en: 'QUOTATION' },
    { id: 'delivery', name: '送货单',   zh: '送货单',     en: 'DELIVERY NOTE' },
    { id: 'confirm',  name: '服务确认', zh: '服务确认单', en: 'SERVICE CONFIRMATION' }
  ];

  var LANG = {
    zh: {
      sellerInfoTitle: '销售方',
      buyerInfoTitle: '购买方',
      date: '日期',
      due: '截止',
      desc: '商品/服务',
      qty: '数量',
      unit: '单位',
      price: '单价',
      total: '小计',
      subtotal: '小计',
      discount: '折扣',
      shipping: '运费',
      taxRate: '税率',
      grandTotal: '合计',
      words: '金额大写',
      notes: '备注',
      terms: '条款',
      signSeller: '销售方签章',
      signBuyer: '客户签收',
      qrCaption: '扫码支付/验真',
      barcodeCaption: '单据号'
    },
    en: {
      sellerInfoTitle: 'SELLER',
      buyerInfoTitle: 'BILL TO',
      date: 'Date',
      due: 'Due',
      desc: 'Description',
      qty: 'Qty',
      unit: 'Unit',
      price: 'Price',
      total: 'Amount',
      subtotal: 'Subtotal',
      discount: 'Discount',
      shipping: 'Shipping',
      taxRate: 'Tax Rate',
      grandTotal: 'Total',
      words: 'Amount in Words',
      notes: 'Notes',
      terms: 'Terms',
      signSeller: 'Seller Signature',
      signBuyer: 'Buyer Signature',
      qrCaption: 'Scan to Pay / Verify',
      barcodeCaption: 'Doc No.'
    }
  };

  function t(key) {
    if (state.lang === 'en') return LANG.en[key] || key;
    if (state.lang === 'both') return LANG.zh[key] + ' / ' + LANG.en[key];
    return LANG.zh[key] || key;
  }
  function tTitle(typeId) {
    var ty = null;
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === typeId) { ty = TYPES[i]; break; }
    if (!ty) return '';
    if (state.lang === 'en') return ty.en;
    if (state.lang === 'both') return ty.zh + ' / ' + ty.en;
    return ty.zh;
  }
  function tEnTitle(typeId) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === typeId) return TYPES[i].en;
    return '';
  }

  /* ============================================================
   * 工具
   * ============================================================ */
  function toast(msg) {
    var el = $('inv-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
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
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  function money(n) {
    n = parseFloat(n) || 0;
    return n.toFixed(2);
  }
  function todayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* ============================================================
   * 中文大写金额
   * ============================================================ */
  var DIGITS = '零壹贰叁肆伍陆柒捌玖';
  var UNITS = ['', '拾', '佰', '仟'];
  var BIG_UNITS = ['', '万', '亿', '万亿'];

  function toChineseAmount(num) {
    num = parseFloat(num) || 0;
    if (num === 0) return '零元整';
    var isNeg = num < 0;
    num = Math.abs(num);
    num = Math.round(num * 100) / 100;

    var str = num.toFixed(2);
    var parts = str.split('.');
    var intStr = parts[0];
    var decStr = parts[1];

    var intResult = '';
    if (intStr !== '0') {
      var sections = [];
      while (intStr.length > 0) {
        sections.unshift(intStr.slice(-4));
        intStr = intStr.slice(0, -4);
      }
      for (var i = 0; i < sections.length; i++) {
        var sec = sections[i];
        var secNum = parseInt(sec, 10);
        var secResult = '';
        if (secNum > 0) {
          var zero = false;
          for (var j = 0; j < sec.length; j++) {
            var d = parseInt(sec.charAt(j), 10);
            var pos = sec.length - 1 - j;
            if (d === 0) {
              if (!zero && secResult) { secResult += '零'; zero = true; }
            } else {
              secResult += DIGITS.charAt(d) + UNITS[pos];
              zero = false;
            }
          }
        }
        var bigUnit = BIG_UNITS[sections.length - 1 - i];
        if (secNum > 0) {
          intResult += secResult + bigUnit;
        } else if (i < sections.length - 1 && intResult) {
          if (intResult.charAt(intResult.length - 1) !== '零') intResult += '零';
        }
      }
      intResult = intResult.replace(/零+/g, '零').replace(/^零|零$/g, '');
    }

    var result = intResult ? intResult + '元' : '';
    var jiao = parseInt(decStr.charAt(0), 10);
    var fen = parseInt(decStr.charAt(1), 10);

    if (jiao === 0 && fen === 0) {
      result += '整';
    } else {
      if (jiao > 0) result += DIGITS.charAt(jiao) + '角';
      else if (fen > 0 && result) result += '零';
      if (fen > 0) result += DIGITS.charAt(fen) + '分';
    }
    return (isNeg ? '负' : '') + result;
  }

  /* ============================================================
   * 金额计算
   * ============================================================ */
  function calcTotals() {
    var subtotal = 0;
    state.items.forEach(function (it) {
      subtotal += (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0);
    });
    var discountAmt = 0;
    var dv = parseFloat(state.discountValue) || 0;
    if (state.discountType === 'percent') {
      discountAmt = subtotal * dv / 100;
    } else {
      discountAmt = dv;
    }
    var shipping = parseFloat(state.shipping) || 0;
    var preTax = subtotal - discountAmt + shipping;
    var taxRate = parseFloat(state.taxRate) || 0;
    var taxAmt = preTax * taxRate / 100;
    var grand = preTax + taxAmt;
    return {
      subtotal: subtotal,
      discountAmt: discountAmt,
      shipping: shipping,
      preTax: preTax,
      taxRate: taxRate,
      taxAmt: taxAmt,
      grand: grand
    };
  }

  /* ============================================================
   * 明细编辑
   * ============================================================ */
  var itemsListEl = $('items-list');

  function renderItemsEditor() {
    var html = '';
    state.items.forEach(function (it, idx) {
      var rowTotal = (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0);
      html += '<div class="inv-item-row" data-idx="' + idx + '">' +
        '<span class="inv-item-num">' + (idx + 1) + '</span>' +
        '<input class="inv-item-desc" type="text" placeholder="商品/服务" value="' + escapeHtml(it.desc) + '">' +
        '<input class="inv-item-qty" type="number" step="0.01" placeholder="数量" value="' + escapeHtml(it.qty) + '">' +
        '<input class="inv-item-unit" type="text" placeholder="单位" value="' + escapeHtml(it.unit) + '">' +
        '<input class="inv-item-price" type="number" step="0.01" placeholder="单价" value="' + escapeHtml(it.price) + '">' +
        '<span class="inv-item-total">' + money(rowTotal) + '</span>' +
        '<button class="inv-item-remove" title="删除" type="button">×</button>' +
        '</div>';
    });
    itemsListEl.innerHTML = html;
  }

  itemsListEl.addEventListener('input', function (e) {
    var row = e.target.closest('.inv-item-row');
    if (!row) return;
    var idx = parseInt(row.dataset.idx, 10);
    if (isNaN(idx)) return;
    var it = state.items[idx];
    if (!it) return;
    if (e.target.classList.contains('inv-item-desc')) it.desc = e.target.value;
    else if (e.target.classList.contains('inv-item-qty')) it.qty = e.target.value;
    else if (e.target.classList.contains('inv-item-unit')) it.unit = e.target.value;
    else if (e.target.classList.contains('inv-item-price')) it.price = e.target.value;

    var rt = row.querySelector('.inv-item-total');
    if (rt) rt.textContent = money((parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0));
    scheduleRender();
    scheduleSave();
    updateToolbarTotal();
  });

  itemsListEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.inv-item-remove');
    if (!btn) return;
    var row = btn.closest('.inv-item-row');
    var idx = parseInt(row.dataset.idx, 10);
    if (isNaN(idx)) return;
    state.items.splice(idx, 1);
    if (state.items.length === 0) state.items.push({ desc: '', qty: 1, unit: '', price: 0 });
    renderItemsEditor();
    scheduleRender();
    scheduleSave();
    updateToolbarTotal();
  });

  $('btn-add-item').addEventListener('click', function () {
    state.items.push({ desc: '', qty: 1, unit: '', price: 0 });
    renderItemsEditor();
    scheduleRender();
    scheduleSave();
  });

  /* ============================================================
   * 类型按钮
   * ============================================================ */
  function buildTypeButtons() {
    var html = '';
    TYPES.forEach(function (ty) {
      html += '<button type="button" class="inv-type-btn' + (ty.id === state.type ? ' active' : '') +
        '" data-type="' + ty.id + '">' + ty.name + '</button>';
    });
    $('inv-type-grid').innerHTML = html;
  }
  $('inv-type-grid').addEventListener('click', function (e) {
    var btn = e.target.closest('.inv-type-btn');
    if (!btn) return;
    state.type = btn.dataset.type;
    buildTypeButtons();
    scheduleRender();
    scheduleSave();
  });

  /* ============================================================
   * 字段绑定
   * ============================================================ */
  var FIELD_MAP = {
    'doc-number':         function (v) { state.docNumber = v; },
    'doc-date':           function (v) { state.docDate = v; },
    'doc-due':            function (v) { state.docDue = v; },
    'doc-notes':          function (v) { state.docNotes = v; },
    'doc-terms':          function (v) { state.docTerms = v; },
    'seller-name':        function (v) { state.seller.name = v; },
    'seller-logo-url':    function (v) { state.seller.logo = v; renderLogoPreview(); },
    'seller-address':     function (v) { state.seller.address = v; },
    'seller-phone':       function (v) { state.seller.phone = v; },
    'seller-email':       function (v) { state.seller.email = v; },
    'seller-tax':         function (v) { state.seller.tax = v; },
    'seller-bank':        function (v) { state.seller.bank = v; },
    'seller-account':     function (v) { state.seller.account = v; },
    'buyer-name':         function (v) { state.buyer.name = v; },
    'buyer-contact':      function (v) { state.buyer.contact = v; },
    'buyer-phone':        function (v) { state.buyer.phone = v; },
    'buyer-address':      function (v) { state.buyer.address = v; },
    'buyer-tax':          function (v) { state.buyer.tax = v; },
    'discount-type':      function (v) { state.discountType = v; },
    'discount-value':     function (v) { state.discountValue = v; },
    'shipping-value':     function (v) { state.shipping = v; },
    'tax-rate':           function (v) { state.taxRate = v; },
    'currency-symbol':    function (v) { state.currencySymbol = v; },
    'opt-show-qr':        function (v) { state.showQr = v; },
    'qr-content':         function (v) { state.qrContent = v; },
    'opt-show-barcode':   function (v) { state.showBarcode = v; },
    'barcode-format':     function (v) { state.barcodeFormat = v; },
    'barcode-content':    function (v) { state.barcodeContent = v; },
    'style-theme':        function (v) { state.style = v; },
    'paper-size':         function (v) { state.paperSize = v; },
    'paper-lang':         function (v) { state.lang = v; }
  };

  function bindFields() {
    Object.keys(FIELD_MAP).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var setter = FIELD_MAP[id];
      var handler = function () {
        if (el.type === 'checkbox') setter(el.checked);
        else setter(el.value);
        scheduleRender();
        scheduleSave();
        updateToolbarTotal();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });
  }

  function syncFieldsFromState() {
    var map = {
      'doc-number': state.docNumber,
      'doc-date': state.docDate,
      'doc-due': state.docDue,
      'doc-notes': state.docNotes,
      'doc-terms': state.docTerms,
      'seller-name': state.seller.name,
      'seller-logo-url': state.seller.logo,
      'seller-address': state.seller.address,
      'seller-phone': state.seller.phone,
      'seller-email': state.seller.email,
      'seller-tax': state.seller.tax,
      'seller-bank': state.seller.bank,
      'seller-account': state.seller.account,
      'buyer-name': state.buyer.name,
      'buyer-contact': state.buyer.contact,
      'buyer-phone': state.buyer.phone,
      'buyer-address': state.buyer.address,
      'buyer-tax': state.buyer.tax,
      'discount-type': state.discountType,
      'discount-value': state.discountValue,
      'shipping-value': state.shipping,
      'tax-rate': state.taxRate,
      'currency-symbol': state.currencySymbol,
      'qr-content': state.qrContent,
      'barcode-format': state.barcodeFormat,
      'barcode-content': state.barcodeContent,
      'style-theme': state.style,
      'paper-size': state.paperSize,
      'paper-lang': state.lang
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.value = map[id];
    });
    $('opt-show-qr').checked = state.showQr;
    $('opt-show-barcode').checked = state.showBarcode;
    renderLogoPreview();
  }

  /* Logo 上传 */
  $('btn-logo-upload').addEventListener('click', function () { $('seller-logo-file').click(); });
  $('seller-logo-file').addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      state.seller.logo = ev.target.result;
      $('seller-logo-url').value = '(已上传)';
      renderLogoPreview();
      scheduleRender();
      scheduleSave();
    };
    reader.readAsDataURL(f);
    this.value = '';
  });
  $('btn-logo-clear').addEventListener('click', function () {
    state.seller.logo = '';
    $('seller-logo-url').value = '';
    renderLogoPreview();
    scheduleRender();
    scheduleSave();
  });
  function renderLogoPreview() {
    var el = $('seller-logo-preview');
    if (!el) return;
    if (state.seller.logo && /^data:|^https?:|^\/\//.test(state.seller.logo)) {
      el.innerHTML = '<img src="' + escapeHtml(state.seller.logo) + '" alt="logo">';
    } else {
      el.innerHTML = '';
    }
  }

  /* ============================================================
   * 渲染纸张
   * ============================================================ */
  var paperEl = $('inv-paper');

  function scheduleRender() {
    clearTimeout(scheduleRender._t);
    scheduleRender._t = setTimeout(renderPaper, 80);
  }

  function renderPaper() {
    paperEl.setAttribute('data-theme', state.style);
    paperEl.setAttribute('data-size', state.paperSize);

    var totals = calcTotals();
    var cur = state.currencySymbol || '¥';

    // 头部
    var headerHtml = '<div class="p-header">' +
      '<div class="p-header-left">' +
        (state.seller.logo && /^data:|^https?:|^\/\//.test(state.seller.logo)
          ? '<img class="p-logo" src="' + escapeHtml(state.seller.logo) + '" alt="">'
          : '') +
        '<div>' +
          '<div class="p-seller-name">' + escapeHtml(state.seller.name || '公司名称') + '</div>' +
          '<div class="p-seller-sub">' +
            (state.seller.address ? escapeHtml(state.seller.address) + '<br>' : '') +
            (state.seller.phone ? '📞 ' + escapeHtml(state.seller.phone) : '') +
            (state.seller.email ? (state.seller.phone ? '  ·  ' : '') + '✉️ ' + escapeHtml(state.seller.email) : '') +
            (state.seller.tax ? '<br>税号：' + escapeHtml(state.seller.tax) : '') +
            (state.seller.bank ? '<br>开户行：' + escapeHtml(state.seller.bank) + ' · 账号：' + escapeHtml(state.seller.account) : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="p-header-right">' +
        '<div class="p-doc-title">' + escapeHtml(tTitle(state.type)) + '</div>' +
        (state.lang === 'zh' ? '<div class="p-doc-title-en">' + escapeHtml(tEnTitle(state.type)) + '</div>' : '') +
        '<div class="p-doc-number">' + escapeHtml(state.docNumber || '—') + '</div>' +
      '</div>' +
    '</div>';

    // 双方信息
    var infoHtml = '<div class="p-info-row">' +
      '<div class="p-info-block">' +
        '<div class="p-info-block-title">' + escapeHtml(t('sellerInfoTitle')) + '</div>' +
        '<div class="p-info-block-line"><span class="label">名称</span> ' + escapeHtml(state.seller.name || '—') + '</div>' +
        (state.seller.address ? '<div class="p-info-block-line"><span class="label">地址</span> ' + escapeHtml(state.seller.address) + '</div>' : '') +
        (state.seller.phone ? '<div class="p-info-block-line"><span class="label">电话</span> ' + escapeHtml(state.seller.phone) + '</div>' : '') +
        (state.seller.tax ? '<div class="p-info-block-line"><span class="label">税号</span> ' + escapeHtml(state.seller.tax) + '</div>' : '') +
      '</div>' +
      '<div class="p-info-block">' +
        '<div class="p-info-block-title">' + escapeHtml(t('buyerInfoTitle')) + '</div>' +
        '<div class="p-info-block-line"><span class="label">名称</span> ' + escapeHtml(state.buyer.name || '—') + '</div>' +
        (state.buyer.contact ? '<div class="p-info-block-line"><span class="label">联系人</span> ' + escapeHtml(state.buyer.contact) + '</div>' : '') +
        (state.buyer.phone ? '<div class="p-info-block-line"><span class="label">电话</span> ' + escapeHtml(state.buyer.phone) + '</div>' : '') +
        (state.buyer.address ? '<div class="p-info-block-line"><span class="label">地址</span> ' + escapeHtml(state.buyer.address) + '</div>' : '') +
        (state.buyer.tax ? '<div class="p-info-block-line"><span class="label">税号</span> ' + escapeHtml(state.buyer.tax) + '</div>' : '') +
      '</div>' +
    '</div>';

    // 日期
    var dateHtml = '<div class="p-dates">' +
      '<div class="p-date-item"><span class="label">' + escapeHtml(t('date')) + '：</span>' +
        '<span class="value">' + escapeHtml(state.docDate || '—') + '</span></div>' +
      (state.docDue ? '<div class="p-date-item"><span class="label">' + escapeHtml(t('due')) + '：</span>' +
        '<span class="value">' + escapeHtml(state.docDue) + '</span></div>' : '') +
    '</div>';

    // 明细表
    var itemsHtml = '<table class="p-items-table"><thead><tr>' +
      '<th style="width:32px;">#</th>' +
      '<th>' + escapeHtml(t('desc')) + '</th>' +
      '<th class="num" style="width:50px;">' + escapeHtml(t('qty')) + '</th>' +
      '<th class="num" style="width:44px;">' + escapeHtml(t('unit')) + '</th>' +
      '<th class="num" style="width:80px;">' + escapeHtml(t('price')) + '</th>' +
      '<th class="num" style="width:90px;">' + escapeHtml(t('total')) + '</th>' +
      '</tr></thead><tbody>';
    var hasItems = false;
    state.items.forEach(function (it, idx) {
      if (!it.desc && !parseFloat(it.price)) return;
      hasItems = true;
      var q = parseFloat(it.qty) || 0;
      var p = parseFloat(it.price) || 0;
      itemsHtml += '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td>' + escapeHtml(it.desc || '—') + '</td>' +
        '<td class="num qty">' + escapeHtml(q) + '</td>' +
        '<td class="num">' + escapeHtml(it.unit || '') + '</td>' +
        '<td class="num">' + cur + money(p) + '</td>' +
        '<td class="num">' + cur + money(q * p) + '</td>' +
        '</tr>';
    });
    if (!hasItems) {
      itemsHtml += '<tr><td colspan="6" style="text-align:center;color:var(--p-muted);">暂无明细</td></tr>';
    }
    itemsHtml += '</tbody></table>';

    // 汇总
    var summaryHtml = '<div class="p-summary"><table class="p-summary-table">';
    summaryHtml += '<tr><td class="label">' + escapeHtml(t('subtotal')) + '</td>' +
      '<td class="value">' + cur + money(totals.subtotal) + '</td></tr>';
    if (totals.discountAmt > 0) {
      summaryHtml += '<tr><td class="label">' + escapeHtml(t('discount')) + '</td>' +
        '<td class="value">-' + cur + money(totals.discountAmt) + '</td></tr>';
    }
    if (totals.shipping > 0) {
      summaryHtml += '<tr><td class="label">' + escapeHtml(t('shipping')) + '</td>' +
        '<td class="value">' + cur + money(totals.shipping) + '</td></tr>';
    }
    if (totals.taxAmt > 0) {
      summaryHtml += '<tr><td class="label">' + escapeHtml(t('taxRate')) + ' ' + totals.taxRate.toFixed(2) + '%</td>' +
        '<td class="value">' + cur + money(totals.taxAmt) + '</td></tr>';
    }
    summaryHtml += '<tr class="grand"><td class="label">' + escapeHtml(t('grandTotal')) + '</td>' +
      '<td class="value">' + cur + money(totals.grand) + '</td></tr>';
    summaryHtml += '</table></div>';

    // 大写
    var wordsHtml = '';
    if (state.lang !== 'en') {
      wordsHtml = '<div class="p-words"><span class="label">' + escapeHtml(t('words')) + '：</span>' +
        '<span class="value">' + escapeHtml(toChineseAmount(totals.grand)) + '</span></div>';
    }

    // 二维码与条形码区域
    var codesHtml = '';
    if (state.showQr || state.showBarcode) {
      codesHtml = '<div class="p-codes-row">';
      if (state.showQr) {
        codesHtml += '<div class="p-code-box">' +
          '<div id="p-qr-mount"></div>' +
          '<div class="p-code-caption">' + escapeHtml(t('qrCaption')) + '</div>' +
          '</div>';
      }
      if (state.showBarcode) {
        codesHtml += '<div class="p-barcode-box">' +
          '<svg id="p-barcode-svg"></svg>' +
          '<div class="p-code-caption">' + escapeHtml(t('barcodeCaption')) + ': ' +
            escapeHtml(state.barcodeContent || state.docNumber || 'INV-000') + '</div>' +
          '</div>';
      }
      codesHtml += '</div>';
    }

    // 备注条款
    var notesHtml = '';
    if (state.docNotes) {
      notesHtml += '<div class="p-notes"><span class="label">' + escapeHtml(t('notes')) + '</span>' +
        escapeHtml(state.docNotes) + '</div>';
    }
    if (state.docTerms) {
      notesHtml += '<div class="p-terms"><span class="label">' + escapeHtml(t('terms')) + '</span>' +
        escapeHtml(state.docTerms) + '</div>';
    }

    // 签名
    var footerHtml = '<div class="p-footer">' +
      '<div><div class="p-sign-line">' + escapeHtml(t('signSeller')) + '</div></div>' +
      '<div><div class="p-sign-line">' + escapeHtml(t('signBuyer')) + '</div></div>' +
    '</div>';

    paperEl.innerHTML = headerHtml + infoHtml + dateHtml + itemsHtml + summaryHtml + wordsHtml + codesHtml + notesHtml + footerHtml;

    mountCodes();
    updateToolbarTotal();
    $('toolbar-info').textContent = '已渲染 · ' + state.paperSize + ' · ' +
      (state.lang === 'zh' ? '中文' : (state.lang === 'en' ? 'EN' : '中英'));
    updatePageSize();
  }

  /* ============================================================
   * 挂载二维码与条形码
   * ============================================================ */
  function mountCodes() {
    // 1. 二维码
    var qrMount = $('p-qr-mount');
    if (qrMount && state.showQr && state.qrContent) {
      try {
        if (window.QRCode) {
          // 兼容 node-qrcode / qrcodejs
          if (typeof QRCode.toDataURL === 'function') {
            QRCode.toDataURL(state.qrContent, { width: 144, margin: 1 }, function (err, url) {
              if (!err && url) {
                qrMount.innerHTML = '<img src="' + url + '" alt="QR">';
              }
            });
          } else {
            qrMount.innerHTML = '';
            new QRCode(qrMount, {
              text: state.qrContent,
              width: 72,
              height: 72,
              colorDark: '#000000',
              colorLight: '#ffffff',
              correctLevel: QRCode.CorrectLevel ? QRCode.CorrectLevel.M : 1
            });
          }
        }
      } catch (e) {
        qrMount.innerHTML = '<div style="font-size:9px;color:#999;">QR 生成失败</div>';
      }
    }

    // 2. 条形码
    var bcEl = $('p-barcode-svg');
    if (bcEl && state.showBarcode && window.JsBarcode) {
      var bcValue = (state.barcodeContent || state.docNumber || 'INV0001').trim();
      var fmt = state.barcodeFormat || 'CODE128';
      if (fmt === 'EAN13' && !/^\d{12,13}$/.test(bcValue)) {
        // 自动退化到 CODE128 防止报错
        fmt = 'CODE128';
      }
      try {
        window.JsBarcode(bcEl, bcValue, {
          format: fmt,
          width: 1.6,
          height: 42,
          displayValue: true,
          fontSize: 10,
          margin: 2,
          lineColor: '#2a2a2a',
          background: 'transparent'
        });
      } catch (e) {
        bcEl.innerHTML = '<text x="0" y="20" fill="#999" font-size="10">条码生成失败</text>';
      }
    }
  }

  function updatePageSize() {
    var styleEl = document.getElementById('inv-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'inv-page-style';
      document.head.appendChild(styleEl);
    }
    if (state.paperSize === 'A5') {
      styleEl.textContent = '@media print { @page { size: A5; margin: 0; } }';
    } else if (state.paperSize === 'receipt') {
      styleEl.textContent = '@media print { @page { size: 80mm auto; margin: 0; } }';
    } else {
      styleEl.textContent = '@media print { @page { size: A4; margin: 0; } }';
    }
  }

  function updateToolbarTotal() {
    var totals = calcTotals();
    var cur = state.currencySymbol || '¥';
    $('toolbar-total').textContent = '合计 ' + cur + money(totals.grand);
  }

  /* ============================================================
   * 打印 / 下载 PNG / PDF / HTML
   * ============================================================ */
  $('btn-print').addEventListener('click', function () {
    renderPaper();
    setTimeout(function () { window.print(); }, 150);
  });

  function capturePaperCanvas(scale) {
    return window.html2canvas(paperEl, {
      scale: scale || 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false
    });
  }

  $('btn-download-png').addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function') {
      toast('html2canvas.min.js 未加载，无法导出 PNG');
      return;
    }
    renderPaper();
    toast('正在生成 PNG...');
    setTimeout(function () {
      capturePaperCanvas(2).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('PNG 生成失败'); return; }
          downloadFile(blob, (state.docNumber || 'invoice') + '.png', 'image/png');
          toast('已下载 PNG');
        }, 'image/png');
      }).catch(function (err) {
        toast('PNG 导出失败：' + (err.message || err));
      });
    }, 250);
  });

  $('btn-download-pdf').addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function' || !window.jspdf || !window.jspdf.jsPDF) {
      toast('html2canvas 或 jspdf 未加载，无法导出 PDF');
      return;
    }
    renderPaper();
    toast('正在生成 PDF...');
    setTimeout(function () {
      capturePaperCanvas(2).then(function (canvas) {
        var imgData = canvas.toDataURL('image/jpeg', 0.95);
        var jsPDF = window.jspdf.jsPDF;

        var pdf;
        if (state.paperSize === 'A5') {
          pdf = new jsPDF('p', 'mm', 'a5');
        } else if (state.paperSize === 'receipt') {
          pdf = new jsPDF('p', 'mm', [80, 160]);
        } else {
          pdf = new jsPDF('p', 'mm', 'a4');
        }

        var pageW = pdf.internal.pageSize.getWidth();
        var pageH = pdf.internal.pageSize.getHeight();

        // 计算图片比例并适配页宽
        var imgW = pageW;
        var imgH = canvas.height * (pageW / canvas.width);
        if (imgH > pageH) {
          // 超出一页时按页高缩放，保持宽高比
          imgH = pageH;
          imgW = canvas.width * (pageH / canvas.height);
        }
        var x = (pageW - imgW) / 2;
        var y = 0;

        pdf.addImage(imgData, 'JPEG', x, y, imgW, imgH);
        pdf.save((state.docNumber || 'invoice') + '.pdf');
        toast('已下载 PDF');
      }).catch(function (err) {
        toast('PDF 导出失败：' + (err.message || err));
      });
    }, 250);
  });

  $('btn-download-html').addEventListener('click', function () {
    var html = buildFullHTML();
    downloadFile(html, (state.docNumber || 'invoice') + '.html', 'text/html;charset=utf-8');
    toast('已下载 HTML 文件');
  });

  $('btn-copy-html').addEventListener('click', function () {
    copyText(buildFullHTML());
  });

  function buildFullHTML() {
    var styles = getPaperStyles();
    var body = paperEl.outerHTML;
    return '<!doctype html>\n<html lang="zh-CN">\n<head>\n' +
      '<meta charset="UTF-8">\n' +
      '<title>' + escapeHtml(tTitle(state.type) + ' - ' + (state.docNumber || '')) + '</title>\n' +
      '<style>\n' + styles + '\n</style>\n' +
      '</head>\n<body>\n' + body + '\n</body>\n</html>';
  }

  function getPaperStyles() {
    var out = '';
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sheet = document.styleSheets[i];
      try {
        var rules = sheet.cssRules || sheet.rules;
        if (!rules) continue;
        for (var j = 0; j < rules.length; j++) {
          var r = rules[j];
          var txt = r.cssText || '';
          if (txt.indexOf('.inv-paper') !== -1 ||
              txt.indexOf('p-header') !== -1 ||
              txt.indexOf('p-seller') !== -1 ||
              txt.indexOf('p-doc') !== -1 ||
              txt.indexOf('p-info') !== -1 ||
              txt.indexOf('p-date') !== -1 ||
              txt.indexOf('p-items') !== -1 ||
              txt.indexOf('p-summary') !== -1 ||
              txt.indexOf('p-words') !== -1 ||
              txt.indexOf('p-codes') !== -1 ||
              txt.indexOf('p-code') !== -1 ||
              txt.indexOf('p-barcode') !== -1 ||
              txt.indexOf('p-notes') !== -1 ||
              txt.indexOf('p-terms') !== -1 ||
              txt.indexOf('p-footer') !== -1 ||
              txt.indexOf('p-sign') !== -1 ||
              txt.indexOf('p-logo') !== -1) {
            out += txt + '\n';
          }
        }
      } catch (e) {}
    }
    out = 'body { margin: 0; padding: 20px; background: #e9e2cf; display: flex; justify-content: center; }\n' +
      '@media print { body { padding: 0; background: #fff; display: block; } }\n' + out;
    return out;
  }

  /* ============================================================
   * 保存 / 载入
   * ============================================================ */
  var STORAGE_KEY = 'invoice_state_v1';
  var HISTORY_KEY = 'invoice_history_v1';

  function scheduleSave() {
    clearTimeout(scheduleSave._t);
    scheduleSave._t = setTimeout(saveState, 400);
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function loadState() {
    try {
      var s = localStorage.getItem(STORAGE_KEY);
      if (!s) return false;
      var obj = JSON.parse(s);
      if (obj && typeof obj === 'object') {
        state.type = obj.type || 'invoice';
        state.docNumber = obj.docNumber || '';
        state.docDate = obj.docDate || '';
        state.docDue = obj.docDue || '';
        state.docNotes = obj.docNotes || '';
        state.docTerms = obj.docTerms || '';
        if (obj.seller) {
          state.seller = {
            name: obj.seller.name || '',
            logo: obj.seller.logo || '',
            address: obj.seller.address || '',
            phone: obj.seller.phone || '',
            email: obj.seller.email || '',
            tax: obj.seller.tax || '',
            bank: obj.seller.bank || '',
            account: obj.seller.account || ''
          };
        }
        if (obj.buyer) {
          state.buyer = {
            name: obj.buyer.name || '',
            contact: obj.buyer.contact || '',
            phone: obj.buyer.phone || '',
            address: obj.buyer.address || '',
            tax: obj.buyer.tax || ''
          };
        }
        if (Array.isArray(obj.items) && obj.items.length) {
          state.items = obj.items.map(function (it) {
            return {
              desc: it.desc || '',
              qty: it.qty || 1,
              unit: it.unit || '',
              price: it.price || 0
            };
          });
        }
        state.discountType = obj.discountType || 'percent';
        state.discountValue = obj.discountValue || 0;
        state.shipping = obj.shipping || 0;
        state.taxRate = obj.taxRate || 0;
        state.currencySymbol = obj.currencySymbol || '¥';
        state.style = obj.style || 'white';
        state.paperSize = obj.paperSize || 'A4';
        state.lang = obj.lang || 'zh';
        if (typeof obj.showQr === 'boolean') state.showQr = obj.showQr;
        if (typeof obj.qrContent === 'string') state.qrContent = obj.qrContent;
        if (typeof obj.showBarcode === 'boolean') state.showBarcode = obj.showBarcode;
        if (typeof obj.barcodeFormat === 'string') state.barcodeFormat = obj.barcodeFormat;
        if (typeof obj.barcodeContent === 'string') state.barcodeContent = obj.barcodeContent;
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* 历史 */
  var historyData = [];
  try {
    var hs = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(hs)) historyData = hs;
  } catch (e) { historyData = []; }

  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData)); } catch (e) {}
  }
  function pushHistory() {
    var snapshot = JSON.parse(JSON.stringify(state));
    var title = tTitle(state.type) + ' · ' + (state.docNumber || '未编号') + ' · ' + (state.buyer.name || '未填客户');
    historyData.unshift({
      title: title,
      time: Date.now(),
      data: snapshot
    });
    if (historyData.length > 20) historyData.length = 20;
    saveHistory();
    renderHistory();
  }
  function renderHistory() {
    $('history-count').textContent = historyData.length;
    var el = $('history-list');
    if (!historyData.length) {
      el.innerHTML = '<div class="inv-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
        ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="inv-history-item" data-idx="' + idx + '">' +
        '<span class="inv-history-item-title">' + escapeHtml(h.title) + '</span>' +
        '<span class="inv-history-item-meta">' + ts + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  $('history-list').addEventListener('click', function (e) {
    var item = e.target.closest('.inv-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h || !h.data) return;
    state = JSON.parse(JSON.stringify(h.data));
    syncFieldsFromState();
    buildTypeButtons();
    renderItemsEditor();
    renderPaper();
    saveState();
    toast('已载入历史单据');
  });

  $('btn-save-history').addEventListener('click', function () {
    pushHistory();
    toast('已存入历史');
  });

  $('btn-history-clear').addEventListener('click', function () {
    historyData = [];
    saveHistory();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 示例 / 清空
   * ============================================================ */
  $('btn-sample').addEventListener('click', function () {
    state.type = 'invoice';
    state.docNumber = 'INV-20241220-001';
    state.docDate = todayStr();
    state.docDue = todayStr();
    state.docNotes = '感谢您的惠顾，祝商祺！';
    state.docTerms = '付款方式：银行转账 · 账号见左上角';
    state.seller = {
      name: '星辰科技有限公司',
      logo: '',
      address: '上海市浦东新区张江高科技园区 88 号',
      phone: '021-8888-8888',
      email: 'hello@starlight-tech.com',
      tax: '91310115MA1K4XXXXX',
      bank: '中国工商银行上海张江支行',
      account: '6222 0210 0100 1234 567'
    };
    state.buyer = {
      name: '月光贸易有限公司',
      contact: '张经理',
      phone: '138-0013-8000',
      address: '北京市朝阳区建国路 99 号',
      tax: '91110105MA0XXXXXXX'
    };
    state.items = [
      { desc: '云服务器 ECS（1 年）', qty: 2, unit: '台', price: 4800 },
      { desc: '技术支持服务费', qty: 1, unit: '年', price: 3600 },
      { desc: '域名注册（.com）', qty: 3, unit: '个', price: 80 }
    ];
    state.discountType = 'percent';
    state.discountValue = 5;
    state.shipping = 0;
    state.taxRate = 6;
    state.currencySymbol = '¥';
    state.style = 'blue';
    state.paperSize = 'A4';
    state.lang = 'zh';
    state.showQr = true;
    state.qrContent = 'https://pay.example.com/order/INV-20241220-001';
    state.showBarcode = true;
    state.barcodeFormat = 'CODE128';
    state.barcodeContent = '';

    syncFieldsFromState();
    buildTypeButtons();
    renderItemsEditor();
    renderPaper();
    saveState();
    toast('已填入示例数据');
  });

  $('btn-clear').addEventListener('click', function () {
    state.type = 'invoice';
    state.docNumber = '';
    state.docDate = todayStr();
    state.docDue = '';
    state.docNotes = '';
    state.docTerms = '';
    state.seller = { name: '', logo: '', address: '', phone: '', email: '', tax: '', bank: '', account: '' };
    state.buyer = { name: '', contact: '', phone: '', address: '', tax: '' };
    state.items = [{ desc: '', qty: 1, unit: '', price: 0 }];
    state.discountType = 'percent';
    state.discountValue = 0;
    state.shipping = 0;
    state.taxRate = 0;
    state.currencySymbol = '¥';
    state.style = 'white';
    state.paperSize = 'A4';
    state.lang = 'zh';
    state.showQr = true;
    state.qrContent = 'https://pay.example.com/order/001';
    state.showBarcode = true;
    state.barcodeFormat = 'CODE128';
    state.barcodeContent = '';

    syncFieldsFromState();
    buildTypeButtons();
    renderItemsEditor();
    renderPaper();
    saveState();
    toast('已清空');
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      $('btn-print').click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      $('btn-save-history').click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  if (!loadState()) {
    state.docDate = todayStr();
    state.docNumber = 'INV-' + todayStr().replace(/-/g, '') + '-001';
  }
  bindFields();
  syncFieldsFromState();
  buildTypeButtons();
  renderItemsEditor();
  renderHistory();
  renderPaper();
})();
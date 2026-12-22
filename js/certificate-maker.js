/* js/certificate-maker.js —— 荣誉证书生成器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('cm-toast');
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
  function downloadBlob(blob, filename) {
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
    setTimeout(function () { URL.revokeObjectURL(url); }, 100);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function formatDateCN(str) {
    if (!str) return '';
    str = String(str).trim();
    var m = str.match(/^(\d{4})[-\/年](\d{1,2})[-\/月](\d{1,2})/);
    if (m) {
      return m[1] + ' 年 ' + parseInt(m[2], 10) + ' 月 ' + parseInt(m[3], 10) + ' 日';
    }
    return str;
  }

  /* ============================================================
   * 数据
   * ============================================================ */
  var PAPERS = {
    'a4-v': { w: 794, h: 1123, label: 'A4 竖版' },
    'a4-h': { w: 1123, h: 794, label: 'A4 横版' },
    'a3-h': { w: 1587, h: 1123, label: 'A3 横版' },
    '16k-v': { w: 737, h: 1020, label: '16K 竖版' }
  };

  var CERT_TYPES = {
    honor:        { name: '荣誉证书', title: '荣誉证书', subtitle: 'CERTIFICATE OF HONOR', body: '同志在 {event} 中表现优异，荣获 {award}。特发此证，以资鼓励。' },
    award:        { name: '奖状',     title: '奖  状', subtitle: 'AWARD CERTIFICATE', body: '在 {event} 中荣获 {award}，特此表彰。' },
    completion:   { name: '结业证书', title: '结业证书', subtitle: 'CERTIFICATE OF COMPLETION', body: '兹证明 {name} 已完成 {event} 全部课程，成绩合格，准予结业。' },
    appointment:  { name: '聘书',     title: '聘  书', subtitle: 'LETTER OF APPOINTMENT', body: '兹聘请 {name} 担任 {event} 一职，聘期自 {date} 起生效。特发此聘书。' },
    authorization:{ name: '授权书',   title: '授权书', subtitle: 'AUTHORIZATION', body: '兹授权 {name} 代表本单位全权处理 {event} 相关事宜。授权有效期至 {date}。' },
    employee:     { name: '优秀员工', title: '优秀员工', subtitle: 'EXCELLENT EMPLOYEE', body: '同志在 {event} 年度工作表现突出，被评为 {award}。特此嘉奖。' },
    competition:  { name: '比赛获奖', title: '获奖证书', subtitle: 'AWARD CERTIFICATE', body: '在 {event} 中荣获 {award}，特发此证，以示鼓励。' },
    graduation:   { name: '毕业证书', title: '毕业证书', subtitle: 'DIPLOMA', body: '兹证明 {name} 在本校 {event} 专业完成学业，成绩合格，准予毕业。' },
    thanks:       { name: '感谢信',   title: '感谢信', subtitle: 'LETTER OF THANKS', body: '感谢 {name} 在 {event} 中的热情支持与帮助，特致此信，深表谢意。' },
    participation:{ name: '参赛证书', title: '参赛证书', subtitle: 'CERTIFICATE OF PARTICIPATION', body: '感谢 {name} 积极参与 {event}，特发此证，以兹纪念。' },
    training:     { name: '培训证书', title: '培训证书', subtitle: 'CERTIFICATE OF TRAINING', body: '兹证明 {name} 已完成 {event} 培训课程，取得优异成绩，特发此证。' },
    outstanding:  { name: '优秀学生', title: '优秀学生', subtitle: 'OUTSTANDING STUDENT', body: '同学在 {event} 学期表现优异，被评为 {award}。特发此证，以资鼓励。' }
  };

  var FONT_FAMILIES = {
    songti: '"SimSun", "STSong", "Songti SC", "Noto Serif SC", serif',
    kaiti: '"KaiTi", "STKaiti", "Kaiti SC", "Noto Serif SC", serif',
    heiti: '"SimHei", "Heiti SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    lishu: '"LiSu", "STLiti", "Songti SC", serif',
    xingkai: '"Xingkai SC", "KaiTi", "STKaiti", cursive',
    yahei: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif'
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    type: 'honor',
    paper: 'a4-v',
    customW: 794,
    customH: 1123,
    bgType: 'paper',
    bgColor: '#fdfaf0',
    borderType: 'double',
    borderColor: '#8a5a2b',
    borderWidth: 2,
    title: '荣誉证书',
    subtitle: 'CERTIFICATE OF HONOR',
    recipient: '张三',
    bodyTemplate: CERT_TYPES.honor.body,
    org: 'XX 公司',
    date: todayStr(),
    no: '2024-0001',
    fontFamily: 'songti',
    titleSize: 56,
    bodySize: 20,
    signSize: 18,       // 落款字号
    color: '#3d3226',
    lineHeight: 1.8,
    sealImage: '',
    sealSize: 16,
    sealOpacity: 85,
    sealX: 72,
    sealY: 76,
    signImage: '',
    signImgSize: 14,    // 签名图片大小（与落款字号分开）
    signOpacity: 90,
    signX: 50,
    signY: 80,
    qrEnabled: true,
    qrContent: 'https://example.com/verify/2024-0001',
    qrSize: 10,
    qrPos: 'br',
    pngScale: 2
  };

  var currentVars = {};
  var currentQRDataUrl = null;

  /* ============================================================
   * DOM 引用
   * ============================================================ */
  var paperEl       = $('cm-paper');       // 右侧证书 div
  var zoomWrap      = $('cm-zoom-wrap');
  var stageEl       = $('cm-stage');
  var zoomLabel     = $('cm-zoom-label');
  var toolbarInfo   = $('cm-toolbar-info');
  var statsEl       = $('cm-stats');
  var typeGridEl    = $('cm-type-grid');

  var paperSelect   = $('cm-paper-select'); // 左侧纸张选择器（已改名）
  var customWEl     = $('cm-custom-w');
  var customHEl     = $('cm-custom-h');
  var customSizeRow = $('cm-custom-size');
  var bgTypeEl      = $('cm-bg-type');
  var bgColorEl     = $('cm-bg-color');
  var bgColorRow    = $('cm-bg-color-row');
  var borderEl      = $('cm-border');
  var borderColorEl = $('cm-border-color');
  var borderWidthEl = $('cm-border-width');

  var titleIn       = $('cm-title');
  var subtitleIn    = $('cm-subtitle');
  var recipientIn   = $('cm-recipient');
  var bodyIn        = $('cm-body');
  var orgIn         = $('cm-org');
  var dateIn        = $('cm-date');
  var noIn          = $('cm-no');

  var fontEl        = $('cm-font');
  var titleSizeEl   = $('cm-title-size');
  var bodySizeEl    = $('cm-body-size');
  var signSizeEl    = $('cm-sign-size');      // 落款字号
  var colorEl       = $('cm-color');
  var lineHeightEl  = $('cm-line-height');
  var lineHeightVal = $('cm-line-height-val');

  var sealUploadBtn = $('cm-seal-upload-btn');
  var sealFile      = $('cm-seal-file');
  var sealGenBtn    = $('cm-seal-gen');
  var sealClearBtn  = $('cm-seal-clear');
  var sealSizeEl    = $('cm-seal-size');
  var sealOpacEl    = $('cm-seal-opacity');
  var sealXEl       = $('cm-seal-x');
  var sealYEl       = $('cm-seal-y');

  var signUploadBtn = $('cm-sign-upload-btn');
  var signFile      = $('cm-sign-file');
  var signClearBtn  = $('cm-sign-clear');
  var signImgSizeEl = $('cm-sign-img-size');  // 签名图片大小（新 id）
  var signOpacEl    = $('cm-sign-opacity');
  var signXEl       = $('cm-sign-x');
  var signYEl       = $('cm-sign-y');

  var qrEnableEl    = $('cm-qr-enable');
  var qrContentEl   = $('cm-qr-content');
  var qrSizeEl      = $('cm-qr-size');
  var qrPosEl       = $('cm-qr-pos');

  var batchCsvEl    = $('cm-batch-csv');
  var batchFillBtn  = $('cm-batch-fill');
  var batchGenBtn   = $('cm-batch-generate');
  var batchProgEl   = $('cm-batch-progress');
  var progFillEl    = $('cm-progress-fill');
  var progTextEl    = $('cm-progress-text');

  var pngScaleEl    = $('cm-png-scale');
  var exportPngBtn  = $('cm-export-png');
  var exportPdfBtn  = $('cm-export-pdf');
  var exportPrintBtn= $('cm-export-print');
  var exportHtmlBtn = $('cm-export-html');
  var saveJsonBtn   = $('cm-save-json');
  var loadJsonInput = $('cm-load-json');

  var zoomOutBtn    = $('cm-zoom-out');
  var zoomInBtn     = $('cm-zoom-in');
  var zoomFitBtn    = $('cm-zoom-fit');
  var zoom100Btn    = $('cm-zoom-100');

  var previewZoom = 1;

  /* ============================================================
   * 印章生成
   * ============================================================ */
  function drawStar(ctx, cx, cy, spikes, outer, inner) {
    var rot = -Math.PI / 2;
    var step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outer);
    for (var i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
      rot += step;
    }
    ctx.closePath();
    ctx.fill();
  }

  function generateSealDataUrl(orgName) {
    var size = 320;
    var c = document.createElement('canvas');
    c.width = size; c.height = size;
    var cx = c.getContext('2d');
    var center = size / 2;
    var radius = size / 2 - 14;
    var color = '#d62828';

    cx.strokeStyle = color;
    cx.lineWidth = 9;
    cx.beginPath();
    cx.arc(center, center, radius - 6, 0, Math.PI * 2);
    cx.stroke();

    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.arc(center, center, radius - 22, 0, Math.PI * 2);
    cx.stroke();

    cx.fillStyle = color;
    drawStar(cx, center, center - 4, 5, radius * 0.24, radius * 0.1);

    var text = (orgName || 'XX 公司').replace(/\s+/g, '').slice(0, 18);
    var fontSize = Math.floor(size * 0.11);
    cx.font = 'bold ' + fontSize + 'px "SimSun", "STSong", serif';
    cx.fillStyle = color;
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';

    var arcRadius = radius - 40;
    var totalAngle = Math.PI * 1.55;
    var startAngle = -Math.PI / 2 - totalAngle / 2;
    var n = text.length;
    for (var i = 0; i < n; i++) {
      var ang = startAngle + (n > 1 ? totalAngle * i / (n - 1) : totalAngle / 2);
      var tx = center + Math.cos(ang) * arcRadius;
      var ty = center + Math.sin(ang) * arcRadius;
      cx.save();
      cx.translate(tx, ty);
      cx.rotate(ang + Math.PI / 2);
      cx.fillText(text[i], 0, 0);
      cx.restore();
    }

    cx.font = 'bold ' + Math.floor(size * 0.06) + 'px "SimSun", "STSong", serif';
    cx.fillText('专用章', center, center + radius * 0.5);

    return c.toDataURL('image/png');
  }

  /* ============================================================
   * 二维码
   * ============================================================ */
  function generateQRDataUrl(text) {
    return new Promise(function (resolve) {
      if (!text) { resolve(''); return; }
      try {
        if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
          window.QRCode.toDataURL(text, { width: 300, margin: 1 }, function (err, url) {
            if (err) resolve('');
            else resolve(url);
          });
          return;
        }
        if (window.QRCode) {
          var div = document.createElement('div');
          div.style.position = 'fixed';
          div.style.left = '-9999px';
          document.body.appendChild(div);
          new window.QRCode(div, {
            text: text,
            width: 300,
            height: 300,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 1
          });
          setTimeout(function () {
            var img = div.querySelector('img');
            var canvas = div.querySelector('canvas');
            var out = '';
            if (img && img.src) out = img.src;
            else if (canvas) out = canvas.toDataURL('image/png');
            if (div.parentNode) div.parentNode.removeChild(div);
            resolve(out);
          }, 120);
          return;
        }
      } catch (e) {}
      resolve('');
    });
  }

  /* ============================================================
   * 状态同步
   * ============================================================ */
  function syncStateFromUI() {
    state.paper = paperSelect.value;
    state.customW = parseInt(customWEl.value, 10) || 794;
    state.customH = parseInt(customHEl.value, 10) || 1123;
    customSizeRow.style.display = (state.paper === 'custom') ? '' : 'none';
    state.bgType = bgTypeEl.value;
    state.bgColor = bgColorEl.value;
    bgColorRow.style.display = (state.bgType === 'custom') ? '' : 'none';
    state.borderType = borderEl.value;
    state.borderColor = borderColorEl.value;
    state.borderWidth = parseInt(borderWidthEl.value, 10) || 2;
    state.title = titleIn.value;
    state.subtitle = subtitleIn.value;
    state.recipient = recipientIn.value;
    state.bodyTemplate = bodyIn.value;
    state.org = orgIn.value;
    state.date = dateIn.value;
    state.no = noIn.value;
    state.fontFamily = fontEl.value;
    state.titleSize = parseInt(titleSizeEl.value, 10) || 56;
    state.bodySize = parseInt(bodySizeEl.value, 10) || 20;
    state.signSize = parseInt(signSizeEl.value, 10) || 18;
    state.color = colorEl.value;
    state.lineHeight = parseFloat(lineHeightEl.value) || 1.8;
    state.sealSize = parseInt(sealSizeEl.value, 10) || 16;
    state.sealOpacity = parseInt(sealOpacEl.value, 10) || 85;
    state.sealX = parseInt(sealXEl.value, 10) || 0;
    state.sealY = parseInt(sealYEl.value, 10) || 0;
    state.signImgSize = parseInt(signImgSizeEl.value, 10) || 14;
    state.signOpacity = parseInt(signOpacEl.value, 10) || 90;
    state.signX = parseInt(signXEl.value, 10) || 0;
    state.signY = parseInt(signYEl.value, 10) || 0;
    state.qrEnabled = qrEnableEl.checked;
    state.qrContent = qrContentEl.value;
    state.qrSize = parseInt(qrSizeEl.value, 10) || 10;
    state.qrPos = qrPosEl.value;
    state.pngScale = parseInt(pngScaleEl.value, 10) || 2;
  }

  function syncUIFromState() {
    paperSelect.value = state.paper;
    customWEl.value = state.customW;
    customHEl.value = state.customH;
    customSizeRow.style.display = (state.paper === 'custom') ? '' : 'none';
    bgTypeEl.value = state.bgType;
    bgColorEl.value = state.bgColor;
    bgColorRow.style.display = (state.bgType === 'custom') ? '' : 'none';
    borderEl.value = state.borderType;
    borderColorEl.value = state.borderColor;
    borderWidthEl.value = state.borderWidth;
    titleIn.value = state.title;
    subtitleIn.value = state.subtitle;
    recipientIn.value = state.recipient;
    bodyIn.value = state.bodyTemplate;
    orgIn.value = state.org;
    dateIn.value = state.date;
    noIn.value = state.no;
    fontEl.value = state.fontFamily;
    titleSizeEl.value = state.titleSize;
    bodySizeEl.value = state.bodySize;
    signSizeEl.value = state.signSize;
    colorEl.value = state.color;
    lineHeightEl.value = state.lineHeight;
    lineHeightVal.textContent = Number(state.lineHeight).toFixed(1);
    sealSizeEl.value = state.sealSize;
    sealOpacEl.value = state.sealOpacity;
    sealXEl.value = state.sealX;
    sealYEl.value = state.sealY;
    signImgSizeEl.value = state.signImgSize;
    signOpacEl.value = state.signOpacity;
    signXEl.value = state.signX;
    signYEl.value = state.signY;
    qrEnableEl.checked = state.qrEnabled;
    qrContentEl.value = state.qrContent;
    qrSizeEl.value = state.qrSize;
    qrPosEl.value = state.qrPos;
    pngScaleEl.value = state.pngScale;
  }

  /* ============================================================
   * 类型按钮
   * ============================================================ */
  function buildTypeButtons() {
    var html = '';
    Object.keys(CERT_TYPES).forEach(function (k) {
      var t = CERT_TYPES[k];
      html += '<button type="button" class="cm-type-btn' + (k === state.type ? ' active' : '') +
        '" data-type="' + k + '">' + escapeHtml(t.name) + '</button>';
    });
    typeGridEl.innerHTML = html;
  }

  typeGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.cm-type-btn');
    if (!btn) return;
    var k = btn.dataset.type;
    var t = CERT_TYPES[k];
    if (!t) return;
    state.type = k;
    state.title = t.title;
    state.subtitle = t.subtitle;
    state.bodyTemplate = t.body;
    titleIn.value = state.title;
    subtitleIn.value = state.subtitle;
    bodyIn.value = state.bodyTemplate;
    buildTypeButtons();
    update();
    toast('已切换到：' + t.name);
  });

  /* ============================================================
   * 纸张尺寸
   * ============================================================ */
  function getPaperSize() {
    if (state.paper === 'custom') {
      return { w: state.customW, h: state.customH, label: '自定义' };
    }
    var p = PAPERS[state.paper] || PAPERS['a4-v'];
    return { w: p.w, h: p.h, label: p.label };
  }

  /* ============================================================
   * 渲染证书
   * ============================================================ */
  function renderCertificate(vars) {
    vars = vars || currentVars || {};
    var paper = getPaperSize();

    var displayRecipient = (vars.name !== undefined && vars.name !== '') ? vars.name : state.recipient;
    var displayOrg = (vars.org !== undefined && vars.org !== '') ? vars.org : state.org;
    var displayDate = formatDateCN(vars.date || state.date);
    var displayNo = (vars.no !== undefined && vars.no !== '') ? vars.no : state.no;

    var body = String(state.bodyTemplate || '')
      .replace(/\{name\}/g, displayRecipient)
      .replace(/\{award\}/g, vars.award || '')
      .replace(/\{event\}/g, vars.event || '')
      .replace(/\{org\}/g, displayOrg)
      .replace(/\{date\}/g, displayDate)
      .replace(/\{no\}/g, displayNo);

    var bodyText = body;
    if (displayRecipient && bodyText.indexOf(displayRecipient) === -1) {
      bodyText = displayRecipient + ' ' + bodyText;
    }

    paperEl.setAttribute('data-bg', state.bgType);
    paperEl.setAttribute('data-border', state.borderType);
    paperEl.style.width = paper.w + 'px';
    paperEl.style.height = paper.h + 'px';
    paperEl.style.setProperty('--cert-font', FONT_FAMILIES[state.fontFamily] || FONT_FAMILIES.songti);
    paperEl.style.setProperty('--cert-title-size', state.titleSize + 'px');
    paperEl.style.setProperty('--cert-body-size', state.bodySize + 'px');
    paperEl.style.setProperty('--cert-sign-size', state.signSize + 'px');
    paperEl.style.setProperty('--cert-color', state.color);
    paperEl.style.setProperty('--cert-line-height', state.lineHeight);
    paperEl.style.setProperty('--cert-border-color', state.borderColor);
    paperEl.style.setProperty('--cert-border-width', state.borderWidth + 'px');
    if (state.bgType === 'custom') {
      paperEl.style.background = state.bgColor;
    } else {
      paperEl.style.background = '';
    }

    var html = '';
    html += '<div class="cm-border-layer"></div>';
    html += '<div class="cm-corner tl"></div><div class="cm-corner tr"></div>';
    html += '<div class="cm-corner bl"></div><div class="cm-corner br"></div>';
    html += '<div class="cm-content">';
    html += '  <div class="cm-title-el">' + escapeHtml(state.title) + '</div>';
    if (state.subtitle) {
      html += '  <div class="cm-subtitle-el">' + escapeHtml(state.subtitle) + '</div>';
    }
    html += '  <div class="cm-body-el">' + escapeHtml(bodyText) + '</div>';
    html += '  <div class="cm-sign-area">';
    html += '    <div class="cm-org-el">' + escapeHtml(displayOrg) + '</div>';
    html += '    <div class="cm-date-el">' + escapeHtml(displayDate) + '</div>';
    html += '  </div>';
    html += '</div>';
    html += '<div class="cm-no-el">No. ' + escapeHtml(displayNo) + '</div>';

    if (state.sealImage) {
      var sealSize = paper.w * (state.sealSize / 100);
      html += '<img class="cm-seal" src="' + state.sealImage + '" style="' +
        'width:' + sealSize + 'px;' +
        'height:' + sealSize + 'px;' +
        'left:' + state.sealX + '%;' +
        'top:' + state.sealY + '%;' +
        'transform:translate(-50%,-50%);' +
        'opacity:' + (state.sealOpacity / 100) + ';" alt="">';
    }

    if (state.signImage) {
      var signSize = paper.w * (state.signImgSize / 100);
      html += '<img class="cm-sign-img" src="' + state.signImage + '" style="' +
        'width:' + signSize + 'px;' +
        'height:auto;' +
        'left:' + state.signX + '%;' +
        'top:' + state.signY + '%;' +
        'transform:translate(-50%,-50%);' +
        'opacity:' + (state.signOpacity / 100) + ';" alt="">';
    }

    if (state.qrEnabled && currentQRDataUrl) {
      var qrSize = paper.w * (state.qrSize / 100);
      var qrStyle = 'width:' + qrSize + 'px;height:' + qrSize + 'px;';
      if (state.qrPos === 'br') { qrStyle += 'right:6%;bottom:6%;'; }
      else if (state.qrPos === 'bl') { qrStyle += 'left:6%;bottom:6%;'; }
      else if (state.qrPos === 'tr') { qrStyle += 'right:6%;top:6%;'; }
      else if (state.qrPos === 'tl') { qrStyle += 'left:6%;top:6%;'; }
      html += '<img class="cm-qr" src="' + currentQRDataUrl + '" style="' + qrStyle + '" alt="">';
    }

    paperEl.innerHTML = html;

    toolbarInfo.textContent = paper.label + ' · ' + (CERT_TYPES[state.type] ? CERT_TYPES[state.type].name : '证书');
    statsEl.textContent = paper.w + ' × ' + paper.h + ' px · ' + state.fontFamily + ' · ' + state.borderType;
  }

  var renderToken = 0;
  function update(vars) {
    syncStateFromUI();
    renderCertificate(vars);
    var token = ++renderToken;
    if (state.qrEnabled && state.qrContent) {
      generateQRDataUrl(state.qrContent).then(function (url) {
        if (token !== renderToken) return;
        currentQRDataUrl = url;
        renderCertificate(vars);
        fitPreview();
      });
    } else {
      currentQRDataUrl = '';
      renderCertificate(vars);
      fitPreview();
    }
  }

  /* ============================================================
   * 预览缩放
   * ============================================================ */
  function fitPreview() {
    var rect = stageEl.getBoundingClientRect();
    var paper = getPaperSize();
    if (!rect.width || !rect.height) return;
    var pad = 32;
    var s = Math.min((rect.width - pad) / paper.w, (rect.height - pad) / paper.h);
    s = Math.max(0.05, Math.min(2, s));
    previewZoom = s;
    applyPreviewZoom();
  }

  function setPreview100() {
    previewZoom = 1;
    applyPreviewZoom();
  }

  function applyPreviewZoom() {
    var paper = getPaperSize();
    zoomWrap.style.transform = 'scale(' + previewZoom + ')';
    zoomWrap.style.width = paper.w + 'px';
    zoomWrap.style.height = paper.h + 'px';
    zoomLabel.textContent = Math.round(previewZoom * 100) + '%';
  }

  zoomOutBtn.addEventListener('click', function () {
    previewZoom = Math.max(0.05, previewZoom / 1.15);
    applyPreviewZoom();
  });
  zoomInBtn.addEventListener('click', function () {
    previewZoom = Math.min(2, previewZoom * 1.15);
    applyPreviewZoom();
  });
  zoomFitBtn.addEventListener('click', fitPreview);
  zoom100Btn.addEventListener('click', setPreview100);

  /* ============================================================
   * 输入事件绑定
   * ============================================================ */
  [
    paperSelect, customWEl, customHEl, bgTypeEl, bgColorEl,
    borderEl, borderColorEl, borderWidthEl,
    titleIn, subtitleIn, recipientIn, bodyIn, orgIn, dateIn, noIn,
    fontEl, titleSizeEl, bodySizeEl, signSizeEl, colorEl, lineHeightEl,
    sealSizeEl, sealOpacEl, sealXEl, sealYEl,
    signImgSizeEl, signOpacEl, signXEl, signYEl,
    qrEnableEl, qrContentEl, qrSizeEl, qrPosEl,
    pngScaleEl
  ].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () {
      if (el === lineHeightEl) {
        lineHeightVal.textContent = Number(el.value).toFixed(1);
      }
      clearTimeout(el._t);
      el._t = setTimeout(function () { update(); }, 120);
    });
    el.addEventListener('change', function () {
      syncStateFromUI();
      update();
    });
  });

  /* 印章上传与生成 */
  sealUploadBtn.addEventListener('click', function () { sealFile.click(); });
  sealFile.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      state.sealImage = e.target.result;
      update();
      autoSave();
      toast('印章已上传');
    };
    reader.readAsDataURL(f);
    this.value = '';
  });
  sealGenBtn.addEventListener('click', function () {
    state.sealImage = generateSealDataUrl(state.org || 'XX 公司');
    update();
    autoSave();
    toast('已生成红章');
  });
  sealClearBtn.addEventListener('click', function () {
    state.sealImage = '';
    update();
    autoSave();
    toast('已清除印章');
  });

  /* 签名上传 */
  signUploadBtn.addEventListener('click', function () { signFile.click(); });
  signFile.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      state.signImage = e.target.result;
      update();
      autoSave();
      toast('签名已上传');
    };
    reader.readAsDataURL(f);
    this.value = '';
  });
  signClearBtn.addEventListener('click', function () {
    state.signImage = '';
    update();
    autoSave();
    toast('已清除签名');
  });

  /* ============================================================
   * 捕获证书为 Canvas
   * ============================================================ */
  function captureCertificate(scale) {
    scale = scale || state.pngScale || 2;
    return html2canvas(paperEl, {
      scale: scale,
      backgroundColor: null,
      useCORS: true,
      logging: false,
      onclone: function (clonedDoc) {
        var clonedPaper = clonedDoc.getElementById('cm-paper');
        if (!clonedPaper) return;
        var node = clonedPaper.parentNode;
        while (node && node !== clonedDoc.body && node !== clonedDoc.documentElement) {
          if (node.style) {
            node.style.transform = 'none';
            node.style.width = 'auto';
            node.style.height = 'auto';
          }
          node = node.parentNode;
        }
      }
    });
  }

  /* ============================================================
   * 导出 PNG / PDF / HTML / 打印
   * ============================================================ */
  exportPngBtn.addEventListener('click', function () {
    var scale = state.pngScale || 2;
    toast('正在生成 PNG...');
    setTimeout(function () {
      captureCertificate(scale).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('PNG 导出失败'); return; }
          downloadBlob(blob, 'certificate-' + state.type + '-' + Date.now() + '.png');
          toast('已导出 PNG (' + scale + '×)');
        }, 'image/png');
      }).catch(function (err) {
        toast('PNG 导出失败：' + (err.message || err));
      });
    }, 100);
  });

  exportPdfBtn.addEventListener('click', function () {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      toast('jspdf.umd.min.js 未加载');
      return;
    }
    var paper = getPaperSize();
    toast('正在生成 PDF...');
    setTimeout(function () {
      captureCertificate(2).then(function (canvas) {
        var jsPDF = window.jspdf.jsPDF;
        var mmPerPx = 25.4 / 96;
        var mmW = paper.w * mmPerPx;
        var mmH = paper.h * mmPerPx;

        var orientation = mmW > mmH ? 'l' : 'p';
        var pdf = new jsPDF(orientation, 'mm', [mmW, mmH]);
        var img = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(img, 'JPEG', 0, 0, mmW, mmH);
        pdf.save('certificate-' + state.type + '-' + Date.now() + '.pdf');
        toast('已导出 PDF');
      }).catch(function (err) {
        toast('PDF 导出失败：' + (err.message || err));
      });
    }, 100);
  });

  exportPrintBtn.addEventListener('click', function () {
    window.print();
  });

  exportHtmlBtn.addEventListener('click', function () {
    toast('正在生成 HTML...');
    setTimeout(function () {
      captureCertificate(2).then(function (canvas) {
        var img = canvas.toDataURL('image/png');
        var paper = getPaperSize();
        var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
          '<title>' + escapeHtml(state.title) + ' - ' + escapeHtml(state.recipient) + '</title>\n' +
          '<style>\n' +
          'body{margin:0;background:#e9e2cf;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;box-sizing:border-box;}\n' +
          '.cert{background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.18);border-radius:6px;overflow:hidden;}\n' +
          'img{display:block;max-width:100%;height:auto;}\n' +
          '@media print{body{background:#fff;padding:0;display:block;min-height:auto;} .cert{box-shadow:none;border-radius:0;}}\n' +
          '@media print{@page{size:' + paper.w + 'px ' + paper.h + 'px;margin:0;}}\n' +
          '</style>\n</head>\n<body>\n' +
          '<div class="cert" style="width:' + paper.w + 'px;max-width:' + paper.w + 'px;"><img src="' + img + '" alt="certificate"></div>\n' +
          '</body>\n</html>';
        downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'certificate-' + Date.now() + '.html');
        toast('已导出独立 HTML');
      });
    }, 100);
  });

  /* ============================================================
   * 模板保存 / 载入 / 自动保存
   * ============================================================ */
  var STORAGE_KEY = 'certificate_state_v1';

  function saveStateToStorage() {
    try {
      var saved = {
        type: state.type, paper: state.paper, customW: state.customW, customH: state.customH,
        bgType: state.bgType, bgColor: state.bgColor,
        borderType: state.borderType, borderColor: state.borderColor, borderWidth: state.borderWidth,
        title: state.title, subtitle: state.subtitle, recipient: state.recipient,
        bodyTemplate: state.bodyTemplate, org: state.org, date: state.date, no: state.no,
        fontFamily: state.fontFamily, titleSize: state.titleSize, bodySize: state.bodySize,
        signSize: state.signSize, color: state.color, lineHeight: state.lineHeight,
        sealSize: state.sealSize, sealOpacity: state.sealOpacity, sealX: state.sealX, sealY: state.sealY,
        signImgSize: state.signImgSize, signOpacity: state.signOpacity, signX: state.signX, signY: state.signY,
        qrEnabled: state.qrEnabled, qrContent: state.qrContent, qrSize: state.qrSize, qrPos: state.qrPos,
        pngScale: state.pngScale,
        sealImage: state.sealImage.length < 50000 ? state.sealImage : '',
        signImage: state.signImage.length < 50000 ? state.signImage : ''
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch (e) {}
  }

  function autoSave() {
    clearTimeout(autoSave._t);
    autoSave._t = setTimeout(saveStateToStorage, 600);
  }

  function loadStateFromStorage() {
    try {
      var s = localStorage.getItem(STORAGE_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d) return false;
      Object.keys(d).forEach(function (k) {
        if (k === 'signSize_') return;
        if (k in state) state[k] = d[k];
      });
      return true;
    } catch (e) { return false; }
  }

  saveJsonBtn.addEventListener('click', function () {
    syncStateFromUI();
    var data = Object.assign({ version: 2 }, state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadBlob(blob, 'certificate-template-' + Date.now() + '.json');
    toast('模板已保存');
  });

  loadJsonInput.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var d = JSON.parse(e.target.result);
        if (!d || typeof d !== 'object') throw new Error('无效 JSON');
        Object.keys(d).forEach(function (k) {
          if (k in state) state[k] = d[k];
        });
        if (state.type && CERT_TYPES[state.type]) {
          buildTypeButtons();
        }
        syncUIFromState();
        update();
        autoSave();
        toast('模板已载入');
      } catch (err) {
        toast('载入失败：' + (err.message || err));
      }
    };
    reader.readAsText(f);
    this.value = '';
  });

  /* ============================================================
   * 批量生成
   * ============================================================ */
  batchFillBtn.addEventListener('click', function () {
    batchCsvEl.value = [
      'name,award,event,org,date,no',
      '张三,一等奖,2024年度技术大赛,XX 公司,2024-12-22,2024-001',
      '李四,二等奖,2024年度技术大赛,XX 公司,2024-12-22,2024-002',
      '王五,三等奖,2024年度技术大赛,XX 公司,2024-12-22,2024-003'
    ].join('\n');
    toast('已填入示例 CSV');
  });

  function setBatchProgress(cur, total) {
    batchProgEl.style.display = '';
    var pct = total ? (cur / total * 100) : 0;
    progFillEl.style.width = pct + '%';
    progTextEl.textContent = cur + ' / ' + total;
  }

  batchGenBtn.addEventListener('click', function () {
    var csv = batchCsvEl.value.trim();
    if (!csv) { toast('请粘贴 CSV 数据'); return; }
    if (typeof window.JSZip === 'undefined') { toast('jszip.min.js 未加载'); return; }

    var rows = [];
    try {
      if (window.Papa && typeof window.Papa.parse === 'function') {
        var parsed = window.Papa.parse(csv, { header: true, skipEmptyLines: true });
        rows = parsed.data || [];
      } else {
        var lines = csv.split(/\r?\n/).filter(function (l) { return l.trim(); });
        var header = lines[0].split(',').map(function (s) { return s.trim(); });
        for (var i = 1; i < lines.length; i++) {
          var vals = lines[i].split(',').map(function (s) { return s.trim(); });
          var obj = {};
          header.forEach(function (h, idx) { obj[h] = vals[idx] || ''; });
          rows.push(obj);
        }
      }
    } catch (err) {
      toast('CSV 解析失败：' + (err.message || err));
      return;
    }

    if (!rows.length) { toast('CSV 没有有效数据'); return; }

    var btn = this;
    if (btn.disabled) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '批量生成中...';

    var zip = new window.JSZip();
    var idx = 0;
    setBatchProgress(0, rows.length);
    toast('开始批量生成 ' + rows.length + ' 张证书...');

    function processNext() {
      if (idx >= rows.length) {
        zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }).then(function (blob) {
          downloadBlob(blob, 'certificates-' + Date.now() + '.zip');
          toast('批量生成完成：' + rows.length + ' 张');
          btn.disabled = false;
          btn.textContent = oldText;
          setTimeout(function () { batchProgEl.style.display = 'none'; }, 1500);
          currentVars = {};
          update();
        }).catch(function (err) {
          toast('ZIP 生成失败：' + (err.message || err));
          btn.disabled = false;
          btn.textContent = oldText;
        });
        return;
      }

      var row = rows[idx];
      var name = row.name || ('cert-' + (idx + 1));

      currentVars = row;
      syncStateFromUI();

      var qrContent = state.qrContent;
      if (row.no && qrContent && qrContent.indexOf('{no}') !== -1) {
        qrContent = qrContent.replace(/\{no\}/g, row.no);
      }
      state.qrContent = qrContent;

      renderCertificate(row);

      var renderAndCapture = function () {
        if (state.qrEnabled && state.qrContent) {
          generateQRDataUrl(state.qrContent).then(function (url) {
            currentQRDataUrl = url;
            renderCertificate(row);
            setTimeout(function () { captureNow(); }, 80);
          });
        } else {
          currentQRDataUrl = '';
          setTimeout(function () { captureNow(); }, 80);
        }
      };

      function captureNow() {
        captureCertificate(2).then(function (canvas) {
          canvas.toBlob(function (blob) {
            if (blob) {
              var safeName = String(name).replace(/[\\/:*?"<>|]/g, '_') || ('cert-' + (idx + 1));
              zip.file(safeName + '.png', blob);
            }
            idx++;
            setBatchProgress(idx, rows.length);
            setTimeout(processNext, 100);
          }, 'image/png');
        }).catch(function (err) {
          if (window.console) console.error(err);
          idx++;
          setBatchProgress(idx, rows.length);
          setTimeout(processNext, 100);
        });
      }

      renderAndCapture();
    }

    processNext();
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildTypeButtons();
  if (!loadStateFromStorage()) {
    state.date = todayStr();
  }
  syncUIFromState();
  if (state.qrEnabled && state.qrContent) {
    generateQRDataUrl(state.qrContent).then(function (url) {
      currentQRDataUrl = url;
      renderCertificate();
      fitPreview();
    });
  } else {
    renderCertificate();
    fitPreview();
  }
  requestAnimationFrame(fitPreview);

  window.addEventListener('resize', function () {
    setTimeout(fitPreview, 80);
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      update();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      exportPngBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      window.print();
    }
  });
})();
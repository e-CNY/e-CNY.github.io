(function () {
  'use strict';

  // ================= 通用工具 =================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  /* ============ 字体栈 ============ */
  var FONTS = {
    kai:  '"楷体", KaiTi, STKaiti, "Kaiti SC", "LXGW WenKai", serif',
    song: '"宋体", SimSun, STSong, "Songti SC", "LXGW WenKai", serif',
    hei:  '"黑体", SimHei, STHei, "Heiti SC", "Microsoft YaHei", sans-serif',
    li:   '"隶书", LiSu, STLiti, "Lisu SC", KaiTi, "LXGW WenKai", serif',
    yuan: '"幼圆", YouYuan, "Yuanti SC", "Microsoft YaHei", "LXGW WenKai", sans-serif'
  };

  /* ============ 默认状态 ============ */
  var defaultState = {
    shape: 'circle',
    text: '华夏科技有限公司',
    subText: '合同专用章',
    layout: 'arc',
    arcSpan: 0.6,
    subLayout: 'horizontal',
    font: 'kai',
    fontScale: 1.0,
    color: '#c8202a',
    icon: 'star',
    border: 'double',
    serial: 'none',
    aging: 0,
    doubleStamp: false,
    rotation: 0
  };

  var state = JSON.parse(JSON.stringify(defaultState));
  var customLogoImg = null; // 存储上传的Logo对象
  var STORAGE_KEY = 'seal_config_v3';

  // 读取本地缓存
  function loadState() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        for (var key in defaultState) {
          if (parsed[key] !== undefined) state[key] = parsed[key];
        }
      }
    } catch(e) {}
  }

  // 保存状态
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e) {}
  }

  /* ============ DOM ============ */
  var canvas       = document.getElementById('sealCanvas');
  var mainTextEl   = document.getElementById('mainText');
  var subTextEl    = document.getElementById('subText');
  var fontSelect   = document.getElementById('fontSelect');
  var fontScaleEl  = document.getElementById('fontScale');
  var fontScaleVal = document.getElementById('fontScaleVal');
  var colorPicker  = document.getElementById('colorPicker');
  var rotationEl   = document.getElementById('rotation');
  var rotationVal  = document.getElementById('rotationVal');
  var textLenEl    = document.getElementById('textLen');
  var exportSizeEl = document.getElementById('exportSize');
  var downloadBtn  = document.getElementById('downloadBtn');
  var layoutGroup  = document.getElementById('layoutGroup');
  var canvasWrap   = document.getElementById('canvasWrap');
  
  var arcSpanEl    = document.getElementById('arcSpan');
  var arcSpanVal   = document.getElementById('arcSpanVal');
  var arcScaleGroup = document.getElementById('arcScaleGroup');

  var customIconWrap = document.getElementById('customIconWrap');
  var logoUpload   = document.getElementById('logoUpload');
  var btnUploadLogo = document.getElementById('btnUploadLogo');
  var doubleStampEl = document.getElementById('doubleStamp');

  /* ============ 绘制核心 ============ */
  function pseudoRandom(x, y, seed) {
    var sin = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
    return sin - Math.floor(sin);
  }

  function renderSeal(ctx, size, seed) {
    ctx.clearRect(0, 0, size, size);

    var cx = size / 2;
    var cy = size / 2;
    var color = state.color;
    var shape = state.shape;

    // 计算形状外接半径
    var pad = size * 0.045;
    var R = size / 2 - pad;
    
    // 对于椭圆，稍微压扁
    var rx = shape === 'ellipse' ? R : R;
    var ry = shape === 'ellipse' ? R * 0.75 : R;

    var borderWidth = size * 0.018;
    var gapInside = size * 0.02;
    var doubleGap = size * 0.012;

    // 内圈半径
    var innerR = R - borderWidth - gapInside - (state.border === 'double' ? borderWidth + doubleGap : 0);
    var innerRX = rx - borderWidth - gapInside - (state.border === 'double' ? borderWidth + doubleGap : 0);
    var innerRY = ry - borderWidth - gapInside - (state.border === 'double' ? borderWidth + doubleGap : 0);

    /* 保存基础状态，用于重影 */
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);

    // 绘制内容
    function drawContent(offsetX, offsetY, alpha) {
      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.globalAlpha = alpha;
      
      ctx.strokeStyle = color;
      ctx.fillStyle = color;

      /* 1. 边框 */
      if (state.border !== 'none') {
        ctx.lineWidth = borderWidth;
        drawShapePath(ctx, cx, cy, rx, ry, shape, R);
        ctx.stroke();

        if (state.border === 'double') {
          var ibRX = rx - borderWidth - doubleGap;
          var ibRY = ry - borderWidth - doubleGap;
          drawShapePath(ctx, cx, cy, ibRX, ibRY, shape, R - borderWidth - doubleGap);
          ctx.stroke();
        }
      }

      /* 2. 防伪流水号 */
      if (state.serial !== 'none') {
        drawSerialNumber(ctx, cx, cy, innerRX, innerRY, color, size);
      }

      /* 3. 中心图案 / Logo */
      var iconRadius = 0;
      if (state.icon === 'star') {
        iconRadius = size * 0.10;
        drawStar(ctx, cx, cy, iconRadius, color);
      } else if (state.icon === 'custom' && customLogoImg) {
        iconRadius = size * 0.14; // 上传的Logo通常需要大一点
        var imgSize = iconRadius * 2;
        // 确保图片染上印泥颜色 (通过离屏Canvas处理)
        var tempCanvas = document.createElement('canvas');
        tempCanvas.width = imgSize;
        tempCanvas.height = imgSize;
        var tCtx = tempCanvas.getContext('2d');
        // 先画图
        tCtx.drawImage(customLogoImg, 0, 0, imgSize, imgSize);
        // 再叠加颜色 (source-in)
        tCtx.globalCompositeOperation = 'source-in';
        tCtx.fillStyle = color;
        tCtx.fillRect(0, 0, imgSize, imgSize);
        
        ctx.drawImage(tempCanvas, cx - iconRadius, cy - iconRadius, imgSize, imgSize);
      }

      /* 4. 主文字 */
      var layout = state.layout;
      if (shape === 'square' && layout === 'arc') layout = 'horizontal'; // 方形不支持环形

      var textRX = innerRX;
      var textRY = innerRY;

      if (layout === 'arc') {
        // 根据弧度占比计算可用距离
        var n = Array.from(state.text.replace(/\s+/g, '')).length;
        var totalSpan = Math.min(4.0, n * 0.4 + 1.2) * (state.arcSpan / 0.6); 
        
        // 保证文字字号不会因为弧度太扁而重叠
        var autoFontSize = innerR * (totalSpan / Math.max(1, n - 1)) * 0.65;
        autoFontSize = Math.min(autoFontSize, innerR * 0.45);
        
        var fontSize = autoFontSize * state.fontScale;
        // 计算半径
        textRX = innerRX - fontSize / 2 - innerRX * 0.03;
        textRY = innerRY - fontSize / 2 - innerRY * 0.03;

        // 防止碰到中心的Logo
        if (iconRadius > 0) {
          var minR = iconRadius + fontSize * 0.8;
          if (textRX < minR) textRX = Math.min(minR, innerRX - fontSize / 2);
          if (textRY < minR) textRY = Math.min(minR, innerRY - fontSize / 2);
        }

        drawArcText(ctx, cx, cy, textRX, textRY, totalSpan, state.text, fontSize, color);
      } 
      else if (layout === 'horizontal') {
        drawHorizontalText(ctx, cx, cy, innerRX, innerRY, iconRadius, color, size);
      } 
      else {
        drawVerticalText(ctx, cx, cy, innerRX, innerRY, iconRadius, color, size);
      }

      /* 5. 副文字 (底部) */
      if (state.subText.trim()) {
        if (state.subLayout === 'arc' && shape !== 'square') {
          // 底部弧形文字：反向计算角度
          var subFontSize = size * 0.065 * state.fontScale;
          var subRX = textRX + fontSize * 0.1; // 比主字稍微靠外一点点？
          var subRY = textRY + fontSize * 0.1;
          
          // 底部环的跨度
          var subN = Array.from(state.subText).length;
          var subSpan = Math.min(2.5, subN * 0.4 + 0.8) * (state.arcSpan / 0.6);
          
          drawBottomArcText(ctx, cx, cy, innerRX * 0.9, innerRY * 0.9, subSpan, state.subText, subFontSize, color);
        } else {
          drawSubText(ctx, cx, cy, innerRX, innerRY, color, size);
        }
      }

      ctx.restore();
    }

    /* 执行绘制 (处理重影) */
    if (state.doubleStamp) {
      // 第一层重影 (偏移，低透明度)
      drawContent(size * 0.01, size * 0.012, 0.3);
      // 第二层实印
      drawContent(0, 0, 1.0);
    } else {
      drawContent(0, 0, 1.0);
    }

    ctx.restore();

    /* 6. 噪点与做旧 */
    applyRealisticInk(ctx, size, seed);
    if (state.aging > 0) {
      applyAging(ctx, size, state.aging, seed);
    }
  }

  /* ---------- 通用形状路径 (支持多边形) ---------- */
  function drawShapePath(ctx, cx, cy, rx, ry, shape, R) {
    ctx.beginPath();
    if (shape === 'square') {
      var side = R * 1.8;
      var r = side * 0.04; // 圆角
      var half = side / 2;
      ctx.moveTo(cx - half + r, cy - half);
      ctx.lineTo(cx + half - r, cy - half);
      ctx.quadraticCurveTo(cx + half, cy - half, cx + half, cy - half + r);
      ctx.lineTo(cx + half, cy + half - r);
      ctx.quadraticCurveTo(cx + half, cy + half, cx + half - r, cy + half);
      ctx.lineTo(cx - half + r, cy + half);
      ctx.quadraticCurveTo(cx - half, cy + half, cx - half, cy + half - r);
      ctx.lineTo(cx - half, cy - half + r);
      ctx.quadraticCurveTo(cx - half, cy - half, cx - half + r, cy - half);
      ctx.closePath();
    } else if (shape === 'hexagon' || shape === 'octagon') {
      var sides = shape === 'hexagon' ? 6 : 8;
      // 让边角看起来更圆润一点
      for (var i = 0; i < sides; i++) {
        var angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
        var x = cx + R * Math.cos(angle);
        var y = cy + R * Math.sin(angle);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    }
  }

  /* ---------- 五角星 ---------- */
  function drawStar(ctx, cx, cy, radius, color) {
    var points = 5;
    var outer = radius;
    var inner = radius * 0.382;
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var r = (i % 2 === 0) ? outer : inner;
      var angle = -Math.PI / 2 + (i * Math.PI) / points;
      var x = cx + r * Math.cos(angle);
      var y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  /* ---------- 环形文字 (顶部) ---------- */
  function drawArcText(ctx, cx, cy, rx, ry, totalSpan, text, fontSize, color) {
    var chars = Array.from(text.replace(/\s+/g, ''));
    var n = chars.length;
    if (n === 0) return;

    var startAngle = 3 * Math.PI / 2 - totalSpan / 2;

    ctx.save();
    ctx.font = '700 ' + fontSize.toFixed(1) + 'px ' + FONTS[state.font];
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0.5 : i / (n - 1);
      var angle = startAngle + totalSpan * t;

      var x = cx + rx * Math.cos(angle);
      var y = cy + ry * Math.sin(angle);
      var rot = Math.atan2(ry * Math.cos(angle), -rx * Math.sin(angle));

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- 环形文字 (底部，副文字专用) ---------- */
  function drawBottomArcText(ctx, cx, cy, rx, ry, totalSpan, text, fontSize, color) {
    var chars = Array.from(text.replace(/\s+/g, ''));
    var n = chars.length;
    if (n === 0) return;

    // 起始角度在正下方 (PI/2) 左右分布
    var startAngle = Math.PI / 2 - totalSpan / 2;

    ctx.save();
    ctx.font = '700 ' + fontSize.toFixed(1) + 'px ' + FONTS[state.font];
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0.5 : i / (n - 1);
      var angle = startAngle + totalSpan * t;

      var x = cx + rx * Math.cos(angle);
      var y = cy + ry * Math.sin(angle);
      // 底部的文字方向需要反转，否则字是倒着的
      var rot = Math.atan2(ry * Math.cos(angle), -rx * Math.sin(angle)) + Math.PI; 

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // 由于旋转了PI，需要把文字本身再翻回来，或者直接利用倒置特性
      // 实际上标准公章底部的字，相对圆心是放射状的，不需要加PI
      ctx.rotate(-Math.PI);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- 横排文字 ---------- */
  function drawHorizontalText(ctx, cx, cy, rx, ry, iconRadius, color, size) {
    var text = state.text.trim();
    if (!text) return;

    var maxWidth = rx * 1.6;
    var fontSize = size * 0.13 * state.fontScale;
    fontSize = Math.min(fontSize, ry * 0.5);

    ctx.save();
    ctx.font = '700 ' + fontSize + 'px ' + FONTS[state.font];
    var measured = ctx.measureText(text).width;
    if (measured > maxWidth) {
      fontSize = fontSize * (maxWidth / measured);
      ctx.font = '700 ' + fontSize + 'px ' + FONTS[state.font];
    }

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var textY = cy;
    if (iconRadius > 0) textY = cy + iconRadius + fontSize * 0.6;
    if (textY + fontSize / 2 > cy + ry * 0.7) textY = cy + ry * 0.55;

    ctx.fillText(text, cx, textY);
    ctx.restore();
  }

  /* ---------- 竖排文字 ---------- */
  function drawVerticalText(ctx, cx, cy, rx, ry, iconRadius, color, size) {
    var chars = Array.from(state.text.replace(/\s+/g, ''));
    var n = chars.length;
    if (n === 0) return;

    var availableH = ry * 1.5;
    var fontSize = Math.min(size * 0.13 * state.fontScale, availableH / n * 0.92);
    fontSize = Math.min(fontSize, rx * 0.55);

    var lineHeight = fontSize * 1.08;
    var totalH = lineHeight * n;
    var startY = cy - totalH / 2 + lineHeight / 2;

    if (iconRadius > 0 && startY - fontSize / 2 < cy - iconRadius - fontSize * 0.5) {
      startY = cy + iconRadius + fontSize * 0.7 + lineHeight / 2;
    }

    ctx.save();
    ctx.font = '700 ' + fontSize.toFixed(1) + 'px ' + FONTS[state.font];
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < n; i++) {
      var y = startY + i * lineHeight;
      if (y + fontSize / 2 > cy + ry * 0.85) break;
      ctx.fillText(chars[i], cx, y);
    }
    ctx.restore();
  }

  /* ---------- 底部横排文字 ---------- */
  function drawSubText(ctx, cx, cy, rx, ry, color, size) {
    var text = state.subText.trim();
    if (!text) return;

    var maxWidth = rx * 1.5;
    var fontSize = size * 0.062 * state.fontScale;

    ctx.save();
    ctx.font = '700 ' + fontSize + 'px ' + FONTS[state.font];
    var measured = ctx.measureText(text).width;
    if (measured > maxWidth) {
      fontSize = fontSize * (maxWidth / measured);
      ctx.font = '700 ' + fontSize + 'px ' + FONTS[state.font];
    }

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var y = cy + ry * 0.62;
    var maxY = cy + ry - fontSize * 0.9;
    if (y > maxY) y = maxY;

    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  /* ---------- 防伪流水号 ---------- */
  function drawSerialNumber(ctx, cx, cy, rx, ry, color, size) {
    var fontSize = size * 0.045;
    var chars = state.serial === 'long' ? 'No. ' + Date.now().toString().slice(-8) : Math.random().toString(36).slice(-6).toUpperCase();
    
    ctx.save();
    ctx.font = '500 ' + fontSize + 'px monospace';
    ctx.fillStyle = color;
    
    // 在左下角斜着印
    var x = cx - rx * 0.75;
    var y = cy + ry * 0.65;
    
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 4);
    ctx.fillText(chars, 0, 0);
    ctx.restore();
  }

  /* ---------- 真实印油质感 ---------- */
  function applyRealisticInk(ctx, size, seed) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    
    // 边缘变浅
    var gradient = ctx.createRadialGradient(size/2, size/2, size*0.1, size/2, size/2, size*0.5);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(0.75, 'rgba(0,0,0,0.05)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    // 边缘毛刺 (大颗粒噪点)
    var spikes = 400;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (var i = 0; i < spikes; i++) {
      var angle = pseudoRandom(i, 1, seed) * Math.PI * 2;
      var dist = size * 0.44 + pseudoRandom(i, 2, seed) * size * 0.06;
      var x = size/2 + Math.cos(angle) * dist;
      var y = size/2 + Math.sin(angle) * dist;
      var r = pseudoRandom(i, 3, seed) * size * 0.008 + 0.5;
      
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // 内部随机小划痕
    var scratches = 100;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    for (var j = 0; j < scratches; j++) {
      var sx = pseudoRandom(j, 4, seed) * size;
      var sy = pseudoRandom(j, 5, seed) * size;
      var len = pseudoRandom(j, 6, seed) * size * 0.05;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy + len);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ---------- 固定噪点做旧 ---------- */
  function applyAging(ctx, size, level, seed) {
    var densities = [0, 0.0006, 0.0018, 0.0040];
    var density = densities[level] || 0;
    var count = Math.floor(size * size * density);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,1)';

    for (var i = 0; i < count; i++) {
      var x = pseudoRandom(i, 1, seed) * size;
      var y = pseudoRandom(i, 2, seed) * size;
      var r = pseudoRandom(i, 3, seed) * size * 0.0025 + 0.4;
      
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    var bigCount = Math.floor(count * 0.04);
    for (var j = 0; j < bigCount; j++) {
      var bx = pseudoRandom(j, 11, seed) * size;
      var by = pseudoRandom(j, 12, seed) * size;
      var br = pseudoRandom(j, 13, seed) * size * 0.015 + 1.5;
      
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* ============ 预览与导出 ============ */
  var globalSeed = Date.now() % 10000;

  function drawPreview() {
    var dpr = window.devicePixelRatio || 1;
    var cssSize = canvas.clientWidth || 400;
    var pixels = Math.round(cssSize * dpr);
    if (canvas.width !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderSeal(ctx, cssSize, globalSeed);
  }

  function exportPNG() {
    var outSize = parseInt(exportSizeEl.value, 10) || 1024;
    var off = document.createElement('canvas');
    off.width = outSize;
    off.height = outSize;
    var ctx = off.getContext('2d');
    renderSeal(ctx, outSize, globalSeed);

    off.toBlob(function (blob) {
      if (!blob) return;
      var d = new Date();
      var ts = d.getFullYear()
        + String(d.getMonth() + 1).padStart(2, '0')
        + String(d.getDate()).padStart(2, '0')
        + '_' + String(d.getHours()).padStart(2, '0')
        + String(d.getMinutes()).padStart(2, '0')
        + String(d.getSeconds()).padStart(2, '0');
      
      var filename = 'seal_' + ts + '_' + outSize + '.png';
      // 使用 FileSaver
      if (window.saveAs) {
        window.saveAs(blob, filename);
      } else {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      }
      showToast('印章已下载');
    }, 'image/png');
  }

  /* ============ 事件绑定 ============ */
  function bindSeg(segId, key, onUpdate) {
    var el = document.getElementById(segId);
    el.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-value]');
      if (!btn) return;
      Array.prototype.forEach.call(el.children, function (b) {
        b.classList.toggle('active', b === btn);
      });
      var v = btn.dataset.value;
      state[key] = (key === 'aging') ? parseInt(v, 10) : v;
      if (onUpdate) onUpdate(v);
      saveState();
      drawPreview();
    });
  }

  // 形状
  bindSeg('shapeSeg', 'shape', function () {
    if (state.shape === 'square' && state.layout === 'arc') {
      state.layout = 'horizontal';
      Array.prototype.forEach.call(
        document.getElementById('layoutSeg').children,
        function (b) { b.classList.toggle('active', b.dataset.value === 'horizontal'); }
      );
    }
    layoutGroup.style.opacity = (state.shape === 'square') ? '.55' : '1';
    arcScaleGroup.style.opacity = (state.shape === 'square') ? '.55' : '1';
  });

  bindSeg('layoutSeg', 'layout');
  bindSeg('subLayoutSeg', 'subLayout');
  bindSeg('iconSeg', 'icon', function(val) {
    customIconWrap.style.display = val === 'custom' ? 'block' : 'none';
  });
  bindSeg('borderSeg', 'border');
  bindSeg('serialSeg', 'serial');
  bindSeg('agingSeg', 'aging');

  // 环形文字占比
  arcSpanEl.addEventListener('input', function() {
    state.arcSpan = parseFloat(this.value);
    arcSpanVal.textContent = Math.round(state.arcSpan * 100) + '%';
    saveState();
    drawPreview();
  });

  // 主文字
  mainTextEl.addEventListener('input', function () {
    state.text = mainTextEl.value;
    textLenEl.textContent = Array.from(state.text).length + ' / 25';
    saveState();
    drawPreview();
  });

  // 副文字
  subTextEl.addEventListener('input', function () {
    state.subText = subTextEl.value;
    saveState();
    drawPreview();
  });

  // 字体
  fontSelect.addEventListener('change', function () {
    state.font = fontSelect.value;
    saveState();
    drawPreview();
  });

  // 字号
  fontScaleEl.addEventListener('input', function () {
    state.fontScale = parseFloat(fontScaleEl.value) || 1;
    fontScaleVal.textContent = state.fontScale.toFixed(2) + '×';
    saveState();
    drawPreview();
  });

  // 颜色预设
  Array.prototype.forEach.call(document.querySelectorAll('.swatch'), function (btn) {
    btn.addEventListener('click', function () {
      var c = btn.dataset.color;
      state.color = c;
      colorPicker.value = c;
      document.querySelectorAll('.swatch').forEach(function (s) {
        s.classList.toggle('active', s === btn);
      });
      saveState();
      drawPreview();
    });
  });

  colorPicker.addEventListener('input', function () {
    state.color = colorPicker.value;
    document.querySelectorAll('.swatch').forEach(function (s) { s.classList.remove('active'); });
    saveState();
    drawPreview();
  });

  // 旋转
  rotationEl.addEventListener('input', function () {
    state.rotation = parseFloat(rotationEl.value) || 0;
    rotationVal.textContent = state.rotation + '°';
    saveState();
    drawPreview();
  });

  // 盖印重影
  doubleStampEl.addEventListener('change', function() {
    state.doubleStamp = this.checked;
    saveState();
    drawPreview();
  });

  // Logo上传
  btnUploadLogo.addEventListener('click', function() {
    logoUpload.click();
  });

  logoUpload.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      var img = new Image();
      img.onload = function() {
        customLogoImg = img;
        drawPreview();
        showToast('Logo 上传成功');
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  });

  // 导出与重置
  downloadBtn.addEventListener('click', exportPNG);

  document.getElementById('btn-reset').addEventListener('click', function () {
    if (confirm('确定要恢复所有默认设置吗？')) {
      state = JSON.parse(JSON.stringify(defaultState));
      customLogoImg = null;
      localStorage.removeItem(STORAGE_KEY);
      globalSeed = Date.now() % 10000;
      syncUI();
      drawPreview();
      showToast('已恢复默认设置');
    }
  });

  // 预览背景
  document.querySelectorAll('.bg-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.bg-btn').forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      canvasWrap.className = 'canvas-wrap bg-' + this.dataset.bg;
    });
  });

  // 响应式
  if (window.ResizeObserver) {
    new ResizeObserver(drawPreview).observe(canvas);
  } else {
    window.addEventListener('resize', drawPreview);
  }

  /* ============ 初始化 ============ */
  function syncUI() {
    mainTextEl.value = state.text;
    subTextEl.value = state.subText;
    textLenEl.textContent = Array.from(state.text).length + ' / 25';
    
    fontSelect.value = state.font;
    fontScaleEl.value = state.fontScale;
    fontScaleVal.textContent = state.fontScale.toFixed(2) + '×';
    
    colorPicker.value = state.color;
    document.querySelectorAll('.swatch').forEach(function (s) {
      s.classList.toggle('active', s.dataset.color === state.color);
    });

    rotationEl.value = state.rotation;
    rotationVal.textContent = state.rotation + '°';

    arcSpanEl.value = state.arcSpan;
    arcSpanVal.textContent = Math.round(state.arcSpan * 100) + '%';

    doubleStampEl.checked = state.doubleStamp;

    function setSeg(segId, value) {
      Array.prototype.forEach.call(document.getElementById(segId).children, function (b) {
        b.classList.toggle('active', b.dataset.value === String(value));
      });
    }
    setSeg('shapeSeg', state.shape);
    setSeg('layoutSeg', state.layout);
    setSeg('subLayoutSeg', state.subLayout);
    setSeg('iconSeg', state.icon);
    setSeg('borderSeg', state.border);
    setSeg('serialSeg', state.serial);
    setSeg('agingSeg', state.aging);

    layoutGroup.style.opacity = (state.shape === 'square') ? '.55' : '1';
    arcScaleGroup.style.opacity = (state.shape === 'square') ? '.55' : '1';
    customIconWrap.style.display = state.icon === 'custom' ? 'block' : 'none';
  }

  function init() {
    loadState();
    syncUI();
    drawPreview();
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(drawPreview);
  }

  init();
})();
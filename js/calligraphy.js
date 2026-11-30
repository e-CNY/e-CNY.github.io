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

  // ================= DOM 元素 =================
  var fontSelect = document.getElementById('cg-font-family');
  var fontInput = document.getElementById('cg-font-input');
  var fontNameLabel = document.getElementById('cg-font-name');
  var textInput = document.getElementById('cg-text');
  var wordCount = document.getElementById('cg-word-count');
  
  var gridStyleSelect = document.getElementById('cg-grid-style');
  var modeSelect = document.getElementById('cg-mode');
  var layoutSelect = document.getElementById('cg-layout');
  var bgColorInput = document.getElementById('cg-bg-color');
  var gridColorInput = document.getElementById('cg-grid-color');
  var textColorInput = document.getElementById('cg-text-color');
  
  var paddingInput = document.getElementById('cg-padding');
  var gapInput = document.getElementById('cg-gap');
  var gridWidthInput = document.getElementById('cg-grid-width');
  var textSizeInput = document.getElementById('cg-text-size');
  
  var exportFormat = document.getElementById('cg-export-format');
  var btnPreview = document.getElementById('btn-preview');
  var btnExportSingle = document.getElementById('btn-export-single');
  var btnDownload = document.getElementById('btn-download');
  
  var canvas = document.getElementById('cg-canvas');
  var ctx = canvas.getContext('2d');
  
  var paginationBox = document.getElementById('cg-pagination');
  var btnPrevPage = document.getElementById('btn-prev-page');
  var btnNextPage = document.getElementById('btn-next-page');
  var pageInfo = document.getElementById('cg-page-info');

  // ================= 状态变量 =================
  var customFontName = '';
  var currentFontFamily = fontSelect.value;
  var charsPerPage = 100;
  var cols = 10;
  var rows = 10;
  var pagesData = [];
  var currentPageIndex = 0;
  var LS_KEY = 'calligraphy_state_v1';
  var saveTimer = null;

  // ================= 0. 本地缓存 =================
  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function() {
      try {
        var state = {
          text: textInput.value,
          font: fontSelect.value,
          gridStyle: gridStyleSelect.value,
          mode: modeSelect.value,
          layout: layoutSelect.value,
          bgColor: bgColorInput.value,
          gridColor: gridColorInput.value,
          textColor: textColorInput.value,
          padding: paddingInput.value,
          gap: gapInput.value,
          gridWidth: gridWidthInput.value,
          textSize: textSizeInput.value
        };
        localStorage.setItem(LS_KEY, JSON.stringify(state));
      } catch(e) {}
    }, 500);
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      var state = JSON.parse(raw);
      
      if (state.text) textInput.value = state.text;
      if (state.font) { fontSelect.value = state.font; currentFontFamily = state.font; }
      if (state.gridStyle) gridStyleSelect.value = state.gridStyle;
      if (state.mode) modeSelect.value = state.mode;
      if (state.layout) layoutSelect.value = state.layout;
      if (state.bgColor) bgColorInput.value = state.bgColor;
      if (state.gridColor) gridColorInput.value = state.gridColor;
      if (state.textColor) textColorInput.value = state.textColor;
      if (state.padding) paddingInput.value = state.padding;
      if (state.gap) gapInput.value = state.gap;
      if (state.gridWidth) gridWidthInput.value = state.gridWidth;
      if (state.textSize) textSizeInput.value = state.textSize;
      
      return true;
    } catch(e) { return false; }
  }

  // 绑定所有控件自动保存
  [fontSelect, gridStyleSelect, modeSelect, layoutSelect, bgColorInput, gridColorInput, textColorInput, paddingInput, gapInput, gridWidthInput, textSizeInput].forEach(function(el) {
    el.addEventListener('input', saveState);
    el.addEventListener('change', saveState);
  });

  // ================= 1. 字体加载逻辑 =================
  fontSelect.addEventListener('change', function() {
    currentFontFamily = this.value;
    if (customFontName) {
      fontNameLabel.textContent = '已回退至内置字体';
      customFontName = '';
    }
    if (pagesData.length > 0) drawPage(currentPageIndex);
  });

  fontInput.addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function (e) {
      var fontBuffer = e.target.result;
      var uniqueName = 'CustomFont_' + Date.now();
      
      try {
        var fontFace = new FontFace(uniqueName, fontBuffer);
        fontFace.load().then(function (loadedFace) {
          document.fonts.add(loadedFace);
          customFontName = '"' + uniqueName + '"';
          fontNameLabel.textContent = '✅ ' + file.name;
          showToast('自定义字体加载成功');
          if (pagesData.length > 0) drawPage(currentPageIndex);
        }).catch(function (err) {
          showToast('字体解析失败，请确认格式正确');
          fontNameLabel.textContent = '解析失败';
        });
      } catch (err) {
        showToast('浏览器不支持该字体格式');
      }
    };
    reader.readAsArrayBuffer(file);
  });

  // ================= 2. 字数统计 =================
  textInput.addEventListener('input', function () {
    var len = this.value.replace(/\s/g, '').length; 
    wordCount.textContent = len + '/2000字';
    if (len > 2000) {
      wordCount.style.color = 'red';
    } else {
      wordCount.style.color = '#8a5a2b';
    }
    btnDownload.disabled = true;
    btnExportSingle.disabled = true;
  });

  // ================= 3. 预览与分页核心逻辑 =================
  function getLayoutConfig() {
    var val = layoutSelect.value.split('x');
    cols = parseInt(val[0], 10);
    rows = parseInt(val[1], 10);
    charsPerPage = cols * rows;
  }

  function splitIntoPages(text) {
    var rawChars = text.replace(/[\r\n]/g, '').split('');
    var processedChars = [];
    var mode = modeSelect.value;

    if (mode === 'copy') {
      rawChars.forEach(function(char) {
        processedChars.push({ char: char, isTrace: true });
        processedChars.push({ char: '', isTrace: false });
      });
    } else if (mode === 'alternate') {
      // 一行描红一行空白
      var rowsCount = Math.ceil(rawChars.length / cols);
      for(var r = 0; r < rowsCount; r++) {
        var isTraceRow = (r % 2 === 0);
        for(var c = 0; c < cols; c++) {
          var idx = r * cols + c;
          if (idx >= rawChars.length) {
            processedChars.push({ char: '', isTrace: false });
          } else {
            processedChars.push({ char: rawChars[idx], isTrace: isTraceRow });
          }
        }
      }
    } else {
      rawChars.forEach(function(char) {
        processedChars.push({ char: char, isTrace: true });
      });
    }

    pagesData = [];
    for (var i = 0; i < processedChars.length; i += charsPerPage) {
      pagesData.push(processedChars.slice(i, i + charsPerPage));
    }
  }

  function drawGrid(startX, startY, size, style, color, lineWidth) {
    if (style === 'none') return;
    
    ctx.strokeStyle = color; 
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(startX, startY, size, size);

    if (style === 'tian' || style === 'mi' || style === 'hui') {
      ctx.beginPath();
      ctx.moveTo(startX + size / 2, startY);
      ctx.lineTo(startX + size / 2, startY + size);
      ctx.moveTo(startX, startY + size / 2);
      ctx.lineTo(startX + size, startY + size / 2);
      ctx.stroke();
    }
    if (style === 'mi') {
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(startX + size, startY + size);
      ctx.moveTo(startX + size, startY);
      ctx.lineTo(startX, startY + size);
      ctx.stroke();
    }
    if (style === 'hui') {
      // 回宫格：内框
      var innerSize = size * 0.7;
      var innerOffset = size * 0.15;
      ctx.strokeRect(startX + innerOffset, startY + innerOffset, innerSize, innerSize);
    }
    if (style === 'jiu') {
      // 九宫格
      var w3 = size / 3;
      ctx.beginPath();
      ctx.moveTo(startX + w3, startY); ctx.lineTo(startX + w3, startY + size);
      ctx.moveTo(startX + w3 * 2, startY); ctx.lineTo(startX + w3 * 2, startY + size);
      ctx.moveTo(startX, startY + w3); ctx.lineTo(startX + size, startY + w3);
      ctx.moveTo(startX, startY + w3 * 2); ctx.lineTo(startX + size, startY + w3 * 2);
      ctx.stroke();
    }
  }

  function drawPage(pageIndex) {
    if (pageIndex < 0 || pageIndex >= pagesData.length) return;
    currentPageIndex = pageIndex;
    
    var pageChars = pagesData[pageIndex];
    var padding = parseInt(paddingInput.value, 10);
    var gap = parseInt(gapInput.value, 10);
    var lineWidth = parseFloat(gridWidthInput.value);
    var cellSize = 100; // 基础单元格大小
    var textRatio = parseFloat(textSizeInput.value);
    
    canvas.width = padding * 2 + cols * cellSize + (cols - 1) * gap;
    canvas.height = padding * 2 + rows * cellSize + (rows - 1) * gap;

    // 绘制背景
    ctx.fillStyle = bgColorInput.value;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var style = gridStyleSelect.value;
    var mode = modeSelect.value;
    var gColor = gridColorInput.value;
    var tColor = textColorInput.value;

    var activeFont = customFontName ? (customFontName + ', ' + fontSelect.value) : fontSelect.value;

    for (var i = 0; i < charsPerPage; i++) {
      var r = Math.floor(i / cols);
      var c = i % cols;
      var x = padding + c * (cellSize + gap);
      var y = padding + r * (cellSize + gap);

      // 画格子
      drawGrid(x, y, cellSize, style, gColor, lineWidth);

      var item = pageChars[i];
      if (item && item.char && mode !== 'blank') {
        ctx.font = (cellSize * textRatio) + 'px ' + activeFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var cx = x + cellSize / 2;
        var cy = y + cellSize / 2 + cellSize * 0.05;

        if (mode === 'trace') {
          ctx.fillStyle = tColor + '80'; // 加透明度做浅色
          ctx.fillText(item.char, cx, cy);
        } else if (mode === 'dashed') {
          ctx.strokeStyle = tColor + '99';
          ctx.lineWidth = Math.max(1, lineWidth);
          ctx.setLineDash([3, 3]);
          ctx.strokeText(item.char, cx, cy);
          ctx.setLineDash([]);
        } else if (item.isTrace) {
          // copy 和 alternate 模式下，需要画的字
          // 原逻辑统用浅色，但如果是深色描红也可以。
          // 为了美观，统一使用较浅的描红色
          ctx.fillStyle = tColor + '60'; 
          ctx.fillText(item.char, cx, cy);
        }
      }
    }
    
    // 更新分页 UI
    pageInfo.textContent = `第 ${pageIndex + 1} 页 / 共 ${pagesData.length} 页`;
    btnPrevPage.disabled = (pageIndex === 0);
    btnNextPage.disabled = (pageIndex === pagesData.length - 1);
  }

  // ================= 4. 事件绑定 =================
  btnPreview.addEventListener('click', function () {
    var text = textInput.value.trim();
    if (!text) return showToast('请输入要练习的文字');

    getLayoutConfig();
    splitIntoPages(text);

    if (pagesData.length === 0) return;

    showToast('正在生成预览...');
    document.fonts.ready.then(function() {
      drawPage(0);
      paginationBox.style.display = 'flex';
      btnDownload.disabled = false;
      btnExportSingle.disabled = false;
      showToast('预览生成成功');
    });
  });

  btnPrevPage.addEventListener('click', function() {
    if (currentPageIndex > 0) drawPage(currentPageIndex - 1);
  });

  btnNextPage.addEventListener('click', function() {
    if (currentPageIndex < pagesData.length - 1) drawPage(currentPageIndex + 1);
  });

  // 更改配置自动重绘
  [gridStyleSelect, modeSelect, bgColorInput, gridColorInput, textColorInput, paddingInput, gapInput, gridWidthInput, textSizeInput].forEach(function(el) {
    el.addEventListener('input', function() {
      if (pagesData.length > 0) drawPage(currentPageIndex);
    });
  });

  // ================= 5. 导出逻辑 (使用 FileSaver) =================
  
  // 单页 PNG 导出
  btnExportSingle.addEventListener('click', function() {
    if (pagesData.length === 0) return;
    drawPage(currentPageIndex);
    canvas.toBlob(function(blob) {
      if (window.saveAs) {
        window.saveAs(blob, '字帖_第' + (currentPageIndex + 1) + '页.png');
      } else {
        fallbackDownload(blob, '字帖_第' + (currentPageIndex + 1) + '页.png');
      }
      showToast('当前页已下载');
    }, 'image/png');
  });

  // 多页打包下载
  btnDownload.addEventListener('click', async function () {
    if (pagesData.length === 0) return;

    var format = exportFormat.value;
    var originalText = btnDownload.textContent;
    btnDownload.textContent = '⏳ 正在生成...';
    btnDownload.disabled = true;
    btnExportSingle.disabled = true;

    try {
      await document.fonts.ready;

      if (format === 'pdf') {
        var jsPDF = window.jspdf.jsPDF;
        var pdf = new jsPDF('p', 'mm', 'a4');
        var a4W = 210, a4H = 297;
        var margin = 10;

        for (var i = 0; i < pagesData.length; i++) {
          if (i > 0) pdf.addPage();
          drawPage(i);
          var imgData = canvas.toDataURL('image/jpeg', 0.95);
          
          var canvasRatio = canvas.width / canvas.height;
          var finalW = a4W - margin * 2;
          var finalH = finalW / canvasRatio;
          
          if (finalH > a4H - margin * 2) { 
            finalH = a4H - margin * 2; 
            finalW = finalH * canvasRatio; 
          }

          var xOffset = margin + ((a4W - margin * 2) - finalW) / 2;
          var yOffset = margin + ((a4H - margin * 2) - finalH) / 2;
          pdf.addImage(imgData, 'JPEG', xOffset, yOffset, finalW, finalH);
        }
        
        var pdfBlob = pdf.output('blob');
        if (window.saveAs) {
          window.saveAs(pdfBlob, '书法字帖_' + Date.now() + '.pdf');
        } else {
          fallbackDownload(pdfBlob, '书法字帖_' + Date.now() + '.pdf');
        }

      } else if (format === 'png' || format === 'jpg') {
        if (typeof JSZip === 'undefined') throw new Error('JSZip 库未加载');
        var zip = new JSZip();
        var ext = format === 'png' ? 'png' : 'jpg';
        var mime = format === 'png' ? 'image/png' : 'image/jpeg';

        for (var i = 0; i < pagesData.length; i++) {
          drawPage(i);
          var dataUrl = canvas.toDataURL(mime, 0.95);
          var base64Data = dataUrl.split(',')[1];
          zip.file('calligraphy_page_' + (i + 1) + '.' + ext, base64Data, { base64: true });
        }

        var content = await zip.generateAsync({ type: 'blob' });
        if (window.saveAs) {
          window.saveAs(content, 'calligraphy_images_' + Date.now() + '.zip');
        } else {
          fallbackDownload(content, 'calligraphy_images_' + Date.now() + '.zip');
        }
      }
      
      showToast('文件生成成功，已开始下载');
    } catch (e) {
      console.error(e);
      showToast('生成失败: ' + e.message);
    } finally {
      drawPage(currentPageIndex);
      btnDownload.textContent = originalText;
      btnDownload.disabled = false;
      btnExportSingle.disabled = false;
    }
  });

  function fallbackDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
  }

  // ================= 6. 初始化默认值 =================
  var hasSaved = loadState();
  if (!hasSaved) {
    textInput.value = "永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。群贤毕至，少长咸集。此地有崇山峻岭，茂林修竹，又有清流激湍，映带左右，引以为流觞曲水，列坐其次。虽无丝竹管弦之盛，一觞一咏，亦足以畅叙幽情。";
  }
  textInput.dispatchEvent(new Event('input'));

})();
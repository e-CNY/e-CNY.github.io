(function () {
  'use strict';

  // ================= 通用工具 =================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg, isError) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (isError) toastEl.style.background = 'rgba(168, 69, 42, 0.95)';
    else toastEl.style.background = 'rgba(61, 50, 38, 0.92)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  function downloadBlob(content, filename, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    if (window.saveAs) {
      window.saveAs(blob, filename);
    } else {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    }
  }

  // ================= DOM 元素 =================
  var dropZone = document.getElementById('da-drop-zone');
  var fileInput = document.getElementById('da-input');
  var actions = document.getElementById('da-actions');
  var preview = document.getElementById('da-preview');
  var previewWrap = document.getElementById('da-preview-wrap');
  var sourceView = document.getElementById('da-source');
  var status = document.getElementById('da-status');
  var loadingOverlay = document.getElementById('loading-overlay');
  var btnViewMode = document.getElementById('btn-view-mode');
  var themeSelect = document.getElementById('da-theme');
  var wordCountEl = document.getElementById('da-word-count');
  
  var btnPrintPdf = document.getElementById('btn-print-pdf');
  var btnCopyHtml = document.getElementById('btn-copy-html');
  var btnCopyRich = document.getElementById('btn-copy-rich');
  var btnCopyMd = document.getElementById('btn-copy-md');
  var btnDownloadHtml = document.getElementById('btn-download-html');
  var btnDownloadMd = document.getElementById('btn-download-md');
  var btnExtractText = document.getElementById('btn-extract-text');
  var btnExtractImg = document.getElementById('btn-extract-img');

  // ================= 状态变量 =================
  var currentHtml = '';
  var currentMarkdown = '';
  var currentText = '';
  var isSourceMode = false;
  var fileName = 'document';
  var imageList = [];

  // ================= 拖拽与上传逻辑 =================
  dropZone.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    if (this.files.length > 0) handleFile(this.files[0]);
    this.value = '';
  });

  window.addEventListener('dragover', function(e) { e.preventDefault(); });
  window.addEventListener('drop', function(e) { e.preventDefault(); });

  dropZone.addEventListener('dragover', function() { dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', function() { dropZone.classList.remove('dragover'); });
  dropZone.addEventListener('drop', function(e) {
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
  });
  
  document.body.addEventListener('dragover', function() { dropZone.classList.add('dragover'); });
  document.body.addEventListener('dragleave', function(e) {
    if (e.clientX === 0 && e.clientY === 0) dropZone.classList.remove('dragover');
  });
  document.body.addEventListener('drop', function(e) {
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
  });

  // ================= 排版主题切换 =================
  themeSelect.addEventListener('change', function() {
    preview.className = 'da-preview theme-' + this.value;
  });

  // ================= 解析与渲染 =================
  function handleFile(file) {
    if (!file.name.endsWith('.docx')) {
      return showToast('请上传 .docx 格式的 Word 文件', true);
    }
    
    fileName = file.name.replace('.docx', '');
    status.textContent = '正在解析文档: ' + file.name;
    loadingOverlay.style.display = 'flex';
    wordCountEl.textContent = '';
    
    // 重置状态
    currentHtml = '';
    currentMarkdown = '';
    currentText = '';
    imageList = [];
    preview.innerHTML = '';
    sourceView.value = '';
    actions.style.display = 'none';
    btnViewMode.style.display = 'none';
    themeSelect.style.display = 'none';
    isSourceMode = false;
    btnViewMode.textContent = '👁️ 源码模式';
    sourceView.style.display = 'none';
    preview.style.display = 'block';
    preview.className = 'da-preview theme-default';
    themeSelect.value = 'default';

    var reader = new FileReader();
    reader.onload = function (e) {
      var arrayBuffer = e.target.result;
      
      mammoth.convertToHtml({ arrayBuffer: arrayBuffer }, {
        convertImage: mammoth.images.imgElement(function(image) {
          return image.read("base64").then(function(imageBuffer) {
            return {
              src: "data:" + image.contentType + ";base64," + imageBuffer
            };
          });
        }),
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Heading 4'] => h4:fresh"
        ]
      }).then(function (result) {
        var rawHtml = result.value;
        
        // 1. DOMPurify 安全净化
        if (typeof DOMPurify !== 'undefined') {
          currentHtml = DOMPurify.sanitize(rawHtml);
        } else {
          currentHtml = rawHtml;
          console.warn('DOMPurify 未加载，存在安全隐患');
        }
        
        preview.innerHTML = currentHtml;
        
        // 2. 提取纯文本与统计
        var tempDiv = document.createElement('div');
        tempDiv.innerHTML = currentHtml;
        currentText = tempDiv.innerText || tempDiv.textContent;
        var charCount = currentText.replace(/\s/g, '').length;
        wordCountEl.textContent = '字数: ' + charCount;

        // 3. 提取图片
        var imgs = tempDiv.querySelectorAll('img');
        imgs.forEach(function(img, i) {
          if (img.src.startsWith('data:image')) {
            var ext = img.src.split(';')[0].split('/')[1] || 'png';
            imageList.push({ data: img.src, name: 'image_' + (i+1) + '.' + ext });
          }
        });

        // 4. 转换为 Markdown
        if (typeof TurndownService !== 'undefined') {
          try {
            var turndownService = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
            currentMarkdown = turndownService.turndown(currentHtml);
            btnCopyMd.disabled = false;
            btnDownloadMd.disabled = false;
          } catch(e) {
            btnCopyMd.disabled = true;
            btnDownloadMd.disabled = true;
          }
        }

        status.textContent = '✅ 解析成功: ' + file.name;
        actions.style.display = 'block';
        btnViewMode.style.display = 'block';
        themeSelect.style.display = 'block';
        btnDownloadHtml.disabled = false;
        btnDownloadMd.disabled = false;
        loadingOverlay.style.display = 'none';
        showToast('文档解析成功');
        
      }).catch(function (err) {
        console.error(err);
        status.textContent = '❌ 解析失败';
        showToast('解析失败: ' + err.message, true);
        loadingOverlay.style.display = 'none';
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ================= 视图切换 =================
  btnViewMode.addEventListener('click', function() {
    isSourceMode = !isSourceMode;
    if (isSourceMode) {
      this.textContent = '👁️ 预览模式';
      sourceView.value = currentHtml;
      sourceView.style.display = 'block';
      preview.style.display = 'none';
      themeSelect.style.display = 'none';
    } else {
      this.textContent = '👁️ 源码模式';
      sourceView.style.display = 'none';
      preview.style.display = 'block';
      themeSelect.style.display = 'block';
    }
  });

  // ================= 打印导出 PDF =================
  btnPrintPdf.addEventListener('click', function() {
    window.print();
  });

  // ================= 复制与下载 =================
  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function() { showToast('✅ 已复制到剪贴板'); }).catch(function() { fallbackCopy(text); });
    } else fallbackCopy(text);
    
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      showToast('✅ 已复制到剪贴板');
    }
  }

  btnCopyHtml.addEventListener('click', function () { copyToClipboard(currentHtml); });
  btnCopyMd.addEventListener('click', function () { copyToClipboard(currentMarkdown); });
  
  btnExtractText.addEventListener('click', function() {
    if (!currentText) return;
    copyToClipboard(currentText);
    showToast('已提取纯文本并复制');
  });

  btnCopyRich.addEventListener('click', function () {
    if (!currentHtml) return;
    if (navigator.clipboard && window.ClipboardItem) {
      var blob = new Blob([currentHtml], { type: 'text/html' });
      var item = new ClipboardItem({ 'text/html': blob });
      navigator.clipboard.write([item]).then(function() {
        showToast('✅ 富文本已复制，可直接粘贴到 Word');
      }).catch(function(err) {
        legacyCopyRichText();
      });
    } else {
      legacyCopyRichText();
    }
    function legacyCopyRichText() {
      var div = document.createElement('div');
      div.innerHTML = currentHtml;
      div.style.position = 'fixed'; div.style.left = '-9999px';
      document.body.appendChild(div);
      var range = document.createRange(); range.selectNodeContents(div);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      try { document.execCommand('copy'); showToast('✅ 富文本已复制'); } catch (e) { showToast('复制失败', true); }
      document.body.removeChild(div);
    }
  });

  btnDownloadHtml.addEventListener('click', function () {
    if (!currentHtml) return;
    var fullHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${fileName}</title>
    <style>body{font-family:system-ui,sans-serif;line-height:1.7;max-width:800px;margin:0 auto;padding:40px 20px;color:#333;}h1,h2,h3{color:#2c3e50;border-bottom:1px solid #eee;padding-bottom:8px;margin-top:24px;}p{margin-bottom:16px;}img{max-width:100%;height:auto;border-radius:6px;margin:12px 0;}table{border-collapse:collapse;width:100%;margin-bottom:20px;}th,td{border:1px solid #ddd;padding:10px 12px;}th{background:#f8f9fa;}blockquote{border-left:4px solid #ccc;margin:16px 0;padding:8px 16px;background:#f9f9f9;color:#666;}</style>
    </head><body>${currentHtml}</body></html>`;
    downloadBlob(fullHtml, fileName + '.html', 'text/html;charset=utf-8');
    showToast('HTML 文件已下载');
  });

  btnDownloadMd.addEventListener('click', function () {
    if (!currentMarkdown) return showToast('Markdown 转换未完成', true);
    downloadBlob(currentMarkdown, fileName + '.md', 'text/markdown;charset=utf-8');
    showToast('Markdown 文件已下载');
  });

  // ================= 图片打包下载 =================
  btnExtractImg.addEventListener('click', function() {
    if (imageList.length === 0) return showToast('文档中没有找到可提取的图片', true);
    
    if (typeof JSZip === 'undefined' || !window.saveAs) {
      return showToast('打包库未加载，无法打包下载', true);
    }

    var zip = new JSZip();
    var folder = zip.folder(fileName + '_images');
    
    imageList.forEach(function(img) {
      var base64Data = img.data.split(',')[1];
      folder.file(img.name, base64Data, { base64: true });
    });

    btnExtractImg.textContent = '⏳ 打包中...';
    btnExtractImg.disabled = true;

    zip.generateAsync({ type: 'blob' }).then(function(content) {
      window.saveAs(content, fileName + '_images.zip');
      showToast('图片已打包下载');
      btnExtractImg.textContent = '🖼️ 下载图片';
      btnExtractImg.disabled = false;
    }).catch(function(err) {
      showToast('打包失败: ' + err.message, true);
      btnExtractImg.textContent = '🖼️ 下载图片';
      btnExtractImg.disabled = false;
    });
  });

})();
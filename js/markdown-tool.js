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

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
  }

  // 等待某容器内所有图片（含 data URL）加载完成
  function waitForImages(root, cb) {
    if (!root) { cb(); return; }
    var imgs = root.querySelectorAll('img');
    if (imgs.length === 0) { setTimeout(cb, 60); return; }
    var pending = 0;
    for (var i = 0; i < imgs.length; i++) {
      if (!imgs[i].complete || imgs[i].naturalWidth === 0) pending++;
    }
    if (pending === 0) { setTimeout(cb, 60); return; }
    var done = 0;
    for (var j = 0; j < imgs.length; j++) {
      (function(img) {
        if (img.complete && img.naturalWidth > 0) { done++; return; }
        var finish = function() { done++; if (done >= pending) setTimeout(cb, 80); };
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', finish, { once: true });
      })(imgs[j]);
    }
  }

  // ================= DOM 元素 =================
  var input = document.getElementById('md-input');
  var preview = document.getElementById('md-preview');
  var container = document.getElementById('md-container');
  var btnToggleView = document.getElementById('btn-toggle-view');
  var autoSaveStatus = document.getElementById('auto-save-status');
  var mdStats = document.getElementById('md-stats');

  var STORAGE_KEY = 'markdown_editor_data_v2';
  var isSyncingScroll = false;

  // ================= 默认示例 =================
  var defaultText = `# 欢迎使用 Markdown 编辑器

这是一款**纯前端**的 Markdown 渲染工具，不仅支持 GFM 语法与数学公式，更能一键导出纯正的 Word (.docx) 文档。

## 1. 安全与稳定性
- [x] 引入 DOMPurify，彻底杜绝 XSS 注入攻击
- [x] 支持粘贴图片
- [x] 支持双向滚动同步

## 2. 表格与公式

| 功能 | 状态 | 备注 |
| :--- | :---: | :--- |
| 公式 | ✅ | $E=mc^2$ |
| 导出 | ✅ | 支持 PDF/Word/HTML |

## 3. 代码块演示

\`\`\`javascript
function greet(name) {
  console.log("Hello " + name);
}
\`\`\`

> 这是一段引用文本，用来测试排版。
`;

  // ================= 初始化与自动保存 =================
  function loadData() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved) input.value = saved;
      else input.value = defaultText;
    } catch (e) {
      input.value = defaultText;
    }
    updatePreview();
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, input.value);
      autoSaveStatus.classList.add('show');
      setTimeout(function() { autoSaveStatus.classList.remove('show'); }, 2000);
    } catch (e) {}
  }

  // ================= 核心渲染与字数统计 =================
  var renderTimer = null;

  function updateStats() {
    var text = input.value;
    var lines = text.split('\n').length;
    var chars = text.length;
    var charsNoSpace = text.replace(/\s/g, '').length;
    mdStats.textContent = '字数: ' + charsNoSpace + ' | 字符: ' + chars + ' | 行数: ' + lines;
  }

  function updatePreview() {
    var text = input.value;

    var mathBlocks = [];
    text = text.replace(/(\$\$[\s\S]+?\$\$|\$[^\$\n]+?\$)/g, function(match) {
      mathBlocks.push(match);
      return `%%MATH_BLOCK_${mathBlocks.length - 1}%%`;
    });

    marked.setOptions({ gfm: true, breaks: true });
    var html = marked.parse(text);

    html = html.replace(/%%MATH_BLOCK_(\d+)%%/g, function(match, index) {
      var formula = mathBlocks[index];
      if (typeof katex !== 'undefined') {
        try {
          if (formula.startsWith('$$')) {
            return katex.renderToString(formula.slice(2, -2), { displayMode: true, throwOnError: false });
          } else {
            return katex.renderToString(formula.slice(1, -1), { displayMode: false, throwOnError: false });
          }
        } catch(e) { return formula; }
      }
      return formula;
    });

    if (typeof DOMPurify !== 'undefined') {
      html = DOMPurify.sanitize(html);
    }

    preview.innerHTML = html;
    updateStats();

    var headers = preview.querySelectorAll('h1, h2, h3, h4, h5, h6');
    headers.forEach(function(h, i) {
      if (!h.id) h.id = 'heading-' + i;
    });
  }

  input.addEventListener('input', function() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function() {
      updatePreview();
      saveData();
    }, 300);
  });

  // ================= 双向滚动同步 =================
  input.addEventListener('scroll', function() {
    if (isSyncingScroll || container.classList.contains('full-preview')) return;
    isSyncingScroll = true;
    var percent = input.scrollTop / (input.scrollHeight - input.clientHeight);
    preview.scrollTop = percent * (preview.scrollHeight - preview.clientHeight);
    setTimeout(function() { isSyncingScroll = false; }, 50);
  });

  preview.addEventListener('scroll', function() {
    if (isSyncingScroll || container.classList.contains('full-preview')) return;
    isSyncingScroll = true;
    var percent = preview.scrollTop / (preview.scrollHeight - preview.clientHeight);
    input.scrollTop = percent * (input.scrollHeight - input.clientHeight);
    setTimeout(function() { isSyncingScroll = false; }, 50);
  });

  // ================= 快捷插入工具 =================
  function insertText(prefix, suffix, defaultText) {
    var start = input.selectionStart;
    var end = input.selectionEnd;
    var selected = input.value.substring(start, end) || defaultText;
    var newText = prefix + selected + suffix;
    input.value = input.value.substring(0, start) + newText + input.value.substring(end);
    input.focus();
    input.selectionStart = start + prefix.length;
    input.selectionEnd = start + prefix.length + selected.length;
    updatePreview();
  }

  function insertLineBlock(text) {
    var start = input.selectionStart;
    var lastNewline = input.value.lastIndexOf('\n', start - 1);
    var insertPos = lastNewline === -1 ? 0 : lastNewline + 1;
    input.value = input.value.substring(0, insertPos) + text + input.value.substring(insertPos);
    input.focus();
    input.selectionStart = input.selectionEnd = insertPos + text.length;
    updatePreview();
  }

  document.querySelectorAll('.md-icon-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var action = this.dataset.action;
      if (action === 'bold') insertText('**', '**', '加粗文本');
      else if (action === 'italic') insertText('*', '*', '斜体文本');
      else if (action === 'heading') insertLineBlock('## ');
      else if (action === 'quote') insertLineBlock('> ');
      else if (action === 'code') insertText('\n```javascript\n', '\n```\n', 'console.log("Hello");');
      else if (action === 'link') insertText('[', '](https://)', '链接文字');
      else if (action === 'table') {
        insertLineBlock('\n| 标题1 | 标题2 |\n| --- | --- |\n| 内容1 | 内容2 |\n');
      }
    });
  });

  // ================= 粘贴图片支持 =================
  input.addEventListener('paste', function(e) {
    var items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        var blob = items[i].getAsFile();
        var reader = new FileReader();
        reader.onload = function(event) {
          var dataUrl = event.target.result;
          insertText('\n![image](', dataUrl + ')\n', '');
          showToast('图片粘贴成功');
        };
        reader.readAsDataURL(blob);
        e.preventDefault();
        break;
      }
    }
  });

  // ================= 目录与视图切换 =================
  document.getElementById('btn-insert-toc').addEventListener('click', function() {
    var lines = input.value.split('\n');
    var toc = [];
    var headerCount = 0;
    lines.forEach(function(line) {
      if (/^#{1,4}\s/.test(line)) {
        var level = line.match(/^#+/)[0].length;
        var text = line.replace(/^#+\s+/, '');
        var indent = '  '.repeat(level - 1);
        var id = 'heading-' + headerCount;
        toc.push(indent + '- [' + text + '](#' + id + ')');
        headerCount++;
      }
    });
    if (toc.length === 0) return showToast('没有找到任何标题', true);
    insertLineBlock('\n## 目录\n\n' + toc.join('\n') + '\n\n');
    showToast('目录已插入');
  });

  document.getElementById('btn-clear').addEventListener('click', function() {
    if (confirm('确定要清空当前内容吗？')) {
      input.value = '';
      updatePreview();
      saveData();
      showToast('已清空');
    }
  });

  btnToggleView.addEventListener('click', function() {
    container.classList.toggle('full-preview');
    if (container.classList.contains('full-preview')) {
      this.textContent = '📝 返回编辑';
    } else {
      this.textContent = '🖥️ 全屏预览';
    }
  });

  // ================= 导出功能 =================

  // 1. 导出 Markdown
  document.getElementById('btn-export-md').addEventListener('click', function() {
    var blob = new Blob([input.value], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, 'document_' + Date.now() + '.md');
  });

  // 2. 导出 HTML
  document.getElementById('btn-export-html').addEventListener('click', function() {
    var htmlContent = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Markdown Export</title><style>body { font-family: system-ui, sans-serif; line-height: 1.7; max-width: 800px; margin: 0 auto; padding: 40px 20px; color: #3d3226; } pre { background: #282c34; color: #abb2bf; padding: 16px; border-radius: 8px; overflow-x: auto; } code { font-family: monospace; background: #f5ecd5; padding: 2px 4px; border-radius: 4px; color: #a8452a; } pre code { background: none; color: inherit; padding: 0; } table { border-collapse: collapse; width: 100%; margin-bottom: 16px; } th, td { border: 1px solid #ddd; padding: 8px 12px; } th { background: #fdf8ec; } blockquote { border-left: 4px solid #8a5a2b; margin: 0 0 16px; padding: 10px 16px; color: #6b5d47; background: #f9f3e3; } img { max-width: 100%; border-radius: 8px; }</style></head><body>${preview.innerHTML}</body></html>`;
    var blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, 'document_' + Date.now() + '.html');
  });

  // 3. 导出 Word (.docx)
  document.getElementById('btn-export-word').addEventListener('click', function() {
    if (typeof PizZip === 'undefined' || typeof docxtemplater === 'undefined') {
      return showToast('Word 导出库未加载', true);
    }
    var btn = this;
    var origText = btn.textContent;
    btn.textContent = '⏳ 生成中...';
    btn.disabled = true;

    setTimeout(function() {
      try {
        var lines = input.value.split('\n');
        var paragraphs = [];
        lines.forEach(function(line) {
          var text = line.trim();
          if (!text) return;
          if (text.startsWith('# ')) paragraphs.push({ text: text.substring(2), isHeading: true, headingLevel: 1 });
          else if (text.startsWith('## ')) paragraphs.push({ text: text.substring(3), isHeading: true, headingLevel: 2 });
          else if (text.startsWith('### ')) paragraphs.push({ text: text.substring(4), isHeading: true, headingLevel: 3 });
          else if (text.startsWith('```')) { /* ignore */ }
          else {
            var plainText = text
              .replace(/\*\*(.*?)\*\*/g, '$1')
              .replace(/\*(.*?)\*/g, '$1')
              .replace(/`(.*?)`/g, '$1')
              .replace(/\[(.*?)\]\(.*?\)/g, '$1');
            paragraphs.push({ text: plainText, isHeading: false });
          }
        });

        var zip = new PizZip();
        zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n<Default Extension="xml" ContentType="application/xml"/>\n<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>\n</Types>');
        zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>\n</Relationships>');
        var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
          '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">\n' +
          '<w:body>\n' +
          '{#paragraphs}\n' +
          '<w:p>\n' +
          '<w:pPr>\n' +
          '{#isHeading}<w:pStyle w:val="Heading{headingLevel}"/>{/isHeading}\n' +
          '</w:pPr>\n' +
          '<w:r>\n' +
          '<w:t xml:space="preserve">{text}</w:t>\n' +
          '</w:r>\n' +
          '</w:p>\n' +
          '{/paragraphs}\n' +
          '</w:body>\n' +
          '</w:document>';
        zip.file("word/document.xml", docXml);
        var doc = new docxtemplater(zip, { paragraphLoop: true, linebreaks: true });
        doc.setData({ paragraphs: paragraphs });
        doc.render();
        var out = doc.getZip().generate({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
        downloadBlob(out, 'document_' + Date.now() + '.docx');
        showToast('Word 文档已导出');
      } catch (error) {
        console.error(error);
        showToast('Word 生成失败: ' + error.message, true);
      } finally {
        btn.textContent = origText;
        btn.disabled = false;
      }
    }, 100);
  });

  // 4. 导出 PDF —— html2canvas 截图 + jsPDF 分页
  document.getElementById('btn-export-pdf').addEventListener('click', function() {
    // 检查库
    var hasH2C = typeof window.html2canvas === 'function';
    var hasJsPDF = window.jspdf && typeof window.jspdf.jsPDF === 'function';
    if (!hasH2C || !hasJsPDF) {
      var missing = [];
      if (!hasH2C) missing.push('html2canvas.min.js');
      if (!hasJsPDF) missing.push('jspdf.umd.min.js');
      return showToast('PDF 导出库未加载：' + missing.join('、'), true);
    }

    // 确保预览区是最新内容
    updatePreview();

    var btn = this;
    var originalText = btn.textContent;
    btn.textContent = '⏳ 正在生成...';
    btn.disabled = true;

    waitForImages(preview, function() {
      window.scrollTo(0, 0);

      // 创建一个离屏但"在文档流内可见"的临时容器给 html2canvas 截图
      // 关键：不能用 display:none / visibility:hidden / opacity:0 / 屏幕外负坐标
      var tempDiv = document.createElement('div');
      tempDiv.id = 'pdf-export-temp';
      tempDiv.className = 'markdown-body';
      tempDiv.innerHTML = preview.innerHTML;

      // A4 有效宽度对应 96dpi 像素：210mm = 793.7px → 用 794px 作为内容容器
      tempDiv.style.position = 'absolute';
      tempDiv.style.left = '0';
      tempDiv.style.top = '0';
      tempDiv.style.width = '794px';
      tempDiv.style.padding = '0';
      tempDiv.style.margin = '0';
      tempDiv.style.boxSizing = 'border-box';
      tempDiv.style.background = '#ffffff';
      tempDiv.style.color = '#3d3226';
      tempDiv.style.fontFamily = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      tempDiv.style.fontSize = '14px';
      tempDiv.style.lineHeight = '1.6';
      tempDiv.style.zIndex = '1';
      tempDiv.style.overflow = 'visible';

      document.body.appendChild(tempDiv);
      // 强制重排，保证布局尺寸已确定
      void tempDiv.offsetHeight;

      var rect = tempDiv.getBoundingClientRect();
      var totalHeight = Math.max(rect.height, tempDiv.scrollHeight);

      html2canvas(tempDiv, {
        scale: 2,                        // 2 倍清晰度
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794,
        windowHeight: totalHeight
      }).then(function(canvas) {
        // 移除临时容器
        if (tempDiv.parentNode) document.body.removeChild(tempDiv);

        // 用 jsPDF 分页
        var jsPDF = window.jspdf.jsPDF;
        var pdf = new jsPDF({
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait'
        });

        var pageWidth  = 210;
        var pageHeight = 297;
        var margin     = 10;              // 四周 10mm 边距
        var innerWidth  = pageWidth - margin * 2;   // 190mm
        var innerHeight = pageHeight - margin * 2;  // 277mm

        // 换算关系：canvas 像素 → mm
        // canvas.width 对应 innerWidth(mm)
        var pxPerMm = canvas.width / innerWidth;
        // 每页能放多少 canvas 像素高度
        var pageHeightPx = innerHeight * pxPerMm;
        var totalPages = Math.ceil(canvas.height / pageHeightPx);
        if (totalPages < 1) totalPages = 1;

        for (var i = 0; i < totalPages; i++) {
          var srcY = i * pageHeightPx;
          var srcH = Math.min(pageHeightPx, canvas.height - srcY);
          if (srcH <= 0) break;

          // 从整张 canvas 里裁出当前页对应的一块，画到一张临时 canvas 上
          var pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = srcH;
          var pctx = pageCanvas.getContext('2d');
          pctx.fillStyle = '#ffffff';
          pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          pctx.drawImage(canvas, 0, srcY, canvas.width, srcH, 0, 0, canvas.width, srcH);

          var imgData = pageCanvas.toDataURL('image/jpeg', 0.95);
          var drawH = srcH / pxPerMm;    // 当前页在 PDF 中的实际高度（mm）

          if (i > 0) pdf.addPage();
          pdf.addImage(imgData, 'JPEG', margin, margin, innerWidth, drawH);
        }

        var filename = 'document_' + Date.now() + '.pdf';
        pdf.save(filename);

        btn.textContent = originalText;
        btn.disabled = false;
        showToast('PDF 导出成功，共 ' + totalPages + ' 页');
      }).catch(function(err) {
        console.error(err);
        if (tempDiv.parentNode) document.body.removeChild(tempDiv);
        btn.textContent = originalText;
        btn.disabled = false;
        showToast('PDF 生成失败：' + (err && err.message ? err.message : err), true);
      });
    });
  });

  // ================= 快捷键支持 =================
  document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      document.getElementById('btn-export-md').click();
    }
    if (e.target.tagName === 'TEXTAREA' && e.key === 'Tab') {
      e.preventDefault();
      var start = e.target.selectionStart;
      var end = e.target.selectionEnd;
      e.target.value = e.target.value.substring(0, start) + "  " + e.target.value.substring(end);
      e.target.selectionStart = e.target.selectionEnd = start + 2;
    }
  });

  // ================= 初始化 =================
  loadData();

})();
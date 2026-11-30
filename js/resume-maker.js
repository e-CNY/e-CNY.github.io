(function() {
  'use strict';

  // ================== 通用工具 ==================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
  }

  // ================== DOM 元素 ==================
  var mdInput = document.getElementById('md-input');
  var resumeContent = document.getElementById('resume-content');
  var themeColorInput = document.getElementById('theme-color');
  var fontScaleInput = document.getElementById('font-scale');
  var lineScaleInput = document.getElementById('line-scale');
  
  var avatarInput = document.getElementById('avatar-input');
  var btnUploadAvatar = document.getElementById('btn-upload-avatar');
  var resumeAvatar = document.getElementById('resume-avatar');
  
  var btnRandom = document.getElementById('btn-random');
  var btnClear = document.getElementById('btn-clear');
  var btnCopyRich = document.getElementById('btn-copy-rich');
  
  var btnPrint = document.getElementById('btn-print');
  var btnExportDocx = document.getElementById('btn-export-docx');
  var btnExportHtml = document.getElementById('btn-export-html');
  var btnExportMd = document.getElementById('btn-export-md');
  var btnExportJson = document.getElementById('btn-export-json');
  var jsonInput = document.getElementById('json-input');

  var currentAvatarBase64 = '';

  // ================== 1. 增强版 Markdown 解析器 ==================
  function parseMarkdown(md) {
    // 1. 处理代码块 (```)
    var html = md.replace(/```([\s\S]*?)```/g, function(match, code) {
      return '<pre><code>' + code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code></pre>';
    });

    // 2. 转义 HTML 防注入 (保留代码块内已转义的)
    // 这里为了避免代码块被二次转义，稍微调整正则，利用 hack 标记
    html = html.replace(/<pre><code>([\s\S]*?)<\/code><\/pre>/g, function(match, inner) {
      return '__CODEBLOCK__' + btoa(unescape(encodeURIComponent(inner))) + '__ENDCODE__';
    });

    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // 3. 处理行内元素
    html = html.replace(/!\[(.*?)\]\((.*?)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:4px;margin:10px 0;">');
    html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>');
    html = html.replace(/`(.*?)`/g, '<code>$1</code>');
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // 还原代码块
    html = html.replace(/__CODEBLOCK__(.*?)__ENDCODE__/g, function(match, b64) {
      return '<pre><code>' + decodeURIComponent(escape(atob(b64))) + '</code></pre>';
    });

    var lines = html.split('\n');
    var resultHtml = '';
    var inList = false;
    var inBlockquote = false;
    var inTable = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();

      // 处理表格
      if (line.startsWith('|') && line.endsWith('|')) {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        if (!inTable) {
          resultHtml += '<table><thead>';
          var headers = line.split('|').filter(function(h) { return h.trim() !== ''; });
          resultHtml += '<tr>' + headers.map(function(h) { return '<th>' + h.trim() + '</th>'; }).join('') + '</tr>';
          resultHtml += '</thead><tbody>';
          inTable = true;
        } else if (line.match(/^\|[\s-:]+\|$/)) {
          // 分隔行，跳过
          continue;
        } else {
          var cells = line.split('|').filter(function(c) { return c.trim() !== '' || c === ''; });
          cells = line.split('|').slice(1, -1); // 去掉首尾空元素
          resultHtml += '<tr>' + cells.map(function(c) { return '<td>' + c.trim() + '</td>'; }).join('') + '</tr>';
        }
        continue;
      } else if (inTable) {
        resultHtml += '</tbody></table>';
        inTable = false;
      }

      // 处理引用块
      if (line.startsWith('&gt; ')) {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        if (!inBlockquote) { resultHtml += '<blockquote>'; inBlockquote = true; }
        resultHtml += '<p>' + line.substring(5) + '</p>';
        continue;
      } else if (inBlockquote) {
        resultHtml += '</blockquote>'; inBlockquote = false;
      }

      if (line.startsWith('# ')) {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        resultHtml += '<h1>' + line.substring(2) + '</h1>';
        continue;
      }

      if (line.startsWith('## ')) {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        resultHtml += '<h2>' + line.substring(3) + '</h2>';
        continue;
      }

      if (line === '---') {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        resultHtml += '<hr>';
        continue;
      }

      var listMatch = line.match(/^(\s*)-\s+(.*)/);
      if (listMatch) {
        var indent = listMatch[1].length;
        var content = listMatch[2];
        
        if (!inList) { resultHtml += '<ul>'; inList = true; }
        var style = indent > 0 ? ' style="margin-left: ' + (indent * 12) + 'px; list-style-type: circle;"' : '';
        resultHtml += '<li' + style + '>' + content + '</li>';
        continue;
      }

      if (line === '') {
        if (inList) { resultHtml += '</ul>'; inList = false; }
      } else {
        if (inList) { resultHtml += '</ul>'; inList = false; }
        if (line.startsWith('> ')) {
          resultHtml += '<p class="subtitle">' + line.substring(2) + '</p>';
        } else {
          resultHtml += '<p>' + line + '</p>';
        }
      }
    }
    
    if (inList) resultHtml += '</ul>';
    if (inBlockquote) resultHtml += '</blockquote>';
    if (inTable) resultHtml += '</tbody></table>';
    
    // 兼容旧版 `> 文字` 的副标题解析，重新把第一段的 blockquote 变回 subtitle 样式
    resultHtml = resultHtml.replace(/<blockquote><p>(.*?)<\/p><\/blockquote>/g, '<p class="subtitle">$1</p>');
    
    return resultHtml;
  }

  // ================== 2. 渲染与本地保存 ==================
  var saveTimer = null;
  function saveToLocal() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function() {
      try {
        var state = {
          md: mdInput.value,
          color: themeColorInput.value,
          font: fontScaleInput.value,
          line: lineScaleInput.value,
          avatar: currentAvatarBase64
        };
        localStorage.setItem('resume_maker_state', JSON.stringify(state));
      } catch (e) { /* 忽略容量超限等错误 */ }
    }, 500);
  }

  function loadFromLocal() {
    try {
      var state = JSON.parse(localStorage.getItem('resume_maker_state'));
      if (!state) return false;
      
      if (state.md) mdInput.value = state.md;
      if (state.color) themeColorInput.value = state.color;
      if (state.font) fontScaleInput.value = state.font;
      if (state.line) lineScaleInput.value = state.line;
      if (state.avatar) {
        currentAvatarBase64 = state.avatar;
        resumeAvatar.src = currentAvatarBase64;
        resumeAvatar.style.display = 'block';
      }
      return true;
    } catch (e) { return false; }
  }

  function render() {
    var mdText = mdInput.value;
    resumeContent.innerHTML = parseMarkdown(mdText);
    saveToLocal();
  }

  mdInput.addEventListener('input', render);

  // Tab 键支持
  mdInput.addEventListener('keydown', function(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      var start = this.selectionStart;
      var end = this.selectionEnd;
      this.value = this.value.substring(0, start) + "    " + this.value.substring(end);
      this.selectionStart = this.selectionEnd = start + 4;
      render();
    }
  });

  // 主题色、字号、行距
  themeColorInput.addEventListener('input', function() {
    document.documentElement.style.setProperty('--theme-color', this.value);
    saveToLocal();
  });
  fontScaleInput.addEventListener('input', function() {
    document.getElementById('resume-page').style.setProperty('--font-scale', this.value / 100);
    saveToLocal();
  });
  lineScaleInput.addEventListener('input', function() {
    document.getElementById('resume-page').style.setProperty('--line-scale', this.value / 100);
    saveToLocal();
  });

  // 快捷工具栏
  document.querySelectorAll('.rm-format-tools button').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var insertText = this.getAttribute('data-insert');
      var start = mdInput.selectionStart;
      var end = mdInput.selectionEnd;
      var text = mdInput.value;
      
      if (insertText === '**' || insertText === '*' || insertText === '`') {
        var selected = text.substring(start, end);
        mdInput.value = text.substring(0, start) + insertText + selected + insertText + text.substring(end);
        mdInput.selectionStart = start + insertText.length;
        mdInput.selectionEnd = end + insertText.length;
      } else {
        mdInput.value = text.substring(0, start) + insertText + text.substring(end);
        mdInput.selectionStart = mdInput.selectionEnd = start + insertText.length;
      }
      mdInput.focus();
      render();
    });
  });

  // ================== 3. 头像上传 ==================
  btnUploadAvatar.addEventListener('click', function() { avatarInput.click(); });
  avatarInput.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      currentAvatarBase64 = evt.target.result;
      resumeAvatar.src = currentAvatarBase64;
      resumeAvatar.style.display = 'block';
      saveToLocal();
      showToast('头像已更新');
    };
    reader.readAsDataURL(file);
    this.value = '';
  });

  // ================== 4. 一键随机生成 ==================
  var roles = [
    {
      title: '前端开发工程师', 
      desc: '3年互联网研发经验，精通 Vue/React 与 Node.js。具备优秀的系统架构设计能力，主导过多个百万级日活项目，追求极致的用户体验与代码质量。',
      skills: ['熟练掌握 JavaScript / TypeScript / HTML / CSS', '深入理解 React / Vue 底层原理', '熟练使用 Webpack / Vite 等构建工具', '具备 Node.js 全栈开发能力'],
      companies: ['星辰科技', '蔚蓝网络', '极光互联', '云帆数据', '幻月智能'],
      schools: ['梧桐大学', '启明科技大学', '瀚海理工大学', '东林大学', '云顶学院']
    },
    {
      title: '高级产品经理',
      desc: '5年 B 端与 C 端产品经验，擅长从 0 到 1 搭建产品体系。曾主导过 SaaS 平台与电商核心链路改版，具备极强的数据分析与跨部门协作能力。',
      skills: ['熟练使用 Axure / Figma 绘制高保真原型', '精通 SQL，具备强数据驱动决策能力', '熟悉 A/B 测试与用户增长模型', '优秀的项目管理与沟通协调能力'],
      companies: ['星尘网络', '晨曦信息', '跃动科技', '云端矩阵', '未来工场'],
      schools: ['青藤大学', '光华管理学院', '明德学府', '博雅大学', '求真学院']
    },
    {
      title: '视觉 UI 设计师',
      desc: '4年 UI/UX 设计经验，审美在线，对色彩与排版极度敏感。主导过大型 App 设计系统搭建，擅长 B 端后台与 C 端营销活动设计。',
      skills: ['精通 Figma / Sketch / Adobe 全家桶', '具备完整的插画与动效设计能力', '深谙 iOS / Android 设计规范', '良好的交互逻辑思维'],
      companies: ['创想互娱', '幻境视觉', '星辰大海', '鲸落设计', '奇点工作室'],
      schools: ['白鹭美术学院', '天工设计学院', '水墨艺术学院', '流云传媒大学', '星海音乐学院']
    }
  ];

  var names = ['林风', '苏月', '陈星', '李念', '张宇', '王霜'];
  var phone = '138-0000-0000';

  var defaultTemplate = 
    '# 林风\n' +
    '> 前端开发工程师 | 意向城市：北京\n\n' +
    '## 联系方式\n' +
    '- 电话：138-0000-0000\n' +
    '- 邮箱：linfeng@example.com\n' +
    '- 作品集：[点击查看](https://example.com)\n' +
    '---\n\n' +
    '## 个人简介\n' +
    '3年互联网研发经验，精通 Vue/React 与 Node.js。追求极致的用户体验与代码质量。\n\n' +
    '## 工作经历\n' +
    '- **星辰科技** (2021.05 - 至今) - 前端开发工程师\n' +
    '  - 负责核心业务研发与迭代，优化系统性能。\n' +
    '  - 主导项目架构升级，将开发效率提升 40%。\n' +
    '- **蔚蓝网络** (2018.07 - 2021.04) - 前端开发\n' +
    '  - 参与产品需求评审，完成模块设计与开发。\n\n' +
    '## 教育背景\n' +
    '- **梧桐大学** (2014.09 - 2018.06) - 计算机科学与技术 本科\n\n' +
    '## 专业技能\n' +
    '- 熟练掌握 JavaScript / TypeScript / HTML / CSS\n' +
    '- 深入理解 React / Vue 底层原理\n' +
    '- 熟练使用 Webpack / Vite 等构建工具';

  btnRandom.addEventListener('click', function() {
    var role = roles[Math.floor(Math.random() * roles.length)];
    var name = names[Math.floor(Math.random() * names.length)];
    var company1 = role.companies[Math.floor(Math.random() * role.companies.length)];
    var company2 = role.companies[Math.floor(Math.random() * role.companies.length)];
    var school = role.schools[Math.floor(Math.random() * role.schools.length)];
    var email = name.toLowerCase() + '@example.com';
    
    var text = 
      '# ' + name + '\n' +
      '> ' + role.title + ' | 意向城市：上海\n\n' +
      '## 联系方式\n' +
      '- 电话：' + phone + '\n' +
      '- 邮箱：' + email + '\n' +
      '- 作品集：[点击查看](https://example.com)\n' +
      '---\n\n' +
      '## 个人简介\n' +
      role.desc + '\n\n' +
      '## 工作经历\n' +
      '- **' + company1 + '** (2021.05 - 至今) - ' + role.title + '\n' +
      '  - 负责核心业务研发与迭代，优化系统性能，提升用户体验。\n' +
      '  - 主导项目架构升级，将开发效率提升 40%。\n' +
      '- **' + company2 + '** (2018.07 - 2021.04) - 相关岗位\n' +
      '  - 参与产品需求评审，完成模块设计与开发。\n\n' +
      '## 教育背景\n' +
      '- **' + school + '** (2014.09 - 2018.06) - 相关专业 本科\n\n' +
      '## 专业技能\n' +
      role.skills.map(function(s) { return '- ' + s; }).join('\n');
      
    mdInput.value = text;
    render();
    showToast('已生成随机简历');
  });

  btnClear.addEventListener('click', function() {
    if (confirm('确定要清空当前简历吗？')) {
      mdInput.value = '';
      currentAvatarBase64 = '';
      resumeAvatar.style.display = 'none';
      resumeAvatar.src = '';
      render();
      showToast('已清空');
    }
  });

  // ================== 5. 复制富文本 ==================
  btnCopyRich.addEventListener('click', function() {
    var clone = resumeContent.cloneNode(true);
    var color = themeColorInput.value;
    
    // 处理内联样式，以便在外部富文本编辑器保留样式
    clone.querySelectorAll('h1, h2, .subtitle').forEach(function(el) {
      el.style.color = color;
    });
    clone.querySelectorAll('.subtitle, h2').forEach(function(el) {
      el.style.borderBottomColor = color;
    });
    clone.querySelectorAll('a').forEach(function(el) {
      el.style.color = color;
    });
    clone.querySelectorAll('blockquote').forEach(function(el) {
      el.style.borderLeftColor = color;
    });

    var wrapper = document.createElement('div');
    wrapper.style.fontFamily = '"LXGW WenKai", "PingFang SC", "Microsoft YaHei", sans-serif';
    wrapper.style.color = '#333';
    wrapper.style.lineHeight = '1.6';
    wrapper.appendChild(clone);

    var htmlStr = wrapper.innerHTML;
    var textStr = wrapper.innerText;

    try {
      var item = new ClipboardItem({
        'text/html': new Blob([htmlStr], {type: 'text/html'}),
        'text/plain': new Blob([textStr], {type: 'text/plain'})
      });
      navigator.clipboard.write([item]).then(function() {
        showToast('富文本已复制，可直接粘贴到 Word 或公众号');
      }).catch(function(err) {
        console.error(err);
        // 降级
        navigator.clipboard.writeText(textStr).then(function() {
          showToast('已降级复制为纯文本');
        });
      });
    } catch (e) {
      // 兼容不支持 ClipboardItem 的旧浏览器
      navigator.clipboard.writeText(textStr).then(function() {
        showToast('当前浏览器不支持复制富文本，已复制纯文本');
      });
    }
  });

  // ================== 6. 导出功能 ==================
  btnPrint.addEventListener('click', function() { 
    setTimeout(function() { window.print(); }, 100);
  });

  btnExportMd.addEventListener('click', function() {
    if (!mdInput.value) return showToast('内容为空');
    var blob = new Blob([mdInput.value], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, '简历.md');
    showToast('Markdown 已下载');
  });

  btnExportHtml.addEventListener('click', function() {
    if (!mdInput.value) return showToast('内容为空');
    render();
    var htmlContent = resumeContent.innerHTML;
    var pageStyle = document.getElementById('resume-page').getAttribute('style') || '';
    var color = themeColorInput.value;
    
    var fullHtml = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n<title>个人简历</title>\n<style>\n' +
      'body { margin: 0; background: #e5d9bd; display: flex; justify-content: center; padding: 20px; }\n' +
      '.rm-preview-page { width: 210mm; min-height: 297mm; background: #fff; box-shadow: 0 8px 24px rgba(0,0,0,0.15); padding: 20mm; box-sizing: border-box; position: relative; ' + pageStyle + ' }\n' +
      '.rm-avatar { position: absolute; top: 20mm; right: 20mm; width: 28mm; height: 38mm; object-fit: cover; border-radius: 4px; border: 1px solid #eee; display: ' + (currentAvatarBase64 ? 'block' : 'none') + '; }\n' +
      '.rm-preview-content { color: #333; font-family: "PingFang SC", "Microsoft YaHei", sans-serif; font-size: calc(14px * var(--font-scale, 1)); line-height: calc(1.6 * var(--line-scale, 1.5) / 1.5); }\n' +
      '.rm-preview-content h1 { font-size: 2em; margin: 0 0 4px 0; color: ' + color + '; font-weight: bold; }\n' +
      '.rm-preview-content .subtitle { font-size: 1.15em; color: #7f8c8d; margin: 0 0 16px 0; border-bottom: 2px solid ' + color + '; padding-bottom: 12px; }\n' +
      '.rm-preview-content h2 { font-size: 1.3em; margin: 20px 0 10px 0; color: ' + color + '; border-bottom: 1px solid #eee; padding-bottom: 4px; }\n' +
      '.rm-preview-content ul { margin: 0 0 10px 0; padding-left: 20px; }\n' +
      '.rm-preview-content li { margin-bottom: 6px; }\n' +
      '.rm-preview-content p { margin: 0 0 10px 0; }\n' +
      '.rm-preview-content strong { color: #2c3e50; font-weight: bold; }\n' +
      '.rm-preview-content em { font-style: italic; color: #555; }\n' +
      '.rm-preview-content a { color: ' + color + '; text-decoration: none; border-bottom: 1px dashed; }\n' +
      '.rm-preview-content code { background: #f1f1f1; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 0.9em; }\n' +
      '.rm-preview-content pre { background: #f8f8f8; padding: 12px; border-radius: 6px; overflow-x: auto; border: 1px solid #eee; }\n' +
      '.rm-preview-content pre code { background: transparent; padding: 0; }\n' +
      '.rm-preview-content hr { border: none; border-top: 1px dashed #ccc; margin: 15px 0; }\n' +
      '.rm-preview-content blockquote { margin: 0 0 16px 0; padding: 10px 16px; border-left: 4px solid ' + color + '; background: #f9f9f9; color: #666; border-radius: 0 4px 4px 0; }\n' +
      '.rm-preview-content table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }\n' +
      '.rm-preview-content th, .rm-preview-content td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }\n' +
      '.rm-preview-content th { background: #f9f9f9; font-weight: bold; }\n' +
      '@media print { @page { size: A4; margin: 0; } body { background: #fff; padding: 0; } .rm-preview-page { box-shadow: none; width: 100%; min-height: 100%; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }\n' +
      '</style>\n</head>\n<body>\n' +
      '<div class="rm-preview-page">\n' +
      (currentAvatarBase64 ? '<img src="' + currentAvatarBase64 + '" class="rm-avatar">\n' : '') +
      '<div class="rm-preview-content">\n' + htmlContent + '\n</div>\n' +
      '</div>\n</body>\n</html>';
      
    var blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, '个人简历.html');
    showToast('HTML 已下载');
  });

  // 导出 Word (.docx)
  btnExportDocx.addEventListener('click', function() {
    if (typeof PizZip === 'undefined' || typeof docxtemplater === 'undefined') {
      return showToast('Word 导出依赖库未加载');
    }
    if (!mdInput.value) return showToast('内容为空');

    try {
      var zip = new PizZip();
      
      // 1. 构建基础文档结构
      zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n<Default Extension="xml" ContentType="application/xml"/>\n<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>\n</Types>');
      zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>\n</Relationships>');
      
      // 2. 动态构建 word/document.xml 模板
      // 使用 {#paragraphs} 循环生成段落
      var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">\n<w:body>\n{#paragraphs}\n<w:p>\n<w:pPr><w:spacing w:after="120"/></w:pPr>\n<w:r>\n<w:rPr><w:b w:val="{bold}"/><w:sz w:val="{size}"/><w:color w:val="{color}"/></w:rPr>\n<w:t xml:space="preserve">{text}</w:t>\n</w:r>\n</w:p>\n{/paragraphs}\n</w:body>\n</w:document>';
      zip.file("word/document.xml", docXml);

      // 3. 将 Markdown 转为简易的 Word 段落数据
      var lines = mdInput.value.split('\n');
      var paragraphs = [];
      var themeColor = themeColorInput.value.replace('#', '');

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line) continue;
        
        // 简单移除行内的 Markdown 标记用于 Word 显示
        line = line.replace(/\*\*(.*?)\*\*/g, '$1')
                   .replace(/\*(.*?)\*/g, '$1')
                   .replace(/\[(.*?)\]\((.*?)\)/g, '$1 ($2)')
                   .replace(/`(.*?)`/g, '$1');

        if (line.startsWith('# ')) {
          paragraphs.push({ text: line.substring(2), size: "48", bold: "true", color: themeColor });
        } else if (line.startsWith('## ')) {
          paragraphs.push({ text: line.substring(3), size: "32", bold: "true", color: themeColor });
        } else if (line.startsWith('> ')) {
          paragraphs.push({ text: line.substring(2), size: "24", bold: "false", color: "666666" });
        } else if (line.startsWith('- ')) {
          paragraphs.push({ text: '• ' + line.substring(2), size: "24", bold: "false", color: "000000" });
        } else if (line === '---') {
          paragraphs.push({ text: '--------------------------------------------------', size: "24", bold: "false", color: "CCCCCC" });
        } else {
          // 过滤掉表格和代码块标记
          if (line.indexOf('|') === 0) line = line.replace(/\|/g, ' ');
          if (line.indexOf('```') === 0) continue;
          paragraphs.push({ text: line, size: "24", bold: "false", color: "000000" });
        }
      }

      // 4. 渲染 docxtemplater
      var doc = new window.docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true
      });
      
      doc.setData({ paragraphs: paragraphs });
      doc.render();

      var out = doc.getZip().generate({
        type: "blob",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      });

      downloadBlob(out, '个人简历.docx');
      showToast('Word 文档已导出');
    } catch (error) {
      console.error(error);
      showToast('Word 导出失败，请检查控制台');
    }
  });

  // ================== 7. JSON 备份/恢复 ==================
  btnExportJson.addEventListener('click', function() {
    var state = {
      version: 1,
      md: mdInput.value,
      color: themeColorInput.value,
      font: fontScaleInput.value,
      line: lineScaleInput.value,
      avatar: currentAvatarBase64
    };
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, '简历工程备份_' + Date.now() + '.json');
    showToast('工程备份已下载');
  });

  jsonInput.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      try {
        var state = JSON.parse(evt.target.result);
        if (!state.md) throw new Error('缺少必要数据');
        
        mdInput.value = state.md;
        if (state.color) themeColorInput.value = state.color;
        if (state.font) fontScaleInput.value = state.font;
        if (state.line) lineScaleInput.value = state.line;
        
        currentAvatarBase64 = state.avatar || '';
        if (currentAvatarBase64) {
          resumeAvatar.src = currentAvatarBase64;
          resumeAvatar.style.display = 'block';
        } else {
          resumeAvatar.style.display = 'none';
        }

        document.documentElement.style.setProperty('--theme-color', themeColorInput.value);
        document.getElementById('resume-page').style.setProperty('--font-scale', fontScaleInput.value / 100);
        document.getElementById('resume-page').style.setProperty('--line-scale', lineScaleInput.value / 100);
        
        render();
        saveToLocal();
        showToast('工程已恢复');
      } catch (err) {
        showToast('恢复失败: 文件格式错误');
      }
    };
    reader.readAsText(file);
    this.value = '';
  });

  // ================== 8. 初始化 ==================
  document.documentElement.style.setProperty('--theme-color', themeColorInput.value);
  document.getElementById('resume-page').style.setProperty('--font-scale', 1);
  document.getElementById('resume-page').style.setProperty('--line-scale', 1.5);

  var hasSaved = loadFromLocal();
  if (hasSaved) {
    document.documentElement.style.setProperty('--theme-color', themeColorInput.value);
    document.getElementById('resume-page').style.setProperty('--font-scale', fontScaleInput.value / 100);
    document.getElementById('resume-page').style.setProperty('--line-scale', lineScaleInput.value / 100);
    render();
    showToast('已恢复上次编辑内容');
  } else {
    mdInput.value = defaultTemplate;
    render();
  }

})();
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
  var langSelect = document.getElementById('cf-language');
  var engineSelect = document.getElementById('cf-engine');
  var indentSelect = document.getElementById('cf-indent');
  var braceStyleSelect = document.getElementById('cf-brace-style');
  var inputEl = document.getElementById('cf-input');
  var outputEl = document.getElementById('cf-output');
  var statusEl = document.getElementById('cf-status');
  var fileInput = document.getElementById('cf-file');
  var inputBox = inputEl.parentElement.parentElement;

  var btnFormat = document.getElementById('btn-format');
  var btnMinify = document.getElementById('btn-minify');
  var btnCopy = document.getElementById('btn-copy');
  var btnDownload = document.getElementById('btn-download');
  var btnClear = document.getElementById('btn-clear');

  var lineNumsIn = document.getElementById('line-nums-in');
  var lineNumsOut = document.getElementById('line-nums-out');

  // ================= 状态与辅助函数 =================
  function getIndentVal() {
    var val = indentSelect.value;
    if (val === 'tab') return { size: 4, type: '\t' };
    return { size: parseInt(val, 10), type: ' '.repeat(parseInt(val, 10)) };
  }

  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.className = isError ? 'error' : 'success';
    if (msg) {
      setTimeout(function() { if (statusEl.textContent === msg) statusEl.textContent = ''; }, 3000);
    }
  }

  var extMap = {
    'javascript': 'js', 'typescript': 'ts', 'html': 'html', 'xml': 'xml',
    'vue': 'vue', 'css': 'css', 'scss': 'scss', 'less': 'less',
    'json': 'json', 'yaml': 'yaml', 'markdown': 'md', 'sql': 'sql', 'graphql': 'graphql'
  };

  // 引擎切换联动
  engineSelect.addEventListener('change', function() {
    if (this.value === 'js-beautify') {
      braceStyleSelect.style.display = ''; // 恢复默认的 inline-block/flex
    } else {
      braceStyleSelect.style.display = 'none';
    }
  });

  // ================= 核心：格式化逻辑 =================
  btnFormat.addEventListener('click', async function () {
    var code = inputEl.value.trim();
    if (!code) return showToast('请输入需要格式化的代码');

    var lang = langSelect.value;
    var engine = engineSelect.value;
    var indent = getIndentVal();
    setStatus('正在格式化...', false);

    try {
      var result = '';

      if (lang === 'sql') {
        var sqlFmt = window.sqlFormatter || (window.sqlFormatter && window.sqlFormatter.default);
        if (!sqlFmt || typeof sqlFmt.format !== 'function') throw new Error('SQL Formatter 未正确加载');
        result = sqlFmt.format(code, { tabWidth: indent.size, keywordCase: 'upper' });
      } 
      else if (engine === 'js-beautify') {
        var options = {
          indent_size: indent.size,
          indent_with_tabs: indent.type === '\t',
          preserve_newlines: true,
          brace_style: braceStyleSelect.value,
          end_with_newline: false
        };

        if (['javascript', 'typescript'].includes(lang)) {
          result = js_beautify(code, options);
        } else if (['html', 'xml', 'vue'].includes(lang)) {
          result = html_beautify(code, options);
        } else if (['css', 'scss', 'less'].includes(lang)) {
          result = css_beautify(code, options);
        } else if (lang === 'json') {
          result = JSON.stringify(JSON.parse(code), null, indent.size);
        } else {
          throw new Error('js-beautify 暂不支持该语言: ' + lang);
        }
      } 
      else {
        // Prettier
        if (typeof prettier === 'undefined') throw new Error('Prettier 未加载');
        
        var parser = lang;
        var plugins = [];
        if (lang === 'javascript') { parser = 'babel'; plugins = [prettierPlugins.babel, prettierPlugins.estree]; }
        else if (lang === 'typescript') { parser = 'typescript'; plugins = [prettierPlugins.typescript, prettierPlugins.estree]; }
        else if (lang === 'json') { parser = 'json'; plugins = [prettierPlugins.babel, prettierPlugins.estree]; }
        else if (['html', 'xml', 'vue'].includes(lang)) { parser = lang === 'xml' ? 'html' : lang; plugins = [prettierPlugins.html]; }
        else if (['css', 'scss', 'less'].includes(lang)) { parser = lang === 'less' ? 'less' : lang; plugins = [prettierPlugins.postcss]; }
        else if (lang === 'yaml') { parser = 'yaml'; plugins = [prettierPlugins.yaml]; }
        else if (lang === 'markdown') { parser = 'markdown'; plugins = [prettierPlugins.markdown]; }
        else if (lang === 'graphql') { parser = 'graphql'; plugins = [prettierPlugins.graphql]; }

        result = await prettier.format(code, {
          parser: parser,
          plugins: plugins,
          tabWidth: indent.size,
          useTabs: indent.type === '\t'
        });
      }

      outputEl.value = result;
      updateLineNums();
      setStatus('✅ 格式化成功', false);
      showToast('格式化成功');
    } catch (e) {
      console.error(e);
      outputEl.value = '格式化失败:\n' + e.message;
      updateLineNums();
      setStatus('❌ 格式化失败', true);
      showToast('格式化失败，请检查代码或切换引擎');
    }
  });

  // ================= 极限压缩 =================
  btnMinify.addEventListener('click', function () {
    var code = inputEl.value.trim();
    if (!code) return showToast('请输入需要压缩的代码');

    var lang = langSelect.value;
    setStatus('正在压缩...', false);

    try {
      var result = '';

      if (lang === 'json') {
        result = JSON.stringify(JSON.parse(code));
      } 
      else if (lang === 'sql') {
        var sqlFmt = window.sqlFormatter || (window.sqlFormatter && window.sqlFormatter.default);
        result = sqlFmt.format(code, { tabWidth: 0 }).replace(/\n\s*/g, ' ');
      } 
      else if (['css', 'scss', 'less'].includes(lang)) {
        result = code.replace(/\/\*[\s\S]*?\*\//g, '')
                     .replace(/\s+/g, ' ')
                     .replace(/\s*([{};:,>+])\s*/g, '$1')
                     .trim();
      } 
      else if (['html', 'xml', 'vue'].includes(lang)) {
        result = code.replace(/<!--[\s\S]*?-->/g, '')
                     .replace(/>\s+</g, '><')
                     .replace(/\s{2,}/g, ' ')
                     .trim();
      }
      else if (['javascript', 'typescript'].includes(lang)) {
        result = code.split('\n').map(function(line) { return line.trim(); }).filter(function(line) { return line !== ''; }).join('\n');
        setStatus('⚠️ JS/TS 已去空行 (建议生产环境使用 Terser)', true);
      }
      else {
        return showToast('该语言不支持极限压缩');
      }

      outputEl.value = result;
      updateLineNums();
      if (!['javascript', 'typescript'].includes(lang)) {
        setStatus('✅ 压缩成功', false);
        showToast('压缩成功');
      }
    } catch (e) {
      outputEl.value = '压缩失败:\n' + e.message;
      setStatus('❌ 压缩失败', true);
      showToast('压缩失败: ' + e.message);
    }
  });

  // ================= 复制、下载、清空 =================
  btnCopy.addEventListener('click', function () {
    if (!outputEl.value) return showToast('没有可复制的内容');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(outputEl.value).then(function() { showToast('✅ 已复制'); }).catch(fallbackCopy);
    } else fallbackCopy();
    function fallbackCopy() { outputEl.select(); document.execCommand('copy'); showToast('✅ 已复制'); }
  });

  btnDownload.addEventListener('click', function () {
    if (!outputEl.value) return showToast('没有可下载的内容');
    var ext = extMap[langSelect.value] || 'txt';
    var filename = 'formatted_code_' + Date.now() + '.' + ext;
    var blob = new Blob([outputEl.value], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    showToast('文件已下载');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = ''; outputEl.value = ''; 
    statusEl.textContent = '';
    updateLineNums();
    showToast('已清空');
  });

  // ================= 行号与 Tab 支持 =================
  function updateLineNums() {
    function calc(text) {
      var count = text.split('\n').length;
      var arr = [];
      for (var i = 1; i <= count; i++) arr.push(i);
      return arr.join('\n');
    }
    lineNumsIn.textContent = calc(inputEl.value || '');
    lineNumsOut.textContent = calc(outputEl.value || '');
  }

  inputEl.addEventListener('input', updateLineNums);
  outputEl.addEventListener('scroll', function() { lineNumsOut.scrollTop = outputEl.scrollTop; });
  inputEl.addEventListener('scroll', function() { lineNumsIn.scrollTop = inputEl.scrollTop; });

  inputEl.addEventListener('keydown', function(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      var start = this.selectionStart, end = this.selectionEnd;
      var indentStr = getIndentVal().type;
      this.value = this.value.substring(0, start) + indentStr + this.value.substring(end);
      this.selectionStart = this.selectionEnd = start + indentStr.length;
      updateLineNums();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault(); btnFormat.click();
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
      e.preventDefault(); btnMinify.click();
    }
  });

  // ================= 文件导入与拖拽 =================
  document.querySelector('.cf-upload-btn').addEventListener('click', function() { fileInput.click(); });
  fileInput.addEventListener('change', function(e) {
    if (e.target.files[0]) readFile(e.target.files[0]);
    this.value = '';
  });

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function(evt) {
    inputBox.addEventListener(evt, function(e) { e.preventDefault(); e.stopPropagation(); });
  });
  inputBox.addEventListener('dragover', function() { inputBox.classList.add('dragover'); });
  inputBox.addEventListener('dragleave', function() { inputBox.classList.remove('dragover'); });
  inputBox.addEventListener('drop', function(e) {
    inputBox.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) readFile(e.dataTransfer.files[0]);
  });

  function readFile(file) {
    if (file.size > 5 * 1024 * 1024) return showToast('文件过大 (限 5MB)');
    var reader = new FileReader();
    reader.onload = function(evt) {
      inputEl.value = evt.target.result;
      updateLineNums();
      showToast('文件导入成功: ' + file.name);
      
      var name = file.name.toLowerCase();
      if (name.endsWith('.json')) langSelect.value = 'json';
      else if (name.endsWith('.js')) langSelect.value = 'javascript';
      else if (name.endsWith('.ts')) langSelect.value = 'typescript';
      else if (name.endsWith('.html')) langSelect.value = 'html';
      else if (name.endsWith('.xml')) langSelect.value = 'xml';
      else if (name.endsWith('.vue')) langSelect.value = 'vue';
      else if (name.endsWith('.css')) langSelect.value = 'css';
      else if (name.endsWith('.scss')) langSelect.value = 'scss';
      else if (name.endsWith('.less')) langSelect.value = 'less';
      else if (name.endsWith('.yaml') || name.endsWith('.yml')) langSelect.value = 'yaml';
      else if (name.endsWith('.md')) langSelect.value = 'markdown';
      else if (name.endsWith('.sql')) langSelect.value = 'sql';
      else if (name.endsWith('.graphql') || name.endsWith('.gql')) langSelect.value = 'graphql';
    };
    reader.readAsText(file);
  }

  // ================= 初始化示例 =================
  langSelect.dispatchEvent(new Event('change'));
})();
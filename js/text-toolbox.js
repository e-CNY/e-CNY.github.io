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

  var inEl = document.getElementById('txt-in');
  var outEl = document.getElementById('txt-out');
  var statIn = document.getElementById('stat-in');
  var statOut = document.getElementById('stat-out');
  var statsInBox = document.getElementById('char-stats-in');
  var statsOutBox = document.getElementById('char-stats-out');
  var inBox = document.getElementById('tt-in-box');

  // 弹窗相关
  var modal = document.getElementById('tt-modal');
  var modalTitle = document.getElementById('tt-modal-title');
  var modalBody = document.getElementById('tt-modal-body');
  var modalConfirm = document.getElementById('tt-modal-confirm');
  var modalCallback = null;

  window.closeModal = function() {
    modal.style.display = 'none';
    modalCallback = null;
  };

  function showModal(title, fields, callback) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    fields.forEach(function(f) {
      var label = document.createElement('label');
      label.textContent = f.label;
      var input = document.createElement('input');
      input.type = f.type || 'text';
      input.id = 'tt-modal-input-' + f.id;
      input.placeholder = f.placeholder || '';
      input.value = f.value || '';
      if (f.type === 'checkbox') {
        input.style.width = 'auto';
        label.style.display = 'flex';
        label.style.alignItems = 'center';
        label.style.gap = '8px';
        label.appendChild(input);
        modalBody.appendChild(label);
      } else {
        modalBody.appendChild(label);
        modalBody.appendChild(input);
      }
    });
    
    modalConfirm.onclick = function() {
      var result = {};
      fields.forEach(function(f) {
        var val = document.getElementById('tt-modal-input-' + f.id).value;
        result[f.id] = val;
      });
      modal.style.display = 'none';
      if (callback) callback(result);
    };
    
    modal.style.display = 'flex';
    var firstInput = modalBody.querySelector('input');
    if (firstInput) firstInput.focus();
  }

  // ================= 状态统计 =================
  function updateStats() {
    function getStats(str) {
      var lines = str ? str.split('\n').length : 0;
      var chinese = (str.match(/[\u4e00-\u9fa5]/g) || []).length;
      var letters = (str.match(/[a-zA-Z]/g) || []).length;
      var numbers = (str.match(/\d/g) || []).length;
      // 标点符号 (包含中英文常用标点)
      var punctuation = (str.match(/[\u3000-\u303F\uFF00-\uFFEF!-\/:-@\[-`{-~]/g) || []).length;
      var spaces = (str.match(/\s/g) || []).length;
      return { chars: str.length, lines: lines, zh: chinese, en: letters, num: numbers, punct: punctuation, sp: spaces };
    }

    var sIn = getStats(inEl.value);
    var sOut = getStats(outEl.value);

    statIn.textContent = sIn.chars + ' 字 / ' + sIn.lines + ' 行';
    statOut.textContent = sOut.chars + ' 字 / ' + sOut.lines + ' 行';

    var htmlIn = '<span>中文字符: <b>' + sIn.zh + '</b></span><span>英文字母: <b>' + sIn.en + '</b></span><span>数字: <b>' + sIn.num + '</b></span><span>标点: <b>' + sIn.punct + '</b></span><span>空格: <b>' + sIn.sp + '</b></span>';
    var htmlOut = '<span>中文字符: <b>' + sOut.zh + '</b></span><span>英文字母: <b>' + sOut.en + '</b></span><span>数字: <b>' + sOut.num + '</b></span><span>标点: <b>' + sOut.punct + '</b></span><span>空格: <b>' + sOut.sp + '</b></span>';
    
    statsInBox.innerHTML = htmlIn;
    statsOutBox.innerHTML = htmlOut;
  }

  inEl.addEventListener('input', updateStats);

  function getLines() {
    return inEl.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  }

  function setOut(str) {
    outEl.value = str;
    updateStats();
  }

  // ================= 行处理 =================
  window.txtDedupe = function () {
    var unique = Array.from(new Set(getLines()));
    setOut(unique.join('\n'));
    showToast('已去重');
  };

  window.txtSort = function (type) {
    var lines = getLines();
    if (type === 'len') {
      lines.sort(function(a, b) { return a.length - b.length; });
    } else {
      var options = { numeric: true, sensitivity: 'base' };
      if (type === 'asc') lines.sort(function(a, b) { return a.localeCompare(b, undefined, options); });
      else lines.sort(function(a, b) { return b.localeCompare(a, undefined, options); });
    }
    setOut(lines.join('\n'));
    showToast('排序完成');
  };

  window.txtShuffle = function () {
    var lines = getLines();
    for (var i = lines.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = lines[i]; lines[i] = lines[j]; lines[j] = temp;
    }
    setOut(lines.join('\n'));
    showToast('已随机打乱');
  };

  window.txtLineNumber = function () {
    setOut(getLines().map(function(l, i) { return (i + 1) + '. ' + l; }).join('\n'));
    showToast('已添加行号');
  };

  window.txtRemoveEmpty = function () {
    setOut(getLines().filter(function(l) { return l.trim() !== ''; }).join('\n'));
    showToast('已去除空行');
  };

  window.txtMergeLines = function () {
    var lines = getLines().map(function(l) { return l.trim(); }).filter(Boolean);
    setOut(lines.join(' '));
    showToast('已合并为一行');
  };

  window.txtReverseLines = function () {
    setOut(getLines().reverse().join('\n'));
    showToast('行顺序已反转');
  };

  // ================= 文本转换 =================
  window.txtCase = function (type) {
    var str = inEl.value;
    if (type === 'upper') str = str.toUpperCase();
    else if (type === 'lower') str = str.toLowerCase();
    else if (type === 'title') {
      str = str.replace(/\b\w/g, function(c) { return c.toUpperCase(); });
    } else if (type === 'toggle') {
      str = str.replace(/[a-zA-Z]/g, function(c) {
        return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase();
      });
    }
    setOut(str);
  };

  window.txtReverse = function () {
    setOut(inEl.value.split('').reverse().join(''));
  };

  window.txtFullHalf = function (type) {
    var str = inEl.value;
    if (type === 'half') {
      str = str.replace(/[\uFF01-\uFF5E]/g, function(ch) {
        return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
      }).replace(/\u3000/g, ' ');
    } else {
      str = str.replace(/[\u0021-\u007E]/g, function(ch) {
        return String.fromCharCode(ch.charCodeAt(0) + 0xFEE0);
      }).replace(/ /g, '\u3000');
    }
    setOut(str);
    showToast(type === 'half' ? '已全转半' : '已半转全');
  };

  window.txtNaming = function (type) {
    if (typeof _ === 'undefined') return showToast('Lodash 未加载');
    var lines = getLines();
    var res = lines.map(function(l) {
      var trimmed = l.trim();
      if (!trimmed) return l;
      if (type === 'camel') return _.camelCase(trimmed);
      if (type === 'snake') return _.snakeCase(trimmed);
      if (type === 'kebab') return _.kebabCase(trimmed);
      return l;
    });
    setOut(res.join('\n'));
    showToast('命名转换完成');
  };

  // ================= 清理与过滤 =================
  window.txtTrim = function () {
    setOut(getLines().map(function(l) { return l.trim(); }).join('\n'));
    showToast('已去首尾空格');
  };

  window.txtRemoveAllSpaces = function () {
    setOut(inEl.value.replace(/\s+/g, ''));
    showToast('已去所有空格');
  };

  window.txtMergeSpaces = function () {
    setOut(inEl.value.replace(/[ \t]+/g, ' '));
    showToast('已合并连续空格');
  };

  window.txtRemoveHtml = function () {
    var text = inEl.value;
    if (typeof he !== 'undefined') {
      text = he.decode(text); // 先解码实体
    }
    setOut(text.replace(/<[^>]+>/g, ''));
    showToast('已去HTML标签并解码实体');
  };

  window.txtRemovePunctuation = function () {
    setOut(inEl.value.replace(/[\u3000-\u303F\uFF00-\uFFEF\s~!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/g, ''));
    showToast('已去标点符号');
  };

  window.txtFilterLines = function () {
    showModal('关键词过滤', [
      { id: 'keyword', label: '要匹配的关键词', placeholder: '例如: error' },
      { id: 'action', label: '操作 (1=保留包含该词的行, 0=删除包含该词的行)', value: '1' }
    ], function(res) {
      var keyword = res.keyword;
      var keep = res.action !== '0';
      if (!keyword) return setOut(inEl.value);
      
      var lines = getLines().filter(function(l) {
        var hasWord = l.indexOf(keyword) !== -1;
        return keep ? hasWord : !hasWord;
      });
      setOut(lines.join('\n'));
      showToast('过滤完成');
    });
  };

  window.txtFilterByLength = function () {
    showModal('按行长度过滤', [
      { id: 'min', label: '最小长度 (含)', value: '0', type: 'number' },
      { id: 'max', label: '最大长度 (含)', value: '9999', type: 'number' }
    ], function(res) {
      var min = parseInt(res.min) || 0;
      var max = parseInt(res.max) || 9999;
      var lines = getLines().filter(function(l) {
        return l.length >= min && l.length <= max;
      });
      setOut(lines.join('\n'));
      showToast('过滤完成');
    });
  };

  window.txtExtractColumn = function () {
    showModal('提取指定列', [
      { id: 'col', label: '提取第几列 (从 1 开始)', value: '1', type: 'number' },
      { id: 'sep', label: '分隔符 (如 \\t, 逗号等，留空默认为所有空白符)', value: '' }
    ], function(res) {
      var colIdx = parseInt(res.col) - 1;
      if (colIdx < 0) return showToast('列号必须大于 0');
      
      var sepStr = res.sep;
      var lines = getLines();
      var resLines = lines.map(function(line) {
        if (!line) return '';
        var parts = [];
        if (sepStr === '') {
          parts = line.trim().split(/\s+/);
        } else {
          var sep = sepStr === '\\t' ? '\t' : sepStr;
          parts = line.split(sep);
        }
        return parts[colIdx] !== undefined ? parts[colIdx] : '';
      });
      
      // 过滤掉空结果
      resLines = resLines.filter(function(l) { return l !== ''; });
      
      setOut(resLines.join('\n'));
      showToast('提取完成');
    });
  };

  // ================= 提取与高级操作 =================
  window.txtExtractEmails = function () {
    var emails = inEl.value.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    setOut(emails ? Array.from(new Set(emails)).join('\n') : '');
    showToast(emails ? '提取成功' : '未找到邮箱');
  };

  window.txtExtractUrls = function () {
    var urls = inEl.value.match(/https?:\/\/[^\s]+/g);
    setOut(urls ? Array.from(new Set(urls)).join('\n') : '');
    showToast(urls ? '提取成功' : '未找到网址');
  };

  window.txtExtractPhone = function () {
    var phones = inEl.value.match(/1[3-9]\d{9}/g);
    setOut(phones ? Array.from(new Set(phones)).join('\n') : '');
    showToast(phones ? '提取成功' : '未找到手机号');
  };

  window.txtExtractIP = function () {
    var ips = inEl.value.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g);
    setOut(ips ? Array.from(new Set(ips)).join('\n') : '');
    showToast(ips ? '提取成功' : '未找到IP');
  };

  window.txtRegexReplace = function () {
    showModal('正则替换', [
      { id: 'find', label: '查找正则 (如: \\d+)', placeholder: '\\d+' },
      { id: 'replace', label: '替换为', placeholder: '$& (保留原内容加前后缀可用此)' },
      { id: 'flags', label: '修饰符 (g=全局, i=忽略大小写)', value: 'g' }
    ], function(res) {
      try {
        var re = new RegExp(res.find, res.flags);
        setOut(inEl.value.replace(re, res.replace));
        showToast('替换完成');
      } catch (e) {
        showToast('正则语法错误: ' + e.message);
      }
    });
  };

  window.txtRegexExtract = function () {
    showModal('正则提取', [
      { id: 'find', label: '提取正则 (如: \\d+)', placeholder: '\\d+' },
      { id: 'flags', label: '修饰符 (g=全局提取)', value: 'g' }
    ], function(res) {
      try {
        var re = new RegExp(res.find, res.flags);
        var matches = inEl.value.match(re);
        if (matches) {
          setOut(Array.from(new Set(matches)).join('\n'));
          showToast('提取成功');
        } else {
          setOut('');
          showToast('未找到匹配项');
        }
      } catch (e) {
        showToast('正则语法错误: ' + e.message);
      }
    });
  };

  window.txtWordFrequency = function () {
    var text = inEl.value;
    if (!text) return;
    if (typeof _ === 'undefined') return showToast('Lodash 未加载');

    // 英文单词提取 + 中文字符提取 (粗略统计)
    var enWords = text.match(/[a-zA-Z]+/g) || [];
    var zhChars = text.match(/[\u4e00-\u9fa5]/g) || [];
    var allWords = enWords.concat(zhChars);

    var freq = _.countBy(allWords);
    var sorted = Object.keys(freq).map(function(key) {
      return { word: key, count: freq[key] };
    }).sort(function(a, b) {
      return b.count - a.count;
    }).slice(0, 50); // 取前 50

    var res = sorted.map(function(item) {
      return item.count + '\t' + item.word;
    }).join('\n');

    setOut('--- 词频统计 (Top 50) ---\n' + res);
    showToast('词频统计完成');
  };

  window.txtWrap = function () {
    setOut(getLines().map(function(l) { return l ? '"' + l + '"' : '""'; }).join('\n'));
    showToast('已添加双引号');
  };

  window.txtAddPrefixSuffix = function (type) {
    showModal('添加' + (type === 'prefix' ? '前缀' : '后缀'), [
      { id: 'text', label: '请输入内容', placeholder: type === 'prefix' ? '如: - ' : '如: ;' }
    ], function(res) {
      var text = res.text;
      if (type === 'prefix') {
        setOut(getLines().map(function(l) { return text + l; }).join('\n'));
      } else {
        setOut(getLines().map(function(l) { return l + text; }).join('\n'));
      }
      showToast('添加完成');
    });
  };

  // ================= 编码与导出 =================
  window.txtBase64 = function (type) {
    try {
      if (type === 'encode') setOut(btoa(unescape(encodeURIComponent(inEl.value))));
      else setOut(decodeURIComponent(escape(atob(inEl.value))));
      showToast('Base64 处理成功');
    } catch (e) {
      setOut('❌ 编码/解码失败，请检查输入格式。');
    }
  };

  window.txtUrlEncode = function () {
    setOut(encodeURIComponent(inEl.value));
    showToast('URL 编码成功');
  };

  window.txtUrlDecode = function () {
    try {
      setOut(decodeURIComponent(inEl.value));
      showToast('URL 解码成功');
    } catch (e) {
      setOut('❌ 解码失败，请检查格式。');
    }
  };

  window.txtUnicode = function (type) {
    if (type === 'encode') {
      setOut(inEl.value.split('').map(function(c) {
        return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
      }).join(''));
    } else {
      setOut(inEl.value.replace(/\\u([0-9a-fA-F]{4})/g, function(match, grp) {
        return String.fromCharCode(parseInt(grp, 16));
      }));
    }
    showToast('Unicode 处理成功');
  };

  window.txtHtmlEntity = function (type) {
    if (typeof he === 'undefined') return showToast('he.js 未加载');
    if (type === 'encode') {
      setOut(he.encode(inEl.value));
    } else {
      setOut(he.decode(inEl.value));
    }
    showToast('HTML 实体处理成功');
  };

  // ================= 文件导入与导出 =================
  var fileInput = document.getElementById('file-input');

  window.txtImport = function () { fileInput.click(); };

  fileInput.addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (file) readFile(file);
    this.value = '';
  });

  // 拖拽支持
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function(evt) {
    inBox.addEventListener(evt, function(e) { e.preventDefault(); e.stopPropagation(); });
  });
  inBox.addEventListener('dragover', function() { inBox.classList.add('dragover'); });
  inBox.addEventListener('dragleave', function() { inBox.classList.remove('dragover'); });
  inBox.addEventListener('drop', function(e) {
    inBox.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      readFile(e.dataTransfer.files[0]);
    }
  });

  function readFile(file) {
    if (file.size > 20 * 1024 * 1024) return showToast('文件过大，请限制在 20MB 以内');
    var reader = new FileReader();
    reader.onload = function(evt) {
      inEl.value = evt.target.result;
      updateStats();
      showToast('文件导入成功');
    };
    reader.readAsText(file);
  }

  window.copyResult = function () {
    if (!outEl.value) return showToast('结果为空');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(outEl.value).then(function () {
        showToast('✅ 已复制到剪贴板');
      }).catch(function () {
        fallbackCopy();
      });
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      outEl.select(); document.execCommand('copy'); showToast('✅ 已复制到剪贴板');
    }
  };

  window.txtDownload = function () {
    var text = outEl.value || inEl.value;
    if (!text) return showToast('没有可保存的内容');
    
    var isMd = text.indexOf('# ') !== -1 || text.indexOf('- ') !== -1; 
    var filename = 'text_export_' + Date.now() + (isMd ? '.md' : '.txt');
    
    var blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    showToast('文件已导出');
  };

  window.txtClear = function () {
    inEl.value = '';
    outEl.value = '';
    updateStats();
    showToast('已清空所有内容');
  };

  // 初始化
  updateStats();
})();
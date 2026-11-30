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

  // ================== DOM 元素 ==================
  var inputEl = document.getElementById('input-text');
  var outputEl = document.getElementById('output-text');
  var typeEl = document.getElementById('convert-type');
  var autoConvertEl = document.getElementById('auto-convert');
  var autoPunctEl = document.getElementById('auto-punctuation');
  
  var btnConvert = document.getElementById('btn-convert');
  var btnSwap = document.getElementById('btn-swap');
  var btnDict = document.getElementById('btn-dict');
  var btnClear = document.getElementById('btn-clear');
  var btnCopy = document.getElementById('btn-copy');
  var btnUpload = document.getElementById('btn-upload');
  var fileUpload = document.getElementById('file-upload');
  var btnDownload = document.getElementById('btn-download');
  
  var inputCount = document.getElementById('input-count');
  var outputCount = document.getElementById('output-count');
  var inputParagraphs = document.getElementById('input-paragraphs');
  var outputParagraphs = document.getElementById('output-paragraphs');

  var inputBox = document.getElementById('input-box');

  // 词典弹窗相关
  var dictModal = document.getElementById('dict-modal');
  var dictText = document.getElementById('dict-text');
  var btnDictSave = document.getElementById('btn-dict-save');
  var btnDictCancel = document.getElementById('btn-dict-cancel');

  // ================== 状态 ==================
  var converters = {};
  var convertTimer = null;
  var customDict = [];

  if (typeof OpenCC === 'undefined') {
    showToast('OpenCC 库未加载，请检查 js/libs 目录');
    return;
  }

  // 扩展的 OpenCC 转换配置
  var CONFIG_MAP = {
    cn2t: { from: 'cn', to: 't' },
    cn2tw: { from: 'cn', to: 'tw' },
    cn2twp: { from: 'cn', to: 'twp' },
    cn2hk: { from: 'cn', to: 'hk' },
    t2cn: { from: 't',  to: 'cn' },
    tw2cn: { from: 'tw', to: 'cn' },
    hk2cn: { from: 'hk', to: 'cn' }
  };

  function getConverter(type) {
    if (!converters[type]) {
      try {
        converters[type] = OpenCC.Converter(CONFIG_MAP[type]);
      } catch (e) {
        console.error('转换器初始化失败:', e);
        showToast('该转换模式暂不支持');
        return null;
      }
    }
    return converters[type];
  }

  // ================== 自定义词典逻辑 ==================
  function parseDict(text) {
    customDict = [];
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.startsWith('#')) continue; // 支持注释
      var parts = line.split(/=>|=/);
      if (parts.length >= 2) {
        customDict.push({
          from: parts[0].trim(),
          to: parts.slice(1).join('=').trim()
        });
      }
    }
  }

  function loadDict() {
    var saved = localStorage.getItem('zh_convert_dict');
    if (saved) {
      dictText.value = saved;
      parseDict(saved);
    }
  }

  // ================== 智能标点转换 ==================
  function smartPunct(text) {
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // 匹配中文后的半角标点进行替换，避免破坏 URL 和代码
      line = line.replace(/([\u4e00-\u9fa5])\s*,\s*/g, '$1，');
      line = line.replace(/([\u4e00-\u9fa5])\s*\?\s*/g, '$1？');
      line = line.replace(/([\u4e00-\u9fa5])\s*!\s*/g, '$1！');
      line = line.replace(/([\u4e00-\u9fa5])\s*:\s*/g, '$1：');
      line = line.replace(/([\u4e00-\u9fa5])\s*;\s*/g, '$1；');
      line = line.replace(/([\u4e00-\u9fa5])\s*\(\s*/g, '$1（');
      line = line.replace(/\s*\)\s*([\u4e00-\u9fa5])/g, '）$1');
      lines[i] = line;
    }
    return lines.join('\n');
  }

  // ================== 统计与更新 ==================
  function updateCounts() {
    var inText = inputEl.value;
    var outText = outputEl.value;
    
    inputCount.textContent = inText.length;
    outputCount.textContent = outText.length;
    
    inputParagraphs.textContent = inText.split('\n').filter(function(l) { return l.trim().length > 0; }).length;
    outputParagraphs.textContent = outText.split('\n').filter(function(l) { return l.trim().length > 0; }).length;
  }

  function performConvert() {
    var text = inputEl.value;
    if (!text) {
      outputEl.value = '';
      updateCounts();
      return;
    }
    
    var convertFn = getConverter(typeEl.value);
    if (!convertFn) return;

    try {
      var result = convertFn(text);
      
      // 1. 应用自定义词典
      if (customDict.length > 0) {
        for (var i = 0; i < customDict.length; i++) {
          result = result.split(customDict[i].from).join(customDict[i].to);
        }
      }

      // 2. 智能标点转换
      if (autoPunctEl.checked) {
        result = smartPunct(result);
      }

      outputEl.value = result;
    } catch (e) {
      outputEl.value = '转换失败，请检查文本内容。';
      console.error(e);
    }
    updateCounts();
  }

  // 防抖转换
  function triggerAutoConvert() {
    if (!autoConvertEl.checked) return;
    clearTimeout(convertTimer);
    convertTimer = setTimeout(performConvert, 300);
  }

  // 自动保存草稿
  var saveTimer = null;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function() {
      localStorage.setItem('zh_convert_draft', inputEl.value);
    }, 1000);
  }

  // ================== 事件绑定 ==================

  btnConvert.addEventListener('click', function() {
    performConvert();
    showToast('转换完成');
  });

  inputEl.addEventListener('input', function() {
    updateCounts();
    triggerAutoConvert();
    saveDraft();
  });

  typeEl.addEventListener('change', function() {
    if (autoConvertEl.checked) performConvert();
  });

  autoPunctEl.addEventListener('change', function() {
    if (autoConvertEl.checked) performConvert();
  });

  // 交换逻辑
  btnSwap.addEventListener('click', function() {
    var temp = inputEl.value;
    inputEl.value = outputEl.value;
    outputEl.value = temp;

    // 翻转转换方向
    var currVal = typeEl.value;
    if (currVal === 'cn2t') typeEl.value = 't2cn';
    else if (currVal === 'cn2tw') typeEl.value = 'tw2cn';
    else if (currVal === 'cn2twp') typeEl.value = 'tw2cn'; 
    else if (currVal === 'cn2hk') typeEl.value = 'hk2cn';
    else typeEl.value = 'cn2t'; // 默认回退

    if (outputEl.value) performConvert();
    updateCounts();
    saveDraft();
    showToast('已交换文本与方向');
  });

  btnClear.addEventListener('click', function() {
    inputEl.value = '';
    outputEl.value = '';
    updateCounts();
    localStorage.removeItem('zh_convert_draft');
    inputEl.focus();
  });

  btnCopy.addEventListener('click', function() {
    if (!outputEl.value) return showToast('没有可复制的内容');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(outputEl.value).then(function() {
        showToast('✅ 已复制到剪贴板');
      }).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      outputEl.select();
      document.execCommand('copy');
      showToast('✅ 已复制到剪贴板');
    }
  });

  // 词典弹窗逻辑
  btnDict.addEventListener('click', function() { dictModal.style.display = 'flex'; });
  btnDictCancel.addEventListener('click', function() { dictModal.style.display = 'none'; });
  btnDictSave.addEventListener('click', function() {
    var text = dictText.value;
    parseDict(text);
    localStorage.setItem('zh_convert_dict', text);
    dictModal.style.display = 'none';
    performConvert();
    showToast('词典已保存并应用');
  });

  // ================== 文件导入与导出 ==================
  btnUpload.addEventListener('click', function() { fileUpload.click(); });
  fileUpload.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (file) readFile(file);
    this.value = '';
  });

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function(evt) {
    inputBox.addEventListener(evt, function(e) { e.preventDefault(); e.stopPropagation(); });
  });
  inputBox.addEventListener('dragover', function() { inputBox.classList.add('dragover'); });
  inputBox.addEventListener('dragleave', function() { inputBox.classList.remove('dragover'); });
  inputBox.addEventListener('drop', function(e) {
    inputBox.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      var file = e.dataTransfer.files[0];
      if (file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        readFile(file);
      } else {
        showToast('请拖入 .txt 或 .md 文件');
      }
    }
  });

  function readFile(file) {
    if (file.size > 10 * 1024 * 1024) return showToast('文件过大，请限制在 10MB 以内');
    var reader = new FileReader();
    reader.onload = function(evt) {
      inputEl.value = evt.target.result;
      updateCounts();
      performConvert();
      saveDraft();
      showToast('文件导入成功');
    };
    reader.readAsText(file);
  }

  btnDownload.addEventListener('click', function() {
    if (!outputEl.value) return showToast('没有可导出的内容');
    var blob = new Blob([outputEl.value], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '转换结果_' + Date.now() + '.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    showToast('文件已导出');
  });

  // ================== 文本处理工具箱 ==================
  document.getElementById('btn-trim').addEventListener('click', function() {
    if (!inputEl.value) return;
    inputEl.value = inputEl.value.split('\n').map(function(line) { return line.trim(); }).join('\n');
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已去除首尾空格');
  });

  document.getElementById('btn-remove-empty').addEventListener('click', function() {
    if (!inputEl.value) return;
    inputEl.value = inputEl.value.split('\n').filter(function(line) { return line.trim().length > 0; }).join('\n');
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已删除空行');
  });

  document.getElementById('btn-remove-html').addEventListener('click', function() {
    if (!inputEl.value) return;
    var div = document.createElement('div');
    div.innerHTML = inputEl.value;
    inputEl.value = div.textContent || div.innerText || '';
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已去除 HTML 标签');
  });

  document.getElementById('btn-merge-spaces').addEventListener('click', function() {
    if (!inputEl.value) return;
    inputEl.value = inputEl.value.replace(/[ \t]+/g, ' ');
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已合并多余空格');
  });

  document.getElementById('btn-to-full').addEventListener('click', function() {
    if (!inputEl.value) return;
    var str = inputEl.value;
    var result = "";
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c === 32) { result += String.fromCharCode(12288); }
      else if (c < 127) { result += String.fromCharCode(c + 65248); }
      else { result += str.charAt(i); }
    }
    inputEl.value = result;
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已转为全角');
  });

  document.getElementById('btn-to-half').addEventListener('click', function() {
    if (!inputEl.value) return;
    var str = inputEl.value;
    var result = "";
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c === 12288) { result += String.fromCharCode(32); }
      else if (c > 65280 && c < 65375) { result += String.fromCharCode(c - 65248); }
      else { result += str.charAt(i); }
    }
    inputEl.value = result;
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已转为半角');
  });

  document.getElementById('btn-upper').addEventListener('click', function() {
    if (!inputEl.value) return;
    inputEl.value = inputEl.value.toUpperCase();
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已转为大写');
  });

  document.getElementById('btn-lower').addEventListener('click', function() {
    if (!inputEl.value) return;
    inputEl.value = inputEl.value.toLowerCase();
    updateCounts(); triggerAutoConvert(); saveDraft();
    showToast('已转为小写');
  });

  // ================== 快捷键 ==================
  inputEl.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      performConvert();
      showToast('转换完成');
    }
  });

  // ================== 初始化 ==================
  loadDict();
  
  var savedDraft = localStorage.getItem('zh_convert_draft');
  if (savedDraft) {
    inputEl.value = savedDraft;
    performConvert();
  }
  
  updateCounts();
})();
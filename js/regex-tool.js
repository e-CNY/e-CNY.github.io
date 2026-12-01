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
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  window.copyText = function (id) {
    var el = document.getElementById(id);
    var text = el.value !== undefined ? el.value : el.innerHTML || el.textContent;
    if (!text) return showToast('没有可复制的内容');
    
    if (el.tagName !== 'TEXTAREA') {
      text = el.textContent;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制到剪贴板');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      showToast('✅ 已复制到剪贴板');
    }
  };

  // ================= Tab 切换 =================
  var tabs = document.querySelectorAll('.rx-tab');
  var panels = document.querySelectorAll('.rx-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById(tab.dataset.target).classList.add('active');
    });
  });

  // 内部结果视图切换
  var resTabs = document.querySelectorAll('.rx-res-tab');
  var resViews = document.querySelectorAll('.rx-highlight-box, .rx-table-box');
  var currentResultView = 'highlight';
  var currentResultText = ''; // 记录当前需要复制的文本

  resTabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      resTabs.forEach(function(t) { t.classList.remove('active'); });
      resViews.forEach(function(v) { v.classList.remove('active'); });
      this.classList.add('active');
      currentResultView = this.dataset.view;
      document.getElementById('rx-view-' + currentResultView).classList.add('active');
    });
  });

  document.getElementById('btn-copy-result').addEventListener('click', function() {
    if (!currentResultText) return showToast('没有结果可复制');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentResultText).then(function(){ showToast('已复制'); });
    }
  });

  // ================= 常用预设 =================
  document.getElementById('rx-preset').addEventListener('change', function() {
    if (this.value) {
      document.getElementById('rx-pattern').value = this.value;
      document.getElementById('rx-preset').value = ''; // 重置
    }
  });

  // ================= 1. 正则测试 =================
  var rxCount = document.getElementById('rx-count');

  function getFlags() {
    var flags = '';
    if (document.getElementById('flag-g').checked) flags += 'g';
    if (document.getElementById('flag-i').checked) flags += 'i';
    if (document.getElementById('flag-m').checked) flags += 'm';
    if (document.getElementById('flag-s').checked) flags += 's';
    if (document.getElementById('flag-x').checked) flags += 'x';
    if (document.getElementById('flag-u').checked) flags += 'u';
    return flags;
  }

  function buildRegex(pattern, flags) {
    if (typeof XRegExp !== 'undefined') {
      return XRegExp(pattern, flags);
    } else {
      // 降级：过滤掉 XRegExp 专属 flag
      var nativeFlags = flags.replace(/[xu]/g, '');
      return new RegExp(pattern, nativeFlags);
    }
  }

  document.getElementById('btn-regex').addEventListener('click', function () {
    var pattern = document.getElementById('rx-pattern').value;
    var text = document.getElementById('rx-text').value;
    var replaceStr = document.getElementById('rx-replace').value;
    var flags = getFlags();

    if (!pattern) return showToast('请输入正则表达式');

    try {
      // 强制加上 g 标志用于测试遍历，但要注意有些用户可能只想要替换第一个
      var execFlags = flags.includes('g') ? flags : flags + 'g';
      var regex = buildRegex(pattern, execFlags);
      
      var match;
      var count = 0;
      var lastIndex = 0;
      var highlightHtml = '';
      var tableHtml = '';
      
      // 用于替换的变量收集
      var matchesList = [];

      while ((match = regex.exec(text)) !== null) {
        count++;
        matchesList.push(match);
        
        // 1. 高亮 HTML
        highlightHtml += escapeHtml(text.slice(lastIndex, match.index));
        highlightHtml += '<mark>' + escapeHtml(match[0]) + '</mark>';
        
        // 2. 表格 HTML
        var groupsHtml = '';
        if (match.length > 1) {
          for (var i = 1; i < match.length; i++) {
            groupsHtml += '<span class="rx-group-item">$' + i + ': ' + escapeHtml(match[i] || 'null') + '</span>';
          }
        }
        if (match.groups) {
          for (var key in match.groups) {
            groupsHtml += '<span class="rx-group-item" style="color:#2563eb;">$&lt;' + key + '&gt;: ' + escapeHtml(match.groups[key] || 'null') + '</span>';
          }
        }
        if (!groupsHtml) groupsHtml = '<span style="color:#aaa;">无</span>';

        tableHtml += '<tr>' +
          '<td>' + count + '</td>' +
          '<td>' + match.index + '</td>' +
          '<td style="font-family:monospace; font-weight:bold; color:#8a5a2b;">' + escapeHtml(match[0]) + '</td>' +
          '<td>' + groupsHtml + '</td>' +
          '</tr>';

        lastIndex = regex.lastIndex;

        if (!flags.includes('g')) break;
        if (match[0].length === 0) regex.lastIndex++; // 防止零宽匹配死循环
      }

      highlightHtml += escapeHtml(text.slice(lastIndex));

      rxCount.textContent = count;
      
      // 渲染高亮
      var viewHighlight = document.getElementById('rx-view-highlight');
      viewHighlight.innerHTML = count > 0 ? highlightHtml : '无匹配项';

      // 渲染表格
      var tableBody = document.querySelector('#rx-table tbody');
      tableBody.innerHTML = tableHtml;
      document.getElementById('rx-view-table').querySelector('table').style.display = count > 0 ? 'table' : 'none';

      // 渲染替换预览
      var viewReplace = document.getElementById('rx-view-replace');
      if (replaceStr) {
        try {
          // XRegExp.replace 支持替换
          var replaced;
          if (typeof XRegExp !== 'undefined') {
            replaced = XRegExp.replace(text, regex, replaceStr);
          } else {
            replaced = text.replace(regex, replaceStr);
          }
          viewReplace.innerHTML = escapeHtml(replaced);
        } catch(e) {
          viewReplace.innerHTML = '<span style="color:#a8452a;">替换错误: ' + escapeHtml(e.message) + '</span>';
        }
      } else {
        viewReplace.innerHTML = '<span style="color:#aaa;">未填写替换内容</span>';
      }

      // 更新当前复制的文本
      if (currentResultView === 'highlight') currentResultText = text;
      else if (currentResultView === 'replace') currentResultText = replaceStr ? (typeof XRegExp !== 'undefined' ? XRegExp.replace(text, regex, replaceStr) : text.replace(regex, replaceStr)) : '';
      else currentResultText = tableBody.innerText;

    } catch (e) {
      document.getElementById('rx-view-highlight').innerHTML = '<span style="color:#a8452a;">正则语法错误: ' + escapeHtml(e.message) + '</span>';
      rxCount.textContent = 0;
    }
  });

  // 监听结果 Tab 切换，更新可复制文本
  resTabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      if (this.dataset.view === 'highlight') {
        currentResultText = document.getElementById('rx-text').value;
      } else if (this.dataset.view === 'replace') {
        // 重新计算替换文本
        var pattern = document.getElementById('rx-pattern').value;
        var text = document.getElementById('rx-text').value;
        var replaceStr = document.getElementById('rx-replace').value;
        if(pattern && replaceStr) {
           try {
             var flags = getFlags();
             var regex = buildRegex(pattern, flags.includes('g')?flags:flags+'g');
             currentResultText = typeof XRegExp !== 'undefined' ? XRegExp.replace(text, regex, replaceStr) : text.replace(regex, replaceStr);
           } catch(e) { currentResultText = ''; }
        } else {
          currentResultText = '';
        }
      } else {
        currentResultText = document.querySelector('#rx-table tbody').innerText;
      }
    });
  });

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ================= 2. CSS 选择器 =================
  document.getElementById('btn-css').addEventListener('click', function () {
    var selector = document.getElementById('css-selector').value;
    var html = document.getElementById('css-html').value;
    var mode = document.getElementById('css-view-mode').value;
    var resultBox = document.getElementById('css-result');
    var countEl = document.getElementById('css-count');

    if (!selector || !html) return showToast('请填写选择器和 HTML');
    
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var elements = doc.querySelectorAll(selector);
      countEl.textContent = elements.length;
      
      var out = [];
      elements.forEach(function(el) {
        if (mode === 'html') out.push(el.outerHTML);
        else out.push(el.textContent.trim());
      });
      
      resultBox.innerHTML = out.length ? escapeHtml(out.join('\n\n')) : '无匹配项';
      if (out.length) showToast('查询成功');
    } catch (e) {
      resultBox.innerHTML = '<span style="color:#a8452a;">语法错误: ' + escapeHtml(e.message) + '</span>';
    }
  });

  // ================= 3. XPath 选择器 =================
  document.getElementById('btn-xpath').addEventListener('click', function () {
    var xpath = document.getElementById('xpath-selector').value;
    var html = document.getElementById('xpath-html').value;
    var mode = document.getElementById('xpath-view-mode').value;
    var resultBox = document.getElementById('xpath-result');
    var countEl = document.getElementById('xpath-count');

    if (!xpath || !html) return showToast('请填写 XPath 和 HTML');
    
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var result = doc.evaluate(xpath, doc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      countEl.textContent = result.snapshotLength;
      
      var out = [];
      for (var i = 0; i < result.snapshotLength; i++) {
        var node = result.snapshotItem(i);
        if (mode === 'html') {
          out.push(node.outerHTML || node.nodeValue);
        } else {
          out.push(node.textContent ? node.textContent.trim() : node.nodeValue.trim());
        }
      }
      
      resultBox.innerHTML = out.length ? escapeHtml(out.join('\n\n')) : '无匹配项';
      if (out.length) showToast('查询成功');
    } catch (e) {
      resultBox.innerHTML = '<span style="color:#a8452a;">XPath 语法错误: ' + escapeHtml(e.message) + '</span>';
    }
  });

  // ================= 4. 链接提取 =================
  function extractTags(selector, attrName) {
    var html = document.getElementById('ex-html').value;
    var outBox = document.getElementById('ex-result');
    var isMd = document.getElementById('ex-md-format').checked;
    var isDedupe = document.getElementById('ex-dedupe').checked;
    
    if (!html) return showToast('请先粘贴 HTML 源码');

    try {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var elements = doc.querySelectorAll(selector);
      var urls = [];
      
      elements.forEach(function(el) {
        var val = el.getAttribute(attrName);
        if (!val) return;
        
        var line = '';
        if (isMd && selector === 'a') {
          var text = el.textContent.trim() || '链接';
          line = '[' + text + '](' + val + ')';
        } else if (isMd && selector === 'img') {
          var alt = el.getAttribute('alt') || '图片';
          line = '![' + alt + '](' + val + ')';
        } else {
          line = val;
        }

        if (!isDedupe || urls.indexOf(line) === -1) urls.push(line);
      });
      
      outBox.value = urls.join('\n') || '未找到任何结果';
      showToast('提取完成，共 ' + urls.length + ' 条');
    } catch (e) {
      outBox.value = '解析失败: ' + e.message;
    }
  }

  document.getElementById('btn-extract-a').addEventListener('click', function () { extractTags('a', 'href'); });
  document.getElementById('btn-extract-img').addEventListener('click', function () { extractTags('img', 'src'); });

})();
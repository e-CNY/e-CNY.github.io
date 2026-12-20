/* js/dir-tree.js —— 目录树生成工具（升级版：Mermaid 脑图 + JSZip 还原 + CSV 导出） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var inputEl          = $('dt-input');
  var outputEl         = $('dt-output');
  var toastEl          = $('dt-toast');
  var statsEl          = $('dt-stats');

  var parseIndentRadio = $('dt-parse-indent');
  var parsePathRadio   = $('dt-parse-path');

  var styleEl          = $('dt-style');
  var sortEl           = $('dt-sort');
  var maxDepthEl       = $('dt-max-depth');
  var showRootNameEl   = $('dt-show-root-name');
  var rootNameEl       = $('dt-root-name');
  var hideHiddenEl     = $('dt-hide-hidden');
  var hideEmptyEl      = $('dt-hide-empty');
  var trailingSlashEl  = $('dt-trailing-slash');
  var showSizeEl       = $('dt-show-size');
  var showStatsEl      = $('dt-show-stats');

  var mmDirEl          = $('dt-mm-dir');
  var mmEmojiEl        = $('dt-mm-emoji');
  var mmSizeEl         = $('dt-mm-size');

  var zipPlaceholderEl = $('dt-zip-placeholder');
  var zipIncludeRootEl = $('dt-zip-include-root');

  var btnGenerate      = $('dt-generate');
  var btnCopy          = $('dt-copy');
  var btnDownloadTxt   = $('dt-download-txt');
  var btnDownloadJson  = $('dt-download-json');
  var btnDownloadZip   = $('dt-download-zip');
  var btnCopyMd        = $('dt-copy-md');
  var btnDownloadCsv   = $('dt-download-csv');
  var btnCopyMermaid   = $('dt-copy-mermaid');
  var btnSample        = $('dt-sample');
  var btnClear         = $('dt-clear');
  var btnFolder        = $('dt-folder-btn');
  var folderInput      = $('dt-folder-input');

  var mmContainer      = $('dt-mm-container');
  var mmCanvas         = $('dt-mm-canvas');
  var mmRefresh        = $('dt-mm-refresh');
  var mmFit            = $('dt-mm-fit');
  var mmZoomIn         = $('dt-mm-zoom-in');
  var mmZoomOut        = $('dt-mm-zoom-out');
  var mmZoomLabel      = $('dt-mm-zoom-label');
  var mmInfo           = $('dt-mm-info');

  var tabs  = Array.prototype.slice.call(document.querySelectorAll('.dt-tab'));
  var panes = {
    input:   $('dt-pane-input'),
    output:  $('dt-pane-output'),
    mermaid: $('dt-pane-mermaid')
  };

  /* ---------- 状态 ---------- */
  var state = {
    source: 'input',       // input | folder
    folderTree: null,
    rawTree: null,
    filteredTree: null,
    output: '',
    mermaidCode: '',
    activeTab: 'input'
  };

  var refreshTimer = null;
  var mmZoom = 1;
  var mmPan = { x: 0, y: 0 };

  /* ---------- 工具 ---------- */
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('已复制到剪贴板');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); }
    catch (e) { toast('复制失败，请手动选择复制'); }
    document.body.removeChild(ta);
  }
  function formatSize(bytes) {
    if (!bytes || bytes < 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ============================================================
   * 解析：缩进文本 → 树
   * ============================================================ */
  function parseIndent(text) {
    var lines = text.split(/\r?\n/);
    var nodes = [];
    var stack = [{ children: nodes, indent: -1 }];

    for (var i = 0; i < lines.length; i++) {
      var rawLine = lines[i];
      if (!rawLine.trim()) continue;

      var line = rawLine.replace(/\t/g, '    ');
      var indent = (line.match(/^ */) || [''])[0].length;
      var content = line.trim();
      // 兼容已被树形符号包过的行
      content = content.replace(/^[├└│─|+\-\s]+/, '').trim();
      if (!content) continue;

      var hasChildren = false;
      for (var j = i + 1; j < lines.length; j++) {
        var nextRaw = lines[j];
        if (!nextRaw.trim()) continue;
        var nextLine = nextRaw.replace(/\t/g, '    ');
        var nextIndent = (nextLine.match(/^ */) || [''])[0].length;
        hasChildren = nextIndent > indent;
        break;
      }

      var isFolder = hasChildren || /\/$/.test(content);
      var name = isFolder ? content.replace(/\/+$/, '') : content;

      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }

      var node = { name: name, type: isFolder ? 'folder' : 'file' };
      if (isFolder) node.children = [];
      stack[stack.length - 1].children.push(node);

      if (isFolder) {
        stack.push({ children: node.children, indent: indent });
      }
    }
    return nodes;
  }

  /* ============================================================
   * 解析：路径列表 → 树
   * ============================================================ */
  function parsePaths(text) {
    var lines = text.split(/\r?\n/);
    var rootChildren = [];

    function ensureChild(parent, name, isFolder) {
      if (!parent.children) parent.children = [];
      for (var i = 0; i < parent.children.length; i++) {
        if (parent.children[i].name === name) {
          var existing = parent.children[i];
          if (isFolder && existing.type !== 'folder') {
            existing.type = 'folder';
            existing.children = existing.children || [];
          }
          return existing;
        }
      }
      var node = { name: name, type: isFolder ? 'folder' : 'file' };
      if (isFolder) node.children = [];
      parent.children.push(node);
      return node;
    }

    var rootProxy = { children: rootChildren };

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim().replace(/^["']|["']$/g, '');
      if (!line) continue;

      var isFolderPath = /\/$/.test(line);
      var parts = line.split('/').filter(function (s) { return s !== ''; });
      if (!parts.length) continue;

      var current = rootProxy;
      for (var j = 0; j < parts.length; j++) {
        var part = parts[j];
        var isLast = (j === parts.length - 1);
        var isFolder = !isLast || isFolderPath;
        var node = ensureChild(current, part, isFolder);
        if (isFolder) current = node;
      }
    }
    return rootChildren;
  }

  /* ============================================================
   * 从文件夹 FileList 构建树
   * ============================================================ */
  function buildFromFiles(fileList) {
    var rootChildren = [];

    function ensureChild(parent, name, isFolder) {
      if (!parent.children) parent.children = [];
      for (var i = 0; i < parent.children.length; i++) {
        if (parent.children[i].name === name) {
          return parent.children[i];
        }
      }
      var node = { name: name, type: isFolder ? 'folder' : 'file' };
      if (isFolder) node.children = [];
      parent.children.push(node);
      return node;
    }

    var rootProxy = { children: rootChildren };

    for (var i = 0; i < fileList.length; i++) {
      var file = fileList[i];
      var relPath = file.webkitRelativePath || file.name;
      var parts = relPath.split('/').filter(function (s) { return s !== ''; });
      if (!parts.length) continue;

      var current = rootProxy;
      for (var j = 0; j < parts.length; j++) {
        var part = parts[j];
        var isLast = (j === parts.length - 1);
        var node = ensureChild(current, part, !isLast);
        if (isLast) {
          node.size = file.size || 0;
        } else {
          current = node;
        }
      }
    }
    return rootChildren;
  }

  /* ============================================================
   * 过滤 & 排序
   * ============================================================ */
  function filterTree(nodes, options, depth) {
    depth = depth || 0;
    var result = [];
    if (!nodes) return result;

    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (options.hideHidden && node.name.charAt(0) === '.') continue;

      if (options.maxDepth > 0 && depth >= options.maxDepth) {
        if (node.type === 'folder') {
          result.push({ name: node.name, type: 'folder', children: [], size: 0, truncated: true });
        } else {
          result.push({ name: node.name, type: 'file', size: node.size || 0 });
        }
        continue;
      }

      if (node.type === 'folder') {
        var children = filterTree(node.children || [], options, depth + 1);
        if (options.hideEmpty && children.length === 0) continue;
        result.push({ name: node.name, type: 'folder', children: children, size: 0 });
      } else {
        result.push({ name: node.name, type: 'file', size: node.size || 0 });
      }
    }

    if (options.sort !== 'none') {
      result.sort(function (a, b) {
        if (options.sort === 'name-asc')  return a.name.localeCompare(b.name);
        if (options.sort === 'name-desc') return b.name.localeCompare(a.name);
        if (options.sort === 'size-desc') return (b.size || 0) - (a.size || 0);
        if (options.sort === 'size-asc')  return (a.size || 0) - (b.size || 0);
        if (options.sort === 'folder-first') {
          if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
          return a.name.localeCompare(b.name);
        }
        if (options.sort === 'file-first') {
          if (a.type !== b.type) return a.type === 'folder' ? 1 : -1;
          return a.name.localeCompare(b.name);
        }
        return 0;
      });
    }

    return result;
  }

  /* ============================================================
   * 输出文本风格
   * ============================================================ */
  function getConnectors(style) {
    if (style === 'ascii')    return { mid: '+-- ', last: '+-- ', indentMid: '|   ', indentLast: '    ' };
    if (style === 'markdown') return { mid: '- ',   last: '- ',   indentMid: '  ',   indentLast: '  ' };
    if (style === 'plain')    return { mid: '',     last: '',     indentMid: '  ',   indentLast: '  ' };
    return { mid: '├─ ', last: '└─ ', indentMid: '│  ', indentLast: '   ' };
  }

  function generateOutput(nodes, options, style) {
    if (style === 'json') return generateJSON(nodes, options);

    var connectors = getConnectors(style);
    var lines = [];

    function nodeText(node) {
      var name = node.name;
      if (node.type === 'folder' && options.trailingSlash) name += '/';
      var sizeStr = '';
      if (options.showSize && node.type === 'file' && node.size) {
        sizeStr = '  (' + formatSize(node.size) + ')';
      }
      var emoji = '';
      if (style === 'emoji') {
        emoji = node.type === 'folder' ? '📁 ' : '📄 ';
      }
      return emoji + name + sizeStr;
    }

    function render(list, prefix) {
      for (var i = 0; i < list.length; i++) {
        var node = list[i];
        var isLast = (i === list.length - 1);
        lines.push(prefix + (isLast ? connectors.last : connectors.mid) + nodeText(node));
        if (node.type === 'folder' && node.children && node.children.length) {
          render(node.children, prefix + (isLast ? connectors.indentLast : connectors.indentMid));
        }
      }
    }

    if (options.showRootName && options.rootName) {
      var rootLine = options.rootName;
      if (style === 'emoji') rootLine = '📁 ' + rootLine;
      if (options.trailingSlash && style !== 'markdown') rootLine += '/';
      lines.push(rootLine);
    }

    render(nodes, '');

    if (options.showStats) {
      var stats = computeStats(nodes);
      lines.push('');
      lines.push('📊 ' + stats.files + ' 文件 / ' + stats.folders + ' 文件夹');
      if (stats.size > 0) {
        lines.push('📦 总大小 ' + formatSize(stats.size));
      }
    }

    return lines.join('\n');
  }

  function computeStats(nodes) {
    var files = 0, folders = 0, size = 0;
    if (!nodes) return { files: files, folders: folders, size: size };
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.type === 'file') {
        files++;
        size += n.size || 0;
      } else {
        folders++;
        var s = computeStats(n.children || []);
        files += s.files;
        folders += s.folders;
        size += s.size;
      }
    }
    return { files: files, folders: folders, size: size };
  }

  function generateJSON(nodes, options) {
    function build(n) {
      if (n.type === 'file') {
        return { name: n.name, type: 'file', size: n.size || 0 };
      }
      return {
        name: n.name,
        type: 'folder',
        children: (n.children || []).map(build)
      };
    }
    var data = (nodes || []).map(build);
    if (options && options.showRootName && options.rootName) {
      data = [{ name: options.rootName, type: 'folder', children: data }];
    }
    return JSON.stringify(data, null, 2);
  }

  /* ============================================================
   * 生成 Mermaid 图代码
   * ============================================================ */
  var MAX_MM_NODES = 260;

  function generateMermaidCode(nodes, options) {
    var dir = mmDirEl.value || 'LR';
    var showEmoji = mmEmojiEl.checked;
    var showSize = mmSizeEl.checked;

    var lines = [];
    lines.push('graph ' + dir);

    var idCounter = 0;
    var truncated = false;

    function sanitizeLabel(str) {
      return String(str || '')
        .replace(/"/g, '&quot;')
        .replace(/\n/g, ' ')
        .replace(/[\[\]{}()]/g, function (ch) {
          return '&#x' + ch.charCodeAt(0).toString(16) + ';';
        });
    }

    function nodeLabel(node) {
      var prefix = '';
      if (showEmoji) {
        prefix = node.type === 'folder' ? '📁 ' : '📄 ';
      }
      var name = node.name;
      if (node.type === 'folder') name += '/';
      var sizeStr = '';
      if (showSize && node.type === 'file' && node.size) {
        sizeStr = ' (' + formatSize(node.size) + ')';
      }
      return prefix + name + sizeStr;
    }

    function walk(list, parentId) {
      if (!list || !list.length) return;
      for (var i = 0; i < list.length; i++) {
        if (idCounter >= MAX_MM_NODES) {
          truncated = true;
          return;
        }
        var node = list[i];
        var id = 'N' + (idCounter++);
        var label = sanitizeLabel(nodeLabel(node));
        if (node.type === 'folder') {
          lines.push('  ' + id + '["' + label + '"]');
          lines.push('  class ' + id + ' folderNode');
        } else {
          lines.push('  ' + id + '["' + label + '"]');
          lines.push('  class ' + id + ' fileNode');
        }
        if (parentId) {
          lines.push('  ' + parentId + ' --> ' + id);
        }
        if (node.type === 'folder' && node.children && node.children.length) {
          walk(node.children, id);
        }
        if (truncated) return;
      }
    }

    // 根节点
    var rootId = null;
    if (options.showRootName && options.rootName) {
      rootId = 'N' + (idCounter++);
      var rootLabel = sanitizeLabel((showEmoji ? '📁 ' : '') + options.rootName + '/');
      lines.push('  ' + rootId + '["' + rootLabel + '"]');
      lines.push('  class ' + rootId + ' rootNode');
    }

    walk(nodes, rootId);

    if (truncated) {
      var tid = 'NT';
      lines.push('  ' + tid + '["… 节点过多已截断"]');
      if (rootId) lines.push('  ' + rootId + ' -.-> ' + tid);
      else lines.push('  ' + tid);
      lines.push('  class ' + tid + ' fileNode');
    }

    // 样式
    lines.push('  classDef rootNode fill:#8a5a2b,stroke:#5a3a1b,color:#ffffff,stroke-width:2px;');
    lines.push('  classDef folderNode fill:#fef3c7,stroke:#d97706,color:#3d3226;');
    lines.push('  classDef fileNode fill:#ffffff,stroke:#cbd5e1,color:#1f2937;');

    state.mermaidCode = lines.join('\n');
    return state.mermaidCode;
  }

  /* ============================================================
   * 渲染 Mermaid 脑图（兼容 mermaid v8/v9/v10）
   * ============================================================ */
  var mmRendered = false;

  function renderMermaidView() {
    if (!state.filteredTree) {
      mmCanvas.innerHTML = '<div class="dt-mm-empty">暂无目录树，请先在输入区提供内容并点击生成</div>';
      mmInfo.textContent = '';
      return;
    }
    if (typeof window.mermaid === 'undefined') {
      mmCanvas.innerHTML = '<div class="dt-mm-error">⚠️ mermaid.min.js 未加载，请检查 js/libs/mermaid.min.js</div>';
      return;
    }

    var options = getOptions();
    var code = generateMermaidCode(state.filteredTree, options);
    mmCanvas.innerHTML = '<div class="dt-mm-empty">正在渲染脑图…</div>';

    try {
      var isDark = document.body.classList.contains('theme-dark');
      if (window.mermaid.initialize) {
        window.mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'loose',
          theme: isDark ? 'dark' : 'default',
          flowchart: { curve: 'basis', useMaxWidth: false }
        });
      }

      var uid = 'dt-mm-' + Date.now();

      if (typeof window.mermaid.render === 'function') {
        // v8/v9 可能 2 参数带回调，也可能是 Promise
        var maybePromise = window.mermaid.render(uid, code);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(function (res) {
            var svg = (typeof res === 'string') ? res : (res && res.svg ? res.svg : '');
            if (svg) {
              mmCanvas.innerHTML = svg;
              afterMermaidRendered();
            } else {
              mmCanvas.innerHTML = '<div class="dt-mm-error">Mermaid 渲染返回为空</div>';
            }
          }).catch(function (err) {
            mmCanvas.innerHTML = '<div class="dt-mm-error">⚠️ Mermaid 渲染失败：' + escapeHtml(err && err.message || err) + '</div>';
          });
        } else {
          // 老版本 v8 的 render 需要 container
          var tmp = document.createElement('div');
          tmp.id = uid;
          tmp.style.display = 'none';
          document.body.appendChild(tmp);
          var svgRes = window.mermaid.render(uid, code);
          if (typeof svgRes === 'string') {
            mmCanvas.innerHTML = svgRes;
            afterMermaidRendered();
          } else if (typeof window.mermaid.init === 'function') {
            mmCanvas.innerHTML = '<div class="mermaid" id="' + uid + '-box">' + escapeHtml(code) + '</div>';
            window.mermaid.init(undefined, document.getElementById(uid + '-box'));
            afterMermaidRendered();
          }
          if (tmp.parentNode) tmp.parentNode.removeChild(tmp);
        }
      } else if (typeof window.mermaid.init === 'function') {
        mmCanvas.innerHTML = '<div class="mermaid" id="' + uid + '-box">' + escapeHtml(code) + '</div>';
        window.mermaid.init(undefined, document.getElementById(uid + '-box'));
        afterMermaidRendered();
      } else {
        mmCanvas.innerHTML = '<div class="dt-mm-error">当前 mermaid.min.js 版本不支持渲染接口</div>';
      }
    } catch (err) {
      mmCanvas.innerHTML = '<div class="dt-mm-error">⚠️ Mermaid 初始化失败：' + escapeHtml(err && err.message || err) + '</div>';
    }
  }

  function afterMermaidRendered() {
    mmRendered = true;
    var svg = mmCanvas.querySelector('svg');
    if (!svg) return;

    // 修正样式：去掉 max-width 限制，保证缩放清晰
    svg.style.maxWidth = 'none';
    svg.style.height = 'auto';

    mmInfo.textContent = '已渲染 · 点击并拖拽可平移，右下/工具栏可缩放';
    applyMmTransform();
    setTimeout(fitMermaidView, 60);
  }

  function applyMmTransform() {
    mmCanvas.style.transform = 'translate(' + mmPan.x + 'px,' + mmPan.y + 'px) scale(' + mmZoom + ')';
    if (mmZoomLabel) mmZoomLabel.textContent = Math.round(mmZoom * 100) + '%';
  }

  function fitMermaidView() {
    var svg = mmCanvas.querySelector('svg');
    if (!svg) return;
    var rect = mmContainer.getBoundingClientRect();
    var svgRect = svg.getBoundingClientRect();
    // 先把当前缩放还原以获取原始尺寸
    var origW = svgRect.width / mmZoom || 600;
    var origH = svgRect.height / mmZoom || 400;
    if (!origW || !origH) return;

    var pad = 40;
    var scaleX = (rect.width - pad) / origW;
    var scaleY = (rect.height - pad) / origH;
    mmZoom = Math.max(0.2, Math.min(2.2, Math.min(scaleX, scaleY)));

    mmPan.x = (rect.width - origW * mmZoom) / 2;
    mmPan.y = (rect.height - origH * mmZoom) / 2;
    applyMmTransform();
  }

  /* 脑图拖拽平移 + 滚轮缩放 */
  (function bindMermaidPanZoom() {
    var dragging = false;
    var startX = 0, startY = 0, startPanX = 0, startPanY = 0;

    mmContainer.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      if (!mmCanvas.querySelector('svg')) return;
      dragging = true;
      mmContainer.classList.add('dragging');
      startX = e.clientX;
      startY = e.clientY;
      startPanX = mmPan.x;
      startPanY = mmPan.y;
    });

    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      mmPan.x = startPanX + (e.clientX - startX);
      mmPan.y = startPanY + (e.clientY - startY);
      applyMmTransform();
    });

    window.addEventListener('mouseup', function () {
      if (!dragging) return;
      dragging = false;
      mmContainer.classList.remove('dragging');
    });

    mmContainer.addEventListener('wheel', function (e) {
      if (!mmCanvas.querySelector('svg')) return;
      e.preventDefault();
      var rect = mmContainer.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;

      var oldZoom = mmZoom;
      var delta = e.deltaY < 0 ? 1.12 : 0.89;
      mmZoom = Math.max(0.15, Math.min(4, mmZoom * delta));

      // 以鼠标位置为缩放中心
      mmPan.x = mx - (mx - mmPan.x) * (mmZoom / oldZoom);
      mmPan.y = my - (my - mmPan.y) * (mmZoom / oldZoom);
      applyMmTransform();
    }, { passive: false });

    mmZoomIn.addEventListener('click', function () {
      mmZoom = Math.min(4, mmZoom * 1.2);
      applyMmTransform();
    });
    mmZoomOut.addEventListener('click', function () {
      mmZoom = Math.max(0.15, mmZoom / 1.2);
      applyMmTransform();
    });
  })();

  /* ============================================================
   * 读取所有选项
   * ============================================================ */
  function getOptions() {
    return {
      maxDepth:      parseInt(maxDepthEl.value, 10) || 0,
      hideHidden:    hideHiddenEl.checked,
      hideEmpty:     hideEmptyEl.checked,
      trailingSlash: trailingSlashEl.checked,
      showRootName:  showRootNameEl.checked,
      rootName:      (rootNameEl.value || '.').trim(),
      showSize:      showSizeEl.checked,
      showStats:     showStatsEl.checked,
      sort:          sortEl.value
    };
  }

  /* ============================================================
   * 主刷新流程
   * ============================================================ */
  function refresh() {
    var options = getOptions();
    var tree;

    if (state.source === 'folder' && state.folderTree) {
      tree = state.folderTree;
    } else {
      var text = inputEl.value;
      if (!text.trim()) {
        state.rawTree = null;
        state.filteredTree = null;
        state.output = '';
        outputEl.textContent = '';
        statsEl.textContent = '未生成';
        if (state.activeTab === 'mermaid') renderMermaidView();
        return;
      }
      var mode = parsePathRadio.checked ? 'path' : 'indent';
      tree = (mode === 'path') ? parsePaths(text) : parseIndent(text);
    }

    state.rawTree = tree;
    var filtered = filterTree(tree, options);
    state.filteredTree = filtered;
    state.output = generateOutput(filtered, options, styleEl.value);
    outputEl.textContent = state.output;

    var stats = computeStats(filtered);
    var txt = stats.files + ' 文件 / ' + stats.folders + ' 文件夹';
    if (stats.size > 0) txt += ' / ' + formatSize(stats.size);
    statsEl.textContent = txt;

    if (state.activeTab === 'mermaid') {
      renderMermaidView();
    }
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 150);
  }

  /* ============================================================
   * Tab 切换
   * ============================================================ */
  function switchTab(name) {
    state.activeTab = name;
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.dataset.pane === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
    if (name === 'mermaid') {
      // 第一次进入或数据变化时渲染
      if (!mmRendered || !mmCanvas.querySelector('svg')) {
        renderMermaidView();
      } else {
        setTimeout(fitMermaidView, 30);
      }
    }
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { switchTab(t.dataset.pane); });
  });

  /* ============================================================
   * 导出：ZIP 目录骨架
   * ============================================================ */
  function exportZip() {
    if (!state.filteredTree) { toast('请先生成目录树'); return; }
    if (typeof window.JSZip === 'undefined') {
      toast('jszip.min.js 未加载，无法导出 ZIP');
      return;
    }

    var zip = new JSZip();
    var options = getOptions();
    var placeholderMode = zipPlaceholderEl.value;
    var includeRoot = zipIncludeRootEl.checked;
    var rootName = options.rootName || 'dir-tree';
    rootName = rootName.replace(/[\\/:*?"<>|]/g, '_').trim() || 'dir-tree';

    var basePrefix = includeRoot ? rootName + '/' : '';
    var fileCount = 0, folderCount = 0;

    function addPlaceholderForFolder(folderObj, folderPath) {
      folderCount++;
      if (placeholderMode === 'gitkeep') {
        folderObj.file('.gitkeep', '');
      } else if (placeholderMode === 'txt') {
        folderObj.file('.keep', '');
      } else {
        // empty 模式：尝试写入目录条目
        zip.file(folderPath.replace(/\/?$/, '/'), null, { dir: true });
      }
    }

    function walk(list, parentFolder, parentPath) {
      if (!list || !list.length) return;
      for (var i = 0; i < list.length; i++) {
        var node = list[i];
        var safeName = String(node.name || 'unnamed').replace(/[\\/:*?"<>|]/g, '_');
        var fullPath = parentPath ? (parentPath + '/' + safeName) : safeName;

        if (node.type === 'folder') {
          var f = parentFolder.folder(safeName);
          if (!node.children || !node.children.length) {
            addPlaceholderForFolder(f, basePrefix + fullPath);
          } else {
            folderCount++;
            walk(node.children, f, fullPath);
          }
        } else {
          fileCount++;
          if (placeholderMode === 'txt') {
            parentFolder.file(safeName, '// placeholder for ' + fullPath + '\n');
          } else {
            parentFolder.file(safeName, '');
          }
        }
      }
    }

    var rootFolder = zip;
    if (includeRoot) {
      rootFolder = zip.folder(rootName);
    }
    if (!state.filteredTree.length) {
      rootFolder.file('.gitkeep', '');
    } else {
      walk(state.filteredTree, rootFolder, '');
    }

    toast('正在打包 ZIP...');
    zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }).then(function (blob) {
      if (typeof window.saveAs === 'function') {
        window.saveAs(blob, rootName + '-skeleton.zip');
      } else {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = rootName + '-skeleton.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      toast('已下载 ZIP（' + folderCount + ' 文件夹 / ' + fileCount + ' 文件）');
    }).catch(function (err) {
      toast('ZIP 生成失败：' + (err.message || err));
    });
  }

  /* ============================================================
   * 导出 CSV 清单
   * ============================================================ */
  function buildFlatRows(nodes, options) {
    var rows = [];
    function walk(list, depth, prefix) {
      if (!list) return;
      list.forEach(function (n) {
        var fullPath = prefix ? (prefix + '/' + n.name) : n.name;
        rows.push({
          level: depth,
          type: n.type === 'folder' ? '文件夹' : '文件',
          name: n.name,
          path: fullPath,
          size: n.type === 'file' ? (n.size || 0) : '',
          sizeHuman: n.type === 'file' ? formatSize(n.size || 0) : ''
        });
        if (n.type === 'folder' && n.children) {
          walk(n.children, depth + 1, fullPath);
        }
      });
    }
    if (options.showRootName && options.rootName) {
      rows.push({
        level: 0,
        type: '根目录',
        name: options.rootName,
        path: options.rootName,
        size: '',
        sizeHuman: ''
      });
      walk(nodes, 1, options.rootName);
    } else {
      walk(nodes, 0, '');
    }
    return rows;
  }

  function exportCSV() {
    if (!state.filteredTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var rows = buildFlatRows(state.filteredTree, options);
    if (!rows.length) { toast('没有可导出的数据'); return; }

    var csv = '';
    if (window.Papa && typeof window.Papa.unparse === 'function') {
      csv = window.Papa.unparse(rows, {
        columns: ['level', 'type', 'name', 'path', 'size', 'sizeHuman']
      });
    } else {
      // 兜底手写 CSV
      var header = ['level', 'type', 'name', 'path', 'size', 'sizeHuman'];
      var esc = function (s) {
        s = String(s == null ? '' : s);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      csv = header.join(',') + '\n' + rows.map(function (r) {
        return header.map(function (k) { return esc(r[k]); }).join(',');
      }).join('\n');
    }

    downloadFile(csv, 'dir-tree-list.csv', 'text/csv;charset=utf-8');
    toast('已导出 CSV（' + rows.length + ' 条）');
  }

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  inputEl.addEventListener('input', function () {
    if (state.source === 'folder') {
      state.source = 'input';
      state.folderTree = null;
    }
    mmRendered = false;
    scheduleRefresh();
  });

  inputEl.addEventListener('dragover', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = 'var(--theme-accent)';
  });
  inputEl.addEventListener('dragleave', function () {
    inputEl.style.borderColor = '';
  });
  inputEl.addEventListener('drop', function (e) {
    e.preventDefault();
    inputEl.style.borderColor = '';
    var files = e.dataTransfer.files;
    if (!files || !files.length) return;
    var f = files[0];
    if (!/\.(txt|csv|md|json)$/i.test(f.name)) { toast('请拖入 .txt / .csv / .md / .json 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      state.source = 'input';
      state.folderTree = null;
      mmRendered = false;
      refresh();
      toast('已载入 ' + f.name);
    };
    reader.readAsText(f);
  });

  btnFolder.addEventListener('click', function () { folderInput.click(); });
  folderInput.addEventListener('change', function () {
    if (!folderInput.files.length) return;
    var tree = buildFromFiles(folderInput.files);
    state.folderTree = tree;
    state.source = 'folder';
    mmRendered = false;

    var firstPath = folderInput.files[0].webkitRelativePath || '';
    var rootName = firstPath.split('/')[0] || 'root';
    rootNameEl.value = rootName;
    showRootNameEl.checked = true;

    refresh();
    switchTab('output');
    toast('已载入 ' + folderInput.files.length + ' 个文件');
    folderInput.value = '';
  });

  [parseIndentRadio, parsePathRadio, styleEl, sortEl, maxDepthEl,
   hideHiddenEl, hideEmptyEl, trailingSlashEl,
   showRootNameEl, showSizeEl, showStatsEl,
   mmDirEl, mmEmojiEl, mmSizeEl].forEach(function (el) {
    if (el) el.addEventListener('change', function () {
      mmRendered = false;
      refresh();
    });
  });
  rootNameEl.addEventListener('input', function () {
    mmRendered = false;
    scheduleRefresh();
  });

  btnGenerate.addEventListener('click', function () {
    mmRendered = false;
    refresh();
    switchTab('output');
    toast('已生成');
  });

  btnCopy.addEventListener('click', function () {
    if (!state.output) { toast('还没有可复制的输出'); return; }
    copyText(state.output);
  });

  btnDownloadTxt.addEventListener('click', function () {
    if (!state.output) { toast('还没有可下载的输出'); return; }
    downloadFile(state.output, 'dir-tree.txt', 'text/plain;charset=utf-8');
    toast('已下载 dir-tree.txt');
  });

  btnDownloadJson.addEventListener('click', function () {
    if (!state.rawTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var filtered = filterTree(state.rawTree, options);
    var json = generateJSON(filtered, options);
    downloadFile(json, 'dir-tree.json', 'application/json;charset=utf-8');
    toast('已下载 dir-tree.json');
  });

  btnDownloadZip.addEventListener('click', exportZip);
  btnDownloadCsv.addEventListener('click', exportCSV);

  btnCopyMd.addEventListener('click', function () {
    if (!state.rawTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var filtered = filterTree(state.rawTree, options);
    var md = generateOutput(filtered, options, 'markdown');
    copyText(md);
    toast('已复制 Markdown 格式');
  });

  btnCopyMermaid.addEventListener('click', function () {
    if (!state.filteredTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var code = generateMermaidCode(state.filteredTree, options);
    copyText(code);
  });

  mmRefresh.addEventListener('click', function () {
    mmRendered = false;
    refresh();
    renderMermaidView();
    toast('已重新渲染脑图');
  });

  mmFit.addEventListener('click', function () {
    fitMermaidView();
    toast('已适应窗口');
  });

  btnSample.addEventListener('click', function () {
    if (parsePathRadio.checked) {
      inputEl.value = [
        'myproject/src/index.js',
        'myproject/src/utils/helper.js',
        'myproject/src/utils/format.js',
        'myproject/README.md',
        'myproject/package.json',
        'myproject/.gitignore'
      ].join('\n');
    } else {
      inputEl.value = [
        'myproject',
        '  src',
        '    index.js',
        '    utils',
        '      helper.js',
        '      format.js',
        '  README.md',
        '  package.json',
        '  .gitignore'
      ].join('\n');
    }
    state.source = 'input';
    state.folderTree = null;
    mmRendered = false;
    refresh();
    switchTab('input');
    toast('已填入示例');
  });

  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    state.source = 'input';
    state.folderTree = null;
    state.rawTree = null;
    state.filteredTree = null;
    state.output = '';
    outputEl.textContent = '';
    statsEl.textContent = '未生成';
    mmRendered = false;
    mmCanvas.innerHTML = '<div class="dt-mm-empty">点击上方“🔄 重新渲染”生成目录脑图</div>';
    switchTab('input');
    toast('已清空');
  });

  function downloadFile(content, filename, mime) {
    var blob = (content instanceof Blob) ? content : new Blob([content], { type: mime });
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
    URL.revokeObjectURL(url);
  }

  /* 主题切换时重绘脑图 */
  new MutationObserver(function () {
    if (state.activeTab === 'mermaid' && state.filteredTree) {
      mmRendered = false;
      renderMermaidView();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnGenerate.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDownloadTxt.click();
    }
  });

  /* 初始化 */
  refresh();
})();
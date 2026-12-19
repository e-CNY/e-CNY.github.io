/* js/dir-tree.js —— 目录树生成工具 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var inputEl         = $('dt-input');
  var outputEl        = $('dt-output');
  var toastEl         = $('dt-toast');
  var statsEl         = $('dt-stats');

  var parseIndentRadio = $('dt-parse-indent');
  var parsePathRadio   = $('dt-parse-path');

  var styleEl         = $('dt-style');
  var sortEl          = $('dt-sort');
  var maxDepthEl      = $('dt-max-depth');
  var showRootNameEl  = $('dt-show-root-name');
  var rootNameEl      = $('dt-root-name');
  var hideHiddenEl    = $('dt-hide-hidden');
  var hideEmptyEl     = $('dt-hide-empty');
  var trailingSlashEl = $('dt-trailing-slash');
  var showSizeEl      = $('dt-show-size');
  var showStatsEl     = $('dt-show-stats');

  var btnGenerate     = $('dt-generate');
  var btnCopy         = $('dt-copy');
  var btnDownloadTxt  = $('dt-download-txt');
  var btnDownloadJson = $('dt-download-json');
  var btnCopyMd       = $('dt-copy-md');
  var btnSample       = $('dt-sample');
  var btnClear        = $('dt-clear');
  var btnFolder       = $('dt-folder-btn');
  var folderInput     = $('dt-folder-input');

  var tabs  = Array.prototype.slice.call(document.querySelectorAll('.dt-tab'));
  var panes = {
    input:  $('dt-pane-input'),
    output: $('dt-pane-output')
  };

  /* ---------- 状态 ---------- */
  var state = {
    source: 'input',       // 'input' | 'folder'
    folderTree: null,      // 从文件列表构建的原始树
    rawTree: null,         // 当前解析的原始树（未过滤）
    output: '',
    outputStyle: 'standard'
  };

  var refreshTimer = null;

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

      // 判断是否有子节点（下一行缩进更深）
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
      var line = lines[i].trim();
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
        // 达到最大深度：文件夹截断为叶子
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

    // 排序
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
   * 输出：连接符 & 各种风格
   * ============================================================ */
  function getConnectors(style) {
    if (style === 'ascii')    return { mid: '+-- ', last: '+-- ', indentMid: '|   ', indentLast: '    ' };
    if (style === 'markdown') return { mid: '- ',   last: '- ',   indentMid: '  ',   indentLast: '  ' };
    if (style === 'plain')    return { mid: '',     last: '',     indentMid: '  ',   indentLast: '  ' };
    /* standard + emoji 都用树形 */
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

    // 根目录行
    if (options.showRootName && options.rootName) {
      var rootLine = options.rootName;
      if (style === 'emoji') rootLine = '📁 ' + rootLine;
      if (options.trailingSlash && style !== 'markdown') rootLine += '/';
      lines.push(rootLine);
    }

    render(nodes, '');

    // 统计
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
   * 读取所有选项
   * ============================================================ */
  function getOptions() {
    return {
      maxDepth:     parseInt(maxDepthEl.value, 10) || 0,
      hideHidden:   hideHiddenEl.checked,
      hideEmpty:    hideEmptyEl.checked,
      trailingSlash: trailingSlashEl.checked,
      showRootName: showRootNameEl.checked,
      rootName:     (rootNameEl.value || '.').trim(),
      showSize:     showSizeEl.checked,
      showStats:    showStatsEl.checked,
      sort:         sortEl.value
    };
  }

  /* ============================================================
   * 主流程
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
        state.output = '';
        outputEl.textContent = '';
        statsEl.textContent = '未生成';
        return;
      }
      var mode = parsePathRadio.checked ? 'path' : 'indent';
      tree = (mode === 'path') ? parsePaths(text) : parseIndent(text);
    }

    state.rawTree = tree;
    var filtered = filterTree(tree, options);
    state.output = generateOutput(filtered, options, styleEl.value);
    state.outputStyle = styleEl.value;
    outputEl.textContent = state.output;

    // 更新统计
    var stats = computeStats(filtered);
    var txt = stats.files + ' 文件 / ' + stats.folders + ' 文件夹';
    if (stats.size > 0) txt += ' / ' + formatSize(stats.size);
    statsEl.textContent = txt;
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 150);
  }

  /* ============================================================
   * Tab 切换
   * ============================================================ */
  function switchTab(name) {
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.dataset.pane === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { switchTab(t.dataset.pane); });
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  // 输入框修改
  inputEl.addEventListener('input', function () {
    if (state.source === 'folder') {
      state.source = 'input';
      state.folderTree = null;
    }
    scheduleRefresh();
  });

  // 输入框拖入 .txt 文件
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
    if (!/\.txt$/i.test(f.name)) { toast('请拖入 .txt 文件'); return; }
    var reader = new FileReader();
    reader.onload = function (ev) {
      inputEl.value = ev.target.result;
      state.source = 'input';
      state.folderTree = null;
      refresh();
      toast('已载入 ' + f.name);
    };
    reader.readAsText(f);
  });

  // 选择文件夹
  btnFolder.addEventListener('click', function () {
    folderInput.click();
  });
  folderInput.addEventListener('change', function () {
    if (!folderInput.files.length) return;
    var tree = buildFromFiles(folderInput.files);
    state.folderTree = tree;
    state.source = 'folder';

    var firstPath = folderInput.files[0].webkitRelativePath || '';
    var rootName = firstPath.split('/')[0] || 'root';
    rootNameEl.value = rootName;
    showRootNameEl.checked = true;

    refresh();
    switchTab('output');
    toast('已载入 ' + folderInput.files.length + ' 个文件');
    folderInput.value = '';
  });

  // 所有选项变更 → 刷新
  [parseIndentRadio, parsePathRadio, styleEl, sortEl, maxDepthEl,
   hideHiddenEl, hideEmptyEl, trailingSlashEl,
   showRootNameEl, showSizeEl, showStatsEl].forEach(function (el) {
    if (el) el.addEventListener('change', refresh);
  });
  rootNameEl.addEventListener('input', scheduleRefresh);

  // 生成按钮
  btnGenerate.addEventListener('click', function () {
    refresh();
    switchTab('output');
    toast('已生成');
  });

  // 复制
  btnCopy.addEventListener('click', function () {
    if (!state.output) { toast('还没有可复制的输出'); return; }
    copyText(state.output);
  });

  // 下载 .txt
  btnDownloadTxt.addEventListener('click', function () {
    if (!state.output) { toast('还没有可下载的输出'); return; }
    downloadFile(state.output, 'dir-tree.txt', 'text/plain;charset=utf-8');
    toast('已下载 dir-tree.txt');
  });

  // 下载 .json
  btnDownloadJson.addEventListener('click', function () {
    if (!state.rawTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var filtered = filterTree(state.rawTree, options);
    var json = generateJSON(filtered, options);
    downloadFile(json, 'dir-tree.json', 'application/json;charset=utf-8');
    toast('已下载 dir-tree.json');
  });

  // 复制 Markdown
  btnCopyMd.addEventListener('click', function () {
    if (!state.rawTree) { toast('请先生成目录树'); return; }
    var options = getOptions();
    var filtered = filterTree(state.rawTree, options);
    var md = generateOutput(filtered, options, 'markdown');
    copyText(md);
    toast('已复制 Markdown 格式');
  });

  // 示例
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
    refresh();
    switchTab('input');
    toast('已填入示例');
  });

  // 清空
  btnClear.addEventListener('click', function () {
    inputEl.value = '';
    state.source = 'input';
    state.folderTree = null;
    state.rawTree = null;
    state.output = '';
    outputEl.textContent = '';
    statsEl.textContent = '未生成';
    switchTab('input');
    toast('已清空');
  });

  // 下载辅助
  function downloadFile(content, filename, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // 快捷键
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnGenerate.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      btnDownloadTxt.click();
    }
  });

  /* ---------- 初始化 ---------- */
  refresh();
})();
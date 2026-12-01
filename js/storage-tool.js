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

  function formatSize(bytes) {
    if (bytes === 0) return '0 B';
    var k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ================= DOM 元素 =================
  var tbody = document.getElementById('st-tbody');
  var emptyMsg = document.getElementById('st-empty');
  var tabs = document.querySelectorAll('.st-tab');
  var searchInput = document.getElementById('st-search');
  
  var statType = document.getElementById('st-stat-type');
  var statCount = document.getElementById('st-stat-count');
  var statSize = document.getElementById('st-stat-size');

  var editModal = document.getElementById('edit-modal');
  var confirmModal = document.getElementById('confirm-modal');
  
  var cookieOptions = document.getElementById('cookie-options');
  var modalExpires = document.getElementById('modal-expires');
  var modalPath = document.getElementById('modal-path');

  var currentType = 'local'; // 'local', 'session', 'cookie'
  var isEditing = false;
  var currentEditKey = '';

  // ================= Cookie 兼容底层 (若未加载 js-cookie) =================
  function getAllCookies() {
    if (typeof Cookies !== 'undefined') {
      return Cookies.get(); // 返回对象 { key: value }
    }
    // 原生降级
    var cookies = {};
    if (document.cookie) {
      document.cookie.split('; ').forEach(function(item) {
        var parts = item.split('=');
        var key = parts.shift();
        cookies[key] = decodeURIComponent(parts.join('='));
      });
    }
    return cookies;
  }

  // ================= 核心逻辑 =================
  function getStorage() {
    if (currentType === 'local') return localStorage;
    if (currentType === 'session') return sessionStorage;
    return null; // cookie 特殊处理
  }

  // Tab 切换
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
      
      var target = tab.dataset.target;
      if (target === 'panel-local') currentType = 'local';
      else if (target === 'panel-session') currentType = 'session';
      else currentType = 'cookie';

      statType.textContent = currentType === 'local' ? 'LocalStorage' : (currentType === 'session' ? 'SessionStorage' : 'Cookie');
      searchInput.value = '';
      renderTable();
    });
  });

  // 渲染表格
  function renderTable() {
    var query = searchInput.value.trim().toLowerCase();
    var html = '';
    var count = 0;
    var totalSize = 0;

    if (currentType === 'cookie') {
      var cookies = getAllCookies();
      var keys = Object.keys(cookies);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var val = cookies[key];
        
        totalSize += key.length + val.length;
        
        if (query && key.toLowerCase().indexOf(query) === -1 && val.toLowerCase().indexOf(query) === -1) continue;
        count++;
        html += createRowHtml(key, val);
      }
      statCount.textContent = keys.length;
    } else {
      var storage = getStorage();
      for (var i = 0; i < storage.length; i++) {
        var key = storage.key(i);
        var val = storage.getItem(key);
        
        totalSize += key.length + val.length;
        
        if (query && key.toLowerCase().indexOf(query) === -1 && val.toLowerCase().indexOf(query) === -1) continue;
        count++;
        html += createRowHtml(key, val);
      }
      statCount.textContent = storage.length;
    }

    tbody.innerHTML = html;
    statSize.textContent = formatSize(totalSize * 2); // 粗略估算 UTF-16 占2字节

    if (count === 0) {
      emptyMsg.style.display = 'flex';
      if (query) {
        emptyMsg.innerHTML = '<div style="font-size:2rem; margin-bottom:10px;">🔍</div>没有找到匹配的记录';
      } else {
        emptyMsg.innerHTML = '<div style="font-size:2rem; margin-bottom:10px;">📭</div>当前存储为空';
      }
    } else {
      emptyMsg.style.display = 'none';
    }
  }

  function createRowHtml(key, val) {
    var isJson = false;
    var displayVal = val;
    try {
      if (val.trim().startsWith('{') || val.trim().startsWith('[')) {
        var parsed = JSON.parse(val);
        displayVal = JSON.stringify(parsed);
        isJson = true;
      }
    } catch(e) {}
    
    if (displayVal.length > 150) displayVal = displayVal.slice(0, 150) + '...';

    var row = '<tr>';
    row += '<td style="font-weight:bold; color:#8a5a2b;">' + escapeHtml(key) + '</td>';
    row += '<td>' + (isJson ? '<span class="st-badge json">JSON</span>' : '') + '<div class="st-val-preview">' + escapeHtml(displayVal) + '</div></td>';
    row += '<td style="text-align: center; white-space: nowrap;">';
    row += '<button class="st-btn-sm edit" data-key="' + escapeHtml(key) + '">编辑</button> ';
    row += '<button class="st-btn-sm del" data-key="' + escapeHtml(key) + '">删除</button>';
    row += '</td>';
    row += '</tr>';
    return row;
  }

  // 搜索监听
  searchInput.addEventListener('input', renderTable);

  // ================= 新增与编辑 =================
  var modalTitle = document.getElementById('modal-title');
  var modalKey = document.getElementById('modal-key');
  var modalValue = document.getElementById('modal-value');
  var jsonHint = document.getElementById('json-hint');
  var jsonError = document.getElementById('json-error');

  modalValue.addEventListener('input', function() {
    var val = this.value.trim();
    if (!val) {
      jsonHint.style.display = 'none'; jsonError.style.display = 'none'; return;
    }
    if (val.startsWith('{') || val.startsWith('[')) {
      try {
        JSON.parse(val); jsonHint.style.display = 'block'; jsonError.style.display = 'none';
      } catch(e) {
        jsonHint.style.display = 'none'; jsonError.style.display = 'block';
      }
    } else {
      jsonHint.style.display = 'none'; jsonError.style.display = 'none';
    }
  });

  window.openModal = function(isEdit, key, val) {
    isEditing = isEdit;
    currentEditKey = key || '';
    
    modalTitle.textContent = isEdit ? '编辑键值对' : '新增键值对';
    modalKey.value = key || '';
    modalKey.disabled = isEdit; 
    modalValue.value = val || '';
    
    if (currentType === 'cookie') {
      cookieOptions.style.display = 'flex';
      if (isEdit) {
        modalExpires.placeholder = '需重填';
        modalPath.placeholder = '默认 /';
      } else {
        modalExpires.value = '';
        modalPath.value = '/';
      }
    } else {
      cookieOptions.style.display = 'none';
    }

    if (val) {
      try {
        if (val.trim().startsWith('{') || val.trim().startsWith('[')) {
          modalValue.value = JSON.stringify(JSON.parse(val), null, 2);
        }
      } catch(e) {}
    }

    modalValue.dispatchEvent(new Event('input'));
    editModal.style.display = 'flex';
    if (!isEdit) modalKey.focus();
    else modalValue.focus();
  };

  window.closeModal = function() { editModal.style.display = 'none'; };

  document.getElementById('btn-add').addEventListener('click', function() {
    openModal(false, '', '');
  });

  document.getElementById('modal-save').addEventListener('click', function() {
    var key = modalKey.value.trim();
    var val = modalValue.value;
    
    if (!key) return showToast('键名不能为空', true);
    
    try {
      if (currentType === 'cookie') {
        if (typeof Cookies === 'undefined') throw new Error('js-cookie 库未加载，无法安全写入 Cookie');
        
        var exp = parseInt(modalExpires.value, 10);
        var path = modalPath.value.trim() || '/';
        var opts = { path: path };
        if (!isNaN(exp) && exp > 0) opts.expires = exp;

        Cookies.set(key, val, opts);
      } else {
        if (!isEditing && getStorage().getItem(key) !== null) {
          if (!confirm('键名 "' + key + '" 已存在，是否覆盖？')) return;
        }
        getStorage().setItem(key, val);
      }
      
      closeModal();
      renderTable();
      showToast(isEditing ? '修改成功' : '添加成功');
    } catch(e) {
      showToast('保存失败：' + e.message, true);
    }
  });

  // ================= 删除与清空 =================
  var confirmTitle = document.getElementById('confirm-title');
  var confirmDesc = document.getElementById('confirm-desc');
  var confirmYes = document.getElementById('confirm-yes');
  var confirmAction = null;

  window.showConfirm = function(title, desc, onYes) {
    confirmTitle.textContent = title;
    confirmDesc.textContent = desc;
    confirmAction = onYes;
    confirmModal.style.display = 'flex';
  };

  window.closeConfirm = function() {
    confirmModal.style.display = 'none';
    confirmAction = null;
  };

  confirmYes.addEventListener('click', function() {
    if (confirmAction) confirmAction();
    closeConfirm();
  });

  tbody.addEventListener('click', function (e) {
    if (e.target.classList.contains('edit')) {
      var key = e.target.dataset.key;
      var currentVal = '';
      if (currentType === 'cookie') currentVal = getAllCookies()[key] || '';
      else currentVal = getStorage().getItem(key) || '';
      openModal(true, key, currentVal);
    } 
    else if (e.target.classList.contains('del')) {
      var key = e.target.dataset.key;
      showConfirm('删除确认', '确定要删除键 "' + key + '" 吗？此操作不可逆。', function() {
        if (currentType === 'cookie') {
          if (typeof Cookies !== 'undefined') Cookies.remove(key, { path: '/' });
          else document.cookie = key + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        } else {
          getStorage().removeItem(key);
        }
        renderTable();
        showToast('已删除');
      });
    }
  });

  document.getElementById('btn-clear').addEventListener('click', function () {
    var isEmpty = currentType === 'cookie' ? Object.keys(getAllCookies()).length === 0 : getStorage().length === 0;
    if (isEmpty) return showToast('当前存储已经是空的了', true);
    
    showConfirm('清空存储', '⚠️ 警告：确定要清空所有的 ' + statType.textContent + ' 吗？此操作不可逆！', function() {
      if (currentType === 'cookie') {
        var cookies = getAllCookies();
        for (var key in cookies) {
          if (typeof Cookies !== 'undefined') Cookies.remove(key, { path: '/' });
          else document.cookie = key + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        }
      } else {
        getStorage().clear();
      }
      renderTable();
      showToast('已清空当前存储');
    });
  });

  // ================= 导入导出 =================
  document.getElementById('btn-export').addEventListener('click', function() {
    var data = {};
    
    if (currentType === 'cookie') {
      data = getAllCookies();
      if (Object.keys(data).length === 0) return showToast('当前存储为空，没有可导出的内容', true);
    } else {
      var storage = getStorage();
      if (storage.length === 0) return showToast('当前存储为空，没有可导出的内容', true);
      for (var i = 0; i < storage.length; i++) {
        var key = storage.key(i);
        data[key] = storage.getItem(key);
      }
    }
    
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = currentType + '_backup_' + Date.now() + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    showToast('备份文件已导出');
  });

  var importFile = document.getElementById('import-file');
  document.getElementById('btn-import').addEventListener('click', function() {
    importFile.click();
  });

  importFile.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      try {
        var data = JSON.parse(evt.target.result);
        if (typeof data !== 'object' || data === null) throw new Error('不是有效的对象格式');
        
        var count = 0;
        for (var key in data) {
          if (Object.prototype.hasOwnProperty.call(data, key)) {
            var val = typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]);
            if (currentType === 'cookie') {
              if (typeof Cookies !== 'undefined') Cookies.set(key, val, { path: '/' });
            } else {
              getStorage().setItem(key, val);
            }
            count++;
          }
        }
        renderTable();
        showToast('成功导入 ' + count + ' 条数据');
      } catch(err) {
        showToast('导入失败，请检查文件格式', true);
      }
    };
    reader.readAsText(file);
    this.value = '';
  });

  document.getElementById('btn-refresh').addEventListener('click', function() {
    renderTable();
    showToast('列表已刷新');
  });

  // 初始化
  renderTable();

})();
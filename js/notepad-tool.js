/* js/notepad-tool.js - 安全增强 & 功能扩展版 */
(function () {
  'use strict';

  var STORAGE_KEY = 'secure_notepad_v3'; // 升级数据结构
  var THEME_KEY = 'secure_notepad_theme_v1';
  var SENTINEL_TEXT = 'SENTINEL_OK_V2';
  var PBKDF2_ITERATIONS = 10000;
  var AUTOSAVE_DELAY = 2000;

  var state = {
    masterKey: null,
    password: '',
    salt: '',
    notes: [],
    trash: [],
    activeId: null,
    activeTab: 'notes', // notes | trash
    activeTag: null,
    settings: { autoSave: true, autoLockMin: 30, theme: 'light' },
    dirty: false,
    viewMode: 'edit'
  };

  var autoSaveTimer = null;
  var autoLockTimer = null;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  var els = {};
  function cacheEls() {
    els.mainLayout = $('np-main-layout');
    els.lock = $('np-lock');
    els.lockTitle = $('np-lock-title');
    els.lockSubtitle = $('np-lock-subtitle');
    els.password = $('np-password');
    els.btnPwdToggle = $('btn-pwd-toggle');
    els.strengthBar = $('np-strength-bar');
    els.strengthFill = $('np-strength-fill');
    els.strengthText = $('np-strength-text');
    els.btnUnlock = $('btn-unlock');

    els.app = $('np-app');
    els.topbarTitle = $('np-topbar-title');
    els.sidebar = $('np-sidebar');
    els.sidebarTabs = document.querySelectorAll('.np-sidebar-tab');
    els.btnSidebarToggle = $('btn-sidebar-toggle');
    els.search = $('np-search');
    els.tagsCloud = $('np-tags-cloud');
    els.noteList = $('np-note-list');
    els.noteCount = $('np-note-count');
    els.btnNewNote = $('btn-new-note');

    els.empty = $('np-empty');
    els.editor = $('np-editor');
    els.mdToolbar = $('np-md-toolbar');
    els.noteTitle = $('np-note-title');
    els.content = $('np-content');
    els.preview = $('np-preview');
    els.toc = $('np-toc');
    els.status = $('np-status');
    els.stats = $('np-stats');
    els.btnViewToggle = $('btn-view-toggle');
    els.btnCopyNote = $('btn-copy-note');
    els.btnExportNote = $('btn-export-note');
    els.btnSaveNote = $('btn-save-note');
    els.btnLock = $('btn-lock');
    els.btnTheme = $('btn-theme');
    els.btnSettings = $('btn-settings');

    els.settingsBackdrop = $('np-settings-backdrop');
    els.settingsDrawer = $('np-settings-drawer');
    els.btnSettingsClose = $('btn-settings-close');
    els.setAutoSave = $('set-autosave');
    els.setAutoLock = $('set-autolock');
    els.btnChangePwd = $('btn-change-pwd');
    els.btnExportAll = $('btn-export-all');
    els.btnImportBackup = $('btn-import-backup');
    els.importFile = $('np-import-file');
    els.btnClearAll = $('btn-clear-all');

    els.chpwdModal = $('np-chpwd-modal');
    els.chpwdOld = $('chpwd-old');
    els.chpwdNew = $('chpwd-new');
    els.chpwdConfirm = $('chpwd-confirm');
    els.chpwdCancel = $('chpwd-cancel');
    els.chpwdConfirmBtn = $('chpwd-confirm-btn');

    els.toast = $('np-toast');
  }

  function showToast(msg) {
    if (!els.toast) { console.log('[Toast]', msg); return; }
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 2200);
  }

  function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatDate(ts) {
    var d = new Date(ts);
    var now = new Date();
    if (d.toDateString() === now.toDateString()) return '今天 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    var diff = (now - d) / (1000 * 60 * 60 * 24);
    if (diff < 7) { var days = ['日', '一', '二', '三', '四', '五', '六']; return '周' + days[d.getDay()]; }
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  /* ================= 存取 / 加密 ================= */
  function readStorage() {
    try { var raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('secure_notepad_v2'); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function writeStorage(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
    catch (e) { showToast('❌ 保存失败：' + e.message); return false; }
  }
  function loadSettings() {
    try {
      var raw = localStorage.getItem(THEME_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (typeof s.autoSave === 'boolean') state.settings.autoSave = s.autoSave;
        if (typeof s.autoLockMin === 'number') state.settings.autoLockMin = s.autoLockMin;
        if (s.theme === 'dark' || s.theme === 'light') state.settings.theme = s.theme;
      }
    } catch (e) {}
  }
  function saveSettings() { try { localStorage.setItem(THEME_KEY, JSON.stringify(state.settings)); } catch (e) {} }

  function checkCryptoReady() {
    if (typeof CryptoJS === 'undefined') return { ok: false, msg: 'crypto-js.min.js 未加载' };
    if (typeof DOMPurify === 'undefined') return { ok: false, msg: 'purify.min.js (DOMPurify) 未加载' };
    // 简化的检查
    if (!CryptoJS.PBKDF2 || !CryptoJS.AES) return { ok: false, msg: 'CryptoJS 模块不全' };
    return { ok: true, msg: '' };
  }

  function deriveKey(password, saltHex) {
    var salt = CryptoJS.enc.Hex.parse(saltHex);
    var key = CryptoJS.PBKDF2(password, salt, { keySize: 256 / 32, iterations: PBKDF2_ITERATIONS });
    if (!key || !key.words || key.sigBytes <= 0) throw new Error('PBKDF2 密钥派生失败');
    return key;
  }
  function encryptText(plaintext, key) {
    if (!key || !key.words || key.sigBytes <= 0) throw new Error('加密密钥无效');
    var iv = CryptoJS.lib.WordArray.random(16);
    var encrypted = CryptoJS.AES.encrypt(plaintext, key, { iv: iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }).toString();
    return iv.toString() + ':' + encrypted;
  }
  function decryptText(ciphertext, key) {
    if (!key || !key.words || key.sigBytes <= 0 || !ciphertext) return '';
    var parts = ciphertext.split(':');
    if (parts.length !== 2) return '';
    try {
      var iv = CryptoJS.enc.Hex.parse(parts[0]);
      var bytes = CryptoJS.AES.decrypt(parts[1], key, { iv: iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (e) { return ''; }
  }
  function generateSalt() { return CryptoJS.lib.WordArray.random(16).toString(); }

  /* ================= 解锁 ================= */
  function updatePasswordStrength() {
    var pwd = els.password.value;
    if (!pwd) { els.strengthBar.hidden = true; els.strengthText.hidden = true; return; }
    els.strengthBar.hidden = false; els.strengthText.hidden = false;
    var score = 0;
    if (pwd.length >= 6) score++;
    if (pwd.length >= 10) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;
    var levels = [
      { pct: 20, color: '#e57373', text: '很弱' }, { pct: 40, color: '#ffb74d', text: '较弱' },
      { pct: 60, color: '#ffd54f', text: '中等' }, { pct: 80, color: '#aed581', text: '较强' },
      { pct: 100, color: '#66bb6a', text: '很强' }
    ];
    var level = levels[Math.min(score, 4)];
    els.strengthFill.style.width = level.pct + '%';
    els.strengthFill.style.background = level.color;
    els.strengthText.textContent = level.text;
    els.strengthText.style.color = level.color;
  }

  function tryUnlock() {
    var chk = checkCryptoReady();
    if (!chk.ok) { alert('加密库不可用：' + chk.msg); return; }

    var pwd = els.password.value;
    if (!pwd) { showToast('请输入密码'); return; }

    var data = readStorage();

    if (!data) { // 首次创建
      if (pwd.length < 6) { showToast('首次创建密码至少 6 位'); return; }
      try {
        var salt = generateSalt();
        var key = deriveKey(pwd, salt);
        var sentinel = encryptText(SENTINEL_TEXT, key);
        var firstId = genId();
        var firstNote = { id: firstId, title: '', content: '', updatedAt: Date.now(), tags: [] };
        var newData = {
          version: 3, salt: salt, sentinel: sentinel,
          notes: [{ id: firstNote.id, title: encryptText('', key), content: encryptText('', key), updatedAt: firstNote.updatedAt, tags: [] }],
          trash: [],
          createdAt: Date.now()
        };
        if (!writeStorage(newData)) return;
        state.password = pwd; state.masterKey = key; state.salt = salt;
        state.notes = [firstNote]; state.trash = []; state.activeId = firstNote.id;
        enterApp(); showToast('✅ 已创建加密记事本');
        setTimeout(function () { els.noteTitle.focus(); }, 200);
      } catch (e) { alert('创建失败：' + e.message); }
      return;
    }

    // 解锁
    try {
      var key2 = deriveKey(pwd, data.salt);
      if (decryptText(data.sentinel, key2) !== SENTINEL_TEXT) {
        showToast('❌ 密码错误'); els.password.value = ''; els.password.focus(); return;
      }

      var notes = [], trash = [];
      (data.notes || []).forEach(function (n) {
        notes.push({
          id: n.id, title: decryptText(n.title, key2), content: decryptText(n.content, key2),
          updatedAt: n.updatedAt || Date.now(), tags: n.tags || []
        });
      });
      (data.trash || []).forEach(function (n) {
        trash.push({
          id: n.id, title: decryptText(n.title, key2), content: decryptText(n.content, key2),
          updatedAt: n.updatedAt || Date.now(), deletedAt: n.deletedAt || Date.now(), tags: n.tags || []
        });
      });

      if (notes.length === 0) notes.push({ id: genId(), title: '', content: '', updatedAt: Date.now(), tags: [] });

      state.password = pwd; state.masterKey = key2; state.salt = data.salt;
      state.notes = notes; state.trash = trash; state.activeId = notes[0].id;

      if ((data.notes || []).length === 0) saveAllToStorage();
      enterApp(); showToast('✅ 已解锁');
    } catch (e) { showToast('❌ 解锁失败：' + e.message); }
  }

  function enterApp() {
    els.lock.hidden = true; els.app.hidden = false;
    els.password.value = ''; els.strengthBar.hidden = true; els.strengthText.hidden = true;
    try {
      renderNoteList();
      renderTags();
      if (state.activeId) loadNote(state.activeId);
      else { els.empty.hidden = false; els.editor.hidden = true; }
      applyTheme(); startAutoLockTimer(); updateSettingsUI();
    } catch (e) { showToast('进入应用出错：' + e.message); }
  }

  function lockApp(silent) {
    try { if (state.dirty && state.activeId) saveCurrentNote(true); } catch (e) {}
    state.password = ''; state.masterKey = null; state.notes = []; state.trash = []; state.activeId = null; state.dirty = false;
    clearTimeout(autoSaveTimer); clearTimeout(autoLockTimer);
    els.app.hidden = true; els.lock.hidden = false;
    els.lockTitle.textContent = '解锁记事本';
    var data = readStorage();
    if (data && data.notes && data.notes.length > 0) els.lockSubtitle.textContent = '已加密存储 ' + data.notes.length + ' 条笔记';
    else els.lockSubtitle.textContent = '';
    if (!silent) showToast('🔒 已锁定');
    setTimeout(function () { els.password.focus(); }, 100);
  }

  /* ================= 渲染列表 & 标签 ================= */
  function renderNoteList() {
    if (!els.noteList) return;
    var search = (els.search.value || '').trim().toLowerCase();
    var isTrash = state.activeTab === 'trash';
    var list = isTrash ? state.trash : state.notes;

    var filtered = list.slice().sort(function (a, b) { return (b.updatedAt || b.deletedAt) - (a.updatedAt || a.deletedAt); });

    if (state.activeTag) {
      filtered = filtered.filter(function(n) { return n.tags && n.tags.indexOf(state.activeTag) > -1; });
    }

    if (search) {
      filtered = filtered.filter(function (n) {
        var matchTitle = (n.title || '').toLowerCase().indexOf(search) >= 0;
        var matchContent = (n.content || '').toLowerCase().indexOf(search) >= 0;
        var matchTag = (n.tags || []).some(function(t) { return t.toLowerCase().indexOf(search) >= 0; });
        return matchTitle || matchContent || matchTag;
      });
    }

    els.noteCount.textContent = list.length + ' 条' + (isTrash ? '回收站笔记' : '笔记') + (search || state.activeTag ? '（匹配 ' + filtered.length + '）' : '');

    if (filtered.length === 0) { els.noteList.innerHTML = '<p class="np-drawer-empty">无匹配内容</p>'; return; }

    els.noteList.innerHTML = filtered.map(function (n) {
      var title = n.title || (isTrash ? '无标题 (已删除)' : '无标题');
      var preview = (n.content || '').replace(/\s+/g, ' ').slice(0, 40);
      var active = n.id === state.activeId;
      var timeStr = isTrash ? '删除于 ' + formatDate(n.deletedAt) : formatDate(n.updatedAt);
      
      var html = '<div class="np-note-item' + (active ? ' active' : '') + '" data-id="' + n.id + '">';
      if (isTrash) {
        html += '<button class="np-note-item-del" data-del-id="' + n.id + '" type="button" title="彻底删除">✕</button>' +
                '<button class="np-note-item-restore" data-restore-id="' + n.id + '" type="button" title="恢复">↺</button>';
      } else {
        html += '<button class="np-note-item-del" data-del-id="' + n.id + '" type="button" title="移到回收站">✕</button>';
      }
      html += '<div class="np-note-item-title">' + escapeHtml(title) + '</div>' +
              '<div class="np-note-item-meta"><span>' + timeStr + '</span><span>' + (n.content ? n.content.length + ' 字' : '空') + '</span></div>' +
              (preview ? '<div class="np-note-item-preview">' + escapeHtml(preview) + '</div>' : '') + '</div>';
      return html;
    }).join('');
  }

  function extractTags(text) {
    var tags = [];
    var regex = /(?:^|\s)#([a-zA-Z0-9_\u4e00-\u9fa5]+)/g;
    var match;
    while ((match = regex.exec(text)) !== null) { tags.push(match[1]); }
    return Array.from(new Set(tags));
  }

  function renderTags() {
    var allTags = {};
    state.notes.forEach(function(n) {
      (n.tags || []).forEach(function(t) { allTags[t] = (allTags[t] || 0) + 1; });
    });

    var keys = Object.keys(allTags).sort(function(a, b) { return allTags[b] - allTags[a]; });
    if (keys.length === 0) { els.tagsCloud.innerHTML = ''; return; }

    els.tagsCloud.innerHTML = keys.map(function(tag) {
      var active = state.activeTag === tag ? ' active' : '';
      return '<span class="np-tag-chip' + active + '" data-tag="' + escapeHtml(tag) + '">#' + escapeHtml(tag) + ' (' + allTags[tag] + ')</span>';
    }).join('');
  }

  function loadNote(id) {
    var isTrash = state.activeTab === 'trash';
    var list = isTrash ? state.trash : state.notes;
    var note = list.filter(function (n) { return n.id === id; })[0];
    if (!note) { els.empty.hidden = false; els.editor.hidden = true; return; }

    state.activeId = id; state.dirty = false;
    els.empty.hidden = true; els.editor.hidden = false;
    els.noteTitle.value = note.title || '';
    els.content.value = note.content || '';
    
    // 回收站笔记只读
    if (isTrash) {
      els.noteTitle.readOnly = true; els.content.readOnly = true;
      els.mdToolbar.style.display = 'none'; els.btnSaveNote.style.display = 'none';
      switchView('preview');
    } else {
      els.noteTitle.readOnly = false; els.content.readOnly = false;
      els.mdToolbar.style.display = 'flex'; els.btnSaveNote.style.display = 'inline-block';
      switchView('edit');
    }

    updateStats(); updateStatus('🔒 已解锁'); renderNoteList();
  }

  function createNote() {
    try {
      if (state.activeTab === 'trash') {
        state.activeTab = 'notes'; syncSidebarTabs(); renderNoteList();
      }
      if (state.dirty && state.activeId) saveCurrentNote(true);
      var newNote = { id: genId(), title: '', content: '', updatedAt: Date.now(), tags: [] };
      state.notes.push(newNote); state.activeId = newNote.id;
      renderNoteList(); loadNote(newNote.id); saveAllToStorage();
      showToast('已新建笔记'); setTimeout(function () { els.noteTitle.focus(); }, 100);
    } catch (e) { showToast('新建失败：' + e.message); }
  }

  function deleteNote(id) {
    if (state.activeTab === 'trash') {
      if (!confirm('彻底删除此笔记？不可恢复！')) return;
      state.trash = state.trash.filter(function (n) { return n.id !== id; });
      showToast('已彻底删除');
    } else {
      var note = state.notes.filter(function (n) { return n.id === id; })[0];
      if (!note) return;
      if (!confirm('将笔记「' + (note.title || '无标题') + '」移到回收站？')) return;
      state.notes = state.notes.filter(function (n) { return n.id !== id; });
      note.deletedAt = Date.now();
      state.trash.push(note);
      showToast('已移到回收站');
    }

    if (state.activeId === id) state.activeId = null;
    saveAllToStorage(); renderNoteList();
    if (state.activeTab === 'notes' && state.notes.length > 0) loadNote(state.notes[0].id);
    else if (state.activeTab === 'trash' && state.trash.length > 0) loadNote(state.trash[0].id);
    else { els.empty.hidden = false; els.editor.hidden = true; }
  }

  function restoreNote(id) {
    var note = state.trash.filter(function (n) { return n.id === id; })[0];
    if (!note) return;
    state.trash = state.trash.filter(function (n) { return n.id !== id; });
    delete note.deletedAt;
    note.updatedAt = Date.now();
    state.notes.push(note);
    saveAllToStorage(); renderNoteList();
    showToast('已恢复到笔记列表');
  }

  /* ================= 保存 ================= */
  function saveCurrentNote(silent) {
    if (!state.activeId || !state.masterKey || state.activeTab === 'trash') return;
    var note = state.notes.filter(function (n) { return n.id === state.activeId; })[0];
    if (!note) return;
    note.title = els.noteTitle.value;
    note.content = els.content.value;
    note.tags = extractTags(note.content + ' ' + note.title);
    note.updatedAt = Date.now();
    saveAllToStorage(); state.dirty = false;
    
    if (!silent) {
      updateStatus('✅ 已保存并加密');
      setTimeout(function () { if (!state.dirty) updateStatus('🔒 已解锁'); }, 1500);
    }
    renderNoteList(); renderTags();
  }

  function saveAllToStorage() {
    if (!state.masterKey) return;
    try {
      var data = readStorage() || { version: 3, salt: state.salt, sentinel: '', notes: [], trash: [], createdAt: Date.now() };
      data.salt = state.salt;
      data.sentinel = data.sentinel || encryptText(SENTINEL_TEXT, state.masterKey);
      
      data.notes = state.notes.map(function (n) {
        return { id: n.id, title: encryptText(n.title || '', state.masterKey), content: encryptText(n.content || '', state.masterKey), updatedAt: n.updatedAt, tags: n.tags || [] };
      });
      data.trash = state.trash.map(function (n) {
        return { id: n.id, title: encryptText(n.title || '', state.masterKey), content: encryptText(n.content || '', state.masterKey), updatedAt: n.updatedAt, deletedAt: n.deletedAt, tags: n.tags || [] };
      });
      writeStorage(data);
    } catch (e) { showToast('保存失败：' + e.message); }
  }

  function updateStatus(text, isDirty) {
    els.status.textContent = text;
    els.status.classList.toggle('dirty', !!isDirty);
  }
  function updateStats() {
    var text = els.content.value;
    var chars = text.length;
    var lines = text === '' ? 0 : text.split('\n').length;
    var words = (text.match(/[\u4e00-\u9fa5]|[a-zA-Z0-9]+/g) || []).length;
    els.stats.textContent = chars + ' 字符 · ' + lines + ' 行 · ' + words + ' 词';
  }

  function markDirty() {
    if (state.activeTab === 'trash') return;
    if (!state.dirty) { state.dirty = true; updateStatus('⚠️ 有未保存的更改', true); }
    updateStats(); resetAutoLockTimer();
    if (state.settings.autoSave) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(function () {
        if (state.dirty) { saveCurrentNote(true); showToast('💾 自动保存'); }
      }, AUTOSAVE_DELAY);
    }
  }

  function switchView(mode) {
    state.viewMode = mode;
    if (mode === 'preview') {
      els.preview.innerHTML = renderMarkdown(els.content.value);
      els.preview.hidden = false; els.content.hidden = true;
      els.btnViewToggle.textContent = '✏️'; els.btnViewToggle.title = '返回编辑';
      buildTOC();
    } else {
      els.preview.hidden = true; els.content.hidden = false; els.toc.hidden = true;
      els.btnViewToggle.textContent = '👁'; els.btnViewToggle.title = '预览';
    }
    els.btnViewToggle.classList.toggle('active', mode === 'preview');
  }

  /* ================= 渲染 Markdown (加入 DOMPurify) ================= */
  function renderMarkdown(text) {
    var lines = text.split('\n');
    var html = [];
    var inCode = false, codeBuf = [], listType = null, listBuf = [];

    function flushList() {
      if (listBuf.length > 0) { html.push('<' + listType + '>' + listBuf.join('') + '</' + listType + '>'); listBuf = []; listType = null; }
    }
    function flushCode() {
      if (inCode) { html.push('<pre><code>' + escapeHtml(codeBuf.join('\n')) + '</code></pre>'); codeBuf = []; inCode = false; }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^```/.test(line)) { if (inCode) flushCode(); else { flushList(); inCode = true; codeBuf = []; } continue; }
      if (inCode) { codeBuf.push(line); continue; }
      if (line.trim() === '') { flushList(); html.push('<p class="np-md-space"></p>'); continue; }

      var m = line.match(/^(#{1,6})\s+(.+)$/);
      if (m) { flushList(); var lv = m[1].length; var hid = 'heading-' + i; html.push('<h' + lv + ' id="' + hid + '">' + inlineMd(escapeHtml(m[2])) + '</h' + lv + '>'); continue; }
      if (/^---+$/.test(line.trim())) { flushList(); html.push('<hr>'); continue; }
      
      var bq = line.match(/^>\s?(.*)$/);
      if (bq) { flushList(); html.push('<blockquote>' + inlineMd(escapeHtml(bq[1])) + '</blockquote>'); continue; }
      
      var ulm = line.match(/^[\*\-+]\s+(.+)$/);
      if (ulm) { if (listType !== 'ul') { flushList(); listType = 'ul'; } listBuf.push('<li>' + inlineMd(escapeHtml(ulm[1])) + '</li>'); continue; }
      
      var olm = line.match(/^\d+\.\s+(.+)$/);
      if (olm) { if (listType !== 'ol') { flushList(); listType = 'ol'; } listBuf.push('<li>' + inlineMd(escapeHtml(olm[1])) + '</li>'); continue; }
      
      // 简单表格支持
      if (line.indexOf('|') > -1 && lines[i+1] && lines[i+1].indexOf('|') > -1 && /\-/.test(lines[i+1])) {
        flushList();
        var headers = line.split('|').filter(function(s) { return s.trim(); }).map(function(s) { return '<th>' + inlineMd(escapeHtml(s.trim())) + '</th>'; }).join('');
        html.push('<table><thead><tr>' + headers + '</tr></thead><tbody>');
        i += 2;
        while (i < lines.length && lines[i].indexOf('|') > -1) {
          var cells = lines[i].split('|').filter(function(s) { return s.trim(); }).map(function(s) { return '<td>' + inlineMd(escapeHtml(s.trim())) + '</td>'; }).join('');
          html.push('<tr>' + cells + '</tr>');
          i++;
        }
        i--;
        html.push('</tbody></table>');
        continue;
      }

      flushList();
      html.push('<p>' + inlineMd(escapeHtml(line)) + '</p>');
    }
    flushList(); flushCode();
    
    var rawHtml = html.join('\n');
    // 🌟 使用 DOMPurify 清洗，防止 XSS
    return DOMPurify.sanitize(rawHtml, {
      ADD_ATTR: ['target'] // 允许 a 标签的 target 属性
    });
  }

  function inlineMd(s) {
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    // 任务列表
    s = s.replace(/^\[\s\]\s(.*)$/, '<input type="checkbox" disabled> $1');
    s = s.replace(/^\[x\]\s(.*)$/i, '<input type="checkbox" checked disabled> $1');
    return s;
  }

  function buildTOC() {
    var headings = els.preview.querySelectorAll('h1, h2, h3');
    if (headings.length === 0) { els.toc.hidden = true; return; }
    
    var tocHtml = '<div class="np-toc-title">📑 目录</div>';
    Array.prototype.forEach.call(headings, function(h) {
      var lv = parseInt(h.tagName.substring(1), 10);
      tocHtml += '<a class="np-toc-item lv' + lv + '" data-target="' + h.id + '">' + h.textContent + '</a>';
    });
    els.toc.innerHTML = tocHtml;
    els.toc.hidden = false;

    els.toc.onclick = function(e) {
      var link = e.target.closest('.np-toc-item');
      if (!link) return;
      e.preventDefault();
      var targetId = link.dataset.target;
      var targetEl = document.getElementById(targetId);
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  /* ================= 工具栏 ================= */
  function insertText(before, after) {
    if (!before && !after) return;
    var startPos = els.content.selectionStart;
    var endPos = els.content.selectionEnd;
    var text = els.content.value;
    var selected = text.substring(startPos, endPos);
    var replacement = before + (selected || '') + (after || '');
    els.content.value = text.substring(0, startPos) + replacement + text.substring(endPos);
    els.content.focus();
    els.content.setSelectionRange(startPos + before.length, startPos + before.length + (selected || '').length);
    markDirty();
  }

  function handleMdToolbar(action) {
    switch (action) {
      case 'bold': insertText('**', '**'); break;
      case 'italic': insertText('*', '*'); break;
      case 'strikethrough': insertText('~~', '~~'); break;
      case 'h1': insertText('# ', ''); break;
      case 'h2': insertText('## ', ''); break;
      case 'h3': insertText('### ', ''); break;
      case 'code': insertText('`', '`'); break;
      case 'codeblock': insertText('\n```\n', '\n```\n'); break;
      case 'link': insertText('[', '](url)'); break;
      case 'check': insertText('- [ ] ', ''); break;
    }
  }

  /* ================= 杂项 ================= */
  function applyTheme() {
    var isDark = state.settings.theme === 'dark';
    document.body.classList.toggle('theme-dark', isDark);
    if (els.btnTheme) els.btnTheme.textContent = isDark ? '☀️' : '🌙';
  }
  function updateSettingsUI() {
    if (els.setAutoSave) els.setAutoSave.checked = state.settings.autoSave;
    if (els.setAutoLock) els.setAutoLock.value = String(state.settings.autoLockMin);
  }
  function resetAutoLockTimer() {
    clearTimeout(autoLockTimer);
    if (!state.settings.autoLockMin || state.settings.autoLockMin <= 0) return;
    autoLockTimer = setTimeout(function () {
      if (els.app && !els.app.hidden) { lockApp(true); showToast('⏱ 闲置超时，已自动锁定'); }
    }, state.settings.autoLockMin * 60 * 1000);
  }
  function startAutoLockTimer() { resetAutoLockTimer(); }

  function copyText(text) {
    if (!text) { showToast('没有可复制内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast('✅ 已复制'); }).catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); showToast('✅ 已复制');
    } catch (e) { showToast('❌ 复制失败'); }
  }
  function downloadFile(content, filename, mime) {
    var blob = new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob); var a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 800);
  }
  function exportCurrentNote() {
    if (!state.activeId) return;
    var list = state.activeTab === 'trash' ? state.trash : state.notes;
    var note = list.filter(function (n) { return n.id === state.activeId; })[0];
    if (!note) return;
    var title = note.title || '无标题';
    downloadFile('# ' + title + '\n\n' + (note.content || ''), title + '.md', 'text/markdown');
    showToast('📤 已导出 .md');
  }
  function exportAllEncrypted() {
    var data = readStorage(); if (!data) { showToast('没有数据'); return; }
    var backup = {
      _meta: { app: 'secure-notepad', version: 3, exportedAt: new Date().toISOString() },
      salt: data.salt, sentinel: data.sentinel, notes: data.notes, trash: data.trash || []
    };
    var d = new Date(); var ts = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    downloadFile(JSON.stringify(backup, null, 2), 'notepad-backup-' + ts + '.json', 'application/json');
    showToast('📤 已导出加密备份');
  }
  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var backup = JSON.parse(e.target.result);
        if (!backup || !backup.salt || !backup.sentinel || !Array.isArray(backup.notes)) throw new Error('格式错误');
        var backupKey = deriveKey(state.password, backup.salt);
        if (decryptText(backup.sentinel, backupKey) !== SENTINEL_TEXT) throw new Error('备份密码与当前密码不一致');
        var count = 0;
        backup.notes.forEach(function (bn) {
          var title = decryptText(bn.title, backupKey), content = decryptText(bn.content, backupKey);
          if (!state.notes.some(function (n) { return n.title === title && n.content === content; })) {
            state.notes.push({ id: genId(), title: title, content: content, updatedAt: bn.updatedAt || Date.now(), tags: bn.tags || [] });
            count++;
          }
        });
        (backup.trash || []).forEach(function(bn) {
          var title = decryptText(bn.title, backupKey), content = decryptText(bn.content, backupKey);
          if (!state.trash.some(function (n) { return n.title === title && n.content === content; })) {
            state.trash.push({ id: genId(), title: title, content: content, updatedAt: bn.updatedAt || Date.now(), deletedAt: bn.deletedAt || Date.now(), tags: bn.tags || [] });
            count++;
          }
        });
        saveAllToStorage(); renderNoteList(); renderTags();
        showToast('✅ 已导入 ' + count + ' 条笔记');
      } catch (err) { showToast('❌ 导入失败：' + err.message); }
    };
    reader.readAsText(file);
  }
  function openChangePwd() {
    els.chpwdOld.value = ''; els.chpwdNew.value = ''; els.chpwdConfirm.value = '';
    els.chpwdModal.hidden = false; els.chpwdOld.focus();
  }
  function closeChangePwd() { els.chpwdModal.hidden = true; }
  function doChangePwd() {
    var oldPwd = els.chpwdOld.value, newPwd = els.chpwdNew.value, confirmPwd = els.chpwdConfirm.value;
    if (!oldPwd || !newPwd || !confirmPwd) { showToast('请填写所有字段'); return; }
    if (newPwd !== confirmPwd) { showToast('两次新密码不一致'); return; }
    if (newPwd.length < 6) { showToast('新密码至少 6 位'); return; }
    try {
      var data = readStorage(); if (!data) { showToast('数据异常'); return; }
      var oldKey = deriveKey(oldPwd, data.salt);
      if (decryptText(data.sentinel, oldKey) !== SENTINEL_TEXT) { showToast('❌ 当前密码错误'); return; }
      var newSalt = generateSalt(); var newKey = deriveKey(newPwd, newSalt);
      state.masterKey = newKey; state.salt = newSalt; state.password = newPwd;
      writeStorage({
        version: 3, salt: newSalt, sentinel: encryptText(SENTINEL_TEXT, newKey),
        notes: state.notes.map(function (n) { return { id: n.id, title: encryptText(n.title || '', newKey), content: encryptText(n.content || '', newKey), updatedAt: n.updatedAt, tags: n.tags || [] }; }),
        trash: state.trash.map(function (n) { return { id: n.id, title: encryptText(n.title || '', newKey), content: encryptText(n.content || '', newKey), updatedAt: n.updatedAt, deletedAt: n.deletedAt, tags: n.tags || [] }; }),
        createdAt: data.createdAt || Date.now(), pwdChangedAt: Date.now()
      });
      closeChangePwd(); showToast('✅ 主密码已更新');
    } catch (e) { showToast('❌ 修改失败：' + e.message); }
  }
  function clearAll() {
    if (!confirm('⚠️ 确定清空所有数据？所有笔记和回收站将永久删除！')) return;
    if (!confirm('再次确认：真的要清空吗？')) return;
    localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('secure_notepad_v2');
    lockApp(true); showToast('🗑 已清空所有数据'); els.lockSubtitle.textContent = '';
  }
  function openSettings() { els.settingsBackdrop.hidden = false; els.settingsDrawer.classList.add('open'); }
  function closeSettings() { els.settingsBackdrop.hidden = true; els.settingsDrawer.classList.remove('open'); }

  function syncSidebarTabs() {
    els.sidebarTabs.forEach(function(t) { t.classList.toggle('active', t.dataset.tab === state.activeTab); });
  }

  /* ================= 事件绑定 ================= */
  function bindEvents() {
    // 解锁
    els.btnUnlock.addEventListener('click', tryUnlock);
    els.password.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryUnlock(); });
    els.password.addEventListener('input', function () { if (!readStorage()) updatePasswordStrength(); });
    els.btnPwdToggle.addEventListener('click', function () {
      var t = els.password.type === 'password' ? 'text' : 'password'; els.password.type = t;
      this.textContent = t === 'password' ? '👁' : '🙈';
    });

    // 侧边栏
    els.sidebarTabs.forEach(function(tab) {
      tab.addEventListener('click', function() {
        state.activeTab = this.dataset.tab;
        state.activeTag = null;
        syncSidebarTabs();
        renderNoteList(); renderTags();
        if (state.activeTab === 'notes' && state.notes.length > 0) loadNote(state.notes[0].id);
        else if (state.activeTab === 'trash' && state.trash.length > 0) loadNote(state.trash[0].id);
        else { els.empty.hidden = false; els.editor.hidden = true; }
      });
    });

    els.tagsCloud.addEventListener('click', function(e) {
      var chip = e.target.closest('.np-tag-chip');
      if (!chip) return;
      var tag = chip.dataset.tag;
      state.activeTag = state.activeTag === tag ? null : tag;
      renderTags(); renderNoteList();
    });

    els.btnNewNote.addEventListener('click', createNote);
    els.search.addEventListener('input', renderNoteList);

    els.noteList.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-id]');
      if (del) { e.stopPropagation(); deleteNote(del.dataset.delId); return; }
      var restore = e.target.closest('[data-restore-id]');
      if (restore) { e.stopPropagation(); restoreNote(restore.dataset.restoreId); return; }
      
      var item = e.target.closest('.np-note-item');
      if (!item) return;
      if (state.dirty && state.activeId) saveCurrentNote(true);
      loadNote(item.dataset.id);
      if (window.innerWidth <= 720) els.sidebar.classList.remove('open');
    });

    // 编辑器
    els.noteTitle.addEventListener('input', markDirty);
    els.content.addEventListener('input', function () {
      markDirty();
      if (state.viewMode === 'preview') switchView('edit');
    });

    // Markdown 工具栏
    els.mdToolbar.addEventListener('click', function(e) {
      var btn = e.target.closest('.np-md-btn');
      if (btn) handleMdToolbar(btn.dataset.md);
    });

    // 快捷键
    els.content.addEventListener('keydown', function(e) {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'b') { e.preventDefault(); handleMdToolbar('bold'); }
        else if (e.key === 'i') { e.preventDefault(); handleMdToolbar('italic'); }
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        var start = this.selectionStart, end = this.selectionEnd;
        this.value = this.value.substring(0, start) + '    ' + this.value.substring(end);
        this.selectionStart = this.selectionEnd = start + 4;
        markDirty();
      }
    });

    els.btnSaveNote.addEventListener('click', function () { saveCurrentNote(false); showToast('💾 已保存并加密'); });
    els.btnViewToggle.addEventListener('click', function () { switchView(state.viewMode === 'edit' ? 'preview' : 'edit'); });
    els.btnCopyNote.addEventListener('click', function () { copyText(els.content.value); });
    els.btnExportNote.addEventListener('click', exportCurrentNote);

    els.btnLock.addEventListener('click', function () { lockApp(); });
    els.btnTheme.addEventListener('click', function () {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveSettings(); applyTheme();
    });
    els.btnSettings.addEventListener('click', openSettings);
    els.btnSidebarToggle.addEventListener('click', function () { els.sidebar.classList.toggle('open'); });

    // 专注模式 (双击顶栏)
    els.topbarTitle.addEventListener('dblclick', function() { document.body.classList.toggle('np-focus-mode'); });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'F11') { e.preventDefault(); document.body.classList.toggle('np-focus-mode'); }
    });

    // 设置
    els.btnSettingsClose.addEventListener('click', closeSettings);
    els.settingsBackdrop.addEventListener('click', closeSettings);

    els.setAutoSave.addEventListener('change', function () {
      state.settings.autoSave = this.checked; saveSettings();
      showToast(this.checked ? '✅ 自动保存已开启' : '自动保存已关闭');
    });
    els.setAutoLock.addEventListener('change', function () {
      state.settings.autoLockMin = parseInt(this.value, 10) || 0;
      saveSettings(); resetAutoLockTimer();
      showToast(this.value === '0' ? '已关闭自动锁定' : '闲置 ' + this.value + ' 分钟自动锁定');
    });

    els.btnChangePwd.addEventListener('click', openChangePwd);
    els.chpwdCancel.addEventListener('click', closeChangePwd);
    els.chpwdConfirmBtn.addEventListener('click', doChangePwd);
    els.chpwdModal.addEventListener('click', function (e) { if (e.target === els.chpwdModal) closeChangePwd(); });

    els.btnExportAll.addEventListener('click', exportAllEncrypted);
    els.btnImportBackup.addEventListener('click', function () { els.importFile.click(); });
    els.importFile.addEventListener('change', function () {
      if (this.files && this.files[0]) { importBackup(this.files[0]); this.value = ''; }
    });
    els.btnClearAll.addEventListener('click', clearAll);

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (!els.app.hidden && state.activeId && state.activeTab === 'notes') { saveCurrentNote(false); showToast('💾 已保存'); }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') { e.preventDefault(); if (!els.app.hidden) lockApp(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); if (!els.app.hidden) createNote(); }
      if (e.key === 'Escape') {
        if (!els.chpwdModal.hidden) closeChangePwd();
        else if (els.settingsDrawer.classList.contains('open')) closeSettings();
        else if (document.body.classList.contains('np-focus-mode')) document.body.classList.remove('np-focus-mode');
      }
    });

    ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(function (evt) {
      document.addEventListener(evt, function () { if (!els.app.hidden) resetAutoLockTimer(); }, { passive: true });
    });

    window.addEventListener('beforeunload', function (e) {
      if (state.dirty && state.settings.autoSave === false) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  function init() {
    cacheEls();
    var chk = checkCryptoReady();
    if (!chk.ok) {
      document.querySelector('main').innerHTML = '<div style="padding:60px 20px;text-align:center;color:#b3261e;"><h2>⚠️ 依赖库加载失败</h2><p>' + escapeHtml(chk.msg) + '</p></div>';
      return;
    }
    loadSettings(); applyTheme();
    var data = readStorage();
    if (data && data.notes && data.notes.length > 0) {
      els.lockTitle.textContent = '解锁记事本'; els.lockSubtitle.textContent = '已加密存储 ' + data.notes.length + ' 条笔记'; els.btnUnlock.textContent = '🔓 解锁';
    } else if (data) {
      els.lockTitle.textContent = '解锁记事本'; els.lockSubtitle.textContent = '已有加密数据'; els.btnUnlock.textContent = '🔓 解锁';
    } else {
      els.lockTitle.textContent = '创建加密记事本'; els.lockSubtitle.textContent = '首次使用，请设置一个主密码（≥ 6 位）'; els.btnUnlock.textContent = '✨ 创建';
    }
    bindEvents();
    setTimeout(function () { els.password.focus(); }, 100);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
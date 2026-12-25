/* js/timetable-maker.js —— 课程表生成工具 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 常量与预设
   * ============================================================ */
  var DAYS_ALL = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  var DEFAULT_TIMES = [
    '08:00-08:45', '08:55-09:40', '10:00-10:45', '10:55-11:40',
    '14:00-14:45', '14:55-15:40', '15:50-16:35', '16:45-17:30',
    '19:00-19:45', '19:55-20:40', '20:50-21:35', '21:45-22:30'
  ];

  var PRESETS = {
    fresh: {
      name: '清新绿', bg: '#f8fbf9', header: '#10b981', headerText: '#ffffff',
      border: '#d1fae5', text: '#1f2937', sub: '#6b7280', cellBg: '#ffffff',
      colors: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#6366f1', '#f97316', '#84cc16']
    },
    ocean: {
      name: '海洋蓝', bg: '#f4f8fd', header: '#2563eb', headerText: '#ffffff',
      border: '#dbeafe', text: '#1e293b', sub: '#64748b', cellBg: '#ffffff',
      colors: ['#2563eb', '#0ea5e9', '#6366f1', '#14b8a6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']
    },
    warm: {
      name: '暖阳橙', bg: '#fffdf7', header: '#ea580c', headerText: '#ffffff',
      border: '#ffedd5', text: '#3b2a12', sub: '#78716c', cellBg: '#ffffff',
      colors: ['#ea580c', '#f59e0b', '#ef4444', '#84cc16', '#0ea5e9', '#8b5cf6', '#ec4899', '#14b8a6']
    },
    sakura: {
      name: '樱花粉', bg: '#fffafc', header: '#ec4899', headerText: '#ffffff',
      border: '#fce7f3', text: '#3b1b2a', sub: '#9d7a8a', cellBg: '#ffffff',
      colors: ['#ec4899', '#f472b6', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#fb7185']
    },
    morandi: {
      name: '莫兰迪', bg: '#f7f5f2', header: '#8b7e74', headerText: '#ffffff',
      border: '#e5dfd8', text: '#3d352e', sub: '#8a8178', cellBg: '#ffffff',
      colors: ['#8b7e74', '#a8998c', '#7f9c96', '#b08a7e', '#9a8fa8', '#c0a080', '#8e9aaf', '#a3b18a']
    },
    lavender: {
      name: '淡雅紫', bg: '#faf8ff', header: '#7c3aed', headerText: '#ffffff',
      border: '#ede9fe', text: '#2e1a47', sub: '#7c6a9a', cellBg: '#ffffff',
      colors: ['#7c3aed', '#a855f7', '#6366f1', '#ec4899', '#0ea5e9', '#10b981', '#f59e0b']
    },
    minimal: {
      name: '极简灰', bg: '#ffffff', header: '#374151', headerText: '#ffffff',
      border: '#e5e7eb', text: '#1f2937', sub: '#6b7280', cellBg: '#ffffff',
      colors: ['#374151', '#6b7280', '#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2']
    },
    paper: {
      name: '复古纸', bg: '#fdf6e3', header: '#8a5a2b', headerText: '#fff7e6',
      border: '#e6d5b8', text: '#3d3226', sub: '#7a6b52', cellBg: '#fffdf7',
      colors: ['#8a5a2b', '#b08a5a', '#3b7a57', '#b85c38', '#5b6c8f', '#9c6b98', '#c29b38']
    },
    night: {
      name: '暗夜霓虹', bg: '#111827', header: '#6366f1', headerText: '#ffffff',
      border: '#374151', text: '#f3f4f6', sub: '#9ca3af', cellBg: '#1f2937',
      colors: ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#fb7185', '#2dd4bf']
    },
    mint: {
      name: '薄荷', bg: '#f3fbf9', header: '#0d9488', headerText: '#ffffff',
      border: '#ccfbf1', text: '#134e4a', sub: '#5b8a84', cellBg: '#ffffff',
      colors: ['#0d9488', '#14b8a6', '#06b6d4', '#10b981', '#3b82f6', '#6366f1', '#f59e0b']
    },
    peach: {
      name: '蜜桃', bg: '#fff8f5', header: '#f97316', headerText: '#ffffff',
      border: '#ffedd5', text: '#431407', sub: '#9a6b5a', cellBg: '#ffffff',
      colors: ['#f97316', '#fb923c', '#f43f5e', '#ec4899', '#a855f7', '#3b82f6', '#10b981']
    },
    forest: {
      name: '森林', bg: '#f4f9f4', header: '#166534', headerText: '#ffffff',
      border: '#dcfce7', text: '#14532d', sub: '#4d7c5f', cellBg: '#ffffff',
      colors: ['#166534', '#15803d', '#22c55e', '#65a30d', '#0f766e', '#3b82f6', '#d97706']
    }
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    title: '高一（3）班 课程表',
    subtitle: '2024-2025 学年第一学期',
    daysCount: 5,
    periodsCount: 8,
    times: DEFAULT_TIMES.slice(),
    preset: 'fresh',
    useAutoColor: true,
    showTime: true,
    showTeacher: true,
    showRoom: true,
    showWeekBadge: true,
    showGrid: true,
    radius: 10,
    fontScale: 100,
    paperWidth: 980,
    pngScale: 2,
    cells: {},        // "dayIdx-periodIdx" -> { course, teacher, room, week, color }
    undoStack: [],
    redoStack: []
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var paperEl       = $('tt-paper');
  var previewEl     = $('tt-preview');
  var statsEl       = $('tt-stats');
  var toolbarInfoEl = $('tt-toolbar-info');
  var toastEl       = $('tt-toast');

  var titleInput    = $('tt-title-input');
  var subtitleInput = $('tt-subtitle-input');
  var daysSel       = $('tt-days');
  var periodsInput  = $('tt-periods');
  var timesTextarea = $('tt-times');

  var presetGridEl  = $('tt-preset-grid');
  var useAutoColorEl= $('tt-use-auto-color');

  var showTimeEl    = $('tt-show-time');
  var showTeacherEl = $('tt-show-teacher');
  var showRoomEl    = $('tt-show-room');
  var showWeekEl    = $('tt-show-week');
  var showGridEl    = $('tt-show-grid');
  var radiusEl      = $('tt-radius'), radiusValEl = $('tt-radius-val');
  var fontScaleEl   = $('tt-font-scale'), fontScaleValEl = $('tt-font-scale-val');
  var paperWidthEl  = $('tt-paper-width');

  var batchTextarea = $('tt-batch');
  var applyBatchBtn = $('tt-apply-batch');
  var sampleBtn     = $('tt-sample');
  var clearAllBtn   = $('tt-clear-all');

  var saveJsonBtn   = $('tt-save-json');
  var loadJsonFile  = $('tt-load-json-file');
  var saveHistoryBtn= $('tt-save-history');
  var historyClearBtn = $('tt-history-clear');
  var historyListEl = $('tt-history-list');

  var pngScaleEl    = $('tt-png-scale');
  var exportPngBtn  = $('tt-export-png');
  var exportPdfBtn  = $('tt-export-pdf');
  var printBtn      = $('tt-print');
  var exportHtmlBtn = $('tt-export-html');
  var exportCsvBtn  = $('tt-export-csv');

  var undoBtn       = $('tt-undo');
  var redoBtn       = $('tt-redo');

  var modalEl       = $('tt-modal');
  var modalTitleEl  = $('tt-modal-title');
  var mCourseEl     = $('tt-m-course');
  var mTeacherEl    = $('tt-m-teacher');
  var mRoomEl       = $('tt-m-room');
  var mWeekEl       = $('tt-m-week');
  var mColorEnable  = $('tt-m-color-enable');
  var mColorEl      = $('tt-m-color');
  var mColorRowEl   = $('tt-m-color-row');
  var mSaveBtn      = $('tt-m-save');
  var mClearBtn     = $('tt-m-clear');
  var mCancelBtn    = $('tt-m-cancel');

  var editing = { day: -1, period: -1 };

  /* ============================================================
   * 工具函数
   * ============================================================ */
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板'); })
        .catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); }
    catch (e) { toast('复制失败'); }
    document.body.removeChild(ta);
  }
  function downloadBlob(blob, filename) {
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
    setTimeout(function () { URL.revokeObjectURL(url); }, 100);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function hexToRgb(hex) {
    var h = String(hex || '#fff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    if (isNaN(num)) return [255, 255, 255];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  function rgba(hex, alpha) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  }
  function hashString(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = (h * 31 + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }
  function getPreset() {
    return PRESETS[state.preset] || PRESETS.fresh;
  }
  function getCourseColor(courseName) {
    var preset = getPreset();
    if (!state.useAutoColor) return preset.colors[0];
    return preset.colors[hashString(String(courseName || '?')) % preset.colors.length];
  }
  function cellKey(day, period) { return day + '-' + period; }

  /* ============================================================
   * 历史快照（撤销/重做）
   * ============================================================ */
  function snapshotState() {
    return JSON.stringify({
      title: state.title,
      subtitle: state.subtitle,
      daysCount: state.daysCount,
      periodsCount: state.periodsCount,
      times: state.times,
      cells: state.cells
    });
  }
  function restoreSnapshot(str) {
    try {
      var d = JSON.parse(str);
      state.title = d.title;
      state.subtitle = d.subtitle;
      state.daysCount = d.daysCount;
      state.periodsCount = d.periodsCount;
      state.times = d.times;
      state.cells = d.cells;
      syncUIFromState();
      render();
    } catch (e) {}
  }
  function pushUndo() {
    state.undoStack.push(snapshotState());
    if (state.undoStack.length > 40) state.undoStack.shift();
    state.redoStack = [];
    updateUndoRedoUI();
  }
  function undo() {
    if (!state.undoStack.length) return;
    state.redoStack.push(snapshotState());
    var prev = state.undoStack.pop();
    restoreSnapshot(prev);
    updateUndoRedoUI();
    autoSave();
    toast('已撤销');
  }
  function redo() {
    if (!state.redoStack.length) return;
    state.undoStack.push(snapshotState());
    var next = state.redoStack.pop();
    restoreSnapshot(next);
    updateUndoRedoUI();
    autoSave();
    toast('已重做');
  }
  function updateUndoRedoUI() {
    undoBtn.disabled = state.undoStack.length === 0;
    redoBtn.disabled = state.redoStack.length === 0;
  }

  /* ============================================================
   * 渲染课表
   * ============================================================ */
  function render() {
    var preset = getPreset();
    var days = DAYS_ALL.slice(0, state.daysCount);
    var periods = state.periodsCount;

    paperEl.style.setProperty('--tt-bg', preset.bg);
    paperEl.style.setProperty('--tt-header', preset.header);
    paperEl.style.setProperty('--tt-header-text', preset.headerText);
    paperEl.style.setProperty('--tt-border', preset.border);
    paperEl.style.setProperty('--tt-text', preset.text);
    paperEl.style.setProperty('--tt-sub', preset.sub);
    paperEl.style.setProperty('--tt-cell-bg', preset.cellBg);
    paperEl.style.setProperty('--tt-radius', state.radius + 'px');
    paperEl.style.setProperty('--tt-font-scale', (state.fontScale / 100).toFixed(2));
    paperEl.style.width = state.paperWidth + 'px';

    var html = '';
    html += '<div class="tt-paper-title">' + escapeHtml(state.title || '课程表') + '</div>';
    if (state.subtitle) {
      html += '<div class="tt-paper-subtitle">' + escapeHtml(state.subtitle) + '</div>';
    }
    html += '<table class="tt-table' + (state.showGrid ? '' : ' no-grid') + '">';
    html += '<thead><tr><th class="tt-th-time">节次</th>';
    days.forEach(function (d) {
      html += '<th>' + escapeHtml(d) + '</th>';
    });
    html += '</tr></thead><tbody>';

    for (var pi = 0; pi < periods; pi++) {
      html += '<tr>';
      var timeStr = state.times[pi] || ('第' + (pi + 1) + '节');
      html += '<td class="tt-time-cell">' +
        '<span class="tt-period-num">第' + (pi + 1) + '节</span>' +
        (state.showTime ? '<span class="tt-period-time">' + escapeHtml(timeStr) + '</span>' : '') +
        '</td>';

      for (var di = 0; di < state.daysCount; di++) {
        var key = cellKey(di, pi);
        var cell = state.cells[key];
        var cls = 'tt-cell';
        if (!cell || !cell.course) {
          cls += ' tt-empty';
          html += '<td class="' + cls + '" data-day="' + di + '" data-period="' + pi + '"></td>';
          continue;
        }
        var color = cell.color || getCourseColor(cell.course);
        var bg = rgba(color, 0.16);
        var borderAccent = color;
        var inner = '';
        inner += '<div class="tt-cell-inner" style="background:' + bg + ';box-shadow:inset 4px 0 0 ' + borderAccent + ';">';
        inner += '<div class="tt-course">' + escapeHtml(cell.course) + '</div>';
        if (state.showTeacher && cell.teacher) {
          inner += '<div class="tt-meta">' + escapeHtml(cell.teacher) + '</div>';
        }
        if (state.showRoom && cell.room) {
          inner += '<div class="tt-meta">' + escapeHtml(cell.room) + '</div>';
        }
        inner += '</div>';
        if (state.showWeekBadge && cell.week && cell.week !== 'all') {
          var label = cell.week === 'odd' ? '单' : '双';
          var wCls = cell.week === 'odd' ? 'tt-week-odd' : 'tt-week-even';
          inner += '<span class="tt-week-badge ' + wCls + '">' + label + '</span>';
        }
        html += '<td class="' + cls + '" data-day="' + di + '" data-period="' + pi + '">' + inner + '</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    paperEl.innerHTML = html;

    updateStats();
  }

  function updateStats() {
    var courseCount = Object.keys(state.cells).filter(function (k) {
      return state.cells[k] && state.cells[k].course;
    }).length;
    statsEl.textContent = '课程 ' + courseCount + ' 节 · ' + state.daysCount + ' 天 × ' + state.periodsCount + ' 节';
    toolbarInfoEl.textContent = '点击任意单元格编辑课程 · 当前共 ' + courseCount + ' 节';
  }

  /* ============================================================
   * 单元格编辑弹窗
   * ============================================================ */
  paperEl.addEventListener('click', function (e) {
    var td = e.target.closest('td.tt-cell');
    if (!td) return;
    openModal(parseInt(td.dataset.day, 10), parseInt(td.dataset.period, 10));
  });

  paperEl.addEventListener('contextmenu', function (e) {
    var td = e.target.closest('td.tt-cell');
    if (!td) return;
    e.preventDefault();
    var di = parseInt(td.dataset.day, 10);
    var pi = parseInt(td.dataset.period, 10);
    var key = cellKey(di, pi);
    if (state.cells[key]) {
      pushUndo();
      delete state.cells[key];
      render();
      autoSave();
      toast('已清空该单元格');
    }
  });

  function openModal(day, period) {
    editing.day = day;
    editing.period = period;
    var key = cellKey(day, period);
    var cell = state.cells[key] || {};
    modalTitleEl.textContent = DAYS_ALL[day] + ' 第 ' + (period + 1) + ' 节';
    mCourseEl.value = cell.course || '';
    mTeacherEl.value = cell.teacher || '';
    mRoomEl.value = cell.room || '';
    mWeekEl.value = cell.week || 'all';
    mColorEnable.checked = !!cell.color;
    mColorEl.value = cell.color || '#3b82f6';
    mColorRowEl.style.display = mColorEnable.checked ? '' : 'none';
    modalEl.hidden = false;
    setTimeout(function () { mCourseEl.focus(); }, 30);
  }

  function closeModal() {
    modalEl.hidden = true;
    editing.day = -1;
    editing.period = -1;
  }

  mColorEnable.addEventListener('change', function () {
    mColorRowEl.style.display = this.checked ? '' : 'none';
  });

  mSaveBtn.addEventListener('click', function () {
    if (editing.day < 0 || editing.period < 0) return;
    var key = cellKey(editing.day, editing.period);
    var course = mCourseEl.value.trim();
    var old = state.cells[key];
    var next = {
      course: course,
      teacher: mTeacherEl.value.trim(),
      room: mRoomEl.value.trim(),
      week: mWeekEl.value,
      color: mColorEnable.checked ? mColorEl.value : ''
    };

    if (!course) {
      if (old) {
        pushUndo();
        delete state.cells[key];
        render();
        autoSave();
      }
      closeModal();
      return;
    }

    var oldSnap = old ? JSON.stringify(old) : '';
    if (oldSnap === JSON.stringify(next)) {
      closeModal();
      return;
    }
    pushUndo();
    state.cells[key] = next;
    render();
    autoSave();
    closeModal();
    toast('已保存');
  });

  mClearBtn.addEventListener('click', function () {
    if (editing.day < 0 || editing.period < 0) return;
    var key = cellKey(editing.day, editing.period);
    if (state.cells[key]) {
      pushUndo();
      delete state.cells[key];
      render();
      autoSave();
    }
    closeModal();
    toast('已清空单元格');
  });

  mCancelBtn.addEventListener('click', closeModal);
  modalEl.addEventListener('click', function (e) {
    if (e.target === modalEl) closeModal();
  });

  /* 弹窗回车保存 */
  [mCourseEl, mTeacherEl, mRoomEl].forEach(function (el) {
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        mSaveBtn.click();
      }
    });
  });

  /* ============================================================
   * 基础设置同步
   * ============================================================ */
  function syncUIFromState() {
    titleInput.value = state.title;
    subtitleInput.value = state.subtitle;
    daysSel.value = String(state.daysCount);
    periodsInput.value = state.periodsCount;
    timesTextarea.value = state.times.slice(0, state.periodsCount).join('\n');
    useAutoColorEl.checked = state.useAutoColor;
    showTimeEl.checked = state.showTime;
    showTeacherEl.checked = state.showTeacher;
    showRoomEl.checked = state.showRoom;
    showWeekEl.checked = state.showWeekBadge;
    showGridEl.checked = state.showGrid;
    radiusEl.value = state.radius;
    radiusValEl.textContent = state.radius;
    fontScaleEl.value = state.fontScale;
    fontScaleValEl.textContent = state.fontScale + '%';
    paperWidthEl.value = String(state.paperWidth);
    pngScaleEl.value = String(state.pngScale);
    Array.prototype.forEach.call(presetGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.preset === state.preset);
    });
    updateUndoRedoUI();
  }

  function readUIState() {
    state.title = titleInput.value;
    state.subtitle = subtitleInput.value;
    state.daysCount = parseInt(daysSel.value, 10) || 5;
    state.periodsCount = Math.max(4, Math.min(12, parseInt(periodsInput.value, 10) || 8));
    var lines = timesTextarea.value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    for (var i = 0; i < state.periodsCount; i++) {
      state.times[i] = lines[i] || DEFAULT_TIMES[i] || ('第' + (i + 1) + '节');
    }
    state.useAutoColor = useAutoColorEl.checked;
    state.showTime = showTimeEl.checked;
    state.showTeacher = showTeacherEl.checked;
    state.showRoom = showRoomEl.checked;
    state.showWeekBadge = showWeekEl.checked;
    state.showGrid = showGridEl.checked;
    state.radius = parseInt(radiusEl.value, 10) || 0;
    state.fontScale = parseInt(fontScaleEl.value, 10) || 100;
    state.paperWidth = parseInt(paperWidthEl.value, 10) || 980;
    state.pngScale = parseInt(pngScaleEl.value, 10) || 2;
  }

  /* ============================================================
   * 主题预设 UI
   * ============================================================ */
  function buildPresets() {
    var html = '';
    Object.keys(PRESETS).forEach(function (key) {
      var p = PRESETS[key];
      html += '<button type="button" class="tt-preset-btn' + (key === state.preset ? ' active' : '') +
        '" data-preset="' + key + '" style="border-left:4px solid ' + p.header + ';">' +
        escapeHtml(p.name) + '</button>';
    });
    presetGridEl.innerHTML = html;
  }

  presetGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.tt-preset-btn');
    if (!btn) return;
    state.preset = btn.dataset.preset;
    Array.prototype.forEach.call(presetGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    render();
    autoSave();
    toast('已切换主题：' + PRESETS[state.preset].name);
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  titleInput.addEventListener('input', function () { state.title = this.value; render(); autoSave(); });
  subtitleInput.addEventListener('input', function () { state.subtitle = this.value; render(); autoSave(); });

  daysSel.addEventListener('change', function () {
    pushUndo();
    readUIState();
    render();
    autoSave();
  });

  periodsInput.addEventListener('change', function () {
    pushUndo();
    readUIState();
    // 同步 times textarea
    timesTextarea.value = state.times.slice(0, state.periodsCount).join('\n');
    render();
    autoSave();
  });

  timesTextarea.addEventListener('input', function () {
    readUIState();
    render();
    autoSave();
  });

  [useAutoColorEl, showTimeEl, showTeacherEl, showRoomEl, showWeekEl, showGridEl].forEach(function (el) {
    el.addEventListener('change', function () { readUIState(); render(); autoSave(); });
  });

  radiusEl.addEventListener('input', function () {
    radiusValEl.textContent = this.value;
    readUIState();
    render();
    autoSave();
  });

  fontScaleEl.addEventListener('input', function () {
    fontScaleValEl.textContent = this.value + '%';
    readUIState();
    render();
    autoSave();
  });

  paperWidthEl.addEventListener('change', function () {
    readUIState();
    render();
    autoSave();
  });

  pngScaleEl.addEventListener('change', function () {
    state.pngScale = parseInt(this.value, 10) || 2;
    autoSave();
  });

  undoBtn.addEventListener('click', undo);
  redoBtn.addEventListener('click', redo);

  /* ============================================================
   * 批量解析
   * ============================================================ */
  var DAY_MAP = {
    '周一': 0, '星期一': 0, '一': 0, '1': 0, 'mon': 0,
    '周二': 1, '星期二': 1, '二': 1, '2': 1, 'tue': 1,
    '周三': 2, '星期三': 2, '三': 2, '3': 2, 'wed': 2,
    '周四': 3, '星期四': 3, '四': 3, '4': 3, 'thu': 3,
    '周五': 4, '星期五': 4, '五': 4, '5': 4, 'fri': 4,
    '周六': 5, '星期六': 5, '六': 5, '6': 5, 'sat': 5,
    '周日': 6, '星期日': 6, '星期天': 6, '周天': 6, '日': 6, '7': 6, 'sun': 6
  };

  function parseBatchText(text) {
    var lines = String(text || '').split(/\r?\n/);
    var added = 0, failed = 0;
    var parsedCells = {};

    lines.forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line || line.charAt(0) === '#') return;
      var tokens = line.split(/[\s,，、\t]+/).filter(Boolean);
      var day = -1, period = -1;
      var rest = [];

      tokens.forEach(function (tok) {
        var lower = tok.toLowerCase();
        if (day === -1 && DAY_MAP[lower] !== undefined) {
          day = DAY_MAP[lower];
          return;
        }
        if (period === -1 && /^\d+$/.test(tok)) {
          var num = parseInt(tok, 10);
          if (num >= 1 && num <= 12) {
            period = num - 1;
            return;
          }
        }
        rest.push(tok);
      });

      if (day === -1 || period === -1) {
        failed++;
        return;
      }

      var week = 'all';
      var rest2 = [];
      rest.forEach(function (tok) {
        if (/^(单|单周|odd)$/i.test(tok)) week = 'odd';
        else if (/^(双|双周|even)$/i.test(tok)) week = 'even';
        else if (/^(全|全周|all)$/i.test(tok)) week = 'all';
        else rest2.push(tok);
      });

      var course = rest2[0] || '';
      var teacher = rest2[1] || '';
      var room = rest2[2] || '';
      if (!course) { failed++; return; }
      parsedCells[cellKey(day, period)] = {
        course: course,
        teacher: teacher,
        room: room,
        week: week,
        color: ''
      };
      added++;
    });

    return { added: added, failed: failed, cells: parsedCells };
  }

  applyBatchBtn.addEventListener('click', function () {
    var text = batchTextarea.value.trim();
    if (!text) { toast('请粘贴课程数据'); return; }
    var res = parseBatchText(text);
    if (!res.added) {
      toast('未解析到有效课程，请检查格式');
      return;
    }
    pushUndo();
    state.cells = res.cells;
    render();
    autoSave();
    toast('已填充 ' + res.added + ' 节课程' + (res.failed ? '，' + res.failed + ' 行格式有误' : ''));
  });

  /* ============================================================
   * 示例数据
   * ============================================================ */
  function loadSample() {
    var sample = [
      [0, 0, '语文', '王老师', '101', 'all'],
      [0, 1, '数学', '张老师', '102', 'all'],
      [0, 2, '英语', '李老师', '201', 'all'],
      [0, 3, '物理', '赵老师', '301', 'all'],
      [0, 4, '化学', '陈老师', '302', 'all'],
      [0, 5, '生物', '刘老师', '303', 'all'],
      [0, 6, '体育', '孙老师', '操场', 'all'],
      [0, 7, '自习', '班主任', '本班', 'all'],

      [1, 0, '数学', '张老师', '102', 'all'],
      [1, 1, '语文', '王老师', '101', 'all'],
      [1, 2, '英语', '李老师', '201', 'all'],
      [1, 3, '历史', '周老师', '304', 'all'],
      [1, 4, '地理', '吴老师', '305', 'all'],
      [1, 5, '政治', '郑老师', '306', 'all'],
      [1, 6, '信息技术', '冯老师', '机房', 'all'],
      [1, 7, '班会', '班主任', '本班', 'all'],

      [2, 0, '英语', '李老师', '201', 'all'],
      [2, 1, '物理', '赵老师', '301', 'all'],
      [2, 2, '数学', '张老师', '102', 'all'],
      [2, 3, '化学', '陈老师', '302', 'all'],
      [2, 4, '语文', '王老师', '101', 'all'],
      [2, 5, '体育', '孙老师', '操场', 'all'],
      [2, 6, '音乐', '钱老师', '音乐室', '单'],
      [2, 7, '美术', '苏老师', '美术室', '双'],

      [3, 0, '语文', '王老师', '101', 'all'],
      [3, 1, '数学', '张老师', '102', 'all'],
      [3, 2, '历史', '周老师', '304', 'all'],
      [3, 3, '英语', '李老师', '201', 'all'],
      [3, 4, '物理', '赵老师', '301', 'all'],
      [3, 5, '生物', '刘老师', '303', 'all'],
      [3, 6, '体育', '孙老师', '操场', 'all'],
      [3, 7, '心理', '何老师', '307', 'all'],

      [4, 0, '数学', '张老师', '102', 'all'],
      [4, 1, '英语', '李老师', '201', 'all'],
      [4, 2, '语文', '王老师', '101', 'all'],
      [4, 3, '化学', '陈老师', '302', 'all'],
      [4, 4, '地理', '吴老师', '305', 'all'],
      [4, 5, '政治', '郑老师', '306', 'all'],
      [4, 6, '信息技术', '冯老师', '机房', 'all'],
      [4, 7, '自习', '班主任', '本班', 'all']
    ];

    var cells = {};
    sample.forEach(function (row) {
      cells[cellKey(row[0], row[1])] = {
        course: row[2],
        teacher: row[3],
        room: row[4],
        week: row[5],
        color: ''
      };
    });

    pushUndo();
    state.daysCount = 5;
    state.periodsCount = 8;
    state.cells = cells;
    syncUIFromState();
    render();
    autoSave();
    toast('已载入示例课程表');
  }

  sampleBtn.addEventListener('click', loadSample);

  clearAllBtn.addEventListener('click', function () {
    if (!Object.keys(state.cells).length) { toast('当前没有课程'); return; }
    pushUndo();
    state.cells = {};
    render();
    autoSave();
    toast('已清空全部课程');
  });

  /* ============================================================
   * JSON 保存/载入
   * ============================================================ */
  function serializeProject() {
    readUIState();
    return {
      version: 1,
      title: state.title,
      subtitle: state.subtitle,
      daysCount: state.daysCount,
      periodsCount: state.periodsCount,
      times: state.times,
      preset: state.preset,
      useAutoColor: state.useAutoColor,
      showTime: state.showTime,
      showTeacher: state.showTeacher,
      showRoom: state.showRoom,
      showWeekBadge: state.showWeekBadge,
      showGrid: state.showGrid,
      radius: state.radius,
      fontScale: state.fontScale,
      paperWidth: state.paperWidth,
      pngScale: state.pngScale,
      cells: state.cells
    };
  }

  function deserializeProject(d) {
    if (!d || typeof d !== 'object') throw new Error('无效的 JSON');
    state.title = d.title || '课程表';
    state.subtitle = d.subtitle || '';
    state.daysCount = Math.max(1, Math.min(7, parseInt(d.daysCount, 10) || 5));
    state.periodsCount = Math.max(1, Math.min(12, parseInt(d.periodsCount, 10) || 8));
    state.times = Array.isArray(d.times) ? d.times.slice(0, 12) : DEFAULT_TIMES.slice();
    while (state.times.length < state.periodsCount) {
      state.times.push(DEFAULT_TIMES[state.times.length] || ('第' + (state.times.length + 1) + '节'));
    }
    state.preset = (d.preset && PRESETS[d.preset]) ? d.preset : 'fresh';
    state.useAutoColor = d.useAutoColor !== false;
    state.showTime = d.showTime !== false;
    state.showTeacher = d.showTeacher !== false;
    state.showRoom = d.showRoom !== false;
    state.showWeekBadge = d.showWeekBadge !== false;
    state.showGrid = d.showGrid !== false;
    state.radius = parseInt(d.radius, 10) || 0;
    state.fontScale = parseInt(d.fontScale, 10) || 100;
    state.paperWidth = parseInt(d.paperWidth, 10) || 980;
    state.pngScale = parseInt(d.pngScale, 10) || 2;
    state.cells = (d.cells && typeof d.cells === 'object') ? d.cells : {};
  }

  saveJsonBtn.addEventListener('click', function () {
    var data = serializeProject();
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
      'timetable-' + Date.now() + '.json'
    );
    toast('已保存 JSON 工程');
  });

  loadJsonFile.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var d = JSON.parse(e.target.result);
        pushUndo();
        deserializeProject(d);
        syncUIFromState();
        render();
        autoSave();
        toast('已载入工程');
      } catch (err) {
        toast('载入失败：' + (err.message || err));
      }
    };
    reader.readAsText(f);
    this.value = '';
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'timetable_maker_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 15);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 15))); } catch (e) {}
  }

  function renderHistory() {
    if (!historyData.length) {
      historyListEl.innerHTML = '<div class="tt-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="tt-history-item" data-idx="' + idx + '" title="点击恢复该课表">' +
        ts + ' · ' + escapeHtml(h.data.title || '课程表') + '</div>';
    });
    historyListEl.innerHTML = html;
  }

  saveHistoryBtn.addEventListener('click', function () {
    var data = serializeProject();
    historyData.unshift({ data: data, time: Date.now() });
    if (historyData.length > 15) historyData.length = 15;
    saveHistoryList();
    renderHistory();
    toast('已存入历史');
  });

  historyListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.tt-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    pushUndo();
    deserializeProject(h.data);
    syncUIFromState();
    render();
    autoSave();
    toast('已恢复历史课表');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 自动保存草稿
   * ============================================================ */
  var DRAFT_KEY = 'timetable_maker_draft_v1';
  var autoSaveTimer = null;
  function autoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(serializeProject()));
      } catch (e) {}
    }, 400);
  }

  function loadDraft() {
    try {
      var s = localStorage.getItem(DRAFT_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      deserializeProject(d);
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 捕获画布与导出
   * ============================================================ */
  function capturePaper(scale) {
    scale = scale || state.pngScale || 2;
    return window.html2canvas(paperEl, {
      scale: scale,
      backgroundColor: getPreset().bg,
      useCORS: true,
      logging: false
    });
  }

  exportPngBtn.addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function') {
      toast('html2canvas.min.js 未加载');
      return;
    }
    readUIState();
    var scale = parseInt(pngScaleEl.value, 10) || 2;
    toast('正在生成 PNG...');
    setTimeout(function () {
      capturePaper(scale).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('PNG 导出失败'); return; }
          downloadBlob(blob, 'timetable-' + Date.now() + '.png');
          toast('已下载 PNG (' + scale + '×)');
        }, 'image/png');
      }).catch(function (err) {
        toast('PNG 导出失败：' + (err.message || err));
      });
    }, 100);
  });

  exportPdfBtn.addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function' || !window.jspdf || !window.jspdf.jsPDF) {
      toast('导出所需库未加载');
      return;
    }
    readUIState();
    toast('正在生成 PDF...');
    setTimeout(function () {
      capturePaper(2).then(function (canvas) {
        var jsPDF = window.jspdf.jsPDF;
        var isLandscape = canvas.width > canvas.height;
        var pdf = new jsPDF(isLandscape ? 'l' : 'p', 'mm', 'a4');
        var pageW = pdf.internal.pageSize.getWidth();
        var pageH = pdf.internal.pageSize.getHeight();
        var margin = 10;
        var availW = pageW - margin * 2;
        var availH = pageH - margin * 2;
        var ratio = canvas.width / canvas.height;
        var imgW = availW;
        var imgH = imgW / ratio;
        if (imgH > availH) {
          imgH = availH;
          imgW = imgH * ratio;
        }
        var x = (pageW - imgW) / 2;
        var y = (pageH - imgH) / 2;
        var imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', x, y, imgW, imgH);
        pdf.save('timetable-' + Date.now() + '.pdf');
        toast('已导出 PDF');
      }).catch(function (err) {
        toast('PDF 导出失败：' + (err.message || err));
      });
    }, 100);
  });

  printBtn.addEventListener('click', function () {
    window.print();
  });

  function getTimetableExportCSS(preset) {
    return '.tt-paper{background:' + preset.bg + ';color:' + preset.text + ';border-radius:' + state.radius + 'px;' +
      'padding:26px 28px 24px;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}\n' +
      '.tt-paper-title{text-align:center;font-size:24px;font-weight:800;letter-spacing:2px;margin-bottom:4px;color:' + preset.text + ';}\n' +
      '.tt-paper-subtitle{text-align:center;font-size:13px;color:' + preset.sub + ';margin-bottom:16px;}\n' +
      '.tt-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;}\n' +
      '.tt-table th,.tt-table td{border:1px solid ' + preset.border + ';padding:0;box-sizing:border-box;vertical-align:middle;text-align:center;position:relative;height:62px;}\n' +
      '.tt-table.no-grid th,.tt-table.no-grid td{border-color:transparent;}\n' +
      '.tt-table thead th{background:' + preset.header + ';color:' + preset.headerText + ';font-weight:700;font-size:14px;padding:8px 4px;height:auto;border-color:rgba(255,255,255,.25);}\n' +
      '.tt-table thead th.tt-th-time{width:82px;}\n' +
      '.tt-time-cell{background:' + preset.bg + ';color:' + preset.sub + ';font-size:11px;line-height:1.35;padding:4px 3px;}\n' +
      '.tt-period-num{display:block;font-weight:700;color:' + preset.text + ';font-size:12px;}\n' +
      '.tt-period-time{display:block;font-family:"SF Mono",Consolas,monospace;font-size:10px;color:' + preset.sub + ';}\n' +
      '.tt-cell{padding:4px 5px;}\n' +
      '.tt-empty{background:' + preset.cellBg + ';opacity:.55;}\n' +
      '.tt-cell-inner{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:52px;padding:3px 4px;border-radius:6px;box-sizing:border-box;width:100%;height:100%;}\n' +
      '.tt-course{font-weight:700;font-size:13px;line-height:1.25;color:' + preset.text + ';word-break:break-all;}\n' +
      '.tt-meta{font-size:10px;color:' + preset.sub + ';line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;}\n' +
      '.tt-week-badge{position:absolute;top:3px;right:4px;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.85);color:inherit;border:1px solid rgba(0,0,0,.12);line-height:1.2;}\n' +
      '.tt-week-odd{background:rgba(251,191,36,.9);color:#422006;}\n' +
      '.tt-week-even{background:rgba(96,165,250,.9);color:#0c1e3e;}';
  }

  exportHtmlBtn.addEventListener('click', function () {
    readUIState();
    var preset = getPreset();
    var css = getTimetableExportCSS(preset);
    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(state.title || '课程表') + '</title>\n' +
      '<style>\n' +
      'body{margin:0;padding:24px;background:#e5e7eb;display:flex;justify-content:center;align-items:flex-start;min-height:100vh;box-sizing:border-box;}\n' +
      '.tt-paper{width:' + state.paperWidth + 'px;max-width:100%;box-shadow:0 8px 32px rgba(0,0,0,.14);}\n' +
      css + '\n' +
      '@media print{body{padding:0;background:#fff;} .tt-paper{box-shadow:none;width:100%;max-width:none;}}\n' +
      '</style>\n</head>\n<body>\n<div class="tt-paper">' + paperEl.innerHTML + '</div>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'timetable-' + Date.now() + '.html');
    toast('已导出独立 HTML');
  });

  exportCsvBtn.addEventListener('click', function () {
    readUIState();
    var days = DAYS_ALL.slice(0, state.daysCount);
    var rows = [['节次', '时间'].concat(days)];
    for (var pi = 0; pi < state.periodsCount; pi++) {
      var row = ['第' + (pi + 1) + '节', state.times[pi] || ''];
      for (var di = 0; di < state.daysCount; di++) {
        var cell = state.cells[cellKey(di, pi)];
        if (cell && cell.course) {
          var parts = [cell.course];
          if (cell.teacher) parts.push(cell.teacher);
          if (cell.room) parts.push(cell.room);
          if (cell.week === 'odd') parts.push('单周');
          if (cell.week === 'even') parts.push('双周');
          row.push(parts.join(' '));
        } else {
          row.push('');
        }
      }
      rows.push(row);
    }

    var csv = '';
    if (window.Papa && typeof window.Papa.unparse === 'function') {
      csv = window.Papa.unparse(rows);
    } else {
      csv = rows.map(function (r) {
        return r.map(function (c) {
          c = String(c == null ? '' : c);
          return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
        }).join(',');
      }).join('\n');
    }
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'timetable-' + Date.now() + '.csv');
    toast('已导出 CSV 课程清单');
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (!modalEl.hidden) {
      if (e.key === 'Escape') closeModal();
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        readUIState();
        render();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      readUIState();
      render();
      toast('已刷新预览');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      exportPngBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      window.print();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildPresets();
  renderHistory();

  if (!loadDraft()) {
    // 首次加载示例
    loadSample();
  } else {
    syncUIFromState();
    render();
  }
  updateUndoRedoUI();
})();
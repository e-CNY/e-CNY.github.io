/* js/sitting-reminder.js - Day.js 增强版 */
(function () {
  'use strict';

  /* ================= Day.js 初始化 ================= */
  var DJ = window.dayjs || null;

  /* ================= 通用工具 ================= */
  function $(id) { return document.getElementById(id); }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('tt-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtMS(ms) {
    ms = Math.max(0, ms);
    var total = Math.floor(ms / 1000);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return pad2(m) + ':' + pad2(s);
  }

  function fmtSW(ms) {
    ms = Math.max(0, ms);
    var total = Math.floor(ms / 1000);
    var m = Math.floor(total / 60);
    var s = total % 60;
    var cs = Math.floor((ms % 1000) / 10);
    return pad2(m) + ':' + pad2(s) + '.' + pad2(cs);
  }

  function todayStr() {
    if (DJ) return DJ().format('YYYY-MM-DD');
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  /* ================= 顶部实时时钟 & 日夜模式 ================= */
  var headerTimer = setInterval(function () {
    var timeEl = $('tt-header-time');
    var dayProgEl = $('tt-day-progress');
    if (!timeEl) return;
    
    var now = DJ ? DJ() : new Date();
    if (DJ) {
      timeEl.textContent = now.format('HH:mm:ss');
      var totalMinutes = now.hour() * 60 + now.minute();
      var pct = (totalMinutes / 1440) * 100;
      if (dayProgEl) dayProgEl.style.width = pct + '%';
    } else {
      timeEl.textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
      var pct2 = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
      if (dayProgEl) dayProgEl.style.width = pct2 + '%';
    }
  }, 1000);

  /* ================= 主题 ================= */
  var themeKey = 'tt_theme_v2';
  var themeMode = 'auto'; // light | dark | auto
  var theme = 'light';
  
  try { themeMode = localStorage.getItem(themeKey) || 'auto'; } catch (e) {}
  
  function applyTheme() {
    var isDark = false;
    if (themeMode === 'dark') isDark = true;
    else if (themeMode === 'auto') {
      var hour = DJ ? DJ().hour() : new Date().getHours();
      // 19点到早6点自动深色
      if (hour >= 19 || hour < 6) isDark = true;
    }
    
    theme = isDark ? 'dark' : 'light';
    document.body.classList.toggle('theme-dark', isDark);
    var btn = $('btn-theme');
    if (btn) {
      if (themeMode === 'auto') btn.textContent = '🌗';
      else btn.textContent = isDark ? '☀️' : '🌙';
      btn.title = themeMode === 'auto' ? '当前：跟随时间自动切换' : '当前：手动切换';
    }
    
    if (document.querySelector('#panel-stats.active')) renderStats();
  }

  applyTheme();
  // 自动模式下，每分钟检查一次是否跨越了日夜分界线
  setInterval(function () {
    if (themeMode === 'auto') applyTheme();
  }, 60000);

  $('btn-theme').addEventListener('click', function () {
    if (themeMode === 'auto') {
      themeMode = 'light';
      showToast('已切换为：手动日间模式');
    } else if (themeMode === 'light') {
      themeMode = 'dark';
      showToast('已切换为：手动夜间模式');
    } else {
      themeMode = 'auto';
      showToast('已切换为：自动跟随时间');
    }
    try { localStorage.setItem(themeKey, themeMode); } catch (e) {}
    applyTheme();
  });

  /* ================= 标题闪烁 ================= */
  var originalTitle = document.title;
  var flashTimer = null;
  var flashState = false;
  function startFlashTitle(msg) {
    if (!document.hidden) return;
    stopFlashTitle();
    flashTimer = setInterval(function () {
      document.title = flashState ? originalTitle : '🔔 ' + msg;
      flashState = !flashState;
    }, 800);
  }
  function stopFlashTitle() {
    if (flashTimer) clearInterval(flashTimer);
    flashTimer = null;
    document.title = originalTitle;
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) stopFlashTitle();
  });

  /* ================= 桌面通知 & 屏幕常亮 ================= */
  function updateNotifyBtn() {
    var btn = $('btn-notify');
    if (!btn) return;
    if (!('Notification' in window)) {
      btn.style.opacity = '.4'; btn.title = '浏览器不支持桌面通知'; return;
    }
    if (Notification.permission === 'granted') {
      btn.classList.add('active'); btn.title = '桌面通知已开启';
    } else if (Notification.permission === 'denied') {
      btn.style.opacity = '.4'; btn.title = '桌面通知已被拒绝';
    } else {
      btn.title = '点击开启桌面通知';
    }
  }

  $('btn-notify').addEventListener('click', function () {
    if (!('Notification' in window)) { showToast('浏览器不支持'); return; }
    if (Notification.permission === 'granted') { showToast('✅ 通知已开启'); return; }
    if (Notification.permission === 'denied') { showToast('已被拒绝，请在设置中开启'); return; }
    Notification.requestPermission().then(function (result) {
      updateNotifyBtn();
      showToast(result === 'granted' ? '✅ 通知已开启' : '通知权限未授予');
    });
  });

  function sendNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden) return;
    try {
      var n = new Notification(title, { body: body, silent: true, tag: 'tt-alarm' });
      setTimeout(function () { n.close(); }, 6000);
    } catch (e) {}
  }
  updateNotifyBtn();

  var wakeLock = null;
  function updateWakeBtn() {
    var btn = $('btn-wake');
    if (!btn) return;
    if (wakeLock) { btn.classList.add('active'); btn.title = '屏幕常亮开启'; }
    else { btn.classList.remove('active'); btn.title = '开启屏幕常亮'; }
  }
  $('btn-wake').addEventListener('click', async function () {
    if (wakeLock) {
      try { await wakeLock.release(); } catch (e) {}
      wakeLock = null; updateWakeBtn(); showToast('已关闭常亮'); return;
    }
    if (!('wakeLock' in navigator)) { showToast('浏览器不支持'); return; }
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', function () { wakeLock = null; updateWakeBtn(); });
      updateWakeBtn(); showToast('✅ 屏幕常亮已开启');
    } catch (e) { showToast('开启失败：' + e.message); }
  });

  /* ================= 声音系统 ================= */
  var audioCtx = null;
  var volume = 0.88;
  var soundType = 'chime';
  var customAudioUrl = null;
  var customAudioEl = null;

  function getAudioCtx() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  function playDefaultChime() {
    var ctx = getAudioCtx(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var peak = Math.max(0.0001, volume * 0.4), now = ctx.currentTime;
    [0, 0.3].forEach(function (offset) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 880;
      osc.connect(gain); gain.connect(ctx.destination);
      var t = now + offset;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.start(t); osc.stop(t + 0.22);
    });
  }

  function playBell() {
    var ctx = getAudioCtx(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var peak = Math.max(0.0001, volume * 0.32), now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = f;
      osc.connect(gain); gain.connect(ctx.destination);
      var t = now + i * 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak / (i + 1), t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.start(t); osc.stop(t + 0.95);
    });
  }

  function playClickSound() {
    var ctx = getAudioCtx(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var peak = Math.max(0.0001, volume * 0.6), now = ctx.currentTime;
    var bufferSize = ctx.sampleRate * 0.15;
    var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 4);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 1200;
    var gain = ctx.createGain(); gain.gain.setValueAtTime(peak, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start(now);
    var osc = ctx.createOscillator(), g2 = ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(200, now); osc.frequency.exponentialRampToValueAtTime(80, now + 0.1);
    g2.gain.setValueAtTime(peak * 0.5, now); g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g2); g2.connect(ctx.destination); osc.start(now); osc.stop(now + 0.13);
  }

  function playElectronic() {
    var ctx = getAudioCtx(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    var peak = Math.max(0.0001, volume * 0.35), now = ctx.currentTime;
    [440, 587.33, 880, 1318.51].forEach(function (f, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = f;
      osc.connect(gain); gain.connect(ctx.destination);
      var t = now + i * 0.08;
      gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(peak, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.start(t); osc.stop(t + 0.2);
    });
  }

  function playAlarm() {
    if (soundType === 'custom' && customAudioEl) {
      try {
        customAudioEl.currentTime = 0; customAudioEl.volume = volume;
        var p = customAudioEl.play(); if (p && p.catch) p.catch(function () { playDefaultChime(); });
        return;
      } catch (e) {}
    }
    if (soundType === 'bell') return playBell();
    if (soundType === 'click') return playClickSound();
    if (soundType === 'electronic') return playElectronic();
    playDefaultChime();
  }

  // 音量
  $('sr-volume').addEventListener('input', function () {
    volume = parseInt(this.value, 10) / 100;
    $('sr-volume-val').textContent = this.value + '%';
    if (customAudioEl) customAudioEl.volume = volume;
  });

  // 声音类型
  document.querySelectorAll('input[name="sr-sound"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (!radio.checked) return;
      soundType = radio.value;
      if (soundType === 'custom' && !customAudioEl) showToast('请先上传自定义铃声');
    });
  });

  // 自定义音频
  function clearCustomAudio() {
    if (customAudioUrl) { URL.revokeObjectURL(customAudioUrl); customAudioUrl = null; }
    customAudioEl = null; $('sr-audio-file').value = ''; $('sr-audio-name').textContent = '';
    $('sr-audio-clear').hidden = true; $('sr-custom-radio-label').hidden = true;
    if (soundType === 'custom') {
      soundType = 'chime';
      var r = document.querySelector('input[name="sr-sound"][value="chime"]');
      if (r) r.checked = true;
    }
  }

  $('sr-audio-file').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('文件超过 5MB'); this.value = ''; return; }
    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    customAudioUrl = URL.createObjectURL(file);
    customAudioEl = new Audio(customAudioUrl);
    customAudioEl.volume = volume;

    customAudioEl.addEventListener('loadedmetadata', function () {
      if (customAudioEl.duration > 30) { showToast('音频超过 30 秒'); clearCustomAudio(); return; }
      $('sr-audio-name').textContent = file.name;
      $('sr-audio-clear').hidden = false; $('sr-custom-radio-label').hidden = false;
      document.querySelector('input[name="sr-sound"][value="custom"]').checked = true;
      soundType = 'custom'; showToast('✅ 已加载');
    }, { once: true });

    customAudioEl.addEventListener('error', function () { showToast('无法播放该音频'); clearCustomAudio(); }, { once: true });
  });

  $('sr-audio-clear').addEventListener('click', function () { clearCustomAudio(); showToast('已清除'); });
  $('btn-test-sound').addEventListener('click', playAlarm);

  /* ================= 数据统计 ================= */
  var STATS_KEY = 'tt_stats_v2'; // 结构升级，记录详细时间戳
  var stats = { days: {} };

  function loadStats() {
    try {
      var raw = localStorage.getItem(STATS_KEY) || localStorage.getItem('tt_stats_v1');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.days) stats = parsed;
      }
    } catch (e) {}
  }
  function saveStats() {
    try {
      var keys = Object.keys(stats.days).sort();
      if (keys.length > 60) keys.slice(0, keys.length - 60).forEach(function (k) { delete stats.days[k]; });
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) {}
  }
  function getDayStats(dateStr) {
    if (!stats.days[dateStr]) {
      stats.days[dateStr] = {
        sit: { rounds: 0, sitSeconds: 0, moveSeconds: 0, standSeconds: 0 },
        pomodoro: { workCount: 0, workSeconds: 0, breakCount: 0, breakSeconds: 0, logs: [] }
      };
    }
    if (!stats.days[dateStr].pomodoro.logs) stats.days[dateStr].pomodoro.logs = [];
    return stats.days[dateStr];
  }
  loadStats();

  /* ================= Tabs & 键盘快捷键 ================= */
  var tabs = document.querySelectorAll('.tt-tab');
  var panels = document.querySelectorAll('.tt-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      var target = $(tab.dataset.target);
      if (target) target.classList.add('active');
      if (tab.dataset.target === 'panel-stats') renderStats();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input, textarea, select')) return;
    if (e.key === ' ' || e.code === 'Space') {
      var activeTab = document.querySelector('.tt-tab.active');
      if (!activeTab) return;
      var target = activeTab.dataset.target;
      if (target === 'panel-sit') {
        var startBtn = $('btn-start');
        var pauseBtn = $('btn-pause');
        if (!startBtn.disabled) { e.preventDefault(); startBtn.click(); }
        else if (!pauseBtn.disabled) { e.preventDefault(); pauseBtn.click(); }
      } else if (target === 'panel-stopwatch') { $('sw-start').click(); }
      else if (target === 'panel-countdown') {
        var cdS = $('cd-start'); var cdP = $('cd-pause');
        if (cdS && !cdS.disabled) cdS.click(); else if (cdP && !cdP.disabled) cdP.click();
      } else if (target === 'panel-pomodoro') { $('pm-start').click(); }
    }
  });

  /* ================= 1. 久坐提醒 ================= */
  var PHASES = [
    { key: 'sit', label: '坐下', emoji: '🪑' },
    { key: 'move', label: '活动', emoji: '🚶' },
    { key: 'stand', label: '站立', emoji: '🧍' }
  ];
  var DUR_KEY = 'sitting-reminder-durations-v1';
  var DEFAULTS = { sit: 40, move: 3, stand: 20 };
  var R = 45, C = 2 * Math.PI * R;

  var durations = Object.assign({}, DEFAULTS);
  var srIndex = 0, srState = 'idle', srRemaining = 0, srEndTime = 0, srTimer = null;

  var cards = document.querySelectorAll('.sr-card');
  var srInputs = document.querySelectorAll('.sr-label input');
  var srStatus = $('sr-status');

  try {
    var saved = JSON.parse(localStorage.getItem(DUR_KEY) || '{}');
    PHASES.forEach(function (p) {
      if (typeof saved[p.key] === 'number') {
        durations[p.key] = saved[p.key];
        var input = Array.from(srInputs).find(function (i) { return i.dataset.phase === p.key; });
        if (input) input.value = saved[p.key];
      }
    });
  } catch (e) {}

  document.querySelectorAll('.sr-ring-progress').forEach(function (el) {
    el.style.strokeDasharray = String(C); el.style.strokeDashoffset = '0';
  });

  function srFmt(ms) {
    var total = Math.ceil(ms / 1000), m = Math.floor(total / 60), s = total % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function srReadInputs() {
    srInputs.forEach(function (input) { durations[input.dataset.phase] = Math.max(0, parseInt(input.value, 10) || 0); });
    try { localStorage.setItem(DUR_KEY, JSON.stringify(durations)); } catch (e) {}
  }
  function srFirstNonZero() {
    for (var i = 0; i < PHASES.length; i++) if (durations[PHASES[i].key] > 0) return i;
    return -1;
  }
  function srNextNonZero(from) {
    for (var i = 1; i <= PHASES.length; i++) {
      var idx = (from + i) % PHASES.length;
      if (durations[PHASES[idx].key] > 0) return idx;
    }
    return -1;
  }
  function srUpdateRing(idx, rem, dur) {
    var card = cards[idx];
    var circle = card.querySelector('.sr-ring-progress');
    var timeEl = card.querySelector('.sr-time');
    var total = dur * 60000;
    var progress = total > 0 ? Math.max(0, Math.min(1, rem / total)) : 0;
    circle.style.strokeDashoffset = String(C * (1 - progress));
    timeEl.textContent = dur > 0 ? srFmt(rem) : '跳过';
  }
  function srRenderToday() {
    var today = getDayStats(todayStr());
    $('sr-today-rounds').textContent = today.sit.rounds;
    $('sr-today-sit').textContent = Math.floor(today.sit.sitSeconds / 60);
    $('sr-today-stand').textContent = Math.floor(today.sit.standSeconds / 60);
    $('sr-today-move').textContent = Math.floor(today.sit.moveSeconds / 60);
  }
  function srRender() {
    PHASES.forEach(function (p, i) {
      var isCurrent = srState !== 'idle' && i === srIndex;
      srUpdateRing(i, isCurrent ? srRemaining : durations[p.key] * 60000, durations[p.key]);
      cards[i].classList.toggle('active', isCurrent);
      cards[i].classList.toggle('dimmed', srState !== 'idle' && !isCurrent);
    });
    if (srState === 'idle') srStatus.textContent = '';
    else {
      var next = srNextNonZero(srIndex);
      var nextStr = next !== -1 ? ' · 下一阶段：' + PHASES[next].label : '';
      srStatus.textContent = PHASES[srIndex].emoji + ' ' + PHASES[srIndex].label +
        ' · ' + (srState === 'paused' ? '已暂停' : '进行中') + ' · 剩余 ' + srFmt(srRemaining) + nextStr;
    }
    $('btn-start').disabled = srState === 'running';
    $('btn-pause').disabled = srState !== 'running';
    $('btn-stop').disabled = srState === 'idle';
    srInputs.forEach(function (i) { i.disabled = srState !== 'idle'; });
  }
  function srTick() {
    if (srState !== 'running') return;
    srRemaining = Math.max(0, srEndTime - Date.now());
    if (srRemaining <= 0) { srOnDone(); return; }
    srUpdateRing(srIndex, srRemaining, durations[PHASES[srIndex].key]);
    var next = srNextNonZero(srIndex);
    var nextStr = next !== -1 ? ' · 下一阶段：' + PHASES[next].label : '';
    srStatus.textContent = PHASES[srIndex].emoji + ' ' + PHASES[srIndex].label +
      ' · 进行中 · 剩余 ' + srFmt(srRemaining) + nextStr;
  }
  function srOnDone() {
    playAlarm();
    var finishedPhaseKey = PHASES[srIndex].key;
    var today = getDayStats(todayStr());
    var dur = durations[finishedPhaseKey];
    if (dur > 0) {
      if (finishedPhaseKey === 'sit') today.sit.sitSeconds += dur * 60;
      else if (finishedPhaseKey === 'move') today.sit.moveSeconds += dur * 60;
      else if (finishedPhaseKey === 'stand') today.sit.standSeconds += dur * 60;
    }
    if (finishedPhaseKey === 'stand') { today.sit.rounds++; }
    saveStats(); srRenderToday();

    sendNotification('久坐提醒', PHASES[srIndex].label + '阶段结束，切换到下一阶段');
    startFlashTitle(PHASES[srIndex].label + '结束');

    var next = srNextNonZero(srIndex);
    if (next === -1) { $('btn-stop').click(); srStatus.textContent = '所有阶段都已结束'; return; }
    srIndex = next;
    srRemaining = durations[PHASES[srIndex].key] * 60000;
    srEndTime = Date.now() + srRemaining;
    srRender(); srTick();
  }

  $('btn-start').addEventListener('click', function () {
    srReadInputs();
    if (srFirstNonZero() === -1) { srStatus.textContent = '未设置任何时间。'; return; }
    var ctx = getAudioCtx(); if (ctx && ctx.state === 'suspended') ctx.resume();
    if (srState === 'idle') {
      srIndex = srFirstNonZero();
      srRemaining = durations[PHASES[srIndex].key] * 60000;
    }
    srEndTime = Date.now() + srRemaining;
    srState = 'running';
    if (srTimer) clearInterval(srTimer);
    srTimer = setInterval(srTick, 100);
    srRender(); srTick();
  });

  $('btn-pause').addEventListener('click', function () {
    if (srState !== 'running') return;
    srRemaining = Math.max(0, srEndTime - Date.now());
    srState = 'paused';
    if (srTimer) clearInterval(srTimer);
    srRender();
  });

  $('btn-stop').addEventListener('click', function () {
    srState = 'idle';
    if (srTimer) clearInterval(srTimer);
    srTimer = null; srReadInputs();
    srIndex = srFirstNonZero();
    if (srIndex === -1) srIndex = 0;
    srRemaining = durations[PHASES[srIndex].key] * 60000;
    srRender();
  });

  srInputs.forEach(function (input) {
    input.addEventListener('input', function () {
      if (srState === 'idle') { srReadInputs(); srRender(); }
    });
  });
  srRender(); srRenderToday();

  /* ================= 2. 秒表 ================= */
  var swTime = 0, swRunning = false, swTimer = null, swLastLap = 0, swLaps = [];
  function swUpdate() { $('sw-display').textContent = fmtSW(swTime); }
  function swRenderLaps() {
    var list = $('sw-laps');
    if (swLaps.length === 0) { list.innerHTML = ''; return; }
    var total = swLaps.reduce(function (a, l) { return a + l.diff; }, 0);
    var avg = total / swLaps.length;
    list.innerHTML = swLaps.map(function (l, i) {
      var cls = '';
      if (swLaps.length >= 2) {
        if (l.diff < avg * 0.8) cls = 'fast'; else if (l.diff > avg * 1.2) cls = 'slow';
      }
      return '<li class="' + cls + '"><span>计次 ' + (i + 1) + '</span><span>+' + fmtSW(l.diff) + '</span><span>' + fmtSW(l.total) + '</span></li>';
    }).join('');
  }

  $('sw-start').addEventListener('click', function () {
    if (swRunning) {
      swRunning = false; clearInterval(swTimer); swTimer = null;
      this.textContent = '继续'; $('sw-lap').disabled = true;
    } else {
      swRunning = true;
      var startTime = Date.now() - swTime;
      swTimer = setInterval(function () { swTime = Date.now() - startTime; swUpdate(); }, 30);
      this.textContent = '暂停'; $('sw-lap').disabled = false;
      $('sw-reset').disabled = false; $('sw-export').disabled = swLaps.length === 0;
    }
  });

  $('sw-lap').addEventListener('click', function () {
    var lapTime = swTime - swLastLap;
    swLastLap = swTime; swLaps.push({ diff: lapTime, total: swTime });
    swRenderLaps(); $('sw-export').disabled = false;
  });

  $('sw-reset').addEventListener('click', function () {
    swRunning = false; clearInterval(swTimer); swTimer = null;
    swTime = 0; swLastLap = 0; swLaps = []; swUpdate(); swRenderLaps();
    $('sw-start').textContent = '开始'; $('sw-lap').disabled = true;
    $('sw-reset').disabled = true; $('sw-export').disabled = true;
  });

  $('sw-export').addEventListener('click', function () {
    if (swLaps.length === 0) { showToast('无记录'); return; }
    var lines = ['计次,累计时间,单圈时间'];
    swLaps.forEach(function (l, i) { lines.push((i + 1) + ',' + fmtSW(l.total) + ',' + fmtSW(l.diff)); });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob); var a = document.createElement('a');
    a.href = url; a.download = 'stopwatch-' + todayStr() + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 800);
    showToast('📤 已导出');
  });
  swUpdate();

  /* ================= 3. 倒计时（新增绝对时间倒计时） ================= */
  var cdMode = 'normal'; // normal | target
  var cdTime = 0, cdTotal = 0, cdEndTime = 0, cdTimer = null, cdRunning = false;
  var cdProgress = document.querySelector('.cd-progress');
  
  cdProgress.style.strokeDasharray = String(C);
  cdProgress.style.strokeDashoffset = String(C);

  $('cd-mode-normal').addEventListener('click', function () {
    if (cdRunning) return showToast('计时中无法切换');
    cdMode = 'normal';
    $('cd-mode-normal').classList.add('active');
    $('cd-mode-target').classList.remove('active');
    $('cd-normal-wrap').hidden = false;
    $('cd-target-wrap').hidden = true;
  });

  $('cd-mode-target').addEventListener('click', function () {
    if (cdRunning) return showToast('计时中无法切换');
    cdMode = 'target';
    $('cd-mode-target').classList.add('active');
    $('cd-mode-normal').classList.remove('active');
    $('cd-normal-wrap').hidden = true;
    $('cd-target-wrap').hidden = false;
    // 默认填充今天下班时间
    if (!document.getElementById('cd-target-time').value) {
      var target = DJ ? DJ().hour(18).minute(0).second(0) : new Date(new Date().setHours(18,0,0,0));
      if (DJ && target.isBefore(DJ())) target = target.add(1, 'day');
      document.getElementById('cd-target-time').value = DJ 
        ? target.format('YYYY-MM-DDTHH:mm') 
        : new Date(target.getTime() - target.getTimezoneOffset() * 60000).toISOString().slice(0,16);
    }
  });

  function cdUpdate() {
    var total = Math.ceil(cdTime / 1000);
    var m = Math.floor(total / 60), s = total % 60;
    $('cd-display').textContent = pad2(m) + ':' + pad2(s);
    if (cdTotal > 0) {
      var progress = Math.max(0, Math.min(1, cdTime / cdTotal));
      cdProgress.style.strokeDashoffset = String(C * (1 - progress));
    } else {
      cdProgress.style.strokeDashoffset = String(C);
    }
  }

  function cdStopTimer() {
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    cdRunning = false;
  }

  function cdStartFrom(ms) {
    cdTime = ms; cdTotal = ms; cdEndTime = Date.now() + ms; cdRunning = true;
    $('cd-start').disabled = true; $('cd-pause').disabled = false;
    if (cdTimer) clearInterval(cdTimer);
    cdTimer = setInterval(function () {
      cdTime = Math.max(0, cdEndTime - Date.now());
      cdUpdate();
      if (cdTime === 0) {
        cdStopTimer(); $('cd-start').disabled = false; $('cd-pause').disabled = true;
        playAlarm(); sendNotification('倒计时结束', '设定的计时已完成');
        startFlashTitle('倒计时结束'); showToast('⏰ 倒计时结束！');
      }
    }, 100);
    cdUpdate();
  }

  $('cd-start').addEventListener('click', function () {
    var ctx = getAudioCtx(); if (ctx && ctx.state === 'suspended') ctx.resume();
    if (cdRunning) return;
    
    if (cdTime <= 0) {
      if (cdMode === 'normal') {
        var m = parseInt($('cd-min').value, 10) || 0;
        var s = parseInt($('cd-sec').value, 10) || 0;
        if (m === 0 && s === 0) return showToast('请设置时间');
        cdStartFrom((m * 60 + s) * 1000);
      } else {
        var targetVal = $('cd-target-time').value;
        if (!targetVal) return showToast('请选择目标时间');
        var targetMs = DJ ? DJ(targetVal).valueOf() : new Date(targetVal).getTime();
        var diff = targetMs - Date.now();
        if (diff <= 0) return showToast('目标时间已过');
        cdStartFrom(diff);
      }
    } else {
      cdStartFrom(cdTime);
    }
  });

  $('cd-pause').addEventListener('click', function () {
    if (!cdRunning) return;
    cdTime = Math.max(0, cdEndTime - Date.now());
    cdStopTimer(); $('cd-start').disabled = false; $('cd-pause').disabled = true;
  });

  $('cd-reset').addEventListener('click', function () {
    cdStopTimer(); cdTime = 0; cdTotal = 0;
    $('cd-start').disabled = false; $('cd-pause').disabled = true;
    cdUpdate();
  });

  document.querySelectorAll('.cd-presets button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (cdRunning) cdStopTimer();
      var secs = parseInt(btn.dataset.preset, 10);
      $('cd-min').value = Math.floor(secs / 60); $('cd-sec').value = secs % 60;
      cdTime = 0; cdTotal = 0; cdUpdate();
      var ctx = getAudioCtx(); if (ctx && ctx.state === 'suspended') ctx.resume();
      cdStartFrom(secs * 1000);
    });
  });
  cdUpdate();

  /* ================= 4. 番茄钟（增强） ================= */
  var pm = { mode: 'work', remaining: 0, total: 0, endTime: 0, running: false, timer: null, cycleCount: 0 };
  var pmProgress = document.querySelector('.pm-progress');
  pmProgress.style.strokeDasharray = String(C);
  pmProgress.style.strokeDashoffset = String(C);

  function pmGetConfig() {
    return {
      work: Math.max(1, parseInt($('pm-work-min').value, 10) || 25) * 60000,
      short: Math.max(1, parseInt($('pm-short-min').value, 10) || 5) * 60000,
      long: Math.max(1, parseInt($('pm-long-min').value, 10) || 15) * 60000,
      interval: Math.max(2, parseInt($('pm-long-interval').value, 10) || 4)
    };
  }

  function pmUpdate() {
    var total = Math.ceil(pm.remaining / 1000);
    var m = Math.floor(total / 60), s = total % 60;
    $('pm-display').textContent = pad2(m) + ':' + pad2(s);
    if (pm.total > 0) {
      var progress = Math.max(0, Math.min(1, pm.remaining / pm.total));
      pmProgress.style.strokeDashoffset = String(C * (1 - progress));
    } else pmProgress.style.strokeDashoffset = String(C);

    var label = pm.mode === 'work' ? '专注时间' : (pm.mode === 'short-break' ? '短休息' : '长休息');
    $('pm-status').textContent = label;
    if (pm.running || pm.remaining > 0) document.title = label + ' ' + pad2(m) + ':' + pad2(s) + ' · ' + originalTitle;
    else document.title = originalTitle;
  }

  function pmStopTimer() { if (pm.timer) { clearInterval(pm.timer); pm.timer = null; } pm.running = false; }
  function pmStartTimer() {
    pm.endTime = Date.now() + pm.remaining; pm.running = true;
    $('pm-start').textContent = '暂停'; $('pm-skip').disabled = false;
    if (pm.timer) clearInterval(pm.timer);
    pm.timer = setInterval(function () {
      pm.remaining = Math.max(0, pm.endTime - Date.now());
      pmUpdate();
      if (pm.remaining === 0) { pmStopTimer(); pmOnPhaseComplete(); }
    }, 100);
    pmUpdate();
  }

  function pmOnPhaseComplete() {
    playAlarm();
    sendNotification('番茄钟', pm.mode === 'work' ? '专注结束，休息一下' : '休息结束，继续工作');
    startFlashTitle(pm.mode === 'work' ? '专注结束' : '休息结束');

    var today = getDayStats(todayStr());
    var cfg = pmGetConfig();

    if (pm.mode === 'work') {
      today.pomodoro.workCount++;
      today.pomodoro.workSeconds += Math.round(cfg.work / 1000);
      // 记录详细日志 (Dayjs 格式化时间)
      var endTimeStr = DJ ? DJ().format('HH:mm') : new Date().toTimeString().slice(0,5);
      var startTimeStr = DJ ? DJ(Date.now() - cfg.work).format('HH:mm') : new Date(Date.now() - cfg.work).toTimeString().slice(0,5);
      today.pomodoro.logs.push({ start: startTimeStr, end: endTimeStr, duration: Math.round(cfg.work / 60000) });
      if (today.pomodoro.logs.length > 50) today.pomodoro.logs.shift(); // 限制数量
      
      saveStats(); pmRenderToday();
      pm.cycleCount++;
      if (pm.cycleCount >= cfg.interval) { pm.mode = 'long-break'; pm.total = cfg.long; pm.remaining = cfg.long; }
      else { pm.mode = 'short-break'; pm.total = cfg.short; pm.remaining = cfg.short; }
      showToast('🎉 专注完成！' + (pm.mode === 'long-break' ? '进入长休息' : '休息 ' + Math.round(cfg.short / 60000) + ' 分钟'));
    } else {
      today.pomodoro.breakCount++;
      today.pomodoro.breakSeconds += Math.round(pm.total / 1000);
      saveStats();
      if (pm.mode === 'long-break') pm.cycleCount = 0;
      pm.mode = 'work'; pm.total = cfg.work; pm.remaining = cfg.work;
      showToast('☕ 休息结束，开始专注');
    }
    pmUpdate(); pmStartTimer();
  }

  function pmRenderToday() {
    var today = getDayStats(todayStr());
    $('pm-today-count').textContent = today.pomodoro.workCount;
    $('pm-today-min').textContent = Math.floor(today.pomodoro.workSeconds / 60);
    // 渲染日志列表
    var logsEl = $('pm-logs');
    if (today.pomodoro.logs.length === 0) {
      logsEl.innerHTML = '';
    } else {
      logsEl.innerHTML = today.pomodoro.logs.slice().reverse().map(function(log) {
        return '<div class="pm-log-item"><span>' + log.start + ' - ' + log.end + '</span><span>' + log.duration + ' 分钟</span></div>';
      }).join('');
    }
  }

  $('pm-start').addEventListener('click', function () {
    var ctx = getAudioCtx(); if (ctx && ctx.state === 'suspended') ctx.resume();
    if (pm.running) {
      pm.remaining = Math.max(0, pm.endTime - Date.now());
      pmStopTimer(); this.textContent = '继续'; $('pm-skip').disabled = true;
      return;
    }
    if (pm.remaining <= 0) {
      var cfg = pmGetConfig(); pm.mode = 'work'; pm.total = cfg.work; pm.remaining = cfg.work;
    }
    pmStartTimer();
  });

  $('pm-skip').addEventListener('click', function () {
    if (!pm.running && pm.remaining === 0) return;
    pmStopTimer(); pm.remaining = 0; pmOnPhaseComplete();
  });

  $('pm-reset').addEventListener('click', function () {
    pmStopTimer(); var cfg = pmGetConfig();
    pm.mode = 'work'; pm.total = cfg.work; pm.remaining = cfg.work; pm.cycleCount = 0;
    this.textContent = '开始专注'; $('pm-skip').disabled = true;
    pmUpdate(); document.title = originalTitle;
  });

  ['pm-work-min', 'pm-short-min', 'pm-long-min', 'pm-long-interval'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      if (!pm.running && pm.mode === 'work') {
        var cfg = pmGetConfig(); pm.total = cfg.work; pm.remaining = cfg.work; pmUpdate();
      }
    });
  });

  (function () {
    var cfg = pmGetConfig(); pm.total = cfg.work; pm.remaining = cfg.work; pmUpdate(); pmRenderToday();
  })();

  /* ================= 5. 统计（Day.js 增强） ================= */
  function renderStats() {
    var filter = $('stat-filter') ? $('stat-filter').value : 'today';
    var sum = { rounds: 0, sit: 0, stand: 0, move: 0, work: 0, workMin: 0, breakMin: 0 };
    
    var targetDays = [];
    if (DJ) {
      if (filter === 'today') targetDays = [DJ().format('YYYY-MM-DD')];
      else if (filter === 'week') {
        var start = DJ().startOf('week');
        for (var i = 0; i < 7; i++) targetDays.push(start.add(i, 'day').format('YYYY-MM-DD'));
      } else if (filter === 'month') {
        var dim = DJ().daysInMonth();
        for (var j = 0; j < dim; j++) targetDays.push(DJ().date(j + 1).format('YYYY-MM-DD'));
      }
    } else {
      // 原生 fallback
      var now = new Date();
      if (filter === 'today') targetDays = [todayStr()];
      else if (filter === 'week') {
        var d = new Date(now.setDate(now.getDate() - now.getDay() + 1)); // 周一
        for (var k = 0; k < 7; k++) {
          targetDays.push(d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()));
          d.setDate(d.getDate() + 1);
        }
      } else {
        for (var m = 1; m <= 31; m++) {
          var tmp = new Date(now.getFullYear(), now.getMonth(), m);
          if (tmp.getMonth() !== now.getMonth()) break;
          targetDays.push(tmp.getFullYear() + '-' + pad2(tmp.getMonth() + 1) + '-' + pad2(tmp.getDate()));
        }
      }
    }

    targetDays.forEach(function (dStr) {
      var day = stats.days[dStr];
      if (!day) return;
      sum.rounds += day.sit.rounds || 0;
      sum.sit += (day.sit.sitSeconds || 0);
      sum.stand += (day.sit.standSeconds || 0);
      sum.move += (day.sit.moveSeconds || 0);
      sum.work += day.pomodoro.workCount || 0;
      sum.workMin += (day.pomodoro.workSeconds || 0);
      sum.breakMin += (day.pomodoro.breakSeconds || 0);
    });

    var tiles = [
      { label: '久坐轮次', value: sum.rounds, unit: '轮' },
      { label: '坐/站/动', value: Math.floor(sum.sit/60) + '/' + Math.floor(sum.stand/60) + '/' + Math.floor(sum.move/60), unit: '分' },
      { label: '番茄总数', value: sum.work, unit: '个' },
      { label: '累计专注', value: Math.floor(sum.workMin/60), unit: '分' },
      { label: '累计休息', value: Math.floor(sum.breakMin/60), unit: '分' }
    ];

    $('stat-summary').innerHTML = tiles.map(function (t) {
      return '<div class="stat-tile"><div class="stat-tile-label">' + t.label + '</div><div class="stat-tile-value">' + t.value + '<small>' + (t.unit || '') + '</small></div></div>';
    }).join('');

    drawWeekChart();
  }

  function drawWeekChart() {
    var canvas = $('stat-chart'); if (!canvas) return;
    var dpr = window.devicePixelRatio || 1;
    var W = canvas.clientWidth || 600, H = canvas.clientHeight || 220;
    canvas.width = W * dpr; canvas.height = H * dpr;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);

    var days = [];
    if (DJ) {
      // 使用 dayjs 获取最近7天数据
      for (var i = 6; i >= 0; i--) {
        var d = DJ().subtract(i, 'day');
        var ds = d.format('YYYY-MM-DD');
        var s = stats.days[ds] || { pomodoro: { workCount: 0 } };
        days.push({ date: ds, label: d.format('MM/DD'), count: s.pomodoro.workCount || 0 });
      }
    } else {
      var now = new Date();
      for (var j = 6; j >= 0; j--) {
        var dt = new Date(now.getTime() - j * 86400000);
        var ds2 = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
        var s2 = stats.days[ds2] || { pomodoro: { workCount: 0 } };
        days.push({ date: ds2, label: (dt.getMonth()+1) + '/' + dt.getDate(), count: s2.pomodoro.workCount || 0 });
      }
    }

    var maxVal = Math.max(5, days.reduce(function (m, d) { return Math.max(m, d.count); }, 0));
    var padding = { top: 20, right: 16, bottom: 32, left: 40 };
    var chartW = W - padding.left - padding.right;
    var chartH = H - padding.top - padding.bottom;
    var barW = chartW / days.length * 0.6, gap = chartW / days.length;

    var isDark = document.body.classList.contains('theme-dark');
    var gridColor = isDark ? '#3d362c' : '#ddcfb3';
    var textColor = isDark ? '#8a7a5f' : '#a0947c';
    var barColor = isDark ? '#d4a05f' : '#8a5a2b';

    ctx.strokeStyle = gridColor; ctx.lineWidth = 1; ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var g = 0; g <= 4; g++) {
      var y = padding.top + (chartH / 4) * g;
      ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(W - padding.right, y);
      ctx.globalAlpha = 0.4; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = textColor; ctx.fillText(String(Math.round(maxVal * (1 - g / 4))), padding.left - 6, y);
    }

    days.forEach(function (d, i) {
      var x = padding.left + gap * i + (gap - barW) / 2;
      var h = maxVal > 0 ? (d.count / maxVal) * chartH : 0;
      var y = padding.top + chartH - h;
      ctx.fillStyle = barColor; ctx.globalAlpha = d.count > 0 ? 0.85 : 0.2;
      ctx.beginPath();
      var r = 4;
      if (h > r * 2) {
        ctx.moveTo(x + r, y); ctx.lineTo(x + barW - r, y); ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
        ctx.lineTo(x + barW, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
      } else ctx.rect(x, y, barW, h);
      ctx.fill(); ctx.globalAlpha = 1;

      if (d.count > 0) {
        ctx.fillStyle = barColor; ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(String(d.count), x + barW / 2, y - 3);
      }
      ctx.fillStyle = textColor; ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(d.label, x + barW / 2, padding.top + chartH + 8);
    });

    var lastIdx = days.length - 1;
    var lx = padding.left + gap * lastIdx + (gap - barW) / 2;
    var lh = maxVal > 0 ? (days[lastIdx].count / maxVal) * chartH : 0;
    ctx.strokeStyle = isDark ? '#e0b04a' : '#a8452a'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    if (lh > 2) ctx.strokeRect(lx - 1, padding.top + chartH - lh - 1, barW + 2, lh + 2);
    ctx.setLineDash([]);
  }

  if ($('stat-filter')) $('stat-filter').addEventListener('change', renderStats);

  $('stat-export').addEventListener('click', function () {
    var keys = Object.keys(stats.days).sort();
    if (keys.length === 0) return showToast('没有数据');
    var lines = ['日期,久坐轮次,坐(分),站(分),动(分),番茄数,专注(分),休息(分)'];
    keys.forEach(function (k) {
      var s = stats.days[k];
      lines.push([k, s.sit.rounds||0, Math.floor((s.sit.sitSeconds||0)/60), Math.floor((s.sit.standSeconds||0)/60), Math.floor((s.sit.moveSeconds||0)/60), s.pomodoro.workCount||0, Math.floor((s.pomodoro.workSeconds||0)/60), Math.floor((s.pomodoro.breakSeconds||0)/60)].join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob); var a = document.createElement('a');
    a.href = url; a.download = 'stats-' + todayStr() + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 800);
    showToast('📤 已导出');
  });

  $('stat-clear').addEventListener('click', function () {
    if (!confirm('清空所有历史统计？不可撤销')) return;
    stats = { days: {} }; saveStats(); renderStats(); srRenderToday(); pmRenderToday(); showToast('🗑 已清空');
  });

  window.addEventListener('resize', function () {
    if (document.querySelector('#panel-stats.active')) {
      clearTimeout(window._resizeT);
      window._resizeT = setTimeout(drawWeekChart, 200);
    }
  });

})();
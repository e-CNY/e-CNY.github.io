/* js/time-date-tool.js - dayjs + utc + timezone 增强版 */
(function () {
  'use strict';

  /* ================= 库检测 ================= */
  var hasDayjs = !!(window.dayjs && window.dayjs_plugin_utc && window.dayjs_plugin_timezone);
  if (hasDayjs) {
    try {
      window.dayjs.extend(window.dayjs_plugin_utc);
      window.dayjs.extend(window.dayjs_plugin_timezone);
    } catch (e) { hasDayjs = false; }
  }
  var DJ = hasDayjs ? window.dayjs : null;

  /* ================= 工具 ================= */
  function $(id) { return document.getElementById(id); }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function pad3(n) { return n < 10 ? '00' + n : (n < 100 ? '0' + n : '' + n); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('td-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  function copyText(text) {
    if (!text) { showToast('没有可复制的内容'); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('✅ 已复制');
    } catch (e) { showToast('❌ 复制失败'); }
  }

  function formatDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function formatDateTime(d) {
    return formatDate(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  var WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];
  function weekCn(d) { return WEEK_CN[d.getDay()]; }

  /* 相对时间（中文，精确到秒） */
  function describeRelative(targetMs) {
    var diff = targetMs - Date.now();
    var abs = Math.abs(diff);
    var suffix = diff >= 0 ? '后' : '前';
    var units = [
      { v: 365 * 86400000, n: '年' },
      { v: 30 * 86400000, n: '个月' },
      { v: 7 * 86400000, n: '周' },
      { v: 86400000, n: '天' },
      { v: 3600000, n: '小时' },
      { v: 60000, n: '分钟' },
      { v: 1000, n: '秒' }
    ];
    for (var i = 0; i < units.length; i++) {
      if (abs >= units[i].v) {
        var n = Math.floor(abs / units[i].v);
        return n + ' ' + units[i].n + suffix;
      }
    }
    return '刚刚';
  }

  /* ================= Tabs ================= */
  var tabs = document.querySelectorAll('.td-tab');
  var panels = document.querySelectorAll('.td-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      var target = $(tab.dataset.target);
      if (target) target.classList.add('active');
      if (tab.dataset.target === 'panel-timezone') updateTimezones();
      if (tab.dataset.target === 'panel-worldclock') updateWorldClock();
      if (tab.dataset.target === 'panel-analysis') updateAnalysis();
    });
  });

  /* ================= 主题 ================= */
  var themeKey = 'td_theme_v1';
  var theme = 'light';
  try { theme = localStorage.getItem(themeKey) || 'light'; } catch (e) {}
  function applyTheme() {
    document.body.classList.toggle('theme-dark', theme === 'dark');
    $('btn-theme').textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  applyTheme();
  $('btn-theme').addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey, theme); } catch (e) {}
    applyTheme();
    updateTimezones();
    updateWorldClock();
  });

  /* ================= 复制绑定 ================= */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-copy]');
    if (!btn) return;
    var target = $(btn.dataset.copy);
    if (!target) return;
    var text = target.textContent || target.value || '';
    text = text.trim();
    if (!text) return;
    copyText(text);
  });

  /* ================= 1. 时间戳 ================= */
  var tsSecEl = $('ts-now-sec');
  var tsMsEl = $('ts-now-ms');

  function updateNowTimestamp() {
    var now = Date.now();
    tsSecEl.textContent = Math.floor(now / 1000);
    tsMsEl.textContent = now;
  }
  updateNowTimestamp();
  setInterval(updateNowTimestamp, 1000);

  function renderTsResults(d) {
    var resultsEl = $('ts-results');
    var ts = d.getTime();
    var utcStr = d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) +
      'T' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + 'Z';
    var iso = d.toISOString();
    var rfc = d.toUTCString();
    var local = formatDateTime(d) + ' (星期' + weekCn(d) + ')';

    // dayjs 增强：格式化和相对时间
    var weekEn = '';
    if (DJ) {
      try {
        var dj = DJ(d);
        weekEn = dj.format('dddd');
      } catch (e) {}
    }

    var rows = [
      { label: '本地时间', value: local, highlight: true },
      { label: 'UTC 时间', value: utcStr },
      { label: 'ISO 8601', value: iso },
      { label: 'RFC 2822', value: rfc },
      { label: 'Unix 秒', value: Math.floor(ts / 1000) },
      { label: 'Unix 毫秒', value: ts },
      { label: '相对时间', value: describeRelative(ts) }
    ];
    if (weekEn) rows.push({ label: '星期（英）', value: weekEn });

    var html = '';
    rows.forEach(function (r) {
      var hid = 'ts-r-' + r.label.replace(/[\s.]/g, '');
      html += '<div class="td-result-row">' +
        '<span class="td-result-label">' + esc(r.label) + '</span>' +
        '<span class="td-result-value' + (r.highlight ? ' highlight' : '') + '" id="' + hid + '">' + esc(r.value) + '</span>' +
        '<button class="td-mini-btn" data-copy="' + hid + '" title="复制">📋</button>' +
        '</div>';
    });
    resultsEl.innerHTML = html;
  }

  function convertTs() {
    var input = $('ts-input').value.trim();
    if (!input) { showToast('请输入时间戳或日期'); return; }
    var d = null;

    if (/^\d+$/.test(input)) {
      var n = parseInt(input, 10);
      if (input.length === 10) d = new Date(n * 1000);
      else if (input.length === 13) d = new Date(n);
      else if (input.length > 13) d = new Date(Math.floor(n / Math.pow(10, input.length - 13)));
      else d = new Date(n * 1000);
    } else {
      // 用 dayjs 解析更稳
      if (DJ) {
        var dj = DJ(input);
        if (dj.isValid()) d = dj.toDate();
      }
      if (!d) d = new Date(input);
    }

    if (!d || isNaN(d.getTime())) {
      showToast('无法解析，请检查输入格式');
      $('ts-results').innerHTML = '';
      return;
    }
    renderTsResults(d);
  }

  $('btn-convert-ts').addEventListener('click', convertTs);
  $('ts-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); convertTs(); }
  });

  /* ================= 2. 日期计算 ================= */
  $('calc-date').value = formatDate(new Date());

  function addToDate(d, dir, num, unit) {
    var n = dir * num;
    var r = new Date(d.getTime());
    switch (unit) {
      case 'd': r.setDate(r.getDate() + n); break;
      case 'w': r.setDate(r.getDate() + n * 7); break;
      case 'M': r.setMonth(r.getMonth() + n); break;
      case 'y': r.setFullYear(r.getFullYear() + n); break;
      case 'h': r.setHours(r.getHours() + n); break;
      case 'm': r.setMinutes(r.getMinutes() + n); break;
      case 's': r.setSeconds(r.getSeconds() + n); break;
    }
    return r;
  }

  function dayOfYear(d) {
    var start = new Date(d.getFullYear(), 0, 1);
    return Math.floor((d - start) / 86400000) + 1;
  }
  function isoWeek(d) {
    var target = new Date(d.valueOf());
    var dayNr = (d.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    var firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    }
    return 1 + Math.ceil((firstThursday - target) / 604800000);
  }

  $('btn-calc-date').addEventListener('click', function () {
    var baseStr = $('calc-date').value;
    var dir = parseInt($('calc-dir').value, 10);
    var num = parseInt($('calc-num').value, 10);
    var unit = $('calc-unit').value;
    var outEl = $('calc-out');

    if (!baseStr || isNaN(num)) { outEl.textContent = '请输入有效的日期和数量'; return; }
    var base = new Date(baseStr + 'T00:00:00');
    if (isNaN(base.getTime())) { outEl.textContent = '日期格式无效'; return; }
    var res = addToDate(base, dir, num, unit);

    // dayjs 增强：相对今天
    var fromNowStr = '';
    if (DJ) {
      try {
        var daysDiff = Math.round((res - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) / 86400000);
        if (daysDiff === 0) fromNowStr = ' · 就是今天';
        else if (daysDiff > 0) fromNowStr = ' · 距今 ' + daysDiff + ' 天后';
        else fromNowStr = ' · 距今 ' + Math.abs(daysDiff) + ' 天前';
      } catch (e) {}
    }

    outEl.textContent = formatDateTime(res) + ' (星期' + weekCn(res) + ') · 一年中第 ' + dayOfYear(res) + ' 天 · 第 ' + isoWeek(res) + ' 周' + fromNowStr;
  });

  // 日期差值
  $('diff-from').value = formatDate(new Date());
  var nextMonth = new Date();
  nextMonth.setDate(nextMonth.getDate() + 30);
  $('diff-to').value = formatDate(nextMonth);

  $('btn-diff').addEventListener('click', function () {
    var fromStr = $('diff-from').value;
    var toStr = $('diff-to').value;
    var outEl = $('diff-out');
    if (!fromStr || !toStr) { outEl.textContent = '请选择两个日期'; return; }
    var d1 = new Date(fromStr + 'T00:00:00');
    var d2 = new Date(toStr + 'T00:00:00');
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) { outEl.textContent = '日期格式无效'; return; }

    var sign = d2 >= d1 ? 1 : -1;
    var start = sign === 1 ? d1 : d2;
    var end = sign === 1 ? d2 : d1;

    var y = end.getFullYear() - start.getFullYear();
    var m = end.getMonth() - start.getMonth();
    var dd = end.getDate() - start.getDate();
    if (dd < 0) {
      m--;
      var lastMonthDay = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      dd += lastMonthDay;
    }
    if (m < 0) { y--; m += 12; }

    var totalDays = Math.round((end - start) / 86400000);
    var workdays = 0;
    var cur = new Date(start);
    while (cur <= end) {
      var w = cur.getDay();
      if (w !== 0 && w !== 6) workdays++;
      cur.setDate(cur.getDate() + 1);
    }
    var weekends = totalDays + 1 - workdays;
    var hours = totalDays * 24;
    var minutes = hours * 60;
    var seconds = minutes * 60;

    // dayjs 精确差值
    var djDetail = '';
    if (DJ) {
      try {
        var dj1 = DJ(start), dj2 = DJ(end);
        var yd = dj2.diff(dj1, 'year'); dj1 = dj1.add(yd, 'year');
        var md = dj2.diff(dj1, 'month'); dj1 = dj1.add(md, 'month');
        var dd2 = dj2.diff(dj1, 'day'); dj1 = dj1.add(dd2, 'day');
        var hd = dj2.diff(dj1, 'hour'); dj1 = dj1.add(hd, 'hour');
        var nd = dj2.diff(dj1, 'minute'); dj1 = dj1.add(nd, 'minute');
        var sd = dj2.diff(dj1, 'second');
        djDetail = 'dayjs 精确: ' + yd + '年 ' + md + '月 ' + dd2 + '天 ' + hd + '时 ' + nd + '分 ' + sd + '秒<br>';
      } catch (e) {}
    }

    var dirLabel = sign === 1 ? '' : '（结束早于开始，以下为绝对值）';
    outEl.innerHTML =
      dirLabel +
      '精确间隔: <b>' + y + '</b> 年 <b>' + m + '</b> 月 <b>' + dd + '</b> 天<br>' +
      djDetail +
      '总天数: <b>' + totalDays + '</b> 天（' + (totalDays * 24) + ' 小时 / ' + minutes.toLocaleString() + ' 分钟 / ' + seconds.toLocaleString() + ' 秒）<br>' +
      '工作日: ' + workdays + ' 天 · 周末: ' + weekends + ' 天';
  });

  /* ================= 3. 多时区 ================= */
  var DEFAULT_ZONES = [
    { name: '北京', tz: 'Asia/Shanghai' },
    { name: '香港', tz: 'Asia/Hong_Kong' },
    { name: '东京', tz: 'Asia/Tokyo' },
    { name: '首尔', tz: 'Asia/Seoul' },
    { name: '新加坡', tz: 'Asia/Singapore' },
    { name: '迪拜', tz: 'Asia/Dubai' },
    { name: '伦敦', tz: 'Europe/London' },
    { name: '巴黎', tz: 'Europe/Paris' },
    { name: '柏林', tz: 'Europe/Berlin' },
    { name: '莫斯科', tz: 'Europe/Moscow' },
    { name: '纽约', tz: 'America/New_York' },
    { name: '芝加哥', tz: 'America/Chicago' },
    { name: '洛杉矶', tz: 'America/Los_Angeles' },
    { name: '圣保罗', tz: 'America/Sao_Paulo' },
    { name: '悉尼', tz: 'Australia/Sydney' },
    { name: '奥克兰', tz: 'Pacific/Auckland' }
  ];
  var ZONES_PRESET = [
    { name: '台北', tz: 'Asia/Taipei' },
    { name: '曼谷', tz: 'Asia/Bangkok' },
    { name: '孟买', tz: 'Asia/Kolkata' },
    { name: '伊斯坦布尔', tz: 'Europe/Istanbul' },
    { name: '罗马', tz: 'Europe/Rome' },
    { name: '马德里', tz: 'Europe/Madrid' },
    { name: '阿姆斯特丹', tz: 'Europe/Amsterdam' },
    { name: '苏黎世', tz: 'Europe/Zurich' },
    { name: '多伦多', tz: 'America/Toronto' },
    { name: '温哥华', tz: 'America/Vancouver' },
    { name: '墨西哥城', tz: 'America/Mexico_City' },
    { name: '布宜诺斯艾利斯', tz: 'America/Argentina/Buenos_Aires' },
    { name: '墨尔本', tz: 'Australia/Melbourne' },
    { name: '珀斯', tz: 'Australia/Perth' },
    { name: '开罗', tz: 'Africa/Cairo' },
    { name: '约翰内斯堡', tz: 'Africa/Johannesburg' }
  ];

  var zonesKey = 'td_zones_v1';
  var customZones = [];
  try {
    var zraw = localStorage.getItem(zonesKey);
    if (zraw) {
      var parsed = JSON.parse(zraw);
      if (Array.isArray(parsed)) customZones = parsed;
    }
  } catch (e) {}
  if (!Array.isArray(customZones) || customZones.length === 0) {
    customZones = DEFAULT_ZONES.slice();
  }

  function saveZones() {
    try { localStorage.setItem(zonesKey, JSON.stringify(customZones)); } catch (e) {}
  }

  function getNowLocalInput() {
    var now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()) +
      'T' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
  }

  /* 用 dayjs 计算某时区的格式化信息 */
  function tzInfo(dateMs, tzName) {
    var info = {
      time: '—', date: '—', hour: 12, offsetMin: 0, offsetStr: '+00:00',
      weekCn: '', isNight: false
    };
    if (DJ) {
      try {
        var d = DJ(dateMs).tz(tzName);
        info.time = d.format('HH:mm:ss');
        info.date = d.format('YYYY-MM-DD');
        info.hour = d.hour();
        info.offsetMin = d.utcOffset();
        var off = d.utcOffset();
        var sign = off >= 0 ? '+' : '-';
        var aoff = Math.abs(off);
        info.offsetStr = sign + pad2(Math.floor(aoff / 60)) + ':' + pad2(aoff % 60);
        info.isNight = info.hour < 6 || info.hour >= 20;
        info.weekCn = '周' + WEEK_CN[d.day()];
        return info;
      } catch (e) { /* fall through */ }
    }
    // fallback：原生 Intl
    try {
      var dd = new Date(dateMs);
      var parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: tzName, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short'
      }).formatToParts(dd);
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      info.time = (map.hour || '00') + ':' + (map.minute || '00') + ':' + (map.second || '00');
      info.date = (map.year || '') + '-' + (map.month || '') + '-' + (map.day || '');
      info.hour = parseInt(map.hour || '12', 10);
      info.isNight = info.hour < 6 || info.hour >= 20;
      info.weekCn = map.weekday || '';
    } catch (e) {}
    return info;
  }

  var tzBaseEl = $('tz-base');
  if (tzBaseEl && !tzBaseEl.value) tzBaseEl.value = getNowLocalInput();
  tzBaseEl.addEventListener('input', updateTimezones);

  $('btn-tz-now').addEventListener('click', function () {
    tzBaseEl.value = getNowLocalInput();
    updateTimezones();
  });

  $('btn-tz-add').addEventListener('click', function () {
    var avail = ZONES_PRESET.filter(function (z) {
      return !customZones.some(function (c) { return c.tz === z.tz && c.name === z.name; });
    });
    if (avail.length === 0) { showToast('所有预设城市都已添加'); return; }
    var names = avail.map(function (z, i) { return (i + 1) + '. ' + z.name; }).join('\n');
    var v = prompt('选择要添加的城市编号：\n' + names, '1');
    if (!v) return;
    var idx = parseInt(v, 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= avail.length) { showToast('无效选择'); return; }
    customZones.push(avail[idx]);
    saveZones();
    updateTimezones();
    updateWorldClock();
    showToast('已添加：' + avail[idx].name);
  });

  function updateTimezones() {
    var baseVal = tzBaseEl.value;
    var baseMs = baseVal ? new Date(baseVal).getTime() : Date.now();
    if (isNaN(baseMs)) return;
    var grid = $('tz-grid');
    grid.innerHTML = '';

    // 本地时区偏移（分钟）
    var localOffsetMin = -new Date(baseMs).getTimezoneOffset();

    customZones.forEach(function (z, idx) {
      var info = tzInfo(baseMs, z.tz);
      var diffFromLocal = info.offsetMin - localOffsetMin;
      var diffStr = '';
      if (diffFromLocal !== 0) {
        var ad = Math.abs(diffFromLocal);
        var h = Math.floor(ad / 60);
        var m = ad % 60;
        diffStr = (diffFromLocal > 0 ? '+' : '−') + h + (m > 0 ? ':' + pad2(m) : '') + 'h';
      } else {
        diffStr = '本地';
      }

      var card = document.createElement('div');
      card.className = 'tz-card' + (info.isNight ? ' is-night' : '');
      card.innerHTML =
        '<button class="tz-card-remove" data-idx="' + idx + '" title="移除">×</button>' +
        '<div class="tz-card-header">' +
          '<span class="tz-card-name">' + esc(z.name) + '</span>' +
          '<span class="tz-card-icon">' + (info.isNight ? '🌙' : '☀️') + '</span>' +
        '</div>' +
        '<div class="tz-card-time">' + esc(info.time) + '</div>' +
        '<div class="tz-card-date">' + esc(info.date) + ' ' + esc(info.weekCn) + '</div>' +
        '<div class="tz-card-diff">UTC' + esc(info.offsetStr) + ' · ' + esc(diffStr) + '</div>';
      grid.appendChild(card);
    });

    grid.querySelectorAll('.tz-card-remove').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var i = parseInt(btn.dataset.idx, 10);
        if (isNaN(i)) return;
        customZones.splice(i, 1);
        saveZones();
        updateTimezones();
        updateWorldClock();
      });
    });
  }

  /* ================= 4. 农历 ================= */
  $('lunar-date').value = formatDate(new Date());

  function getZodiac(month, day) {
    var d = month * 100 + day;
    if (d >= 321 && d <= 419) return '白羊座';
    if (d >= 420 && d <= 520) return '金牛座';
    if (d >= 521 && d <= 621) return '双子座';
    if (d >= 622 && d <= 722) return '巨蟹座';
    if (d >= 723 && d <= 822) return '狮子座';
    if (d >= 823 && d <= 922) return '处女座';
    if (d >= 923 && d <= 1023) return '天秤座';
    if (d >= 1024 && d <= 1122) return '天蝎座';
    if (d >= 1123 && d <= 1221) return '射手座';
    if (d >= 1222 || d <= 119) return '摩羯座';
    if (d >= 120 && d <= 218) return '水瓶座';
    return '双鱼座';
  }
  function getSeason(month) {
    if (month >= 3 && month <= 5) return '🌸 春季';
    if (month >= 6 && month <= 8) return '☀️ 夏季';
    if (month >= 9 && month <= 11) return '🍂 秋季';
    return '❄️ 冬季';
  }

  function calcLunar() {
    var val = $('lunar-date').value;
    var outEl = $('lunar-out');
    if (!val) return;
    var parts = val.split('-');
    var y = parseInt(parts[0], 10);
    var mo = parseInt(parts[1], 10);
    var dy = parseInt(parts[2], 10);

    if (typeof solarlunar === 'undefined') {
      outEl.innerHTML = '<div style="color:#a8452a;padding:16px;grid-column:1/-1;text-align:center;">❌ 农历库 solarlunar.min.js 未加载，请检查 js/libs/ 目录</div>';
      return;
    }
    if (y < 1900 || y > 2100) {
      outEl.innerHTML = '<div style="color:#a8452a;padding:16px;grid-column:1/-1;text-align:center;">⚠️ 农历与节气仅支持 1900 - 2100 年</div>';
      return;
    }

    try {
      var res = solarlunar.solar2lunar(y, mo, dy);
      var weekCn2 = WEEK_CN[new Date(y, mo - 1, dy).getDay()];
      var zodiac = getZodiac(mo, dy);
      var season = getSeason(mo);

      // dayjs 补充年份周数
      var isoW = 0;
      if (DJ) {
        try { isoW = DJ(new Date(y, mo - 1, dy)).isoWeek ? DJ(new Date(y, mo - 1, dy)).isoWeek() : isoWeek(new Date(y, mo - 1, dy)); }
        catch (e) { isoW = isoWeek(new Date(y, mo - 1, dy)); }
      } else {
        isoW = isoWeek(new Date(y, mo - 1, dy));
      }

      var items = [
        { label: '农历日期', value: res.monthCn + res.dayCn },
        { label: '干支纪年', value: res.gzYear + ' ' + res.gzMonth + ' ' + res.gzDay },
        { label: '生肖属相', value: res.animal + ' ' + res.gzYear },
        { label: '节气', value: res.term || '无' },
        { label: '星期', value: '星期' + weekCn2 },
        { label: 'ISO 周', value: '第 ' + isoW + ' 周' },
        { label: '星座', value: zodiac },
        { label: '季节', value: season },
        { label: '年度第几天', value: '第 ' + dayOfYear(new Date(y, mo - 1, dy)) + ' 天' },
        { label: '公历', value: y + '-' + pad2(mo) + '-' + pad2(dy) }
      ];

      outEl.innerHTML = items.map(function (item) {
        return '<div class="lunar-item">' +
          '<span class="label">' + esc(item.label) + '</span>' +
          '<span class="value">' + esc(item.value) + '</span>' +
          '</div>';
      }).join('');
    } catch (e) {
      outEl.innerHTML = '<div style="color:#a8452a;padding:16px;grid-column:1/-1;text-align:center;">❌ 该日期数据异常</div>';
    }
  }
  $('btn-lunar').addEventListener('click', calcLunar);
  $('lunar-date').addEventListener('change', calcLunar);
  setTimeout(calcLunar, 100);

  /* ================= 5. 年龄 ================= */
  $('age-birth').value = '1995-01-01';

  function calcAge() {
    var birthStr = $('age-birth').value;
    var outEl = $('age-out');
    if (!birthStr) { outEl.textContent = '请选择出生日期'; return; }

    var birth = new Date(birthStr + 'T00:00:00');
    if (isNaN(birth.getTime())) { outEl.textContent = '日期无效'; return; }
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    if (birth > now) { outEl.textContent = '出生日期不能晚于今天'; return; }

    var y = now.getFullYear() - birth.getFullYear();
    var m = now.getMonth() - birth.getMonth();
    var d = now.getDate() - birth.getDate();
    if (d < 0) {
      m--;
      var lastMonthDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      d += lastMonthDay;
    }
    if (m < 0) { y--; m += 12; }

    var totalDays = Math.round((now - birth) / 86400000);
    var totalWeeks = Math.floor(totalDays / 7);
    var totalHours = totalDays * 24;
    var totalMinutes = totalHours * 60;

    var nextBirthday = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
    if (nextBirthday < now) nextBirthday.setFullYear(now.getFullYear() + 1);
    var daysUntilBirthday = Math.round((nextBirthday - now) / 86400000);

    var zodiac = getZodiac(birth.getMonth() + 1, birth.getDate());
    var weekCnStr = WEEK_CN[birth.getDay()];

    // 人生百分比
    var lifePercent = 0;
    if (DJ) {
      try {
        var dj = DJ(birthStr);
        var years = dj.diff(DJ(), 'year');
        // 粗略：以 80 岁为预期寿命
        var totalDaysLife = Math.round((now - birth) / 86400000);
        lifePercent = Math.min(100, (totalDaysLife / (80 * 365.25)) * 100);
      } catch (e) {}
    } else {
      lifePercent = Math.min(100, (totalDays / (80 * 365.25)) * 100);
    }

    // 精确到时分：距离今天已经过了多少秒
    var msSinceBirth = Date.now() - birth.getTime();
    var preciseSec = Math.floor(msSinceBirth / 1000);
    var preciseMin = Math.floor(preciseSec / 60);
    var preciseHour = Math.floor(preciseMin / 60);

    // 千日里程碑
    var nextMilestone = Math.ceil(totalDays / 1000) * 1000;
    if (nextMilestone === totalDays) nextMilestone += 1000;
    var daysToMilestone = nextMilestone - totalDays;

    var html =
      '<div style="font-size:1.05rem;margin-bottom:10px;">你今年 <b style="font-size:1.4rem;">' + y + '</b> 岁 <b>' + m + '</b> 个月 <b>' + d + '</b> 天</div>' +
      '<div class="age-progress">' +
        '<div class="age-progress-label">人生进度（按 80 岁预期）</div>' +
        '<div class="age-progress-bar"><div class="age-progress-fill" style="width:' + lifePercent.toFixed(1) + '%"></div></div>' +
        '<div class="age-progress-pct">' + lifePercent.toFixed(2) + '%</div>' +
      '</div>' +
      '<div style="font-size:.86rem;color:var(--td-text-muted);line-height:1.9;margin-top:10px;">' +
      '📅 出生: ' + birthStr + '（星期' + weekCnStr + '）<br>' +
      '♈ 星座: <b>' + zodiac + '</b><br>' +
      '🎂 下次生日: <b>' + formatDate(nextBirthday) + '</b>' +
        (daysUntilBirthday === 0 ? ' · <span style="color:#a8452a;font-weight:bold;">🎉 今天就是你的生日！</span>' :
         ' · 还有 <b>' + daysUntilBirthday + '</b> 天') + '<br>' +
      '⏱ 已度过: <b>' + totalDays.toLocaleString() + '</b> 天（' +
        totalWeeks.toLocaleString() + ' 周 / ' +
        totalHours.toLocaleString() + ' 小时 / ' +
        preciseMin.toLocaleString() + ' 分钟）<br>' +
      '🎯 距离第 <b>' + nextMilestone.toLocaleString() + '</b> 天里程碑: 还有 <b>' + daysToMilestone + '</b> 天' +
      '</div>';
    outEl.innerHTML = html;
  }
  $('btn-age').addEventListener('click', calcAge);
  $('age-birth').addEventListener('change', calcAge);
  setTimeout(calcAge, 100);

  /* ================= 6. 计时器 ================= */
  var cdTimer = null;
  var cdTotalMs = 0;
  var cdRemainMs = 0;

  function getCdSettingMs() {
    var h = parseInt($('cd-h').value, 10) || 0;
    var m = parseInt($('cd-m').value, 10) || 0;
    var s = parseInt($('cd-s').value, 10) || 0;
    h = Math.max(0, Math.min(99, h));
    m = Math.max(0, Math.min(59, m));
    s = Math.max(0, Math.min(59, s));
    return (h * 3600 + m * 60 + s) * 1000;
  }

  function fmtCd(ms) {
    if (ms < 0) ms = 0;
    var total = Math.ceil(ms / 1000);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }

  function renderCd() {
    var display = $('cd-display');
    display.textContent = fmtCd(cdRemainMs);
    display.classList.toggle('done', cdRemainMs <= 0 && cdTotalMs > 0);
  }

  function stopCdTimer() { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; } }

  $('btn-cd-start').addEventListener('click', function () {
    if (cdTimer) {
      stopCdTimer();
      $('btn-cd-start').textContent = '继续';
      return;
    }
    if (cdRemainMs <= 0) {
      cdTotalMs = getCdSettingMs();
      if (cdTotalMs <= 0) { showToast('请设置倒计时时长'); return; }
      cdRemainMs = cdTotalMs;
    }
    var startAt = Date.now();
    var startRemain = cdRemainMs;
    $('btn-cd-start').textContent = '暂停';
    cdTimer = setInterval(function () {
      var elapsed = Date.now() - startAt;
      cdRemainMs = Math.max(0, startRemain - elapsed);
      renderCd();
      if (cdRemainMs <= 0) {
        stopCdTimer();
        $('btn-cd-start').textContent = '开始';
        try {
          var ac = new (window.AudioContext || window.webkitAudioContext)();
          [880, 1100, 1320].forEach(function (f, i) {
            var o = ac.createOscillator();
            var g = ac.createGain();
            o.type = 'sine';
            o.frequency.value = f;
            var t = ac.currentTime + i * 0.2;
            g.gain.setValueAtTime(0.15, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
            o.connect(g); g.connect(ac.destination);
            o.start(t); o.stop(t + 0.42);
          });
        } catch (e) {}
        showToast('⏰ 倒计时结束！');
      }
    }, 100);
  });

  $('btn-cd-reset').addEventListener('click', function () {
    stopCdTimer();
    cdTotalMs = getCdSettingMs();
    cdRemainMs = cdTotalMs;
    $('btn-cd-start').textContent = '开始';
    renderCd();
  });

  ['cd-h', 'cd-m', 'cd-s'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      if (!cdTimer) {
        cdTotalMs = getCdSettingMs();
        cdRemainMs = cdTotalMs;
        renderCd();
      }
    });
  });
  (function () { cdTotalMs = getCdSettingMs(); cdRemainMs = cdTotalMs; renderCd(); })();

  // 秒表
  var swTimer = null;
  var swStartAt = 0;
  var swElapsed = 0;
  var swLaps = [];

  function fmtSw2(ms) {
    var totalSec = Math.floor(ms / 1000);
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    var cs = Math.floor((ms % 1000) / 10);
    return pad2(m) + ':' + pad2(s) + '.' + pad2(cs);
  }

  function renderSw() {
    var ms = swElapsed;
    if (swTimer) ms = swElapsed + (Date.now() - swStartAt);
    $('sw-display').textContent = fmtSw2(ms);
  }

  $('btn-sw-start').addEventListener('click', function () {
    if (swTimer) {
      swElapsed += Date.now() - swStartAt;
      clearInterval(swTimer);
      swTimer = null;
      $('btn-sw-start').textContent = '继续';
      renderSw();
    } else {
      swStartAt = Date.now();
      swTimer = setInterval(renderSw, 16);
      $('btn-sw-start').textContent = '暂停';
    }
  });

  $('btn-sw-record').addEventListener('click', function () {
    if (!swTimer && swElapsed === 0) { showToast('秒表未运行'); return; }
    var ms = swElapsed;
    if (swTimer) ms += Date.now() - swStartAt;
    swLaps.push(ms);
    renderSwLaps();
  });

  $('btn-sw-reset').addEventListener('click', function () {
    if (swTimer) { clearInterval(swTimer); swTimer = null; }
    swElapsed = 0;
    swStartAt = 0;
    swLaps = [];
    $('btn-sw-start').textContent = '开始';
    renderSw();
    renderSwLaps();
  });

  function renderSwLaps() {
    var el = $('sw-laps');
    if (swLaps.length === 0) { el.innerHTML = ''; return; }
    var html = '';
    var prev = 0;
    swLaps.forEach(function (ms, i) {
      var diff = ms - prev;
      prev = ms;
      html += '<div class="td-lap-item">' +
        '<span class="td-lap-idx">第 ' + (i + 1) + ' 圈</span>' +
        '<span class="td-lap-diff">+' + fmtSw2(diff) + '</span>' +
        '<span class="td-lap-time">' + fmtSw2(ms) + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
    el.scrollTop = el.scrollHeight;
  }
  renderSw();

  /* ================= 7. Cron ================= */
  var MONTH_NAMES = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  var DOW_NAMES = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

  function parseCronField(field, min, max, nameMap) {
    var set = new Set();
    if (!field || field === '*' || field === '?') {
      for (var i = min; i <= max; i++) set.add(i);
      return set;
    }
    field.split(',').forEach(function (part) {
      part = part.trim();
      var step = 1;
      var slashIdx = part.indexOf('/');
      if (slashIdx >= 0) {
        step = parseInt(part.substring(slashIdx + 1), 10) || 1;
        part = part.substring(0, slashIdx);
      }
      function parseVal(token) {
        token = token.trim().toUpperCase();
        if (nameMap && nameMap[token] !== undefined) return nameMap[token];
        var n = parseInt(token, 10);
        return isNaN(n) ? null : n;
      }
      if (part === '*' || part === '?') {
        for (var v = min; v <= max; v += step) set.add(v);
      } else if (part.indexOf('-') >= 0) {
        var idx = part.indexOf('-');
        var a = parseVal(part.substring(0, idx));
        var b = parseVal(part.substring(idx + 1));
        if (a !== null && b !== null) {
          for (var v2 = a; v2 <= b; v2 += step) set.add(v2);
        }
      } else {
        var single = parseVal(part);
        if (single !== null) {
          if (step > 1) {
            for (var v3 = single; v3 <= max; v3 += step) set.add(v3);
          } else set.add(single);
        }
      }
    });
    return set;
  }

  function setToStr(set) {
    if (set.size === 0) return '无';
    var arr = Array.from(set).sort(function (a, b) { return a - b; });
    var ranges = [];
    var start = arr[0], prev = arr[0];
    for (var i = 1; i < arr.length; i++) {
      if (arr[i] === prev + 1) { prev = arr[i]; continue; }
      ranges.push(start === prev ? '' + start : start + '-' + prev);
      start = prev = arr[i];
    }
    ranges.push(start === prev ? '' + start : start + '-' + prev);
    return ranges.join(', ');
  }

  function nextCronRuns(cron, count) {
    var results = [];
    var now = new Date();
    now.setSeconds(0, 0);
    now.setMinutes(now.getMinutes() + 1);
    var maxDays = 366 * 5;
    var startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);

    for (var dayOffset = 0; dayOffset < maxDays && results.length < count; dayOffset++) {
      var d = new Date(startDate);
      d.setDate(d.getDate() + dayOffset);
      if (!cron.months.has(d.getMonth() + 1)) continue;
      var domMatch = cron.days.has(d.getDate());
      var dowMatch = cron.weekdays.has(d.getDay());
      var domAny = cron.days.size === 31;
      var dowAny = cron.weekdays.size === 7;
      var dayOK;
      if (domAny && dowAny) dayOK = true;
      else if (domAny) dayOK = dowMatch;
      else if (dowAny) dayOK = domMatch;
      else dayOK = domMatch || dowMatch;
      if (!dayOK) continue;
      var hoursArr = Array.from(cron.hours).sort(function (a, b) { return a - b; });
      var minsArr = Array.from(cron.minutes).sort(function (a, b) { return a - b; });
      for (var hi = 0; hi < hoursArr.length; hi++) {
        for (var mi = 0; mi < minsArr.length; mi++) {
          var t = new Date(d);
          t.setHours(hoursArr[hi], minsArr[mi], 0, 0);
          if (t <= now) continue;
          results.push(t);
          if (results.length >= count) return results;
        }
      }
    }
    return results;
  }

  function cronDesc(minutes, hours, days, months, weekdays) {
    var mAny = minutes.size === 60;
    var hAny = hours.size === 24;
    var dAny = days.size === 31;
    var moAny = months.size === 12;
    var wAny = weekdays.size === 7;
    var parts = [];
    if (mAny && hAny) parts.push('每分钟');
    else if (!mAny && hAny && minutes.size === 1) {
      var mv = Array.from(minutes)[0];
      parts.push(mv === 0 ? '每小时整点' : '每小时第 ' + mv + ' 分');
    } else if (minutes.size === 1 && hours.size === 1) {
      var m1 = Array.from(minutes)[0];
      var h1 = Array.from(hours)[0];
      parts.push(pad2(h1) + ':' + pad2(m1));
    } else if (minutes.size === 1) {
      parts.push(setToStr(hours) + ' 点的 ' + Array.from(minutes)[0] + ' 分');
    } else {
      parts.push('分：' + setToStr(minutes) + ' · 时：' + setToStr(hours));
    }
    if (!dAny) parts.push('每月 ' + setToStr(days) + ' 号');
    else if (moAny && wAny) parts.push('每天');
    if (!moAny) parts.push('月份：' + setToStr(months));
    if (!wAny) {
      var wNames = [];
      weekdays.forEach(function (w) { wNames.push(['周日','周一','周二','周三','周四','周五','周六'][w]); });
      parts.push(wNames.sort().join('、'));
    }
    return parts.join(' · ');
  }

  $('btn-cron').addEventListener('click', function () {
    var raw = $('cron-input').value.trim();
    var outEl = $('cron-out');
    if (!raw) { outEl.textContent = '请输入 cron 表达式'; return; }
    var fields = raw.split(/\s+/);
    if (fields.length !== 5) {
      outEl.innerHTML = '<span style="color:#a8452a;">❌ 需要 5 个字段（分 时 日 月 周），当前 ' + fields.length + ' 个</span>';
      return;
    }
    try {
      var minutes = parseCronField(fields[0], 0, 59);
      var hours = parseCronField(fields[1], 0, 23);
      var days = parseCronField(fields[2], 1, 31);
      var months = parseCronField(fields[3], 1, 12, MONTH_NAMES);
      var wdaysRaw = parseCronField(fields[4], 0, 6, DOW_NAMES);
      var weekdays = new Set();
      wdaysRaw.forEach(function (v) { weekdays.add(v === 7 ? 0 : v); });
      if (minutes.size === 0 || hours.size === 0 || days.size === 0 || months.size === 0 || weekdays.size === 0) {
        outEl.innerHTML = '<span style="color:#a8452a;">❌ 字段为空，请检查表达式</span>';
        return;
      }
      var cron = { minutes: minutes, hours: hours, days: days, months: months, weekdays: weekdays };
      var desc = cronDesc(minutes, hours, days, months, weekdays);
      var fieldLabels = ['分', '时', '日', '月', '周'];
      var fieldValues = [setToStr(minutes), setToStr(hours), setToStr(days), setToStr(months), setToStr(weekdays)];
      var fieldHtml = '';
      for (var i = 0; i < 5; i++) {
        fieldHtml += '<div class="td-cron-field">' +
          '<div class="td-cron-field-label">' + fieldLabels[i] + '</div>' +
          '<div class="td-cron-field-value">' + esc(fieldValues[i]) + '</div>' +
          '</div>';
      }
      var nexts = nextCronRuns(cron, 5);
      var nextHtml = '';
      if (nexts.length === 0) {
        nextHtml = '<div style="color:#a8452a;font-size:.84rem;">未来 5 年内未找到匹配时间（可能无效）</div>';
      } else {
        nexts.forEach(function (t) {
          var rel = describeRelative(t.getTime());
          nextHtml += '<div class="td-cron-next-item">' +
            formatDateTime(t) + ' (星期' + weekCn(t) + ') <span style="color:var(--td-text-faint);font-size:.8em;">· ' + esc(rel) + '</span>' +
            '</div>';
        });
      }
      outEl.innerHTML =
        '<div class="td-cron-field-grid">' + fieldHtml + '</div>' +
        '<div class="td-cron-desc">📝 ' + esc(desc) + '</div>' +
        '<div class="td-cron-next">⏭ 下次 ' + nexts.length + ' 次运行：</div>' +
        '<div class="td-cron-next-list">' + nextHtml + '</div>';
    } catch (e) {
      outEl.innerHTML = '<span style="color:#a8452a;">❌ 解析失败：' + esc(e.message) + '</span>';
    }
  });
  $('cron-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('btn-cron').click(); }
  });

  /* ================= 8. 世界时钟（新增） ================= */
  var worldTimer = null;
  function updateWorldClock() {
    var grid = $('world-grid');
    if (!grid) return;
    grid.innerHTML = '';
    var nowMs = Date.now();
    var localOffsetMin = -new Date(nowMs).getTimezoneOffset();

    customZones.forEach(function (z) {
      var info = tzInfo(nowMs, z.tz);
      var diffFromLocal = info.offsetMin - localOffsetMin;
      var diffStr;
      if (diffFromLocal === 0) diffStr = '与本地相同';
      else {
        var ad = Math.abs(diffFromLocal);
        var h = Math.floor(ad / 60), m = ad % 60;
        diffStr = (diffFromLocal > 0 ? '比本地快 ' : '比本地慢 ') + h + (m > 0 ? ':' + pad2(m) : '') + ' 小时';
      }
      var card = document.createElement('div');
      card.className = 'world-card' + (info.isNight ? ' is-night' : '');
      card.innerHTML =
        '<div class="world-card-top">' +
          '<span class="world-card-city">' + esc(z.name) + '</span>' +
          '<span class="world-card-icon">' + (info.isNight ? '🌙' : '☀️') + '</span>' +
        '</div>' +
        '<div class="world-card-time">' + esc(info.time) + '</div>' +
        '<div class="world-card-meta">' +
          '<span>' + esc(info.date) + '</span>' +
          '<span>' + esc(info.weekCn) + '</span>' +
        '</div>' +
        '<div class="world-card-diff">' + esc(diffStr) + '</div>';
      grid.appendChild(card);
    });
  }

  function startWorldClock() {
    updateWorldClock();
    if (worldTimer) return;
    worldTimer = setInterval(function () {
      var panel = $('panel-worldclock');
      if (panel && panel.classList.contains('active')) updateWorldClock();
    }, 1000);
  }

  /* ================= 9. 时间分析（新增） ================= */
  function updateAnalysis() {
    var container = $('analysis-grid');
    if (!container) return;
    var now = new Date();
    var y = now.getFullYear();

    // 年进度
    var yearStart = new Date(y, 0, 1);
    var yearEnd = new Date(y + 1, 0, 1);
    var yearTotal = yearEnd - yearStart;
    var yearPassed = now - yearStart;
    var yearPct = (yearPassed / yearTotal) * 100;
    var yearRemainDays = Math.ceil((yearEnd - now) / 86400000);

    // 季度
    var quarter = Math.floor(now.getMonth() / 3) + 1;
    var qStartMonth = (quarter - 1) * 3;
    var qStart = new Date(y, qStartMonth, 1);
    var qEnd = new Date(y, qStartMonth + 3, 1);
    var qTotal = qEnd - qStart;
    var qPassed = now - qStart;
    var qPct = (qPassed / qTotal) * 100;

    // 月进度
    var mStart = new Date(y, now.getMonth(), 1);
    var mEnd = new Date(y, now.getMonth() + 1, 1);
    var mTotal = mEnd - mStart;
    var mPassed = now - mStart;
    var mPct = (mPassed / mTotal) * 100;
    var mRemainDays = Math.ceil((mEnd - now) / 86400000);

    // 日进度
    var dayStart = new Date(y, now.getMonth(), now.getDate());
    var dayEnd = new Date(y, now.getMonth(), now.getDate() + 1);
    var dayPct = ((now - dayStart) / (dayEnd - dayStart)) * 100;
    var dayRemainMin = Math.ceil((dayEnd - now) / 60000);

    // 周进度（周一开始）
    var dayOfWeek = (now.getDay() + 6) % 7; // 周一=0
    var weekStart = new Date(y, now.getMonth(), now.getDate() - dayOfWeek);
    var weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    var weekPct = ((now - weekStart) / (weekEnd - weekStart)) * 100;

    // ISO 周、日序
    var isoW = isoWeek(now);
    var doy = dayOfYear(now);
    var doyTotal = (new Date(y, 11, 31) - new Date(y, 0, 1)) / 86400000 + 1;

    function bar(label, pct, extra) {
      return '<div class="anl-item">' +
        '<div class="anl-head">' +
          '<span class="anl-label">' + label + '</span>' +
          '<span class="anl-pct">' + pct.toFixed(1) + '%</span>' +
        '</div>' +
        '<div class="anl-bar"><div class="anl-fill" style="width:' + Math.min(100, pct).toFixed(1) + '%"></div></div>' +
        (extra ? '<div class="anl-extra">' + extra + '</div>' : '') +
        '</div>';
    }

    container.innerHTML =
      bar('📅 今日进度', dayPct, '剩余 <b>' + dayRemainMin + '</b> 分钟 · ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes())) +
      bar('📆 本周进度（周一开始）', weekPct, '第 ' + isoW + ' 周 · 周' + WEEK_CN[now.getDay()]) +
      bar('🗓 本月进度', mPct, '剩 <b>' + mRemainDays + '</b> 天') +
      bar('📊 第 ' + quarter + ' 季度进度', qPct, '第 ' + quarter + ' 季 · Q' + quarter) +
      bar('🎯 年度进度', yearPct, '年度第 <b>' + doy + '</b> / ' + doyTotal + ' 天 · 距年末 <b>' + yearRemainDays + '</b> 天');

    // 摘要信息
    var summary = $('analysis-summary');
    if (summary) {
      var isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
      var startOfYearDow = WEEK_CN[new Date(y, 0, 1).getDay()];
      summary.innerHTML =
        '<div class="anl-sum-item"><div class="anl-sum-label">年份</div><div class="anl-sum-value">' + y + (isLeap ? ' 🐟' : '') + '</div></div>' +
        '<div class="anl-sum-item"><div class="anl-sum-label">ISO 周数</div><div class="anl-sum-value">' + isoW + '</div></div>' +
        '<div class="anl-sum-item"><div class="anl-sum-label">年度第几天</div><div class="anl-sum-value">' + doy + ' / ' + doyTotal + '</div></div>' +
        '<div class="anl-sum-item"><div class="anl-sum-label">第几季度</div><div class="anl-sum-value">Q' + quarter + '</div></div>' +
        '<div class="anl-sum-item"><div class="anl-sum-label">元旦是</div><div class="anl-sum-value">周' + startOfYearDow + '</div></div>' +
        '<div class="anl-sum-item"><div class="anl-sum-label">距年末</div><div class="anl-sum-value">' + yearRemainDays + ' 天</div></div>';
    }
  }

  /* ================= 初始化 ================= */
  setTimeout(function () {
    updateTimezones();
    updateWorldClock();
    updateAnalysis();
    startWorldClock();
  }, 50);

  // 时间分析面板每 30 秒刷新（如果激活）
  setInterval(function () {
    var panel = $('panel-analysis');
    if (panel && panel.classList.contains('active')) updateAnalysis();
  }, 30000);

})();
/* js/age.js */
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

  /* ============ DOM ============ */
  var birthDateEl     = document.getElementById('birthDate');
  var refDateEl       = document.getElementById('refDate');
  var lifeExpEl       = document.getElementById('lifeExpectancy');
  var calcBtn         = document.getElementById('calcBtn');
  var resultSection   = document.getElementById('resultSection');
  var mainCard        = document.getElementById('mainCard');
  
  var ageYearsEl      = document.getElementById('ageYears');
  var ageExtraEl      = document.getElementById('ageExtra');
  var birthInfoEl     = document.getElementById('birthInfo');
  
  var zodiacEmojiEl   = document.getElementById('zodiacEmoji');
  var zodiacNameEl    = document.getElementById('zodiacName');
  var signEmojiEl     = document.getElementById('signEmoji');
  var signNameEl      = document.getElementById('signName');
  
  var statsGrid       = document.getElementById('statsGrid');
  var nextBirthdayCard= document.getElementById('nextBirthdayCard');
  var progressInfoEl  = document.getElementById('progressInfo');
  var progressFillEl  = document.getElementById('progressFill');
  var progressMarkerEl= document.getElementById('progressMarker');
  var progressEndEl   = document.getElementById('progressEnd');
  
  var lifeWeeksGrid   = document.getElementById('lifeWeeksGrid');
  var totalWeeksText  = document.getElementById('totalWeeksText');
  
  var milestoneList   = document.getElementById('milestoneList');
  var copyBtn         = document.getElementById('copyBtn');

  /* ============ 数据字典 ============ */
  var ZODIACS = [
    { emoji: '🐭', name: '鼠' }, { emoji: '🐮', name: '牛' },
    { emoji: '🐯', name: '虎' }, { emoji: '🐰', name: '兔' },
    { emoji: '🐲', name: '龙' }, { emoji: '🐍', name: '蛇' },
    { emoji: '🐴', name: '马' }, { emoji: '🐑', name: '羊' },
    { emoji: '🐵', name: '猴' }, { emoji: '🐔', name: '鸡' },
    { emoji: '🐶', name: '狗' }, { emoji: '🐷', name: '猪' }
  ];

  var SIGNS = [
    { emoji: '♑', name: '摩羯座', start: [12, 22] },
    { emoji: '♒', name: '水瓶座', start: [1, 20] },
    { emoji: '♓', name: '双鱼座', start: [2, 19] },
    { emoji: '♈', name: '白羊座', start: [3, 21] },
    { emoji: '♉', name: '金牛座', start: [4, 20] },
    { emoji: '♊', name: '双子座', start: [5, 21] },
    { emoji: '♋', name: '巨蟹座', start: [6, 22] },
    { emoji: '♌', name: '狮子座', start: [7, 23] },
    { emoji: '♍', name: '处女座', start: [8, 23] },
    { emoji: '♎', name: '天秤座', start: [9, 23] },
    { emoji: '♏', name: '天蝎座', start: [10, 24] },
    { emoji: '♐', name: '射手座', start: [11, 23] },
    { emoji: '♑', name: '摩羯座', start: [12, 22] }
  ];

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  var MILESTONES = [
    { age: 1,  tag: '周岁',    emoji: '🍼' },
    { age: 3,  tag: '幼儿园',  emoji: '🎒' },
    { age: 6,  tag: '小学',    emoji: '📚' },
    { age: 12, tag: '中学',    emoji: '📖' },
    { age: 18, tag: '成年',    emoji: '🎓' },
    { age: 22, tag: '毕业',    emoji: '🎉' },
    { age: 30, tag: '而立',    emoji: '🌳' },
    { age: 40, tag: '不惑',    emoji: '🌾' },
    { age: 50, tag: '知天命',  emoji: '🏔️' },
    { age: 60, tag: '花甲',    emoji: '🎊' },
    { age: 70, tag: '古稀',    emoji: '🏮' },
    { age: 80, tag: '杖朝',    emoji: '🌅' }
  ];

  /* ============ 日期工具 (基于 Day.js) ============ */
  function parseDayjs(str) {
    if (!str) return null;
    return dayjs(str);
  }

  function daysBetween(a, b) {
    return b.startOf('day').diff(a.startOf('day'), 'day');
  }

  function weekdayCN(d) {
    var days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return days[d.day()];
  }

  /* ============ 核心算法 ============ */
  function calcPreciseAge(birth, ref) {
    var years = ref.diff(birth, 'year');
    var months = ref.diff(birth.add(years, 'year'), 'month');
    var days = ref.diff(birth.add(years, 'year').add(months, 'month'), 'day');
    return { years: years, months: months, days: days };
  }

  function getLunarYear(date) {
    try {
      var parts = new Intl.DateTimeFormat('en-US-u-ca-chinese', { year: 'numeric' }).formatToParts(date.toDate());
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'relatedYear' || parts[i].type === 'year') {
          var v = parseInt(parts[i].value, 10);
          if (!isNaN(v) && v > 1800) return v;
        }
      }
    } catch (e) {}
    return date.year();
  }

  function getZodiac(birth) {
    var lunarYear = getLunarYear(birth);
    var idx = ((lunarYear - 1900) % 12 + 12) % 12;
    return ZODIACS[idx];
  }

  function getGanzhiYear(birth) {
    var lunarYear = getLunarYear(birth);
    var gan = GAN[((lunarYear - 4) % 10 + 10) % 10];
    var zhi = ZHI[((lunarYear - 4) % 12 + 12) % 12];
    return gan + zhi;
  }

  function getSign(birth) {
    var m = birth.month() + 1;
    var d = birth.date();
    for (var i = SIGNS.length - 1; i >= 0; i--) {
      var s = SIGNS[i].start;
      if (m > s[0] || (m === s[0] && d >= s[1])) return SIGNS[i];
    }
    return SIGNS[0];
  }

  function getLunarDateStr(date) {
    try {
      return new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' }).format(date.toDate());
    } catch (e) { return ''; }
  }

  function calcXuAge(birth, ref) {
    return getLunarYear(ref) - getLunarYear(birth) + 1;
  }

  function calcNextBirthday(birth, ref) {
    var m = birth.month(), d = birth.date();
    var thisYear = dayjs(new Date(ref.year(), m, d));
    var nextYear = dayjs(new Date(ref.year() + 1, m, d));

    var refZero = ref.startOf('day');
    
    if (thisYear.isSame(refZero, 'day')) {
      return { isToday: true, date: thisYear, daysLeft: 0 };
    }
    
    var target = thisYear.isAfter(refZero) ? thisYear : nextYear;
    return {
      isToday: false,
      date: target,
      daysLeft: target.diff(refZero, 'day')
    };
  }

  function fmtNum(n) {
    // 使用 Numeral.js
    return numeral(n).format('0,0');
  }
  function fmtCompactNum(n) {
    return numeral(n).format('0.0a');
  }

  /* ============ 核心渲染逻辑 ============ */
  var tickInterval = null;
  
  function calculate() {
    var birth = parseDayjs(birthDateEl.value);
    var ref = parseDayjs(refDateEl.value) || dayjs().startOf('day');
    ref = ref.startOf('day');

    if (!birth) return showToast('请输入出生日期', true);
    if (birth.isAfter(ref)) return showToast('出生日期不能晚于计算日期', true);

    var lifeExp = Math.max(30, Math.min(150, parseFloat(lifeExpEl.value) || 80));

    var precise = calcPreciseAge(birth, ref);
    var totalDays = daysBetween(birth, ref);
    var totalWeeks = Math.floor(totalDays / 7);
    var totalMonths = precise.years * 12 + precise.months;
    var totalHours = totalDays * 24;
    var totalMinutes = totalHours * 60;
    var totalSeconds = totalMinutes * 60;

    var zodiac = getZodiac(birth);
    var ganzhi = getGanzhiYear(birth);
    var sign = getSign(birth);
    var xuAge = calcXuAge(birth, ref);
    var lunarDate = getLunarDateStr(birth);
    var birthWeekday = weekdayCN(birth);
    var nb = calcNextBirthday(birth, ref);

    // 判断是否是生日当天
    if (nb.isToday) {
      mainCard.classList.add('is-birthday');
      showToast('🎉 今天是你的生日，生日快乐！');
    } else {
      mainCard.classList.remove('is-birthday');
    }

    // 1. 主卡片
    ageYearsEl.textContent = precise.years;
    var extra = [];
    if (precise.months > 0) extra.push(precise.months + ' 个月');
    if (precise.days > 0) extra.push(precise.days + ' 天');
    ageExtraEl.textContent = extra.length ? extra.join(' ') : '';

    birthInfoEl.textContent = '出生于 ' + birth.format('YYYY 年 M 月 D 日') + ' · ' + birthWeekday + (lunarDate ? ' · 农历 ' + lunarDate : '');
    zodiacEmojiEl.textContent = zodiac.emoji;
    zodiacNameEl.textContent = ganzhi + ' · ' + zodiac.name;
    signEmojiEl.textContent = sign.emoji;
    signNameEl.textContent = sign.name;

    // 2. 数据网格
    var stats = [
      { label: '精确年龄', value: precise.years + ' 岁 ' + precise.months + ' 个月 ' + precise.days + ' 天', sm: true },
      { label: '虚岁（中国传统）', value: xuAge + ' 岁', sm: false, sub: '按农历年计算' },
      { label: '总天数', value: fmtNum(totalDays) + ' 天', sm: false },
      { label: '总周数', value: fmtNum(totalWeeks) + ' 周', sm: false, sub: '余 ' + (totalDays % 7) + ' 天' },
      { label: '总月数', value: fmtNum(totalMonths) + ' 个月', sm: false },
      { label: '总小时数', value: fmtNum(totalHours) + ' 小时', sm: true },
      { label: '总分钟数', value: fmtCompactNum(totalMinutes) + ' 分钟', sm: true },
      { label: '总秒数', value: fmtCompactNum(totalSeconds) + ' 秒', sm: true, sub: '时间在滴答作响' }
    ];
    statsGrid.innerHTML = stats.map(function (s) {
      return '<div class="stat-cell">' +
        '<div class="stat-cell-label">' + s.label + '</div>' +
        '<div class="stat-cell-value' + (s.sm ? ' sm' : '') + '">' + s.value + '</div>' +
        (s.sub ? '<div class="stat-cell-sub">' + s.sub + '</div>' : '') +
        '</div>';
    }).join('');

    // 3. 下一个生日
    renderNextBirthday(birth, ref, nb);

    // 4. 人生进度
    renderProgress(precise.years, precise.months, precise.days, lifeExp);

    // 5. 人生周历
    renderLifeWeeks(precise.years, totalWeeks, lifeExp);

    // 6. 里程碑
    renderMilestones(birth, ref, precise.years);

    resultSection.hidden = false;
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderNextBirthday(birth, ref, nb) {
    if (tickInterval) clearInterval(tickInterval);

    if (nb.isToday) {
      nextBirthdayCard.innerHTML =
        '<div><span class="bd-today">🎂 今天就是生日！</span></div>' +
        '<div class="bd-date">' + nb.date.format('YYYY 年 M 月 D 日') + ' · ' + weekdayCN(nb.date) + '</div>' +
        '<div class="bd-detail"><span>祝你生日快乐，岁岁平安！</span></div>';
      return;
    }

    var weekday = weekdayCN(nb.date);
    var nextAge = nb.date.year() - birth.year();
    var lunarStr = getLunarDateStr(nb.date);
    var daysLeft = nb.daysLeft;

    nextBirthdayCard.innerHTML =
      '<div class="bd-main"><span class="bd-num">' + daysLeft + '</span><span class="bd-unit">天后</span></div>' +
      '<div class="bd-date">' + nb.date.format('YYYY 年 M 月 D 日') + ' · ' + weekday + (lunarStr ? ' · 农历 ' + lunarStr : '') + '</div>' +
      '<div id="live-timer-text" class="live-timer">正在计算...</div>' +
      '<div class="bd-detail">' +
        '<span>将满 <strong>' + nextAge + ' 岁</strong></span>' +
      '</div>';

    // 启动秒表
    var targetDate = nb.date.startOf('day');
    function updateTimer() {
      var el = document.getElementById('live-timer-text');
      if (!el) return;
      
      var now = dayjs();
      var diffSec = targetDate.diff(now, 'second');
      
      if (diffSec <= 0) {
        el.textContent = '🎉 生日快乐！';
        clearInterval(tickInterval);
        return;
      }
      
      var h = Math.floor(diffSec / 3600);
      var m = Math.floor((diffSec % 3600) / 60);
      var s = diffSec % 60;
      
      // 如果超过一天，就不需要显示秒了，直接提示
      if (h >= 24) {
        el.textContent = '精准倒计时：' + Math.floor(h/24) + ' 天 ' + (h%24) + ' 小时 ' + m + ' 分';
      } else {
        el.textContent = '精准倒计时：' + String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
      }
    }
    updateTimer();
    tickInterval = setInterval(updateTimer, 1000);
  }

  function renderProgress(years, months, days, lifeExp) {
    var totalDaysInLife = lifeExp * 365.25;
    var livedDays = (years * 365.25) + (months * 30.44) + days;
    var pct = Math.min(100, Math.max(0, (livedDays / totalDaysInLife) * 100));
    var remainingDays = Math.max(0, lifeExp * 365.25 - livedDays);

    var daysTo100 = Math.max(0, (100 * 365.25) - livedDays);
    var to100Str = daysTo100 > 0 ? ('距离 100 岁还有 ' + fmtNum(daysTo100) + ' 天') : '已超百岁，寿比南山！';

    progressInfoEl.innerHTML =
      '<span>已走过人生的 <strong>' + pct.toFixed(1) + '%</strong> (' + to100Str + ')</span>' +
      '<span>预计还剩 <strong>' + fmtNum(remainingDays) + '</strong> 天</span>';

    // 加上 setTimeout 让过渡动画生效
    setTimeout(function() {
      progressFillEl.style.width = pct + '%';
      progressMarkerEl.style.left = pct + '%';
    }, 50);
    
    progressEndEl.textContent = lifeExp + ' 岁';
  }

  function renderLifeWeeks(years, livedWeeks, lifeExp) {
    var totalWeeks = lifeExp * 52;
    totalWeeksText.textContent = totalWeeks;
    
    var html = '';
    // 为了性能，如果总周数太大，可以考虑减少，但 80*52 = 4160，DOM 节点数量尚可接受。
    for (var i = 0; i < totalWeeks; i++) {
      var isLived = i < livedWeeks;
      var title = '第 ' + (i + 1) + ' 周 (' + Math.floor(i/52) + ' 岁) - ' + (isLived ? '已度过' : '未到来');
      html += '<div class="dot ' + (isLived ? 'lived' : 'future') + '" title="' + title + '"></div>';
    }
    lifeWeeksGrid.innerHTML = html;
  }

  function renderMilestones(birth, ref, currentAge) {
    milestoneList.innerHTML = '';
    MILESTONES.forEach(function (m) {
      var item = document.createElement('div');
      item.className = 'milestone-item' + (currentAge >= m.age ? ' passed' : '');

      var targetDate = birth.add(m.age, 'year');
      var daysDiff = daysBetween(ref, targetDate);
      var statusHTML = '';
      var tagHTML = '';

      if (daysDiff > 0) {
        tagHTML = '<span class="milestone-tag">' + m.emoji + ' ' + m.tag + '</span>';
        statusHTML = '还有 <strong>' + fmtNum(daysDiff) + '</strong> 天';
      } else if (daysDiff < 0) {
        tagHTML = '<span class="milestone-tag passed-tag">✓ 已达成</span>';
        statusHTML = '已过 ' + fmtNum(Math.abs(daysDiff)) + ' 天';
      } else {
        tagHTML = '<span class="milestone-tag" style="background:#fce0e0;color:#a32222;">🎉 今天</span>';
        statusHTML = '<strong>就是今天！</strong>';
      }

      item.innerHTML =
        '<span class="milestone-age">' + m.age + ' 岁</span>' +
        tagHTML +
        '<span class="milestone-status">' + statusHTML + '</span>';

      milestoneList.appendChild(item);
    });
  }

  /* ============ 复制文本 ============ */
  function copySummary() {
    var birth = parseDayjs(birthDateEl.value);
    var ref = parseDayjs(refDateEl.value) || dayjs();
    if (!birth) return;

    var precise = calcPreciseAge(birth, ref);
    var totalDays = daysBetween(birth, ref);
    var zodiac = getZodiac(birth);
    var sign = getSign(birth);
    var xuAge = calcXuAge(birth, ref);
    var ganzhi = getGanzhiYear(birth);
    var nb = calcNextBirthday(birth, ref);
    var nbStr = nb.isToday ? '今天就是生日！' : '距离下次生日还有 ' + nb.daysLeft + ' 天';
    var lifeExp = parseFloat(lifeExpEl.value) || 80;
    var pct = ((precise.years * 365.25 + precise.months * 30.44 + precise.days) / (lifeExp * 365.25) * 100).toFixed(1);

    var text =
      '🎂 年龄计算报告\n\n' +
      '出生日期：' + birth.format('YYYY 年 M 月 D 日') + ' (' + weekdayCN(birth) + ')\n' +
      '精确年龄：' + precise.years + ' 岁 ' + precise.months + ' 个月 ' + precise.days + ' 天\n' +
      '总天数：' + fmtNum(totalDays) + ' 天\n' +
      '生肖：' + ganzhi + ' ' + zodiac.name + ' (虚岁 ' + xuAge + ' 岁)\n' +
      '星座：' + sign.name + '\n' +
      '人生进度：' + pct + '% (按 ' + lifeExp + ' 岁预期)\n' +
      nbStr + '\n\n' +
      '—— 由工具站生成';

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 报告已复制到剪贴板');
      }).catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast('✅ 报告已复制'); }
    catch (e) { showToast('复制失败', true); }
    document.body.removeChild(ta);
  }

  /* ============ 事件绑定 ============ */
  calcBtn.addEventListener('click', calculate);
  copyBtn.addEventListener('click', copySummary);

  [birthDateEl, refDateEl, lifeExpEl].forEach(function (el) {
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter') calculate(); });
  });

  [birthDateEl, refDateEl, lifeExpEl].forEach(function (el) {
    el.addEventListener('change', function () {
      if (!resultSection.hidden && birthDateEl.value) calculate();
    });
  });

  /* ============ 初始化 ============ */
  function init() {
    var today = dayjs();
    refDateEl.value = today.format('YYYY-MM-DD');

    var defaultBirth = today.subtract(20, 'year');
    birthDateEl.value = defaultBirth.format('YYYY-MM-DD');

    calculate();
  }

  init();
})();
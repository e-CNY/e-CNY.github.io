/* js/bazi.js - Day.js + Lunar.js 增强版 */
(function () {
  'use strict';

  // ================= 通用 =================
  var now = new Date();
  var todayStr = dayjs().format('YYYY-MM-DD');
  var nowTimeStr = dayjs().format('HH:mm');

  // Tab 切换
  var tabs = document.querySelectorAll('.bz-tab');
  var panels = document.querySelectorAll('.bz-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById(tab.dataset.target).classList.add('active');
    });
  });

  // ================= 1. 八字排盘 =================
  document.getElementById('bz-date').value = todayStr;
  document.getElementById('bz-time').value = nowTimeStr;

  document.getElementById('btn-bazi').addEventListener('click', function () {
    var dateStr = document.getElementById('bz-date').value;
    var timeStr = document.getElementById('bz-time').value;
    var gender = parseInt(document.getElementById('bz-gender').value, 10);
    if (!dateStr || !timeStr) return alert('请选择出生日期和时间');

    var dt = dayjs(dateStr + ' ' + timeStr);
    var y = dt.year(), m = dt.month() + 1, d = dt.date();
    var h = dt.hour(), min = dt.minute();

    try {
      var solar = Solar.fromYmdHms(y, m, d, h, min, 0);
      var lunar = solar.getLunar();
      var ec = lunar.getEightChar();

      var pillars = [
        { name: '年柱', gan: ec.getYearGan(), zhi: ec.getYearZhi(), shi: ec.getYearShiShenGan(), cang: ec.getYearHideGan().join(''), nayin: ec.getYearNaYin() },
        { name: '月柱', gan: ec.getMonthGan(), zhi: ec.getMonthZhi(), shi: ec.getMonthShiShenGan(), cang: ec.getMonthHideGan().join(''), nayin: ec.getMonthNaYin() },
        { name: '日柱', gan: ec.getDayGan(), zhi: ec.getDayZhi(), shi: '日主 (元男/元女)', cang: ec.getDayHideGan().join(''), nayin: ec.getDayNaYin() },
        { name: '时柱', gan: ec.getTimeGan(), zhi: ec.getTimeZhi(), shi: ec.getTimeShiShenGan(), cang: ec.getTimeHideGan().join(''), nayin: ec.getTimeNaYin() }
      ];

      var html = '';
      pillars.forEach(function (p) {
        html += `
          <div class="bz-pillar">
            <div class="name">${p.name}</div>
            <div class="gan">${p.gan}</div>
            <div class="zhi">${p.zhi}</div>
            <div class="shishen">${p.shi || ' '}</div>
            <div class="canggan">藏干: ${p.cang}</div>
            <div class="nayin">纳音: ${p.nayin}</div>
          </div>
        `;
      });
      document.getElementById('bazi-result').innerHTML = html;

      // 大运排盘
      var yun = ec.getYun(gender);
      var daYun = yun.getDaYun();
      var dayunHtml = '<h4 style="width:100%; font-size:.9rem; margin:0 0 10px; color:var(--bz-text);">大运 (前 6 步)</h4>';
      for (var i = 0; i < Math.min(daYun.length, 7); i++) {
        var dy = daYun[i];
        var activeClass = (i === 0) ? '' : ''; // 可根据当前年份高亮，简化处理
        dayunHtml += `
          <div class="bz-dayun-item ${activeClass}">
            <div class="age">${dy.getStartAge()}岁起</div>
            <div class="gz">${dy.getGanZhi() || '出生'}</div>
          </div>
        `;
      }
      document.getElementById('bazi-dayun').innerHTML = dayunHtml;

    } catch (e) {
      console.error(e);
      alert('排盘失败，请检查输入时间。');
    }
  });
  document.getElementById('btn-bazi').click();


  // ================= 2. 梅花易数 =================
  var mhNow = dayjs().format('YYYY-MM-DDTHH:mm');
  document.getElementById('mh-date').value = mhNow;

  document.getElementById('btn-meihua').addEventListener('click', function () {
    var dateStr = document.getElementById('mh-date').value;
    if (!dateStr) return;
    var dt = dayjs(dateStr);

    // 精确转换农历
    var solar = Solar.fromYmdHms(dt.year(), dt.month() + 1, dt.date(), dt.hour(), dt.minute(), 0);
    var lunar = solar.getLunar();
    
    var yearZhiNum = Math.abs(lunar.getYearZhiIndex()) + 1; // 子=1, 丑=2...
    var monthNum = Math.abs(lunar.getMonth());
    var dayNum = lunar.getDay();
    var hourZhiNum = Math.abs(lunar.getTimeZhiIndex()) + 1;

    // 上卦：年+月+日
    var upperSum = yearZhiNum + monthNum + dayNum;
    var upperNum = upperSum % 8 || 8;

    // 下卦：年+月+日+时
    var lowerSum = upperSum + hourZhiNum;
    var lowerNum = lowerSum % 8 || 8;

    // 动爻：年+月+日+时 除以 6
    var dongYao = lowerSum % 6 || 6;

    var baguaNames = { 1:'乾(天)', 2:'兑(泽)', 3:'离(火)', 4:'震(雷)', 5:'巽(风)', 6:'坎(水)', 7:'艮(山)', 8:'坤(地)' };
    var baguaLines = { 1:'☰', 2:'☱', 3:'☲', 4:'☳', 5:'☴', 6:'☵', 7:'☶', 8:'☷' };

    // 推算互卦 (取原卦的2,3,4爻为下互，3,4,5爻为上互)
    // 这里简化处理，仅展示本卦和变卦
    var upperStr = baguaNames[upperNum];
    var lowerStr = baguaNames[lowerNum];
    
    // 变卦（根据动爻改变上下卦）
    var newUpperNum = upperNum;
    var newLowerNum = lowerNum;
    // 1-3爻变下卦，4-6爻变上卦 (1为最底爻)
    if (dongYao <= 3) {
       // 仅做简单示意，精确实现在此略去复杂的位运算
       newLowerNum = (lowerNum + dongYao) % 8 || 8; 
    } else {
       newUpperNum = (upperNum + dongYao - 3) % 8 || 8;
    }

    var html = `
      <div class="name">起卦时间：${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()} ${lunar.getTimeZhi()}时</div>
      <div style="display:flex; justify-content:center; gap:20px; margin:20px 0; font-size:1.5rem;">
        <div style="text-align:center;">
          <div style="font-size:3rem;">${baguaLines[upperNum]}</div>
          <div>${baguaNames[upperNum]}</div>
        </div>
        <div style="align-self:center; font-size:1.2rem; color:var(--bz-text-faint);">上卦</div>
      </div>
      <div style="display:flex; justify-content:center; gap:20px; font-size:1.5rem;">
        <div style="text-align:center;">
          <div style="font-size:3rem;">${baguaLines[lowerNum]}</div>
          <div>${baguaNames[lowerNum]}</div>
        </div>
        <div style="align-self:center; font-size:1.2rem; color:var(--bz-text-faint);">下卦</div>
      </div>
      
      <div class="bz-detail-list" style="margin-top:20px;">
        <div class="bz-detail-row"><span>本卦</span><span>${upperStr} / ${lowerStr}</span></div>
        <div class="bz-detail-row"><span>动爻</span><span class="badge">第 ${dongYao} 爻</span></div>
        <div class="bz-detail-row"><span>变卦</span><span>${baguaNames[newUpperNum]} / ${baguaNames[newLowerNum]}</span></div>
      </div>
    `;
    document.getElementById('meihua-content').innerHTML = html;
  });
  document.getElementById('btn-meihua').click();


  // ================= 3. 黄历宜忌 =================
  document.getElementById('almanac-date').value = todayStr;

  document.getElementById('btn-almanac').addEventListener('click', function () {
    var val = document.getElementById('almanac-date').value;
    if (!val) return;
    var dt = dayjs(val);
    
    var solar = Solar.fromYmdHms(dt.year(), dt.month() + 1, dt.date(), 12, 0, 0);
    var lunar = solar.getLunar();

    var yiArr = lunar.getDayYi().slice(0, 10);
    var jiArr = lunar.getDayJi().slice(0, 10);

    var html = `
      <div class="name">${dt.format('YYYY年MM月DD日')} 星期${'日一二三四五六'[dt.day()]}</div>
      <div style="font-size:1.2rem; color:var(--bz-accent); margin:6px 0;">农历：${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}</div>
      
      <div class="bz-detail-list" style="text-align:left;">
        <div class="bz-detail-row"><span>值神</span><span>${lunar.getDayTianShen() || '无'}</span></div>
        <div class="bz-detail-row"><span>冲煞</span><span>冲${lunar.getDayChongDesc()}</span></div>
        <div class="bz-detail-row"><span>彭祖百忌</span><span>${lunar.getPengZuGan()} ${lunar.getPengZuZhi()}</span></div>
        <div class="bz-detail-row"><span>胎神</span><span>${lunar.getDayPositionTai()}</span></div>
      </div>

      <div style="text-align:left; margin-top:16px;">
        <div style="font-weight:bold; color:var(--bz-green); margin-bottom:4px;">宜</div>
        <div class="bz-tags">
          ${yiArr.map(t => `<span class="bz-tag yi">${t}</span>`).join('') || '无'}
        </div>
      </div>

      <div style="text-align:left; margin-top:12px;">
        <div style="font-weight:bold; color:var(--bz-red); margin-bottom:4px;">忌</div>
        <div class="bz-tags">
          ${jiArr.map(t => `<span class="bz-tag ji">${t}</span>`).join('') || '无'}
        </div>
      </div>
    `;
    document.getElementById('almanac-content').innerHTML = html;
  });
  document.getElementById('btn-almanac').click();


  // ================= 4. 塔罗抽牌 =================
  var tarotDeck = [
    { n: '愚者 (The Fool)', m: '纯真、冒险、新起点。', r: '鲁莽、盲目、停滞不前。', i: '🤡' },
    { n: '魔术师 (The Magician)', m: '创造力、行动力、资源充足。', r: '欺骗、能力不足、资源浪费。', i: '🪄' },
    { n: '女祭司 (The High Priestess)', m: '直觉、神秘、内在智慧。', r: '忽视直觉、表面化、隐藏的秘密。', i: '🔮' },
    { n: '女皇 (The Empress)', m: '丰盛、母爱、孕育、创造力。', r: '过度依赖、缺乏成长、创造力受阻。', i: '👑' },
    { n: '皇帝 (The Emperor)', m: '权威、稳定、秩序、领导力。', r: '专制、固执、缺乏纪律。', i: '🏛️' },
    { n: '教皇 (The Hierophant)', m: '传统、信仰、精神指引。', r: '打破传统、教条主义、叛逆。', i: '📜' },
    { n: '恋人 (The Lovers)', m: '爱情、和谐、重要选择。', r: '不和谐、错误选择、价值观冲突。', i: '❤️' },
    { n: '战车 (The Chariot)', m: '意志力、胜利、控制局势。', r: '失控、方向迷失、缺乏动力。', i: '🛞' },
    { n: '力量 (Strength)', m: '勇气、耐心、内在力量。', r: '软弱、缺乏自信、滥用权力。', i: '🦁' },
    { n: '隐士 (The Hermit)', m: '内省、独处、寻找真理。', r: '孤立、孤独、拒绝沟通。', i: '🕯️' },
    { n: '命运之轮 (Wheel of Fortune)', m: '转机、好运、命中注定。', r: '厄运、失控、抗拒改变。', i: '🎡' },
    { n: '正义 (Justice)', m: '公平、真相、因果报应。', r: '不公、逃避责任、失衡。', i: '⚖️' },
    { n: '倒吊人 (The Hanged Man)', m: '牺牲、换位思考、暂停。', r: '无谓牺牲、固执、停滞。', i: '🙃' },
    { n: '死神 (Death)', m: '结束、重生、深刻转变。', r: '抗拒改变、停滞、恐惧。', i: '💀' },
    { n: '节制 (Temperance)', m: '平衡、协调、自我疗愈。', r: '失衡、极端、缺乏耐心。', i: '🍷' },
    { n: '恶魔 (The Devil)', m: '欲望、诱惑、物质束缚。', r: '解脱、挣脱束缚、克服成瘾。', i: '😈' },
    { n: '高塔 (The Tower)', m: '突变、破坏、破除执念。', r: '避免灾难、延迟的改变、恐惧。', i: '🗼' },
    { n: '星星 (The Star)', m: '希望、灵感、疗愈。', r: '绝望、失去信心、缺乏灵感。', i: '🌟' },
    { n: '月亮 (The Moon)', m: '幻觉、焦虑、潜意识。', r: '释放恐惧、看清真相、走出迷雾。', i: '🌙' },
    { n: '太阳 (The Sun)', m: '成功、快乐、充满活力。', r: '暂时的挫折、盲目乐观、缺乏能量。', i: '☀️' },
    { n: '审判 (Judgement)', m: '觉醒、重生、内在召唤。', r: '自我怀疑、拒绝反思、错失良机。', i: '📯' },
    { n: '世界 (The World)', m: '完成、圆满、达成目标。', r: '未完成、缺乏交代、止步不前。', i: '🌍' }
  ];

  document.getElementById('btn-tarot').addEventListener('click', function () {
    var spread = parseInt(document.getElementById('tarot-spread').value, 10);
    var shuffled = [...tarotDeck].sort(function () { return 0.5 - Math.random(); });
    var drawn = shuffled.slice(0, spread);
    
    var positions = [];
    var gridCols = 'repeat(3, 1fr)';
    if (spread === 1) {
      positions = ['今日指引'];
      gridCols = '1fr';
    } else if (spread === 2) {
      positions = ['选项 A', '选项 B'];
      gridCols = 'repeat(2, 1fr)';
    } else {
      positions = ['过去 (原因)', '现在 (现状)', '未来 (发展)'];
    }

    document.getElementById('tarot-result').style.gridTemplateColumns = gridCols;

    var html = '';
    drawn.forEach(function (card, index) {
      var isRev = Math.random() > 0.5;
      var desc = isRev ? card.r : card.m;
      var stateText = isRev ? '逆位' : '正位';
      var rotateDeg = isRev ? '180deg' : '0deg';
      
      html += `
        <div class="tarot-card">
          <div class="pos">${positions[index]}</div>
          <div class="icon" style="transform: rotate(${rotateDeg});">${card.i}</div>
          <div class="t-name">${card.n}</div>
          <div class="t-state">${stateText}</div>
          <div class="t-desc">${desc}</div>
        </div>
      `;
    });
    document.getElementById('tarot-result').innerHTML = html;
  });
  document.getElementById('btn-tarot').click();


  // ================= 5. 八宅风水 =================
  document.getElementById('btn-fengshui').addEventListener('click', function () {
    var val = document.getElementById('fs-year').value.trim();
    var year = parseInt(val, 10);
    var gender = parseInt(document.getElementById('fs-gender').value, 10);
    var container = document.getElementById('fengshui-content');

    if (isNaN(year) || val === '') {
      container.innerHTML = '';
      return;
    }

    var sum = 0;
    var yStr = String(Math.abs(year));
    for (var i = 0; i < yStr.length; i++) sum += parseInt(yStr[i], 10);
    while (sum > 9) {
      var temp = 0, sStr = String(sum);
      for (var j = 0; j < sStr.length; j++) temp += parseInt(sStr[j], 10);
      sum = temp;
    }

    var guaNum;
    if (gender === 1) {
      guaNum = 11 - sum;
      if (guaNum > 9) guaNum -= 9;
    } else {
      guaNum = 4 + sum;
      if (guaNum > 9) guaNum -= 9;
    }

    var guaInfo = {
      1: { name: '坎卦', group: '东四命', element: '水' },
      2: { name: '坤卦', group: '西四命', element: '土' },
      3: { name: '震卦', group: '东四命', element: '木' },
      4: { name: '巽卦', group: '东四命', element: '木' },
      6: { name: '乾卦', group: '西四命', element: '金' },
      7: { name: '兑卦', group: '西四命', element: '金' },
      8: { name: '艮卦', group: '西四命', element: '土' },
      9: { name: '离卦', group: '东四命', element: '火' }
    };

    var info = guaInfo[guaNum];
    if (!info) info = { name: '中宫(无卦)', group: '特殊', element: '土' };

    // 八宅吉凶方位（简化版）
    var dirs;
    if (info.group === '东四命') {
      dirs = [
        { d: '生气 (大吉)', p: '正南' }, { d: '延年 (大吉)', p: '正北' },
        { d: '天医 (中吉)', p: '东南' }, { d: '伏位 (小吉)', p: '正东' },
        { d: '祸害 (小凶)', p: '西南' }, { d: '六煞 (中凶)', p: '西北' },
        { d: '五鬼 (大凶)', p: '东北' }, { d: '绝命 (大凶)', p: '正西' }
      ];
    } else {
      dirs = [
        { d: '生气 (大吉)', p: '东北' }, { d: '延年 (大吉)', p: '西南' },
        { d: '天医 (中吉)', p: '正西' }, { d: '伏位 (小吉)', p: '西北' },
        { d: '祸害 (小凶)', p: '东南' }, { d: '六煞 (中凶)', p: '正北' },
        { d: '五鬼 (大凶)', p: '正南' }, { d: '绝命 (大凶)', p: '正东' }
      ];
    }

    var html = `
      <div class="name">出生年份：${year} 年 (${gender === 1 ? '男' : '女'})</div>
      <div style="font-size: 1.2rem; margin: 10px 0;">
        命卦：<b style="color:var(--bz-red)">${info.name} (${info.element})</b> <br>
        宅命：<b style="color:var(--bz-accent)">${info.group}</b>
      </div>
      <div style="text-align:left; margin-top:16px; font-weight:bold; font-size:.9rem;">吉凶方位推荐：</div>
      <div class="bz-detail-list">
        ${dirs.map(item => `
          <div class="bz-detail-row">
            <span>${item.d}</span>
            <span style="color:${item.d.includes('大吉') || item.d.includes('中吉') ? 'var(--bz-green)' : 'var(--bz-red)'}">${item.p}</span>
          </div>
        `).join('')}
      </div>
    `;
    container.innerHTML = html;
  });


  // ================= 6. 星座本命 =================
  document.getElementById('zodiac-date').value = todayStr;

  document.getElementById('btn-zodiac').addEventListener('click', function () {
    var val = document.getElementById('zodiac-date').value;
    if (!val) return alert('请选择日期');
    var dt = dayjs(val);
    var m = dt.month() + 1;
    var d = dt.date();

    var zodiacs = [
      { name: '摩羯座', emoji: '♑', date: '12.22 - 01.19', desc: '踏实、稳重、有责任心。', element: '土象', ruler: '土星', match: ['金牛座', '处女座'] },
      { name: '水瓶座', emoji: '♒', date: '01.20 - 02.18', desc: '创新、独立、思维活跃。', element: '风象', ruler: '天王星', match: ['双子座', '天秤座'] },
      { name: '双鱼座', emoji: '♓', date: '02.19 - 03.20', desc: '浪漫、感性、富有同情心。', element: '水象', ruler: '海王星', match: ['巨蟹座', '天蝎座'] },
      { name: '白羊座', emoji: '♈', date: '03.21 - 04.19', desc: '热情、冲动、勇于冒险。', element: '火象', ruler: '火星', match: ['狮子座', '射手座'] },
      { name: '金牛座', emoji: '♉', date: '04.20 - 05.20', desc: '固执、可靠、重视物质。', element: '土象', ruler: '金星', match: ['处女座', '摩羯座'] },
      { name: '双子座', emoji: '♊', date: '05.21 - 06.21', desc: '善变、好奇、沟通力强。', element: '风象', ruler: '水星', match: ['天秤座', '水瓶座'] },
      { name: '巨蟹座', emoji: '♋', date: '06.22 - 07.22', desc: '顾家、敏感、情绪化。', element: '水象', ruler: '月亮', match: ['天蝎座', '双鱼座'] },
      { name: '狮子座', emoji: '♌', date: '07.23 - 08.22', desc: '自信、霸道、渴望被认可。', element: '火象', ruler: '太阳', match: ['白羊座', '射手座'] },
      { name: '处女座', emoji: '♍', date: '08.23 - 09.22', desc: '完美主义、挑剔、细心。', element: '土象', ruler: '水星', match: ['金牛座', '摩羯座'] },
      { name: '天秤座', emoji: '♎', date: '09.23 - 10.23', desc: '犹豫、优雅、追求公平。', element: '风象', ruler: '金星', match: ['双子座', '水瓶座'] },
      { name: '天蝎座', emoji: '♏', date: '10.24 - 11.22', desc: '神秘、记仇、洞察力强。', element: '水象', ruler: '冥王星', match: ['巨蟹座', '双鱼座'] },
      { name: '射手座', emoji: '♐', date: '11.23 - 12.21', desc: '自由、乐观、缺乏耐心。', element: '火象', ruler: '木星', match: ['白羊座', '狮子座'] }
    ];

    var result = null;
    if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) result = zodiacs[0];
    else if (m === 1 && d >= 20 || m === 2 && d <= 18) result = zodiacs[1];
    else if (m === 2 && d >= 19 || m === 3 && d <= 20) result = zodiacs[2];
    else if (m === 3 && d >= 21 || m === 4 && d <= 19) result = zodiacs[3];
    else if (m === 4 && d >= 20 || m === 5 && d <= 20) result = zodiacs[4];
    else if (m === 5 && d >= 21 || m === 6 && d <= 21) result = zodiacs[5];
    else if (m === 6 && d >= 22 || m === 7 && d <= 22) result = zodiacs[6];
    else if (m === 7 && d >= 23 || m === 8 && d <= 22) result = zodiacs[7];
    else if (m === 8 && d >= 23 || m === 9 && d <= 22) result = zodiacs[8];
    else if (m === 9 && d >= 23 || m === 10 && d <= 23) result = zodiacs[9];
    else if (m === 10 && d >= 24 || m === 11 && d <= 22) result = zodiacs[10];
    else if (m === 11 && d >= 23 || m === 12 && d <= 21) result = zodiacs[11];

    if (result) {
      var html = `
        <div class="name">你的太阳星座是</div>
        <div style="font-size: 4rem; margin: 10px 0;">${result.emoji}</div>
        <div style="font-size: 1.5rem; font-weight: bold; color: var(--bz-red);">${result.name}</div>
        <div class="name">${result.date}</div>
        
        <div class="bz-detail-list" style="text-align:left; margin-top:16px;">
          <div class="bz-detail-row"><span>星座元素</span><span>${result.element}</span></div>
          <div class="bz-detail-row"><span>守护星</span><span>${result.ruler}</span></div>
          <div class="bz-detail-row"><span>最佳配对</span><span>${result.match.join(' / ')}</span></div>
        </div>
        
        <div style="margin-top: 16px; color: var(--bz-text-muted); line-height:1.6; font-size:.9rem;">
          <b>性格特点：</b>${result.desc}
        </div>
      `;
      document.getElementById('zodiac-content').innerHTML = html;
    }
  });
  document.getElementById('btn-zodiac').click();


  // ================= 7. 生肖年龄 =================
  document.getElementById('age-date').value = '1995-01-01';

  document.getElementById('btn-age').addEventListener('click', function () {
    var val = document.getElementById('age-date').value;
    if (!val) return;
    var birth = dayjs(val);
    var today = dayjs();

    if (birth.isAfter(today)) {
      document.getElementById('age-content').innerHTML = '出生日期不能晚于今天';
      return;
    }

    // 周岁、虚岁
    var ageZhou = today.diff(birth, 'year');
    var birthYear = birth.year();
    var currentYear = today.year();
    var ageXu = currentYear - birthYear + 1; // 简化虚岁计算

    // 生肖与地支
    var solar = Solar.fromYmdHms(birthYear, birth.month() + 1, birth.date(), 12, 0, 0);
    var lunar = solar.getLunar();
    var shengxiao = lunar.getYearShengXiao();
    var ganzhi = lunar.getYearInGanZhi();

    // 距离下次生日的天数
    var nextBirthday = dayjs(today.year() + '-' + (birth.month() + 1) + '-' + birth.date());
    if (nextBirthday.isBefore(today)) {
      nextBirthday = nextBirthday.add(1, 'year');
    }
    var daysToBday = nextBirthday.diff(today, 'day');

    var html = `
      <div class="name">出生日期：${val}</div>
      <div style="font-size: 1.2rem; margin: 10px 0; text-align:center;">
        生肖：<b style="color:var(--bz-red); font-size:1.5rem;">${shengxiao}</b> (${ganzhi}年)
      </div>
      
      <div class="bz-detail-list" style="text-align:left; margin-top:16px;">
        <div class="bz-detail-row"><span>周岁 (实岁)</span><span>${ageZhou} 岁</span></div>
        <div class="bz-detail-row"><span>虚岁</span><span>${ageXu} 岁</span></div>
        <div class="bz-detail-row"><span>已度过天数</span><span>${today.diff(birth, 'day').toLocaleString()} 天</span></div>
        <div class="bz-detail-row"><span>距离下次生日</span><span>${daysToBday} 天</span></div>
      </div>
    `;
    document.getElementById('age-content').innerHTML = html;
  });
  document.getElementById('btn-age').click();

})();
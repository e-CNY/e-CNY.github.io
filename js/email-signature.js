/* js/email-signature.js —— 邮件签名生成器（内联样式 / table 布局 / 兼容邮件客户端） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('es-toast');
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/\n/g, ' ');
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
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  function isLightColor(hex) {
    var rgb = hexToRgb(hex);
    var lum = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
    return lum > 150;
  }

  /* ============================================================
   * 数据配置
   * ============================================================ */
  var TEMPLATES = [
    { id: 'classic', name: '经典左图右文' },
    { id: 'modern', name: '现代简洁' },
    { id: 'card', name: '卡片式' },
    { id: 'minimal', name: '极简纯文字' },
    { id: 'dark', name: '商务深色' },
    { id: 'twocol', name: '双栏名片' },
    { id: 'banner', name: '顶部横幅' },
    { id: 'line', name: '横线分隔' }
  ];

  var PRESETS = [
    { name: '商务蓝', primary: '#2563eb', text: '#1f2937', bg: '#ffffff', divider: '#dbeafe' },
    { name: '中国红', primary: '#b91c1c', text: '#3d2a2a', bg: '#fffafa', divider: '#fecaca' },
    { name: '森林绿', primary: '#15803d', text: '#1c2d22', bg: '#f7fdf9', divider: '#bbf7d0' },
    { name: '极简灰', primary: '#4b5563', text: '#1f2937', bg: '#ffffff', divider: '#e5e7eb' },
    { name: '暖阳橙', primary: '#d97706', text: '#3b2a12', bg: '#fffdf7', divider: '#fde68a' },
    { name: '深空黑', primary: '#e0b04a', text: '#f0e6d2', bg: '#1a1510', divider: '#3d362c' },
    { name: '科技青', primary: '#0891b2', text: '#0f2933', bg: '#f4fbfd', divider: '#bae6fd' },
    { name: '优雅紫', primary: '#7c3aed', text: '#2e1a47', bg: '#faf8ff', divider: '#ddd6fe' }
  ];

  var SOCIAL_NETWORKS = [
    { id: 'wechat', label: '微信', placeholder: '微信号' },
    { id: 'weibo', label: '微博', placeholder: '微博链接或昵称' },
    { id: 'linkedin', label: 'LinkedIn', placeholder: '个人主页链接' },
    { id: 'github', label: 'GitHub', placeholder: '用户名或链接' },
    { id: 'twitter', label: 'X / Twitter', placeholder: '@username' },
    { id: 'douyin', label: '抖音', placeholder: '抖音号' },
    { id: 'bilibili', label: '哔哩哔哩', placeholder: 'UID 或链接' },
    { id: 'xiaohongshu', label: '小红书', placeholder: '小红书号' }
  ];

  var FONT_STACKS = {
    system: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", Arial, sans-serif',
    yahei: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", Arial, sans-serif',
    songti: 'SimSun, "STSong", "Songti SC", Georgia, serif',
    arial: 'Arial, Helvetica, "PingFang SC", "Microsoft YaHei", sans-serif',
    georgia: 'Georgia, "Times New Roman", "Songti SC", serif'
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    template: 'classic',
    name: '张三',
    nameEn: 'Zhang San',
    title: '高级产品经理',
    dept: '产品研发部',
    company: '星辰科技有限公司',
    slogan: '让科技更有温度',
    mobile: '138 0013 8000',
    tel: '021-8888 8888',
    email: 'zhangsan@starlight-tech.com',
    website: 'https://www.starlight-tech.com',
    address: '上海市浦东新区张江高科技园区 88 号',
    showAvatar: true,
    avatarUrl: '',
    avatarData: '',
    avatarSize: 72,
    avatarShape: 'circle',
    socials: {},
    primary: '#2563eb',
    text: '#1f2937',
    bg: '#ffffff',
    divider: '#dbeafe',
    font: 'system',
    width: 560,
    radius: 12,
    padding: 20,
    showDivider: true,
    showSlogan: true,
    showSocial: true,
    showBorder: false,
    client: 'outlook',
    codeVisible: false
  };

  SOCIAL_NETWORKS.forEach(function (s) {
    state.socials[s.id] = { enabled: false, value: '' };
  });

  /* ============================================================
   * DOM
   * ============================================================ */
  var tplGridEl      = $('es-tpl-grid');
  var presetGridEl   = $('es-preset-grid');
  var socialListEl   = $('es-social-list');

  var nameEl         = $('es-name');
  var nameEnEl       = $('es-name-en');
  var titleEl        = $('es-title');
  var deptEl         = $('es-dept');
  var companyEl      = $('es-company');
  var sloganEl       = $('es-slogan');

  var mobileEl       = $('es-mobile');
  var telEl          = $('es-tel');
  var emailEl        = $('es-email');
  var websiteEl      = $('es-website');
  var addressEl      = $('es-address');

  var showAvatarEl   = $('es-show-avatar');
  var avatarUrlEl    = $('es-avatar-url');
  var avatarFileEl   = $('es-avatar-file');
  var avatarSizeEl   = $('es-avatar-size');
  var avatarShapeEl  = $('es-avatar-shape');

  var primaryEl      = $('es-primary');
  var textEl         = $('es-text');
  var bgEl           = $('es-bg');
  var dividerEl      = $('es-divider');
  var fontEl         = $('es-font');
  var widthEl        = $('es-width');
  var radiusEl       = $('es-radius');
  var paddingEl      = $('es-padding');
  var showDividerEl  = $('es-show-divider');
  var showSloganEl   = $('es-show-slogan');
  var showSocialEl   = $('es-show-social');
  var showBorderEl   = $('es-show-border');

  var sampleBtn      = $('es-sample');
  var clearBtn       = $('es-clear');
  var historyListEl  = $('es-history-list');
  var historyCountEl = $('es-history-count');
  var historyClearBtn= $('es-history-clear');
  var statsEl        = $('es-stats');

  var clientSel      = $('es-client');
  var previewStageEl = $('es-preview-stage');
  var mailTitleEl    = $('es-mail-window-title');
  var sigPreviewEl   = $('es-signature-preview');
  var sigWrapEl      = $('es-signature-wrap');
  var codePanelEl    = $('es-code-panel');
  var codeInnerEl    = $('es-code-inner');
  var codeToggleBtn  = $('es-code-toggle');

  var copyHtmlBtn    = $('es-copy-html');
  var copyTextBtn    = $('es-copy-text');
  var dlHtmlBtn      = $('es-dl-html');
  var dlPngBtn       = $('es-dl-png');
  var dlPageBtn      = $('es-dl-page');
  var codeCopyInside = $('es-code-copy-inside');

  /* ============================================================
   * 首字母头像生成
   * ============================================================ */
  function generateInitialAvatar(name, bgColor) {
    var c = document.createElement('canvas');
    var size = 160;
    c.width = size;
    c.height = size;
    var ctx = c.getContext('2d');
    ctx.fillStyle = bgColor || '#2563eb';
    ctx.fillRect(0, 0, size, size);

    var text = String(name || '?').trim().charAt(0).toUpperCase() || '?';
    ctx.fillStyle = isLightColor(bgColor) ? '#1f2937' : '#ffffff';
    ctx.font = 'bold 76px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, size / 2, size / 2 + 4);
    return c.toDataURL('image/png');
  }

  /* ============================================================
   * 收集状态
   * ============================================================ */
  function collectStateFromUI() {
    state.name = nameEl.value;
    state.nameEn = nameEnEl.value;
    state.title = titleEl.value;
    state.dept = deptEl.value;
    state.company = companyEl.value;
    state.slogan = sloganEl.value;
    state.mobile = mobileEl.value;
    state.tel = telEl.value;
    state.email = emailEl.value;
    state.website = websiteEl.value;
    state.address = addressEl.value;
    state.showAvatar = showAvatarEl.checked;
    state.avatarUrl = avatarUrlEl.value.trim();
    state.avatarSize = parseInt(avatarSizeEl.value, 10) || 72;
    state.avatarShape = avatarShapeEl.value;
    state.primary = primaryEl.value;
    state.text = textEl.value;
    state.bg = bgEl.value;
    state.divider = dividerEl.value;
    state.font = fontEl.value;
    state.width = parseInt(widthEl.value, 10) || 560;
    state.radius = parseInt(radiusEl.value, 10) || 0;
    state.padding = parseInt(paddingEl.value, 10) || 16;
    state.showDivider = showDividerEl.checked;
    state.showSlogan = showSloganEl.checked;
    state.showSocial = showSocialEl.checked;
    state.showBorder = showBorderEl.checked;
    state.client = clientSel.value;

    var rows = socialListEl.querySelectorAll('.es-social-row');
    Array.prototype.forEach.call(rows, function (row) {
      var id = row.dataset.id;
      if (!state.socials[id]) state.socials[id] = { enabled: false, value: '' };
      state.socials[id].enabled = row.querySelector('input[type="checkbox"]').checked;
      state.socials[id].value = row.querySelector('input[type="text"]').value.trim();
    });
  }

  function syncUIFromState() {
    nameEl.value = state.name;
    nameEnEl.value = state.nameEn;
    titleEl.value = state.title;
    deptEl.value = state.dept;
    companyEl.value = state.company;
    sloganEl.value = state.slogan;
    mobileEl.value = state.mobile;
    telEl.value = state.tel;
    emailEl.value = state.email;
    websiteEl.value = state.website;
    addressEl.value = state.address;

    showAvatarEl.checked = state.showAvatar;
    avatarUrlEl.value = state.avatarUrl || '';
    avatarSizeEl.value = state.avatarSize;
    avatarShapeEl.value = state.avatarShape;

    primaryEl.value = state.primary;
    textEl.value = state.text;
    bgEl.value = state.bg;
    dividerEl.value = state.divider;
    fontEl.value = state.font;
    widthEl.value = state.width;
    radiusEl.value = state.radius;
    paddingEl.value = state.padding;
    showDividerEl.checked = state.showDivider;
    showSloganEl.checked = state.showSlogan;
    showSocialEl.checked = state.showSocial;
    showBorderEl.checked = state.showBorder;
    clientSel.value = state.client;

    buildSocialUI();

    Array.prototype.forEach.call(tplGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.tpl === state.template);
    });
  }

  /* ============================================================
   * 社交 UI
   * ============================================================ */
  function buildSocialUI() {
    var html = '';
    SOCIAL_NETWORKS.forEach(function (net) {
      var s = state.socials[net.id] || { enabled: false, value: '' };
      html += '<div class="es-social-row" data-id="' + net.id + '">' +
        '<input type="checkbox"' + (s.enabled ? ' checked' : '') + '>' +
        '<span>' + escapeHtml(net.label) + '</span>' +
        '<input type="text" class="es-input" placeholder="' + escapeAttr(net.placeholder) + '" value="' + escapeAttr(s.value) + '">' +
        '</div>';
    });
    socialListEl.innerHTML = html;
  }

  /* ============================================================
   * 模板渲染（严格 table + inline style）
   * ============================================================ */
  function buildAvatarHtml(size, shape) {
    var imgUrl = state.avatarUrl || state.avatarData || '';
    if (!imgUrl) {
      imgUrl = generateInitialAvatar(state.name, state.primary);
    }
    var radius = shape === 'circle' ? '50%' : (shape === 'rounded' ? '10px' : '0');
    return '<img src="' + escapeAttr(imgUrl) + '" alt="avatar" width="' + size + '" height="' + size +
      '" style="display:block;width:' + size + 'px;height:' + size + 'px;object-fit:cover;border-radius:' + radius +
      ';border:0;outline:none;text-decoration:none;">';
  }

  function buildContactLines(includeAddress) {
    var lines = [];
    if (state.mobile) lines.push({ label: '手机', value: state.mobile, href: 'tel:' + state.mobile.replace(/\s+/g, '') });
    if (state.tel) lines.push({ label: '座机', value: state.tel, href: '' });
    if (state.email) lines.push({ label: '邮箱', value: state.email, href: 'mailto:' + state.email });
    if (state.website) {
      var webDisplay = state.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
      lines.push({ label: '网址', value: webDisplay, href: state.website });
    }
    if (includeAddress && state.address) lines.push({ label: '地址', value: state.address, href: '' });
    return lines;
  }

  function buildContactRowHtml(line, color, primary) {
    var label = '<span style="color:' + primary + ';font-weight:600;">' + escapeHtml(line.label) + '：</span>';
    var val = escapeHtml(line.value);
    if (line.href) {
      val = '<a href="' + escapeAttr(line.href) + '" target="_blank" style="color:' + color + ';text-decoration:none;">' + val + '</a>';
    }
    return '<div style="font-size:12px;line-height:1.7;color:' + color + ';margin:0;">' + label + val + '</div>';
  }

  function buildSocialHtml(primary, textColor, isDark) {
    if (!state.showSocial) return '';
    var items = [];
    SOCIAL_NETWORKS.forEach(function (net) {
      var s = state.socials[net.id];
      if (!s || !s.enabled || !s.value) return;
      var val = s.value;
      var isUrl = /^https?:\/\//i.test(val);
      var display = isUrl ? val.replace(/^https?:\/\//, '').split('/')[0] : val;
      var inner = escapeHtml(net.label) + ' ' + escapeHtml(display);
      var style = 'display:inline-block;margin:0 6px 6px 0;padding:2px 8px;border-radius:999px;font-size:11px;line-height:1.5;' +
        'border:1px solid ' + primary + ';color:' + primary + ';background:' + (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.6)') + ';text-decoration:none;';
      if (isUrl) {
        items.push('<a href="' + escapeAttr(val) + '" target="_blank" style="' + style + '">' + inner + '</a>');
      } else {
        items.push('<span style="' + style + '">' + inner + '</span>');
      }
    });
    if (!items.length) return '';
    return '<div style="margin-top:10px;line-height:1.4;">' + items.join('') + '</div>';
  }

  function buildSloganHtml(color, primary, isDark) {
    if (!state.showSlogan || !state.slogan) return '';
    var bg = isDark ? 'rgba(255,255,255,0.06)' : (state.bg && !isLightColor(state.bg) ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)');
    return '<div style="margin-top:8px;padding:5px 10px;font-size:11px;line-height:1.5;color:' + color +
      ';background:' + bg + ';border-left:3px solid ' + primary + ';border-radius:2px;">' +
      escapeHtml(state.slogan) + '</div>';
  }

  function buildNameBlock(primary, textColor, opts) {
    opts = opts || {};
    var name = escapeHtml(state.name || '您的姓名');
    var nameEn = state.nameEn ? '<span style="font-size:12px;font-weight:400;color:' + textColor + ';opacity:0.75;"> (' + escapeHtml(state.nameEn) + ')</span>' : '';
    var title = state.title || '';
    var dept = state.dept || '';
    var company = state.company || '';

    var titleLine = title || dept
      ? '<div style="font-size:13px;line-height:1.5;color:' + textColor + ';margin-top:2px;">' +
        (title ? escapeHtml(title) : '') + (title && dept ? ' · ' : '') + (dept ? escapeHtml(dept) : '') + '</div>'
      : '';
    var companyLine = company
      ? '<div style="font-size:13px;font-weight:600;line-height:1.5;color:' + primary + ';margin-top:2px;">' + escapeHtml(company) + '</div>'
      : '';

    if (opts.onlyName) {
      return '<div style="font-size:16px;font-weight:700;color:' + textColor + ';line-height:1.4;">' + name + nameEn + '</div>' + titleLine;
    }
    return '<div style="font-size:16px;font-weight:700;color:' + textColor + ';line-height:1.4;">' + name + nameEn + '</div>' +
      titleLine + companyLine;
  }

  function buildSignatureHTML() {
    var primary = state.primary;
    var textColor = state.text;
    var bg = state.bg;
    var divider = state.divider;
    var font = FONT_STACKS[state.font] || FONT_STACKS.system;
    var width = state.width;
    var radius = state.radius;
    var padding = state.padding;
    var isDarkBg = !isLightColor(bg);
    var avatarSize = state.avatarSize;
    var shape = state.avatarShape;

    var wrapperStyle = 'font-family:' + font + ';max-width:' + width + 'px;width:100%;box-sizing:border-box;';
    var tableStyle = 'width:100%;border-collapse:collapse;border-spacing:0;background:' + bg + ';border-radius:' + radius + 'px;' +
      (state.showBorder ? 'border:1px solid ' + divider + ';' : 'border:none;') + 'box-sizing:border-box;';

    var avatarTd = '';
    if (state.showAvatar) {
      avatarTd = '<td valign="middle" style="padding:0 16px 0 0;vertical-align:middle;width:' + (avatarSize + 16) + 'px;">' +
        buildAvatarHtml(avatarSize, shape) + '</td>';
    }

    var contactLines = buildContactLines(true);
    var contactsHtml = '';
    contactLines.forEach(function (l) {
      contactsHtml += buildContactRowHtml(l, textColor, primary);
    });

    var socialHtml = buildSocialHtml(primary, textColor, isDarkBg);
    var sloganHtml = buildSloganHtml(textColor, primary, isDarkBg);
    var dividerHtml = state.showDivider
      ? '<div style="height:1px;line-height:1px;font-size:0;background:' + divider + ';margin:12px 0;">&nbsp;</div>'
      : '';

    var html = '';

    if (state.template === 'classic') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + tableStyle + '">' +
        '<tr><td style="padding:' + padding + 'px;box-sizing:border-box;">' +
        '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">' +
        '<tr>' + avatarTd +
        '<td valign="top" style="vertical-align:top;">' +
          buildNameBlock(primary, textColor) +
          (state.showDivider ? '<div style="height:1px;line-height:1px;font-size:0;background:' + divider + ';margin:8px 0;">&nbsp;</div>' : '<div style="height:6px;line-height:6px;font-size:0;">&nbsp;</div>') +
          contactsHtml +
          socialHtml +
          sloganHtml +
        '</td></tr></table>' +
        '</td></tr></table>';
    } else if (state.template === 'modern') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + tableStyle + '">' +
        '<tr><td style="padding:' + padding + 'px;box-sizing:border-box;">' +
        '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">' +
        '<tr><td style="padding:0 0 10px 0;border-bottom:3px solid ' + primary + ';font-size:15px;font-weight:700;color:' + textColor + ';line-height:1.4;">' +
        escapeHtml(state.name) + (state.nameEn ? ' <span style="font-size:12px;font-weight:400;opacity:.7;">/ ' + escapeHtml(state.nameEn) + '</span>' : '') +
        '</td></tr>' +
        '<tr><td style="padding-top:12px;">' +
        '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
        (state.showAvatar ? '<td valign="top" style="width:' + (avatarSize + 16) + 'px;padding-right:16px;">' + buildAvatarHtml(avatarSize, shape) + '</td>' : '') +
        '<td valign="top">' +
        (state.title || state.dept ? '<div style="font-size:13px;color:' + textColor + ';line-height:1.6;">' + escapeHtml(state.title) + (state.dept ? ' · ' + escapeHtml(state.dept) : '') + '</div>' : '') +
        (state.company ? '<div style="font-size:13px;font-weight:600;color:' + primary + ';line-height:1.6;">' + escapeHtml(state.company) + '</div>' : '') +
        '<div style="height:6px;line-height:6px;font-size:0;">&nbsp;</div>' +
        contactsHtml +
        socialHtml +
        '</td></tr></table>' +
        '</td></tr>' +
        (sloganHtml ? '<tr><td>' + sloganHtml + '</td></tr>' : '') +
        '</table>' +
        '</td></tr></table>';
    } else if (state.template === 'card') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + tableStyle + 'border:1px solid ' + divider + ';">' +
        '<tr>' +
        (state.showAvatar ? '<td valign="top" style="width:' + (avatarSize + 24) + 'px;padding:' + (padding + 4) + 'px;border-right:1px solid ' + divider + ';background:' + (isDarkBg ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)') + ';text-align:center;">' +
          buildAvatarHtml(avatarSize, shape) + '</td>' : '') +
        '<td valign="top" style="padding:' + padding + 'px;box-sizing:border-box;">' +
          buildNameBlock(primary, textColor) +
          dividerHtml +
          contactsHtml +
          socialHtml +
          sloganHtml +
        '</td></tr></table>';
    } else if (state.template === 'minimal') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + wrapperStyle + 'border-collapse:collapse;">' +
        '<tr><td style="font-family:' + font + ';font-size:14px;line-height:1.8;color:' + textColor + ';padding:0;">' +
          '<div style="font-weight:700;font-size:15px;">' + escapeHtml(state.name) +
          (state.nameEn ? ' <span style="font-weight:400;font-size:12px;opacity:.75;">(' + escapeHtml(state.nameEn) + ')</span>' : '') +
          '</div>' +
          (state.title || state.dept ? '<div style="font-size:12px;opacity:.85;">' + escapeHtml(state.title) + (state.dept ? ' · ' + escapeHtml(state.dept) : '') + '</div>' : '') +
          (state.company ? '<div style="font-size:12px;color:' + primary + ';font-weight:600;">' + escapeHtml(state.company) + '</div>' : '') +
          (state.mobile ? '<div style="font-size:12px;">M: ' + escapeHtml(state.mobile) + '</div>' : '') +
          (state.email ? '<div style="font-size:12px;">E: <a href="mailto:' + escapeAttr(state.email) + '" style="color:' + textColor + ';text-decoration:none;">' + escapeHtml(state.email) + '</a></div>' : '') +
          (state.website ? '<div style="font-size:12px;">W: <a href="' + escapeAttr(state.website) + '" style="color:' + primary + ';text-decoration:none;">' + escapeHtml(state.website.replace(/^https?:\/\//, '')) + '</a></div>' : '') +
          (state.showSlogan && state.slogan ? '<div style="font-size:11px;opacity:.65;margin-top:4px;">' + escapeHtml(state.slogan) + '</div>' : '') +
        '</td></tr></table>';
    } else if (state.template === 'dark') {
      // 强制深色背景
      var darkBg = isLightColor(bg) ? '#1a1510' : bg;
      var darkText = isLightColor(textColor) ? textColor : '#f0e6d2';
      var darkTableStyle = tableStyle.replace(bg, darkBg);
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + darkTableStyle + '">' +
        '<tr><td style="padding:' + padding + 'px;">' +
        '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
        (state.showAvatar ? '<td valign="middle" style="width:' + (avatarSize + 16) + 'px;padding-right:16px;">' + buildAvatarHtml(avatarSize, shape) + '</td>' : '') +
        '<td valign="top">' +
          '<div style="font-size:16px;font-weight:700;color:' + darkText + ';line-height:1.4;">' + escapeHtml(state.name) +
          (state.nameEn ? ' <span style="font-size:12px;font-weight:400;opacity:.7;">(' + escapeHtml(state.nameEn) + ')</span>' : '') + '</div>' +
          (state.title || state.dept ? '<div style="font-size:12px;color:' + darkText + ';opacity:.8;line-height:1.6;">' + escapeHtml(state.title) + (state.dept ? ' · ' + escapeHtml(state.dept) : '') + '</div>' : '') +
          (state.company ? '<div style="font-size:13px;font-weight:600;color:' + primary + ';line-height:1.6;">' + escapeHtml(state.company) + '</div>' : '') +
          '<div style="height:1px;background:' + (divider || '#3d362c') + ';margin:10px 0;"></div>' +
          buildContactLines(true).map(function (l) {
            var val = escapeHtml(l.value);
            if (l.href) val = '<a href="' + escapeAttr(l.href) + '" style="color:' + darkText + ';text-decoration:none;">' + val + '</a>';
            return '<div style="font-size:12px;line-height:1.7;color:' + darkText + ';"><span style="color:' + primary + ';font-weight:600;">' + escapeHtml(l.label) + '：</span>' + val + '</div>';
          }).join('') +
          (state.showSocial ? buildSocialHtml(primary, darkText, true) : '') +
          (state.showSlogan && state.slogan ? '<div style="margin-top:8px;font-size:11px;color:' + darkText + ';opacity:.7;">' + escapeHtml(state.slogan) + '</div>' : '') +
        '</td></tr></table>' +
        '</td></tr></table>';
    } else if (state.template === 'twocol') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + tableStyle + '">' +
        '<tr><td colspan="2" style="padding:' + padding + 'px ' + padding + 'px 0 ' + padding + 'px;">' +
          '<div style="font-size:16px;font-weight:700;color:' + textColor + ';">' + escapeHtml(state.name) +
          (state.nameEn ? ' <span style="font-size:12px;font-weight:400;opacity:.7;">' + escapeHtml(state.nameEn) + '</span>' : '') + '</div>' +
          (state.title || state.dept ? '<div style="font-size:12px;color:' + primary + ';margin-top:2px;">' + escapeHtml(state.title) + (state.dept ? ' · ' + escapeHtml(state.dept) : '') + '</div>' : '') +
        '</td></tr>' +
        '<tr><td colspan="2" style="padding:10px ' + padding + 'px 0 ' + padding + 'px;">' +
          '<div style="height:1px;background:' + divider + ';"></div>' +
        '</td></tr>' +
        '<tr>' +
        '<td valign="top" style="width:50%;padding:' + padding + 'px;vertical-align:top;">' +
          (state.company ? '<div style="font-size:13px;font-weight:600;color:' + textColor + ';">' + escapeHtml(state.company) + '</div>' : '') +
          (state.address ? '<div style="font-size:12px;line-height:1.7;color:' + textColor + ';margin-top:4px;">' + escapeHtml(state.address) + '</div>' : '') +
          (state.showSlogan && state.slogan ? '<div style="font-size:11px;color:' + primary + ';margin-top:6px;">' + escapeHtml(state.slogan) + '</div>' : '') +
        '</td>' +
        '<td valign="top" style="width:50%;padding:' + padding + 'px;vertical-align:top;border-left:1px solid ' + divider + ';">' +
          contactsHtml +
        '</td></tr>' +
        (state.showSocial ? '<tr><td colspan="2" style="padding:0 ' + padding + 'px ' + padding + 'px ' + padding + 'px;">' + buildSocialHtml(primary, textColor, isDarkBg) + '</td></tr>' : '') +
        '</table>';
    } else if (state.template === 'banner') {
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + tableStyle + '">' +
        '<tr><td style="background:' + primary + ';color:#ffffff;padding:12px ' + padding + 'px;border-radius:' + radius + 'px ' + radius + 'px 0 0;">' +
          '<div style="font-size:14px;font-weight:700;line-height:1.4;">' + escapeHtml(state.company || '公司名称') + '</div>' +
          (state.showSlogan && state.slogan ? '<div style="font-size:11px;opacity:.85;">' + escapeHtml(state.slogan) + '</div>' : '') +
        '</td></tr>' +
        '<tr><td style="padding:' + padding + 'px;">' +
        '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
        (state.showAvatar ? '<td valign="middle" style="width:' + (avatarSize + 16) + 'px;padding-right:16px;">' + buildAvatarHtml(avatarSize, shape) + '</td>' : '') +
        '<td valign="top">' +
          buildNameBlock(primary, textColor) +
          '<div style="height:6px;line-height:6px;font-size:0;">&nbsp;</div>' +
          contactsHtml +
          socialHtml +
        '</td></tr></table>' +
        '</td></tr></table>';
    } else {
      // line
      html = '<table cellpadding="0" cellspacing="0" border="0" style="' + wrapperStyle + 'border-collapse:collapse;">' +
        '<tr><td style="padding:0 0 8px 0;">' +
          '<div style="height:2px;background:' + primary + ';width:48px;"></div>' +
        '</td></tr>' +
        '<tr><td style="padding:0;">' +
          '<table cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tr>' +
          (state.showAvatar ? '<td valign="top" style="width:' + (avatarSize + 14) + 'px;padding-right:14px;">' + buildAvatarHtml(avatarSize, shape) + '</td>' : '') +
          '<td valign="top">' +
            buildNameBlock(primary, textColor) +
            '<div style="height:6px;line-height:6px;font-size:0;">&nbsp;</div>' +
            contactsHtml +
            socialHtml +
            sloganHtml +
          '</td></tr></table>' +
        '</td></tr></table>';
    }

    return '<div style="' + wrapperStyle + '">' + html + '</div>';
  }

  /* ============================================================
   * 纯文本签名
   * ============================================================ */
  function buildPlainText() {
    var lines = [];
    lines.push(state.name + (state.nameEn ? ' (' + state.nameEn + ')' : ''));
    if (state.title || state.dept) lines.push([state.title, state.dept].filter(Boolean).join(' · '));
    if (state.company) lines.push(state.company);
    if (state.mobile) lines.push('手机：' + state.mobile);
    if (state.tel) lines.push('座机：' + state.tel);
    if (state.email) lines.push('邮箱：' + state.email);
    if (state.website) lines.push('网址：' + state.website);
    if (state.address) lines.push('地址：' + state.address);
    if (state.showSocial) {
      var socialParts = [];
      SOCIAL_NETWORKS.forEach(function (net) {
        var s = state.socials[net.id];
        if (s && s.enabled && s.value) socialParts.push(net.label + ': ' + s.value);
      });
      if (socialParts.length) lines.push(socialParts.join(' | '));
    }
    if (state.showSlogan && state.slogan) lines.push(state.slogan);
    return lines.join('\n');
  }

  /* ============================================================
   * 主渲染
   * ============================================================ */
  var renderTimer = null;
  function renderAll() {
    collectStateFromUI();
    var html = buildSignatureHTML();
    sigPreviewEl.innerHTML = html;
    codeInnerEl.textContent = html;

    previewStageEl.setAttribute('data-client', state.client);
    var clientNames = { outlook: 'Outlook', gmail: 'Gmail', white: '纯白底' };
    mailTitleEl.textContent = '新邮件 - ' + (clientNames[state.client] || state.client) + ' 预览';

    codePanelEl.hidden = !state.codeVisible;
    codeToggleBtn.textContent = state.codeVisible ? '🧾 收起 HTML 源码' : '🧾 查看 HTML 源码';

    statsEl.textContent = '模板：' + templateName(state.template) + ' · 宽度 ' + state.width + 'px · 字符 ' + html.length;
  }

  function templateName(id) {
    for (var i = 0; i < TEMPLATES.length; i++) {
      if (TEMPLATES[i].id === id) return TEMPLATES[i].name;
    }
    return id;
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () {
      renderAll();
      scheduleSave();
    }, 160);
  }

  /* ============================================================
   * 绑定事件
   * ============================================================ */
  tplGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.es-tpl-btn');
    if (!btn) return;
    state.template = btn.dataset.tpl;
    Array.prototype.forEach.call(tplGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderAll();
    pushHistory();
    toast('已切换模板：' + templateName(state.template));
  });

  function buildPresets() {
    var html = '';
    PRESETS.forEach(function (p, idx) {
      html += '<button type="button" class="es-preset-btn" data-idx="' + idx + '">' +
        '<span class="es-preset-dot" style="background:' + p.primary + ';"></span>' + escapeHtml(p.name) + '</button>';
    });
    presetGridEl.innerHTML = html;
  }

  presetGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.es-preset-btn');
    if (!btn) return;
    var p = PRESETS[parseInt(btn.dataset.idx, 10)];
    if (!p) return;
    state.primary = p.primary;
    state.text = p.text;
    state.bg = p.bg;
    state.divider = p.divider;
    syncUIFromState();
    renderAll();
    pushHistory();
    toast('已应用配色：' + p.name);
  });

  /* 表单绑定 */
  var textInputs = [
    nameEl, nameEnEl, titleEl, deptEl, companyEl, sloganEl,
    mobileEl, telEl, emailEl, websiteEl, addressEl,
    avatarUrlEl, avatarSizeEl, widthEl, radiusEl, paddingEl
  ];
  textInputs.forEach(function (el) {
    el.addEventListener('input', scheduleRender);
    el.addEventListener('change', scheduleRender);
  });

  [showAvatarEl, avatarShapeEl, primaryEl, textEl, bgEl, dividerEl,
   fontEl, showDividerEl, showSloganEl, showSocialEl, showBorderEl].forEach(function (el) {
    el.addEventListener('input', scheduleRender);
    el.addEventListener('change', scheduleRender);
  });

  socialListEl.addEventListener('input', scheduleRender);
  socialListEl.addEventListener('change', scheduleRender);

  clientSel.addEventListener('change', function () {
    state.client = this.value;
    previewStageEl.setAttribute('data-client', state.client);
    renderAll();
  });

  /* 头像上传 */
  avatarFileEl.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('请选择图片文件'); return; }
    var reader = new FileReader();
    reader.onload = function (e) {
      state.avatarData = e.target.result;
      avatarUrlEl.value = '';
      renderAll();
      scheduleSave();
      toast('头像已上传');
    };
    reader.readAsDataURL(f);
    this.value = '';
  });

  /* 代码面板切换 */
  codeToggleBtn.addEventListener('click', function () {
    state.codeVisible = !state.codeVisible;
    codePanelEl.hidden = !state.codeVisible;
    codeToggleBtn.textContent = state.codeVisible ? '🧾 收起 HTML 源码' : '🧾 查看 HTML 源码';
  });

  /* 复制 / 下载 */
  copyHtmlBtn.addEventListener('click', function () {
    collectStateFromUI();
    copyText(buildSignatureHTML());
  });
  codeCopyInside.addEventListener('click', function () {
    collectStateFromUI();
    copyText(buildSignatureHTML());
  });
  copyTextBtn.addEventListener('click', function () {
    collectStateFromUI();
    copyText(buildPlainText());
  });

  dlHtmlBtn.addEventListener('click', function () {
    collectStateFromUI();
    var html = buildSignatureHTML();
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'email-signature-' + Date.now() + '.html');
    toast('已下载 HTML 签名');
  });

  dlPageBtn.addEventListener('click', function () {
    collectStateFromUI();
    var html = buildSignatureHTML();
    var page = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>邮件签名预览</title>\n' +
      '<style>\n' +
      'body{margin:0;padding:40px 20px;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}\n' +
      '.wrap{max-width:900px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.1);padding:32px 36px;}\n' +
      'h1{font-size:1.2rem;margin:0 0 8px;color:#1f2937;}\n' +
      '.sub{font-size:.82rem;color:#6b7280;margin-bottom:24px;}\n' +
      '.body{font-size:14px;line-height:1.8;color:#374151;}\n' +
      'hr{border:none;border-top:1px solid #e5e7eb;margin:24px 0;}\n' +
      '</style>\n</head>\n<body>\n' +
      '<div class="wrap">\n' +
      '<h1>邮件签名预览</h1>\n' +
      '<div class="sub">可直接复制下方签名粘贴到邮件客户端；或打开本文件后手动选择复制。</div>\n' +
      '<div class="body">\n' +
      '<p>您好，</p>\n<p>感谢您的来信，以下是我们的联系方式：</p>\n' +
      '<hr>\n' + html + '\n' +
      '</div>\n</div>\n</body>\n</html>';
    downloadBlob(new Blob([page], { type: 'text/html;charset=utf-8' }), 'email-signature-preview-' + Date.now() + '.html');
    toast('已下载独立预览页');
  });

  dlPngBtn.addEventListener('click', function () {
    if (typeof window.html2canvas !== 'function') { toast('html2canvas.min.js 未加载'); return; }
    collectStateFromUI();
    renderAll();
    toast('正在生成 PNG...');
    setTimeout(function () {
      window.html2canvas(sigPreviewEl, {
        scale: 2,
        backgroundColor: state.bg || '#ffffff',
        useCORS: true,
        logging: false
      }).then(function (canvas) {
        canvas.toBlob(function (blob) {
          if (!blob) { toast('PNG 导出失败'); return; }
          downloadBlob(blob, 'email-signature-' + Date.now() + '.png');
          toast('已下载 PNG');
        }, 'image/png');
      }).catch(function (err) {
        toast('PNG 导出失败：' + (err.message || err));
      });
    }, 100);
  });

  /* 快速复制字段 */
  document.querySelector('.es-quickbar').addEventListener('click', function (e) {
    var btn = e.target.closest('.es-chip[data-copy]');
    if (!btn) return;
    collectStateFromUI();
    var map = {
      name: state.name,
      title: state.title,
      mobile: state.mobile,
      email: state.email,
      company: state.company,
      address: state.address
    };
    var val = map[btn.dataset.copy] || '';
    if (!val) { toast('该字段为空'); return; }
    copyText(val);
  });

  /* 示例 / 清空 */
  var SAMPLE = {
    template: 'classic',
    name: '张三',
    nameEn: 'Zhang San',
    title: '高级产品经理',
    dept: '产品研发部',
    company: '星辰科技有限公司',
    slogan: '让科技更有温度',
    mobile: '138 0013 8000',
    tel: '021-8888 8888',
    email: 'zhangsan@starlight-tech.com',
    website: 'https://www.starlight-tech.com',
    address: '上海市浦东新区张江高科技园区 88 号',
    showAvatar: true,
    avatarUrl: '',
    avatarData: '',
    avatarSize: 72,
    avatarShape: 'circle',
    primary: '#2563eb',
    text: '#1f2937',
    bg: '#ffffff',
    divider: '#dbeafe',
    font: 'system',
    width: 560,
    radius: 12,
    padding: 20,
    showDivider: true,
    showSlogan: true,
    showSocial: true,
    showBorder: false
  };

  sampleBtn.addEventListener('click', function () {
    Object.keys(SAMPLE).forEach(function (k) {
      state[k] = SAMPLE[k];
    });
    SOCIAL_NETWORKS.forEach(function (net) {
      state.socials[net.id] = { enabled: false, value: '' };
    });
    state.socials.linkedin = { enabled: true, value: 'https://linkedin.com/in/zhangsan' };
    state.socials.github = { enabled: true, value: 'github.com/zhangsan' };
    state.socials.wechat = { enabled: true, value: 'zhangsan_wx' };
    syncUIFromState();
    renderAll();
    pushHistory();
    toast('已载入示例');
  });

  clearBtn.addEventListener('click', function () {
    state.name = '';
    state.nameEn = '';
    state.title = '';
    state.dept = '';
    state.company = '';
    state.slogan = '';
    state.mobile = '';
    state.tel = '';
    state.email = '';
    state.website = '';
    state.address = '';
    state.avatarUrl = '';
    state.avatarData = '';
    SOCIAL_NETWORKS.forEach(function (net) {
      state.socials[net.id] = { enabled: false, value: '' };
    });
    syncUIFromState();
    renderAll();
    scheduleSave();
    toast('已清空');
  });

  /* ============================================================
   * 历史与自动保存
   * ============================================================ */
  var HISTORY_KEY = 'email_signature_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 15);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 15))); } catch (e) {}
  }

  function pushHistory() {
    collectStateFromUI();
    var snap = JSON.parse(JSON.stringify(state));
    snap.avatarData = snap.avatarData && snap.avatarData.length < 40000 ? snap.avatarData : '';
    var key = JSON.stringify(snap);
    if (historyData[0] && JSON.stringify(historyData[0].data) === key) return;
    historyData = historyData.filter(function (h) { return JSON.stringify(h.data) !== key; });
    historyData.unshift({ data: snap, time: Date.now() });
    if (historyData.length > 15) historyData.length = 15;
    saveHistoryList();
    renderHistory();
  }

  function renderHistory() {
    historyCountEl.textContent = historyData.length;
    if (!historyData.length) {
      historyListEl.innerHTML = '<div class="es-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      html += '<div class="es-history-item" data-idx="' + idx + '">' +
        ts + ' · ' + escapeHtml(h.data.name || '未命名') + ' · ' + escapeHtml(templateName(h.data.template || 'classic')) +
        '</div>';
    });
    historyListEl.innerHTML = html;
  }

  historyListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.es-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    var d = h.data;
    Object.keys(state).forEach(function (k) {
      if (k === 'socials') {
        if (d.socials) {
          SOCIAL_NETWORKS.forEach(function (net) {
            state.socials[net.id] = d.socials[net.id] ? {
              enabled: !!d.socials[net.id].enabled,
              value: d.socials[net.id].value || ''
            } : { enabled: false, value: '' };
          });
        }
      } else if (d[k] !== undefined) {
        state[k] = d[k];
      }
    });
    syncUIFromState();
    renderAll();
    toast('已恢复历史配置');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  var DRAFT_KEY = 'email_signature_draft_v1';
  var saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      collectStateFromUI();
      var snap = JSON.parse(JSON.stringify(state));
      if (snap.avatarData && snap.avatarData.length > 40000) snap.avatarData = '';
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snap)); } catch (e) {}
    }, 500);
  }

  function loadDraft() {
    try {
      var s = localStorage.getItem(DRAFT_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d) return false;
      Object.keys(state).forEach(function (k) {
        if (k === 'socials') {
          if (d.socials) {
            SOCIAL_NETWORKS.forEach(function (net) {
              state.socials[net.id] = d.socials[net.id] ? {
                enabled: !!d.socials[net.id].enabled,
                value: d.socials[net.id].value || ''
              } : { enabled: false, value: '' };
            });
          }
        } else if (d[k] !== undefined) {
          state[k] = d[k];
        }
      });
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        renderAll();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderAll();
      toast('已刷新预览');
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      copyHtmlBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      dlHtmlBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildPresets();
  renderHistory();

  if (!loadDraft()) {
    // 默认示例社交链接
    state.socials.linkedin = { enabled: true, value: 'https://linkedin.com/in/zhangsan' };
    state.socials.github = { enabled: true, value: 'github.com/zhangsan' };
  }

  syncUIFromState();
  renderAll();
})();
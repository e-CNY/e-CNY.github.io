/* js/meta-tags-generator.js —— 元标签生成工具 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('mt-toast');
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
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
  function domainOf(url) {
    try {
      var u = new URL(url);
      return u.hostname || url;
    } catch (e) {
      return String(url || '').replace(/^https?:\/\//, '').split('/')[0] || 'example.com';
    }
  }

  /* ============================================================
   * 模板数据
   * ============================================================ */
  var TEMPLATES = {
    home: {
      title: '星辰科技 - 打造下一代企业云服务',
      desc: '星辰科技专注云原生与 AI 驱动的新一代企业服务，提供可靠、安全、易用的 SaaS 解决方案，助力企业数字化转型。',
      keywords: '云服务, SaaS, 企业数字化, AI, 星辰科技',
      author: '星辰科技',
      url: 'https://example.com/',
      ogType: 'website',
      ogSiteName: '星辰科技',
      ogImage: 'https://example.com/og-home.jpg',
      twCard: 'summary_large_image',
      ldType: 'website'
    },
    blog: {
      title: '为什么 2025 是 AI 应用落地元年 | 星辰博客',
      desc: '从技术突破到产业落地，深度解读 AI 应用从概念验证走向大规模商用的关键因素与典型场景。',
      keywords: 'AI, 人工智能, 大模型, 企业应用, 技术博客',
      author: '李想',
      url: 'https://blog.example.com/2025-ai-year',
      ogType: 'article',
      ogSiteName: '星辰博客',
      ogImage: 'https://blog.example.com/images/ai-2025.jpg',
      twCard: 'summary_large_image',
      ldType: 'article'
    },
    product: {
      title: '星辰云 Pro - 企业级云服务平台',
      desc: '星辰云 Pro 提供弹性计算、云存储、云数据库、CDN 加速等一站式云服务，99.99% SLA 保障，按需付费更灵活。',
      keywords: '云服务器, 云存储, CDN, 企业云, 星辰云',
      author: '星辰科技',
      url: 'https://example.com/product/cloud-pro',
      ogType: 'product',
      ogSiteName: '星辰科技',
      ogImage: 'https://example.com/og-cloud-pro.jpg',
      twCard: 'summary_large_image',
      ldType: 'product'
    },
    org: {
      title: '关于星辰科技 - 企业介绍',
      desc: '星辰科技成立于 2015 年，总部位于上海，在北上广深设有分支机构，累计服务客户超 5000 家。',
      keywords: '星辰科技, 公司介绍, 企业文化, 发展历程',
      author: '星辰科技',
      url: 'https://example.com/about',
      ogType: 'website',
      ogSiteName: '星辰科技',
      ogImage: 'https://example.com/og-about.jpg',
      twCard: 'summary_large_image',
      ldType: 'organization'
    },
    faq: {
      title: '常见问题 - 星辰科技帮助中心',
      desc: '汇总使用星辰云服务过程中最常遇到的问题和解决方案，快速找到答案。',
      keywords: 'FAQ, 帮助中心, 常见问题, 星辰云',
      author: '星辰科技',
      url: 'https://example.com/faq',
      ogType: 'website',
      ogSiteName: '星辰科技帮助中心',
      ogImage: 'https://example.com/og-faq.jpg',
      twCard: 'summary_large_image',
      ldType: 'faq'
    },
    job: {
      title: '高级前端工程师 - 星辰科技招聘',
      desc: '我们正在寻找有 5 年以上经验的高级前端工程师，负责核心产品前端架构设计与开发。工作地点：上海。',
      keywords: '招聘, 前端工程师, 高薪, 星辰科技',
      author: '星辰科技',
      url: 'https://example.com/jobs/senior-frontend',
      ogType: 'website',
      ogSiteName: '星辰科技招聘',
      ogImage: 'https://example.com/og-job.jpg',
      twCard: 'summary_large_image',
      ldType: 'job'
    },
    event: {
      title: '星辰开发者大会 2025 - 报名开启',
      desc: '星辰开发者大会 2025 将于 3 月 15 日在上海举行，汇聚 2000+ 开发者，共话云原生与 AI 未来。',
      keywords: '开发者大会, 技术会议, 云原生, AI',
      author: '星辰科技',
      url: 'https://example.com/events/devconf-2025',
      ogType: 'website',
      ogSiteName: '星辰科技',
      ogImage: 'https://example.com/og-devconf.jpg',
      twCard: 'summary_large_image',
      ldType: 'event'
    },
    article: {
      title: '深入理解 HTTP 缓存机制 | 技术专栏',
      desc: '从强缓存到协商缓存，全面解析 HTTP 缓存的各类响应头、使用场景与常见坑。',
      keywords: 'HTTP, 缓存, 前端, 网络, 技术文章',
      author: '王小明',
      url: 'https://example.com/articles/http-cache',
      ogType: 'article',
      ogSiteName: '星辰技术专栏',
      ogImage: 'https://example.com/og-http-cache.jpg',
      twCard: 'summary_large_image',
      ldType: 'article'
    }
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var tplGrid      = $('mt-tpl-grid');
  var titleIn      = $('mt-title');
  var descIn       = $('mt-desc');
  var keywordsIn   = $('mt-keywords');
  var authorIn     = $('mt-author');
  var langIn       = $('mt-lang');
  var urlIn        = $('mt-url');
  var canonicalIn  = $('mt-canonical');
  var themeColorIn = $('mt-theme-color');
  var faviconIn    = $('mt-favicon');
  var appleIconIn  = $('mt-apple-icon');

  var titleLenEl   = $('mt-title-len');
  var descLenEl    = $('mt-desc-len');

  var robotsIndexEl   = $('mt-robots-index');
  var robotsFollowEl  = $('mt-robots-follow');
  var robotsNoArchEl  = $('mt-robots-noarchive');
  var robotsNoSnipEl  = $('mt-robots-nosnippet');
  var robotsNoOdpEl   = $('mt-robots-noodp');
  var robotsNoImgEl   = $('mt-robots-noimageindex');

  var ogTypeEl     = $('mt-og-type');
  var ogSiteNameIn = $('mt-og-site-name');
  var ogLocaleIn   = $('mt-og-locale');
  var ogLocaleAltIn= $('mt-og-locale-alt');
  var ogImageIn    = $('mt-og-image');
  var ogImageFile  = $('mt-og-image-file');
  var ogImageWIn   = $('mt-og-image-w');
  var ogImageHIn   = $('mt-og-image-h');
  var ogImageAltIn = $('mt-og-image-alt');
  var ogVideoIn    = $('mt-og-video');

  var twCardEl     = $('mt-tw-card');
  var twSiteIn     = $('mt-tw-site');
  var twCreatorIn  = $('mt-tw-creator');
  var twImageIn    = $('mt-tw-image');

  var hreflangIn   = $('mt-hreflang');
  var prevIn       = $('mt-prev');
  var nextIn       = $('mt-next');
  var ampIn        = $('mt-amp');
  var manifestIn   = $('mt-manifest');
  var referrerEl   = $('mt-referrer');

  var ldTypeEl     = $('mt-ld-type');

  /* JSON-LD 字段 */
  var ldFieldsWeb  = $('mt-ld-fields-website');
  var ldFieldsOrg  = $('mt-ld-fields-organization');
  var ldFieldsArt  = $('mt-ld-fields-article');
  var ldFieldsProd = $('mt-ld-fields-product');
  var ldFieldsFaq  = $('mt-ld-fields-faq');
  var ldFieldsJob  = $('mt-ld-fields-job');
  var ldFieldsEvent= $('mt-ld-fields-event');

  var ldSiteNameIn  = $('mt-ld-site-name');
  var ldSiteUrlIn   = $('mt-ld-site-url');
  var ldSearchUrlIn = $('mt-ld-search-url');

  var ldOrgNameIn   = $('mt-ld-org-name');
  var ldOrgUrlIn    = $('mt-ld-org-url');
  var ldOrgLogoIn   = $('mt-ld-org-logo');
  var ldOrgSameAsIn = $('mt-ld-org-sameas');

  var ldArtHeadlineIn = $('mt-ld-art-headline');
  var ldArtImageIn    = $('mt-ld-art-image');
  var ldArtAuthorIn   = $('mt-ld-art-author');
  var ldArtPublisherIn= $('mt-ld-art-publisher');
  var ldArtDateIn     = $('mt-ld-art-date');
  var ldArtModIn      = $('mt-ld-art-mod');

  var ldProdNameIn    = $('mt-ld-prod-name');
  var ldProdImageIn   = $('mt-ld-prod-image');
  var ldProdDescIn    = $('mt-ld-prod-desc');
  var ldProdSkuIn     = $('mt-ld-prod-sku');
  var ldProdBrandIn   = $('mt-ld-prod-brand');
  var ldProdPriceIn   = $('mt-ld-prod-price');
  var ldProdCurrencyIn= $('mt-ld-prod-currency');
  var ldProdAvailEl   = $('mt-ld-prod-avail');

  var ldFaqListIn     = $('mt-ld-faq-list');

  var ldJobTitleIn    = $('mt-ld-job-title');
  var ldJobOrgIn      = $('mt-ld-job-org');
  var ldJobLocIn      = $('mt-ld-job-loc');
  var ldJobDescIn     = $('mt-ld-job-desc');

  var ldEvNameIn      = $('mt-ld-ev-name');
  var ldEvLocIn       = $('mt-ld-ev-loc');
  var ldEvStartIn     = $('mt-ld-ev-start');
  var ldEvEndIn       = $('mt-ld-ev-end');

  /* 输出区 */
  var codeOutputEl = $('mt-code-inner');
  var ldOutputEl   = $('mt-ld-inner');
  var statsEl      = $('mt-stats');
  var toolbarInfoEl= $('mt-toolbar-info');

  /* 预览区 */
  var googleUrlEl   = $('mt-google-url');
  var googleTitleEl = $('mt-google-title');
  var googleDescEl  = $('mt-google-desc');

  var ogImgEl       = $('mt-og-img');
  var ogImgWrap     = document.querySelector('.mt-og-image-wrap');
  var ogDomainEl    = $('mt-og-domain');
  var ogTitleEl     = $('mt-og-title');
  var ogDescEl      = $('mt-og-desc');

  var twCardPreview = $('mt-tw-preview');
  var twImgEl       = $('mt-tw-img');
  var twImgWrap     = document.querySelector('.mt-tw-image-wrap');
  var twDomainEl    = $('mt-tw-domain');
  var twTitleEl     = $('mt-tw-title');
  var twDescEl      = $('mt-tw-desc');

  /* 顶部标签 */
  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.mt-tab-btn'));
  var panes = {
    code: $('mt-pane-code'),
    google: $('mt-pane-google'),
    og: $('mt-pane-og'),
    twitter: $('mt-pane-twitter'),
    jsonld: $('mt-pane-jsonld')
  };

  /* 按钮 */
  var copyHtmlBtn  = $('mt-copy-html');
  var copyLdBtn    = $('mt-copy-ld');
  var dlHtmlBtn    = $('mt-dl-html');
  var dlJsonBtn    = $('mt-dl-json');
  var dlPreviewBtn = $('mt-dl-preview');
  var sampleBtn    = $('mt-sample');
  var clearBtn     = $('mt-clear');

  var batchCsvEl   = $('mt-batch-csv');
  var batchFillBtn = $('mt-batch-fill');
  var batchGenBtn  = $('mt-batch-gen');

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    currentTab: 'code',
    currentTemplate: 'home'
  };

  /* ============================================================
   * 收集表单
   * ============================================================ */
  function collectData() {
    return {
      title: titleIn.value.trim(),
      description: descIn.value.trim(),
      keywords: keywordsIn.value.trim(),
      author: authorIn.value.trim(),
      lang: langIn.value.trim() || 'zh-CN',
      url: urlIn.value.trim(),
      canonical: canonicalIn.value.trim(),
      themeColor: themeColorIn.value,
      favicon: faviconIn.value.trim(),
      appleIcon: appleIconIn.value.trim(),

      robotsIndex: robotsIndexEl.value,
      robotsFollow: robotsFollowEl.value,
      robotsNoArch: robotsNoArchEl.checked,
      robotsNoSnip: robotsNoSnipEl.checked,
      robotsNoOdp: robotsNoOdpEl.checked,
      robotsNoImg: robotsNoImgEl.checked,

      ogType: ogTypeEl.value,
      ogSiteName: ogSiteNameIn.value.trim(),
      ogLocale: ogLocaleIn.value.trim(),
      ogLocaleAlt: ogLocaleAltIn.value.trim(),
      ogImage: ogImageIn.value.trim(),
      ogImageW: ogImageWIn.value,
      ogImageH: ogImageHIn.value,
      ogImageAlt: ogImageAltIn.value.trim(),
      ogVideo: ogVideoIn.value.trim(),

      twCard: twCardEl.value,
      twSite: twSiteIn.value.trim(),
      twCreator: twCreatorIn.value.trim(),
      twImage: twImageIn.value.trim(),

      hreflang: hreflangIn.value.trim(),
      prevUrl: prevIn.value.trim(),
      nextUrl: nextIn.value.trim(),
      ampUrl: ampIn.value.trim(),
      manifestUrl: manifestIn.value.trim(),
      referrer: referrerEl.value,

      ldType: ldTypeEl.value,

      ldSiteName: ldSiteNameIn.value.trim(),
      ldSiteUrl: ldSiteUrlIn.value.trim(),
      ldSearchUrl: ldSearchUrlIn.value.trim(),
      ldOrgName: ldOrgNameIn.value.trim(),
      ldOrgUrl: ldOrgUrlIn.value.trim(),
      ldOrgLogo: ldOrgLogoIn.value.trim(),
      ldOrgSameAs: ldOrgSameAsIn.value.trim(),
      ldArtHeadline: ldArtHeadlineIn.value.trim(),
      ldArtImage: ldArtImageIn.value.trim(),
      ldArtAuthor: ldArtAuthorIn.value.trim(),
      ldArtPublisher: ldArtPublisherIn.value.trim(),
      ldArtDate: ldArtDateIn.value,
      ldArtMod: ldArtModIn.value,
      ldProdName: ldProdNameIn.value.trim(),
      ldProdImage: ldProdImageIn.value.trim(),
      ldProdDesc: ldProdDescIn.value.trim(),
      ldProdSku: ldProdSkuIn.value.trim(),
      ldProdBrand: ldProdBrandIn.value.trim(),
      ldProdPrice: ldProdPriceIn.value.trim(),
      ldProdCurrency: ldProdCurrencyIn.value.trim() || 'CNY',
      ldProdAvail: ldProdAvailEl.value,
      ldFaqList: ldFaqListIn.value.trim(),
      ldJobTitle: ldJobTitleIn.value.trim(),
      ldJobOrg: ldJobOrgIn.value.trim(),
      ldJobLoc: ldJobLocIn.value.trim(),
      ldJobDesc: ldJobDescIn.value.trim(),
      ldEvName: ldEvNameIn.value.trim(),
      ldEvLoc: ldEvLocIn.value.trim(),
      ldEvStart: ldEvStartIn.value.trim(),
      ldEvEnd: ldEvEndIn.value.trim()
    };
  }

  /* ============================================================
   * 生成 HTML 代码
   * ============================================================ */
  function buildRobotsContent(d) {
    var parts = [d.robotsIndex, d.robotsFollow];
    if (d.robotsNoArch) parts.push('noarchive');
    if (d.robotsNoSnip) parts.push('nosnippet');
    if (d.robotsNoOdp) parts.push('noodp');
    if (d.robotsNoImg) parts.push('noimageindex');
    return parts.join(', ');
  }

  function buildJSONLD(d) {
    if (d.ldType === 'none') return null;
    var obj = { '@context': 'https://schema.org' };

    if (d.ldType === 'website') {
      obj['@type'] = 'WebSite';
      obj.name = d.ldSiteName || d.ogSiteName || d.title || '';
      obj.url = d.ldSiteUrl || d.url || '';
      if (d.description) obj.description = d.description;
      if (d.ldSearchUrl) {
        obj.potentialAction = {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: d.ldSearchUrl },
          'query-input': 'required name=search_term_string'
        };
      }
    } else if (d.ldType === 'organization') {
      obj['@type'] = 'Organization';
      obj.name = d.ldOrgName || d.ogSiteName || d.title || '';
      obj.url = d.ldOrgUrl || d.url || '';
      if (d.ldOrgLogo) obj.logo = d.ldOrgLogo;
      var same = String(d.ldOrgSameAs || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (same.length) obj.sameAs = same;
    } else if (d.ldType === 'article') {
      obj['@type'] = 'Article';
      obj.headline = d.ldArtHeadline || d.title || '';
      obj.image = d.ldArtImage || d.ogImage || '';
      if (d.description) obj.description = d.description;
      if (d.ldArtAuthor) obj.author = { '@type': 'Person', name: d.ldArtAuthor };
      if (d.ldArtPublisher) {
        obj.publisher = {
          '@type': 'Organization',
          name: d.ldArtPublisher,
          logo: d.ldOrgLogo ? { '@type': 'ImageObject', url: d.ldOrgLogo } : undefined
        };
      }
      if (d.ldArtDate) obj.datePublished = d.ldArtDate;
      if (d.ldArtMod) obj.dateModified = d.ldArtMod;
      obj.mainEntityOfPage = { '@type': 'WebPage', '@id': d.url || '' };
    } else if (d.ldType === 'product') {
      obj['@type'] = 'Product';
      obj.name = d.ldProdName || d.title || '';
      obj.image = d.ldProdImage || d.ogImage || '';
      obj.description = d.ldProdDesc || d.description || '';
      if (d.ldProdSku) obj.sku = d.ldProdSku;
      if (d.ldProdBrand) obj.brand = { '@type': 'Brand', name: d.ldProdBrand };
      if (d.ldProdPrice) {
        obj.offers = {
          '@type': 'Offer',
          price: d.ldProdPrice,
          priceCurrency: d.ldProdCurrency || 'CNY',
          availability: d.ldProdAvail || 'https://schema.org/InStock',
          url: d.url || ''
        };
      }
    } else if (d.ldType === 'faq') {
      obj['@type'] = 'FAQPage';
      var lines = String(d.ldFaqList || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var qa = [];
      lines.forEach(function (line) {
        var parts = line.split(/\s*[|｜]\s*/);
        if (parts.length >= 2) {
          qa.push({
            '@type': 'Question',
            name: parts[0],
            acceptedAnswer: { '@type': 'Answer', text: parts.slice(1).join(' | ') }
          });
        }
      });
      obj.mainEntity = qa;
    } else if (d.ldType === 'job') {
      obj['@type'] = 'JobPosting';
      obj.title = d.ldJobTitle || d.title || '';
      obj.description = d.ldJobDesc || d.description || '';
      if (d.ldJobOrg) obj.hiringOrganization = { '@type': 'Organization', name: d.ldJobOrg };
      if (d.ldJobLoc) obj.jobLocation = { '@type': 'Place', address: d.ldJobLoc };
    } else if (d.ldType === 'event') {
      obj['@type'] = 'Event';
      obj.name = d.ldEvName || d.title || '';
      obj.startDate = d.ldEvStart || '';
      obj.endDate = d.ldEvEnd || '';
      if (d.ldEvLoc) obj.location = { '@type': 'Place', name: d.ldEvLoc };
      if (d.description) obj.description = d.description;
    }

    return obj;
  }

  function buildCodeLines(d) {
    var L = [];
    var p = function (line) { L.push(line); };

    p('<!-- Primary Meta Tags -->');
    if (d.title) p('<title>' + escapeHtml(d.title) + '</title>');
    p('<meta name="title" content="' + escapeAttr(d.title) + '">');
    if (d.description) p('<meta name="description" content="' + escapeAttr(d.description) + '">');
    if (d.keywords) p('<meta name="keywords" content="' + escapeAttr(d.keywords) + '">');
    if (d.author) p('<meta name="author" content="' + escapeAttr(d.author) + '">');
    p('<meta name="robots" content="' + escapeAttr(buildRobotsContent(d)) + '">');
    if (d.lang) p('<meta http-equiv="content-language" content="' + escapeAttr(d.lang) + '">');
    if (d.canonical || d.url) {
      p('<link rel="canonical" href="' + escapeAttr(d.canonical || d.url) + '">');
    }
    if (d.themeColor) p('<meta name="theme-color" content="' + escapeAttr(d.themeColor) + '">');
    if (d.favicon) p('<link rel="icon" href="' + escapeAttr(d.favicon) + '">');
    if (d.appleIcon) p('<link rel="apple-touch-icon" href="' + escapeAttr(d.appleIcon) + '">');
    if (d.referrer) p('<meta name="referrer" content="' + escapeAttr(d.referrer) + '">');
    if (d.manifestUrl) p('<link rel="manifest" href="' + escapeAttr(d.manifestUrl) + '">');
    if (d.ampUrl) p('<link rel="amphtml" href="' + escapeAttr(d.ampUrl) + '">');
    if (d.prevUrl) p('<link rel="prev" href="' + escapeAttr(d.prevUrl) + '">');
    if (d.nextUrl) p('<link rel="next" href="' + escapeAttr(d.nextUrl) + '">');

    if (d.hreflang) {
      var hreflangs = d.hreflang.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (hreflangs.length) {
        p('');
        p('<!-- Language Alternates -->');
        hreflangs.forEach(function (line) {
          var parts = line.split(/\s*[,，]\s*/);
          if (parts.length >= 2) {
            p('<link rel="alternate" hreflang="' + escapeAttr(parts[0]) + '" href="' + escapeAttr(parts[1]) + '">');
          }
        });
      }
    }

    if (d.ogType || d.ogSiteName || d.ogImage || d.title || d.description) {
      p('');
      p('<!-- Open Graph / Facebook / WeChat / LinkedIn -->');
      p('<meta property="og:type" content="' + escapeAttr(d.ogType) + '">');
      if (d.url) p('<meta property="og:url" content="' + escapeAttr(d.url) + '">');
      if (d.title) p('<meta property="og:title" content="' + escapeAttr(d.title) + '">');
      if (d.description) p('<meta property="og:description" content="' + escapeAttr(d.description) + '">');
      if (d.ogImage) p('<meta property="og:image" content="' + escapeAttr(d.ogImage) + '">');
      if (d.ogImage && d.ogImageW) p('<meta property="og:image:width" content="' + escapeAttr(d.ogImageW) + '">');
      if (d.ogImage && d.ogImageH) p('<meta property="og:image:height" content="' + escapeAttr(d.ogImageH) + '">');
      if (d.ogImage && d.ogImageAlt) p('<meta property="og:image:alt" content="' + escapeAttr(d.ogImageAlt) + '">');
      if (d.ogSiteName) p('<meta property="og:site_name" content="' + escapeAttr(d.ogSiteName) + '">');
      if (d.ogLocale) p('<meta property="og:locale" content="' + escapeAttr(d.ogLocale) + '">');
      if (d.ogLocaleAlt) p('<meta property="og:locale:alternate" content="' + escapeAttr(d.ogLocaleAlt) + '">');
      if (d.ogVideo) p('<meta property="og:video" content="' + escapeAttr(d.ogVideo) + '">');
    }

    p('');
    p('<!-- Twitter Card -->');
    p('<meta property="twitter:card" content="' + escapeAttr(d.twCard) + '">');
    if (d.url) p('<meta property="twitter:url" content="' + escapeAttr(d.url) + '">');
    if (d.title) p('<meta property="twitter:title" content="' + escapeAttr(d.title) + '">');
    if (d.description) p('<meta property="twitter:description" content="' + escapeAttr(d.description) + '">');
    var twImg = d.twImage || d.ogImage;
    if (twImg) p('<meta property="twitter:image" content="' + escapeAttr(twImg) + '">');
    if (d.twSite) p('<meta property="twitter:site" content="' + escapeAttr(d.twSite) + '">');
    if (d.twCreator) p('<meta property="twitter:creator" content="' + escapeAttr(d.twCreator) + '">');

    var ld = buildJSONLD(d);
    if (ld) {
      p('');
      p('<!-- JSON-LD Structured Data -->');
      p('<script type="application/ld+json">');
      var jsonStr = JSON.stringify(ld, null, 2).replace(/<\/script/gi, '<\\/script');
      p(jsonStr);
      p('<\/script>');
    }

    return L.join('\n');
  }

  /* ============================================================
   * 长度校验
   * ============================================================ */
  function updateLengthHints(d) {
    // 标题
    var tLen = Array.from ? Array.from(d.title).length : d.title.length;
    titleLenEl.textContent = '长度 ' + tLen + ' 字符（推荐 30 ~ 60）';
    titleLenEl.className = 'mt-len-hint';
    if (tLen === 0) titleLenEl.classList.add('');
    else if (tLen < 20) titleLenEl.classList.add('warn');
    else if (tLen > 65) titleLenEl.classList.add('bad');
    else titleLenEl.classList.add('ok');

    // 描述
    var dLen = Array.from ? Array.from(d.description).length : d.description.length;
    descLenEl.textContent = '长度 ' + dLen + ' 字符（推荐 100 ~ 160）';
    descLenEl.className = 'mt-len-hint';
    if (dLen === 0) descLenEl.classList.add('');
    else if (dLen < 80) descLenEl.classList.add('warn');
    else if (dLen > 200) descLenEl.classList.add('bad');
    else descLenEl.classList.add('ok');
  }

  /* ============================================================
   * 预览渲染
   * ============================================================ */
  function setImageSrc(imgEl, wrapEl, url) {
    if (!url) {
      imgEl.removeAttribute('src');
      wrapEl.classList.remove('has-img');
      return;
    }
    imgEl.onload = function () {
      wrapEl.classList.add('has-img');
    };
    imgEl.onerror = function () {
      wrapEl.classList.remove('has-img');
    };
    imgEl.src = url;
  }

  function renderPreviews(d) {
    var domain = domainOf(d.url || d.canonical || 'example.com');

    // Google
    googleUrlEl.textContent = (d.url || d.canonical || 'https://example.com').replace(/^https?:\/\//, '').replace(/\/$/, '');
    googleTitleEl.textContent = d.title || '（未填写页面标题）';
    googleDescEl.textContent = d.description || '（未填写页面描述）';

    // OG
    ogDomainEl.textContent = domain;
    ogTitleEl.textContent = d.title || '（未填写页面标题）';
    ogDescEl.textContent = d.description || '（未填写页面描述）';
    setImageSrc(ogImgEl, ogImgWrap, d.ogImage);

    // Twitter
    twDomainEl.textContent = domain;
    twTitleEl.textContent = d.title || '（未填写页面标题）';
    twDescEl.textContent = d.description || '（未填写页面描述）';
    var twImgUrl = d.twImage || d.ogImage;
    setImageSrc(twImgEl, twImgWrap, twImgUrl);

    // Twitter 卡片布局模式
    twCardPreview.classList.toggle('summary', d.twCard === 'summary');
  }

  /* ============================================================
   * 主渲染
   * ============================================================ */
  var renderTimer = null;
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderAll, 120);
  }

  function renderAll() {
    var d = collectData();
    var code = buildCodeLines(d);
    codeOutputEl.textContent = code;

    var ld = buildJSONLD(d);
    ldOutputEl.textContent = ld ? JSON.stringify(ld, null, 2) : '（未启用 JSON-LD）';

    renderPreviews(d);
    updateLengthHints(d);

    statsEl.textContent = '已生成 ' + code.split('\n').length + ' 行代码';
    toolbarInfoEl.textContent = d.title ? ('当前标题：' + (d.title.length > 26 ? d.title.slice(0, 26) + '…' : d.title)) : '未填写标题';
  }

  /* ============================================================
   * JSON-LD 类型切换：显示对应字段
   * ============================================================ */
  function updateLDFields() {
    var t = ldTypeEl.value;
    ldFieldsWeb.style.display   = (t === 'website') ? '' : 'none';
    ldFieldsOrg.style.display   = (t === 'organization') ? '' : 'none';
    ldFieldsArt.style.display   = (t === 'article') ? '' : 'none';
    ldFieldsProd.style.display  = (t === 'product') ? '' : 'none';
    ldFieldsFaq.style.display   = (t === 'faq') ? '' : 'none';
    ldFieldsJob.style.display   = (t === 'job') ? '' : 'none';
    ldFieldsEvent.style.display = (t === 'event') ? '' : 'none';
  }

  /* ============================================================
   * 模板应用
   * ============================================================ */
  function applyTemplate(key) {
    var t = TEMPLATES[key];
    if (!t) return;
    state.currentTemplate = key;

    titleIn.value = t.title || '';
    descIn.value = t.desc || '';
    keywordsIn.value = t.keywords || '';
    authorIn.value = t.author || '';
    langIn.value = 'zh-CN';
    urlIn.value = t.url || '';
    canonicalIn.value = '';
    themeColorIn.value = '#0f172a';
    faviconIn.value = '/favicon.ico';
    appleIconIn.value = '/apple-touch-icon.png';

    robotsIndexEl.value = 'index';
    robotsFollowEl.value = 'follow';
    robotsNoArchEl.checked = false;
    robotsNoSnipEl.checked = false;
    robotsNoOdpEl.checked = false;
    robotsNoImgEl.checked = false;

    ogTypeEl.value = t.ogType || 'website';
    ogSiteNameIn.value = t.ogSiteName || '';
    ogLocaleIn.value = 'zh_CN';
    ogLocaleAltIn.value = 'en_US';
    ogImageIn.value = t.ogImage || '';
    ogImageWIn.value = 1200;
    ogImageHIn.value = 630;
    ogImageAltIn.value = t.title || '';
    ogVideoIn.value = '';

    twCardEl.value = t.twCard || 'summary_large_image';
    twSiteIn.value = '@yoursite';
    twCreatorIn.value = '@author';
    twImageIn.value = '';

    hreflangIn.value = '';
    prevIn.value = '';
    nextIn.value = '';
    ampIn.value = '';
    manifestIn.value = '/manifest.json';
    referrerEl.value = '';

    ldTypeEl.value = t.ldType || 'none';
    updateLDFields();

    // JSON-LD 字段填充
    ldSiteNameIn.value = t.ogSiteName || '';
    ldSiteUrlIn.value = t.url || '';
    ldSearchUrlIn.value = t.url ? (t.url.replace(/\/?$/, '/') + 'search?q={search_term_string}') : '';

    ldOrgNameIn.value = t.ogSiteName || '';
    ldOrgUrlIn.value = t.url || '';
    ldOrgLogoIn.value = '';
    ldOrgSameAsIn.value = 'https://twitter.com/yoursite\nhttps://www.linkedin.com/company/yoursite';

    ldArtHeadlineIn.value = t.title || '';
    ldArtImageIn.value = t.ogImage || '';
    ldArtAuthorIn.value = t.author || '';
    ldArtPublisherIn.value = t.ogSiteName || '';
    var today = new Date();
    var iso = today.toISOString().slice(0, 10);
    ldArtDateIn.value = iso;
    ldArtModIn.value = iso;

    ldProdNameIn.value = t.title || '';
    ldProdImageIn.value = t.ogImage || '';
    ldProdDescIn.value = t.desc || '';
    ldProdSkuIn.value = 'SKU-001';
    ldProdBrandIn.value = t.ogSiteName || '';
    ldProdPriceIn.value = '99.00';
    ldProdCurrencyIn.value = 'CNY';
    ldProdAvailEl.value = 'https://schema.org/InStock';

    ldFaqListIn.value = '如何购买？ | 访问官网下单即可\n支持哪些付款方式？ | 微信、支付宝、银联\n可以退款吗？ | 7 天无理由退款';

    ldJobTitleIn.value = t.title || '';
    ldJobOrgIn.value = t.ogSiteName || '';
    ldJobLocIn.value = '上海, 中国';
    ldJobDescIn.value = t.desc || '';

    ldEvNameIn.value = t.title || '';
    ldEvLocIn.value = '上海国际会议中心';
    ldEvStartIn.value = '2025-03-15T09:00';
    ldEvEndIn.value = '2025-03-15T18:00';

    // 高亮模板按钮
    Array.prototype.forEach.call(tplGrid.children, function (b) {
      b.classList.toggle('active', b.dataset.tpl === key);
    });

    renderAll();
  }

  tplGrid.addEventListener('click', function (e) {
    var btn = e.target.closest('.mt-tpl-btn');
    if (!btn) return;
    applyTemplate(btn.dataset.tpl);
    toast('已应用模板：' + btn.textContent);
  });

  /* ============================================================
   * 表单事件绑定
   * ============================================================ */
  var formInputs = [
    titleIn, descIn, keywordsIn, authorIn, langIn, urlIn, canonicalIn,
    themeColorIn, faviconIn, appleIconIn,
    robotsIndexEl, robotsFollowEl, robotsNoArchEl, robotsNoSnipEl, robotsNoOdpEl, robotsNoImgEl,
    ogTypeEl, ogSiteNameIn, ogLocaleIn, ogLocaleAltIn, ogImageIn, ogImageWIn, ogImageHIn, ogImageAltIn, ogVideoIn,
    twCardEl, twSiteIn, twCreatorIn, twImageIn,
    hreflangIn, prevIn, nextIn, ampIn, manifestIn, referrerEl,
    ldTypeEl,
    ldSiteNameIn, ldSiteUrlIn, ldSearchUrlIn,
    ldOrgNameIn, ldOrgUrlIn, ldOrgLogoIn, ldOrgSameAsIn,
    ldArtHeadlineIn, ldArtImageIn, ldArtAuthorIn, ldArtPublisherIn, ldArtDateIn, ldArtModIn,
    ldProdNameIn, ldProdImageIn, ldProdDescIn, ldProdSkuIn, ldProdBrandIn, ldProdPriceIn, ldProdCurrencyIn, ldProdAvailEl,
    ldFaqListIn,
    ldJobTitleIn, ldJobOrgIn, ldJobLocIn, ldJobDescIn,
    ldEvNameIn, ldEvLocIn, ldEvStartIn, ldEvEndIn
  ];

  formInputs.forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', scheduleRender);
    el.addEventListener('change', function () {
      if (el === ldTypeEl) updateLDFields();
      scheduleRender();
    });
  });

  /* 上传 OG 图片 */
  ogImageFile.addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('请选择图片文件'); return; }
    var reader = new FileReader();
    reader.onload = function (e) {
      ogImageIn.value = e.target.result;
      renderAll();
      toast('已载入本地图片（data URL）');
    };
    reader.readAsDataURL(f);
    this.value = '';
  });

  /* ============================================================
   * 标签切换
   * ============================================================ */
  function setTab(name) {
    state.currentTab = name;
    tabBtns.forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === name);
    });
    Object.keys(panes).forEach(function (k) {
      panes[k].classList.toggle('active', k === name);
    });
    if (name !== 'code' && name !== 'jsonld') renderAll();
  }

  tabBtns.forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.dataset.tab); });
  });

  /* ============================================================
   * 复制 / 下载
   * ============================================================ */
  copyHtmlBtn.addEventListener('click', function () {
    var code = buildCodeLines(collectData());
    copyText(code);
  });

  copyLdBtn.addEventListener('click', function () {
    var d = collectData();
    var ld = buildJSONLD(d);
    if (!ld) { toast('当前未启用 JSON-LD'); return; }
    var str = '<script type="application/ld+json">\n' +
      JSON.stringify(ld, null, 2).replace(/<\/script/gi, '<\\/script') +
      '\n<\/script>';
    copyText(str);
  });

  dlHtmlBtn.addEventListener('click', function () {
    var code = buildCodeLines(collectData());
    downloadBlob(new Blob([code], { type: 'text/html;charset=utf-8' }), 'meta-tags-' + Date.now() + '.html');
    toast('已下载 meta-tags.html');
  });

  dlJsonBtn.addEventListener('click', function () {
    var d = collectData();
    var ld = buildJSONLD(d);
    var payload = {
      meta: d,
      jsonld: ld
    };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      'meta-tags-' + Date.now() + '.json');
    toast('已下载 meta-tags.json');
  });

  dlPreviewBtn.addEventListener('click', function () {
    var d = collectData();
    var head = buildCodeLines(d);
    var title = d.title || '页面预览';
    var html = '<!doctype html>\n<html lang="' + escapeHtml(d.lang || 'zh-CN') + '">\n<head>\n' +
      '<meta charset="UTF-8">\n' + head + '\n' +
      '<style>\n' +
      'body{margin:0;font-family:-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;background:#f5f5f5;padding:24px;}\n' +
      '.wrap{max-width:780px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;box-shadow:0 6px 24px rgba(0,0,0,.08);}\n' +
      'h1{margin:0 0 12px;}\n' +
      'p{color:#4b5563;line-height:1.7;}\n' +
      '.card{border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;margin-top:20px;}\n' +
      '.card img{width:100%;display:block;}\n' +
      '.card .info{padding:12px 14px;}\n' +
      '.card .domain{font-size:11px;color:#6b7280;text-transform:uppercase;}\n' +
      '.card .title{font-weight:700;margin:4px 0;}\n' +
      '.card .desc{color:#6b7280;font-size:13px;}\n' +
      '</style>\n' +
      '</head>\n<body>\n<div class="wrap">\n' +
      '<h1>' + escapeHtml(title) + '</h1>\n' +
      '<p>' + escapeHtml(d.description || '') + '</p>\n' +
      (d.ogImage ? '<div class="card"><img src="' + escapeAttr(d.ogImage) + '" alt="og"><div class="info"><div class="domain">' + escapeHtml(domainOf(d.url || 'example.com')) + '</div><div class="title">' + escapeHtml(title) + '</div><div class="desc">' + escapeHtml(d.description || '') + '</div></div></div>' : '') +
      '\n</div>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'meta-preview-' + Date.now() + '.html');
    toast('已下载独立预览 HTML');
  });

  sampleBtn.addEventListener('click', function () {
    applyTemplate('home');
    toast('已载入示例');
  });

  clearBtn.addEventListener('click', function () {
    titleIn.value = '';
    descIn.value = '';
    keywordsIn.value = '';
    authorIn.value = '';
    urlIn.value = '';
    canonicalIn.value = '';
    faviconIn.value = '';
    appleIconIn.value = '';
    ogSiteNameIn.value = '';
    ogImageIn.value = '';
    ogImageAltIn.value = '';
    ogVideoIn.value = '';
    twSiteIn.value = '';
    twCreatorIn.value = '';
    twImageIn.value = '';
    hreflangIn.value = '';
    prevIn.value = '';
    nextIn.value = '';
    ampIn.value = '';
    manifestIn.value = '';
    referrerEl.value = '';
    ldTypeEl.value = 'none';
    updateLDFields();
    renderAll();
    toast('已清空');
  });

  /* ============================================================
   * 批量生成 ZIP
   * ============================================================ */
  batchFillBtn.addEventListener('click', function () {
    batchCsvEl.value = [
      'url,title,description,image',
      'https://example.com/a,文章 A - 星辰科技,这是文章 A 的描述信息，用于测试批量生成效果。,https://example.com/a.jpg',
      'https://example.com/b,文章 B - 星辰科技,这是文章 B 的描述信息，用于测试批量生成效果。,https://example.com/b.jpg',
      'https://example.com/c,文章 C - 星辰科技,这是文章 C 的描述信息，用于测试批量生成效果。,https://example.com/c.jpg'
    ].join('\n');
    toast('已填入示例 CSV');
  });

  batchGenBtn.addEventListener('click', function () {
    var csv = batchCsvEl.value.trim();
    if (!csv) { toast('请粘贴 CSV 数据'); return; }
    if (typeof window.JSZip === 'undefined') { toast('jszip.min.js 未加载'); return; }

    var rows = [];
    try {
      if (window.Papa && typeof window.Papa.parse === 'function') {
        var parsed = window.Papa.parse(csv, { header: true, skipEmptyLines: true });
        rows = parsed.data || [];
      } else {
        var lines = csv.split(/\r?\n/).filter(function (l) { return l.trim(); });
        var header = lines[0].split(',').map(function (s) { return s.trim(); });
        for (var i = 1; i < lines.length; i++) {
          var vals = lines[i].split(',').map(function (s) { return s.trim(); });
          var obj = {};
          header.forEach(function (h, idx) { obj[h] = vals[idx] || ''; });
          rows.push(obj);
        }
      }
    } catch (err) {
      toast('CSV 解析失败：' + (err.message || err));
      return;
    }

    if (!rows.length) { toast('CSV 没有有效数据'); return; }

    var baseData = collectData();
    var zip = new window.JSZip();
    var count = 0;

    rows.forEach(function (row, idx) {
      var url = row.url || row.URL || row.Url || '';
      var title = row.title || row.Title || '';
      var desc = row.description || row.Desc || row.desc || '';
      var image = row.image || row.Image || '';

      var d = Object.assign({}, baseData, {
        url: url,
        canonical: '',
        title: title,
        description: desc,
        ogImage: image || baseData.ogImage,
        twImage: '',
        ogType: baseData.ogType || 'article'
      });
      // 如 JSON-LD 为 website/article，自动匹配标题与 URL
      if (d.ldType === 'website') {
        d.ldSiteName = title;
        d.ldSiteUrl = url;
      } else if (d.ldType === 'article') {
        d.ldArtHeadline = title;
        d.ldArtImage = image || d.ogImage;
      }

      var code = buildCodeLines(d);
      var filename = 'meta-' + (idx + 1) + '.html';
      if (url) {
        try {
          var u = new URL(url);
          var slug = u.pathname.replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '');
          if (slug) filename = slug + '.html';
        } catch (e) {}
      }
      zip.file(filename, code);
      count++;
    });

    zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }).then(function (blob) {
      downloadBlob(blob, 'meta-tags-batch-' + Date.now() + '.zip');
      toast('已生成 ZIP（' + count + ' 个文件）');
    }).catch(function (err) {
      toast('ZIP 生成失败：' + (err.message || err));
    });
  });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        renderAll();
        toast('已刷新预览');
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
   * 自动保存
   * ============================================================ */
  var STORAGE_KEY = 'meta_tags_generator_state_v1';
  var autoSaveTimer = null;
  function scheduleSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      try {
        var d = collectData();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
      } catch (e) {}
    }, 600);
  }
  formInputs.forEach(function (el) {
    if (el) el.addEventListener('input', scheduleSave);
    if (el) el.addEventListener('change', scheduleSave);
  });

  function loadFromStorage() {
    try {
      var s = localStorage.getItem(STORAGE_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d || typeof d !== 'object') return false;
      if (typeof d.title === 'string') titleIn.value = d.title;
      if (typeof d.description === 'string') descIn.value = d.description;
      if (typeof d.keywords === 'string') keywordsIn.value = d.keywords;
      if (typeof d.author === 'string') authorIn.value = d.author;
      if (typeof d.lang === 'string') langIn.value = d.lang;
      if (typeof d.url === 'string') urlIn.value = d.url;
      if (typeof d.canonical === 'string') canonicalIn.value = d.canonical;
      if (typeof d.themeColor === 'string') themeColorIn.value = d.themeColor;
      if (typeof d.favicon === 'string') faviconIn.value = d.favicon;
      if (typeof d.appleIcon === 'string') appleIconIn.value = d.appleIcon;

      if (typeof d.robotsIndex === 'string') robotsIndexEl.value = d.robotsIndex;
      if (typeof d.robotsFollow === 'string') robotsFollowEl.value = d.robotsFollow;
      robotsNoArchEl.checked = !!d.robotsNoArch;
      robotsNoSnipEl.checked = !!d.robotsNoSnip;
      robotsNoOdpEl.checked = !!d.robotsNoOdp;
      robotsNoImgEl.checked = !!d.robotsNoImg;

      if (typeof d.ogType === 'string') ogTypeEl.value = d.ogType;
      if (typeof d.ogSiteName === 'string') ogSiteNameIn.value = d.ogSiteName;
      if (typeof d.ogLocale === 'string') ogLocaleIn.value = d.ogLocale;
      if (typeof d.ogLocaleAlt === 'string') ogLocaleAltIn.value = d.ogLocaleAlt;
      if (typeof d.ogImage === 'string') ogImageIn.value = d.ogImage;
      if (typeof d.ogImageW === 'string') ogImageWIn.value = d.ogImageW;
      if (typeof d.ogImageH === 'string') ogImageHIn.value = d.ogImageH;
      if (typeof d.ogImageAlt === 'string') ogImageAltIn.value = d.ogImageAlt;
      if (typeof d.ogVideo === 'string') ogVideoIn.value = d.ogVideo;

      if (typeof d.twCard === 'string') twCardEl.value = d.twCard;
      if (typeof d.twSite === 'string') twSiteIn.value = d.twSite;
      if (typeof d.twCreator === 'string') twCreatorIn.value = d.twCreator;
      if (typeof d.twImage === 'string') twImageIn.value = d.twImage;

      if (typeof d.hreflang === 'string') hreflangIn.value = d.hreflang;
      if (typeof d.prevUrl === 'string') prevIn.value = d.prevUrl;
      if (typeof d.nextUrl === 'string') nextIn.value = d.nextUrl;
      if (typeof d.ampUrl === 'string') ampIn.value = d.ampUrl;
      if (typeof d.manifestUrl === 'string') manifestIn.value = d.manifestUrl;
      if (typeof d.referrer === 'string') referrerEl.value = d.referrer;

      if (typeof d.ldType === 'string') ldTypeEl.value = d.ldType;
      if (typeof d.ldSiteName === 'string') ldSiteNameIn.value = d.ldSiteName;
      if (typeof d.ldSiteUrl === 'string') ldSiteUrlIn.value = d.ldSiteUrl;
      if (typeof d.ldSearchUrl === 'string') ldSearchUrlIn.value = d.ldSearchUrl;
      if (typeof d.ldOrgName === 'string') ldOrgNameIn.value = d.ldOrgName;
      if (typeof d.ldOrgUrl === 'string') ldOrgUrlIn.value = d.ldOrgUrl;
      if (typeof d.ldOrgLogo === 'string') ldOrgLogoIn.value = d.ldOrgLogo;
      if (typeof d.ldOrgSameAs === 'string') ldOrgSameAsIn.value = d.ldOrgSameAs;
      if (typeof d.ldArtHeadline === 'string') ldArtHeadlineIn.value = d.ldArtHeadline;
      if (typeof d.ldArtImage === 'string') ldArtImageIn.value = d.ldArtImage;
      if (typeof d.ldArtAuthor === 'string') ldArtAuthorIn.value = d.ldArtAuthor;
      if (typeof d.ldArtPublisher === 'string') ldArtPublisherIn.value = d.ldArtPublisher;
      if (typeof d.ldArtDate === 'string') ldArtDateIn.value = d.ldArtDate;
      if (typeof d.ldArtMod === 'string') ldArtModIn.value = d.ldArtMod;
      if (typeof d.ldProdName === 'string') ldProdNameIn.value = d.ldProdName;
      if (typeof d.ldProdImage === 'string') ldProdImageIn.value = d.ldProdImage;
      if (typeof d.ldProdDesc === 'string') ldProdDescIn.value = d.ldProdDesc;
      if (typeof d.ldProdSku === 'string') ldProdSkuIn.value = d.ldProdSku;
      if (typeof d.ldProdBrand === 'string') ldProdBrandIn.value = d.ldProdBrand;
      if (typeof d.ldProdPrice === 'string') ldProdPriceIn.value = d.ldProdPrice;
      if (typeof d.ldProdCurrency === 'string') ldProdCurrencyIn.value = d.ldProdCurrency;
      if (typeof d.ldProdAvail === 'string') ldProdAvailEl.value = d.ldProdAvail;
      if (typeof d.ldFaqList === 'string') ldFaqListIn.value = d.ldFaqList;
      if (typeof d.ldJobTitle === 'string') ldJobTitleIn.value = d.ldJobTitle;
      if (typeof d.ldJobOrg === 'string') ldJobOrgIn.value = d.ldJobOrg;
      if (typeof d.ldJobLoc === 'string') ldJobLocIn.value = d.ldJobLoc;
      if (typeof d.ldJobDesc === 'string') ldJobDescIn.value = d.ldJobDesc;
      if (typeof d.ldEvName === 'string') ldEvNameIn.value = d.ldEvName;
      if (typeof d.ldEvLoc === 'string') ldEvLocIn.value = d.ldEvLoc;
      if (typeof d.ldEvStart === 'string') ldEvStartIn.value = d.ldEvStart;
      if (typeof d.ldEvEnd === 'string') ldEvEndIn.value = d.ldEvEnd;

      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 初始化
   * ============================================================ */
  updateLDFields();
  if (!loadFromStorage()) {
    applyTemplate('home');
  } else {
    renderAll();
  }
  setTab('code');

  window.addEventListener('resize', function () {
    // 无需重绘，但保持一致性
  });
})();
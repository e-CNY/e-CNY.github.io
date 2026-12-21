/* js/solar-system.js —— 太阳系三维探索（升级版：GSAP 平滑视角 + 农历历法 + HTML 报告） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var canvasWrap = $('ssCanvasWrap');
  var labelsEl = $('ssLabels');
  var toastEl = $('ssToast');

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
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function downloadFile(content, filename, mime) {
    var blob = (content instanceof Blob) ? content : new Blob([content], { type: mime });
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
    URL.revokeObjectURL(url);
  }

  if (typeof window.THREE === 'undefined') {
    canvasWrap.innerHTML = '<div style="color:#fff;padding:40px;text-align:center;">⚠️ three.min.js 未加载，请检查 js/libs/three.min.js</div>';
    return;
  }
  if (typeof window.THREE.OrbitControls === 'undefined') {
    canvasWrap.innerHTML = '<div style="color:#fff;padding:40px;text-align:center;">⚠️ OrbitControls.js 未加载，请检查 js/libs/OrbitControls.js</div>';
    return;
  }

  var THREE = window.THREE;
  var DEG = Math.PI / 180;

  /* ============================================================
   * 渲染器 / 场景 / 相机 / 控制器
   * ============================================================ */
  var renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvasWrap.clientWidth, canvasWrap.clientHeight);
  renderer.domElement.style.display = 'block';
  canvasWrap.insertBefore(renderer.domElement, labelsEl);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03040a);

  var camera = new THREE.PerspectiveCamera(50, canvasWrap.clientWidth / canvasWrap.clientHeight, 0.1, 8000);
  camera.position.set(0, 180, 320);

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.8;
  controls.minDistance = 0.4;
  controls.maxDistance = 3500;

  /* 灯光 */
  var ambientLight = new THREE.AmbientLight(0xffffff, 0.24);
  scene.add(ambientLight);
  var sunLight = new THREE.PointLight(0xfff2cc, 2.2, 4000, 0.6);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  /* 三个模式根组 */
  var rootSolar = new THREE.Group();
  var rootStars = new THREE.Group();
  var rootGalaxies = new THREE.Group();
  scene.add(rootSolar);
  scene.add(rootStars);
  scene.add(rootGalaxies);

  /* 星空背景 */
  var starfieldGroup = new THREE.Group();
  scene.add(starfieldGroup);
  buildBackgroundStars();

  /* 相机动画打断 */
  var camAnimating = false;
  function cancelCameraAnimation() {
    if (!camAnimating) return;
    if (window.gsap) {
      try {
        window.gsap.killTweensOf(camera.position);
        window.gsap.killTweensOf(controls.target);
      } catch (e) {}
    }
    camAnimating = false;
    controls.enabled = true;
  }
  renderer.domElement.addEventListener('pointerdown', cancelCameraAnimation);
  renderer.domElement.addEventListener('wheel', cancelCameraAnimation, { passive: true });

  function flyCamera(toPos, toTarget, duration) {
    if (duration == null) duration = state.camDuration;
    if (!(duration > 0.05)) duration = 0.05;

    if (window.gsap && typeof window.gsap.to === 'function') {
      try {
        window.gsap.killTweensOf(camera.position);
        window.gsap.killTweensOf(controls.target);
      } catch (e) {}
      camAnimating = true;
      controls.enabled = false;
      var done = 0;
      function finish() {
        done++;
        if (done >= 2) {
          camAnimating = false;
          controls.enabled = true;
          controls.update();
        }
      }
      window.gsap.to(camera.position, {
        x: toPos.x, y: toPos.y, z: toPos.z,
        duration: duration,
        ease: 'power2.inOut',
        onUpdate: function () { if (camAnimating) controls.update(); },
        onComplete: finish
      });
      window.gsap.to(controls.target, {
        x: toTarget.x, y: toTarget.y, z: toTarget.z,
        duration: duration,
        ease: 'power2.inOut',
        onComplete: finish
      });
    } else {
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      controls.update();
    }
  }

  /* ============================================================
   * 程序化纹理
   * ============================================================ */
  function createCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function makePlanetTexture(opts) {
    var w = opts.width || 256;
    var h = opts.height || 128;
    var c = createCanvas(w, h);
    var ctx = c.getContext('2d');
    ctx.fillStyle = opts.base || '#888';
    ctx.fillRect(0, 0, w, h);

    if (opts.bands) {
      var colors = opts.bandColors || [opts.accent || '#aaa', opts.base || '#888'];
      var count = opts.bandCount || 14;
      for (var i = 0; i < count; i++) {
        var y = (i / count) * h + (Math.random() - 0.5) * (h / count) * 0.6;
        var bh = (h / count) * (0.6 + Math.random() * 0.9);
        ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        ctx.globalAlpha = 0.55 + Math.random() * 0.35;
        ctx.fillRect(0, y, w, bh);
        ctx.globalAlpha = 0.18;
        for (var x = 0; x < w; x += 8) {
          var dy = Math.sin((x / w) * Math.PI * 6 + i) * 2;
          ctx.fillRect(x, y + dy, 8, bh * 0.35);
        }
      }
      ctx.globalAlpha = 1;
    }

    if (opts.spot) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = opts.spot.color || '#c65d42';
      ctx.beginPath();
      ctx.ellipse(w * (opts.spot.x || 0.68), h * (opts.spot.y || 0.58), w * 0.075, h * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#f0b090';
      ctx.beginPath();
      ctx.ellipse(w * (opts.spot.x || 0.68), h * (opts.spot.y || 0.58), w * 0.04, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (opts.craters) {
      ctx.globalAlpha = 0.35;
      for (var j = 0; j < opts.craters; j++) {
        var cx = Math.random() * w;
        var cy = Math.random() * h;
        var r = 2 + Math.random() * 7;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
        ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (opts.continents) {
      var landColor = opts.landColor || '#3f7d3a';
      for (var k = 0; k < 28; k++) {
        var lx = Math.random() * w;
        var ly = h * 0.12 + Math.random() * h * 0.76;
        var lw = 12 + Math.random() * 34;
        var lh = 8 + Math.random() * 22;
        ctx.fillStyle = landColor;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.ellipse(lx, ly, lw, lh, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#f4f9ff';
      ctx.fillRect(0, 0, w, h * 0.08);
      ctx.fillRect(0, h * 0.92, w, h * 0.08);
      ctx.globalAlpha = 1;
    }

    if (opts.clouds) {
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#ffffff';
      for (var m = 0; m < 40; m++) {
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 26, 4 + Math.random() * 10, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (opts.polarCaps) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = opts.polarColor || '#ffffff';
      ctx.fillRect(0, 0, w, h * 0.07);
      ctx.fillRect(0, h * 0.93, w, h * 0.07);
      ctx.globalAlpha = 1;
    }

    if (opts.marsCanyon) {
      ctx.strokeStyle = 'rgba(90,35,20,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.55);
      ctx.quadraticCurveTo(w * 0.45, h * 0.5, w * 0.72, h * 0.57);
      ctx.stroke();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeGlowTexture(colorInner, colorOuter) {
    var c = createCanvas(128, 128);
    var ctx = c.getContext('2d');
    var grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, colorInner || 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, colorOuter || 'rgba(255,220,120,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeRingTexture(baseColor, bandColor) {
    var c = createCanvas(256, 16);
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 16);
    for (var x = 0; x < 256; x++) {
      var alpha = 0.15 + 0.55 * Math.abs(Math.sin(x * 0.22) * Math.cos(x * 0.07));
      if (x > 95 && x < 112) alpha = 0.04;
      if (x < 14 || x > 246) alpha *= 0.3;
      ctx.fillStyle = (x % 17 < 8) ? baseColor : bandColor;
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.globalAlpha = 1;
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* 星空背景 */
  function buildBackgroundStars() {
    var count = 3200;
    var positions = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var starPalette = [
      new THREE.Color(0x9bb0ff), new THREE.Color(0xcbd9ff),
      new THREE.Color(0xfff4e8), new THREE.Color(0xffd2a1),
      new THREE.Color(0xffb07a)
    ];
    for (var i = 0; i < count; i++) {
      var r = 900 + Math.random() * 1800;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      var col = starPalette[Math.floor(Math.random() * starPalette.length)];
      colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    var mat = new THREE.PointsMaterial({
      size: 2.2, vertexColors: true, transparent: true, opacity: 0.9,
      sizeAttenuation: true, depthWrite: false
    });
    starfieldGroup.add(new THREE.Points(geo, mat));

    var mwCount = 2400;
    var mwPos = new Float32Array(mwCount * 3);
    var mwCol = new Float32Array(mwCount * 3);
    for (var j = 0; j < mwCount; j++) {
      var rr = 500 + Math.random() * 1600;
      var ang = Math.random() * Math.PI * 2;
      var tilt = (Math.random() - 0.5) * 0.18;
      mwPos[j * 3] = rr * Math.cos(ang);
      mwPos[j * 3 + 1] = rr * tilt + (Math.random() - 0.5) * 90;
      mwPos[j * 3 + 2] = rr * Math.sin(ang);
      var c2 = starPalette[Math.floor(Math.random() * starPalette.length)];
      mwCol[j * 3] = c2.r * 0.85; mwCol[j * 3 + 1] = c2.g * 0.85; mwCol[j * 3 + 2] = c2.b * 0.9;
    }
    var mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3));
    var mwMat = new THREE.PointsMaterial({
      size: 2.6, vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false
    });
    var mw = new THREE.Points(mwGeo, mwMat);
    mw.rotation.x = 0.5; mw.rotation.z = 0.25;
    starfieldGroup.add(mw);
  }

  /* ============================================================
   * 天体数据（太阳系、矮行星、卫星）
   * ============================================================ */
  var SOLAR_DATA = [
    {
      id: 'sun', name: '太阳', en: 'Sun', type: '恒星', color: '#ffcc33',
      radius: 18, distance: 0, orbitDays: 0, rotationDays: 25.4,
      temp: '表面约 5,500°C（核心约 1,500万°C）',
      mass: '1.989×10³⁰ kg（占太阳系 99.86%）',
      diameter: '1,392,700 km（约 109 个地球）',
      satellites: '8 颗行星及无数小天体',
      desc: 'G2V 型黄矮星，太阳系绝对中心。通过核心氢核聚变每秒将约 400 万吨物质转化为能量，发出的光需约 8 分 20 秒到达地球。',
      tags: ['G2V 黄矮星', '核聚变', '100亿年寿命']
    },
    {
      id: 'mercury', name: '水星', en: 'Mercury', type: '行星', parent: 'sun',
      color: '#a9a29b', radius: 1.4, distance: 32, orbitDays: 87.97, rotationDays: 58.65, inclination: 7.0,
      diameter: '4,879 km', mass: '3.30×10²³ kg', temp: '-173°C ~ 427°C', satellites: '0',
      desc: '离太阳最近、体积最小的行星。没有真正的大气层，表面布满陨石坑，昼夜温差高达 600°C；公转最快，一年仅 88 天。',
      tags: ['类地行星', '无卫星', '极端温差'],
      tex: { base: '#8f8a83', accent: '#6c6760', craters: 90 }
    },
    {
      id: 'venus', name: '金星', en: 'Venus', type: '行星', parent: 'sun',
      color: '#e8c880', radius: 2.2, distance: 44, orbitDays: 224.7, rotationDays: -243, inclination: 3.4,
      diameter: '12,104 km', mass: '4.87×10²⁴ kg', temp: '表面约 464°C', satellites: '0',
      desc: '地球的“姊妹星”，被浓密的二氧化碳大气和硫酸云包裹，温室效应极强，是太阳系最热的行星；自转方向与公转相反且极其缓慢。',
      tags: ['类地行星', '温室效应', '逆向自转'],
      tex: { base: '#d9b36c', accent: '#f0d79a', bands: true, bandCount: 9, bandColors: ['#e7c67f', '#c99e56', '#f2dfb0'] }
    },
    {
      id: 'earth', name: '地球', en: 'Earth', type: '行星', parent: 'sun',
      color: '#4b8fd1', radius: 2.4, distance: 58, orbitDays: 365.256, rotationDays: 0.997, inclination: 0,
      diameter: '12,742 km', mass: '5.972×10²⁴ kg', temp: '平均 15°C', satellites: '1（月球）',
      desc: '目前已知唯一存在生命的星球，71% 表面被液态水覆盖。拥有氮氧大气、磁场保护和板块运动，是研究行星宜居性的基准。',
      tags: ['类地行星', '液态水', '生命摇篮'],
      tex: { base: '#1c5fa8', accent: '#2d74c4', continents: true, landColor: '#3f7d3a', clouds: true }
    },
    {
      id: 'mars', name: '火星', en: 'Mars', type: '行星', parent: 'sun',
      color: '#c65d3b', radius: 1.8, distance: 74, orbitDays: 686.98, rotationDays: 1.026, inclination: 1.85,
      diameter: '6,779 km', mass: '6.42×10²³ kg', temp: '-125°C ~ 20°C', satellites: '2（火卫一、火卫二）',
      desc: '红色星球，表面富含氧化铁。拥有太阳系最高山（奥林帕斯山 21km）和最大峡谷（水手号峡谷），是人类深空探测与未来登陆的首要目标。',
      tags: ['类地行星', '红色星球', '探测热点'],
      tex: { base: '#b55334', accent: '#8c3a21', craters: 50, polarCaps: true, marsCanyon: true }
    },
    {
      id: 'jupiter', name: '木星', en: 'Jupiter', type: '行星', parent: 'sun',
      color: '#d6a06b', radius: 7.5, distance: 112, orbitDays: 4332.59, rotationDays: 0.414, inclination: 1.3,
      diameter: '139,820 km', mass: '1.898×10²⁷ kg', temp: '云顶约 -108°C', satellites: '95+（四大伽利略卫星等）',
      desc: '太阳系最大的行星，质量是其他七大行星总和的 2.5 倍。主要由氢和氦组成，拥有著名的大红斑风暴和强大磁场，被称为“太阳系吸尘器”。',
      tags: ['气态巨行星', '大红斑', '95+卫星'],
      tex: { base: '#c89c68', accent: '#8d5c36', bands: true, bandCount: 18, bandColors: ['#e0b988', '#b07848', '#f0d2a8', '#9a6740'], spot: { color: '#b84a32', x: 0.7, y: 0.62 } }
    },
    {
      id: 'saturn', name: '土星', en: 'Saturn', type: '行星', parent: 'sun',
      color: '#e0c98f', radius: 6.4, distance: 156, orbitDays: 10759.22, rotationDays: 0.444, inclination: 2.5,
      diameter: '116,460 km', mass: '5.683×10²⁶ kg', temp: '云顶约 -139°C', satellites: '146+（土卫六、土卫二等）',
      desc: '以壮观的环系统闻名，环主要由水冰和岩石碎块组成。平均密度低于水，是太阳系第二大行星。',
      tags: ['气态巨行星', '行星环', '低密度'],
      tex: { base: '#dcc38a', accent: '#b89b63', bands: true, bandCount: 12, bandColors: ['#ead6a4', '#c4a66c', '#f2e2b8'] },
      ring: { inner: 8.5, outer: 14, color: '#d8c7a0', band: '#a89878' }
    },
    {
      id: 'uranus', name: '天王星', en: 'Uranus', type: '行星', parent: 'sun',
      color: '#9dd6dc', radius: 4.2, distance: 198, orbitDays: 30687.15, rotationDays: -0.718, inclination: 0.77,
      diameter: '50,724 km', mass: '8.681×10²⁵ kg', temp: '约 -195°C', satellites: '28',
      desc: '冰巨星，自转轴倾斜约 98°，几乎“躺着”绕太阳公转，因此极区会经历长达 42 年的极昼与极夜。大气中的甲烷使其呈青蓝色。',
      tags: ['冰巨星', '侧躺自转', '甲烷青蓝'],
      tex: { base: '#8fcbd4', accent: '#b8e6ec', bands: true, bandCount: 6, bandColors: ['#9ad5de', '#7bbac4', '#bde9ef'] },
      ring: { inner: 6.2, outer: 7.6, color: '#a6d4da', band: '#7eaab2', vertical: true }
    },
    {
      id: 'neptune', name: '海王星', en: 'Neptune', type: '行星', parent: 'sun',
      color: '#4166c9', radius: 4.0, distance: 236, orbitDays: 60190, rotationDays: 0.671, inclination: 1.77,
      diameter: '49,244 km', mass: '1.024×10²⁶ kg', temp: '约 -201°C', satellites: '16（海卫一最大）',
      desc: '最远的八大行星，也是第一颗通过数学计算预言后再被观测发现的行星。拥有太阳系最猛烈的风暴，风速可超 2,000 km/h。',
      tags: ['冰巨星', '数学发现', '超强风暴'],
      tex: { base: '#2f55b8', accent: '#5c86e8', bands: true, bandCount: 8, bandColors: ['#3b65cc', '#244395', '#6b93f0'], spot: { color: '#182a66', x: 0.34, y: 0.56 } }
    },
    {
      id: 'ceres', name: '谷神星', en: 'Ceres', type: '矮行星', parent: 'sun',
      color: '#9b958d', radius: 0.85, distance: 92, orbitDays: 1681.6, rotationDays: 0.378, inclination: 10.6,
      diameter: '939 km', mass: '9.39×10²⁰ kg', temp: '约 -105°C', satellites: '0',
      desc: '小行星带中最大的天体，也是唯一位于内太阳系的矮行星。地下可能存在冰层甚至盐水层。',
      tags: ['矮行星', '小行星带', '水冰'],
      tex: { base: '#8b857d', accent: '#66615a', craters: 70 }
    },
    {
      id: 'pluto', name: '冥王星', en: 'Pluto', type: '矮行星', parent: 'sun',
      color: '#c7a887', radius: 1.1, distance: 285, orbitDays: 90560, rotationDays: 6.39, inclination: 17.16,
      diameter: '2,377 km', mass: '1.303×10²² kg', temp: '约 -229°C', satellites: '5（冥卫一卡戎等）',
      desc: '曾是第九大行星，2006 年被重新归类为矮行星。表面有著名的“心形”氮冰平原，与卡戎组成双星系统。',
      tags: ['矮行星', '柯伊伯带', '心形冰原'],
      tex: { base: '#b99c7c', accent: '#8f7358', craters: 35, polarCaps: true, polarColor: '#efe5d5' }
    },
    {
      id: 'haumea', name: '妊神星', en: 'Haumea', type: '矮行星', parent: 'sun',
      color: '#d8d2c8', radius: 0.8, distance: 310, orbitDays: 103660, rotationDays: 0.163, inclination: 28.2,
      diameter: '约 1,560×1,050 km', mass: '4.0×10²¹ kg', temp: '约 -240°C', satellites: '2',
      desc: '形状呈极度拉长的椭球形，自转周期仅 3.9 小时，是太阳系自转最快的大型天体之一，表面覆盖结晶水冰。',
      tags: ['矮行星', '椭球形', '极速自转'],
      tex: { base: '#d2ccc2', accent: '#a8a298', craters: 25 }
    },
    {
      id: 'makemake', name: '鸟神星', en: 'Makemake', type: '矮行星', parent: 'sun',
      color: '#c98a72', radius: 0.82, distance: 332, orbitDays: 112897, rotationDays: 0.95, inclination: 29,
      diameter: '1,430 km', mass: '约 3.1×10²¹ kg', temp: '约 -239°C', satellites: '1',
      desc: '柯伊伯带经典天体之一，表面覆盖甲烷冰，呈现偏红的色调。',
      tags: ['矮行星', '柯伊伯带', '甲烷冰'],
      tex: { base: '#b87e67', accent: '#8d5b47', craters: 20 }
    },
    {
      id: 'eris', name: '阋神星', en: 'Eris', type: '矮行星', parent: 'sun',
      color: '#d5d8dd', radius: 0.9, distance: 362, orbitDays: 203830, rotationDays: 1.08, inclination: 44,
      diameter: '2,326 km', mass: '1.66×10²² kg', temp: '约 -243°C', satellites: '1（阋卫一）',
      desc: '质量比冥王星还大，它的发现直接促成了 2006 年国际天文学联合会重新定义“行星”，将冥王星划为矮行星。',
      tags: ['矮行星', '离散盘', '触发重新分类'],
      tex: { base: '#c6c9ce', accent: '#959aa2', craters: 25 }
    },
    {
      id: 'moon', name: '月球', en: 'Moon', type: '卫星', parent: 'earth',
      color: '#c8c8c8', radius: 0.65, distance: 4.2, orbitDays: 27.32, rotationDays: 27.32,
      diameter: '3,474 km', mass: '7.35×10²² kg', temp: '-173°C ~ 127°C', satellites: '-',
      desc: '地球唯一天然卫星，稳定地球自转轴并引发潮汐。始终以同一面朝向地球（潮汐锁定）。',
      tags: ['地球卫星', '潮汐锁定', '阿波罗登月'],
      tex: { base: '#bdbdbd', accent: '#8f8f8f', craters: 80 }
    },
    {
      id: 'phobos', name: '火卫一', en: 'Phobos', type: '卫星', parent: 'mars',
      color: '#9e958a', radius: 0.28, distance: 2.8, orbitDays: 0.319, rotationDays: 0.319,
      diameter: '22.2 km', mass: '1.07×10¹⁶ kg', temp: '约 -40°C', satellites: '-',
      desc: '火星两颗卫星中较大的一颗，形状不规则、布满陨石坑，正缓慢向火星坠落，未来可能解体成环。',
      tags: ['火星卫星', '坠落中'],
      tex: { base: '#8f867c', accent: '#665e55', craters: 30 }
    },
    {
      id: 'deimos', name: '火卫二', en: 'Deimos', type: '卫星', parent: 'mars',
      color: '#aaa296', radius: 0.22, distance: 3.6, orbitDays: 1.263, rotationDays: 1.263,
      diameter: '12.4 km', mass: '1.48×10¹⁵ kg', temp: '约 -40°C', satellites: '-',
      desc: '火星较小的外侧卫星，表面较平滑，可能起源于小行星捕获。',
      tags: ['火星卫星', '小行星捕获'],
      tex: { base: '#9c9488', accent: '#736b61', craters: 20 }
    },
    {
      id: 'io', name: '木卫一 艾奥', en: 'Io', type: '卫星', parent: 'jupiter',
      color: '#e3d06b', radius: 0.85, distance: 11, orbitDays: 1.769, rotationDays: 1.769,
      diameter: '3,642 km', mass: '8.93×10²² kg', temp: '表面约 -143°C', satellites: '-',
      desc: '太阳系火山活动最剧烈的天体，拥有 400 多座活火山，因木星潮汐力持续加热内部。',
      tags: ['伽利略卫星', '火山之王'],
      tex: { base: '#dcc65e', accent: '#a85c34', bands: true, bandCount: 10, bandColors: ['#ead976', '#c9923e', '#9c4b2c'] }
    },
    {
      id: 'europa', name: '木卫二 欧罗巴', en: 'Europa', type: '卫星', parent: 'jupiter',
      color: '#c9d6e3', radius: 0.82, distance: 13.5, orbitDays: 3.551, rotationDays: 3.551,
      diameter: '3,122 km', mass: '4.80×10²² kg', temp: '约 -160°C', satellites: '-',
      desc: '冰壳下藏着全球性液态海洋，含水量约为地球海洋两倍，是寻找地外生命的头号候选目标之一。',
      tags: ['伽利略卫星', '地下海洋', '宜居候选'],
      tex: { base: '#cdd9e6', accent: '#9b7f68', craters: 10 }
    },
    {
      id: 'ganymede', name: '木卫三 盖尼米德', en: 'Ganymede', type: '卫星', parent: 'jupiter',
      color: '#a89f92', radius: 1.0, distance: 16, orbitDays: 7.155, rotationDays: 7.155,
      diameter: '5,268 km', mass: '1.48×10²³ kg', temp: '约 -163°C', satellites: '-',
      desc: '太阳系最大的卫星，比水星还大，也是唯一拥有自身磁场的卫星。',
      tags: ['伽利略卫星', '最大卫星', '自有磁场'],
      tex: { base: '#9e9589', accent: '#6f6a62', bands: true, bandCount: 8, bandColors: ['#b0a79b', '#7c756b', '#c7bfb4'] }
    },
    {
      id: 'callisto', name: '木卫四 卡利斯托', en: 'Callisto', type: '卫星', parent: 'jupiter',
      color: '#7f776e', radius: 0.95, distance: 18.5, orbitDays: 16.689, rotationDays: 16.689,
      diameter: '4,821 km', mass: '1.08×10²³ kg', temp: '约 -139°C', satellites: '-',
      desc: '太阳系最古老的表面之一，遍布陨石坑，几乎没有地质活动。',
      tags: ['伽利略卫星', '古老表面'],
      tex: { base: '#736b62', accent: '#4e4841', craters: 90 }
    },
    {
      id: 'titan', name: '土卫六 泰坦', en: 'Titan', type: '卫星', parent: 'saturn',
      color: '#d9a84e', radius: 1.0, distance: 11, orbitDays: 15.945, rotationDays: 15.945,
      diameter: '5,150 km', mass: '1.345×10²³ kg', temp: '约 -179°C', satellites: '-',
      desc: '太阳系第二大卫星，拥有浓厚氮气大气层，表面存在液态甲烷/乙烷湖泊与河流，是除地球外唯一有稳定液体循环的天体。',
      tags: ['土星卫星', '浓密大气', '甲烷湖泊'],
      tex: { base: '#cf9b43', accent: '#9c6f28', bands: true, bandCount: 7, bandColors: ['#dfb35b', '#b07f2f', '#ecc878'] }
    },
    {
      id: 'enceladus', name: '土卫二 恩克拉多斯', en: 'Enceladus', type: '卫星', parent: 'saturn',
      color: '#e4f0f5', radius: 0.5, distance: 14, orbitDays: 1.37, rotationDays: 1.37,
      diameter: '504 km', mass: '1.08×10²⁰ kg', temp: '约 -198°C', satellites: '-',
      desc: '冰白色卫星，南极羽状喷流喷出大量水汽和冰粒，证明冰下存在液态海洋与热液活动。',
      tags: ['土星卫星', '冰喷泉', '地下海洋'],
      tex: { base: '#e2eef4', accent: '#b9d0dc', craters: 15 }
    },
    {
      id: 'triton', name: '海卫一 特里同', en: 'Triton', type: '卫星', parent: 'neptune',
      color: '#c5b6c9', radius: 0.75, distance: 7.5, orbitDays: -5.877, rotationDays: -5.877,
      diameter: '2,707 km', mass: '2.14×10²² kg', temp: '约 -235°C', satellites: '-',
      desc: '逆行公转的大型卫星，可能是被海王星捕获的柯伊伯带天体，表面有氮冰火山。',
      tags: ['海王星卫星', '逆行轨道', '冰火山'],
      tex: { base: '#bfb2c4', accent: '#8e7f95', craters: 30, polarCaps: true, polarColor: '#eee6f2' }
    },
    {
      id: 'charon', name: '冥卫一 卡戎', en: 'Charon', type: '卫星', parent: 'pluto',
      color: '#b7b0a8', radius: 0.5, distance: 2.6, orbitDays: 6.387, rotationDays: 6.387,
      diameter: '1,212 km', mass: '1.59×10²¹ kg', temp: '约 -220°C', satellites: '-',
      desc: '与冥王星互为潮汐锁定，常被视为“双矮行星系统”。',
      tags: ['冥王星卫星', '双星系统'],
      tex: { base: '#aba49c', accent: '#7d766e', craters: 40 }
    }
  ];

  /* 恒星光谱与演化数据 */
  var STAR_DATA = [
    {
      id: 'star-o', name: 'O型蓝巨星', en: 'O-type Blue Giant', type: '主序星', class: 'O',
      color: '#8fb8ff', radius: 7.5, tempK: 35000, luminosity: '30,000 ~ 1,000,000 L☉',
      mass: '16 ~ 90 M☉', lifespan: '仅约 300 ~ 1000 万年',
      examples: '猎户座ι、参宿一（Alnitak）',
      desc: '最炽热、最明亮、最稀有的主序星，发出强烈的紫外辐射，恒星风极强，寿命短，最终多以超新星或黑洞/中子星结束。',
      tags: ['O型', '蓝白色', '超短寿命', '紫外强']
    },
    {
      id: 'star-b', name: 'B型蓝白星', en: 'B-type Star', type: '主序星', class: 'B',
      color: '#b5d1ff', radius: 5.5, tempK: 18000, luminosity: '25 ~ 30,000 L☉',
      mass: '2.1 ~ 16 M☉', lifespan: '约 1000 万 ~ 2 亿年',
      examples: '轩辕十四、角宿一、昴宿六',
      desc: '偏蓝白色，表面温度高，氦燃烧阶段重要，常见于年轻星团与 OB 星协。',
      tags: ['B型', '蓝白', '年轻星团']
    },
    {
      id: 'star-a', name: 'A型白星', en: 'A-type White Star', type: '主序星', class: 'A',
      color: '#e0e9ff', radius: 4.0, tempK: 9500, luminosity: '5 ~ 80 L☉',
      mass: '1.4 ~ 2.1 M☉', lifespan: '约 5 亿 ~ 10 亿年',
      examples: '天狼星 A、织女星、牛郎星',
      desc: '白色主序星，常具有显著吸收线，许多亮星属于 A 型。',
      tags: ['A型', '纯白', '明亮']
    },
    {
      id: 'star-f', name: 'F型黄白星', en: 'F-type Star', type: '主序星', class: 'F',
      color: '#fff3df', radius: 3.2, tempK: 7000, luminosity: '1.5 ~ 5 L☉',
      mass: '1.1 ~ 1.4 M☉', lifespan: '约 20 亿 ~ 50 亿年',
      examples: '南河三 A、北极星（造父变星）',
      desc: '黄白色主序星，介于太阳与白星之间，部分不稳定带恒星会脉动成为造父变星，是测量宇宙距离的“标准烛光”。',
      tags: ['F型', '黄白', '造父变星带']
    },
    {
      id: 'star-g', name: 'G型黄矮星（太阳）', en: 'G-type Yellow Dwarf', type: '主序星', class: 'G',
      color: '#ffe066', radius: 2.6, tempK: 5800, luminosity: '0.6 ~ 1.5 L☉',
      mass: '0.8 ~ 1.1 M☉', lifespan: '约 100 亿年',
      examples: '太阳、半人马座α A',
      desc: '太阳所属类别。核心氢聚变为氦，稳定燃烧上百亿年，适合行星长期演化与生命诞生。',
      tags: ['G型', '黄色', '太阳同类']
    },
    {
      id: 'star-k', name: 'K型橙矮星', en: 'K-type Orange Dwarf', type: '主序星', class: 'K',
      color: '#ffb55c', radius: 2.2, tempK: 4500, luminosity: '0.1 ~ 0.6 L☉',
      mass: '0.6 ~ 0.9 M☉', lifespan: '约 150 亿 ~ 700 亿年',
      examples: '天仓五（鲸鱼座τ）、天鹅座61',
      desc: '橙色恒星，寿命比太阳更长、活动更稳定，被认为是最有可能孕育生命的恒星类型之一。',
      tags: ['K型', '橙色', '长寿宜居带']
    },
    {
      id: 'star-m', name: 'M型红矮星', en: 'M-type Red Dwarf', type: '主序星', class: 'M',
      color: '#ff6b4a', radius: 1.8, tempK: 3200, luminosity: '0.0001 ~ 0.1 L☉',
      mass: '0.08 ~ 0.6 M☉', lifespan: '可达数千亿至万亿年',
      examples: '比邻星、巴纳德星',
      desc: '宇宙中数量最多的恒星，核聚变极其缓慢，寿命极长；但常有强烈耀斑，行星需要强磁场与大气保护。',
      tags: ['M型', '红色', '数量最多', '极长寿']
    },
    {
      id: 'star-redgiant', name: '红巨星', en: 'Red Giant', type: '巨星', class: 'K/M III',
      color: '#ff5a36', radius: 12, tempK: 3500, luminosity: '100 ~ 1000 L☉',
      mass: '0.8 ~ 8 M☉（典型）', lifespan: '巨星阶段约数百万 ~ 十亿年',
      examples: '参宿四（红超巨星）、毕宿五',
      desc: '恒星耗尽核心氢后膨胀变冷，体积可膨胀上百倍，最终抛射外层形成行星状星云，留下白矮星。',
      tags: ['巨星阶段', '膨胀', '外壳抛射']
    },
    {
      id: 'star-bluegiant', name: '蓝超巨星', en: 'Blue Supergiant', type: '超巨星', class: 'B/A',
      color: '#9cc4ff', radius: 11, tempK: 20000, luminosity: '10,000 ~ 100,000 L☉',
      mass: '10 ~ 40 M☉', lifespan: '约几百万年',
      examples: '参宿七、天津四',
      desc: '大质量恒星晚期或高速演化阶段，体积极大且温度高，最终发生核心坍缩超新星爆发。',
      tags: ['超巨星', '大质量', '超新星前身']
    },
    {
      id: 'star-wd', name: '白矮星', en: 'White Dwarf', type: '致密星', class: 'D',
      color: '#eef6ff', radius: 1.5, tempK: 15000, luminosity: '0.001 ~ 0.01 L☉',
      mass: '约 0.6 M☉（≤1.4 M☉）', lifespan: '冷却需数十亿年以上',
      examples: '天狼星 B、南河三 B',
      desc: '类太阳恒星死亡后的核心残骸，地球大小却有太阳质量，靠电子简并压支撑，不再核聚变，缓慢冷却成黑矮星。',
      tags: ['致密星', '电子简并压', '恒星残骸']
    },
    {
      id: 'star-neutron', name: '中子星 / 脉冲星', en: 'Neutron Star / Pulsar', type: '致密星', class: 'NS',
      color: '#a8e6ff', radius: 1.3, tempK: 600000, luminosity: 'X 射线为主',
      mass: '1.4 ~ 2.1 M☉', lifespan: '冷却缓慢，可存在万亿年',
      examples: '蟹状星云脉冲星、PSR B1919+21',
      desc: '大质量恒星超新星爆发后坍缩形成，直径仅约 20 公里，密度高达每立方厘米数亿吨；高速自转并射出脉冲束即脉冲星。',
      tags: ['致密星', '中子简并压', '高速自转脉冲']
    },
    {
      id: 'star-blackhole', name: '黑洞', en: 'Black Hole', type: '致密星', class: 'BH',
      color: '#ff9f43', radius: 2.6, tempK: '事件视界内无可测温度',
      luminosity: '吸积盘可极亮 / 霍金辐射极弱',
      mass: '恒星黑洞 5~100 M☉；超大质量可达数十亿 M☉', lifespan: '蒸发时间极长',
      examples: '天鹅座 X-1、人马座 A*、M87*',
      desc: '引力强到光也无法逃逸的时空区域，边界称事件视界。周围吸积盘摩擦发光，可通过引力透镜和引力波间接观测。',
      tags: ['事件视界', '吸积盘', '引力透镜']
    },
    {
      id: 'star-brown', name: '褐矮星', en: 'Brown Dwarf', type: '次恒星', class: 'L/T/Y',
      color: '#c06b4a', radius: 2.0, tempK: 1300, luminosity: '极微弱',
      mass: '13 ~ 80 木星质量', lifespan: '缓慢冷却',
      examples: 'Teide 1、WISE 0855',
      desc: '质量不足以维持稳定氢核聚变的“失败恒星”，介于行星与恒星之间，部分可短暂进行氘聚变，外观偏暗红/棕。',
      tags: ['次恒星', '失败恒星', '氘聚变']
    },
    {
      id: 'star-wr', name: '沃尔夫-拉叶星', en: 'Wolf-Rayet Star', type: '特殊恒星', class: 'W',
      color: '#76a8ff', radius: 6.0, tempK: 60000, luminosity: '10万 ~ 数百万 L☉',
      mass: '20 ~ 200 M☉', lifespan: '仅数十万年',
      examples: 'WR 104、海山二（部分阶段）',
      desc: '大质量恒星强烈抛射外层形成炽热星风，表面温度极高，抛射气体富含氦、碳、氮等重元素，是宇宙重元素富集的重要来源。',
      tags: ['极端恒星风', '重元素来源', '超新星前身']
    },
    {
      id: 'star-pulsar-mag', name: '磁星', en: 'Magnetar', type: '致密星', class: 'Magnetar',
      color: '#7fe7ff', radius: 1.5, tempK: 1000000, luminosity: '高能 X/γ 射线',
      mass: '约 1.4 ~ 2 M☉', lifespan: '强磁场维持约万年量级',
      examples: 'SGR 1806-20、SGR 1935+2154',
      desc: '拥有宇宙最强磁场的中子星，磁感应强度可达 10¹⁴~10¹⁵ 高斯，星震时释放巨大高能辐射。',
      tags: ['中子星', '超强磁场', '高能爆发']
    },
    {
      id: 'star-cepheid', name: '造父变星', en: 'Cepheid Variable', type: '脉动变星', class: 'F/G 超巨星',
      color: '#ffe89a', radius: 5.2, tempK: 6000, luminosity: '1,000 ~ 30,000 L☉',
      mass: '4 ~ 20 M☉', lifespan: '不稳定带阶段数百万年',
      examples: '北极星、造父一',
      desc: '周期性膨胀收缩导致亮度规律变化，且“光变周期—光度”存在稳定关系，是测量河外星系距离的经典标准烛光。',
      tags: ['标准烛光', '周期光度关系', '测距']
    },
    {
      id: 'star-betelgeuse', name: '红超巨星（参宿四）', en: 'Red Supergiant', type: '超巨星', class: 'M I~II',
      color: '#ff4d2e', radius: 13, tempK: 3600, luminosity: '约 100,000 L☉',
      mass: '约 16 ~ 20 M☉', lifespan: '剩余寿命可能仅数万~百万年',
      examples: '参宿四、心宿二',
      desc: '体积巨大、表面温度较低，若放在太阳位置可吞没木星轨道；最终将发生 II 型超新星爆发。',
      tags: ['红超巨星', '体积巨大', '未来超新星']
    },
    {
      id: 'star-blue-super', name: '蓝特超巨星', en: 'Blue Hypergiant', type: '特超巨星', class: 'O/B',
      color: '#a8ccff', radius: 14, tempK: 25000, luminosity: '数百万 L☉',
      mass: '50 ~ 200 M☉', lifespan: '极短（数百万年）',
      examples: 'R136a1（已知质量最巨恒星之一）、海山二',
      desc: '宇宙中最明亮、最极端的恒星之一，质量与光度接近理论极限，强烈星风不断流失质量。',
      tags: ['特超巨星', '极端亮度', '恒星风极强']
    },
    {
      id: 'star-white-super', name: '白超巨星', en: 'White Supergiant', type: '超巨星', class: 'A',
      color: '#f2f7ff', radius: 9, tempK: 10000, luminosity: '10,000 ~ 100,000 L☉',
      mass: '10 ~ 30 M☉', lifespan: '约千万年',
      examples: '天津四、老人星（部分分类）',
      desc: '明亮且偏白的大质量超巨星，处于主序与红超巨星之间的过渡或特定演化阶段。',
      tags: ['白超巨星', '过渡阶段', '高光度']
    },
    {
      id: 'star-subdwarf', name: '蓝次矮星 / 热亚矮星', en: 'Hot Subdwarf', type: '演化星', class: 'sdB/O',
      color: '#8ab4ff', radius: 2.4, tempK: 25000, luminosity: '约 10 ~ 100 L☉',
      mass: '约 0.5 M☉ 核心', lifespan: '壳层氦燃烧阶段',
      examples: 'HD 149382',
      desc: '裸露氦核的热小恒星，常来源于双星相互作用剥离外层，是星团中紫外源与白矮星前身。',
      tags: ['热亚矮星', '剥离包层', '双星演化']
    }
  ];

  /* 星系与深空 */
  var GALAXY_DATA = [
    {
      id: 'gal-milkyway', name: '旋涡星系（银河系）', en: 'Spiral Galaxy', type: '星系',
      color: '#9ec5ff', position: [-90, 0, 0], radius: 32, kind: 'spiral',
      diameter: '约 10 万光年', stars: '1,000 ~ 4,000 亿颗', age: '约 136 亿年',
      desc: '具有明显旋臂与中央核球，富含气体尘埃，持续形成新恒星。银河系属于棒旋星系，太阳位于猎户臂。',
      tags: ['旋涡星系', '恒星形成活跃', '银河系同类']
    },
    {
      id: 'gal-andromeda', name: '棒旋星系（仙女座）', en: 'Barred Spiral', type: '星系',
      color: '#a8d8ff', position: [0, 10, 0], radius: 34, kind: 'barred',
      diameter: '约 22 万光年', stars: '约 1 万亿颗', age: '约 100 亿年',
      desc: '中央具有恒星棒状结构，旋臂从棒两端延展；仙女座星系是银河系最近的大型旋涡星系，正朝银河系靠近。',
      tags: ['棒旋星系', '中心棒', '本星系群']
    },
    {
      id: 'gal-elliptical', name: '椭圆星系', en: 'Elliptical Galaxy', type: '星系',
      color: '#ffdca8', position: [90, 4, 0], radius: 28, kind: 'elliptical',
      diameter: '数千 ~ 数十万光年', stars: '可达数万亿颗', age: '古老恒星为主',
      desc: '外形平滑椭圆，老年恒星占主导，气体较少，恒星形成大多停止，常位于星系团中心。',
      tags: ['椭圆星系', '老年恒星', '少气体']
    },
    {
      id: 'gal-lenticular', name: '透镜星系', en: 'Lenticular Galaxy', type: '星系',
      color: '#ffe2b8', position: [45, -8, 60], radius: 24, kind: 'lenticular',
      diameter: '数万光年', stars: '数百亿 ~ 千亿颗', age: '较成熟',
      desc: '介于旋涡与椭圆星系之间，有核球和盘但缺乏明显旋臂结构，气体含量较低。',
      tags: ['透镜星系', '过渡型', '盘无旋臂']
    },
    {
      id: 'gal-irregular', name: '不规则星系', en: 'Irregular Galaxy', type: '星系',
      color: '#a6ffd8', position: [-45, -10, 65], radius: 20, kind: 'irregular',
      diameter: '通常数万光年以下', stars: '相对较少但富含气体', age: '多为较年轻结构',
      desc: '没有规则对称结构，常受潮汐扰动或处于碰撞并合阶段，富含恒星形成区。',
      tags: ['不规则', '潮汐扰动', '年轻恒星']
    },
    {
      id: 'gal-cluster', name: '星系团（多星系系统）', en: 'Galaxy Cluster', type: '大尺度结构',
      color: '#d6c8ff', position: [0, -18, -90], radius: 38, kind: 'cluster',
      diameter: '数百万光年', stars: '包含数十至数千星系', age: '随宇宙演化',
      desc: '由引力束缚的大量星系与炽热星系际气体组成，是宇宙大尺度结构的基本节点之一。',
      tags: ['大尺度结构', '暗物质主导', '引力束缚']
    },
    {
      id: 'gal-nebula', name: '发射星云（恒星摇篮）', en: 'Emission Nebula', type: '星云',
      color: '#ff7ab8', position: [-90, 26, -30], radius: 18, kind: 'nebula',
      diameter: '数十至数百光年', stars: '正在孕育新恒星', age: '数百万 ~ 数千万年',
      desc: '受附近炽热恒星紫外辐射激发的电离气体云，常呈红/粉色，是恒星形成区。',
      tags: ['星云', '电离氢区', '恒星形成']
    },
    {
      id: 'gal-sn', name: '超新星遗迹', en: 'Supernova Remnant', type: '星云',
      color: '#7ee0ff', position: [90, 22, -35], radius: 20, kind: 'supernova',
      diameter: '数十光年', stars: '抛射物质 + 致密残骸', age: '数百年 ~ 数万年',
      desc: '大质量恒星爆发后向外膨胀的炽热气体壳层，合成并抛洒重元素，是宇宙化学演化的关键环节。',
      tags: ['超新星遗迹', '重元素播撒', '膨胀壳层']
    }
  ];

  /* ============================================================
   * 状态
   * ============================================================ */
  var currentMode = 'solar';
  var simDays = 0;
  var playing = true;
  var reverse = false;
  var speedDaysPerSec = 1;
  var selectedId = null;
  var followObject = null;
  var scaleMode = 'visual';
  var camDuration = 0.9;
  var simBaseDate = new Date(2024, 0, 1).getTime();

  var registry = {};
  var labelItems = [];
  var solarObjects = [];
  var starVisuals = [];
  var galaxyVisuals = [];
  var beltPoints = null;
  var kuiperPoints = null;
  var cometObj = null;

  function isDarkTheme() {
    return document.body.classList.contains('theme-dark');
  }

  /* ============================================================
   * 构建太阳系
   * ============================================================ */
  function getDistanceForMode(d) {
    if (d === 0) return 0;
    if (scaleMode === 'log') return 26 + Math.log10(d + 1) * 78;
    if (scaleMode === 'real') return d * 3.2;
    return d;
  }
  function getRadiusForMode(data, r) {
    if (scaleMode === 'real') {
      if (data.type === '恒星') return r * 1.2;
      if (data.type === '行星') return r * 0.28;
      if (data.type === '矮行星') return Math.max(0.35, r * 0.4);
      if (data.type === '卫星') return Math.max(0.18, r * 0.4);
      return r;
    }
    return r;
  }

  function clearGroup(group) {
    while (group.children.length) {
      var child = group.children[group.children.length - 1];
      group.remove(child);
      disposeObject(child);
    }
  }
  function disposeObject(obj) {
    obj.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
        else { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      }
    });
  }

  function buildSolarSystem() {
    clearGroup(rootSolar);
    registry = {};
    solarObjects = [];
    labelItems = labelItems.filter(function (x) { return x.mode !== 'solar'; });

    var sunData = null;
    for (var i = 0; i < SOLAR_DATA.length; i++) {
      if (SOLAR_DATA[i].id === 'sun') { sunData = SOLAR_DATA[i]; break; }
    }
    var sunTex = makePlanetTexture({ base: '#ffb81f', accent: '#ff6a00', bands: true, bandCount: 16, bandColors: ['#ffd54a', '#ff9a1f', '#ff6b00'] });
    var sunMesh = new THREE.Mesh(new THREE.SphereGeometry(18, 48, 32), new THREE.MeshBasicMaterial({ map: sunTex }));
    rootSolar.add(sunMesh);

    var glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,160,40,0.55)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glowSprite.scale.set(96, 96, 1);
    rootSolar.add(glowSprite);

    registry.sun = {
      data: sunData,
      mesh: sunMesh,
      orbitGroup: sunMesh,
      radius: 18,
      worldPosFn: function () { return new THREE.Vector3(0, 0, 0); },
      labelEl: null
    };
    addLabelItem(sunData, sunMesh, false, 'solar');

    var orbitsGroup = new THREE.Group();
    orbitsGroup.name = 'orbits';
    rootSolar.add(orbitsGroup);
    var moonsGroup = new THREE.Group();
    moonsGroup.name = 'moons';
    rootSolar.add(moonsGroup);
    var planetsGroup = new THREE.Group();
    planetsGroup.name = 'planets';
    rootSolar.add(planetsGroup);

    SOLAR_DATA.forEach(function (data) {
      if (data.id === 'sun' || data.type === '卫星') return;
      var dist = getDistanceForMode(data.distance);
      var rad = getRadiusForMode(data, data.radius);

      var orbitRing = createOrbitLine(dist, data.inclination || 0, data.color);
      if (orbitRing) orbitsGroup.add(orbitRing);

      var orbitGroup = new THREE.Group();
      orbitGroup.rotation.x = (data.inclination || 0) * DEG;
      var pivot = new THREE.Group();
      orbitGroup.add(pivot);
      planetsGroup.add(orbitGroup);

      var tex = makePlanetTexture(data.tex || { base: data.color, accent: '#ffffff', craters: 20 });
      var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.05 });
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(rad, 32, 24), mat);
      mesh.position.x = dist;
      pivot.add(mesh);

      if (data.ring) {
        var rInner = rad * (data.ring.inner / data.radius);
        var rOuter = rad * (data.ring.outer / data.radius);
        var ringTex = makeRingTexture(data.ring.color, data.ring.band);
        var ringGeo = new THREE.RingGeometry(rInner, rOuter, 64);
        var pos = ringGeo.attributes.position;
        var uv = ringGeo.attributes.uv;
        for (var k = 0; k < pos.count; k++) {
          var vx = pos.getX(k), vy = pos.getY(k);
          var r = Math.sqrt(vx * vx + vy * vy);
          uv.setXY(k, (r - rInner) / (rOuter - rInner), 0.5);
        }
        var ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
          map: ringTex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false
        }));
        ringMesh.rotation.x = Math.PI / 2;
        if (data.ring.vertical) ringMesh.rotation.z = 0.08;
        mesh.add(ringMesh);
      }

      var entry = {
        data: data,
        mesh: mesh,
        orbitGroup: orbitGroup,
        pivot: pivot,
        distance: dist,
        radius: rad,
        initialAngle: Math.random() * Math.PI * 2,
        worldPosFn: function () { var v = new THREE.Vector3(); mesh.getWorldPosition(v); return v; }
      };
      registry[data.id] = entry;
      solarObjects.push(entry);
      addLabelItem(data, mesh, false, 'solar');
    });

    SOLAR_DATA.forEach(function (data) {
      if (data.type !== '卫星') return;
      var parentEntry = registry[data.parent];
      if (!parentEntry) return;

      var mDist = data.distance;
      var mRad = Math.max(0.18, getRadiusForMode(data, data.radius) * 0.5);
      var mPivot = new THREE.Group();
      parentEntry.mesh.add(mPivot);

      var mTex = makePlanetTexture(data.tex || { base: data.color, accent: '#dddddd', craters: 30 });
      var mMesh = new THREE.Mesh(new THREE.SphereGeometry(mRad, 18, 14), new THREE.MeshStandardMaterial({ map: mTex, roughness: 0.85 }));
      mMesh.position.x = mDist;
      mPivot.add(mMesh);

      var mOrbit = new THREE.Mesh(
        new THREE.RingGeometry(mDist - 0.02, mDist + 0.02, 48),
        new THREE.MeshBasicMaterial({ color: 0x557799, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      );
      mOrbit.rotation.x = Math.PI / 2;
      parentEntry.mesh.add(mOrbit);

      var entry = {
        data: data,
        mesh: mMesh,
        orbitGroup: mPivot,
        pivot: mPivot,
        distance: mDist,
        radius: mRad,
        initialAngle: Math.random() * Math.PI * 2,
        isMoon: true,
        parentData: parentEntry.data,
        worldPosFn: function () { var v = new THREE.Vector3(); mMesh.getWorldPosition(v); return v; }
      };
      registry[data.id] = entry;
      solarObjects.push(entry);
      addLabelItem(data, mMesh, true, 'solar');
    });

    buildBelt(orbitsGroup);
    buildComet(orbitsGroup);
  }

  function createOrbitLine(radius, inclinationDeg, color) {
    if (radius <= 0) return null;
    var segments = 128;
    var pts = [];
    for (var i = 0; i <= segments; i++) {
      var a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    var geo = new THREE.BufferGeometry().setFromPoints(pts);
    var mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(color || '#88aacc'),
      transparent: true, opacity: 0.35
    });
    var line = new THREE.Line(geo, mat);
    line.rotation.x = (inclinationDeg || 0) * DEG;
    return line;
  }

  function buildBelt(parent) {
    var count = 1600;
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var r = getDistanceForMode(88) + (Math.random() - 0.5) * 14;
      var a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2.6;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    beltPoints = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xb8a98e, size: 0.55, transparent: true, opacity: 0.8, depthWrite: false
    }));
    beltPoints.name = 'asteroidBelt';
    parent.add(beltPoints);

    var kCount = 1800;
    var kPos = new Float32Array(kCount * 3);
    for (var j = 0; j < kCount; j++) {
      var kr = getDistanceForMode(290) + (Math.random() - 0.5) * 60;
      var ka = Math.random() * Math.PI * 2;
      kPos[j * 3] = Math.cos(ka) * kr;
      kPos[j * 3 + 1] = (Math.random() - 0.5) * 12;
      kPos[j * 3 + 2] = Math.sin(ka) * kr;
    }
    var kGeo = new THREE.BufferGeometry();
    kGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    kuiperPoints = new THREE.Points(kGeo, new THREE.PointsMaterial({
      color: 0x7f98b8, size: 0.7, transparent: true, opacity: 0.55, depthWrite: false
    }));
    kuiperPoints.name = 'kuiperBelt';
    parent.add(kuiperPoints);
  }

  function buildComet(parent) {
    var group = new THREE.Group();
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), new THREE.MeshBasicMaterial({ color: 0xbbeeff }));
    group.add(core);

    var tailCount = 320;
    var tailPos = new Float32Array(tailCount * 3);
    for (var i = 0; i < tailCount; i++) {
      var t = i / tailCount;
      var spread = 0.25 + t * 2.6;
      tailPos[i * 3] = t * 20 + (Math.random() - 0.5) * spread;
      tailPos[i * 3 + 1] = (Math.random() - 0.5) * spread;
      tailPos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    var tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
    var tail = new THREE.Points(tailGeo, new THREE.PointsMaterial({
      color: 0x88d8ff, size: 0.7, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    group.add(tail);

    var cometGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(220,250,255,1)', 'rgba(90,190,255,0.4)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    cometGlow.scale.set(7, 7, 1);
    group.add(cometGlow);
    parent.add(group);

    cometObj = {
      group: group, tail: tail,
      a: getDistanceForMode(150), e: 0.72, periodDays: 27510,
      data: {
        id: 'comet-halley', name: '哈雷彗星', en: 'Halley Comet', type: '彗星',
        color: '#9fe6ff', radius: 0.6,
        diameter: '核心约 15×8 km', mass: '约 2.2×10¹⁴ kg',
        temp: '随日距剧烈变化', satellites: '-',
        desc: '周期约 75~76 年的著名周期彗星，靠近太阳时冰物质升华形成巨大彗发与彗尾，下一次回归约在 2061 年。',
        tags: ['周期彗星', '彗尾', '75年周期']
      }
    };
    registry['comet-halley'] = {
      data: cometObj.data,
      mesh: group,
      orbitGroup: parent,
      radius: 2,
      worldPosFn: function () { var v = new THREE.Vector3(); group.getWorldPosition(v); return v; },
      labelEl: null
    };
    addLabelItem(cometObj.data, group, true, 'solar');
  }

  /* ============================================================
   * 恒星与星系场景
   * ============================================================ */
  function buildStarsScene() {
    clearGroup(rootStars);
    starVisuals = [];
    labelItems = labelItems.filter(function (x) { return x.mode !== 'stars'; });

    var count = STAR_DATA.length;
    var radius = 115;
    STAR_DATA.forEach(function (star, idx) {
      var angle = (idx / count) * Math.PI * 2;
      var group = new THREE.Group();
      group.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);

      var r = star.radius * 2.2;
      if (star.id === 'star-blackhole') {
        group.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 24, 18), new THREE.MeshBasicMaterial({ color: 0x000000 })));
        var disk = new THREE.Mesh(
          new THREE.RingGeometry(r * 1.05, r * 2.1, 64),
          new THREE.MeshBasicMaterial({ color: 0xff9f43, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        disk.rotation.x = Math.PI / 2.25;
        group.add(disk);
        var photonRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.12, 12, 48), new THREE.MeshBasicMaterial({ color: 0xffd080 }));
        photonRing.rotation.x = Math.PI / 2;
        group.add(photonRing);
      } else {
        var tex = makePlanetTexture({ base: star.color, accent: '#ffffff', bands: true, bandCount: 10, bandColors: [star.color, '#ffffff', star.color] });
        group.add(new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(star.color) })));
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeGlowTexture('rgba(255,255,255,0.95)', star.color),
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(r * 5.2, r * 5.2, 1);
        group.add(glow);

        if (star.id === 'star-neutron' || star.id === 'star-pulsar-mag') {
          var beamMat = new THREE.LineBasicMaterial({ color: 0xa8e6ff, transparent: true, opacity: 0.6 });
          var beam1 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, -r * 5, 0), new THREE.Vector3(0, r * 5, 0)
          ]), beamMat);
          var beam2 = beam1.clone();
          beam2.rotation.z = Math.PI / 2.4;
          group.add(beam1); group.add(beam2);
        }
        if (star.id === 'star-wr') {
          var jetMat = new THREE.LineBasicMaterial({ color: 0x76a8ff, transparent: true, opacity: 0.55 });
          for (var k = 0; k < 6; k++) {
            var ang = k * Math.PI / 3;
            var jg = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r),
              new THREE.Vector3(Math.cos(ang) * r * 3.2, 0, Math.sin(ang) * r * 3.2)
            ]);
            group.add(new THREE.Line(jg, jetMat));
          }
        }
      }

      rootStars.add(group);
      var entry = {
        data: star, mesh: group, orbitGroup: group, radius: r,
        worldPosFn: function () { var v = new THREE.Vector3(); group.getWorldPosition(v); return v; },
        starIdx: idx
      };
      registry[star.id] = entry;
      starVisuals.push({ entry: entry, group: group, star: star });
      addLabelItem(star, group, false, 'stars');
    });

    var nebCount = 500;
    var nPos = new Float32Array(nebCount * 3);
    var nCol = new Float32Array(nebCount * 3);
    for (var i = 0; i < nebCount; i++) {
      var nr = 120 + Math.random() * 220;
      var na = Math.random() * Math.PI * 2;
      nPos[i * 3] = Math.cos(na) * nr;
      nPos[i * 3 + 1] = (Math.random() - 0.5) * 120;
      nPos[i * 3 + 2] = Math.sin(na) * nr;
      var col = new THREE.Color(Math.random() > 0.5 ? 0x4466cc : 0xcc4466);
      nCol[i * 3] = col.r; nCol[i * 3 + 1] = col.g; nCol[i * 3 + 2] = col.b;
    }
    var nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute('position', new THREE.BufferAttribute(nPos, 3));
    nGeo.setAttribute('color', new THREE.BufferAttribute(nCol, 3));
    rootStars.add(new THREE.Points(nGeo, new THREE.PointsMaterial({
      size: 2.4, vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false
    })));
  }

  function buildGalaxiesScene() {
    clearGroup(rootGalaxies);
    galaxyVisuals = [];
    labelItems = labelItems.filter(function (x) { return x.mode !== 'galaxies'; });

    GALAXY_DATA.forEach(function (g) {
      var group = new THREE.Group();
      group.position.set(g.position[0], g.position[1], g.position[2]);

      var count = g.kind === 'cluster' ? 2200 : 1600;
      var positions = new Float32Array(count * 3);
      var colors = new Float32Array(count * 3);
      var baseColor = new THREE.Color(g.color);
      var white = new THREE.Color(0xffffff);

      for (var i = 0; i < count; i++) {
        var x = 0, y = 0, z = 0;
        if (g.kind === 'spiral' || g.kind === 'barred') {
          var arm = i % 3;
          var t = Math.pow(Math.random(), 0.65);
          var r = t * g.radius;
          var armAngle = arm * (Math.PI * 2 / 3) + r * 0.14;
          var spread = (1 - t * 0.55) * 7;
          x = Math.cos(armAngle) * r + (Math.random() - 0.5) * spread;
          z = Math.sin(armAngle) * r + (Math.random() - 0.5) * spread;
          y = (Math.random() - 0.5) * (g.kind === 'barred' ? 3 : 4) * (1 - t * 0.5);
          if (g.kind === 'barred' && r < g.radius * 0.28) {
            x = (Math.random() - 0.5) * g.radius * 0.55;
            z = (Math.random() - 0.5) * g.radius * 0.12;
            y = (Math.random() - 0.5) * 3;
          }
        } else if (g.kind === 'elliptical' || g.kind === 'lenticular') {
          var u = Math.random() * Math.PI * 2;
          var v = Math.acos(2 * Math.random() - 1);
          var rr = Math.pow(Math.random(), 0.55) * g.radius;
          var flat = g.kind === 'lenticular' ? 0.25 : 0.62;
          x = rr * Math.sin(v) * Math.cos(u);
          z = rr * Math.sin(v) * Math.sin(u);
          y = rr * Math.cos(v) * flat;
        } else if (g.kind === 'irregular') {
          x = (Math.random() - 0.5) * g.radius * 2.1;
          y = (Math.random() - 0.5) * g.radius * 0.85;
          z = (Math.random() - 0.5) * g.radius * 1.4;
          if (Math.random() > 0.72) x = Math.pow(Math.random(), 2) * g.radius * 1.7 * (Math.random() > 0.5 ? 1 : -1);
        } else if (g.kind === 'cluster') {
          var cIdx = Math.floor(Math.random() * 8);
          var ca = cIdx * Math.PI / 4;
          var cr = g.radius * (0.25 + Math.random() * 0.65);
          x = Math.cos(ca) * cr + (Math.random() - 0.5) * 8;
          y = (Math.random() - 0.5) * 14;
          z = Math.sin(ca) * cr + (Math.random() - 0.5) * 8;
        } else if (g.kind === 'nebula' || g.kind === 'supernova') {
          var pr = Math.pow(Math.random(), 0.7) * g.radius;
          var pa = Math.random() * Math.PI * 2;
          var pb = Math.acos(2 * Math.random() - 1);
          x = pr * Math.sin(pb) * Math.cos(pa);
          y = pr * Math.cos(pb) * 0.7;
          z = pr * Math.sin(pb) * Math.sin(pa);
          if (g.kind === 'supernova') {
            var shellR = g.radius * (0.72 + Math.random() * 0.3);
            x = shellR * Math.sin(pb) * Math.cos(pa);
            y = shellR * Math.cos(pb) * 0.78;
            z = shellR * Math.sin(pb) * Math.sin(pa);
          }
        }
        positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
        var mix = Math.random();
        var c = baseColor.clone().lerp(white, mix * 0.65);
        if (g.kind === 'nebula') c.lerp(new THREE.Color(0xff7ab8), Math.random() * 0.65);
        else if (g.kind === 'supernova') c.lerp(new THREE.Color(0x7ee0ff), Math.random() * 0.7);
        colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      }

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      var size = g.kind === 'nebula' || g.kind === 'supernova' ? 1.55 : 1.25;
      var points = new THREE.Points(geo, new THREE.PointsMaterial({
        size: size, vertexColors: true, transparent: true,
        opacity: g.kind === 'nebula' ? 0.72 : 0.88,
        blending: g.kind === 'nebula' || g.kind === 'supernova' ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false
      }));
      group.add(points);

      if (g.kind === 'spiral' || g.kind === 'barred' || g.kind === 'elliptical' || g.kind === 'lenticular') {
        var coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: makeGlowTexture('rgba(255,255,255,0.95)', g.color),
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        var s = g.kind === 'elliptical' ? 16 : 12;
        coreGlow.scale.set(s, s, 1);
        group.add(coreGlow);
      }

      rootGalaxies.add(group);
      var entry = {
        data: g, mesh: group, orbitGroup: group, radius: g.radius,
        worldPosFn: function () { var v = new THREE.Vector3(); group.getWorldPosition(v); return v; },
        kind: g.kind
      };
      registry[g.id] = entry;
      galaxyVisuals.push({ entry: entry, group: group, galaxy: g, points: points });
      addLabelItem(g, group, false, 'galaxies');
    });
  }

  /* ============================================================
   * 标签管理
   * ============================================================ */
  function addLabelItem(data, object3D, isMoon, mode) {
    var el = document.createElement('div');
    el.className = 'ss-label' + (isMoon ? ' moon' : '');
    el.textContent = data.name;
    el.dataset.id = data.id;
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      selectObject(data.id, true);
    });
    labelsEl.appendChild(el);
    labelItems.push({
      data: data,
      object: object3D,
      el: el,
      isMoon: !!isMoon,
      mode: mode || currentMode
    });
  }

  /* ============================================================
   * 对象选择 & 信息面板 & 平滑聚焦
   * ============================================================ */
  var infoTitleEl = $('ssInfoTitle');
  var infoBodyEl = $('ssInfoBody');

  function selectObject(id, focus) {
    var entry = registry[id];
    if (!entry) return;
    selectedId = id;

    var items = document.querySelectorAll('.ss-obj-item');
    Array.prototype.forEach.call(items, function (it) {
      it.classList.toggle('selected', it.dataset.id === id);
    });
    var labels = labelsEl.querySelectorAll('.ss-label');
    Array.prototype.forEach.call(labels, function (l) {
      l.classList.toggle('selected', l.dataset.id === id);
    });

    renderInfo(entry.data);

    if (focus) {
      focusOnEntry(entry);
    }
  }

  function renderInfo(data) {
    infoTitleEl.textContent = data.name + ' · ' + (data.en || '');
    var rows = [];
    if (data.type) rows.push({ k: '类型', v: data.type });
    if (data.class) rows.push({ k: '光谱类型', v: data.class });
    if (data.tempK) rows.push({ k: '表面温度', v: Number(data.tempK).toLocaleString() + ' K' });
    else if (data.temp) rows.push({ k: '温度', v: data.temp });
    if (data.diameter) rows.push({ k: '直径', v: data.diameter });
    if (data.mass) rows.push({ k: '质量', v: data.mass });
    if (data.luminosity) rows.push({ k: '光度', v: data.luminosity });
    if (data.orbitDays) rows.push({ k: '公转周期', v: data.orbitDays + ' 地球日' });
    if (data.rotationDays) rows.push({ k: '自转周期', v: data.rotationDays + ' 地球日' });
    if (data.satellites && data.satellites !== '-') rows.push({ k: '卫星', v: data.satellites });
    if (data.lifespan) rows.push({ k: '寿命 / 阶段', v: data.lifespan });
    if (data.examples) rows.push({ k: '代表天体', v: data.examples });
    if (data.stars) rows.push({ k: '恒星数量', v: data.stars });
    if (data.age) rows.push({ k: '年龄 / 演化', v: data.age });

    var html = '<div class="ss-info-grid">';
    rows.forEach(function (r) {
      html += '<div class="ss-info-kv"><span class="ss-info-k">' + escapeHtml(r.k) + '</span>' +
        '<span class="ss-info-v">' + escapeHtml(r.v) + '</span></div>';
    });
    html += '</div>';
    if (data.desc) html += '<div class="ss-info-desc">' + escapeHtml(data.desc) + '</div>';
    if (data.tags && data.tags.length) {
      html += '<div class="ss-info-tags">';
      data.tags.forEach(function (tag) { html += '<span class="ss-info-tag">' + escapeHtml(tag) + '</span>'; });
      html += '</div>';
    }
    infoBodyEl.innerHTML = html;
  }

  function focusOnEntry(entry) {
    var pos = entry.worldPosFn();
    var dist = 12;
    if (entry.radius) dist = Math.max(4.5, entry.radius * 5.5);
    else if (entry.data && entry.data.radius) dist = Math.max(6, entry.data.radius * 5.5);
    if (entry.data && entry.data.type === '星系') dist = 110;
    if (entry.data && entry.data.type === '矮行星') dist = Math.max(4, dist * 0.8);
    if (entry.isMoon) dist = Math.max(3, dist * 0.9);

    var offset = camera.position.clone().sub(controls.target);
    if (offset.length() < 0.01) offset.set(0, 8, 16);
    offset.normalize().multiplyScalar(dist);
    offset.y = Math.max(offset.y * 0.45, dist * 0.22);
    var targetPos = pos.clone().add(offset);

    flyCamera(targetPos, pos, camDuration);
    followObject = { entry: entry };
  }

  function setViewPreset(view) {
    if (view === 'free') {
      followObject = null;
      Array.prototype.forEach.call($('ssViewGrid').children, function (b) {
        b.classList.toggle('active', b.dataset.view === view);
      });
      toast('已切换为自由视角');
      return;
    }
    followObject = null;
    if (view === 'overview') {
      flyCamera(new THREE.Vector3(0, 260, 380), new THREE.Vector3(0, 0, 0), camDuration);
    } else if (view === 'side') {
      flyCamera(new THREE.Vector3(420, 40, 120), new THREE.Vector3(0, 0, 0), camDuration);
    } else if (view === 'inner') {
      flyCamera(new THREE.Vector3(0, 90, 130), new THREE.Vector3(0, 0, 0), camDuration);
    } else if (view === 'earth' && registry.earth) {
      selectObject('earth', true);
      return;
    } else if (view === 'jupiter' && registry.jupiter) {
      selectObject('jupiter', true);
      return;
    } else if (view === 'saturn' && registry.saturn) {
      selectObject('saturn', true);
      return;
    } else if (view === 'selected') {
      if (selectedId && registry[selectedId]) selectObject(selectedId, true);
      else toast('请先点击选择一个天体');
      return;
    }
    Array.prototype.forEach.call($('ssViewGrid').children, function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
  }

  function resetViewForMode() {
    followObject = null;
    if (currentMode === 'solar') {
      flyCamera(new THREE.Vector3(0, 220, 340), new THREE.Vector3(0, 0, 0), camDuration);
      controls.maxDistance = 3500;
    } else if (currentMode === 'stars') {
      flyCamera(new THREE.Vector3(0, 170, 230), new THREE.Vector3(0, 0, 0), camDuration);
      controls.maxDistance = 1200;
    } else {
      flyCamera(new THREE.Vector3(0, 130, 230), new THREE.Vector3(0, 0, 0), camDuration);
      controls.maxDistance = 1500;
    }
  }

  /* ============================================================
   * 目录列表
   * ============================================================ */
  var listEl = $('ssObjectList');
  var listSearchEl = $('ssListSearch');
  var currentListFilter = '';

  function buildObjectList() {
    var dataArr = [];
    if (currentMode === 'solar') {
      dataArr = SOLAR_DATA.slice();
      if (cometObj) dataArr.push(cometObj.data);
    } else if (currentMode === 'stars') {
      dataArr = STAR_DATA.slice();
    } else {
      dataArr = GALAXY_DATA.slice();
    }

    var filtered = dataArr.filter(function (d) {
      if (!currentListFilter) return true;
      var q = currentListFilter.toLowerCase();
      return (d.name + ' ' + (d.en || '') + ' ' + (d.type || '') + ' ' + (d.class || '')).toLowerCase().indexOf(q) !== -1;
    });

    $('ssObjectCount').textContent = filtered.length;

    if (!filtered.length) {
      listEl.innerHTML = '<div style="padding:10px;text-align:center;font-size:.74rem;color:var(--theme-text-faint)">没有匹配的天体</div>';
      return;
    }

    var html = '';
    filtered.forEach(function (d) {
      html += '<div class="ss-obj-item' + (d.id === selectedId ? ' selected' : '') +
        '" data-id="' + d.id + '">' +
        '<span class="ss-obj-dot" style="background:' + d.color + '"></span>' +
        '<span>' + escapeHtml(d.name) + '</span>' +
        '<span class="ss-obj-type">' + escapeHtml(d.type || '') + '</span>' +
        '</div>';
    });
    listEl.innerHTML = html;
  }

  listEl.addEventListener('click', function (e) {
    var item = e.target.closest('.ss-obj-item');
    if (!item) return;
    selectObject(item.dataset.id, true);
  });

  listSearchEl.addEventListener('input', function () {
    currentListFilter = listSearchEl.value.trim();
    buildObjectList();
  });

  /* ============================================================
   * 模式切换
   * ============================================================ */
  $('ssModeGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ss-mode');
    if (!btn) return;
    switchMode(btn.dataset.mode);
  });

  function switchMode(mode) {
    currentMode = mode;
    selectedId = null;
    followObject = null;

    var btns = $('ssModeGrid').querySelectorAll('.ss-mode');
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    rootSolar.visible = (mode === 'solar');
    rootStars.visible = (mode === 'stars');
    rootGalaxies.visible = (mode === 'galaxies');
    $('ssTimeSection').style.display = (mode === 'solar') ? '' : 'none';

    labelItems.forEach(function (item) {
      item.el.style.display = (item.mode === mode) ? '' : 'none';
    });

    registry = {};
    if (mode === 'solar') buildSolarSystem();
    else if (mode === 'stars') buildStarsScene();
    else buildGalaxiesScene();

    selectedId = null;
    buildObjectList();
    resetViewForMode();
    updateStats();
    toast('已切换到「' + (mode === 'solar' ? '太阳系' : (mode === 'stars' ? '恒星演化' : '星系深空')) + '」模式');
  }

  /* ============================================================
   * 显示开关与时间控制
   * ============================================================ */
  $('ssShowOrbits').addEventListener('change', function () {
    var g = rootSolar.getObjectByName('orbits');
    if (g) g.visible = this.checked;
  });
  $('ssShowLabels').addEventListener('change', function () {
    labelsEl.style.display = this.checked ? '' : 'none';
  });
  $('ssShowStars').addEventListener('change', function () {
    starfieldGroup.visible = this.checked;
  });
  $('ssShowBelt').addEventListener('change', function () {
    var g = rootSolar.getObjectByName('orbits');
    if (g) {
      var belt = g.getObjectByName('asteroidBelt');
      var kuiper = g.getObjectByName('kuiperBelt');
      if (belt) belt.visible = this.checked;
      if (kuiper) kuiper.visible = this.checked;
    }
  });
  $('ssShowMoons').addEventListener('change', function () {
    var g = rootSolar.getObjectByName('moons');
    if (g) g.visible = this.checked;
    var checked = this.checked;
    labelItems.forEach(function (item) {
      if (item.isMoon && currentMode === 'solar') item.el.style.display = checked ? '' : 'none';
    });
  });
  $('ssShowComet').addEventListener('change', function () {
    if (cometObj) cometObj.group.visible = this.checked;
  });

  $('ssScaleMode').addEventListener('change', function () {
    scaleMode = this.value;
    if (currentMode === 'solar') {
      buildSolarSystem();
      buildObjectList();
      resetViewForMode();
      toast('已切换比例模式，重建太阳系');
    }
  });

  $('ssPlay').addEventListener('click', function () {
    playing = !playing;
    this.textContent = playing ? '⏸️ 暂停' : '▶️ 播放';
  });
  $('ssReverse').addEventListener('click', function () {
    reverse = !reverse;
    this.textContent = reverse ? '➡️ 正向' : '↩️ 反转';
  });
  $('ssSpeed').addEventListener('input', function () {
    var v = parseInt(this.value, 10) / 100;
    speedDaysPerSec = Math.pow(10, v * 4.3 - 1);
    var label;
    if (speedDaysPerSec < 1) label = speedDaysPerSec.toFixed(2) + 'x';
    else if (speedDaysPerSec < 100) label = speedDaysPerSec.toFixed(1) + 'x';
    else label = Math.round(speedDaysPerSec) + 'x';
    $('ssSpeedVal').textContent = label;
  });
  $('ssSpeed').dispatchEvent(new Event('input'));

  $('ssCamDuration').addEventListener('input', function () {
    camDuration = parseFloat(this.value) || 0.9;
    $('ssCamDurationVal').textContent = camDuration.toFixed(1) + 's';
  });

  $('ssViewGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ss-view');
    if (!btn) return;
    Array.prototype.forEach.call($('ssViewGrid').children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    setViewPreset(btn.dataset.view);
  });

  /* ============================================================
   * 点击拾取
   * ============================================================ */
  var raycaster = new THREE.Raycaster();
  var mouseNDC = new THREE.Vector2();
  var mouseDownPos = null;

  renderer.domElement.addEventListener('pointerdown', function (e) {
    mouseDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', function (e) {
    if (!mouseDownPos) return;
    var dx = e.clientX - mouseDownPos.x;
    var dy = e.clientY - mouseDownPos.y;
    mouseDownPos = null;
    if (dx * dx + dy * dy > 36) return;

    var rect = renderer.domElement.getBoundingClientRect();
    mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);

    var activeRoot = currentMode === 'solar' ? rootSolar : (currentMode === 'stars' ? rootStars : rootGalaxies);
    var intersects = raycaster.intersectObjects(activeRoot.children, true);

    for (var i = 0; i < intersects.length; i++) {
      var found = findRegisteredByObject(intersects[i].object);
      if (found) {
        selectObject(found.id, true);
        return;
      }
    }
  });

  function findRegisteredByObject(obj) {
    var keys = Object.keys(registry);
    for (var i = 0; i < keys.length; i++) {
      var entry = registry[keys[i]];
      if (!entry || !entry.mesh) continue;
      var match = false;
      if (entry.mesh === obj) match = true;
      else {
        var cur = obj;
        while (cur) {
          if (cur === entry.mesh) { match = true; break; }
          cur = cur.parent;
        }
      }
      if (match) return { id: keys[i], entry: entry };
    }
    return null;
  }

  /* ============================================================
   * 农历与节气历法
   * ============================================================ */
  function getLunarInfoForDate(d) {
    var out = { dateStr: '', lunar: '', ganzhi: '', jieqi: '', zodiac: '' };
    var y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    out.dateStr = y + '-' + pad2(m) + '-' + pad2(day);

    try {
      if (window.Solar && typeof window.Solar.fromYmd === 'function') {
        var solar = window.Solar.fromYmd(y, m, day);
        if (solar && typeof solar.getLunar === 'function') {
          var lunar = solar.getLunar();
          out.lunar = (lunar.getYearInChinese ? lunar.getYearInChinese() : '') + '年' +
            (lunar.getMonthInChinese ? lunar.getMonthInChinese() : '') + '月' +
            (lunar.getDayInChinese ? lunar.getDayInChinese() : '');
          out.ganzhi = (lunar.getGanZhi ? lunar.getGanZhi() : '') + '年';
          out.zodiac = (lunar.getYearShengXiao ? lunar.getYearShengXiao() : '');
          var jq = lunar.getJieQi ? lunar.getJieQi() : '';
          out.jieqi = jq || '无当日节气';
          return out;
        }
      }
    } catch (e) {}

    try {
      if (window.Lunar && typeof window.Lunar.fromDate === 'function') {
        var lunar2 = window.Lunar.fromDate(d);
        out.lunar = (lunar2.getYearInChinese ? lunar2.getYearInChinese() : '') + '年' +
          (lunar2.getMonthInChinese ? lunar2.getMonthInChinese() : '') + '月' +
          (lunar2.getDayInChinese ? lunar2.getDayInChinese() : '');
        out.ganzhi = (lunar2.getGanZhi ? lunar2.getGanZhi() : '') + '年';
        out.zodiac = (lunar2.getYearShengXiao ? lunar2.getYearShengXiao() : '');
        out.jieqi = (lunar2.getJieQi ? lunar2.getJieQi() : '') || '无当日节气';
        return out;
      }
    } catch (e) {}

    out.lunar = '农历模块未加载';
    out.ganzhi = '—';
    out.jieqi = '—';
    out.zodiac = '—';
    return out;
  }

  function updateCalendarUI() {
    var ms = simBaseDate + Math.floor(simDays) * 86400000;
    var d = new Date(ms);
    var info = getLunarInfoForDate(d);
    $('ssCalDate').textContent = info.dateStr;
    $('ssCalLunar').textContent = info.lunar;
    $('ssCalGanzhi').textContent = info.ganzhi;
    $('ssCalJieqi').textContent = info.jieqi;
    $('ssCalZodiac').textContent = info.zodiac;
  }

  /* ============================================================
   * 动画循环
   * ============================================================ */
  var clock = new THREE.Clock();
  var tmpVec = new THREE.Vector3();
  var statsTimer = 0;
  var calendarTimer = 0;

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.1);

    if (currentMode === 'solar') {
      if (playing) simDays += dt * speedDaysPerSec * (reverse ? -1 : 1);

      for (var i = 0; i < solarObjects.length; i++) {
        var obj = solarObjects[i];
        var d = obj.data;
        var angle;
        if (d.orbitDays) {
          angle = obj.initialAngle + (simDays / Math.abs(d.orbitDays)) * Math.PI * 2 * (d.orbitDays < 0 ? -1 : 1);
        } else angle = obj.initialAngle;

        if (obj.isMoon) {
          obj.mesh.position.x = obj.distance;
          obj.mesh.position.z = 0;
          obj.pivot.rotation.y = angle;
        } else {
          obj.pivot.rotation.y = angle;
        }

        if (d.rotationDays) {
          var rotSpeed = (dt * 0.6) / Math.max(0.05, Math.abs(d.rotationDays));
          obj.mesh.rotation.y += rotSpeed * (d.rotationDays < 0 ? -1 : 1);
        }
      }

      if (registry.sun && registry.sun.mesh) registry.sun.mesh.rotation.y += dt * 0.08;

      if (cometObj && cometObj.group.visible) {
        var c = cometObj;
        var theta = (simDays / c.periodDays) * Math.PI * 2 + 0.8;
        var r = c.a * (1 - c.e * c.e) / (1 + c.e * Math.cos(theta));
        var cx = Math.cos(theta) * r;
        var cz = Math.sin(theta) * r;
        c.group.position.set(cx, 0, cz);
        c.group.rotation.set(0, Math.atan2(-cz, -cx), 0);
      }

      if (beltPoints) beltPoints.rotation.y += dt * 0.02;
      if (kuiperPoints) kuiperPoints.rotation.y += dt * 0.005;
    }

    if (currentMode === 'stars') {
      for (var s = 0; s < starVisuals.length; s++) {
        var sv = starVisuals[s];
        if (sv.star.id === 'star-neutron' || sv.star.id === 'star-pulsar-mag') {
          sv.group.rotation.y += dt * 8;
          sv.group.rotation.x += dt * 1.5;
        } else if (sv.star.id === 'star-blackhole') {
          sv.group.rotation.y += dt * 0.6;
        } else {
          sv.group.rotation.y += dt * 0.25;
        }
      }
    }

    if (currentMode === 'galaxies') {
      for (var g = 0; g < galaxyVisuals.length; g++) {
        var gv = galaxyVisuals[g];
        if (gv.galaxy.kind === 'spiral' || gv.galaxy.kind === 'barred') gv.points.rotation.y += dt * 0.12;
        else if (gv.galaxy.kind === 'irregular') {
          gv.points.rotation.y += dt * 0.06;
          gv.points.rotation.z += dt * 0.02;
        } else if (gv.galaxy.kind === 'nebula' || gv.galaxy.kind === 'supernova') {
          gv.points.rotation.y += dt * 0.05;
        }
      }
    }

    if (followObject && followObject.entry) {
      var pos = followObject.entry.worldPosFn();
      var delta = pos.clone().sub(controls.target);
      controls.target.copy(pos);
      camera.position.add(delta);
    }

    controls.update();
    updateLabels();

    statsTimer += dt;
    if (statsTimer > 0.5) {
      statsTimer = 0;
      updateStats();
    }

    if (currentMode === 'solar') {
      calendarTimer += dt;
      if (calendarTimer > 0.4) {
        calendarTimer = 0;
        updateCalendarUI();
      }
    }

    renderer.render(scene, camera);
  }

  function updateLabels() {
    if (!labelsEl || labelsEl.style.display === 'none') return;
    var w = canvasWrap.clientWidth;
    var h = canvasWrap.clientHeight;
    var camPos = camera.position;

    for (var i = 0; i < labelItems.length; i++) {
      var item = labelItems[i];
      if (item.mode !== currentMode) continue;
      if (item.isMoon && !$('ssShowMoons').checked) continue;

      item.object.getWorldPosition(tmpVec);
      var dist = tmpVec.distanceTo(camPos);

      var maxDist = (currentMode === 'solar') ? 2000 : 1000;
      if (item.isMoon && dist > 260) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }
      if (dist > maxDist) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      tmpVec.project(camera);
      var x = (tmpVec.x * 0.5 + 0.5) * w;
      var y = (-tmpVec.y * 0.5 + 0.5) * h;

      if (tmpVec.z > 1 || x < -40 || x > w + 40 || y < -20 || y > h + 20) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      item.el.style.transform = 'translate(' + x + 'px,' + (y - 8) + 'px) translate(-50%, -100%)';
      item.el.style.opacity = '1';
      item.el.style.pointerEvents = 'auto';
    }
  }

  function updateStats() {
    var count = 0;
    if (currentMode === 'solar') {
      count = solarObjects.length + (cometObj ? 1 : 0) + 1;
      var days = Math.abs(simDays);
      $('ssTimeBadge').textContent = '地球时间：' + (days < 1000 ? days.toFixed(1) : Math.round(days).toLocaleString()) + ' 天';
      $('ssTimeBadge').style.display = '';
    } else {
      count = currentMode === 'stars' ? STAR_DATA.length : GALAXY_DATA.length;
      $('ssTimeBadge').style.display = 'none';
    }
    $('ssStats').textContent = '模式：' +
      (currentMode === 'solar' ? '太阳系' : (currentMode === 'stars' ? '恒星演化' : '星系深空')) +
      ' · 天体 ' + count;
  }

  /* ============================================================
   * 截图与独立 HTML 导出
   * ============================================================ */
  function captureSceneCanvas(scale, bgMode) {
    scale = scale || 2;
    renderer.render(scene, camera);
    var w = canvasWrap.clientWidth;
    var h = canvasWrap.clientHeight;
    var out = document.createElement('canvas');
    out.width = Math.round(w * scale);
    out.height = Math.round(h * scale);
    var ctx = out.getContext('2d');

    if (bgMode === 'transparent') {
      ctx.clearRect(0, 0, out.width, out.height);
    } else if (bgMode === 'black') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, out.width, out.height);
    } else {
      ctx.fillStyle = isDarkTheme() ? '#03040a' : '#03040a';
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
    return out;
  }

  $('ssScreenshot').addEventListener('click', function () {
    var scale = parseInt($('ssPngScale').value, 10) || 2;
    var bgMode = $('ssPngBg').value || 'scene';
    var canvas = captureSceneCanvas(scale, bgMode);
    canvas.toBlob(function (blob) {
      if (!blob) { toast('截图失败'); return; }
      downloadFile(blob, 'universe-' + currentMode + '-' + Date.now() + '.png', 'image/png');
      toast('已保存 PNG (' + scale + '×)');
    }, 'image/png');
  });

  $('ssDownloadHtml').addEventListener('click', function () {
    var canvas = captureSceneCanvas(2, 'scene');
    var pngUrl = canvas.toDataURL('image/png');
    var selectedData = selectedId && registry[selectedId] ? registry[selectedId].data : null;
    var calInfo = getLunarInfoForDate(new Date(simBaseDate + Math.floor(simDays) * 86400000));

    var detailHtml = '';
    if (selectedData) {
      detailHtml += '<h2>' + escapeHtml(selectedData.name) + '（' + escapeHtml(selectedData.en || '') + '）</h2>';
      detailHtml += '<p>' + escapeHtml(selectedData.desc || '') + '</p>';
      detailHtml += '<ul>';
      ['type', 'class', 'temp', 'tempK', 'diameter', 'mass', 'luminosity', 'orbitDays', 'rotationDays', 'lifespan', 'examples'].forEach(function (k) {
        if (selectedData[k] !== undefined && selectedData[k] !== '') {
          detailHtml += '<li><b>' + k + '</b>: ' + escapeHtml(selectedData[k]) + '</li>';
        }
      });
      detailHtml += '</ul>';
    }

    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<title>宇宙探索报告 - ' + escapeHtml(currentMode) + '</title>\n' +
      '<style>\n' +
      'body{margin:0;background:#060913;color:#e8eefc;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;}\n' +
      '.wrap{max-width:1050px;margin:0 auto;}\n' +
      'h1{font-size:1.35rem;margin:0 0 8px;}\n' +
      '.meta{font-size:.82rem;opacity:.72;margin-bottom:16px;}\n' +
      '.img-box{border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.15);background:#03040a;}\n' +
      'img{display:block;width:100%;height:auto;}\n' +
      '.card{margin-top:18px;padding:16px 18px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);}\n' +
      'h2{margin:0 0 8px;font-size:1.1rem;color:#ffd166;}\n' +
      'ul{padding-left:18px;line-height:1.75;font-size:.86rem;}\n' +
      '.cal{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin-top:12px;font-size:.8rem;}\n' +
      '.cal div{padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.05);}\n' +
      '.cal b{display:block;font-size:.68rem;opacity:.6;margin-bottom:2px;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>🌌 宇宙探索报告 · ' + escapeHtml(currentMode) + '</h1>\n' +
      '<div class="meta">模拟天数：' + Math.round(Math.abs(simDays)) + ' 天 · 导出时间：' + new Date().toLocaleString() + '</div>\n' +
      '<div class="img-box"><img src="' + pngUrl + '" alt="Universe"></div>\n' +
      '<div class="cal">' +
      '<div><b>公历</b>' + escapeHtml(calInfo.dateStr) + '</div>' +
      '<div><b>农历</b>' + escapeHtml(calInfo.lunar) + '</div>' +
      '<div><b>干支</b>' + escapeHtml(calInfo.ganzhi) + '</div>' +
      '<div><b>节气</b>' + escapeHtml(calInfo.jieqi) + '</div>' +
      '<div><b>生肖</b>' + escapeHtml(calInfo.zodiac) + '</div>' +
      '</div>\n' +
      (detailHtml ? '<div class="card">' + detailHtml + '</div>\n' : '') +
      '</div>\n</body>\n</html>';

    downloadFile(html, 'universe-report-' + Date.now() + '.html', 'text/html;charset=utf-8');
    toast('已下载独立 HTML 报告');
  });

  $('ssRandomStar').addEventListener('click', function () {
    if (currentMode !== 'stars') switchMode('stars');
    var pick = STAR_DATA[Math.floor(Math.random() * STAR_DATA.length)];
    selectObject(pick.id, true);
    toast('随机聚焦：' + pick.name);
  });

  $('ssHideUI').addEventListener('click', function () {
    document.querySelector('.ss-wrap').classList.add('ui-hidden');
    $('ssShowUI').hidden = false;
    onResize();
  });
  $('ssShowUI').addEventListener('click', function () {
    document.querySelector('.ss-wrap').classList.remove('ui-hidden');
    this.hidden = true;
    onResize();
  });
  $('ssInfoClose').addEventListener('click', function () {
    $('ssInfo').style.display = 'none';
  });

  /* ============================================================
   * 尺寸响应
   * ============================================================ */
  function onResize() {
    var w = canvasWrap.clientWidth;
    var h = canvasWrap.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.key === ' ') {
      e.preventDefault();
      if (currentMode === 'solar') $('ssPlay').click();
    } else if (e.key === 'r' || e.key === 'R') {
      resetViewForMode();
    } else if (e.key === 'h' || e.key === 'H') {
      if (document.querySelector('.ss-wrap').classList.contains('ui-hidden')) $('ssShowUI').click();
      else $('ssHideUI').click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildSolarSystem();
  buildStarsScene();
  buildGalaxiesScene();
  rootStars.visible = false;
  rootGalaxies.visible = false;
  buildObjectList();
  resetViewForMode();
  updateStats();
  updateCalendarUI();
  animate();

  setTimeout(function () {
    if (registry.sun) selectObject('sun', false);
  }, 100);
})();
/* js/model-viewer.js —— 三维模型查看器（升级版：GSAP 平滑视角 + 快照 + ZIP 报告 + 顶点显示） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('mdl-toast');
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
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* ============================================================
   * 库检查
   * ============================================================ */
  var wrapEl = $('mdl-canvas-wrap');
  if (typeof window.THREE === 'undefined') {
    wrapEl.innerHTML = '<div style="color:#fff;padding:40px;text-align:center;">⚠️ three.min.js 未加载，请检查 js/libs/three.min.js</div>';
    return;
  }
  if (typeof window.THREE.OrbitControls === 'undefined') {
    wrapEl.innerHTML = '<div style="color:#fff;padding:40px;text-align:center;">⚠️ OrbitControls.js 未加载，请检查 js/libs/OrbitControls.js</div>';
    return;
  }

  var THREE = window.THREE;
  var DEG = Math.PI / 180;

  /* ============================================================
   * 渲染器 / 场景 / 相机 / 控制器
   * ============================================================ */
  var renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(wrapEl.clientWidth, wrapEl.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  wrapEl.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060913);

  var camera = new THREE.PerspectiveCamera(45, wrapEl.clientWidth / wrapEl.clientHeight, 0.05, 5000);
  camera.position.set(12, 9, 14);

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.85;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.8;
  controls.minDistance = 0.5;
  controls.maxDistance = 400;
  controls.target.set(0, 0, 0);

  /* ============================================================
   * 灯光系统
   * ============================================================ */
  var ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  var hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.45);
  scene.add(hemiLight);

  var keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(12, 18, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 120;
  keyLight.shadow.camera.left = -24;
  keyLight.shadow.camera.right = 24;
  keyLight.shadow.camera.top = 24;
  keyLight.shadow.camera.bottom = -24;
  scene.add(keyLight);

  var fillLight = new THREE.DirectionalLight(0xbcd4ff, 0.55);
  fillLight.position.set(-14, 8, -10);
  scene.add(fillLight);

  /* ============================================================
   * 辅助对象：网格 / 坐标轴 / 阴影地面 / 包围盒
   * ============================================================ */
  var gridHelper = new THREE.GridHelper(30, 30, 0x4b5563, 0x1f2937);
  gridHelper.position.y = -5;
  scene.add(gridHelper);

  var axesHelper = new THREE.AxesHelper(8);
  axesHelper.visible = false;
  scene.add(axesHelper);

  var shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ opacity: 0.32 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -5;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  var boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0xf59e0b);
  boxHelper.visible = false;
  scene.add(boxHelper);

  /* 根容器 */
  var modelRoot = new THREE.Group();
  scene.add(modelRoot);

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    demo: 'knot',
    modelName: '环面结（内置示例）',
    fileType: 'demo',
    currentModelObj: null,
    rawFile: null,
    mode: 'solid',
    autoRotate: true,
    rotateSpeed: 1.0,
    camDuration: 0.9,
    showVertices: false,
    normalizeModel: true,
    doubleSide: false,
    shadows: true,
    showGrid: true,
    showAxes: false,
    showBBox: false,
    color: '#5b9bd5',
    metalness: 0.35,
    roughness: 0.45,
    opacity: 1.0,
    emissive: '#000000',
    wireColor: '#1f2937',
    wireOpacity: 0.7,
    lightPreset: 'studio',
    bgPreset: 'space',
    bgColor: '#1e293b',
    ambient: 0.65,
    keyLight: 1.1,
    fillLight: 0.55,
    scale: 1.0,
    yOffset: 0.0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    flippedNormals: false,
    // 统计
    vertices: 0,
    triangles: 0,
    hasUV: false,
    hasNormals: false,
    hasVertexColors: false,
    bboxSize: { x: 0, y: 0, z: 0 },
    meshes: [],
    rawGeometries: []
  };

  /* 相机飞行补间状态 */
  var camAnimating = false;

  /* 打断相机动画：用户拖拽/滚轮接管 */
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
        x: toPos.x,
        y: toPos.y,
        z: toPos.z,
        duration: duration,
        ease: 'power2.inOut',
        onUpdate: function () {
          if (camAnimating) controls.update();
        },
        onComplete: finish
      });
      window.gsap.to(controls.target, {
        x: toTarget.x,
        y: toTarget.y,
        z: toTarget.z,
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
   * 渐变背景
   * ============================================================ */
  function makeGradientBackground(topHex, bottomHex) {
    var c = document.createElement('canvas');
    c.width = 2;
    c.height = 256;
    var ctx = c.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  /* ============================================================
   * 清理模型与覆盖物
   * ============================================================ */
  function disposeObject(obj) {
    obj.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
        else o.material.dispose();
      }
    });
  }

  function clearModel() {
    while (modelRoot.children.length) {
      var ch = modelRoot.children[modelRoot.children.length - 1];
      modelRoot.remove(ch);
      disposeObject(ch);
    }
    state.meshes = [];
    state.rawGeometries = [];
    state.currentModelObj = null;
    state.rawFile = null;
  }

  /* 清理线框和顶点叠加 */
  function clearOverlays() {
    state.meshes.forEach(function (m) {
      for (var i = m.children.length - 1; i >= 0; i--) {
        var ch = m.children[i];
        if (ch.userData && (ch.userData.__wireframe || ch.userData.__vertexOverlay)) {
          m.remove(ch);
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) ch.material.dispose();
        }
      }
    });
  }

  /* ============================================================
   * 归一化与模型准备（支持自动归一化开关）
   * ============================================================ */
  function normalizeAndPrepare(obj) {
    if (!obj) return;

    // 重置 modelRoot 变换，保证包围盒计算基于模型自身
    modelRoot.position.set(0, 0, 0);
    modelRoot.rotation.set(0, 0, 0);
    modelRoot.scale.set(1, 1, 1);
    modelRoot.updateMatrixWorld(true);

    // 记录/还原对象原始变换
    if (!obj.userData.__origState) {
      obj.userData.__origState = {
        position: obj.position.clone(),
        scale: obj.scale.clone(),
        quaternion: obj.quaternion.clone()
      };
    } else {
      obj.position.copy(obj.userData.__origState.position);
      obj.scale.copy(obj.userData.__origState.scale);
      obj.quaternion.copy(obj.userData.__origState.quaternion);
    }
    obj.updateMatrixWorld(true);

    // 收集网格与基础统计
    var meshes = [];
    var vertices = 0, triangles = 0;
    var hasUV = false, hasNormals = false, hasVertexColors = false;

    obj.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        meshes.push(o);
        var g = o.geometry;
        if (g && g.attributes) {
          if (g.attributes.position) {
            var posCount = g.attributes.position.count;
            vertices += posCount;
            triangles += g.index ? Math.floor(g.index.count / 3) : Math.floor(posCount / 3);
          }
          if (g.attributes.uv) hasUV = true;
          if (g.attributes.normal) hasNormals = true;
          if (g.attributes.color) hasVertexColors = true;
        }
      }
    });

    state.meshes = meshes;
    state.rawGeometries = meshes.map(function (m) { return m.geometry; });
    state.vertices = vertices;
    state.triangles = triangles;
    state.hasUV = hasUV;
    state.hasNormals = hasNormals;
    state.hasVertexColors = hasVertexColors;

    // 原始包围盒
    var box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) {
      state.bboxSize = { x: 0, y: 0, z: 0 };
      return;
    }
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);
    var maxDim = Math.max(size.x, size.y, size.z) || 1;

    // 居中
    obj.position.sub(center);
    // 归一化
    if (state.normalizeModel) {
      var normScale = 8 / maxDim;
      obj.scale.multiplyScalar(normScale);
    }

    obj.updateMatrixWorld(true);

    // 归一化后的包围盒
    var box2 = new THREE.Box3().setFromObject(obj);
    var size2 = new THREE.Vector3();
    box2.getSize(size2);
    state.bboxSize = {
      x: size2.x, y: size2.y, z: size2.z
    };

    var bottomY = box2.min.y;
    var finalMax = Math.max(size2.x, size2.y, size2.z) || 1;

    // 地面网格与阴影平面位置/缩放自适应
    gridHelper.position.y = bottomY - 0.02;
    shadowPlane.position.y = bottomY - 0.02;
    var gridScale = Math.max(0.05, Math.min(100, finalMax / 8));
    gridHelper.scale.setScalar(gridScale);
    shadowPlane.scale.setScalar(gridScale);

    // 轴辅助线按尺寸缩放
    axesHelper.scale.setScalar(Math.max(0.2, finalMax / 12));
  }

  /* ============================================================
   * 程序化演示模型
   * ============================================================ */
  function buildDemoModel(type) {
    clearModel();
    state.demo = type;
    state.flippedNormals = false;

    var group = new THREE.Group();

    if (type === 'knot') {
      group.add(new THREE.Mesh(new THREE.TorusKnotGeometry(3.2, 0.95, 160, 24, 2, 3)));
      state.modelName = '环面结（TorusKnot）';
      state.fileType = 'demo';
    } else if (type === 'gear') {
      var ringMesh = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.5, 20, 64));
      ringMesh.rotation.x = Math.PI / 2;
      group.add(ringMesh);
      var toothGeo = new THREE.BoxGeometry(0.55, 0.9, 1.2);
      for (var i = 0; i < 16; i++) {
        var a = (i / 16) * Math.PI * 2;
        var tooth = new THREE.Mesh(toothGeo.clone());
        tooth.position.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2);
        tooth.rotation.y = -a;
        group.add(tooth);
      }
      group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 32)));
      group.rotation.x = 0.25;
      state.modelName = '齿轮环（程序化）';
      state.fileType = 'demo';
    } else if (type === 'icosa') {
      group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1)));
      state.modelName = '二十面体细分（Icosahedron）';
      state.fileType = 'demo';
    } else if (type === 'cubes') {
      var boxGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
      for (var x = -1; x <= 1; x++) {
        for (var y = -1; y <= 1; y++) {
          for (var z = -1; z <= 1; z++) {
            var b = new THREE.Mesh(boxGeo.clone());
            b.position.set(x * 1.9, y * 1.9, z * 1.9);
            group.add(b);
          }
        }
      }
      state.modelName = '立方体阵列 3×3×3';
      state.fileType = 'demo';
    } else if (type === 'spheres') {
      var sphGeo = new THREE.SphereGeometry(1.1, 24, 18);
      for (var k = 0; k < 13; k++) {
        var s = new THREE.Mesh(sphGeo.clone());
        if (k === 0) s.scale.setScalar(1.8);
        else {
          var ang = ((k - 1) / 12) * Math.PI * 2;
          var rad = 3.3;
          s.position.set(Math.cos(ang) * rad, Math.sin(ang * 2) * 0.7, Math.sin(ang) * rad);
        }
        group.add(s);
      }
      state.modelName = '球体组合（程序化）';
      state.fileType = 'demo';
    } else if (type === 'wave') {
      var waveGeo = new THREE.PlaneGeometry(8, 8, 48, 48);
      waveGeo.rotateX(-Math.PI / 2);
      var pos = waveGeo.attributes.position;
      for (var p = 0; p < pos.count; p++) {
        var px = pos.getX(p);
        var pz = pos.getZ(p);
        pos.setY(p, Math.sin(px * 1.1) * Math.cos(pz * 1.1) * 0.9);
      }
      waveGeo.computeVertexNormals();
      group.add(new THREE.Mesh(waveGeo));
      state.modelName = '正弦波浪曲面';
      state.fileType = 'demo';
    }

    modelRoot.add(group);
    state.currentModelObj = group;
    normalizeAndPrepare(group);
    syncUIFromState();
    applyAllSettings();
    frameCamera(false);
    updateStatsAndInfo();
    pushHistory();
    $('mdl-overlay-hint').classList.add('hidden');
    toast('已载入：' + state.modelName);
  }

  /* ============================================================
   * 应用材质 / 显示模式 / 线框 / 顶点
   * ============================================================ */
  function applyMaterials() {
    clearOverlays();
    var colorObj = new THREE.Color(state.color);
    var emissiveObj = new THREE.Color(state.emissive);
    var wireColorObj = new THREE.Color(state.wireColor);
    var side = state.doubleSide ? THREE.DoubleSide : THREE.FrontSide;

    var finalMax = Math.max(state.bboxSize.x, state.bboxSize.y, state.bboxSize.z) || 4;
    var vertexPointSize = Math.max(0.02, finalMax / 160);

    state.meshes.forEach(function (m) {
      var mat;
      if (state.mode === 'wireframe') {
        mat = new THREE.MeshBasicMaterial({
          color: wireColorObj,
          wireframe: true,
          transparent: true,
          opacity: state.wireOpacity
        });
      } else if (state.mode === 'normal') {
        mat = new THREE.MeshNormalMaterial({
          side: side,
          wireframe: false,
          transparent: state.opacity < 1,
          opacity: state.opacity
        });
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: colorObj,
          metalness: state.metalness,
          roughness: state.roughness,
          emissive: emissiveObj,
          emissiveIntensity: 0.6,
          transparent: state.opacity < 1,
          opacity: state.opacity,
          side: side
        });
      }
      m.material = mat;

      // 实体+线框叠加
      if (state.mode === 'solid-wire' && m.geometry) {
        var wGeo = new THREE.WireframeGeometry(m.geometry);
        var wMat = new THREE.LineBasicMaterial({
          color: wireColorObj,
          transparent: true,
          opacity: state.wireOpacity
        });
        var lines = new THREE.LineSegments(wGeo, wMat);
        lines.userData.__wireframe = true;
        m.add(lines);
      }

      // 显示顶点位置
      if (state.showVertices && m.geometry) {
        var pMat = new THREE.PointsMaterial({
          color: 0xff6b35,
          size: vertexPointSize,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.95
        });
        var pts = new THREE.Points(m.geometry, pMat);
        pts.userData.__vertexOverlay = true;
        m.add(pts);
      }
    });

    renderer.shadowMap.enabled = state.shadows;
    shadowPlane.visible = state.shadows;
  }

  /* ============================================================
   * 灯光与背景
   * ============================================================ */
  function applyLightsAndBackground() {
    var presets = {
      studio: { amb: 0.65, key: 1.1, fill: 0.55, keyCol: 0xffffff, fillCol: 0xbcd4ff, ambCol: 0xffffff, hemi: 0.45 },
      neon:   { amb: 0.28, key: 1.35, fill: 0.9, keyCol: 0x38bdf8, fillCol: 0xf472b6, ambCol: 0x4c1d95, hemi: 0.25 },
      warm:   { amb: 0.58, key: 1.25, fill: 0.45, keyCol: 0xffd7a1, fillCol: 0xff9f68, ambCol: 0xfff1e0, hemi: 0.4 },
      cool:   { amb: 0.6, key: 1.15, fill: 0.55, keyCol: 0xdbeafe, fillCol: 0x60a5fa, ambCol: 0xe0f2fe, hemi: 0.45 },
      flat:   { amb: 1.0, key: 0.08, fill: 0.05, keyCol: 0xffffff, fillCol: 0xffffff, ambCol: 0xffffff, hemi: 0.2 }
    };
    var lp = presets[state.lightPreset] || presets.studio;
    ambientLight.intensity = state.ambient;
    ambientLight.color.setHex(lp.ambCol);
    keyLight.intensity = state.keyLight;
    keyLight.color.setHex(lp.keyCol);
    fillLight.intensity = state.fillLight;
    fillLight.color.setHex(lp.fillCol);
    hemiLight.intensity = lp.hemi;

    if (state.bgPreset === 'space') {
      scene.background = new THREE.Color(0x060913);
    } else if (state.bgPreset === 'gradientBlue') {
      scene.background = makeGradientBackground('#0f172a', '#1d4ed8');
    } else if (state.bgPreset === 'white') {
      scene.background = new THREE.Color(0xf8fafc);
    } else if (state.bgPreset === 'black') {
      scene.background = new THREE.Color(0x000000);
    } else {
      scene.background = new THREE.Color(state.bgColor);
    }
    $('mdl-bg-color-row').style.display = state.bgPreset === 'custom' ? '' : 'none';
  }

  /* ============================================================
   * 变换、辅助对象与总应用
   * ============================================================ */
  function applyTransform() {
    modelRoot.scale.setScalar(state.scale);
    modelRoot.position.y = state.yOffset;
    modelRoot.rotation.set(state.rotX * DEG, state.rotY * DEG, state.rotZ * DEG);

    gridHelper.visible = state.showGrid;
    axesHelper.visible = state.showAxes;
    boxHelper.visible = state.showBBox;

    if (state.showBBox && state.meshes.length) {
      modelRoot.updateMatrixWorld(true);
      boxHelper.setFromObject(modelRoot);
    }
  }

  function applyAllSettings() {
    applyMaterials();
    applyLightsAndBackground();
    applyTransform();
    updateExtraInfo();
    updateStatsAndInfo();
  }

  /* ============================================================
   * 翻转法线
   * ============================================================ */
  function flipAllNormals() {
    state.meshes.forEach(function (m, idx) {
      var g = state.rawGeometries[idx] || m.geometry;
      if (!g) return;
      var clone = g.clone();
      if (clone.index) {
        var idxArr = clone.index.array;
        for (var i = 0; i < idxArr.length; i += 3) {
          var tmp = idxArr[i + 1];
          idxArr[i + 1] = idxArr[i + 2];
          idxArr[i + 2] = tmp;
        }
        clone.index.needsUpdate = true;
      } else if (clone.attributes && clone.attributes.position) {
        var pos = clone.attributes.position;
        var norm = clone.attributes.normal;
        var uv = clone.attributes.uv;
        for (var j = 0; j < pos.count; j += 3) {
          var x1 = pos.getX(j + 1), y1 = pos.getY(j + 1), z1 = pos.getZ(j + 1);
          var x2 = pos.getX(j + 2), y2 = pos.getY(j + 2), z2 = pos.getZ(j + 2);
          pos.setXYZ(j + 1, x2, y2, z2);
          pos.setXYZ(j + 2, x1, y1, z1);
          if (uv) {
            var u1 = uv.getX(j + 1), v1 = uv.getY(j + 1);
            var u2 = uv.getX(j + 2), v2 = uv.getY(j + 2);
            uv.setXY(j + 1, u2, v2);
            uv.setXY(j + 2, u1, v1);
          }
          if (norm) {
            var nx1 = norm.getX(j + 1), ny1 = norm.getY(j + 1), nz1 = norm.getZ(j + 1);
            var nx2 = norm.getX(j + 2), ny2 = norm.getY(j + 2), nz2 = norm.getZ(j + 2);
            norm.setXYZ(j + 1, nx2, ny2, nz2);
            norm.setXYZ(j + 2, nx1, ny1, nz1);
          }
        }
        pos.needsUpdate = true;
        if (norm) norm.needsUpdate = true;
        if (uv) uv.needsUpdate = true;
      }
      if (clone.attributes && clone.attributes.normal) {
        var nAttr = clone.attributes.normal;
        for (var k = 0; k < nAttr.count; k++) {
          nAttr.setXYZ(k, -nAttr.getX(k), -nAttr.getY(k), -nAttr.getZ(k));
        }
        nAttr.needsUpdate = true;
      }
      m.geometry = clone;
    });
    applyMaterials();
    toast('已翻转模型法线');
  }

  /* ============================================================
   * 相机视角控制
   * ============================================================ */
  function getModelCenterAndSize() {
    var box = new THREE.Box3().setFromObject(modelRoot);
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);
    var maxDim = Math.max(size.x, size.y, size.z, 0.001);
    return { center: center, maxDim: maxDim };
  }

  function frameCamera(smooth) {
    if (!state.meshes.length) return;
    var info = getModelCenterAndSize();
    var center = info.center;
    var maxDim = info.maxDim;

    var dist = maxDim / (2 * Math.tan((camera.fov * DEG) / 2)) * 1.55;
    var pos = new THREE.Vector3(
      center.x + dist * 0.72,
      center.y + dist * 0.55,
      center.z + dist * 0.78
    );

    // 动态调整相机近远裁剪面与控制器距离限制，兼容任意尺寸模型
    camera.near = Math.max(0.005, dist / 1000);
    camera.far = Math.max(5000, dist * 40);
    camera.updateProjectionMatrix();
    controls.minDistance = Math.max(0.01, dist * 0.02);
    controls.maxDistance = Math.max(dist * 20, 10);

    if (smooth) {
      flyCamera(pos, center, state.camDuration);
    } else {
      camera.position.copy(pos);
      controls.target.copy(center);
      controls.update();
    }
  }

  function setCameraView(view) {
    if (!state.meshes.length) return;
    var info = getModelCenterAndSize();
    var center = info.center;
    var maxDim = info.maxDim;
    var dist = maxDim * 1.85;

    var dirs = {
      iso: new THREE.Vector3(0.72, 0.55, 0.78),
      front: new THREE.Vector3(0, 0, 1),
      back: new THREE.Vector3(0, 0, -1),
      left: new THREE.Vector3(-1, 0, 0),
      right: new THREE.Vector3(1, 0, 0),
      top: new THREE.Vector3(0, 1, 0.001),
      bottom: new THREE.Vector3(0, -1, 0.001)
    };
    var dir = dirs[view] || dirs.iso;
    var pos = center.clone().addScaledVector(dir, dist);

    camera.near = Math.max(0.005, dist / 1000);
    camera.far = Math.max(5000, dist * 40);
    camera.updateProjectionMatrix();
    controls.minDistance = Math.max(0.01, dist * 0.02);
    controls.maxDistance = Math.max(dist * 20, 10);

    flyCamera(pos, center, state.camDuration);

    Array.prototype.forEach.call($('mdl-view-grid').children, function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
    toast('视角：' + (view === 'reset' ? '等轴恢复' : view));
  }

  /* ============================================================
   * 视角快照管理
   * ============================================================ */
  var SNAP_KEY = 'model_viewer_snapshots_v1';
  var snapshots = [];
  try {
    var ss = JSON.parse(localStorage.getItem(SNAP_KEY) || '[]');
    if (Array.isArray(ss)) snapshots = ss.slice(0, 16);
  } catch (e) { snapshots = []; }

  function saveSnapshots() {
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(snapshots.slice(0, 16))); } catch (e) {}
  }

  function renderSnapshots() {
    $('mdl-snap-count').textContent = snapshots.length;
    var el = $('mdl-snap-list');
    if (!snapshots.length) {
      el.innerHTML = '<div class="mdl-snap-empty">暂无视角快照</div>';
      return;
    }
    var html = '';
    snapshots.forEach(function (s, idx) {
      html += '<div class="mdl-snap-item" data-idx="' + idx + '" title="点击平滑飞到此视角">' +
        '<span class="snap-name">📌 ' + escapeHtml(s.name) + '</span>' +
        '<button class="mdl-snap-del" data-del="' + idx + '" title="删除" type="button">✕</button>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  $('mdl-snap-save').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    var name = $('mdl-snap-name').value.trim() || ('视角 ' + (snapshots.length + 1));
    snapshots.unshift({
      name: name,
      time: Date.now(),
      pos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: { x: controls.target.x, y: controls.target.y, z: controls.target.z }
    });
    if (snapshots.length > 16) snapshots.length = 16;
    saveSnapshots();
    $('mdl-snap-name').value = '';
    renderSnapshots();
    toast('已保存视角快照：' + name);
  });

  $('mdl-snap-list').addEventListener('click', function (e) {
    var del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      var dIdx = parseInt(del.dataset.del, 10);
      if (!isNaN(dIdx)) {
        snapshots.splice(dIdx, 1);
        saveSnapshots();
        renderSnapshots();
        toast('已删除快照');
      }
      return;
    }
    var item = e.target.closest('.mdl-snap-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    var s = snapshots[idx];
    if (!s) return;
    flyCamera(
      new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z),
      new THREE.Vector3(s.target.x, s.target.y, s.target.z),
      state.camDuration
    );
    toast('已飞至快照：' + s.name);
  });

  $('mdl-snap-clear').addEventListener('click', function () {
    snapshots = [];
    saveSnapshots();
    renderSnapshots();
    toast('已清空视角快照');
  });

  /* ============================================================
   * 文件导入
   * ============================================================ */
  function handleFile(file) {
    if (!file) return;
    var name = file.name || 'model';
    var lower = name.toLowerCase();
    var ext = lower.split('.').pop();

    if (['stl', 'obj', 'gltf', 'glb'].indexOf(ext) === -1) {
      toast('仅支持 .stl / .obj / .gltf / .glb 文件');
      return;
    }

    var reader = new FileReader();

    reader.onerror = function () { toast('读取文件失败'); };

    if (ext === 'obj' || ext === 'gltf') {
      reader.onload = function (ev) {
        try {
          if (ext === 'obj') {
            if (typeof THREE.OBJLoader === 'undefined') { toast('OBJLoader 未加载'); return; }
            var objLoader = new THREE.OBJLoader();
            var obj = objLoader.parse(String(ev.target.result || ''));
            clearModel();
            modelRoot.add(obj);
            state.currentModelObj = obj;
            state.modelName = name;
            state.fileType = 'OBJ';
            state.rawFile = file;
            normalizeAndPrepare(obj);
            finishLoad();
          } else {
            if (typeof THREE.GLTFLoader === 'undefined') { toast('GLTFLoader 未加载'); return; }
            var gltfLoader = new THREE.GLTFLoader();
            gltfLoader.parse(ev.target.result, '', function (gltf) {
              var root = gltf.scene || gltf.scenes[0];
              clearModel();
              modelRoot.add(root);
              state.currentModelObj = root;
              state.modelName = name;
              state.fileType = 'GLTF';
              state.rawFile = file;
              normalizeAndPrepare(root);
              finishLoad();
            }, function (err) {
              toast('GLTF 解析失败：' + (err && err.message || err));
            });
          }
        } catch (err) {
          toast('模型解析失败：' + (err && err.message || err));
        }
      };
      reader.readAsText(file);
    } else {
      reader.onload = function (ev) {
        try {
          var buf = ev.target.result;
          if (ext === 'stl') {
            if (typeof THREE.STLLoader === 'undefined') { toast('STLLoader 未加载'); return; }
            var stlLoader = new THREE.STLLoader();
            var geo = stlLoader.parse(buf);
            geo.computeVertexNormals();
            var mesh = new THREE.Mesh(geo);
            clearModel();
            modelRoot.add(mesh);
            state.currentModelObj = mesh;
            state.modelName = name;
            state.fileType = 'STL';
            state.rawFile = file;
            normalizeAndPrepare(mesh);
            finishLoad();
          } else {
            // glb
            if (typeof THREE.GLTFLoader === 'undefined') { toast('GLTFLoader 未加载'); return; }
            var gltfLoader2 = new THREE.GLTFLoader();
            gltfLoader2.parse(buf, '', function (gltf) {
              var root2 = gltf.scene || gltf.scenes[0];
              clearModel();
              modelRoot.add(root2);
              state.currentModelObj = root2;
              state.modelName = name;
              state.fileType = 'GLB';
              state.rawFile = file;
              normalizeAndPrepare(root2);
              finishLoad();
            }, function (err) {
              toast('GLB 解析失败：' + (err && err.message || err));
            });
          }
        } catch (err) {
          toast('模型解析失败：' + (err && err.message || err));
        }
      };
      reader.readAsArrayBuffer(file);
    }

    function finishLoad() {
      state.flippedNormals = false;
      syncUIFromState();
      applyAllSettings();
      frameCamera(true);
      $('mdl-overlay-hint').classList.add('hidden');
      pushHistory();
      toast('已载入：' + name);
    }
  }

  var dropZone = $('mdl-drop-zone');
  var fileInput = $('mdl-file-input');

  dropZone.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    fileInput.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (ev) {
    dropZone.addEventListener(ev, function (e) {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    dropZone.addEventListener(ev, function (e) {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });
  dropZone.addEventListener('drop', function (e) {
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });

  wrapEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  wrapEl.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });

  /* ============================================================
   * 统计与信息展示
   * ============================================================ */
  function updateStatsAndInfo() {
    var has = state.meshes.length > 0;
    if (!has) {
      $('mdl-info-body').innerHTML = '<div class="mdl-empty-small">尚未加载模型</div>';
      $('mdl-extra-body').innerHTML = '<div class="mdl-empty-small">尚未加载模型</div>';
      $('mdl-stats-panel').textContent = '等待加载模型';
      return;
    }

    var box = state.bboxSize;
    var items = [
      { k: '模型名称', v: state.modelName },
      { k: '文件格式', v: state.fileType },
      { k: '顶点数', v: state.vertices.toLocaleString() },
      { k: '三角面数', v: state.triangles.toLocaleString() },
      { k: '尺寸 X', v: box.x.toFixed(2) },
      { k: '尺寸 Y', v: box.y.toFixed(2) },
      { k: '尺寸 Z', v: box.z.toFixed(2) },
      { k: '网格对象数', v: state.meshes.length },
      { k: '含法线', v: state.hasNormals ? '是' : '否' },
      { k: '含 UV', v: state.hasUV ? '是' : '否' },
      { k: '含顶点色', v: state.hasVertexColors ? '是' : '否' }
    ];
    var html = '<div class="mdl-kv-grid">';
    items.forEach(function (it) {
      html += '<div class="mdl-kv"><span class="mdl-k">' + escapeHtml(it.k) + '</span>' +
        '<span class="mdl-v">' + escapeHtml(it.v) + '</span></div>';
    });
    html += '</div>';
    $('mdl-info-body').innerHTML = html;
    $('mdl-toolbar-name').textContent = state.modelName;
    $('mdl-stats-panel').textContent = state.vertices + ' 顶点 · ' + state.triangles + ' 面';
    updateExtraInfo();
  }

  function updateExtraInfo() {
    var items = [
      { k: '渲染模式', v: state.mode },
      { k: '自动旋转', v: state.autoRotate ? '开启' : '关闭' },
      { k: '灯光预设', v: state.lightPreset },
      { k: '背景预设', v: state.bgPreset },
      { k: '双面渲染', v: state.doubleSide ? '是' : '否' },
      { k: '显示顶点', v: state.showVertices ? '是' : '否' },
      { k: '归一化尺寸', v: state.normalizeModel ? '是' : '否' },
      { k: '阴影', v: state.shadows ? '开启' : '关闭' },
      { k: '缩放', v: state.scale.toFixed(2) + '×' },
      { k: '旋转', v: state.rotX + '° / ' + state.rotY + '° / ' + state.rotZ + '°' }
    ];
    var html = '<div class="mdl-kv-grid">';
    items.forEach(function (it) {
      html += '<div class="mdl-kv"><span class="mdl-k">' + escapeHtml(it.k) + '</span>' +
        '<span class="mdl-v">' + escapeHtml(it.v) + '</span></div>';
    });
    html += '</div>';
    $('mdl-extra-body').innerHTML = html;
  }

  /* ============================================================
   * UI 同步
   * ============================================================ */
  function syncUIFromState() {
    $('mdl-auto-rotate').checked = state.autoRotate;
    $('mdl-rotate-speed').value = state.rotateSpeed;
    $('mdl-rotate-speed-val').textContent = Number(state.rotateSpeed).toFixed(1);
    $('mdl-cam-duration').value = state.camDuration;
    $('mdl-cam-duration-val').textContent = Number(state.camDuration).toFixed(1) + 's';
    $('mdl-vertices').checked = state.showVertices;
    $('mdl-normalize').checked = state.normalizeModel;
    $('mdl-double-side').checked = state.doubleSide;
    $('mdl-shadows').checked = state.shadows;
    $('mdl-grid').checked = state.showGrid;
    $('mdl-axes').checked = state.showAxes;
    $('mdl-bbox').checked = state.showBBox;
    $('mdl-color').value = state.color;
    $('mdl-metalness').value = state.metalness;
    $('mdl-metalness-val').textContent = Number(state.metalness).toFixed(2);
    $('mdl-roughness').value = state.roughness;
    $('mdl-roughness-val').textContent = Number(state.roughness).toFixed(2);
    $('mdl-opacity').value = state.opacity;
    $('mdl-opacity-val').textContent = Number(state.opacity).toFixed(2);
    $('mdl-emissive').value = state.emissive;
    $('mdl-wire-color').value = state.wireColor;
    $('mdl-wire-opacity').value = state.wireOpacity;
    $('mdl-wire-opacity-val').textContent = Number(state.wireOpacity).toFixed(2);
    $('mdl-light-preset').value = state.lightPreset;
    $('mdl-bg-preset').value = state.bgPreset;
    $('mdl-bg-color').value = state.bgColor;
    $('mdl-ambient').value = state.ambient;
    $('mdl-ambient-val').textContent = Number(state.ambient).toFixed(2);
    $('mdl-key-light').value = state.keyLight;
    $('mdl-key-light-val').textContent = Number(state.keyLight).toFixed(2);
    $('mdl-fill-light').value = state.fillLight;
    $('mdl-fill-light-val').textContent = Number(state.fillLight).toFixed(2);
    $('mdl-scale').value = state.scale;
    $('mdl-scale-val').textContent = Number(state.scale).toFixed(2);
    $('mdl-y-offset').value = state.yOffset;
    $('mdl-y-offset-val').textContent = Number(state.yOffset).toFixed(1);
    $('mdl-rot-x').value = state.rotX;
    $('mdl-rot-x-val').textContent = state.rotX + '°';
    $('mdl-rot-y').value = state.rotY;
    $('mdl-rot-y-val').textContent = state.rotY + '°';
    $('mdl-rot-z').value = state.rotZ;
    $('mdl-rot-z-val').textContent = state.rotZ + '°';

    Array.prototype.forEach.call($('mdl-demo-grid').children, function (b) {
      b.classList.toggle('active', b.dataset.demo === state.demo);
    });
    Array.prototype.forEach.call($('mdl-mode-grid').children, function (b) {
      b.classList.toggle('active', b.dataset.mode === state.mode);
    });
  }

  function syncStateFromUI() {
    state.autoRotate = $('mdl-auto-rotate').checked;
    state.rotateSpeed = parseFloat($('mdl-rotate-speed').value) || 1;
    state.camDuration = parseFloat($('mdl-cam-duration').value) || 0.9;
    state.showVertices = $('mdl-vertices').checked;
    state.normalizeModel = $('mdl-normalize').checked;
    state.doubleSide = $('mdl-double-side').checked;
    state.shadows = $('mdl-shadows').checked;
    state.showGrid = $('mdl-grid').checked;
    state.showAxes = $('mdl-axes').checked;
    state.showBBox = $('mdl-bbox').checked;
    state.color = $('mdl-color').value;
    state.metalness = parseFloat($('mdl-metalness').value) || 0;
    state.roughness = parseFloat($('mdl-roughness').value) || 0;
    state.opacity = parseFloat($('mdl-opacity').value) || 1;
    state.emissive = $('mdl-emissive').value;
    state.wireColor = $('mdl-wire-color').value;
    state.wireOpacity = parseFloat($('mdl-wire-opacity').value) || 0.7;
    state.lightPreset = $('mdl-light-preset').value;
    state.bgPreset = $('mdl-bg-preset').value;
    state.bgColor = $('mdl-bg-color').value;
    state.ambient = parseFloat($('mdl-ambient').value) || 0;
    state.keyLight = parseFloat($('mdl-key-light').value) || 0;
    state.fillLight = parseFloat($('mdl-fill-light').value) || 0;
    state.scale = parseFloat($('mdl-scale').value) || 1;
    state.yOffset = parseFloat($('mdl-y-offset').value) || 0;
    state.rotX = parseFloat($('mdl-rot-x').value) || 0;
    state.rotY = parseFloat($('mdl-rot-y').value) || 0;
    state.rotZ = parseFloat($('mdl-rot-z').value) || 0;
  }

  /* ============================================================
   * 历史配置
   * ============================================================ */
  var HISTORY_KEY = 'model_viewer_history_v2';
  var historyData = [];
  try {
    var hs = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(hs)) historyData = hs.slice(0, 10);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 10))); } catch (e) {}
  }

  function pushHistory() {
    var snap = {
      time: Date.now(),
      demo: state.demo,
      modelName: state.modelName,
      mode: state.mode,
      color: state.color,
      metalness: state.metalness,
      roughness: state.roughness,
      opacity: state.opacity,
      wireColor: state.wireColor,
      lightPreset: state.lightPreset,
      bgPreset: state.bgPreset,
      bgColor: state.bgColor,
      autoRotate: state.autoRotate,
      vertices: state.vertices,
      triangles: state.triangles
    };
    if (historyData[0] && historyData[0].demo === snap.demo &&
        historyData[0].mode === snap.mode && historyData[0].color === snap.color &&
        Math.abs(historyData[0].time - snap.time) < 1500) {
      return;
    }
    historyData.unshift(snap);
    if (historyData.length > 10) historyData.length = 10;
    saveHistoryList();
    renderHistory();
  }

  function renderHistory() {
    $('mdl-history-count').textContent = historyData.length;
    var el = $('mdl-history-list');
    if (!historyData.length) {
      el.innerHTML = '<div class="mdl-history-empty">暂无记录</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' +
        (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      html += '<div class="mdl-history-item" data-idx="' + idx + '">' +
        '<span class="mdl-history-item-title">' + escapeHtml(h.modelName || '未命名') + '</span>' +
        '<span class="mdl-history-item-meta">' + escapeHtml(h.mode) + ' · ' + ts + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  $('mdl-history-list').addEventListener('click', function (e) {
    var item = e.target.closest('.mdl-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    if (h.demo) buildDemoModel(h.demo);
    state.mode = h.mode || 'solid';
    state.color = h.color || '#5b9bd5';
    state.metalness = typeof h.metalness === 'number' ? h.metalness : 0.35;
    state.roughness = typeof h.roughness === 'number' ? h.roughness : 0.45;
    state.opacity = typeof h.opacity === 'number' ? h.opacity : 1;
    state.wireColor = h.wireColor || '#1f2937';
    state.lightPreset = h.lightPreset || 'studio';
    state.bgPreset = h.bgPreset || 'space';
    state.bgColor = h.bgColor || '#1e293b';
    state.autoRotate = h.autoRotate !== false;
    syncUIFromState();
    applyAllSettings();
    frameCamera(true);
    toast('已恢复历史配置');
  });

  $('mdl-history-clear').addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  /* ============================================================
   * 截图与导出
   * ============================================================ */
  function captureCanvas(scale, transparent) {
    renderer.render(scene, camera);
    var w = wrapEl.clientWidth;
    var h = wrapEl.clientHeight;
    scale = scale || 2;

    var out = document.createElement('canvas');
    out.width = Math.round(w * scale);
    out.height = Math.round(h * scale);
    var ctx = out.getContext('2d');

    if (transparent) {
      ctx.clearRect(0, 0, out.width, out.height);
    } else {
      var bgStyle = '#060913';
      if (scene.background && scene.background.isColor) {
        bgStyle = '#' + scene.background.getHexString();
      }
      ctx.fillStyle = bgStyle;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
    return out;
  }

  $('mdl-download-png').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    var scale = parseInt($('mdl-png-scale').value, 10) || 2;
    var transparent = $('mdl-png-bg').value === 'transparent';
    var canvas = captureCanvas(scale, transparent);
    canvas.toBlob(function (blob) {
      if (!blob) { toast('PNG 导出失败'); return; }
      downloadFile(blob, 'model-view-' + Date.now() + '.png', 'image/png');
      toast('已下载 PNG (' + scale + '×)');
    }, 'image/png');
  });

  function buildReportHTML(pngUrl) {
    return '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>3D 模型预览报告 - ' + escapeHtml(state.modelName) + '</title>\n' +
      '<style>\n' +
      'body{margin:0;background:#0f172a;color:#f1f5f9;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:20px;}\n' +
      '.wrap{max-width:1100px;margin:0 auto;}\n' +
      'h1{font-size:1.3rem;margin:0 0 6px;}\n' +
      '.sub{font-size:.82rem;opacity:.7;margin-bottom:16px;}\n' +
      '.img-box{border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,.15);background:#060913;}\n' +
      'img{display:block;width:100%;height:auto;}\n' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-top:16px;}\n' +
      '.item{padding:10px 12px;border:1px solid rgba(255,255,255,.14);border-radius:8px;background:rgba(255,255,255,.04);}\n' +
      '.k{font-size:.7rem;opacity:.65;display:block;margin-bottom:3px;}\n' +
      '.v{font-size:.9rem;font-weight:700;font-family:monospace;}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<h1>' + escapeHtml(state.modelName) + '</h1>\n' +
      '<div class="sub">导出时间：' + new Date().toLocaleString() + ' · 格式：' + escapeHtml(state.fileType) + '</div>\n' +
      '<div class="img-box"><img src="' + pngUrl + '" alt="3D Preview"></div>\n' +
      '<div class="grid">\n' +
      '<div class="item"><span class="k">顶点数</span><span class="v">' + state.vertices.toLocaleString() + '</span></div>\n' +
      '<div class="item"><span class="k">三角面数</span><span class="v">' + state.triangles.toLocaleString() + '</span></div>\n' +
      '<div class="item"><span class="k">包围盒尺寸</span><span class="v">' + state.bboxSize.x.toFixed(2) + ' × ' + state.bboxSize.y.toFixed(2) + ' × ' + state.bboxSize.z.toFixed(2) + '</span></div>\n' +
      '<div class="item"><span class="k">渲染模式</span><span class="v">' + escapeHtml(state.mode) + '</span></div>\n' +
      '<div class="item"><span class="k">灯光预设</span><span class="v">' + escapeHtml(state.lightPreset) + '</span></div>\n' +
      '<div class="item"><span class="k">缩放 / Y偏移</span><span class="v">' + state.scale.toFixed(2) + '× / ' + state.yOffset.toFixed(1) + '</span></div>\n' +
      '</div>\n</div>\n</body>\n</html>';
  }

  function buildInfoObject() {
    return {
      modelName: state.modelName,
      fileType: state.fileType,
      vertices: state.vertices,
      triangles: state.triangles,
      hasNormals: state.hasNormals,
      hasUV: state.hasUV,
      hasVertexColors: state.hasVertexColors,
      bbox: state.bboxSize,
      render: {
        mode: state.mode,
        color: state.color,
        metalness: state.metalness,
        roughness: state.roughness,
        opacity: state.opacity,
        wireColor: state.wireColor,
        lightPreset: state.lightPreset,
        bgPreset: state.bgPreset,
        showVertices: state.showVertices,
        normalizeModel: state.normalizeModel
      },
      transform: {
        scale: state.scale,
        yOffset: state.yOffset,
        rotX: state.rotX,
        rotY: state.rotY,
        rotZ: state.rotZ
      }
    };
  }

  $('mdl-download-html').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    var canvas = captureCanvas(2, false);
    var pngUrl = canvas.toDataURL('image/png');
    var html = buildReportHTML(pngUrl);
    downloadFile(html, 'model-preview-' + Date.now() + '.html', 'text/html;charset=utf-8');
    toast('已下载独立 HTML 预览报告');
  });

  $('mdl-download-zip').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    if (typeof window.JSZip === 'undefined') {
      toast('jszip.min.js 未加载，无法打包 ZIP');
      return;
    }
    var btn = this;
    if (btn.disabled) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '正在打包...';

    try {
      var zip = new window.JSZip();
      var canvas = captureCanvas(2, false);
      var pngUrl = canvas.toDataURL('image/png');
      var base64 = pngUrl.split(',')[1];

      zip.file('preview.png', base64, { base64: true });
      zip.file('report.html', buildReportHTML(pngUrl));
      zip.file('info.json', JSON.stringify(buildInfoObject(), null, 2));

      if (state.rawFile) {
        zip.file(state.rawFile.name || ('model.' + state.fileType.toLowerCase()), state.rawFile);
      }

      zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }).then(function (blob) {
        btn.disabled = false;
        btn.textContent = oldText;
        downloadFile(blob, 'model-viewer-report-' + Date.now() + '.zip', 'application/zip');
        toast('已下载 ZIP 报告包' + (state.rawFile ? '（含原模型）' : ''));
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = oldText;
        toast('ZIP 打包失败：' + (err.message || err));
      });
    } catch (err) {
      btn.disabled = false;
      btn.textContent = oldText;
      toast('ZIP 打包失败：' + (err.message || err));
    }
  });

  $('mdl-copy-json').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    copyText(JSON.stringify(buildInfoObject(), null, 2));
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  $('mdl-demo-grid').addEventListener('click', function (e) {
    var btn = e.target.closest('.mdl-tab');
    if (!btn) return;
    buildDemoModel(btn.dataset.demo);
  });

  $('mdl-mode-grid').addEventListener('click', function (e) {
    var btn = e.target.closest('.mdl-tab');
    if (!btn) return;
    state.mode = btn.dataset.mode;
    syncUIFromState();
    applyMaterials();
    updateExtraInfo();
    pushHistory();
  });

  $('mdl-view-grid').addEventListener('click', function (e) {
    var btn = e.target.closest('.mdl-view');
    if (!btn) return;
    if (btn.dataset.view === 'reset') frameCamera(true);
    else setCameraView(btn.dataset.view);
  });

  $('mdl-normalize').addEventListener('change', function () {
    state.normalizeModel = this.checked;
    if (state.currentModelObj) {
      normalizeAndPrepare(state.currentModelObj);
      applyAllSettings();
      frameCamera(true);
      pushHistory();
      toast('已重新计算模型尺寸与居中');
    }
  });

  $('mdl-cam-duration').addEventListener('input', function () {
    state.camDuration = parseFloat(this.value) || 0.9;
    $('mdl-cam-duration-val').textContent = state.camDuration.toFixed(1) + 's';
  });

  var bindIds = [
    'mdl-auto-rotate', 'mdl-rotate-speed',
    'mdl-vertices', 'mdl-double-side', 'mdl-shadows', 'mdl-grid', 'mdl-axes', 'mdl-bbox',
    'mdl-color', 'mdl-metalness', 'mdl-roughness', 'mdl-opacity',
    'mdl-emissive', 'mdl-wire-color', 'mdl-wire-opacity',
    'mdl-light-preset', 'mdl-bg-preset', 'mdl-bg-color',
    'mdl-ambient', 'mdl-key-light', 'mdl-fill-light',
    'mdl-scale', 'mdl-y-offset', 'mdl-rot-x', 'mdl-rot-y', 'mdl-rot-z'
  ];

  $('mdl-light-preset').addEventListener('change', function () {
    var presets = {
      studio: { amb: 0.65, key: 1.1, fill: 0.55 },
      neon:   { amb: 0.28, key: 1.35, fill: 0.9 },
      warm:   { amb: 0.58, key: 1.25, fill: 0.45 },
      cool:   { amb: 0.6, key: 1.15, fill: 0.55 },
      flat:   { amb: 1.0, key: 0.08, fill: 0.05 }
    };
    var p = presets[this.value] || presets.studio;
    state.ambient = p.amb;
    state.keyLight = p.key;
    state.fillLight = p.fill;
    syncUIFromState();
    applyLightsAndBackground();
    updateExtraInfo();
  });

  $('mdl-bg-preset').addEventListener('change', function () {
    state.bgPreset = this.value;
    applyLightsAndBackground();
    updateExtraInfo();
  });

  bindIds.forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('input', function () {
      syncStateFromUI();
      var valMap = {
        'mdl-rotate-speed': ['mdl-rotate-speed-val', 1],
        'mdl-metalness': ['mdl-metalness-val', 2],
        'mdl-roughness': ['mdl-roughness-val', 2],
        'mdl-opacity': ['mdl-opacity-val', 2],
        'mdl-wire-opacity': ['mdl-wire-opacity-val', 2],
        'mdl-ambient': ['mdl-ambient-val', 2],
        'mdl-key-light': ['mdl-key-light-val', 2],
        'mdl-fill-light': ['mdl-fill-light-val', 2],
        'mdl-scale': ['mdl-scale-val', 2],
        'mdl-y-offset': ['mdl-y-offset-val', 1],
        'mdl-rot-x': ['mdl-rot-x-val', 0],
        'mdl-rot-y': ['mdl-rot-y-val', 0],
        'mdl-rot-z': ['mdl-rot-z-val', 0]
      };
      if (valMap[id]) {
        var labelEl = $(valMap[id][0]);
        if (labelEl) {
          var v = parseFloat(this.value);
          if (id.indexOf('rot-') !== -1) labelEl.textContent = v + '°';
          else labelEl.textContent = v.toFixed(valMap[id][1]);
        }
      }
      applyAllSettings();
    });
  });

  $('mdl-flip-normals').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    state.flippedNormals = !state.flippedNormals;
    flipAllNormals();
    updateExtraInfo();
  });

  $('mdl-reset-material').addEventListener('click', function () {
    state.color = '#5b9bd5';
    state.metalness = 0.35;
    state.roughness = 0.45;
    state.opacity = 1.0;
    state.emissive = '#000000';
    state.wireColor = '#1f2937';
    state.wireOpacity = 0.7;
    state.doubleSide = false;
    syncUIFromState();
    applyAllSettings();
    toast('已重置材质');
  });

  $('mdl-reset-transform').addEventListener('click', function () {
    state.scale = 1.0;
    state.yOffset = 0;
    state.rotX = 0;
    state.rotY = 0;
    state.rotZ = 0;
    syncUIFromState();
    applyTransform();
    frameCamera(true);
    toast('已重置变换');
  });

  /* ============================================================
   * 渲染循环与 FPS
   * ============================================================ */
  var clock = new THREE.Clock();
  var frames = 0;
  var lastFpsTime = performance.now();

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.1);

    if (state.autoRotate && modelRoot.children.length) {
      modelRoot.rotation.y += dt * 0.45 * state.rotateSpeed;
    }

    controls.update();

    if (state.showBBox && state.meshes.length) {
      boxHelper.setFromObject(modelRoot);
    }

    renderer.render(scene, camera);

    frames++;
    var now = performance.now();
    if (now - lastFpsTime >= 1000) {
      var fps = Math.round(frames * 1000 / (now - lastFpsTime));
      $('mdl-fps').textContent = 'FPS ' + fps;
      frames = 0;
      lastFpsTime = now;
    }
  }

  function onResize() {
    var w = wrapEl.clientWidth;
    var h = wrapEl.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.key === ' ') {
      e.preventDefault();
      state.autoRotate = !state.autoRotate;
      $('mdl-auto-rotate').checked = state.autoRotate;
      toast('自动旋转：' + (state.autoRotate ? '开启' : '关闭'));
    } else if (e.key === 'r' || e.key === 'R') {
      frameCamera(true);
      toast('已重置视角');
    } else if (e.key === 'w' || e.key === 'W') {
      var modes = ['solid', 'wireframe', 'solid-wire', 'normal'];
      var idx = modes.indexOf(state.mode);
      state.mode = modes[(idx + 1) % modes.length];
      syncUIFromState();
      applyMaterials();
      updateExtraInfo();
      toast('渲染模式：' + state.mode);
    } else if (e.key === 'v' || e.key === 'V') {
      state.showVertices = !state.showVertices;
      $('mdl-vertices').checked = state.showVertices;
      applyMaterials();
      updateExtraInfo();
      toast('顶点显示：' + (state.showVertices ? '开启' : '关闭'));
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      $('mdl-download-png').click();
    } else if (e.key >= '1' && e.key <= '7') {
      var views = ['iso', 'front', 'back', 'left', 'right', 'top', 'bottom'];
      var v = views[parseInt(e.key, 10) - 1];
      if (v) setCameraView(v);
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  syncUIFromState();
  renderHistory();
  renderSnapshots();
  buildDemoModel('knot');
  animate();
})();
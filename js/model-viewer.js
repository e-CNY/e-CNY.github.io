/* js/model-viewer.js —— 三维模型查看器（Three.js r128 离线版） */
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
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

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

  var keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(12, 18, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 100;
  keyLight.shadow.camera.left = -20;
  keyLight.shadow.camera.right = 20;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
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

  /* 根容器：承载模型 */
  var modelRoot = new THREE.Group();
  scene.add(modelRoot);

  /* 模型源数据状态 */
  var state = {
    demo: 'knot',
    modelName: '环面结（内置示例）',
    fileType: 'demo',
    mode: 'solid',           // solid | wireframe | solid-wire | normal
    autoRotate: true,
    rotateSpeed: 1.0,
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
    bboxSize: { x: 0, y: 0, z: 0 },
    // 原始几何缓存（用于翻转法线还原/应用）
    meshes: [],
    rawGeometries: []
  };

  /* ============================================================
   * 渐变背景纹理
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
   * 程序化演示模型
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
  }

  function buildDemoModel(type) {
    clearModel();
    state.demo = type;
    state.flippedNormals = false;

    var group = new THREE.Group();

    if (type === 'knot') {
      var geo = new THREE.TorusKnotGeometry(3.2, 0.95, 160, 24, 2, 3);
      var mesh = new THREE.Mesh(geo);
      group.add(mesh);
      state.modelName = '环面结（TorusKnot）';
      state.fileType = 'demo';
    } else if (type === 'gear') {
      // 齿轮环：中心圆环 + 16 个齿
      var ringGeo = new THREE.TorusGeometry(2.6, 0.5, 20, 64);
      var ringMesh = new THREE.Mesh(ringGeo);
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
      var coreGeo = new THREE.CylinderGeometry(0.9, 0.9, 1.4, 32);
      var coreMesh = new THREE.Mesh(coreGeo);
      group.add(coreMesh);
      group.rotation.x = 0.25;
      state.modelName = '齿轮环（程序化）';
      state.fileType = 'demo';
    } else if (type === 'icosa') {
      var geo2 = new THREE.IcosahedronGeometry(3.2, 1);
      var m2 = new THREE.Mesh(geo2);
      group.add(m2);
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
        if (k === 0) {
          s.scale.setScalar(1.8);
        } else {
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
        var py = Math.sin(px * 1.1) * Math.cos(pz * 1.1) * 0.9;
        pos.setY(p, py);
      }
      waveGeo.computeVertexNormals();
      var wm = new THREE.Mesh(waveGeo);
      group.add(wm);
      state.modelName = '正弦波浪曲面';
      state.fileType = 'demo';
    }

    modelRoot.add(group);
    normalizeAndPrepare(group);
    syncUIFromState();
    applyAllSettings();
    frameCamera();
    updateStatsAndInfo();
    pushHistory();
    toast('已载入：' + state.modelName);
  }

  /* ============================================================
   * 归一化导入的模型
   * ============================================================ */
  function normalizeAndPrepare(obj) {
    // 收集网格
    var meshes = [];
    obj.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        meshes.push(o);
      }
    });

    state.meshes = meshes;
    state.rawGeometries = meshes.map(function (m) {
      return m.geometry;
    });

    // 计算原始包围盒，把模型居中并归一化到合适大小
    var box = new THREE.Box3().setFromObject(obj);
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);

    var maxDim = Math.max(size.x, size.y, size.z) || 1;
    var targetDim = 8; // 归一到最大边约 8 单位
    var normScale = targetDim / maxDim;

    obj.position.sub(center);
    obj.scale.multiplyScalar(normScale);
    obj.updateMatrixWorld(true);

    // 重新计算归一化后的包围盒
    var box2 = new THREE.Box3().setFromObject(obj);
    var size2 = new THREE.Vector3();
    box2.getSize(size2);
    state.bboxSize = { x: size2.x, y: size2.y, z: size2.z };

    // 将地面网格/阴影放到模型最低点
    var bottomY = box2.min.y;
    gridHelper.position.y = bottomY - 0.02;
    shadowPlane.position.y = bottomY - 0.02;

    // 重置 modelRoot 变换
    modelRoot.scale.set(1, 1, 1);
    modelRoot.position.set(0, 0, 0);
    modelRoot.rotation.set(0, 0, 0);

    // 统计顶点和三角形
    var vertices = 0, triangles = 0;
    meshes.forEach(function (m) {
      var g = m.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      var posCount = g.attributes.position.count;
      vertices += posCount;
      if (g.index) {
        triangles += Math.floor(g.index.count / 3);
      } else {
        triangles += Math.floor(posCount / 3);
      }
    });
    state.vertices = vertices;
    state.triangles = triangles;
  }

  /* ============================================================
   * 应用材质 / 显示模式 / 线框
   * ============================================================ */
  function clearWireframes() {
    state.meshes.forEach(function (m) {
      for (var i = m.children.length - 1; i >= 0; i--) {
        var ch = m.children[i];
        if (ch.userData && ch.userData.__wireframe) {
          m.remove(ch);
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) ch.material.dispose();
        }
      }
    });
  }

  function applyMaterials() {
    clearWireframes();
    var colorObj = new THREE.Color(state.color);
    var emissiveObj = new THREE.Color(state.emissive);
    var wireColorObj = new THREE.Color(state.wireColor);
    var side = state.doubleSide ? THREE.DoubleSide : THREE.FrontSide;

    state.meshes.forEach(function (m, idx) {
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

      // 实体 + 线框 叠加
      if (state.mode === 'solid-wire') {
        var g = m.geometry;
        if (g) {
          var wGeo = new THREE.WireframeGeometry(g);
          var wMat = new THREE.LineBasicMaterial({
            color: wireColorObj,
            transparent: true,
            opacity: state.wireOpacity
          });
          var lines = new THREE.LineSegments(wGeo, wMat);
          lines.userData.__wireframe = true;
          m.add(lines);
        }
      }
    });

    renderer.shadowMap.enabled = state.shadows;
    shadowPlane.visible = state.shadows;
  }

  /* ============================================================
   * 灯光与背景
   * ============================================================ */
  function applyLightsAndBackground() {
    // 预设灯光
    var presets = {
      studio: { amb: 0.65, key: 1.1, fill: 0.55, keyCol: 0xffffff, fillCol: 0xbcd4ff, ambCol: 0xffffff },
      neon:   { amb: 0.28, key: 1.35, fill: 0.9, keyCol: 0x38bdf8, fillCol: 0xf472b6, ambCol: 0x4c1d95 },
      warm:   { amb: 0.58, key: 1.25, fill: 0.45, keyCol: 0xffd7a1, fillCol: 0xff9f68, ambCol: 0xfff1e0 },
      cool:   { amb: 0.6, key: 1.15, fill: 0.55, keyCol: 0xdbeafe, fillCol: 0x60a5fa, ambCol: 0xe0f2fe },
      flat:   { amb: 1.0, key: 0.08, fill: 0.05, keyCol: 0xffffff, fillCol: 0xffffff, ambCol: 0xffffff }
    };
    var lp = presets[state.lightPreset] || presets.studio;
    // 如果用户手动拖动过滑块，使用 state.ambient/keyLight/fillLight（在预设切换时已写入 state）
    ambientLight.intensity = state.ambient;
    ambientLight.color.setHex(lp.ambCol);
    keyLight.intensity = state.keyLight;
    keyLight.color.setHex(lp.keyCol);
    fillLight.intensity = state.fillLight;
    fillLight.color.setHex(lp.fillCol);

    // 背景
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
    modelRoot.rotation.set(
      state.rotX * DEG,
      state.rotY * DEG,
      state.rotZ * DEG
    );

    // 辅助线显示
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
      // 复制一份再处理，避免破坏原始结构或多次翻转出错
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
          // 交换顶点 1 和 2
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
      // 反转法线方向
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
  function frameCamera() {
    var box = new THREE.Box3().setFromObject(modelRoot);
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);
    var maxDim = Math.max(size.x, size.y, size.z, 1);
    var dist = maxDim / (2 * Math.tan((camera.fov * DEG) / 2)) * 1.7;

    controls.target.copy(center);
    camera.position.set(center.x + dist * 0.72, center.y + dist * 0.55, center.z + dist * 0.78);
    camera.near = Math.max(0.01, dist / 500);
    camera.far = Math.max(1000, dist * 20);
    camera.updateProjectionMatrix();
    controls.update();
  }

  function setCameraView(view) {
    if (!state.meshes.length) return;
    var box = new THREE.Box3().setFromObject(modelRoot);
    var size = new THREE.Vector3();
    box.getSize(size);
    var center = new THREE.Vector3();
    box.getCenter(center);
    var maxDim = Math.max(size.x, size.y, size.z, 1);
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
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    controls.update();

    Array.prototype.forEach.call($('mdl-view-grid').children, function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
    toast('视角：' + (view === 'reset' ? '等轴恢复' : view));
  }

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

    reader.onerror = function () {
      toast('读取文件失败');
    };

    if (ext === 'obj' || (ext === 'gltf' && !file.name.toLowerCase().endsWith('.glb'))) {
      // OBJ 和 .gltf 文本
      reader.onload = function (ev) {
        try {
          if (ext === 'obj') {
            if (typeof THREE.OBJLoader === 'undefined') { toast('OBJLoader 未加载'); return; }
            var objLoader = new THREE.OBJLoader();
            var obj = objLoader.parse(String(ev.target.result || ''));
            clearModel();
            modelRoot.add(obj);
            state.modelName = name;
            state.fileType = 'OBJ';
            normalizeAndPrepare(obj);
          } else {
            if (typeof THREE.GLTFLoader === 'undefined') { toast('GLTFLoader 未加载'); return; }
            var gltfLoader = new THREE.GLTFLoader();
            gltfLoader.parse(ev.target.result, '', function (gltf) {
              clearModel();
              modelRoot.add(gltf.scene || gltf.scenes[0]);
              state.modelName = name;
              state.fileType = 'GLTF';
              normalizeAndPrepare(gltf.scene || gltf.scenes[0]);
              finishLoad();
            }, function (err) {
              toast('GLTF 解析失败：' + (err && err.message || err));
            });
            return;
          }
          finishLoad();
        } catch (err) {
          toast('模型解析失败：' + (err && err.message || err));
        }
      };
      reader.readAsText(file);
    } else {
      // STL / GLB 二进制 ArrayBuffer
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
            state.modelName = name;
            state.fileType = 'STL';
            normalizeAndPrepare(mesh);
          } else if (ext === 'glb') {
            if (typeof THREE.GLTFLoader === 'undefined') { toast('GLTFLoader 未加载'); return; }
            var gltfLoader2 = new THREE.GLTFLoader();
            gltfLoader2.parse(buf, '', function (gltf) {
              clearModel();
              var root = gltf.scene || gltf.scenes[0];
              modelRoot.add(root);
              state.modelName = name;
              state.fileType = 'GLB';
              normalizeAndPrepare(root);
              finishLoad();
            }, function (err) {
              toast('GLB 解析失败：' + (err && err.message || err));
            });
            return;
          } else {
            // 尝试当 GLTF 文本解析
            var gltfLoader3 = new THREE.GLTFLoader();
            var text = new TextDecoder('utf-8').decode(buf);
            gltfLoader3.parse(text, '', function (gltf) {
              clearModel();
              var root2 = gltf.scene || gltf.scenes[0];
              modelRoot.add(root2);
              state.modelName = name;
              state.fileType = 'GLTF';
              normalizeAndPrepare(root2);
              finishLoad();
            }, function (err) {
              toast('模型解析失败：' + (err && err.message || err));
            });
            return;
          }
          finishLoad();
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
      frameCamera();
      $('mdl-overlay-hint').classList.add('hidden');
      pushHistory();
      toast('已载入：' + name);
    }
  }

  /* 拖拽与选择 */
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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });

  // 整个画布区域也支持拖入
  wrapEl.addEventListener('dragover', function (e) { e.preventDefault(); });
  wrapEl.addEventListener('drop', function (e) {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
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
      { k: '网格对象数', v: state.meshes.length }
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
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'model_viewer_history_v1';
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
      // 用当前场景背景或默认色铺底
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

  $('mdl-download-html').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    var canvas = captureCanvas(2, false);
    var pngUrl = canvas.toDataURL('image/png');
    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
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
    downloadFile(html, 'model-preview-' + Date.now() + '.html', 'text/html;charset=utf-8');
    toast('已下载独立 HTML 预览报告');
  });

  $('mdl-copy-json').addEventListener('click', function () {
    if (!state.meshes.length) { toast('请先加载模型'); return; }
    var payload = {
      modelName: state.modelName,
      fileType: state.fileType,
      vertices: state.vertices,
      triangles: state.triangles,
      bbox: state.bboxSize,
      render: {
        mode: state.mode,
        color: state.color,
        metalness: state.metalness,
        roughness: state.roughness,
        opacity: state.opacity,
        wireColor: state.wireColor,
        lightPreset: state.lightPreset,
        bgPreset: state.bgPreset
      },
      transform: {
        scale: state.scale,
        yOffset: state.yOffset,
        rotX: state.rotX,
        rotY: state.rotY,
        rotZ: state.rotZ
      }
    };
    copyText(JSON.stringify(payload, null, 2));
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  $('mdl-demo-grid').addEventListener('click', function (e) {
    var btn = e.target.closest('.mdl-tab');
    if (!btn) return;
    buildDemoModel(btn.dataset.demo);
    $('mdl-overlay-hint').classList.add('hidden');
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
    if (btn.dataset.view === 'reset') {
      setCameraView('iso');
    } else {
      setCameraView(btn.dataset.view);
    }
  });

  // 参数控件
  var bindIds = [
    'mdl-auto-rotate', 'mdl-rotate-speed',
    'mdl-double-side', 'mdl-shadows', 'mdl-grid', 'mdl-axes', 'mdl-bbox',
    'mdl-color', 'mdl-metalness', 'mdl-roughness', 'mdl-opacity',
    'mdl-emissive', 'mdl-wire-color', 'mdl-wire-opacity',
    'mdl-light-preset', 'mdl-bg-preset', 'mdl-bg-color',
    'mdl-ambient', 'mdl-key-light', 'mdl-fill-light',
    'mdl-scale', 'mdl-y-offset', 'mdl-rot-x', 'mdl-rot-y', 'mdl-rot-z'
  ];

  // 灯光预设应用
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
      // 更新数值显示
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
          if (id === 'mdl-rot-x' || id === 'mdl-rot-y' || id === 'mdl-rot-z') {
            labelEl.textContent = v + '°';
          } else {
            labelEl.textContent = v.toFixed(valMap[id][1]);
          }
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
    frameCamera();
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

    // 若包围盒显示，持续更新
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

  /* 窗口尺寸变化 */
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
      frameCamera();
      toast('已重置视角');
    } else if (e.key === 'w' || e.key === 'W') {
      var modes = ['solid', 'wireframe', 'solid-wire', 'normal'];
      var idx = modes.indexOf(state.mode);
      state.mode = modes[(idx + 1) % modes.length];
      syncUIFromState();
      applyMaterials();
      updateExtraInfo();
      toast('渲染模式：' + state.mode);
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      $('mdl-download-png').click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  syncUIFromState();
  renderHistory();
  buildDemoModel('knot');
  animate();
})();
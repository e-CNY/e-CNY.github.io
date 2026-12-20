/* js/physics-sandbox.js —— 物理沙盒模拟器（升级版：poly-decomp + 约束场景 + GIF 录制） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 库检查与初始化
   * ============================================================ */
  if (typeof window.Matter === 'undefined') {
    $('canvasContainer').innerHTML = '<div style="color:#888;padding:40px;text-align:center;">⚠️ matter.min.js 未加载，请检查 js/libs/matter.min.js</div>';
    return;
  }

  var Engine = Matter.Engine;
  var Render = Matter.Render;
  var Runner = Matter.Runner;
  var Bodies = Matter.Bodies;
  var Body = Matter.Body;
  var Composite = Matter.Composite;
  var Composites = Matter.Composites;
  var Constraint = Matter.Constraint;
  var Events = Matter.Events;
  var Mouse = Matter.Mouse;
  var MouseConstraint = Matter.MouseConstraint;
  var Common = Matter.Common;
  var Vector = Matter.Vector;
  var Vertices = Matter.Vertices;

  // 关键：接入 poly-decomp，消除凹多边形警告并正确分解凹多边形
  if (typeof window.decomp !== 'undefined' && Common && typeof Common.setDecomp === 'function') {
    try { Common.setDecomp(window.decomp); } catch (e) {}
  }

  /* ============================================================
   * 常量
   * ============================================================ */
  var W = 960, H = 600;
  var WALL_THICK = 80;
  var MAX_BODIES = 320;

  var PALETTE = [
    '#556270', '#4ECDC4', '#C7F464', '#FF6B6B', '#C44D58',
    '#F8F4A6', '#6FA8DC', '#F6B26B', '#93C47D', '#8E7CC3',
    '#F1C232', '#E06666', '#6CC4E6', '#B4A7D6', '#FFD966'
  ];

  var EMOJIS = [
    '😀', '😎', '🐶', '🐱', '🐸', '🐼', '🦊', '🐰', '🐯', '🦁',
    '🍎', '🍕', '⚽', '🎈', '⭐', '❤️', '🔥', '💧', '🍔', '🍩',
    '🚀', '🌟', '🧊', '🍉', '🎁', '🎵'
  ];

  /* 材质预设 */
  var MATERIALS = {
    standard: { friction: 0.1,  restitution: 0.25, frictionAir: 0.01, density: 0.001,  color: null },
    rubber:   { friction: 0.2,  restitution: 0.9,  frictionAir: 0.005, density: 0.0012, color: '#ef4444' },
    wood:     { friction: 0.75, restitution: 0.12, frictionAir: 0.01, density: 0.0015, color: '#b7791f' },
    ice:      { friction: 0.01, restitution: 0.08, frictionAir: 0.004, density: 0.0009, color: '#93c5fd' },
    steel:    { friction: 0.25, restitution: 0.05, frictionAir: 0.002, density: 0.005,  color: '#64748b' },
    balloon:  { friction: 0.05, restitution: 0.8,  frictionAir: 0.06,  density: 0.00025, color: '#f472b6' }
  };

  /* ============================================================
   * 状态
   * ============================================================ */
  var mode = 'create';
  var currentShape = 'square';
  var currentEmoji = '😀';
  var currentMaterial = 'standard';
  var currentScene = 'standard';
  var blackhole = null;
  var fountain = null;
  var paused = false;
  var fps = 60;
  var framesThisSec = 0;
  var lastFpsCheck = performance.now();

  /* ============================================================
   * Engine / Render / Runner
   * ============================================================ */
  var engine = Engine.create();
  engine.gravity.x = 0;
  engine.gravity.y = 1;

  var render = Render.create({
    element: $('canvasContainer'),
    engine: engine,
    options: {
      width: W,
      height: H,
      wireframes: false,
      background: '#fdf8ec',
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
    }
  });
  Render.run(render);

  var runner = Runner.create();
  Runner.run(runner, engine);

  /* 鼠标约束 */
  var mouse = Mouse.create(render.canvas);
  var mouseConstraint = MouseConstraint.create(engine, {
    mouse: mouse,
    constraint: {
      stiffness: 0.16,
      damping: 0.08,
      render: { visible: false }
    }
  });
  Composite.add(engine.world, mouseConstraint);
  render.mouse = mouse;

  // 去掉鼠标滚轮对页面滚动的劫持
  if (mouse.element && mouse.mousewheel) {
    try {
      mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
      mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);
    } catch (e) {}
  }

  /* 四周墙壁 */
  var wallOptions = {
    isStatic: true,
    friction: 0.4,
    restitution: 0.2,
    render: { fillStyle: '#c9bda6', strokeStyle: '#a0947c', lineWidth: 1 }
  };
  var walls = {
    top:    Bodies.rectangle(W / 2, -WALL_THICK / 2, W + WALL_THICK * 2, WALL_THICK, wallOptions),
    bottom: Bodies.rectangle(W / 2, H + WALL_THICK / 2, W + WALL_THICK * 2, WALL_THICK, wallOptions),
    left:   Bodies.rectangle(-WALL_THICK / 2, H / 2, WALL_THICK, H + WALL_THICK * 2, wallOptions),
    right:  Bodies.rectangle(W + WALL_THICK / 2, H / 2, WALL_THICK, H + WALL_THICK * 2, wallOptions)
  };
  Composite.add(engine.world, [walls.top, walls.bottom, walls.left, walls.right]);

  /* ============================================================
   * 工具
   * ============================================================ */
  function toast(msg) {
    var el = $('ps-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function randomColor() {
    return PALETTE[Math.floor(Math.random() * PALETTE.length)];
  }
  function randomEmoji() {
    return EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ============================================================
   * 物体工厂（支持凹多边形与复合体）
   * ============================================================ */
  function baseOptions(color) {
    var mat = MATERIALS[currentMaterial] || MATERIALS.standard;
    var friction = parseFloat($('friction').value);
    var restitution = parseFloat($('restitution').value);
    var frictionAir = parseFloat($('frictionAir').value);
    var density = parseFloat($('density').value);

    // 材质预设会混合当前滑块，但高弹/冰块等保留特征
    var f = isNaN(friction) ? mat.friction : (mat.friction * 0.5 + friction * 0.5);
    var r = isNaN(restitution) ? mat.restitution : (mat.restitution * 0.5 + restitution * 0.5);
    var fa = isNaN(frictionAir) ? mat.frictionAir : (mat.frictionAir * 0.5 + frictionAir * 0.5);
    var d = isNaN(density) ? mat.density : (mat.density * 0.5 + density * 0.5);

    if (currentMaterial === 'rubber') { r = Math.max(r, 0.88); f = 0.18; }
    if (currentMaterial === 'ice')    { f = 0.012; r = Math.min(r, 0.12); fa = 0.004; }
    if (currentMaterial === 'balloon') { d = Math.max(0.00022, d * 0.35); fa = 0.055; r = 0.82; }
    if (currentMaterial === 'wood')   { f = 0.72; r = Math.min(r, 0.16); }
    if (currentMaterial === 'steel')  { d = Math.max(0.0045, d * 2.2); r = Math.min(r, 0.08); }

    var fill = mat.color && currentMaterial !== 'standard' ? mat.color : (color || randomColor());

    return {
      render: {
        fillStyle: fill,
        strokeStyle: 'rgba(0,0,0,0.18)',
        lineWidth: 1
      },
      friction: clamp(f, 0, 1),
      restitution: clamp(r, 0, 1),
      frictionAir: clamp(fa, 0, 0.2),
      density: clamp(d, 0.0001, 0.02),
      slop: 0.02
    };
  }

  function makePolygon(x, y, radius, sides, options) {
    var verts = [];
    for (var i = 0; i < sides; i++) {
      var angle = i * 2 * Math.PI / sides - Math.PI / 2;
      verts.push({ x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) });
    }
    return Bodies.fromVertices(x, y, [verts], options, true, 0.01, 10);
  }

  function makeStar(x, y, outerR, innerR, points, options) {
    var verts = [];
    for (var i = 0; i < points * 2; i++) {
      var r = (i % 2 === 0) ? outerR : innerR;
      var angle = i * Math.PI / points - Math.PI / 2;
      verts.push({ x: x + r * Math.cos(angle), y: y + r * Math.sin(angle) });
    }
    // 使用 decomp 把凹多边形拆分为凸包
    return Bodies.fromVertices(x, y, [verts], options, true, 0.01, 10);
  }

  function makeCross(x, y, size, options) {
    var t = Math.max(4, size / 3);
    return Body.create({
      parts: [
        Bodies.rectangle(x, y, size, t, options),
        Bodies.rectangle(x, y, t, size, options)
      ]
    });
  }

  function makeCapsule(x, y, size, options) {
    var r = size / 4;
    var w = size;
    var h = size / 2;
    return Body.create({
      parts: [
        Bodies.rectangle(x, y, w, h, options),
        Bodies.circle(x - w / 2 + r, y, r, options),
        Bodies.circle(x + w / 2 - r, y, r, options)
      ]
    });
  }

  function makeHourglass(x, y, size, options) {
    var s = size / 2;
    var verts = [
      { x: x - s, y: y - s },
      { x: x + s, y: y - s },
      { x: x + s / 4, y: y },
      { x: x + s, y: y + s },
      { x: x - s, y: y + s },
      { x: x - s / 4, y: y }
    ];
    return Bodies.fromVertices(x, y, [verts], options, true, 0.01, 10);
  }

  function makeRing(x, y, size, options) {
    var parts = [];
    var outerR = size / 2;
    var segs = 10;
    var thick = Math.max(5, size * 0.22);
    var rMid = outerR - thick / 2;
    for (var i = 0; i < segs; i++) {
      var a = (i / segs) * Math.PI * 2;
      var bx = x + Math.cos(a) * rMid;
      var by = y + Math.sin(a) * rMid;
      var seg = Bodies.rectangle(bx, by, thick, size * 0.42, options);
      Body.setAngle(seg, a + Math.PI / 2);
      parts.push(seg);
    }
    return Body.create({ parts: parts });
  }

  function makeGear(x, y, size, options) {
    var parts = [];
    var coreR = size * 0.32;
    parts.push(Bodies.circle(x, y, coreR, options));
    var teeth = 8;
    for (var i = 0; i < teeth; i++) {
      var a = (i / teeth) * Math.PI * 2;
      var tx = x + Math.cos(a) * size * 0.42;
      var ty = y + Math.sin(a) * size * 0.42;
      var tooth = Bodies.rectangle(tx, ty, size * 0.24, size * 0.18, options);
      Body.setAngle(tooth, a);
      parts.push(tooth);
    }
    return Body.create({ parts: parts });
  }

  /* 形状定义表（18 种） */
  var SHAPES = {
    square:    { name: '方块',   icon: '⬛', create: function (x, y, s, o) { return Bodies.rectangle(x, y, s, s, o); } },
    circle:    { name: '圆球',   icon: '⚫', create: function (x, y, s, o) { return Bodies.circle(x, y, s / 2, o); } },
    triangle:  { name: '三角',   icon: '🔺', create: function (x, y, s, o) {
      var r = s / 2, verts = [];
      for (var i = 0; i < 3; i++) {
        var a = i * 2 * Math.PI / 3 - Math.PI / 2;
        verts.push({ x: x + r * Math.cos(a), y: y + r * Math.sin(a) });
      }
      return Bodies.fromVertices(x, y, [verts], o, true, 0.01, 10);
    } },
    pentagon:  { name: '五边形', icon: '⬟', create: function (x, y, s, o) { return makePolygon(x, y, s / 2, 5, o); } },
    hexagon:   { name: '六边形', icon: '⬢', create: function (x, y, s, o) { return makePolygon(x, y, s / 2, 6, o); } },
    octagon:   { name: '八边形', icon: '⯃', create: function (x, y, s, o) { return makePolygon(x, y, s / 2, 8, o); } },
    star:      { name: '五角星', icon: '⭐', create: function (x, y, s, o) { return makeStar(x, y, s / 2, s / 5, 5, o); } },
    cross:     { name: '十字',   icon: '➕', create: function (x, y, s, o) { return makeCross(x, y, s, o); } },
    hourglass: { name: '沙漏',   icon: '⏳', create: function (x, y, s, o) { return makeHourglass(x, y, s, o); } },
    trapezoid: { name: '梯形',   icon: '⏢', create: function (x, y, s, o) { return Bodies.trapezoid(x, y, s, s, 0.5, o); } },
    bar:       { name: '长条',   icon: '▬', create: function (x, y, s, o) { return Bodies.rectangle(x, y, s * 1.5, s / 3, o); } },
    capsule:   { name: '胶囊',   icon: '💊', create: function (x, y, s, o) { return makeCapsule(x, y, s, o); } },
    ring:      { name: '圆环',   icon: '⭕', create: function (x, y, s, o) { return makeRing(x, y, s, o); } },
    gear:      { name: '齿轮',   icon: '⚙️', create: function (x, y, s, o) { return makeGear(x, y, s, o); } },
    bouncy:    { name: '弹力球', icon: '🎾', create: function (x, y, s, o) {
      var oo = Object.assign({}, o, { restitution: 0.95, friction: 0.02 });
      return Bodies.circle(x, y, s / 2, oo);
    } },
    wood:      { name: '木块',   icon: '🪵', create: function (x, y, s, o) {
      var oo = Object.assign({}, o, { friction: 0.82, restitution: 0.08 });
      return Bodies.rectangle(x, y, s * 1.4, s, oo);
    } },
    domino:    { name: '多米诺', icon: '🁣', create: function (x, y, s, o) {
      return Bodies.rectangle(x, y, Math.max(8, s * 0.32), s * 1.15, o);
    } },
    emoji:     { name: 'Emoji',  icon: '😀', create: function (x, y, s, o) {
      var oo = Object.assign({}, o, {
        render: { fillStyle: 'rgba(0,0,0,0)', strokeStyle: 'rgba(0,0,0,0)' }
      });
      var b = Bodies.circle(x, y, s / 2, oo);
      b.plugin = { shape: 'emoji', emoji: currentEmoji, size: s };
      return b;
    } }
  };

  /* ============================================================
   * 约束管理辅助
   * ============================================================ */
  function isWorldStaticBody(b) {
    return b === walls.top || b === walls.bottom || b === walls.left || b === walls.right;
  }

  function removeBodyAndConstraints(body) {
    if (!body || isWorldStaticBody(body)) return;
    var cons = Composite.allConstraints(engine.world);
    for (var i = cons.length - 1; i >= 0; i--) {
      var c = cons[i];
      if (c === mouseConstraint.constraint) continue;
      if (c.bodyA === body || c.bodyB === body) {
        Composite.remove(engine.world, c);
      }
    }
    Composite.remove(engine.world, body);
  }

  function clearDynamicWorld() {
    var bodies = Composite.allBodies(engine.world);
    for (var i = bodies.length - 1; i >= 0; i--) {
      var b = bodies[i];
      if (b.isStatic || isWorldStaticBody(b)) continue;
      Composite.remove(engine.world, b);
    }
    var cons = Composite.allConstraints(engine.world);
    for (var j = cons.length - 1; j >= 0; j--) {
      if (cons[j] === mouseConstraint.constraint) continue;
      Composite.remove(engine.world, cons[j]);
    }
    blackhole = null;
    fountain = null;
  }

  function countDynamicBodies() {
    var all = Composite.allBodies(engine.world);
    var count = 0;
    for (var i = 0; i < all.length; i++) {
      if (!all[i].isStatic && !isWorldStaticBody(all[i])) count++;
    }
    return count;
  }

  function countCustomConstraints() {
    var cons = Composite.allConstraints(engine.world);
    var count = 0;
    for (var i = 0; i < cons.length; i++) {
      if (cons[i] !== mouseConstraint.constraint) count++;
    }
    return count;
  }

  /* ============================================================
   * 创建物体
   * ============================================================ */
  function createShapeAt(x, y, overrideShape) {
    if (countDynamicBodies() >= MAX_BODIES) {
      toast('物体数量已达上限 ' + MAX_BODIES);
      return null;
    }
    var size = parseInt($('sizeRange').value, 10) || 30;
    var color = randomColor();
    var opts = baseOptions(color);
    var shapeId = overrideShape || currentShape;
    var shape = SHAPES[shapeId];
    if (!shape) return null;

    try {
      var body = shape.create(x, y, size, opts);
      if (!body) return null;
      body.plugin = Object.assign({}, body.plugin, {
        shape: shapeId,
        size: size,
        material: currentMaterial,
        color: opts.render.fillStyle
      });
      Composite.add(engine.world, body);
      return body;
    } catch (e) {
      if (window.console) console.error(e);
      return null;
    }
  }

  /* ============================================================
   * 画布点击交互
   * ============================================================ */
  function getCanvasPoint(e) {
    var rect = render.canvas.getBoundingClientRect();
    var scaleX = render.canvas.width / rect.width;
    var scaleY = render.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  render.canvas.addEventListener('click', function (e) {
    var pt = getCanvasPoint(e);
    var x = pt.x, y = pt.y;

    if (x < 16 || x > W - 16 || y < 16 || y > H - 16) return;

    if (mode === 'create') {
      var batch = parseInt($('batchCount').value, 10) || 1;
      if (batch > 1) {
        for (var k = 0; k < batch; k++) {
          var ox = x + (Math.random() - 0.5) * 80;
          var oy = y + (Math.random() - 0.5) * 60;
          createShapeAt(clamp(ox, 30, W - 30), clamp(oy, 30, H - 30));
        }
      } else {
        createShapeAt(x, y);
      }
    } else if (mode === 'explode') {
      triggerExplosion(x, y);
    } else if (mode === 'blackhole') {
      blackhole = { x: x, y: y, radius: 320 };
      toast('黑洞已放置，6 秒后自动关闭');
      setTimeout(function () {
        if (blackhole && blackhole.x === x && blackhole.y === y) blackhole = null;
      }, 6000);
    } else if (mode === 'fountain') {
      fountain = { x: x, y: y };
      toast('喷泉已放置，6 秒后自动关闭');
      setTimeout(function () { fountain = null; }, 6000);
    } else if (mode === 'delete') {
      var bodies = Composite.allBodies(engine.world);
      for (var i = bodies.length - 1; i >= 0; i--) {
        var b = bodies[i];
        if (b.isStatic || isWorldStaticBody(b)) continue;
        var parts = b.parts.length > 1 ? b.parts : [b];
        var hit = false;
        for (var p = 0; p < parts.length; p++) {
          if (Vertices.contains(parts[p].vertices, { x: x, y: y })) { hit = true; break; }
        }
        if (hit) {
          removeBodyAndConstraints(b);
          break;
        }
      }
    }
  });

  function triggerExplosion(cx, cy) {
    var bodies = Composite.allBodies(engine.world);
    var count = 0;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.isStatic || isWorldStaticBody(b)) continue;
      var dx = b.position.x - cx;
      var dy = b.position.y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var force = 0.055 / (dist * 0.004 + 1);
      Body.applyForce(b, b.position, {
        x: (dx / dist) * force * b.mass,
        y: (dy / dist) * force * b.mass
      });
      count++;
    }
    toast('💥 爆炸影响了 ' + count + ' 个物体');
  }

  /* ============================================================
   * 每帧效果：黑洞 / 喷泉 / 风力
   * ============================================================ */
  Events.on(engine, 'beforeUpdate', function () {
    // 黑洞
    if (blackhole) {
      var bodies = Composite.allBodies(engine.world);
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.isStatic || isWorldStaticBody(b)) continue;
        var dx = blackhole.x - b.position.x;
        var dy = blackhole.y - b.position.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < blackhole.radius) {
          var force = 0.0022 * b.mass / (dist * 0.005 + 1);
          Body.applyForce(b, b.position, { x: dx / dist * force, y: dy / dist * force });
        }
      }
    }

    // 喷泉
    if (fountain) {
      if (Math.random() < 0.38 && countDynamicBodies() < MAX_BODIES) {
        var fx = fountain.x + (Math.random() - 0.5) * 28;
        var fy = fountain.y + (Math.random() - 0.5) * 10;
        var s = 10 + Math.random() * 12;
        var opts = baseOptions(randomColor());
        var ball = Bodies.circle(fx, fy, s / 2, opts);
        ball.plugin = { shape: 'circle', size: s, material: currentMaterial, color: opts.render.fillStyle };
        Body.setVelocity(ball, { x: (Math.random() - 0.5) * 6, y: -6 - Math.random() * 6 });
        Composite.add(engine.world, ball);
      }
    }

    // 风力
    var windDir = $('windDir').value;
    if (windDir !== 'none') {
      var wf = parseFloat($('windForce').value) || 0;
      var wx = 0, wy = 0;
      if (windDir === 'right') wx = wf;
      else if (windDir === 'left') wx = -wf;
      else if (windDir === 'up') wy = -wf;
      else if (windDir === 'down') wy = wf;
      var allB = Composite.allBodies(engine.world);
      for (var j = 0; j < allB.length; j++) {
        var body = allB[j];
        if (body.isStatic || isWorldStaticBody(body)) continue;
        Body.applyForce(body, body.position, { x: wx * body.mass, y: wy * body.mass });
      }
    }
  });

  /* ============================================================
   * 自定义渲染：Emoji、约束线、速度线
   * ============================================================ */
  Events.on(render, 'afterRender', function () {
    var ctx = render.context;
    var bodies = Composite.allBodies(engine.world);
    var showTrails = $('showTrails').checked;
    var showConstraints = $('showConstraints').checked;

    // Emoji
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (!b.plugin || !b.plugin.emoji) continue;
      var size = b.plugin.size || 30;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      ctx.font = (size * 0.85) + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.plugin.emoji, 0, 0);
      ctx.restore();
    }

    // 速度指示线
    if (showTrails) {
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
      for (var t = 0; t < bodies.length; t++) {
        var bt = bodies[t];
        if (bt.isStatic || isWorldStaticBody(bt)) continue;
        var vx = bt.velocity.x, vy = bt.velocity.y;
        var speed = Math.sqrt(vx * vx + vy * vy);
        if (speed < 0.8) continue;
        var len = Math.min(45, speed * 5);
        var ux = vx / speed, uy = vy / speed;
        ctx.beginPath();
        ctx.moveTo(bt.position.x, bt.position.y);
        ctx.lineTo(bt.position.x + ux * len, bt.position.y + uy * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 约束/链条线
    if (showConstraints) {
      var cons = Composite.allConstraints(engine.world);
      ctx.save();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(138, 90, 43, 0.65)';
      for (var c = 0; c < cons.length; c++) {
        var con = cons[c];
        if (con === mouseConstraint.constraint) continue;
        var pA = con.bodyA ? Vector.add(con.bodyA.position, con.pointA) : con.pointA;
        var pB = con.bodyB ? Vector.add(con.bodyB.position, con.pointB) : con.pointB;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();

        // 锚点小圆
        ctx.fillStyle = 'rgba(138, 90, 43, 0.85)';
        ctx.beginPath();
        ctx.arc(pA.x, pA.y, 2.5, 0, Math.PI * 2);
        ctx.arc(pB.x, pB.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  });

  /* ============================================================
   * FPS 与统计
   * ============================================================ */
  Events.on(engine, 'afterUpdate', function () {
    framesThisSec++;
    var now = performance.now();
    if (now - lastFpsCheck >= 1000) {
      fps = Math.round(framesThisSec * 1000 / (now - lastFpsCheck));
      framesThisSec = 0;
      lastFpsCheck = now;
      updateStats();
    }
  });

  function updateStats() {
    $('stats').textContent =
      '物体 ' + countDynamicBodies() + ' · 约束 ' + countCustomConstraints() + ' · FPS ' + fps;
  }

  /* ============================================================
   * UI 构建
   * ============================================================ */
  function buildShapeGrid() {
    var html = '';
    Object.keys(SHAPES).forEach(function (id) {
      var s = SHAPES[id];
      html += '<button class="ps-shape' + (id === currentShape ? ' active' : '') +
        '" data-shape="' + id + '">' +
        '<span class="ps-shape-icon">' + s.icon + '</span>' +
        '<span>' + s.name + '</span>' +
        '</button>';
    });
    $('shapeGrid').innerHTML = html;
  }

  $('shapeGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ps-shape');
    if (!btn) return;
    currentShape = btn.dataset.shape;
    if (currentShape === 'emoji') currentEmoji = randomEmoji();
    buildShapeGrid();
  });

  $('matGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ps-mat');
    if (!btn) return;
    currentMaterial = btn.dataset.mat;
    Array.prototype.forEach.call($('matGrid').children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    toast('材质：' + btn.textContent);
  });

  $('modeGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ps-mode');
    if (!btn) return;
    setMode(btn.dataset.mode);
  });

  function setMode(m) {
    mode = m;
    var btns = $('modeGrid').querySelectorAll('.ps-mode');
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.toggle('active', b.dataset.mode === m);
    });
    var hints = {
      create: '点击画布生成物体 · 拖动物体可以抓取',
      drag: '直接拖动任意物体',
      delete: '点击要删除的物体（会自动清理关联约束）',
      explode: '点击任意位置产生爆炸冲击',
      blackhole: '点击放置黑洞，吸引周围物体（6秒后消失）',
      fountain: '点击放置喷泉，持续发射小球（6秒后消失）'
    };
    $('psHint').textContent = hints[m] || '';
    if (mouseConstraint) {
      mouseConstraint.collisionFilter.mask = (m === 'drag' || m === 'create') ? 0xFFFFFFFF : 0;
    }
  }

  /* 尺寸/批量滑块 */
  $('sizeRange').addEventListener('input', function () {
    $('sizeVal').textContent = this.value;
  });
  $('batchCount').addEventListener('input', function () {
    $('batchCountVal').textContent = this.value;
  });

  /* 物理参数 */
  $('gravX').addEventListener('input', function () {
    engine.gravity.x = parseFloat(this.value);
    $('gravXVal').textContent = parseFloat(this.value).toFixed(2);
  });
  $('gravY').addEventListener('input', function () {
    engine.gravity.y = parseFloat(this.value);
    $('gravYVal').textContent = parseFloat(this.value).toFixed(2);
  });
  $('timeScale').addEventListener('input', function () {
    engine.timing.timeScale = parseFloat(this.value);
    $('timeScaleVal').textContent = parseFloat(this.value).toFixed(1) + 'x';
  });
  ['friction', 'restitution', 'frictionAir', 'density'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      $(id + 'Val').textContent = this.value;
      var v = parseFloat(this.value);
      var bodies = Composite.allBodies(engine.world);
      for (var i = 0; i < bodies.length; i++) {
        if (bodies[i].isStatic || isWorldStaticBody(bodies[i])) continue;
        if (id === 'friction') bodies[i].friction = v;
        if (id === 'restitution') bodies[i].restitution = v;
        if (id === 'frictionAir') bodies[i].frictionAir = v;
        if (id === 'density') { bodies[i].density = v; Body.setDensity(bodies[i], v); }
      }
    });
  });
  $('windForce').addEventListener('input', function () {
    $('windForceVal').textContent = Number(this.value).toExponential(1);
  });

  /* ============================================================
   * 场景预设
   * ============================================================ */
  $('sceneGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ps-scene');
    if (!btn) return;
    currentScene = btn.dataset.scene;
    applyScene(currentScene);
    toast('已切换到：' + btn.textContent);
    pushHistorySnapshot();
  });

  function applyScene(scene) {
    clearDynamicWorld();
    engine.gravity.x = 0;
    engine.gravity.y = 1;
    engine.timing.timeScale = 1;

    if (scene === 'standard') {
      // 默认重力
    } else if (scene === 'space') {
      engine.gravity.x = 0;
      engine.gravity.y = 0;
    } else if (scene === 'moon') {
      engine.gravity.x = 0;
      engine.gravity.y = 0.16;
    } else if (scene === 'balls') {
      for (var i = 0; i < 26; i++) {
        var x = 90 + Math.random() * (W - 180);
        var y = 40 + Math.random() * 260;
        var size = 18 + Math.random() * 42;
        var color = randomColor();
        var opts = baseOptions(color);
        var b = Bodies.circle(x, y, size / 2, opts);
        b.plugin = { shape: 'circle', size: size, material: currentMaterial, color: opts.render.fillStyle };
        Composite.add(engine.world, b);
      }
    } else if (scene === 'billiard') {
      engine.gravity.y = 0;
      for (var k = 0; k < 10; k++) {
        var bx = 180 + Math.random() * (W - 360);
        var by = 160 + Math.random() * (H - 320);
        var c2 = randomColor();
        var s2 = 30;
        var opts2 = baseOptions(c2);
        opts2.frictionAir = 0.012;
        opts2.restitution = 0.92;
        var bb = Bodies.circle(bx, by, s2 / 2, opts2);
        bb.plugin = { shape: 'circle', size: s2, material: 'rubber', color: opts2.render.fillStyle };
        Body.setVelocity(bb, { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14 });
        Composite.add(engine.world, bb);
      }
    } else if (scene === 'tower') {
      var baseX = W / 2 - 92;
      for (var row = 0; row < 9; row++) {
        for (var col = 0; col < 5; col++) {
          var tx = baseX + col * 40;
          var ty = H - 36 - row * 30;
          var c3 = randomColor();
          var o3 = baseOptions(c3);
          var tb = Bodies.rectangle(tx, ty, 36, 26, o3);
          tb.plugin = { shape: 'square', size: 36, material: currentMaterial, color: o3.render.fillStyle };
          Composite.add(engine.world, tb);
        }
      }
    } else if (scene === 'domino') {
      var startX = 130;
      var baseY = H - 60;
      for (var d = 0; d < 24; d++) {
        var o4 = baseOptions('#f59e0b');
        o4.friction = 0.5;
        var dom = Bodies.rectangle(startX + d * 30, baseY - 28, 10, 56, o4);
        dom.plugin = { shape: 'domino', size: 48, material: 'wood', color: o4.render.fillStyle };
        Composite.add(engine.world, dom);
      }
      // 起始推球
      var ob = baseOptions('#ef4444');
      var ball = Bodies.circle(startX - 60, baseY - 40, 16, ob);
      ball.plugin = { shape: 'circle', size: 32, material: 'steel', color: ob.render.fillStyle };
      Body.setVelocity(ball, { x: 16, y: 0 });
      Composite.add(engine.world, ball);
    } else if (scene === 'pyramid') {
      var rows = 7;
      var cubeW = 32, cubeH = 32;
      for (var r = 0; r < rows; r++) {
        var countInRow = rows - r;
        var startXp = W / 2 - (countInRow * (cubeW + 3)) / 2 + cubeW / 2;
        for (var c = 0; c < countInRow; c++) {
          var px = startXp + c * (cubeW + 3);
          var py = H - 30 - r * (cubeH + 2);
          var op = baseOptions(randomColor());
          var pb = Bodies.rectangle(px, py, cubeW, cubeH, op);
          pb.plugin = { shape: 'square', size: 32, material: currentMaterial, color: op.render.fillStyle };
          Composite.add(engine.world, pb);
        }
      }
    } else if (scene === 'pendulum') {
      var anchorX = W / 2;
      var anchorY = 90;
      var anchor = Bodies.circle(anchorX, anchorY, 8, { isStatic: true, render: { fillStyle: '#64748b' } });
      Composite.add(engine.world, anchor);

      var prevBody = anchor;
      var prevPoint = { x: 0, y: 0 };
      var segs = 5;
      for (var p = 0; p < segs; p++) {
        var o5 = baseOptions('#3b82f6');
        var link = Bodies.rectangle(anchorX + 20, anchorY + 60 + p * 62, 20, 56, o5);
        link.plugin = { shape: 'bar', size: 40, material: 'steel', color: o5.render.fillStyle };
        Composite.add(engine.world, link);

        var con = Constraint.create({
          bodyA: prevBody,
          pointA: prevPoint,
          bodyB: link,
          pointB: { x: 0, y: -28 },
          stiffness: 0.9,
          length: 2,
          render: { strokeStyle: '#8a5a2b', lineWidth: 2 }
        });
        Composite.add(engine.world, con);
        prevBody = link;
        prevPoint = { x: 0, y: 28 };
      }
      Body.setVelocity(prevBody, { x: 6, y: 0 });
    } else if (scene === 'seesaw') {
      var pivotX = W / 2;
      var pivotY = H - 170;
      var pivot = Bodies.circle(pivotX, pivotY, 14, {
        isStatic: true,
        render: { fillStyle: '#64748b' }
      });
      Composite.add(engine.world, pivot);

      var plankOpts = baseOptions('#b7791f');
      plankOpts.density = 0.002;
      var plank = Bodies.rectangle(pivotX, pivotY - 36, 360, 16, plankOpts);
      plank.plugin = { shape: 'bar', size: 120, material: 'wood', color: plankOpts.render.fillStyle };
      Composite.add(engine.world, plank);

      var hinge = Constraint.create({
        bodyA: pivot,
        bodyB: plank,
        pointA: { x: 0, y: 0 },
        pointB: { x: 0, y: -36 },
        stiffness: 1,
        length: 0,
        render: { visible: false }
      });
      Composite.add(engine.world, hinge);

      // 在跷跷板上方掉几个重球
      for (var sb = 0; sb < 4; sb++) {
        var so = baseOptions('#ef4444');
        so.density = 0.004;
        var ball2 = Bodies.circle(pivotX - 120 + sb * 80, pivotY - 260 - sb * 30, 16, so);
        ball2.plugin = { shape: 'circle', size: 32, material: 'steel', color: so.render.fillStyle };
        Composite.add(engine.world, ball2);
      }
    } else if (scene === 'chain') {
      var startCX = W / 2 - 180;
      var startCY = 90;
      var anchor2 = Bodies.circle(startCX, startCY, 8, { isStatic: true, render: { fillStyle: '#64748b' } });
      Composite.add(engine.world, anchor2);

      var count = 18;
      var linkW = 26, linkH = 16;
      var prev = anchor2;
      var prevP = { x: 0, y: 0 };
      for (var l = 0; l < count; l++) {
        var lo = baseOptions(randomColor());
        var lx = startCX + (l + 1) * (linkW + 4);
        var ly = startCY;
        var linkBody = Bodies.rectangle(lx, ly, linkW, linkH, lo);
        linkBody.plugin = { shape: 'bar', size: 26, material: 'steel', color: lo.render.fillStyle };
        Composite.add(engine.world, linkBody);

        var lcon = Constraint.create({
          bodyA: prev,
          pointA: prevP,
          bodyB: linkBody,
          pointB: { x: -linkW / 2, y: 0 },
          stiffness: 0.9,
          length: 4,
          render: { strokeStyle: '#8a5a2b', lineWidth: 1.5 }
        });
        Composite.add(engine.world, lcon);

        prev = linkBody;
        prevP = { x: linkW / 2, y: 0 };
      }
      // 给末端一点初始摆动
      if (prev && prev !== anchor2) Body.setVelocity(prev, { x: 4, y: 2 });
    } else if (scene === 'mix') {
      var ids = Object.keys(SHAPES);
      for (var m = 0; m < 28; m++) {
        var mmx = 60 + Math.random() * (W - 120);
        var mmy = 40 + Math.random() * (H - 220);
        var randShape = ids[Math.floor(Math.random() * ids.length)];
        var oldSize = $('sizeRange').value;
        var rSize = 20 + Math.random() * 40;
        $('sizeRange').value = rSize;
        if (randShape === 'emoji') currentEmoji = randomEmoji();
        createShapeAt(mmx, mmy, randShape);
        $('sizeRange').value = oldSize;
      }
    }

    // 同步重力滑块
    $('gravX').value = engine.gravity.x;
    $('gravY').value = engine.gravity.y;
    $('gravXVal').textContent = Number(engine.gravity.x).toFixed(2);
    $('gravYVal').textContent = Number(engine.gravity.y).toFixed(2);
    updateStats();
  }

  /* ============================================================
   * 按钮功能
   * ============================================================ */
  $('btnPause').addEventListener('click', function () {
    paused = !paused;
    if (paused) {
      Runner.stop(runner);
      this.textContent = '▶️ 继续';
    } else {
      Runner.run(runner, engine);
      this.textContent = '⏸️ 暂停';
    }
  });

  $('btnStep').addEventListener('click', function () {
    if (!paused) {
      paused = true;
      Runner.stop(runner);
      $('btnPause').textContent = '▶️ 继续';
    }
    Engine.update(engine, 1000 / 60);
    Render.world(render);
  });

  $('btnReset').addEventListener('click', function () {
    if (paused) {
      paused = false;
      Runner.run(runner, engine);
      $('btnPause').textContent = '⏸️ 暂停';
    }
    applyScene(currentScene);
    toast('已重置场景');
  });

  $('btnClear').addEventListener('click', function () {
    clearDynamicWorld();
    updateStats();
    toast('已清空物体与约束');
  });

  $('btnRandom').addEventListener('click', function () {
    var ids = Object.keys(SHAPES);
    var added = 0;
    for (var i = 0; i < 20; i++) {
      if (countDynamicBodies() >= MAX_BODIES) break;
      var x = 60 + Math.random() * (W - 120);
      var y = 60 + Math.random() * (H - 220);
      var shapeId = ids[Math.floor(Math.random() * ids.length)];
      if (shapeId === 'emoji') currentEmoji = randomEmoji();
      var oldSize = $('sizeRange').value;
      var size = 20 + Math.random() * 40;
      $('sizeRange').value = size;
      if (createShapeAt(x, y, shapeId)) added++;
      $('sizeRange').value = oldSize;
    }
    toast('随机添加了 ' + added + ' 个物体');
  });

  /* 截图 PNG */
  $('btnScreenshot').addEventListener('click', function () {
    renderCanvasFrame();
    var dataURL = render.canvas.toDataURL('image/png');
    downloadDataURL(dataURL, 'physics-sandbox-' + Date.now() + '.png');
    toast('已保存截图 PNG');
  });

  function renderCanvasFrame() {
    // 确保当前帧已绘制
    try { Render.world(render); } catch (e) {}
  }

  function downloadDataURL(dataURL, filename) {
    var a = document.createElement('a');
    a.href = dataURL;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  /* 录屏 WebM */
  $('btnRecord').addEventListener('click', function () {
    if (typeof MediaRecorder === 'undefined' || !render.canvas.captureStream) {
      toast('当前浏览器不支持 WebM 录屏');
      return;
    }
    try {
      var stream = render.canvas.captureStream(30);
      var chunks = [];
      var recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      recorder.ondataavailable = function (e) {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = function () {
        var blob = new Blob(chunks, { type: 'video/webm' });
        if (typeof window.saveAs === 'function') {
          window.saveAs(blob, 'physics-sandbox-' + Date.now() + '.webm');
        } else {
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'physics-sandbox-' + Date.now() + '.webm';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
        toast('已录制 5 秒 WebM');
      };
      recorder.start();
      toast('开始录制 WebM 5 秒...');
      setTimeout(function () { recorder.stop(); }, 5000);
    } catch (e) {
      toast('WebM 录屏失败：' + (e.message || e));
    }
  });

  /* 录制 GIF（gifshot） */
  $('btnRecordGif').addEventListener('click', function () {
    if (typeof window.gifshot === 'undefined') {
      toast('gifshot.min.js 未加载，无法导出 GIF');
      return;
    }
    var btn = this;
    if (btn.disabled) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '🎞️ 录制中...';

    var frames = [];
    var totalFrames = 20;      // 20 帧 × 125ms ≈ 2.5 秒
    var intervalMs = 125;
    var frameIdx = 0;

    var timer = setInterval(function () {
      try {
        Render.world(render);
        // 使用 jpeg 或 png dataURL；png 更清晰，但为了速度与内存可用 jpeg
        var dataUrl = render.canvas.toDataURL('image/jpeg', 0.85);
        frames.push(dataUrl);
      } catch (e) {}
      frameIdx++;
      btn.textContent = '🎞️ 捕获帧 ' + frameIdx + '/' + totalFrames;

      if (frameIdx >= totalFrames) {
        clearInterval(timer);
        toast('正在合成 GIF...');
        try {
          window.gifshot.createGIF({
            images: frames,
            gifWidth: 640,
            gifHeight: 400,
            interval: intervalMs / 1000,
            numWorkers: 2
          }, function (obj) {
            btn.disabled = false;
            btn.textContent = oldText;
            if (!obj.error && obj.image) {
              // 将 base64 dataURL 转为 Blob
              var byteString = atob(obj.image.split(',')[1]);
              var mimeString = 'image/gif';
              var ab = new ArrayBuffer(byteString.length);
              var ia = new Uint8Array(ab);
              for (var i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
              var blob = new Blob([ab], { type: mimeString });
              if (typeof window.saveAs === 'function') {
                window.saveAs(blob, 'physics-sandbox-' + Date.now() + '.gif');
              } else {
                downloadDataURL(obj.image, 'physics-sandbox-' + Date.now() + '.gif');
              }
              toast('已导出 GIF 动图');
            } else {
              toast('GIF 合成失败：' + (obj.errorMsg || '未知错误'));
            }
          });
        } catch (err) {
          btn.disabled = false;
          btn.textContent = oldText;
          toast('GIF 合成异常：' + (err.message || err));
        }
      }
    }, intervalMs);
  });

  /* ============================================================
   * 历史快照保存与恢复
   * ============================================================ */
  var HISTORY_KEY = 'physics_sandbox_history_v2';
  var historyData = [];
  try {
    var hs = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(hs)) historyData = hs.slice(0, 10);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 10))); } catch (e) {}
  }

  function captureSnapshot() {
    var bodies = Composite.allBodies(engine.world);
    var cons = Composite.allConstraints(engine.world);
    var bodyList = [];
    var bodyIndexMap = new Map();

    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (isWorldStaticBody(b)) continue;
      if (!b.isStatic && (!b.plugin || !b.plugin.shape)) continue;

      var idx = bodyList.length;
      bodyIndexMap.set(b, idx);
      bodyList.push({
        shape: b.isStatic ? '__static__' : b.plugin.shape,
        x: b.position.x,
        y: b.position.y,
        size: b.plugin.size || 30,
        angle: b.angle,
        color: b.render.fillStyle,
        emoji: b.plugin.emoji || '',
        material: b.plugin.material || 'standard',
        vx: b.velocity ? b.velocity.x : 0,
        vy: b.velocity ? b.velocity.y : 0,
        isStatic: !!b.isStatic
      });
    }

    var conList = [];
    for (var j = 0; j < cons.length; j++) {
      var c = cons[j];
      if (c === mouseConstraint.constraint) continue;
      var aIdx = c.bodyA ? bodyIndexMap.get(c.bodyA) : null;
      var bIdx = c.bodyB ? bodyIndexMap.get(c.bodyB) : null;
      if (aIdx === undefined || bIdx === undefined) continue;
      if (aIdx === null && bIdx === null) continue;
      conList.push({
        a: aIdx,
        b: bIdx,
        pointA: c.pointA,
        pointB: c.pointB,
        length: c.length,
        stiffness: c.stiffness
      });
    }

    return {
      time: Date.now(),
      scene: currentScene,
      gravity: { x: engine.gravity.x, y: engine.gravity.y },
      bodies: bodyList,
      constraints: conList
    };
  }

  function restoreSnapshot(snap) {
    clearDynamicWorld();
    if (snap.gravity) {
      engine.gravity.x = snap.gravity.x;
      engine.gravity.y = snap.gravity.y;
      $('gravX').value = snap.gravity.x;
      $('gravY').value = snap.gravity.y;
      $('gravXVal').textContent = Number(snap.gravity.x).toFixed(2);
      $('gravYVal').textContent = Number(snap.gravity.y).toFixed(2);
    }

    var restoredBodies = [];
    var oldShape = currentShape;
    var oldEmoji = currentEmoji;
    var oldMat = currentMaterial;
    var oldSize = $('sizeRange').value;

    (snap.bodies || []).forEach(function (item) {
      if (item.isStatic || item.shape === '__static__') {
        var sBody = Bodies.circle(item.x, item.y, item.size / 2 || 8, {
          isStatic: true,
          render: { fillStyle: item.color || '#64748b' }
        });
        Composite.add(engine.world, sBody);
        restoredBodies.push(sBody);
        return;
      }
      if (!SHAPES[item.shape]) return;
      currentShape = item.shape;
      currentMaterial = item.material || 'standard';
      if (item.emoji) currentEmoji = item.emoji;
      $('sizeRange').value = item.size || 30;

      var created = createShapeAt(item.x, item.y, item.shape);
      if (created) {
        if (item.color && currentMaterial === 'standard') {
          var parts = created.parts && created.parts.length > 1 ? created.parts : [created];
          parts.forEach(function (p) {
            p.render.fillStyle = item.color;
          });
          created.render.fillStyle = item.color;
        }
        Body.setAngle(created, item.angle || 0);
        Body.setVelocity(created, { x: item.vx || 0, y: item.vy || 0 });
        restoredBodies.push(created);
      } else {
        restoredBodies.push(null);
      }
    });

    (snap.constraints || []).forEach(function (c) {
      var bA = c.a !== null ? restoredBodies[c.a] : null;
      var bB = c.b !== null ? restoredBodies[c.b] : null;
      if (!bA && !bB) return;
      var con = Constraint.create({
        bodyA: bA || undefined,
        pointA: c.pointA || { x: 0, y: 0 },
        bodyB: bB || undefined,
        pointB: c.pointB || { x: 0, y: 0 },
        length: c.length,
        stiffness: c.stiffness || 0.9,
        render: { strokeStyle: '#8a5a2b', lineWidth: 1.5 }
      });
      Composite.add(engine.world, con);
    });

    currentShape = oldShape;
    currentEmoji = oldEmoji;
    currentMaterial = oldMat;
    $('sizeRange').value = oldSize;
    buildShapeGrid();
    updateStats();
  }

  function pushHistorySnapshot() {
    var snap = captureSnapshot();
    if (!snap.bodies.length && !snap.constraints.length) return;
    // 去重：如果与最新一条的物体数量/坐标近似相同且 2 秒内不重复
    if (historyData[0] && historyData[0].bodies.length === snap.bodies.length &&
        Math.abs(historyData[0].time - snap.time) < 1500) {
      return;
    }
    historyData.unshift(snap);
    if (historyData.length > 10) historyData.length = 10;
    saveHistoryList();
    renderHistory();
  }

  $('btnSaveSnap').addEventListener('click', function () {
    pushHistorySnapshot();
    toast('已保存当前场景快照');
  });

  function renderHistory() {
    $('historyCount').textContent = historyData.length;
    var el = $('historyList');
    if (!historyData.length) {
      el.innerHTML = '<div class="ps-history-empty">暂无历史</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var d = new Date(h.time);
      var ts = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' +
        (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      html += '<div class="ps-history-item" data-idx="' + idx + '">' +
        '<span class="ps-history-item-title">' + (h.bodies ? h.bodies.length : 0) + ' 物体 · ' +
          (h.constraints ? h.constraints.length : 0) + ' 约束</span>' +
        '<span class="ps-history-item-meta">' + (h.scene || 'custom') + ' · ' + ts + '</span>' +
        '</div>';
    });
    el.innerHTML = html;
  }

  $('historyList').addEventListener('click', function (e) {
    var item = e.target.closest('.ps-history-item');
    if (!item) return;
    var idx = parseInt(item.dataset.idx, 10);
    if (isNaN(idx)) return;
    var h = historyData[idx];
    if (!h) return;
    restoreSnapshot(h);
    toast('已恢复历史场景');
  });

  $('btnClearHistory').addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  // 自动定期保存快照（每 4 秒检查一次，有明显变化时保存）
  var autoSnapTimer = setInterval(function () {
    if (paused) return;
    if (countDynamicBodies() === 0) return;
    pushHistorySnapshot();
  }, 4000);

  /* ============================================================
   * 背景与主题适配
   * ============================================================ */
  function applyBackgroundAndTheme() {
    var style = $('bgStyle').value;
    var dark = document.body.classList.contains('theme-dark');
    var bg = '#fdf8ec';
    var wallFill = '#c9bda6';
    var wallStroke = '#a0947c';

    if (style === 'light') {
      bg = '#f8f3e6';
      wallFill = '#d5c7a8';
      wallStroke = '#8a7a5f';
    } else if (style === 'dark') {
      bg = '#15110c';
      wallFill = '#3d362c';
      wallStroke = '#5a4e3d';
    } else if (style === 'blueprint') {
      bg = '#0f2744';
      wallFill = '#1e426d';
      wallStroke = '#4c82b8';
    } else {
      // theme
      if (dark) {
        bg = '#15110c';
        wallFill = '#3d362c';
        wallStroke = '#4a4030';
      } else {
        bg = '#fdf8ec';
        wallFill = '#c9bda6';
        wallStroke = '#a0947c';
      }
    }

    render.options.background = bg;
    Object.keys(walls).forEach(function (k) {
      walls[k].render.fillStyle = wallFill;
      walls[k].render.strokeStyle = wallStroke;
    });
  }

  $('bgStyle').addEventListener('change', applyBackgroundAndTheme);

  new MutationObserver(function () {
    applyBackgroundAndTheme();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if (e.key === ' ') {
      e.preventDefault();
      $('btnPause').click();
    } else if (e.key === 'r' || e.key === 'R') {
      $('btnReset').click();
    } else if (e.key === 'c' || e.key === 'C') {
      $('btnClear').click();
    } else if (e.key === 's' || e.key === 'S') {
      $('btnScreenshot').click();
    } else if (e.key === 'g' || e.key === 'G') {
      engine.gravity.y = engine.gravity.y > 0.5 ? 0 : 1;
      $('gravY').value = engine.gravity.y;
      $('gravYVal').textContent = Number(engine.gravity.y).toFixed(2);
      toast('重力 Y 已切换为 ' + engine.gravity.y);
    } else if (e.key === 'e' || e.key === 'E') {
      setMode('explode');
    } else if (e.key === 'd' || e.key === 'D') {
      setMode('delete');
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildShapeGrid();
  renderHistory();
  applyBackgroundAndTheme();
  setMode('create');
  updateStats();

  // 初始化默认积木塔
  setTimeout(function () {
    applyScene('tower');
    pushHistorySnapshot();
  }, 200);
})();
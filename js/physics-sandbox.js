/* js/physics-sandbox.js —— 物理沙盒模拟器 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * Matter.js 别名
   * ============================================================ */
  var Engine = Matter.Engine;
  var Render = Matter.Render;
  var Runner = Matter.Runner;
  var Bodies = Matter.Bodies;
  var Body = Matter.Body;
  var Composite = Matter.Composite;
  var Events = Matter.Events;
  var Mouse = Matter.Mouse;
  var MouseConstraint = Matter.MouseConstraint;

  /* ============================================================
   * 常量
   * ============================================================ */
  var W = 960, H = 600;
  var WALL_THICK = 60;
  var MAX_BODIES = 250;

  var PALETTE = [
    '#556270', '#4ECDC4', '#C7F464', '#FF6B6B', '#C44D58',
    '#F8F4A6', '#6FA8DC', '#F6B26B', '#93C47D', '#8E7CC3',
    '#F1C232', '#E06666', '#6CC4E6', '#B4A7D6', '#FFD966'
  ];

  var EMOJIS = ['😀', '😎', '🐶', '🐱', '🐸', '🐼', '🦊', '🐰', '🐯', '🦁',
                '🍎', '🍕', '⚽', '🎈', '⭐', '❤️', '🔥', '💧', '🍔', '🍩'];

  /* ============================================================
   * 状态
   * ============================================================ */
  var mode = 'create';
  var currentShape = 'square';
  var currentEmoji = '😀';
  var blackhole = null;   // { x, y, radius }
  var fountain = null;    // { x, y }
  var paused = false;
  var fps = 60;
  var framesThisSec = 0;
  var lastFpsCheck = performance.now();

  /* ============================================================
   * Matter 引擎
   * ============================================================ */
  var engine = Engine.create();
  engine.gravity.y = 1;

  var render = Render.create({
    element: $('canvasContainer'),
    engine: engine,
    options: {
      width: W,
      height: H,
      wireframes: false,
      background: '#fdf8ec'
    }
  });
  Render.run(render);

  var runner = Runner.create();
  Runner.run(runner, engine);

  /* 鼠标约束（拖拽抓取） */
  var mouse = Mouse.create(render.canvas);
  var mouseConstraint = MouseConstraint.create(engine, {
    mouse: mouse,
    constraint: {
      stiffness: 0.15,
      render: { visible: false }
    }
  });
  Composite.add(engine.world, mouseConstraint);
  render.mouse = mouse;

  // 防止页面滚动被拦截
  mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
  mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);

  /* 边界墙 */
  var wallOptions = {
    isStatic: true,
    render: { fillStyle: '#c9bda6', strokeStyle: '#a0947c', lineWidth: 1 }
  };
  var walls = {
    top:    Bodies.rectangle(W / 2, -WALL_THICK / 2, W, WALL_THICK, wallOptions),
    bottom: Bodies.rectangle(W / 2, H + WALL_THICK / 2, W, WALL_THICK, wallOptions),
    left:   Bodies.rectangle(-WALL_THICK / 2, H / 2, WALL_THICK, H, wallOptions),
    right:  Bodies.rectangle(W + WALL_THICK / 2, H / 2, WALL_THICK, H, wallOptions)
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

  /* ============================================================
   * 物体工厂
   * ============================================================ */
  function baseOptions(color) {
    return {
      render: {
        fillStyle: color,
        strokeStyle: 'rgba(0,0,0,0.15)',
        lineWidth: 1
      },
      friction: parseFloat($('friction').value),
      restitution: parseFloat($('restitution').value),
      frictionAir: parseFloat($('frictionAir').value),
      density: 0.001
    };
  }

  function makePolygon(x, y, radius, sides, options) {
    var verts = [];
    for (var i = 0; i < sides; i++) {
      var angle = i * 2 * Math.PI / sides - Math.PI / 2;
      verts.push({ x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle) });
    }
    return Bodies.fromVertices(x, y, [verts], options);
  }

  function makeStar(x, y, outerR, innerR, points, options) {
    var verts = [];
    for (var i = 0; i < points * 2; i++) {
      var r = (i % 2 === 0) ? outerR : innerR;
      var angle = i * Math.PI / points - Math.PI / 2;
      verts.push({ x: x + r * Math.cos(angle), y: y + r * Math.sin(angle) });
    }
    return Bodies.fromVertices(x, y, [verts], options);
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
    return Bodies.fromVertices(x, y, [verts], options);
  }

  /* 物体类型定义 */
  var SHAPES = {
    square:    { name: '方块',   icon: '⬛', create: function (x, y, size, opts) {
                   return Bodies.rectangle(x, y, size, size, opts);
                 } },
    circle:    { name: '圆球',   icon: '⚫', create: function (x, y, size, opts) {
                   return Bodies.circle(x, y, size / 2, opts);
                 } },
    triangle:  { name: '三角',   icon: '🔺', create: function (x, y, size, opts) {
                   var r = size / 2;
                   var verts = [];
                   for (var i = 0; i < 3; i++) {
                     var a = i * 2 * Math.PI / 3 - Math.PI / 2;
                     verts.push({ x: x + r * Math.cos(a), y: y + r * Math.sin(a) });
                   }
                   return Bodies.fromVertices(x, y, [verts], opts);
                 } },
    pentagon:  { name: '五边形', icon: '⬟', create: function (x, y, size, opts) {
                   return makePolygon(x, y, size / 2, 5, opts);
                 } },
    hexagon:   { name: '六边形', icon: '⬢', create: function (x, y, size, opts) {
                   return makePolygon(x, y, size / 2, 6, opts);
                 } },
    octagon:   { name: '八边形', icon: '⯃', create: function (x, y, size, opts) {
                   return makePolygon(x, y, size / 2, 8, opts);
                 } },
    bar:       { name: '长条',   icon: '▬', create: function (x, y, size, opts) {
                   return Bodies.rectangle(x, y, size * 1.5, size / 3, opts);
                 } },
    trapezoid: { name: '梯形',   icon: '⏢', create: function (x, y, size, opts) {
                   return Bodies.trapezoid(x, y, size, size, 0.5, opts);
                 } },
    star:      { name: '五角星', icon: '⭐', create: function (x, y, size, opts) {
                   return makeStar(x, y, size / 2, size / 5, 5, opts);
                 } },
    capsule:   { name: '胶囊',   icon: '💊', create: function (x, y, size, opts) {
                   return makeCapsule(x, y, size, opts);
                 } },
    cross:     { name: '十字',   icon: '➕', create: function (x, y, size, opts) {
                   return makeCross(x, y, size, opts);
                 } },
    hourglass: { name: '沙漏',   icon: '⏳', create: function (x, y, size, opts) {
                   return makeHourglass(x, y, size, opts);
                 } },
    bouncy:    { name: '弹力球', icon: '🎾', create: function (x, y, size, opts) {
                   var o = Object.assign({}, opts, { restitution: 0.95, friction: 0.01 });
                   return Bodies.circle(x, y, size / 2, o);
                 } },
    wood:      { name: '木块',   icon: '🪵', create: function (x, y, size, opts) {
                   var o = Object.assign({}, opts, { friction: 0.8, restitution: 0.05 });
                   return Bodies.rectangle(x, y, size * 1.4, size, o);
                 } },
    emoji:     { name: 'Emoji',  icon: '😀', create: function (x, y, size, opts) {
                   var o = Object.assign({}, opts, {
                     render: { fillStyle: 'rgba(0,0,0,0)', strokeStyle: 'rgba(0,0,0,0)' }
                   });
                   var body = Bodies.circle(x, y, size / 2, o);
                   body.plugin = { shape: 'emoji', emoji: currentEmoji, size: size };
                   return body;
                 } }
  };

  /* ============================================================
   * 创建物体
   * ============================================================ */
  function countDynamicBodies() {
    var all = Composite.allBodies(engine.world);
    var count = 0;
    for (var i = 0; i < all.length; i++) {
      if (!all[i].isStatic) count++;
    }
    return count;
  }

  function createShapeAt(x, y) {
    if (countDynamicBodies() >= MAX_BODIES) {
      toast('物体数量已达上限 ' + MAX_BODIES);
      return null;
    }
    var size = parseInt($('sizeRange').value, 10) || 30;
    var color = randomColor();
    var opts = baseOptions(color);
    var shape = SHAPES[currentShape];
    if (!shape) return null;
    try {
      var body = shape.create(x, y, size, opts);
      body.plugin = Object.assign({}, body.plugin, { shape: currentShape, size: size });
      Composite.add(engine.world, body);
      return body;
    } catch (e) {
      if (window.console) console.error(e);
      return null;
    }
  }

  /* ============================================================
   * 画布点击事件
   * ============================================================ */
  render.canvas.addEventListener('click', function (e) {
    var rect = render.canvas.getBoundingClientRect();
    var scaleX = render.canvas.width / rect.width;
    var scaleY = render.canvas.height / rect.height;
    var x = (e.clientX - rect.left) * scaleX;
    var y = (e.clientY - rect.top) * scaleY;

    // 边界过滤
    if (x < 20 || x > W - 20 || y < 20 || y > H - 20) return;

    if (mode === 'create') {
      createShapeAt(x, y);
    } else if (mode === 'explode') {
      triggerExplosion(x, y);
    } else if (mode === 'blackhole') {
      blackhole = { x: x, y: y, radius: 300 };
      toast('黑洞已放置，再点一次创建模式可移除');
      // 自动切回创建模式
      setTimeout(function () {
        if (blackhole && blackhole.x === x) {
          setMode('create');
        }
      }, 6000);
    } else if (mode === 'fountain') {
      fountain = { x: x, y: y };
      toast('喷泉已放置，6 秒后自动关闭');
      setTimeout(function () { fountain = null; }, 6000);
    } else if (mode === 'delete') {
      // 删除点击位置的物体
      var bodies = Composite.allBodies(engine.world);
      for (var i = bodies.length - 1; i >= 0; i--) {
        var b = bodies[i];
        if (b.isStatic) continue;
        var parts = b.parts.length > 1 ? b.parts : [b];
        var hit = false;
        for (var p = 0; p < parts.length; p++) {
          if (Matter.Vertices.contains(parts[p].vertices, { x: x, y: y })) {
            hit = true;
            break;
          }
        }
        if (hit) {
          Composite.remove(engine.world, b);
          break;
        }
      }
    }
  });

  /* 阻止 drag 模式下的 click 创建 */
  render.canvas.addEventListener('mousedown', function (e) {
    // 什么都不做，让 MouseConstraint 处理拖拽
  });

  /* ============================================================
   * 爆炸效果
   * ============================================================ */
  function triggerExplosion(cx, cy) {
    var bodies = Composite.allBodies(engine.world);
    var count = 0;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.isStatic) continue;
      var dx = b.position.x - cx;
      var dy = b.position.y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var force = 0.05 / (dist * 0.005 + 1);
      var fx = (dx / dist) * force * b.mass;
      var fy = (dy / dist) * force * b.mass;
      Body.applyForce(b, b.position, { x: fx, y: fy });
      count++;
    }
    toast('💥 爆炸影响了 ' + count + ' 个物体');
  }

  /* ============================================================
   * 持续效果（每帧更新）
   * ============================================================ */
  Events.on(engine, 'beforeUpdate', function () {
    // 黑洞
    if (blackhole) {
      var bodies = Composite.allBodies(engine.world);
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.isStatic) continue;
        var dx = blackhole.x - b.position.x;
        var dy = blackhole.y - b.position.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < blackhole.radius) {
          var force = 0.002 * b.mass / (dist * 0.005 + 1);
          Body.applyForce(b, b.position, {
            x: dx / dist * force,
            y: dy / dist * force
          });
        }
      }
    }

    // 喷泉
    if (fountain) {
      if (Math.random() < 0.35 && countDynamicBodies() < MAX_BODIES) {
        var x = fountain.x + (Math.random() - 0.5) * 30;
        var y = fountain.y + (Math.random() - 0.5) * 10;
        var size = 10 + Math.random() * 10;
        var color = randomColor();
        var opts = baseOptions(color);
        var ball = Bodies.circle(x, y, size / 2, opts);
        ball.plugin = { shape: 'circle', size: size };
        Body.setVelocity(ball, {
          x: (Math.random() - 0.5) * 6,
          y: -6 - Math.random() * 6
        });
        Composite.add(engine.world, ball);
      }
    }
  });

  /* ============================================================
   * Emoji 渲染（afterRender）
   * ============================================================ */
  Events.on(render, 'afterRender', function () {
    var ctx = render.context;
    var bodies = Composite.allBodies(engine.world);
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
  });

  /* ============================================================
   * FPS 统计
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
    $('stats').textContent = '物体 ' + countDynamicBodies() + ' · FPS ' + fps;
  }

  /* ============================================================
   * 构建 UI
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
    if (currentShape === 'emoji') {
      currentEmoji = randomEmoji();
    }
    buildShapeGrid();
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
    // 模式提示
    var hints = {
      create: '点击画布生成物体 · 拖动物体可以抓取',
      drag: '直接拖动任意物体',
      delete: '点击要删除的物体',
      explode: '点击任意位置产生爆炸冲击',
      blackhole: '点击放置黑洞，会吸引周围物体（6秒后消失）',
      fountain: '点击放置喷泉，持续发射小球（6秒后消失）'
    };
    $('psHint').textContent = hints[m] || '';
    // drag 模式禁用 click 创建，delete 模式禁用 mouseConstraint
    mouseConstraint.collisionFilter.mask = (m === 'drag' || m === 'create') ? 0xFFFFFFFF : 0;
  }

  /* ============================================================
   * 尺寸滑块
   * ============================================================ */
  $('sizeRange').addEventListener('input', function () {
    $('sizeVal').textContent = this.value;
  });

  /* ============================================================
   * 物理参数滑块
   * ============================================================ */
  $('gravX').addEventListener('input', function () {
    engine.gravity.x = parseFloat(this.value);
    $('gravXVal').textContent = this.value;
  });
  $('gravY').addEventListener('input', function () {
    engine.gravity.y = parseFloat(this.value);
    $('gravYVal').textContent = this.value;
  });
  $('timeScale').addEventListener('input', function () {
    engine.timing.timeScale = parseFloat(this.value);
    $('timeScaleVal').textContent = parseFloat(this.value).toFixed(1) + 'x';
  });

  // 摩擦/弹性/空气阻力实时应用到所有物体
  ['friction', 'restitution', 'frictionAir'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      $(id + 'Val').textContent = this.value;
      var bodies = Composite.allBodies(engine.world);
      var v = parseFloat(this.value);
      for (var i = 0; i < bodies.length; i++) {
        if (bodies[i].isStatic) continue;
        if (id === 'friction') bodies[i].friction = v;
        if (id === 'restitution') bodies[i].restitution = v;
        if (id === 'frictionAir') bodies[i].frictionAir = v;
      }
    });
  });

  /* ============================================================
   * 场景预设
   * ============================================================ */
  $('sceneGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.ps-scene');
    if (!btn) return;
    applyScene(btn.dataset.scene);
    toast('已切换到 ' + btn.textContent);
  });

  function clearBodies(keepWalls) {
    var bodies = Composite.allBodies(engine.world);
    for (var i = bodies.length - 1; i >= 0; i--) {
      var b = bodies[i];
      if (b.isStatic && keepWalls) continue;
      if (b.isStatic && (b === walls.top || b === walls.bottom || b === walls.left || b === walls.right)) continue;
      Composite.remove(engine.world, b);
    }
    // 清理所有约束
    var cons = Composite.allConstraints(engine.world);
    for (var j = cons.length - 1; j >= 0; j--) {
      if (cons[j] === mouseConstraint.constraint) continue;
      Composite.remove(engine.world, cons[j]);
    }
  }

  function applyScene(scene) {
    clearBodies(true);
    blackhole = null;
    fountain = null;

    if (scene === 'standard') {
      engine.gravity.x = 0;
      engine.gravity.y = 1;
    } else if (scene === 'space') {
      engine.gravity.x = 0;
      engine.gravity.y = 0;
    } else if (scene === 'moon') {
      engine.gravity.x = 0;
      engine.gravity.y = 0.16;
    } else if (scene === 'balls') {
      engine.gravity.x = 0;
      engine.gravity.y = 1;
      for (var i = 0; i < 20; i++) {
        var x = 100 + Math.random() * (W - 200);
        var y = 50 + Math.random() * 200;
        var color = randomColor();
        var size = 20 + Math.random() * 40;
        var b = Bodies.circle(x, y, size / 2, baseOptions(color));
        b.plugin = { shape: 'circle', size: size };
        Composite.add(engine.world, b);
      }
    } else if (scene === 'billiard') {
      engine.gravity.x = 0;
      engine.gravity.y = 0;
      for (var k = 0; k < 10; k++) {
        var bx = 200 + Math.random() * (W - 400);
        var by = 200 + Math.random() * (H - 400);
        var c2 = randomColor();
        var s2 = 30;
        var bb = Bodies.circle(bx, by, s2 / 2, baseOptions(c2));
        bb.plugin = { shape: 'circle', size: s2 };
        Composite.add(engine.world, bb);
      }
    } else if (scene === 'tower') {
      engine.gravity.x = 0;
      engine.gravity.y = 1;
      var baseX = W / 2 - 90;
      for (var row = 0; row < 8; row++) {
        for (var col = 0; col < 5; col++) {
          var tx = baseX + col * 40;
          var ty = H - 40 - row * 30;
          var c3 = randomColor();
          var tb = Bodies.rectangle(tx, ty, 36, 26, baseOptions(c3));
          tb.plugin = { shape: 'square', size: 36 };
          Composite.add(engine.world, tb);
        }
      }
    }

    // 更新滑块
    $('gravX').value = engine.gravity.x;
    $('gravY').value = engine.gravity.y;
    $('gravXVal').textContent = engine.gravity.x;
    $('gravYVal').textContent = engine.gravity.y;
  }

  /* ============================================================
   * 按钮
   * ============================================================ */
  $('btnPause').addEventListener('click', function () {
    paused = !paused;
    if (paused) {
      Runner.stop(runner);
      $('btnPause').textContent = '▶️ 继续';
    } else {
      Runner.run(runner, engine);
      $('btnPause').textContent = '⏸️ 暂停';
    }
  });

  $('btnReset').addEventListener('click', function () {
    applyScene('standard');
    toast('已重置');
  });

  $('btnClear').addEventListener('click', function () {
    clearBodies(true);
    blackhole = null;
    fountain = null;
    updateStats();
    toast('已清空物体');
  });

  $('btnRandom').addEventListener('click', function () {
    var count = 0;
    for (var i = 0; i < 20; i++) {
      if (countDynamicBodies() >= MAX_BODIES) break;
      var x = 60 + Math.random() * (W - 120);
      var y = 60 + Math.random() * (H - 200);
      var shapeIds = Object.keys(SHAPES);
      var oldShape = currentShape;
      currentShape = shapeIds[Math.floor(Math.random() * shapeIds.length)];
      if (currentShape === 'emoji') {
        currentEmoji = randomEmoji();
      }
      var size = 20 + Math.random() * 40;
      var oldSize = $('sizeRange').value;
      $('sizeRange').value = size;
      createShapeAt(x, y);
      $('sizeRange').value = oldSize;
      currentShape = oldShape;
      count++;
    }
    toast('随机添加了 ' + count + ' 个物体');
  });

  /* 截图 */
  $('btnScreenshot').addEventListener('click', function () {
    var dataURL = render.canvas.toDataURL('image/png');
    var a = document.createElement('a');
    a.href = dataURL;
    a.download = 'physics-sandbox-' + Date.now() + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('已保存截图');
  });

  /* 录屏 */
  $('btnRecord').addEventListener('click', function () {
    if (typeof MediaRecorder === 'undefined' || !render.canvas.captureStream) {
      toast('当前浏览器不支持录屏');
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
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'physics-sandbox-' + Date.now() + '.webm';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast('已录制 5 秒 webm');
      };
      recorder.start();
      toast('开始录制 5 秒...');
      setTimeout(function () { recorder.stop(); }, 5000);
    } catch (e) {
      toast('录屏失败：' + (e.message || e));
    }
  });

  /* ============================================================
   * 历史记录
   * ============================================================ */
  var HISTORY_KEY = 'physics_sandbox_history_v1';
  var historyData = [];
  try {
    var hs = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(hs)) historyData = hs;
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 10)));
    } catch (e) {}
  }

  function captureSnapshot() {
    var bodies = Composite.allBodies(engine.world);
    var data = [];
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.isStatic) continue;
      if (!b.plugin || !b.plugin.shape) continue;
      data.push({
        shape: b.plugin.shape,
        x: b.position.x,
        y: b.position.y,
        size: b.plugin.size || 30,
        angle: b.angle,
        color: b.render.fillStyle,
        emoji: b.plugin.emoji || '',
        vx: b.velocity.x,
        vy: b.velocity.y
      });
    }
    return {
      time: Date.now(),
      gravity: { x: engine.gravity.x, y: engine.gravity.y },
      bodies: data
    };
  }

  function restoreSnapshot(snap) {
    clearBodies(true);
    blackhole = null;
    fountain = null;
    if (snap.gravity) {
      engine.gravity.x = snap.gravity.x;
      engine.gravity.y = snap.gravity.y;
      $('gravX').value = snap.gravity.x;
      $('gravY').value = snap.gravity.y;
      $('gravXVal').textContent = snap.gravity.x;
      $('gravYVal').textContent = snap.gravity.y;
    }
    if (snap.bodies) {
      snap.bodies.forEach(function (item) {
        if (!SHAPES[item.shape]) return;
        var oldShape = currentShape;
        var oldEmoji = currentEmoji;
        var oldSize = $('sizeRange').value;
        currentShape = item.shape;
        if (item.emoji) currentEmoji = item.emoji;
        $('sizeRange').value = item.size;
        var created = createShapeAt(item.x, item.y);
        if (created) {
          if (item.color) {
            var parts = created.parts.length > 1 ? created.parts : [created];
            parts.forEach(function (p) {
              p.render.fillStyle = item.color;
            });
            created.render.fillStyle = item.color;
          }
          Body.setAngle(created, item.angle || 0);
          Body.setVelocity(created, { x: item.vx || 0, y: item.vy || 0 });
        }
        currentShape = oldShape;
        currentEmoji = oldEmoji;
        $('sizeRange').value = oldSize;
      });
    }
    updateStats();
  }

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
      var ts = d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      html += '<div class="ps-history-item" data-idx="' + idx + '">' +
        '<span class="ps-history-item-title">' + (h.bodies ? h.bodies.length : 0) + ' 个物体</span>' +
        '<span class="ps-history-item-meta">' + ts + '</span>' +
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

  /* 保存历史：点击"清空"前、模式切换时自动保存 */
  var saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var snap = captureSnapshot();
      if (!snap.bodies.length) return; // 空场景不保存
      var existing = historyData.filter(function (h) {
        return h.bodies.length === snap.bodies.length &&
               Math.abs(h.time - snap.time) < 1000;
      });
      if (existing.length) return;
      historyData.unshift(snap);
      if (historyData.length > 10) historyData.length = 10;
      saveHistoryList();
      renderHistory();
    }, 2000);
  }

  // 每次创建/修改后延迟 2 秒保存
  Events.on(engine, 'afterUpdate', function () {
    scheduleSave();
  });

  /* ============================================================
   * 主题跟随
   * ============================================================ */
  function updateTheme() {
    var dark = document.body.classList.contains('theme-dark');
    render.options.background = dark ? '#15110c' : '#fdf8ec';
    var wallColor = dark ? '#3d362c' : '#c9bda6';
    var wallStroke = dark ? '#4a4030' : '#a0947c';
    Object.keys(walls).forEach(function (k) {
      walls[k].render.fillStyle = wallColor;
      walls[k].render.strokeStyle = wallStroke;
    });
  }

  new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      if (mutations[i].attributeName === 'class') {
        updateTheme();
        break;
      }
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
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
      // 切换重力
      engine.gravity.y = engine.gravity.y > 0.5 ? 0 : 1;
      $('gravY').value = engine.gravity.y;
      $('gravYVal').textContent = engine.gravity.y;
      toast('重力 Y 已切换为 ' + engine.gravity.y);
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  buildShapeGrid();
  renderHistory();
  updateTheme();
  setMode('create');
  updateStats();
  // 初始放几个物体
  setTimeout(function () {
    applyScene('tower');
  }, 200);
})();
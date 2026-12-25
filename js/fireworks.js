/* js/fireworks.js —— 烟花特效生成器（26 种花型 · 文字烟花 · 音效 · 导出） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('fw-toast');
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = clamp(s, 0, 1);
    l = clamp(l, 0, 1);
    var r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      var hue2rgb = function (p, q, t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }
  function hexToRgb(hex) {
    var h = String(hex || '#fff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var num = parseInt(h, 16);
    if (isNaN(num)) return [255, 255, 255];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  /* ============================================================
   * 26 种花型定义
   * ============================================================ */
  function starPoints(cx, cy, r1, r2, n) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n;
      var r = (i % 2 === 0) ? r1 : r2;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return pts;
  }
  function samplePolyline(pts, perEdge) {
    var res = [];
    for (var i = 0; i < pts.length; i++) {
      var p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      for (var j = 0; j < perEdge; j++) {
        var t = j / perEdge;
        res.push({ x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t, edgeIdx: i, t: (i + t) / pts.length });
      }
    }
    return res;
  }
  function sampleHeart(cx, cy, R, count) {
    var res = [];
    for (var i = 0; i < count; i++) {
      var t = i / count * Math.PI * 2;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      var sc = R / 16;
      res.push({ x: cx + x * sc, y: cy + y * sc, t: i / count });
    }
    return res;
  }
  function sampleEllipse(cx, cy, rx, ry, count, rot) {
    var res = [];
    rot = rot || 0;
    for (var i = 0; i < count; i++) {
      var a = i / count * Math.PI * 2;
      var x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      var xr = x * Math.cos(rot) - y * Math.sin(rot);
      var yr = x * Math.sin(rot) + y * Math.cos(rot);
      res.push({ x: cx + xr, y: cy + yr, t: i / count });
    }
    return res;
  }

  var PATTERNS = [
    { id: 'burst', name: '标准爆炸', emoji: '💥',
      gen: function (o, colorFn) {
        var list = [];
        for (var i = 0; i < o.count; i++) {
          var a = Math.random() * Math.PI * 2;
          var sp = o.maxSpeed * (0.3 + Math.random() * 0.7);
          var col = colorFn(i / o.count);
          list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: col, size: o.size * (0.6 + Math.random() * 0.8), life: o.life * (0.75 + Math.random() * 0.5), blink: o.twinkle && Math.random() < 0.35 });
        }
        return list;
      }
    },
    { id: 'ring', name: '环形', emoji: '⭕',
      gen: function (o, colorFn) {
        var list = [];
        var n = Math.max(50, Math.floor(o.count * 0.8));
        for (var i = 0; i < n; i++) {
          var a = i / n * Math.PI * 2;
          var sp = o.maxSpeed * (0.9 + Math.random() * 0.12);
          var col = colorFn(i / n);
          list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: col, size: o.size, life: o.life * 0.95, blink: o.twinkle && Math.random() < 0.2 });
        }
        return list;
      }
    },
    { id: 'doubleRing', name: '双环', emoji: '◎',
      gen: function (o, colorFn) {
        var list = [];
        [1, 0.55].forEach(function (ratio, idx) {
          var n = Math.max(36, Math.floor(o.count * 0.55));
          for (var i = 0; i < n; i++) {
            var a = i / n * Math.PI * 2;
            var sp = o.maxSpeed * ratio * (0.92 + Math.random() * 0.08);
            var col = colorFn(idx * 0.5 + i / n * 0.5);
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: col, size: o.size * 0.9, life: o.life * (1 - idx * 0.15), blink: false });
          }
        });
        return list;
      }
    },
    { id: 'tripleRing', name: '三环', emoji: '◎',
      gen: function (o, colorFn) {
        var list = [];
        [1, 0.7, 0.42].forEach(function (ratio, idx) {
          var n = Math.max(28, Math.floor(o.count * 0.4));
          for (var i = 0; i < n; i++) {
            var a = i / n * Math.PI * 2;
            var sp = o.maxSpeed * ratio;
            var col = colorFn(idx / 3);
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: col, size: o.size * 0.85, life: o.life * (1 - idx * 0.12), blink: false });
          }
        });
        return list;
      }
    },
    { id: 'sphere', name: '球体炸开', emoji: '🌐',
      gen: function (o, colorFn) {
        var list = [];
        var count = Math.floor(o.count * 1.4);
        for (var i = 0; i < count; i++) {
          var theta = Math.random() * Math.PI * 2;
          var phi = Math.acos(2 * Math.random() - 1);
          var sp = o.maxSpeed * (0.7 + Math.random() * 0.3);
          var vx = Math.sin(phi) * Math.cos(theta) * sp;
          var vy = Math.sin(phi) * Math.sin(theta) * sp;
          var vz = Math.cos(phi);
          var scale = 0.7 + 0.3 * vz;
          list.push({ vx: vx, vy: vy, col: colorFn(i / count), size: o.size * scale, life: o.life * (0.8 + 0.4 * Math.random()) });
        }
        return list;
      }
    },
    { id: 'star5', name: '五角星', emoji: '⭐',
      gen: function (o, colorFn) {
        var R = o.maxSpeed * 0.95;
        var pts = starPoints(0, 0, R, R * 0.42, 5);
        var samples = samplePolyline(pts, Math.max(6, Math.floor(o.count / 10)));
        return samples.map(function (p, i) {
          var dist = Math.sqrt(p.x * p.x + p.y * p.y);
          var sp = dist * 2.6;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size, life: o.life * 1.1, drag: 0.93, blink: false };
        });
      }
    },
    { id: 'star6', name: '六角星', emoji: '✡️',
      gen: function (o, colorFn) {
        var R = o.maxSpeed * 0.95;
        var pts = starPoints(0, 0, R, R * 0.55, 6);
        var samples = samplePolyline(pts, Math.max(5, Math.floor(o.count / 12)));
        return samples.map(function (p) {
          var dist = Math.sqrt(p.x * p.x + p.y * p.y);
          var sp = dist * 2.4;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size, life: o.life * 1.1, drag: 0.93 };
        });
      }
    },
    { id: 'star4', name: '四角星', emoji: '✴️',
      gen: function (o, colorFn) {
        var R = o.maxSpeed;
        var pts = starPoints(0, 0, R, R * 0.3, 4);
        var samples = samplePolyline(pts, Math.max(8, Math.floor(o.count / 8)));
        return samples.map(function (p) {
          var dist = Math.sqrt(p.x * p.x + p.y * p.y);
          var sp = dist * 2.8;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size * 1.05, life: o.life, drag: 0.93 };
        });
      }
    },
    { id: 'heart', name: '心形', emoji: '❤️',
      gen: function (o, colorFn) {
        var R = o.maxSpeed;
        var samples = sampleHeart(0, 0, R, Math.max(80, o.count));
        return samples.map(function (p) {
          var dist = Math.sqrt(p.x * p.x + p.y * p.y) || 1;
          var sp = dist * 2.5;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size * 1.05, life: o.life * 1.15, drag: 0.92, gravity: o.gravity * 0.4 };
        });
      }
    },
    { id: 'petal', name: '花瓣', emoji: '🌸',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed;
        for (var k = 0; k < 5; k++) {
          var rot = k * Math.PI * 2 / 5;
          var pts = sampleEllipse(0, R * 0.45, R * 0.28, R * 0.5, 18, 0);
          pts.forEach(function (p) {
            var x = p.x * Math.cos(rot) - p.y * Math.sin(rot);
            var y = p.x * Math.sin(rot) + p.y * Math.cos(rot);
            var dist = Math.sqrt(x * x + y * y);
            var sp = dist * 2.4;
            var a = Math.atan2(y, x);
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size, life: o.life * 1.1, drag: 0.92 });
          });
        }
        return list;
      }
    },
    { id: 'rose', name: '玫瑰', emoji: '🌹',
      gen: function (o, colorFn) {
        var list = [];
        var N = Math.max(100, o.count * 2);
        for (var i = 0; i < N; i++) {
          var t = i / N;
          var a = t * Math.PI * 9;
          var r = o.maxSpeed * 0.75 * (0.15 + t * 0.85);
          var x = Math.cos(a) * r, y = Math.sin(a) * r;
          var dist = Math.sqrt(x * x + y * y);
          var sp = dist * 2.3;
          var aa = Math.atan2(y, x);
          list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(t), size: o.size, life: o.life * 1.15, drag: 0.93 });
        }
        return list;
      }
    },
    { id: 'spiral', name: '螺旋', emoji: '🌀',
      gen: function (o, colorFn) {
        var list = [];
        var N = Math.max(80, o.count);
        for (var i = 0; i < N; i++) {
          var t = i / N;
          var a = t * Math.PI * 8;
          var r = o.maxSpeed * 0.7 * (0.2 + t * 0.8);
          var x = Math.cos(a) * r, y = Math.sin(a) * r;
          var dist = Math.sqrt(x * x + y * y);
          var sp = dist * 2.4;
          var aa = Math.atan2(y, x);
          list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(t), size: o.size, life: o.life * 1.1, drag: 0.93 });
        }
        return list;
      }
    },
    { id: 'doubleHelix', name: '双螺旋', emoji: '🧬',
      gen: function (o, colorFn) {
        var list = [];
        var N = Math.max(80, Math.floor(o.count * 1.3));
        for (var i = 0; i < N; i++) {
          var t = i / N;
          var a = t * Math.PI * 6;
          var r = o.maxSpeed * 0.65 * (0.2 + t * 0.8);
          var x1 = Math.cos(a) * r, y1 = Math.sin(a) * r;
          var x2 = -x1, y2 = -y1;
          [x1, x2].forEach(function (x, idx) {
            var y = idx === 0 ? y1 : y2;
            var sp = Math.sqrt(x * x + y * y) * 2.5 || 100;
            var aa = Math.atan2(y, x);
            list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(idx === 0 ? t : 1 - t), size: o.size, life: o.life * 1.05, drag: 0.92 });
          });
        }
        return list;
      }
    },
    { id: 'palm', name: '棕榈', emoji: '🌴',
      gen: function (o, colorFn) {
        var list = [];
        var N = 11;
        for (var i = 0; i < N; i++) {
          var angle = -Math.PI * 2.6 - Math.PI / 2 + i * (Math.PI * 1.2 / (N - 1));
          var armCount = Math.floor(o.count / N);
          for (var j = 0; j < armCount; j++) {
            var t = j / armCount;
            var sp = o.maxSpeed * (0.4 + t * 0.9);
            var aa = angle + (Math.random() - 0.5) * 0.14;
            list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(t), size: o.size, life: o.life * (0.85 + t * 0.35), gravity: o.gravity * 0.9, drag: 0.97 });
          }
        }
        return list;
      }
    },
    { id: 'willow', name: '垂柳', emoji: '🎋',
      gen: function (o, colorFn) {
        var list = [];
        var N = Math.max(60, o.count);
        for (var i = 0; i < N; i++) {
          var a = i / N * Math.PI * 2 + Math.random() * 0.06;
          var sp = o.maxSpeed * (0.55 + Math.random() * 0.4);
          list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.85, col: colorFn(i / N), size: o.size, life: o.life * 1.25, gravity: o.gravity * 1.5, drag: 0.99, blink: true });
        }
        return list;
      }
    },
    { id: 'cross', name: '十字', emoji: '✚',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 1.05;
        var per = Math.max(20, Math.floor(o.count / 2));
        for (var i = 0; i < per; i++) {
          var t = (i / per) * 2 - 1;
          list.push({ vx: t * R * 2.4, vy: 0, col: colorFn(i / per), size: o.size, life: o.life, drag: 0.93 });
          list.push({ vx: 0, vy: t * R * 2.4, col: colorFn(1 - i / per), size: o.size, life: o.life, drag: 0.93 });
        }
        return list;
      }
    },
    { id: 'xcross', name: 'X 形', emoji: '✖️',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 1.05;
        var per = Math.max(20, Math.floor(o.count / 2));
        for (var i = 0; i < per; i++) {
          var t = (i / per) * 2 - 1;
          var v = t * R * 2.4;
          list.push({ vx: v, vy: v, col: colorFn(i / per), size: o.size, life: o.life, drag: 0.93 });
          list.push({ vx: v, vy: -v, col: colorFn(1 - i / per), size: o.size, life: o.life, drag: 0.93 });
        }
        return list;
      }
    },
    { id: 'rainbowArc', name: '彩虹拱', emoji: '🌈',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 1.15;
        var bands = 6;
        var perBand = Math.max(8, Math.floor(o.count / bands));
        for (var b = 0; b < bands; b++) {
          var r = R * (0.4 + 0.6 * b / bands);
          for (var i = 0; i < perBand; i++) {
            var a = Math.PI + (i / (perBand - 1)) * Math.PI;
            var x = Math.cos(a) * r, y = Math.sin(a) * r * 0.7;
            var sp = Math.sqrt(x * x + y * y) * 2.4;
            var aa = Math.atan2(y, x);
            var hue = (b / bands) * 300;
            list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: hslToRgb(hue, 0.95, 0.6), size: o.size, life: o.life * 1.15, drag: 0.92 });
          }
        }
        return list;
      }
    },
    { id: 'smile', name: '笑脸', emoji: '😊',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 0.9;
        var pts = sampleEllipse(0, 0, R, R, 40, 0);
        pts.forEach(function (p, i) {
          var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.4;
          var a = Math.atan2(p.y, p.x);
          list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(0.5), size: o.size * 0.9, life: o.life, drag: 0.92 });
        });
        // 眼睛
        [-0.35, 0.35].forEach(function (ex) {
          var eye = sampleEllipse(R * ex, -R * 0.25, R * 0.09, R * 0.09, 16, 0);
          eye.forEach(function (p) {
            var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.5 || 30;
            var a = Math.atan2(p.y, p.x);
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(0.9), size: o.size * 0.9, life: o.life, drag: 0.92 });
          });
        });
        // 嘴
        for (var i = 0; i < 30; i++) {
          var t = i / 29;
          var a = Math.PI * 0.15 + t * Math.PI * 0.7;
          var x = Math.cos(a) * R * 0.6, y = Math.sin(a) * R * 0.6 + R * 0.1;
          var sp = Math.sqrt(x * x + y * y) * 2.5 || 80;
          var aa = Math.atan2(y, x);
          list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(0.1), size: o.size * 0.85, life: o.life, drag: 0.92 });
        }
        return list;
      }
    },
    { id: 'note', name: '音符', emoji: '🎵',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 0.95;
        var pts = [];
        // 左侧竖线
        for (var i = 0; i < 20; i++) pts.push({ x: -R * 0.25, y: -R * 0.6 + (i / 20) * R * 1.2 });
        // 顶部横线
        for (var i2 = 0; i2 < 16; i2++) pts.push({ x: -R * 0.25 + (i2 / 16) * R * 0.6, y: -R * 0.6 });
        // 右侧竖线
        for (var i3 = 0; i3 < 20; i3++) pts.push({ x: R * 0.35, y: -R * 0.5 + (i3 / 20) * R * 1.2 });
        // 两个圆
        var n1 = sampleEllipse(-R * 0.32, R * 0.55, R * 0.18, R * 0.14, 14, 0);
        var n2 = sampleEllipse(R * 0.28, R * 0.65, R * 0.18, R * 0.14, 14, 0);
        pts = pts.concat(n1, n2);
        return pts.map(function (p, idx) {
          var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.3 || 40;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(idx / pts.length), size: o.size, life: o.life * 1.1, drag: 0.92 };
        });
      }
    },
    { id: 'dandelion', name: '蒲公英', emoji: '🌼',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 0.9;
        for (var i = 0; i < 20; i++) {
          var a = i / 20 * Math.PI * 2;
          for (var j = 0; j < 3; j++) {
            var t = 0.4 + j * 0.25;
            var x = Math.cos(a) * R * t, y = Math.sin(a) * R * t;
            var sp = R * 2.4 * t;
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(t), size: o.size * 0.9, life: o.life * 1.15, drag: 0.93, gravity: o.gravity * 0.4 });
          }
        }
        // 中心小球
        for (var k = 0; k < 30; k++) {
          var aa = Math.random() * Math.PI * 2;
          var sp2 = R * 0.4 * Math.random();
          list.push({ vx: Math.cos(aa) * sp2, vy: Math.sin(aa) * sp2, col: colorFn(0.9), size: o.size, life: o.life, drag: 0.94 });
        }
        return list;
      }
    },
    { id: 'butterfly', name: '蝴蝶', emoji: '🦋',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 0.95;
        [-1, 1].forEach(function (side) {
          // 上翅
          var upper = sampleEllipse(R * 0.35 * side, -R * 0.35, R * 0.42, R * 0.32, 20, -0.4 * side);
          // 下翅
          var lower = sampleEllipse(R * 0.28 * side, R * 0.3, R * 0.32, R * 0.24, 16, 0.6 * side);
          upper.concat(lower).forEach(function (p) {
            var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.4 || 40;
            var a = Math.atan2(p.y, p.x);
            list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(0.5 + 0.4 * side * 0.5), size: o.size * 0.95, life: o.life * 1.1, drag: 0.92 });
          });
        });
        // 身体
        for (var i = 0; i < 16; i++) {
          var y = -R * 0.5 + (i / 16) * R * 1.05;
          var sp2 = Math.abs(y) * 2.4 || 40;
          list.push({ vx: 0, vy: y * 2.4, col: colorFn(0), size: o.size, life: o.life, drag: 0.93 });
        }
        return list;
      }
    },
    { id: 'tree', name: '烟花树', emoji: '🌲',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 1.05;
        var levels = 5;
        for (var lv = 0; lv < levels; lv++) {
          var y0 = R * (0.6 - lv * 0.3);
          var w = R * (0.25 + lv * 0.22);
          var per = Math.max(10, Math.floor(o.count / levels));
          for (var i = 0; i < per; i++) {
            var t = i / (per - 1);
            var x = (t - 0.5) * 2 * w;
            var y = y0 - Math.abs(t - 0.5) * 2 * w * 0.4;
            var sp = Math.sqrt(x * x + y * y) * 2.3 || 40;
            var aa = Math.atan2(y, x);
            list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(lv / levels), size: o.size * 0.95, life: o.life * 1.15, drag: 0.93, gravity: o.gravity * 0.7 });
          }
        }
        return list;
      }
    },
    { id: 'jellyfish', name: '水母', emoji: '🎐',
      gen: function (o, colorFn) {
        var list = [];
        var R = o.maxSpeed * 0.95;
        var domeN = Math.max(40, Math.floor(o.count * 0.5));
        for (var i = 0; i < domeN; i++) {
          var a = Math.PI + i / domeN * Math.PI;
          var x = Math.cos(a) * R, y = Math.sin(a) * R * 0.85;
          var sp = Math.sqrt(x * x + y * y) * 2.4 || 60;
          var aa = Math.atan2(y, x);
          list.push({ vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, col: colorFn(i / domeN), size: o.size, life: o.life * 1.05, drag: 0.92 });
        }
        // 触须
        var tentacles = 5;
        var per = Math.max(12, Math.floor(o.count * 0.5 / tentacles));
        for (var t = 0; t < tentacles; t++) {
          var bx = -R * 0.6 + (t / (tentacles - 1)) * R * 1.2;
          for (var j = 0; j < per; j++) {
            var u = j / per;
            var x2 = bx + Math.sin(u * Math.PI * 3) * R * 0.12;
            var y2 = R * 0.4 + u * R * 0.7;
            var sp2 = Math.sqrt(x2 * x2 + y2 * y2) * 2.3 || 60;
            var aa2 = Math.atan2(y2, x2);
            list.push({ vx: Math.cos(aa2) * sp2, vy: Math.sin(aa2) * sp2, col: colorFn(0.6 + 0.4 * u), size: o.size * 0.8, life: o.life * 1.15, drag: 0.93, gravity: o.gravity * 0.5 });
          }
        }
        return list;
      }
    },
    { id: 'square', name: '方框', emoji: '⬜',
      gen: function (o, colorFn) {
        var R = o.maxSpeed * 0.9;
        var pts = [
          { x: -R, y: -R }, { x: R, y: -R }, { x: R, y: R }, { x: -R, y: R }
        ];
        var samples = samplePolyline(pts, Math.max(10, Math.floor(o.count / 4)));
        return samples.map(function (p) {
          var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.4 || 40;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size * 0.9, life: o.life * 1.05, drag: 0.92 };
        });
      }
    },
    { id: 'diamond', name: '菱形', emoji: '🔶',
      gen: function (o, colorFn) {
        var R = o.maxSpeed * 0.95;
        var pts = [{ x: 0, y: -R }, { x: R, y: 0 }, { x: 0, y: R }, { x: -R, y: 0 }];
        var samples = samplePolyline(pts, Math.max(10, Math.floor(o.count / 4)));
        return samples.map(function (p) {
          var sp = Math.sqrt(p.x * p.x + p.y * p.y) * 2.5 || 40;
          var a = Math.atan2(p.y, p.x);
          return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(p.t), size: o.size, life: o.life * 1.05, drag: 0.92 };
        });
      }
    },
    { id: 'text', name: '文字烟花', emoji: '🔤',
      gen: function (o, colorFn) {
        return textParticleSpecs(o, colorFn);
      }
    }
  ];

  /* 文字烟花采样 */
  var textCache = {};
  function getTextPoints(text, font, size, count) {
    var key = text + '|' + font + '|' + size + '|' + count;
    if (textCache[key]) return textCache[key];
    var c = document.createElement('canvas');
    var ctx = c.getContext('2d');
    ctx.font = font.replace('900px', size + 'px');
    var metrics = ctx.measureText(text);
    var w = Math.ceil(metrics.width) + 20;
    var h = Math.ceil(size * 1.4);
    c.width = w;
    c.height = h;
    ctx = c.getContext('2d');
    ctx.font = font.replace('900px', size + 'px');
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(text, w / 2, h / 2);
    var img = ctx.getImageData(0, 0, w, h).data;
    var pts = [];
    var step = Math.max(2, Math.floor(Math.sqrt((w * h) / (count * 2))));
    for (var y = 0; y < h; y += step) {
      for (var x = 0; x < w; x += step) {
        var idx = (y * w + x) * 4;
        if (img[idx + 3] > 128) {
          pts.push({ x: x - w / 2, y: y - h / 2 });
        }
      }
    }
    // 若太稀疏，直接随机补齐
    if (pts.length > count) {
      var sampled = [];
      for (var i = 0; i < count; i++) {
        sampled.push(pts[Math.floor(Math.random() * pts.length)]);
      }
      pts = sampled;
    }
    textCache[key] = pts;
    return pts;
  }

  function textParticleSpecs(o, colorFn) {
    var text = state.text || '烟花';
    var font = state.textFont || "bold 900px 'Microsoft YaHei','PingFang SC',sans-serif";
    var size = state.textSize || 72;
    var pts = getTextPoints(text, font, size, o.count);
    // 缩放，使文字最大宽度匹配爆炸半径
    var maxX = 1;
    pts.forEach(function (p) { if (Math.abs(p.x) > maxX) maxX = Math.abs(p.x); });
    var scale = (o.maxSpeed * 1.6) / Math.max(40, maxX);
    var list = [];
    pts.forEach(function (p, i) {
      var x = p.x * scale, y = p.y * scale;
      var sp = Math.sqrt(x * x + y * y) * 2.0 || 60;
      var a = Math.atan2(y, x);
      list.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col: colorFn(i / pts.length), size: o.size * 1.0, life: o.life * 1.3, drag: 0.92, gravity: o.gravity * 0.25 });
    });
    return list;
  }

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    scene: 'birthday',
    patterns: { burst: true, ring: true, star5: true, heart: true, willow: true },
    auto: true,
    interval: 0.8,
    amount: 1,
    count: 160,
    radius: 140,
    life: 1.4,
    gravity: 160,
    size: 2,
    rocket: true,
    twinkle: true,
    subBurst: false,
    colorMode: 'rainbow',
    color1: '#ff4d6d',
    color2: '#ffd166',
    text: '生日快乐',
    textSize: 72,
    textFont: "bold 900px 'Microsoft YaHei','PingFang SC',sans-serif",
    trail: true,
    glow: true,
    stars: true,
    moon: true,
    reflection: false,
    smoke: false,
    sound: false,
    volume: 60,
    bg: 'night',
    bgCustom: '#0b1226',
    paused: false,
    hiddenUI: false,
    bursts: 0
  };

  /* ============================================================
   * DOM
   * ============================================================ */
  var sceneGridEl    = $('fw-scene-grid');
  var patGridEl      = $('fw-pat-grid');
  var patCountEl     = $('fw-pat-count');
  var patAllBtn      = $('fw-pat-all');
  var patNoneBtn     = $('fw-pat-none');

  var autoEl         = $('fw-auto');
  var intervalEl     = $('fw-interval'), intervalValEl = $('fw-interval-val');
  var amountEl       = $('fw-amount'), amountValEl = $('fw-amount-val');
  var particlesEl    = $('fw-particles'), particlesValEl = $('fw-particles-val');
  var radiusEl       = $('fw-radius'), radiusValEl = $('fw-radius-val');
  var lifeEl         = $('fw-life'), lifeValEl = $('fw-life-val');
  var gravityEl      = $('fw-gravity'), gravityValEl = $('fw-gravity-val');
  var sizeEl         = $('fw-size'), sizeValEl = $('fw-size-val');
  var rocketEl       = $('fw-rocket');
  var twinkleEl      = $('fw-twinkle');
  var subBurstEl     = $('fw-sub-burst');

  var colorModeEl    = $('fw-color-mode');
  var colorRowEl     = $('fw-color-row');
  var color1El       = $('fw-color-1');
  var color2El       = $('fw-color-2');

  var textInEl       = $('fw-text');
  var textSizeEl     = $('fw-text-size');
  var textFontEl     = $('fw-text-font');

  var trailEl        = $('fw-trail');
  var glowEl         = $('fw-glow');
  var starsEl        = $('fw-stars');
  var moonEl         = $('fw-moon');
  var reflectionEl   = $('fw-reflection');
  var smokeEl        = $('fw-smoke');
  var soundEl        = $('fw-sound');
  var volumeEl       = $('fw-volume'), volumeValEl = $('fw-volume-val');

  var bgEl           = $('fw-bg');
  var bgCustomRowEl  = $('fw-bg-custom-row');
  var bgCustomEl     = $('fw-bg-custom');

  var pauseBtn       = $('fw-pause');
  var clearBtn       = $('fw-clear');
  var burstBtn       = $('fw-burst');
  var fullscreenBtn  = $('fw-fullscreen');
  var hideUIBtn      = $('fw-hide-ui');

  var screenshotBtn  = $('fw-screenshot');
  var recordBtn      = $('fw-record');
  var gifBtn         = $('fw-gif');
  var exportHtmlBtn  = $('fw-export-html');

  var statsEl        = $('fw-stats');

  var wrapEl         = document.querySelector('.fw-wrap');
  var canvasWrapEl   = $('fw-canvas-wrap');
  var bgCanvas       = $('fw-bg-canvas');
  var bgCtx          = bgCanvas.getContext('2d');
  var canvas         = $('fw-canvas');
  var ctx            = canvas.getContext('2d');

  var hudFpsEl       = $('fw-hud-fps');
  var hudParticlesEl = $('fw-hud-particles');
  var hudBurstsEl    = $('fw-hud-bursts');
  var showUIBtn      = $('fw-hud-show-ui');
  var tipEl          = $('fw-tip');

  /* ============================================================
   * 画布尺寸
   * ============================================================ */
  var W = 0, H = 0, DPR = 1;
  function resizeCanvas() {
    var rect = canvasWrapEl.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    bgCanvas.width = Math.round(W * DPR);
    bgCanvas.height = Math.round(H * DPR);
    bgCanvas.style.width = W + 'px';
    bgCanvas.style.height = H + 'px';
    bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

    drawBackground();
  }
  window.addEventListener('resize', function () {
    clearTimeout(resizeCanvas._t);
    resizeCanvas._t = setTimeout(resizeCanvas, 150);
  });

  /* ============================================================
   * 背景绘制（星空 / 月亮 / 渐变）
   * ============================================================ */
  var bgStars = [];
  function initStars() {
    bgStars = [];
    var n = Math.round(W * H / 5200);
    n = Math.max(80, Math.min(360, n));
    for (var i = 0; i < n; i++) {
      bgStars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.92,
        r: 0.3 + Math.random() * 1.4,
        a: 0.35 + Math.random() * 0.6,
        tw: Math.random() * Math.PI * 2,
        sp: 0.3 + Math.random() * 1.2
      });
    }
  }

  function getBgColors() {
    if (state.bg === 'night') return ['#050a18', '#0b1226', '#13203f'];
    if (state.bg === 'dark') return ['#000000', '#03040a', '#060914'];
    if (state.bg === 'purple') return ['#12081f', '#1c0b2e', '#2a1244'];
    if (state.bg === 'dawn') return ['#0b1e3a', '#18355c', '#3b5a8c'];
    return [state.bgCustom, state.bgCustom, state.bgCustom];
  }

  function drawBackground() {
    if (!W || !H) return;
    var cols = getBgColors();
    var g = bgCtx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.6, cols[1]);
    g.addColorStop(1, cols[2]);
    bgCtx.fillStyle = g;
    bgCtx.fillRect(0, 0, W, H);

    // 月亮
    if (state.moon) {
      var mx = W * 0.82, my = H * 0.2, mr = Math.max(26, Math.min(W, H) * 0.06);
      var mg = bgCtx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 3.2);
      mg.addColorStop(0, 'rgba(255,244,214,0.35)');
      mg.addColorStop(0.4, 'rgba(255,244,214,0.09)');
      mg.addColorStop(1, 'rgba(255,244,214,0)');
      bgCtx.fillStyle = mg;
      bgCtx.beginPath();
      bgCtx.arc(mx, my, mr * 3.2, 0, Math.PI * 2);
      bgCtx.fill();

      bgCtx.save();
      bgCtx.beginPath();
      bgCtx.arc(mx, my, mr, 0, Math.PI * 2);
      bgCtx.clip();
      bgCtx.fillStyle = '#f6e7b8';
      bgCtx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      // 月牙缺口
      bgCtx.fillStyle = cols[1];
      bgCtx.beginPath();
      bgCtx.arc(mx + mr * 0.55, my - mr * 0.25, mr * 0.92, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.restore();
    }

    // 星空
    if (state.stars) {
      if (!bgStars.length) initStars();
      bgStars.forEach(function (s) {
        bgCtx.fillStyle = 'rgba(255,255,255,' + s.a + ')';
        bgCtx.beginPath();
        bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        bgCtx.fill();
      });
    }
  }

  /* ============================================================
   * 音效（Web Audio 合成）
   * ============================================================ */
  var audioCtx = null;
  function ensureAudio() {
    if (audioCtx) return audioCtx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    } catch (e) {}
    return audioCtx;
  }
  function playExplosionSound() {
    if (!state.sound) return;
    var ac = ensureAudio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    var vol = state.volume / 100 * 0.35;

    // 噪声爆炸
    var dur = 0.7;
    var sr = ac.sampleRate;
    var len = Math.floor(sr * dur);
    var buffer = ac.createBuffer(1, len, sr);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) {
      var t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2);
    }
    var src = ac.createBufferSource();
    src.buffer = buffer;

    var filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.frequency.exponentialRampToValueAtTime(140, ac.currentTime + dur);

    var gain = ac.createGain();
    gain.gain.value = vol;
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();

    // 低音“咚”
    var osc = ac.createOscillator();
    var og = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ac.currentTime + 0.25);
    og.gain.setValueAtTime(vol * 0.8, ac.currentTime);
    og.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.28);
    osc.connect(og);
    og.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.3);
  }
  function playRocketSound() {
    if (!state.sound) return;
    var ac = ensureAudio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    var vol = state.volume / 100 * 0.12;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sawtooth';
    var dur = 0.65;
    osc.frequency.setValueAtTime(1400, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(260, ac.currentTime + dur);
    gain.gain.setValueAtTime(0.0001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(vol, ac.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.05);
  }

  /* ============================================================
   * 粒子系统
   * ============================================================ */
  var particles = [];
  var rockets = [];
  var smokes = [];
  var subBurstQueue = [];
  var MAX_PARTICLES = 4200;

  function addParticle(p) { if (particles.length < MAX_PARTICLES) particles.push(p); }

  function colorPicker() {
    var mode = state.colorMode;
    var base1 = hexToRgb(state.color1);
    var base2 = hexToRgb(state.color2);
    if (mode === 'single') {
      return function () { return base1.slice(); };
    }
    if (mode === 'dual') {
      return function (t) {
        t = t == null ? Math.random() : t;
        return (t < 0.5) ? base1.slice() : base2.slice();
      };
    }
    if (mode === 'gradient') {
      var hueStart = Math.random() * 360;
      return function (t) {
        t = t == null ? Math.random() : t;
        return hslToRgb(hueStart + t * 180, 0.95, 0.62);
      };
    }
    // rainbow
    var baseHue = Math.random() * 360;
    return function (t) {
      t = t == null ? Math.random() : t;
      return hslToRgb(baseHue + t * 300 + Math.random() * 30, 0.95, 0.62);
    };
  }

  function getActivePatternIds() {
    var ids = [];
    PATTERNS.forEach(function (p) {
      if (state.patterns[p.id]) ids.push(p.id);
    });
    return ids;
  }

  function getPattern(id) {
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i].id === id) return PATTERNS[i];
    }
    return PATTERNS[0];
  }

  function spawnBurstAt(cx, cy, patternId, colorFnOverride, opts) {
    opts = opts || {};
    var pid = patternId;
    if (!pid) {
      var active = getActivePatternIds();
      pid = active.length ? active[Math.floor(Math.random() * active.length)] : PATTERNS[Math.floor(Math.random() * PATTERNS.length)].id;
    }
    var pat = getPattern(pid);
    var o = {
      count: opts.count || state.count,
      maxSpeed: (opts.radius || state.radius) * 2.4,
      size: state.size,
      life: state.life,
      gravity: state.gravity,
      twinkle: state.twinkle
    };
    var colorFn = colorFnOverride || colorPicker();
    var specs;
    try { specs = pat.gen(o, colorFn); } catch (e) { specs = []; }
    specs.forEach(function (s) {
      var gravity = s.gravity !== undefined ? s.gravity : state.gravity;
      var drag = s.drag !== undefined ? s.drag : 0.985;
      addParticle({
        x: cx, y: cy,
        vx: s.vx, vy: s.vy,
        r: s.col[0], g: s.col[1], b: s.col[2],
        size: s.size || state.size,
        life: s.life || state.life,
        maxLife: s.life || state.life,
        blink: !!s.blink,
        drag: drag,
        gravity: gravity,
        second: state.subBurst && Math.random() < 0.18 ? true : false,
        secondDone: false
      });
    });

    if (state.smoke) {
      for (var i = 0; i < 6; i++) {
        smokes.push({
          x: cx + rand(-12, 12),
          y: cy + rand(-12, 12),
          r: rand(18, 42),
          a: 0.35,
          life: 1.5 + Math.random() * 1.2,
          maxLife: 2.7,
          vy: rand(-18, 8),
          vx: rand(-6, 6)
        });
      }
    }

    state.bursts++;
    playExplosionSound();
    updateHud();
    if (state.subBurst && opts.allowSub !== false) {
      // 部分二次爆炸排队
      var subCount = 1 + Math.floor(Math.random() * 3);
      for (var k = 0; k < subCount; k++) {
        subBurstQueue.push({
          time: performance.now() + 250 + Math.random() * 400,
          x: cx + rand(-state.radius * 0.6, state.radius * 0.6),
          y: cy + rand(-state.radius * 0.6, state.radius * 0.6)
        });
      }
    }
  }

  function spawnRocketAt(x, y) {
    if (!state.rocket) {
      spawnBurstAt(x, y);
      return;
    }
    var targetX = x;
    var targetY = y;
    rockets.push({
      x: x + rand(-20, 20),
      y: H + 10,
      tx: targetX,
      ty: targetY,
      vx: 0,
      vy: 0,
      color: colorPicker()(),
      speed: rand(520, 720),
      life: 1.4,
      trail: []
    });
    playRocketSound();
  }

  function burstRandom() {
    var x = W * rand(0.12, 0.88);
    var y = H * rand(0.14, 0.62);
    spawnRocketAt(x, y);
  }

  function burstAtPoint(x, y) {
    spawnRocketAt(x, y);
  }

  /* ============================================================
   * 主循环
   * ============================================================ */
  var lastTs = 0;
  var fpsAcc = 0, fpsCount = 0, fpsShown = 60;
  var autoTimer = 0;
  var rafId = 0;

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    var dt = (ts - lastTs) / 1000;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    lastTs = ts;

    if (!state.paused) {
      autoTimer += dt;
      if (state.auto && autoTimer >= state.interval) {
        autoTimer = 0;
        for (var i = 0; i < state.amount; i++) {
          setTimeout(burstRandom, i * 120);
        }
      }
      updateRockets(dt);
      updateParticles(dt);
      updateSmokes(dt);
      updateSubBursts(ts);
    }

    renderFrame(dt);

    fpsAcc += dt;
    fpsCount++;
    if (fpsAcc >= 0.5) {
      fpsShown = Math.round(fpsCount / fpsAcc);
      fpsAcc = 0;
      fpsCount = 0;
      updateHud();
    }
  }

  function updateRockets(dt) {
    for (var i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i];
      var dx = r.tx - r.x;
      var dy = r.ty - r.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var step = r.speed * dt;
      if (dist <= step) {
        r.x = r.tx;
        r.y = r.ty;
        spawnBurstAt(r.tx, r.ty);
        rockets.splice(i, 1);
        continue;
      }
      r.x += dx / dist * step;
      r.y += dy / dist * step;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 14) r.trail.shift();
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      var dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy *= dragPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // 二次爆炸
      if (p.second && !p.secondDone && p.life < p.maxLife * 0.62) {
        p.secondDone = true;
        spawnBurstAt(p.x, p.y, null, null, {
          count: 60,
          radius: 60,
          allowSub: false
        });
      }
    }
  }

  function updateSmokes(dt) {
    for (var i = smokes.length - 1; i >= 0; i--) {
      var s = smokes[i];
      s.life -= dt;
      if (s.life <= 0) { smokes.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += dt * 20;
    }
  }

  function updateSubBursts(now) {
    for (var i = subBurstQueue.length - 1; i >= 0; i--) {
      if (subBurstQueue[i].time <= now) {
        var q = subBurstQueue[i];
        subBurstQueue.splice(i, 1);
        spawnBurstAt(q.x, q.y, null, null, {
          count: 90,
          radius: 70,
          allowSub: false
        });
      }
    }
  }

  function renderFrame(dt) {
    // 残影
    if (state.trail) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
    }

    ctx.globalCompositeOperation = state.glow ? 'lighter' : 'source-over';

    // 烟雾
    for (var i = 0; i < smokes.length; i++) {
      var s = smokes[i];
      var a = Math.max(0, s.life / s.maxLife) * 0.28;
      var grd = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
      grd.addColorStop(0, 'rgba(180,190,210,' + a + ')');
      grd.addColorStop(1, 'rgba(180,190,210,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 粒子
    for (var j = 0; j < particles.length; j++) {
      var p = particles[j];
      var lifeRatio = p.life / p.maxLife;
      var alpha = clamp(lifeRatio * 1.25, 0, 1);
      if (p.blink) alpha *= 0.4 + Math.random() * 0.6;
      var rad = p.size * (0.5 + 0.5 * lifeRatio);
      ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();

      // 拖尾短线（根据速度）
      var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (speed > 40) {
        var len = Math.min(14, speed * 0.02);
        var ux = p.vx / speed, uy = p.vy / speed;
        ctx.strokeStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + (alpha * 0.45).toFixed(3) + ')';
        ctx.lineWidth = rad * 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x - ux * len, p.y - uy * len);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }

    // 火箭
    for (var k = 0; k < rockets.length; k++) {
      var r = rockets[k];
      var col = r.color;
      // 拖尾
      for (var t = 0; t < r.trail.length; t++) {
        var pt = r.trail[t];
        var ratio = t / r.trail.length;
        ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (ratio * 0.45).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1 + ratio * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // 头部
      ctx.fillStyle = 'rgba(255,250,220,0.95)';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0.4)';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 地面倒影（简易镜像：将主画布半透明翻转绘制）
    if (state.reflection && !state.trail) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.16;
      var reflH = H * 0.4;
      ctx.translate(0, H);
      ctx.scale(1, -1);
      ctx.drawImage(canvas, 0, H * DPR - reflH * DPR, canvas.width, reflH * DPR, 0, 0, W, reflH);
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  function updateHud() {
    hudFpsEl.textContent = 'FPS ' + fpsShown;
    hudParticlesEl.textContent = '粒子 ' + particles.length;
    hudBurstsEl.textContent = '已燃放 ' + state.bursts;
    statsEl.textContent = '粒子 ' + particles.length + ' · FPS ' + fpsShown + ' · 已燃放 ' + state.bursts;
  }

  /* ============================================================
   * 花型网格 UI
   * ============================================================ */
  function renderPatternGrid() {
    patCountEl.textContent = PATTERNS.length;
    var html = '';
    PATTERNS.forEach(function (p) {
      var checked = !!state.patterns[p.id];
      html += '<label class="fw-pat-item' + (checked ? ' checked' : '') + '" data-id="' + p.id + '">' +
        '<input type="checkbox"' + (checked ? ' checked' : '') + '>' +
        '<span class="fw-pat-emoji">' + p.emoji + '</span>' +
        '<span>' + escapeHtml(p.name) + '</span>' +
        '</label>';
    });
    patGridEl.innerHTML = html;
  }

  patGridEl.addEventListener('change', function (e) {
    var item = e.target.closest('.fw-pat-item');
    if (!item) return;
    var id = item.dataset.id;
    var checked = item.querySelector('input').checked;
    state.patterns[id] = checked;
    item.classList.toggle('checked', checked);
    saveDraft();
  });

  patAllBtn.addEventListener('click', function () {
    PATTERNS.forEach(function (p) { state.patterns[p.id] = true; });
    renderPatternGrid();
    saveDraft();
  });
  patNoneBtn.addEventListener('click', function () {
    PATTERNS.forEach(function (p) { state.patterns[p.id] = false; });
    renderPatternGrid();
    saveDraft();
  });

  /* ============================================================
   * 参数绑定
   * ============================================================ */
  function bindRange(el, valEl, key, suffix, cb) {
    el.addEventListener('input', function () {
      state[key] = parseFloat(this.value);
      valEl.textContent = state[key] + (suffix || '');
      if (cb) cb();
      saveDraft();
    });
  }
  bindRange(intervalEl, intervalValEl, 'interval', 's');
  bindRange(amountEl, amountValEl, 'amount', '');
  bindRange(particlesEl, particlesValEl, 'count', '');
  bindRange(radiusEl, radiusValEl, 'radius', '');
  bindRange(lifeEl, lifeValEl, 'life', 's');
  bindRange(gravityEl, gravityValEl, 'gravity', '');
  bindRange(sizeEl, sizeValEl, 'size', '');
  bindRange(volumeEl, volumeValEl, 'volume', '%');

  autoEl.addEventListener('change', function () { state.auto = this.checked; saveDraft(); });
  rocketEl.addEventListener('change', function () { state.rocket = this.checked; saveDraft(); });
  twinkleEl.addEventListener('change', function () { state.twinkle = this.checked; saveDraft(); });
  subBurstEl.addEventListener('change', function () { state.subBurst = this.checked; saveDraft(); });

  colorModeEl.addEventListener('change', function () {
    state.colorMode = this.value;
    colorRowEl.style.display = (state.colorMode === 'single' || state.colorMode === 'dual') ? '' : 'none';
    saveDraft();
  });
  color1El.addEventListener('input', function () { state.color1 = this.value; saveDraft(); });
  color2El.addEventListener('input', function () { state.color2 = this.value; saveDraft(); });

  textInEl.addEventListener('input', function () { state.text = this.value; saveDraft(); });
  textSizeEl.addEventListener('input', function () {
    state.textSize = parseInt(this.value, 10) || 72;
    saveDraft();
  });
  textFontEl.addEventListener('change', function () {
    state.textFont = this.value;
    saveDraft();
  });

  trailEl.addEventListener('change', function () {
    state.trail = this.checked;
    if (!state.trail) {
      ctx.clearRect(0, 0, W, H);
    }
    saveDraft();
  });
  glowEl.addEventListener('change', function () { state.glow = this.checked; saveDraft(); });
  starsEl.addEventListener('change', function () { state.stars = this.checked; drawBackground(); saveDraft(); });
  moonEl.addEventListener('change', function () { state.moon = this.checked; drawBackground(); saveDraft(); });
  reflectionEl.addEventListener('change', function () { state.reflection = this.checked; saveDraft(); });
  smokeEl.addEventListener('change', function () { state.smoke = this.checked; saveDraft(); });
  soundEl.addEventListener('change', function () {
    state.sound = this.checked;
    if (state.sound) { ensureAudio(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); }
    saveDraft();
  });

  bgEl.addEventListener('change', function () {
    state.bg = this.value;
    bgCustomRowEl.style.display = (state.bg === 'custom') ? '' : 'none';
    drawBackground();
    saveDraft();
  });
  bgCustomEl.addEventListener('input', function () {
    state.bgCustom = this.value;
    if (state.bg === 'custom') drawBackground();
    saveDraft();
  });

  /* ============================================================
   * 操作按钮
   * ============================================================ */
  pauseBtn.addEventListener('click', function () {
    state.paused = !state.paused;
    this.textContent = state.paused ? '▶️ 继续' : '⏸️ 暂停';
  });

  clearBtn.addEventListener('click', function () {
    particles = [];
    rockets = [];
    smokes = [];
    subBurstQueue = [];
    ctx.clearRect(0, 0, W, H);
    updateHud();
    toast('已清空');
  });

  burstBtn.addEventListener('click', function () {
    for (var i = 0; i < state.amount; i++) {
      setTimeout(burstRandom, i * 120);
    }
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      var el = document.documentElement;
      var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (fn) fn.call(el).catch(function () {});
    } else {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      if (exitFn) exitFn.call(document);
    }
  }
  fullscreenBtn.addEventListener('click', toggleFullscreen);

  hideUIBtn.addEventListener('click', function () {
    state.hiddenUI = true;
    wrapEl.classList.add('ui-hidden');
    showUIBtn.hidden = false;
    setTimeout(resizeCanvas, 80);
  });
  showUIBtn.addEventListener('click', function () {
    state.hiddenUI = false;
    wrapEl.classList.remove('ui-hidden');
    showUIBtn.hidden = true;
    setTimeout(resizeCanvas, 80);
  });

  /* ============================================================
   * 画布交互（点击 / 拖拽燃放）
   * ============================================================ */
  var pointerDown = false;
  var lastBurstPos = { x: 0, y: 0 };

  function getCanvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left),
      y: (e.clientY - rect.top)
    };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    pointerDown = true;
    var p = getCanvasPos(e);
    lastBurstPos = p;
    burstAtPoint(p.x, p.y);
    if (tipEl) tipEl.classList.add('hidden');
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!pointerDown) return;
    var p = getCanvasPos(e);
    var dx = p.x - lastBurstPos.x;
    var dy = p.y - lastBurstPos.y;
    if (dx * dx + dy * dy > 48 * 48) {
      lastBurstPos = p;
      burstAtPoint(p.x, p.y);
    }
  });

  function releasePointer(e) {
    pointerDown = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ============================================================
   * 导出
   * ============================================================ */
  function compositeCanvas() {
    // 将背景 canvas 与主 canvas 合成一张
    var out = document.createElement('canvas');
    out.width = W * DPR;
    out.height = H * DPR;
    var octx = out.getContext('2d');
    octx.drawImage(bgCanvas, 0, 0);
    octx.drawImage(canvas, 0, 0);
    return out;
  }

  screenshotBtn.addEventListener('click', function () {
    var out = compositeCanvas();
    out.toBlob(function (blob) {
      if (!blob) { toast('截图失败'); return; }
      downloadBlob(blob, 'fireworks-' + Date.now() + '.png');
      toast('已保存截图 PNG');
    }, 'image/png');
  });

  recordBtn.addEventListener('click', function () {
    if (typeof MediaRecorder === 'undefined') {
      toast('当前浏览器不支持 MediaRecorder');
      return;
    }
    try {
      // 合成流：使用一个临时 canvas 每帧合成并捕获
      var recCanvas = compositeCanvas();
      var recCtx = recCanvas.getContext('2d');
      var stream = recCanvas.captureStream(30);
      var recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      var chunks = [];
      recorder.ondataavailable = function (e) {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = function () {
        var blob = new Blob(chunks, { type: 'video/webm' });
        downloadBlob(blob, 'fireworks-' + Date.now() + '.webm');
        toast('已录制 5 秒 WebM');
      };
      recorder.start();
      toast('开始录制 5 秒...');

      // 每隔 33ms 将当前画面绘制到 recCanvas
      var timer = setInterval(function () {
        recCtx.drawImage(bgCanvas, 0, 0, recCanvas.width, recCanvas.height);
        recCtx.drawImage(canvas, 0, 0, recCanvas.width, recCanvas.height);
      }, 33);

      setTimeout(function () {
        clearInterval(timer);
        recorder.stop();
      }, 5000);
    } catch (err) {
      toast('录屏失败：' + (err.message || err));
    }
  });

  gifBtn.addEventListener('click', function () {
    if (typeof window.gifshot === 'undefined') {
      toast('gifshot.min.js 未加载');
      return;
    }
    var btn = this;
    if (btn.disabled) return;
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '🎞️ 录制中...';

    var frames = [];
    var totalFrames = 18;
    var intervalMs = 160;
    var idx = 0;

    var timer = setInterval(function () {
      var c = compositeCanvas();
      frames.push(c.toDataURL('image/jpeg', 0.82));
      idx++;
      btn.textContent = '🎞️ ' + idx + '/' + totalFrames;
      if (idx >= totalFrames) {
        clearInterval(timer);
        toast('正在合成 GIF...');
        try {
          window.gifshot.createGIF({
            images: frames,
            gifWidth: 640,
            gifHeight: Math.round(640 * H / W),
            interval: intervalMs / 1000,
            numWorkers: 2
          }, function (obj) {
            btn.disabled = false;
            btn.textContent = oldText;
            if (!obj.error && obj.image) {
              var byteString = atob(obj.image.split(',')[1]);
              var ab = new ArrayBuffer(byteString.length);
              var ia = new Uint8Array(ab);
              for (var i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
              var blob = new Blob([ab], { type: 'image/gif' });
              downloadBlob(blob, 'fireworks-' + Date.now() + '.gif');
              toast('已导出 GIF');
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

  exportHtmlBtn.addEventListener('click', function () {
    var cfg = JSON.stringify({
      scene: state.scene,
      patterns: state.patterns,
      auto: state.auto,
      interval: state.interval,
      amount: state.amount,
      count: state.count,
      radius: state.radius,
      life: state.life,
      gravity: state.gravity,
      size: state.size,
      rocket: state.rocket,
      twinkle: state.twinkle,
      subBurst: state.subBurst,
      colorMode: state.colorMode,
      color1: state.color1,
      color2: state.color2,
      text: state.text,
      textSize: state.textSize,
      textFont: state.textFont,
      trail: state.trail,
      glow: state.glow,
      stars: state.stars,
      moon: state.moon,
      smoke: state.smoke,
      bg: state.bg,
      bgCustom: state.bgCustom
    });
    var html = buildStandaloneFireworksHTML(cfg);
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'fireworks-' + Date.now() + '.html');
    toast('已下载独立 HTML 烟花页');
  });

  /* 生成独立烟花 HTML（内嵌精简播放引擎） */
  function buildStandaloneFireworksHTML(cfgJson) {
    return '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>🎆 烟花</title>\n<style>\n' +
      'html,body{margin:0;height:100%;overflow:hidden;background:#050a18;}\n' +
      'canvas{display:block;width:100%;height:100%;}\n' +
      '.hint{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);color:rgba(255,255,255,.6);font-size:12px;font-family:system-ui,sans-serif;pointer-events:none;}\n' +
      '</style>\n</head>\n<body>\n' +
      '<canvas id="c"></canvas>\n<div class="hint">点击任意位置燃放 · 自动播放中</div>\n' +
      '<script>\n' +
      '(function(){\n' +
      '  var cfg = ' + cfgJson + ';\n' +
      '  var canvas = document.getElementById("c");\n' +
      '  var ctx = canvas.getContext("2d");\n' +
      '  var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);\n' +
      '  function resize(){ W = innerWidth; H = innerHeight; canvas.width = W*DPR; canvas.height = H*DPR; canvas.style.width = W+"px"; canvas.style.height = H+"px"; ctx.setTransform(DPR,0,0,DPR,0,0); drawBg(); }\n' +
      '  var bgCanvas = document.createElement("canvas");\n' +
      '  var bgCtx = bgCanvas.getContext("2d");\n' +
      '  function drawBg(){\n' +
      '    bgCanvas.width = W*DPR; bgCanvas.height = H*DPR;\n' +
      '    bgCtx.setTransform(DPR,0,0,DPR,0,0);\n' +
      '    var cols = cfg.bg === "night" ? ["#050a18","#0b1226","#13203f"] : (cfg.bg === "dark" ? ["#000","#03040a","#060914"] : (cfg.bg === "purple" ? ["#12081f","#1c0b2e","#2a1244"] : (cfg.bg === "dawn" ? ["#0b1e3a","#18355c","#3b5a8c"] : [cfg.bgCustom,cfg.bgCustom,cfg.bgCustom])));\n' +
      '    var g = bgCtx.createLinearGradient(0,0,0,H); g.addColorStop(0,cols[0]); g.addColorStop(0.6,cols[1]); g.addColorStop(1,cols[2]); bgCtx.fillStyle = g; bgCtx.fillRect(0,0,W,H);\n' +
      '    if(cfg.moon){ var mx = W*0.82, my = H*0.2, mr = Math.max(26, Math.min(W,H)*0.06); bgCtx.fillStyle = "#f6e7b8"; bgCtx.beginPath(); bgCtx.arc(mx,my,mr,0,Math.PI*2); bgCtx.fill(); bgCtx.fillStyle = cols[1]; bgCtx.beginPath(); bgCtx.arc(mx+mr*0.55,my-mr*0.25,mr*0.92,0,Math.PI*2); bgCtx.fill(); }\n' +
      '    if(cfg.stars){ for(var i=0;i<160;i++){ bgCtx.fillStyle = "rgba(255,255,255," + (0.3+Math.random()*0.6).toFixed(2) + ")"; bgCtx.beginPath(); bgCtx.arc(Math.random()*W, Math.random()*H*0.9, 0.4+Math.random()*1.3, 0, Math.PI*2); bgCtx.fill(); } }\n' +
      '  }\n' +
      '  function hexToRgb(hex){ var h=String(hex||"#fff").replace("#",""); if(h.length===3) h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2]; var num=parseInt(h,16); return [(num>>16)&255,(num>>8)&255,num&255]; }\n' +
      '  function hslToRgb(h,s,l){ h=((h%360)+360)%360/360; s=Math.max(0,Math.min(1,s)); l=Math.max(0,Math.min(1,l)); var r,g,b; if(s===0){r=g=b=l;} else { var hue2=function(p,q,t){ if(t<0)t+=1; if(t>1)t-=1; if(t<1/6)return p+(q-p)*6*t; if(t<1/2)return q; if(t<2/3)return p+(q-p)*(2/3-t)*6; return p; }; var q=l<0.5?l*(1+s):l+s-l*s; var p=2*l-q; r=hue2(p,q,h+1/3); g=hue2(p,q,h); b=hue2(p,q,h-1/3); } return [Math.round(r*255),Math.round(g*255),Math.round(b*255)]; }\n' +
      '  var particles = [];\n' +
      '  function colorFn(){ var m=cfg.colorMode; var c1=hexToRgb(cfg.color1), c2=hexToRgb(cfg.color2); if(m==="single") return function(){return c1.slice();}; if(m==="dual") return function(t){return (t==null?Math.random():t)<0.5?c1.slice():c2.slice();}; var base=Math.random()*360; return function(t){ t=t==null?Math.random():t; return hslToRgb(base+t*300+Math.random()*30, 0.95, 0.62); }; }\n' +
      '  function spawn(x,y,pid){ var cnt=cfg.count; var maxS=cfg.radius*2.4; var fn=colorFn(); for(var i=0;i<cnt;i++){ var a=Math.random()*Math.PI*2; var sp=maxS*(0.3+Math.random()*0.7); var col=fn(i/cnt); particles.push({x:x,y:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:col[0],g:col[1],b:col[2],size:cfg.size,life:cfg.life*(0.7+Math.random()*0.6),maxLife:cfg.life,blink:cfg.twinkle&&Math.random()<0.3,gravity:cfg.gravity}); } }\n' +
      '  var last=0, autoT=0;\n' +
      '  function loop(ts){ requestAnimationFrame(loop); var dt=Math.min(0.05,(ts-last)/1000||0.016); last=ts;\n' +
      '    autoT += dt; if(cfg.auto && autoT>=cfg.interval){ autoT=0; spawn(W*(0.15+Math.random()*0.7), H*(0.15+Math.random()*0.45)); }\n' +
      '    if(cfg.trail){ ctx.globalCompositeOperation="destination-out"; ctx.fillStyle="rgba(0,0,0,0.14)"; ctx.fillRect(0,0,W,H); } else { ctx.clearRect(0,0,W,H); }\n' +
      '    ctx.globalCompositeOperation = cfg.glow ? "lighter" : "source-over";\n' +
      '    for(var i=particles.length-1;i>=0;i--){ var p=particles[i]; p.life-=dt; if(p.life<=0){ particles.splice(i,1); continue; } p.vx*=Math.pow(0.985,dt*60); p.vy*=Math.pow(0.985,dt*60); p.vy+=p.gravity*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; var lr=p.life/p.maxLife; var a=Math.max(0,Math.min(1,lr*1.25)); if(p.blink) a*=0.4+Math.random()*0.6; ctx.fillStyle="rgba("+p.r+","+p.g+","+p.b+","+a.toFixed(3)+")"; ctx.beginPath(); ctx.arc(p.x,p.y,p.size*(0.5+0.5*lr),0,Math.PI*2); ctx.fill(); }\n' +
      '    ctx.globalCompositeOperation="source-over";\n' +
      '  }\n' +
      '  canvas.addEventListener("pointerdown", function(e){ var r=canvas.getBoundingClientRect(); spawn(e.clientX-r.left, e.clientY-r.top); });\n' +
      '  resize(); window.addEventListener("resize", resize); requestAnimationFrame(loop);\n' +
      '})();\n' +
      '<\/script>\n</body>\n</html>';
  }

  /* ============================================================
   * 预设场景
   * ============================================================ */
  var SCENES = {
    birthday: {
      patterns: { burst: true, ring: true, star5: true, heart: true, text: true },
      colorMode: 'rainbow', interval: 0.7, count: 160, radius: 150, life: 1.4,
      text: '生日快乐', bg: 'night', stars: true, moon: true, trail: true, glow: true,
      subBurst: false, smoke: false, rocket: true, twinkle: true, size: 2
    },
    newyear: {
      patterns: { burst: true, doubleRing: true, star6: true, willow: true, palm: true },
      colorMode: 'rainbow', interval: 0.45, count: 200, radius: 180, life: 1.6,
      text: '新年快乐', bg: 'night', stars: true, moon: false, trail: true, glow: true,
      subBurst: true, smoke: false, rocket: true, twinkle: true, size: 2.2
    },
    valentine: {
      patterns: { heart: true, rose: true, petal: true, ring: true },
      colorMode: 'dual', color1: '#ff4d8d', color2: '#ffd1e0',
      interval: 0.9, count: 180, radius: 150, life: 1.6,
      text: 'I ❤ U', bg: 'purple', stars: true, moon: true, trail: true, glow: true,
      subBurst: false, smoke: true, rocket: true, twinkle: true, size: 2
    },
    national: {
      patterns: { burst: true, doubleRing: true, star5: true, tree: true },
      colorMode: 'dual', color1: '#ff3030', color2: '#ffd700',
      interval: 0.7, count: 190, radius: 170, life: 1.5,
      text: '国庆快乐', bg: 'night', stars: true, moon: false, trail: true, glow: true,
      subBurst: true, smoke: false, rocket: true, twinkle: true, size: 2.2
    },
    propose: {
      patterns: { heart: true, rose: true, text: true, doubleRing: true },
      colorMode: 'dual', color1: '#ff79c6', color2: '#f8f8f2',
      interval: 1.1, count: 160, radius: 140, life: 1.7,
      text: 'Marry Me', bg: 'purple', stars: true, moon: true, trail: true, glow: true,
      subBurst: false, smoke: true, rocket: true, twinkle: true, size: 1.8
    },
    minimal: {
      patterns: { burst: true, ring: true },
      colorMode: 'single', color1: '#e2e8f0',
      interval: 1.6, count: 90, radius: 110, life: 1.3,
      text: 'Hello', bg: 'dark', stars: false, moon: true, trail: false, glow: true,
      subBurst: false, smoke: false, rocket: true, twinkle: false, size: 1.6
    }
  };

  function applyScene(name) {
    var s = SCENES[name];
    if (!s) return;
    state.scene = name;
    state.patterns = {};
    PATTERNS.forEach(function (p) { state.patterns[p.id] = !!s.patterns[p.id]; });
    state.colorMode = s.colorMode || 'rainbow';
    if (s.color1) state.color1 = s.color1;
    if (s.color2) state.color2 = s.color2;
    state.interval = s.interval !== undefined ? s.interval : state.interval;
    state.count = s.count !== undefined ? s.count : state.count;
    state.radius = s.radius !== undefined ? s.radius : state.radius;
    state.life = s.life !== undefined ? s.life : state.life;
    if (s.text) state.text = s.text;
    if (s.bg) state.bg = s.bg;
    state.stars = !!s.stars;
    state.moon = !!s.moon;
    state.trail = !!s.trail;
    state.glow = !!s.glow;
    state.subBurst = !!s.subBurst;
    state.smoke = !!s.smoke;
    state.rocket = s.rocket !== false;
    state.twinkle = !!s.twinkle;
    state.size = s.size !== undefined ? s.size : state.size;
    syncUIFromState();
    renderPatternGrid();
    drawBackground();
    ctx.clearRect(0, 0, W, H);
    particles = [];
    rockets = [];
    smokes = [];
    subBurstQueue = [];
    saveDraft();
  }

  sceneGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.fw-scene-btn');
    if (!btn) return;
    Array.prototype.forEach.call(sceneGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    applyScene(btn.dataset.scene);
    toast('已应用场景：' + btn.textContent.trim());
  });

  /* ============================================================
   * 设置同步 / 自动保存
   * ============================================================ */
  function syncUIFromState() {
    Array.prototype.forEach.call(sceneGridEl.children, function (b) {
      b.classList.toggle('active', b.dataset.scene === state.scene);
    });
    autoEl.checked = state.auto;
    intervalEl.value = state.interval; intervalValEl.textContent = state.interval + 's';
    amountEl.value = state.amount; amountValEl.textContent = state.amount;
    particlesEl.value = state.count; particlesValEl.textContent = state.count;
    radiusEl.value = state.radius; radiusValEl.textContent = state.radius;
    lifeEl.value = state.life; lifeValEl.textContent = state.life + 's';
    gravityEl.value = state.gravity; gravityValEl.textContent = state.gravity;
    sizeEl.value = state.size; sizeValEl.textContent = state.size;
    rocketEl.checked = state.rocket;
    twinkleEl.checked = state.twinkle;
    subBurstEl.checked = state.subBurst;
    colorModeEl.value = state.colorMode;
    colorRowEl.style.display = (state.colorMode === 'single' || state.colorMode === 'dual') ? '' : 'none';
    color1El.value = state.color1;
    color2El.value = state.color2;
    textInEl.value = state.text;
    textSizeEl.value = state.textSize;
    textFontEl.value = state.textFont;
    trailEl.checked = state.trail;
    glowEl.checked = state.glow;
    starsEl.checked = state.stars;
    moonEl.checked = state.moon;
    reflectionEl.checked = state.reflection;
    smokeEl.checked = state.smoke;
    soundEl.checked = state.sound;
    volumeEl.value = state.volume; volumeValEl.textContent = state.volume + '%';
    bgEl.value = state.bg;
    bgCustomRowEl.style.display = (state.bg === 'custom') ? '' : 'none';
    bgCustomEl.value = state.bgCustom;
    renderPatternGrid();
  }

  var DRAFT_KEY = 'fireworks_state_v1';
  var saveTimer = null;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          scene: state.scene,
          patterns: state.patterns,
          auto: state.auto,
          interval: state.interval,
          amount: state.amount,
          count: state.count,
          radius: state.radius,
          life: state.life,
          gravity: state.gravity,
          size: state.size,
          rocket: state.rocket,
          twinkle: state.twinkle,
          subBurst: state.subBurst,
          colorMode: state.colorMode,
          color1: state.color1,
          color2: state.color2,
          text: state.text,
          textSize: state.textSize,
          textFont: state.textFont,
          trail: state.trail,
          glow: state.glow,
          stars: state.stars,
          moon: state.moon,
          reflection: state.reflection,
          smoke: state.smoke,
          sound: state.sound,
          volume: state.volume,
          bg: state.bg,
          bgCustom: state.bgCustom
        }));
      } catch (e) {}
    }, 400);
  }

  function loadDraft() {
    try {
      var s = localStorage.getItem(DRAFT_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d || typeof d !== 'object') return false;
      Object.keys(d).forEach(function (k) {
        if (k === 'patterns' && d.patterns) {
          PATTERNS.forEach(function (p) {
            state.patterns[p.id] = !!d.patterns[p.id];
          });
        } else if (k in state) {
          state[k] = d[k];
        }
      });
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 键盘快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      pauseBtn.click();
    } else if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      clearBtn.click();
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      screenshotBtn.click();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      burstBtn.click();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      if (state.hiddenUI) showUIBtn.click();
      else hideUIBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  resizeCanvas();
  initStars();
  drawBackground();

  if (!loadDraft()) {
    // 默认场景
    applyScene('birthday');
  } else {
    syncUIFromState();
    renderPatternGrid();
    drawBackground();
  }

  // 3 秒后隐藏底部提示
  setTimeout(function () {
    if (tipEl) tipEl.classList.add('hidden');
  }, 5000);

  requestAnimationFrame(function (ts) {
    lastTs = ts;
    rafId = requestAnimationFrame(loop);
  });

  // 首屏立刻来几发
  setTimeout(function () {
    burstRandom();
  }, 300);
  setTimeout(function () {
    burstRandom();
  }, 900);
})();
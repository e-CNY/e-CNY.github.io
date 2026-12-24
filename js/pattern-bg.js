/* js/pattern-bg.js —— 图案背景生成器（50 种无缝 SVG 平铺图案） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ============================================================
   * 基础工具
   * ============================================================ */
  var toastEl = $('pt-toast');
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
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
  function n(v) {
    var num = Number(v);
    if (!isFinite(num)) return '0';
    return String(Math.round(num * 100) / 100);
  }

  /* ============================================================
   * SVG 基础绘制助手
   * ============================================================ */
  function circle(cx, cy, r, fill, opacity) {
    var s = '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(Math.max(0.1, r)) + '" fill="' + fill + '"';
    if (opacity !== undefined && opacity !== null && opacity < 1) s += ' opacity="' + opacity + '"';
    return s + '/>';
  }
  function circleStroke(cx, cy, r, stroke, sw) {
    return '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(Math.max(0.1, r)) +
      '" fill="none" stroke="' + stroke + '" stroke-width="' + n(sw) + '"/>';
  }
  function line(x1, y1, x2, y2, stroke, sw) {
    return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) +
      '" stroke="' + stroke + '" stroke-width="' + n(sw) + '" stroke-linecap="round"/>';
  }
  function rect(x, y, w, h, fill, opacity, rx) {
    var s = '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(0.1, w)) +
      '" height="' + n(Math.max(0.1, h)) + '" fill="' + fill + '"';
    if (rx) s += ' rx="' + n(rx) + '"';
    if (opacity !== undefined && opacity !== null && opacity < 1) s += ' opacity="' + opacity + '"';
    return s + '/>';
  }
  function path(d, stroke, sw, fill, opacity) {
    var s = '<path d="' + d + '" fill="' + (fill || 'none') + '"';
    if (stroke && stroke !== 'none') {
      s += ' stroke="' + stroke + '" stroke-width="' + n(sw) + '" stroke-linecap="round" stroke-linejoin="round"';
    }
    if (opacity !== undefined && opacity !== null && opacity < 1) s += ' opacity="' + opacity + '"';
    return s + '/>';
  }
  function starPts(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 8; i++) {
      var a = Math.PI / 4 * i;
      var rr = (i % 2 === 0) ? r : r * 0.38;
      pts.push(n(cx + rr * Math.cos(a)) + ',' + n(cy + rr * Math.sin(a)));
    }
    return pts.join(' ');
  }

  /* ============================================================
   * 50 种图案定义
   * ============================================================ */
  var PATTERNS = [
    /* ---------- 基础 ---------- */
    {
      id: 'dots', name: '圆点', cat: '基础',
      draw: function (c) { return circle(c.S / 2, c.S / 2, c.S * c.d * 0.4, c.fg); }
    },
    {
      id: 'rings', name: '圆环', cat: '基础',
      draw: function (c) { return circleStroke(c.S / 2, c.S / 2, c.S * c.d * 0.38, c.fg, c.sw); }
    },
    {
      id: 'polka', name: '波点交错', cat: '基础',
      draw: function (c) {
        var s = c.S, r = s * c.d * 0.18;
        return circle(s / 2, s / 2, r, c.fg) +
          circle(0, 0, r, c.fg) + circle(s, 0, r, c.fg) +
          circle(0, s, r, c.fg) + circle(s, s, r, c.fg);
      }
    },
    {
      id: 'diag-dots', name: '斜向波点', cat: '基础', baseAngle: 45,
      draw: function (c) {
        var s = c.S, r = s * c.d * 0.18;
        return circle(s / 2, s / 2, r, c.fg) + circle(0, 0, r, c.fg) + circle(s, s, r, c.fg);
      }
    },
    {
      id: 'square-dots', name: '圆角方点', cat: '基础',
      draw: function (c) {
        var s = c.S, sz = s * c.d * 0.5, rx = sz * 0.22;
        return rect((s - sz) / 2, (s - sz) / 2, sz, sz, c.fg, 1, rx);
      }
    },
    {
      id: 'grid', name: '方格网', cat: '基础',
      draw: function (c) {
        var s = c.S;
        return line(0, 0, s, 0, c.fg, c.sw) + line(0, 0, 0, s, c.fg, c.sw);
      }
    },
    {
      id: 'grid-fine', name: '细密方格', cat: '基础',
      draw: function (c) {
        var s = c.S, sw = c.sw * 0.6;
        return line(0, 0, s, 0, c.fg, sw) + line(0, 0, 0, s, c.fg, sw) +
          line(s / 2, 0, s / 2, s, c.fg, sw) + line(0, s / 2, s, s / 2, c.fg, sw);
      }
    },
    {
      id: 'checker', name: '棋盘格', cat: '基础',
      draw: function (c) {
        var s = c.S;
        return rect(0, 0, s / 2, s / 2, c.fg) + rect(s / 2, s / 2, s / 2, s / 2, c.fg);
      }
    },
    {
      id: 'checker-tri', name: '三角棋盘', cat: '基础',
      draw: function (c) {
        var s = c.S;
        return path('M 0 0 L ' + n(s) + ' 0 L 0 ' + n(s) + ' Z', 'none', 0, c.fg) +
          path('M ' + n(s) + ' ' + n(s) + ' L 0 ' + n(s) + ' L ' + n(s) + ' 0 Z', c.fg, c.sw, 'none');
      }
    },
    {
      id: 'diamond', name: '菱形格', cat: '基础',
      draw: function (c) {
        var s = c.S;
        return path('M ' + n(s / 2) + ' 0 L ' + n(s) + ' ' + n(s / 2) +
          ' L ' + n(s / 2) + ' ' + n(s) + ' L 0 ' + n(s / 2) + ' Z', c.fg, c.sw, 'none') +
          line(s / 2, 0, s / 2, s, c.fg, c.sw * 0.45) + line(0, s / 2, s, s / 2, c.fg, c.sw * 0.45);
      }
    },
    {
      id: 'rounded-grid', name: '圆角方格', cat: '基础',
      draw: function (c) {
        var s = c.S, rx = s * 0.12;
        return '<rect x="' + n(s * 0.08) + '" y="' + n(s * 0.08) + '" width="' + n(s * 0.84) +
          '" height="' + n(s * 0.84) + '" rx="' + n(rx) + '" ry="' + n(rx) +
          '" fill="none" stroke="' + c.fg + '" stroke-width="' + n(c.sw) + '"/>';
      }
    },
    {
      id: 'double-grid', name: '双线网格', cat: '基础',
      draw: function (c) {
        var s = c.S, sw = c.sw * 0.9, off = sw * 2;
        return line(0, off, s, off, c.fg, sw) + line(0, s - off, s, s - off, c.fg, sw) +
          line(off, 0, off, s, c.fg, sw) + line(s - off, 0, s - off, s, c.fg, sw);
      }
    },
    {
      id: 'ltile', name: 'L 形瓷砖', cat: '基础',
      draw: function (c) {
        var s = c.S;
        return path('M 0 0 H ' + n(s * 0.6) + ' V ' + n(s * 0.2) +
          ' H ' + n(s * 0.2) + ' V ' + n(s * 0.6) + ' H 0 Z', 'none', 0, c.fg);
      }
    },

    /* ---------- 条纹 ---------- */
    {
      id: 'diag-stripes', name: '斜条纹', cat: '条纹', baseAngle: 45,
      draw: function (c) {
        var s = c.S, bw = s * c.d * 0.5;
        return rect(0, 0, bw, s, c.fg) + rect(s / 2, 0, bw, s, c.fg);
      }
    },
    {
      id: 'h-stripes', name: '横条纹', cat: '条纹',
      draw: function (c) {
        var s = c.S, bh = s * c.d * 0.5;
        return rect(0, 0, s, bh, c.fg) + rect(0, s / 2, s, bh, c.fg);
      }
    },
    {
      id: 'v-stripes', name: '竖条纹', cat: '条纹',
      draw: function (c) {
        var s = c.S, bw = s * c.d * 0.5;
        return rect(0, 0, bw, s, c.fg) + rect(s / 2, 0, bw, s, c.fg);
      }
    },
    {
      id: 'crosshatch', name: '交叉斜线', cat: '条纹',
      draw: function (c) {
        var s = c.S;
        return line(0, 0, s, s, c.fg, c.sw) + line(0, s, s, 0, c.fg, c.sw);
      }
    },
    {
      id: 'plaid', name: '格纹', cat: '条纹',
      draw: function (c) {
        var s = c.S, sw = c.sw * 1.4, op = 0.45;
        return rect(0, 0, s, s / 2, c.fg, op) + rect(0, 0, s / 2, s, c.fg, op) +
          line(0, 0, s, 0, c.fg, sw) + line(0, 0, 0, s, c.fg, sw);
      }
    },
    {
      id: 'grad-stripes', name: '渐变条纹', cat: '条纹',
      draw: function (c) {
        var s = c.S, parts = '';
        for (var i = 0; i < 4; i++) {
          parts += rect(0, i * s / 4, s, s / 8, c.fg, 0.15 + i * 0.2);
        }
        return parts;
      }
    },

    /* ---------- 几何 ---------- */
    {
      id: 'herringbone', name: '人字纹', cat: '几何', baseAngle: 45,
      draw: function (c) {
        var s = c.S, parts = '';
        for (var r = 0; r < 2; r++) {
          for (var col = 0; col < 2; col++) {
            var x = col * s / 2, y = r * s / 2;
            var vert = (col + r) % 2 === 0;
            if (vert) parts += rect(x + s * 0.1, y + s * 0.1, s * 0.3, s * 0.8, c.fg);
            else parts += rect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.3, c.fg);
          }
        }
        return parts;
      }
    },
    {
      id: 'chevron', name: '人字折线', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 0 L ' + n(w / 2) + ' ' + n(h) + ' L ' + n(w) + ' 0', c.fg, c.sw, 'none') +
          path('M 0 ' + n(h) + ' L ' + n(w / 2) + ' ' + n(h * 2) + ' L ' + n(w) + ' ' + n(h), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'zigzag', name: '锯齿', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h) + ' L ' + n(w / 2) + ' 0 L ' + n(w) + ' ' + n(h), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'waves', name: '波浪线', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h / 2) + ' Q ' + n(w / 4) + ' 0 ' + n(w / 2) + ' ' + n(h / 2) +
          ' T ' + n(w) + ' ' + n(h / 2), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'brick', name: '砖墙', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return line(0, 0, w, 0, c.fg, c.sw) + line(0, h, w, h, c.fg, c.sw) +
          line(0, 0, 0, h, c.fg, c.sw) +
          line(w / 2, 0, w / 2, h / 2, c.fg, c.sw) + line(w / 2, h / 2, w / 2, h, c.fg, c.sw);
      }
    },
    {
      id: 'triangles', name: '三角格', cat: '几何', hRatio: 0.866,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 0 L ' + n(w) + ' 0 L ' + n(w / 2) + ' ' + n(h) + ' Z', 'none', 0, c.fg) +
          path('M 0 ' + n(h) + ' L ' + n(w) + ' ' + n(h) + ' L ' + n(w / 2) + ' 0 Z', c.fg, c.sw, 'none');
      }
    },
    {
      id: 'tri-color', name: '三角拼色', cat: '几何',
      draw: function (c) {
        var s = c.S;
        return path('M 0 0 L ' + n(s) + ' 0 L 0 ' + n(s) + ' Z', 'none', 0, c.fg, 0.85) +
          path('M ' + n(s) + ' ' + n(s) + ' L 0 ' + n(s) + ' L ' + n(s) + ' 0 Z', 'none', 0, c.fg, 0.45);
      }
    },
    {
      id: 'hexagon', name: '六边形蜂窝', cat: '几何', wRatio: 1.5, hRatio: 1.732,
      draw: function (c) {
        var w = c.w, h = c.h;
        var s = w / 1.5, r = s, hh = Math.sqrt(3) * r;
        function poly(cx, cy, rad) {
          var pts = [];
          for (var i = 0; i < 6; i++) {
            var a = Math.PI / 3 * i;
            pts.push(n(cx + rad * Math.cos(a)) + ',' + n(cy + rad * Math.sin(a)));
          }
          return '<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + c.fg + '" stroke-width="' + n(c.sw) + '"/>';
        }
        return poly(0, hh / 2, r) + poly(1.5 * r, 0, r) + poly(1.5 * r, hh, r);
      }
    },
    {
      id: 'honeycomb-dots', name: '蜂窝点阵', cat: '几何', wRatio: 1.5, hRatio: 1.732,
      draw: function (c) {
        var w = c.w, h = c.h;
        var s = w / 1.5, r = s, hh = Math.sqrt(3) * r;
        function poly(cx, cy, rad) {
          var pts = [];
          for (var i = 0; i < 6; i++) {
            var a = Math.PI / 3 * i;
            pts.push(n(cx + rad * Math.cos(a)) + ',' + n(cy + rad * Math.sin(a)));
          }
          return '<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + c.fg + '" stroke-width="' + n(c.sw * 0.7) + '"/>';
        }
        return poly(0, hh / 2, r) + poly(1.5 * r, 0, r) + poly(1.5 * r, hh, r) +
          circle(0, hh / 2, s * 0.1, c.fg) + circle(1.5 * r, 0, s * 0.1, c.fg);
      }
    },
    {
      id: 'scallop', name: '鱼鳞扇贝', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h) + ' A ' + n(w / 2) + ' ' + n(w / 2) + ' 0 0 1 ' + n(w) + ' ' + n(h), c.fg, c.sw, 'none') +
          path('M ' + n(w / 2) + ' 0 A ' + n(w / 4) + ' ' + n(w / 4) + ' 0 0 1 ' + n(w) + ' 0', c.fg, c.sw, 'none');
      }
    },
    {
      id: 'arches', name: '拱门', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h) + ' L 0 ' + n(h / 2) + ' A ' + n(w / 2) + ' ' + n(h / 2) +
          ' 0 0 1 ' + n(w) + ' ' + n(h / 2) + ' L ' + n(w) + ' ' + n(h), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'basketweave', name: '篮纹编织', cat: '几何',
      draw: function (c) {
        var s = c.S, parts = '';
        for (var gy = 0; gy < 2; gy++) {
          for (var gx = 0; gx < 2; gx++) {
            var x = gx * s / 2, y = gy * s / 2, cw = s / 2, ch = s / 2;
            if ((gx + gy) % 2 === 0) {
              parts += line(x, y + ch * 0.33, x + cw, y + ch * 0.33, c.fg, c.sw) +
                line(x, y + ch * 0.66, x + cw, y + ch * 0.66, c.fg, c.sw);
            } else {
              parts += line(x + cw * 0.33, y, x + cw * 0.33, y + ch, c.fg, c.sw) +
                line(x + cw * 0.66, y, x + cw * 0.66, y + ch, c.fg, c.sw);
            }
          }
        }
        return parts;
      }
    },
    {
      id: 'steps', name: '阶梯纹', cat: '几何', hRatio: 0.5,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h) + ' L ' + n(w / 4) + ' ' + n(h) +
          ' L ' + n(w / 4) + ' ' + n(h / 2) + ' L ' + n(w / 2) + ' ' + n(h / 2) +
          ' L ' + n(w / 2) + ' 0 L ' + n(w * 0.75) + ' 0 L ' + n(w * 0.75) + ' ' + n(h / 2) +
          ' L ' + n(w) + ' ' + n(h / 2), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'clouds', name: '云朵气泡', cat: '几何', hRatio: 0.6,
      draw: function (c) {
        var w = c.w, h = c.h;
        return path('M 0 ' + n(h) + ' Q ' + n(w * 0.25) + ' ' + n(h * 0.2) + ' ' + n(w * 0.5) + ' ' + n(h) +
          ' Q ' + n(w * 0.75) + ' ' + n(h * 0.2) + ' ' + n(w) + ' ' + n(h), c.fg, c.sw, 'none');
      }
    },

    /* ---------- 符号 ---------- */
    {
      id: 'crosses', name: '加号十字', cat: '符号',
      draw: function (c) {
        var s = c.S, l = s * 0.28;
        return line(s / 2 - l, s / 2, s / 2 + l, s / 2, c.fg, c.sw) +
          line(s / 2, s / 2 - l, s / 2, s / 2 + l, c.fg, c.sw);
      }
    },
    {
      id: 'four-stars', name: '四角星', cat: '符号',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2, r = s * c.d * 0.45;
        return path('M ' + n(cx) + ' ' + n(cy - r) + ' Q ' + n(cx) + ' ' + n(cy) + ' ' + n(cx + r) + ' ' + n(cy) +
          ' Q ' + n(cx) + ' ' + n(cy) + ' ' + n(cx) + ' ' + n(cy + r) +
          ' Q ' + n(cx) + ' ' + n(cy) + ' ' + n(cx - r) + ' ' + n(cy) +
          ' Q ' + n(cx) + ' ' + n(cy) + ' ' + n(cx) + ' ' + n(cy - r) + ' Z', 'none', 0, c.fg);
      }
    },
    {
      id: 'stars-dense', name: '星点阵', cat: '符号',
      draw: function (c) {
        var s = c.S, parts = '';
        for (var gy = 0; gy < 2; gy++) {
          for (var gx = 0; gx < 2; gx++) {
            var cx = (gx + 0.5) * s / 2, cy = (gy + 0.5) * s / 2, r = s * 0.06;
            parts += '<polygon points="' + starPts(cx, cy, r) + '" fill="' + c.fg + '"/>';
          }
        }
        return parts;
      }
    },
    {
      id: 'sunburst', name: '星芒放射', cat: '符号',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2, r = s * c.d * 0.45, parts = '';
        for (var i = 0; i < 8; i++) {
          var a = Math.PI * 2 / 8 * i;
          parts += line(cx, cy, cx + r * Math.cos(a), cy + r * Math.sin(a), c.fg, c.sw);
        }
        return parts;
      }
    },
    {
      id: 'snowflakes', name: '雪花', cat: '符号',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2, r = s * c.d * 0.42, parts = '';
        for (var i = 0; i < 6; i++) {
          var a = Math.PI / 3 * i;
          parts += line(cx, cy, cx + r * Math.cos(a), cy + r * Math.sin(a), c.fg, c.sw * 0.8);
          var bx = cx + r * 0.6 * Math.cos(a), by = cy + r * 0.6 * Math.sin(a);
          parts += line(bx, by, bx + r * 0.25 * Math.cos(a + 0.6), by + r * 0.25 * Math.sin(a + 0.6), c.fg, c.sw * 0.6);
          parts += line(bx, by, bx + r * 0.25 * Math.cos(a - 0.6), by + r * 0.25 * Math.sin(a - 0.6), c.fg, c.sw * 0.6);
        }
        return parts;
      }
    },
    {
      id: 'meander', name: '回纹迷宫', cat: '符号',
      draw: function (c) {
        var s = c.S;
        return path('M 0 ' + n(s * 0.2) + ' H ' + n(s * 0.8) + ' V ' + n(s * 0.8) +
          ' H ' + n(s * 0.3) + ' V ' + n(s * 0.45) + ' H ' + n(s * 0.6), c.fg, c.sw, 'none');
      }
    },
    {
      id: 'dashes', name: '短划线', cat: '符号',
      draw: function (c) {
        var s = c.S, parts = '';
        for (var r = 0; r < 3; r++) {
          var y = (r + 0.5) * s / 3;
          for (var x = 0; x < 3; x++) {
            var off = (r % 2) * s / 4;
            var start = (x * s / 3 + off) % s;
            parts += line(start, y, Math.min(s, start + s / 5), y, c.fg, c.sw);
          }
        }
        return parts;
      }
    },
    {
      id: 'pills', name: '胶囊药丸', cat: '符号', baseAngle: 45,
      draw: function (c) {
        var s = c.S, w = s * 0.5, h = s * 0.2, r = h / 2;
        return '<rect x="' + n(s * 0.1) + '" y="' + n(s * 0.3) + '" width="' + n(w) +
          '" height="' + n(h) + '" rx="' + n(r) + '" fill="' + c.fg + '"/>' +
          '<rect x="' + n(s * 0.6) + '" y="' + n(s * 0.7) + '" width="' + n(w) +
          '" height="' + n(h) + '" rx="' + n(r) + '" fill="' + c.fg + '" opacity="0.65"/>';
      }
    },

    /* ---------- 装饰 ---------- */
    {
      id: 'halftone', name: '半调点阵', cat: '装饰',
      draw: function (c) {
        var s = c.S, parts = '';
        for (var gy = 0; gy < 4; gy++) {
          for (var gx = 0; gx < 4; gx++) {
            var t = (gx + gy) / 6;
            var r = s * (0.04 + t * 0.12);
            parts += circle((gx + 0.5) * s / 4, (gy + 0.5) * s / 4, r, c.fg);
          }
        }
        return parts;
      }
    },
    {
      id: 'concentric', name: '同心圆', cat: '装饰',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2;
        return circleStroke(cx, cy, s * 0.42, c.fg, c.sw) +
          circleStroke(cx, cy, s * 0.28, c.fg, c.sw * 0.8) +
          circleStroke(cx, cy, s * 0.14, c.fg, c.sw * 0.6);
      }
    },
    {
      id: 'interlock', name: '互锁圆环', cat: '装饰',
      draw: function (c) {
        var s = c.S, r = s * 0.3;
        return circleStroke(s * 0.25, s * 0.5, r, c.fg, c.sw) +
          circleStroke(s * 0.75, s * 0.5, r, c.fg, c.sw) +
          circleStroke(s * 0.5, s * 0.25, r * 0.9, c.fg, c.sw * 0.7) +
          circleStroke(s * 0.5, s * 0.75, r * 0.9, c.fg, c.sw * 0.7);
      }
    },
    {
      id: 'double-rings', name: '双环交错', cat: '装饰',
      draw: function (c) {
        var s = c.S, r = s * 0.22;
        return circleStroke(s / 2, s / 2, r, c.fg, c.sw) +
          circleStroke(s / 2, s / 2, r * 0.55, c.fg, c.sw * 0.7) +
          circleStroke(s * 0.1, s * 0.1, r * 0.8, c.fg, c.sw * 0.8) +
          circleStroke(s * 0.9, s * 0.9, r * 0.8, c.fg, c.sw * 0.8);
      }
    },
    {
      id: 'bubbles', name: '气泡', cat: '装饰',
      draw: function (c) {
        var s = c.S;
        return circleStroke(s * 0.3, s * 0.3, s * 0.16, c.fg, c.sw) +
          circleStroke(s * 0.7, s * 0.55, s * 0.22, c.fg, c.sw) +
          circleStroke(s * 0.35, s * 0.8, s * 0.12, c.fg, c.sw * 0.8);
      }
    },
    {
      id: 'clover', name: '四叶草', cat: '装饰',
      draw: function (c) {
        var s = c.S, r = s * 0.16, cx = s / 2, cy = s / 2, parts = '';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
          parts += circle(cx + d[0] * r, cy + d[1] * r, r, c.fg);
        });
        return parts;
      }
    },
    {
      id: 'petals', name: '四片花瓣', cat: '装饰',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2, r = s * c.d * 0.3, parts = '';
        for (var i = 0; i < 4; i++) {
          var a = Math.PI / 2 * i;
          var x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
          parts += '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(r * 0.55) +
            '" ry="' + n(r * 0.26) + '" transform="rotate(' + n(a * 180 / Math.PI) + ' ' + n(x) + ' ' + n(y) +
            ')" fill="' + c.fg + '"/>';
        }
        return parts;
      }
    },
    {
      id: 'floral', name: '摩洛哥花卉', cat: '装饰',
      draw: function (c) {
        var s = c.S, cx = s / 2, cy = s / 2, r = s * 0.4, pts = [];
        for (var i = 0; i < 8; i++) {
          var a = Math.PI / 4 * i;
          var rr = (i % 2 === 0) ? r : r * 0.45;
          pts.push(n(cx + rr * Math.cos(a)) + ',' + n(cy + rr * Math.sin(a)));
        }
        return '<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + c.fg +
          '" stroke-width="' + n(c.sw) + '"/>' + circle(cx, cy, r * 0.18, c.fg);
      }
    },
    {
      id: 'memphis', name: '孟菲斯', cat: '装饰',
      draw: function (c) {
        var s = c.S, parts = '';
        parts += circle(s * 0.25, s * 0.25, s * 0.12, c.fg, 0.85);
        parts += path('M ' + n(s * 0.65) + ' ' + n(s * 0.15) + ' L ' + n(s * 0.85) + ' ' + n(s * 0.15) +
          ' L ' + n(s * 0.75) + ' ' + n(s * 0.35) + ' Z', 'none', 0, c.fg);
        parts += line(s * 0.1, s * 0.65, s * 0.4, s * 0.65, c.fg, c.sw * 1.4);
        parts += line(s * 0.25, s * 0.5, s * 0.25, s * 0.8, c.fg, c.sw * 1.4);
        parts += circleStroke(s * 0.75, s * 0.75, s * 0.14, c.fg, c.sw);
        parts += path('M ' + n(s * 0.05) + ' ' + n(s * 0.85) + ' Q ' + n(s * 0.2) + ' ' + n(s * 0.7) +
          ' ' + n(s * 0.35) + ' ' + n(s * 0.85), c.fg, c.sw, 'none');
        return parts;
      }
    },
    {
      id: 'speckles', name: '随机噪点', cat: '装饰',
      draw: function (c) {
        var s = c.S, parts = '';
        var seed = 12345;
        function rand() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
        for (var i = 0; i < 18; i++) {
          var x = s * (0.1 + rand() * 0.8);
          var y = s * (0.1 + rand() * 0.8);
          var r = s * (0.02 + rand() * 0.03);
          parts += circle(x, y, r, c.fg, 0.75);
        }
        return parts;
      }
    }
  ];

  /* ============================================================
   * 主题预设
   * ============================================================ */
  var PRESETS = [
    { name: '波普', pattern: 'dots', fg: '#e11d48', bg: '#fff7d6', size: 44, thickness: 3, density: 65, rotate: 0, opacity: 100, transparent: false },
    { name: '极简', pattern: 'grid', fg: '#d1d5db', bg: '#ffffff', size: 32, thickness: 1.5, density: 50, rotate: 0, opacity: 100, transparent: false },
    { name: '复古纸', pattern: 'waves', fg: '#b08a5a', bg: '#fdf6e3', size: 56, thickness: 2, density: 55, rotate: 0, opacity: 100, transparent: false },
    { name: '孟菲斯', pattern: 'memphis', fg: '#ef4444', bg: '#fff9db', size: 80, thickness: 4, density: 70, rotate: 0, opacity: 100, transparent: false },
    { name: '北欧', pattern: 'triangles', fg: '#94a3b8', bg: '#f8fafc', size: 40, thickness: 2, density: 50, rotate: 0, opacity: 100, transparent: false },
    { name: '赛博霓虹', pattern: 'grid-fine', fg: '#22d3ee', bg: '#0b0f19', size: 36, thickness: 2, density: 60, rotate: 0, opacity: 100, transparent: false },
    { name: '森林绿', pattern: 'scallop', fg: '#2f855a', bg: '#f0fff4', size: 48, thickness: 2.5, density: 55, rotate: 0, opacity: 100, transparent: false },
    { name: '暗夜', pattern: 'crosshatch', fg: '#475569', bg: '#0f172a', size: 40, thickness: 2, density: 50, rotate: 0, opacity: 100, transparent: false },
    { name: '中国红', pattern: 'meander', fg: '#b91c1c', bg: '#fff5f5', size: 64, thickness: 3, density: 60, rotate: 0, opacity: 100, transparent: false },
    { name: '蓝图网格', pattern: 'grid', fg: '#3b82f6', bg: '#eff6ff', size: 28, thickness: 1.5, density: 50, rotate: 0, opacity: 100, transparent: false },
    { name: '莫兰迪', pattern: 'diamond', fg: '#b8a99a', bg: '#f4f1ea', size: 48, thickness: 2, density: 45, rotate: 0, opacity: 100, transparent: false },
    { name: '透明极简', pattern: 'dots', fg: '#8a5a2b', bg: '#ffffff', size: 36, thickness: 3, density: 50, rotate: 0, opacity: 100, transparent: true }
  ];

  /* ============================================================
   * 状态
   * ============================================================ */
  var state = {
    pattern: 'dots',
    fg: '#8a5a2b',
    bg: '#fdf8ec',
    transparent: false,
    size: 48,
    thickness: 3,
    density: 60,
    rotate: 0,
    opacity: 100,
    zoom: 100,
    scene: 'none',
    checker: 'checker',
    pngSize: 1024,
    activeTab: 'pattern',
    category: 'all',
    search: ''
  };

  var RANDOM_PALETTES = [
    ['#1e293b', '#f1f5f9'], ['#38bdf8', '#0f172a'], ['#7c2d12', '#fef3c7'],
    ['#14532d', '#dcfce7'], ['#831843', '#fce7f3'], ['#5b21b6', '#ede9fe'],
    ['#0f766e', '#ccfbf1'], ['#9a3412', '#ffedd5'], ['#1e3a8a', '#dbeafe'],
    ['#3f3f46', '#f4f4f5'], ['#b91c1c', '#fee2e2'], ['#a16207', '#fef9c3']
  ];

  /* ============================================================
   * DOM
   * ============================================================ */
  var catGridEl     = $('pt-cat-grid');
  var patGridEl     = $('pt-pat-grid');
  var patCountEl    = $('pt-pat-count');
  var searchEl      = $('pt-search');

  var sizeEl        = $('pt-size'), sizeValEl = $('pt-size-val');
  var thicknessEl   = $('pt-thickness'), thicknessValEl = $('pt-thickness-val');
  var densityEl     = $('pt-density'), densityValEl = $('pt-density-val');
  var rotateEl      = $('pt-rotate'), rotateValEl = $('pt-rotate-val');
  var opacityEl     = $('pt-opacity'), opacityValEl = $('pt-opacity-val');
  var fgEl          = $('pt-fg'), fgValEl = $('pt-fg-val');
  var bgEl          = $('pt-bg'), bgValEl = $('pt-bg-val');
  var transparentEl = $('pt-transparent');

  var presetGridEl  = $('pt-preset-grid');
  var randomBtn     = $('pt-random');
  var resetBtn      = $('pt-reset');

  var historyListEl = $('pt-history-list');
  var historyCountEl= $('pt-history-count');
  var historyClearBtn = $('pt-history-clear');
  var statsEl       = $('pt-stats');

  var sceneSel      = $('pt-scene');
  var zoomOutBtn    = $('pt-zoom-out');
  var zoomInBtn     = $('pt-zoom-in');
  var zoom100Btn    = $('pt-zoom-100');
  var zoomLabelEl   = $('pt-zoom-label');
  var checkerSel    = $('pt-checker');

  var stageEl       = $('pt-stage');
  var svgEl         = $('pt-pattern-svg');
  var svgDefsEl     = $('pt-defs');
  var sceneEl       = $('pt-scene');

  var codeTabs      = Array.prototype.slice.call(document.querySelectorAll('.pt-code-tab'));
  var codeInnerEl   = $('pt-code-inner');
  var copyCodeBtn   = $('pt-copy-code');

  var dlSvgBtn      = $('pt-dl-svg');
  var pngSizeEl     = $('pt-png-size');
  var dlPngBtn      = $('pt-dl-png');
  var dlCssBtn      = $('pt-dl-css');
  var dlHtmlBtn     = $('pt-dl-html');
  var copyDataUriBtn= $('pt-copy-datauri');

  /* ============================================================
   * 配置与图案生成
   * ============================================================ */
  function getConfig() {
    return {
      pattern: state.pattern,
      fg: state.fg,
      bg: state.bg,
      transparent: state.transparent,
      size: state.size,
      thickness: state.thickness,
      density: state.density,
      rotate: state.rotate,
      opacity: state.opacity
    };
  }

  function getPatternById(id) {
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i].id === id) return PATTERNS[i];
    }
    return PATTERNS[0];
  }

  function buildPatternDef(cfg, pid) {
    var pat = getPatternById(cfg.pattern);
    var S = cfg.size;
    var w = S * (pat.wRatio || 1);
    var h = S * (pat.hRatio || 1);
    var sw = Math.max(0.4, cfg.thickness * S / 36);
    var d = cfg.density / 100;
    var c = { S: S, w: w, h: h, sw: sw, d: d, fg: cfg.fg, bg: cfg.bg };
    var body = '';
    if (!cfg.transparent && cfg.bg) {
      body += rect(0, 0, w, h, cfg.bg);
    }
    var op = (cfg.opacity / 100).toFixed(2);
    body += '<g opacity="' + op + '">' + pat.draw(c) + '</g>';
    var angle = (cfg.rotate || 0) + (pat.baseAngle || 0);
    var id = pid || 'pat';
    var def = '<pattern id="' + id + '" width="' + n(w) + '" height="' + n(h) +
      '" patternUnits="userSpaceOnUse" patternTransform="rotate(' + n(angle) + ')">' +
      body + '</pattern>';
    return { id: id, w: w, h: h, angle: angle, def: def, pat: pat };
  }

  function buildFullSvg(cfg, width, height, pid) {
    var info = buildPatternDef(cfg, pid || 'pattern-bg');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '">\n' +
      '  <defs>\n    ' + info.def + '\n  </defs>\n' +
      '  <rect width="100%" height="100%" fill="url(#' + info.id + ')"/>\n' +
      '</svg>';
  }

  function computeTileSize(info) {
    var w = info.w, h = info.h;
    var rad = (info.angle || 0) * Math.PI / 180;
    var cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
    if (sn < 1e-6) return { w: Math.round(w), h: Math.round(h) };
    if (cs < 1e-6) return { w: Math.round(h), h: Math.round(w) };
    if (Math.abs(cs - sn) < 1e-6 && Math.abs(w - h) < 1e-6) {
      var p = Math.round(w * Math.SQRT2);
      return { w: p, h: p };
    }
    return {
      w: Math.max(1, Math.round(w * cs + h * sn)),
      h: Math.max(1, Math.round(w * sn + h * cs))
    };
  }

  function buildCssSnippet(cfg) {
    var info = buildPatternDef(cfg, 'pattern-bg');
    var tile = computeTileSize(info);
    var svgTile = buildFullSvg(cfg, tile.w, tile.h, 'pattern-bg');
    var dataUri = 'data:image/svg+xml,' + encodeURIComponent(svgTile);
    var css = '.pattern-bg {\n';
    if (!cfg.transparent) css += '  background-color: ' + cfg.bg + ';\n';
    css += '  background-image: url("' + dataUri + '");\n';
    css += '  background-size: ' + tile.w + 'px ' + tile.h + 'px;\n';
    css += '  background-repeat: repeat;\n}';
    return { css: css, dataUri: dataUri, tile: tile, svgTile: svgTile, info: info };
  }

  /* ============================================================
   * 渲染预览
   * ============================================================ */
  function renderPreview() {
    var cfg = getConfig();
    var info = buildPatternDef(cfg, 'pt-pat');
    svgDefsEl.innerHTML = info.def;
    // 更新 svg viewBox 以支持缩放
    var baseW = 640, baseH = 420;
    var z = state.zoom / 100;
    svgEl.setAttribute('viewBox', '0 0 ' + (baseW / z).toFixed(2) + ' ' + (baseH / z).toFixed(2));
    applyScene(state.scene);
    stageEl.setAttribute('data-scene', state.scene);
    stageEl.setAttribute('data-checker', state.checker);
  }

  function applyScene(scene) {
    var html = '';
    if (scene === 'card') {
      html = '<div class="pt-demo-card"><h3>Card Title</h3><p>这是一段示例文字，展示图案作为卡片背景的效果。</p><button>了解更多</button></div>';
    } else if (scene === 'button') {
      html = '<div class="pt-demo-buttons"><button class="pt-demo-btn primary">立即体验</button><button class="pt-demo-btn">了解更多</button></div>';
    } else if (scene === 'header') {
      html = '<div class="pt-demo-header"><div class="pt-logo">Brand</div><nav><span>首页</span><span>产品</span><span>关于</span></nav></div>' +
        '<div class="pt-demo-hero"><h1>欢迎使用</h1><p>展示图案在页眉 / 横幅上的效果</p></div>';
    } else if (scene === 'phone') {
      html = '<div class="pt-demo-phone"><div class="pt-phone-time">09:41</div><div class="pt-phone-date">1月15日 星期一</div><div class="pt-phone-icons">📷 💬 🎵 ⚙️</div></div>';
    } else if (scene === 'web') {
      html = '<div class="pt-demo-web"><div class="pt-web-nav"><span>Logo</span><span>首页 / 产品 / 联系</span></div>' +
        '<div class="pt-web-content"><div class="pt-web-card"><b>区块一</b>展示图案作为网页全页背景的实际效果。</div>' +
        '<div class="pt-web-card"><b>区块二</b>支持任意尺寸拉伸且无缝平铺。</div></div></div>';
    }
    sceneEl.innerHTML = html;
  }

  function applyChecker() {
    stageEl.setAttribute('data-checker', state.checker);
  }

  /* ============================================================
   * 代码面板
   * ============================================================ */
  function updateCodePanel() {
    var cfg = getConfig();
    var info = buildPatternDef(cfg, 'pattern-bg');
    var cssInfo = buildCssSnippet(cfg);
    var svgFull = buildFullSvg(cfg, 800, 600, 'pattern-bg');
    var code = '';
    var lang = 'xml';

    if (state.activeTab === 'pattern') {
      code = info.def;
      lang = 'xml';
    } else if (state.activeTab === 'css') {
      code = cssInfo.css;
      lang = 'css';
    } else if (state.activeTab === 'datauri') {
      code = cssInfo.dataUri;
      lang = 'text';
    } else {
      code = svgFull;
      lang = 'xml';
    }

    codeInnerEl.textContent = code;
    codeInnerEl.className = lang === 'text' ? '' : ('language-' + lang);
    if (window.hljs && lang !== 'text') {
      if (typeof window.hljs.highlightElement === 'function') {
        try { window.hljs.highlightElement(codeInnerEl); } catch (e) {}
      } else if (typeof window.hljs.highlightBlock === 'function') {
        try { window.hljs.highlightBlock(codeInnerEl); } catch (e) {}
      }
    }

    statsEl.textContent = '图案：' + info.pat.name + ' · 瓦片 ' + n(info.w) + '×' + n(info.h) + 'px';
  }

  codeTabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.activeTab = btn.dataset.tab;
      codeTabs.forEach(function (b) { b.classList.toggle('active', b === btn); });
      updateCodePanel();
    });
  });

  copyCodeBtn.addEventListener('click', function () {
    var code = codeInnerEl.textContent || '';
    if (!code) { toast('当前没有可复制的代码'); return; }
    copyText(code);
  });

  /* ============================================================
   * 图案列表与缩略图
   * ============================================================ */
  function buildThumbSvg(pat) {
    var cfg = {
      pattern: pat.id,
      size: 24,
      thickness: 2,
      density: 55,
      rotate: 0,
      opacity: 100,
      fg: '#8a5a2b',
      bg: '#fdf8ec',
      transparent: false
    };
    var pid = 'mini-' + pat.id;
    var info = buildPatternDef(cfg, pid);
    return '<svg class="pt-thumb-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" preserveAspectRatio="xMidYMid slice">' +
      '<defs>' + info.def + '</defs>' +
      '<rect width="100%" height="100%" fill="url(#' + pid + ')"/>' +
      '</svg>';
  }

  function renderPatternGrid() {
    var q = state.search.trim().toLowerCase();
    var list = PATTERNS.filter(function (p) {
      if (state.category !== 'all' && p.cat !== state.category) return false;
      if (q && (p.name + ' ' + p.id + ' ' + p.cat).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    patCountEl.textContent = list.length;
    if (!list.length) {
      patGridEl.innerHTML = '<div class="pt-history-empty" style="grid-column:1/-1;">没有匹配的图案</div>';
      return;
    }
    var html = '';
    list.forEach(function (p) {
      html += '<button type="button" class="pt-pat-btn' + (p.id === state.pattern ? ' active' : '') +
        '" data-id="' + p.id + '" title="' + escapeHtml(p.name) + '">' +
        buildThumbSvg(p) +
        '<span>' + escapeHtml(p.name) + '</span>' +
        '</button>';
    });
    patGridEl.innerHTML = html;
  }

  patGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.pt-pat-btn');
    if (!btn) return;
    state.pattern = btn.dataset.id;
    renderPatternGrid();
    refreshAll();
    pushHistory();
  });

  catGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.pt-cat-btn');
    if (!btn) return;
    state.category = btn.dataset.cat;
    Array.prototype.forEach.call(catGridEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    renderPatternGrid();
  });

  searchEl.addEventListener('input', function () {
    state.search = this.value;
    renderPatternGrid();
  });

  /* ============================================================
   * 参数控件
   * ============================================================ */
  function bindRange(el, valEl, key, suffix) {
    el.addEventListener('input', function () {
      state[key] = parseFloat(this.value);
      valEl.textContent = state[key] + (suffix || '');
      refreshAll();
      scheduleSave();
    });
  }
  bindRange(sizeEl, sizeValEl, 'size', '');
  bindRange(thicknessEl, thicknessValEl, 'thickness', '');
  bindRange(densityEl, densityValEl, 'density', '%');
  bindRange(rotateEl, rotateValEl, 'rotate', '°');
  bindRange(opacityEl, opacityValEl, 'opacity', '%');

  fgEl.addEventListener('input', function () {
    state.fg = this.value;
    fgValEl.textContent = this.value;
    refreshAll();
    scheduleSave();
  });
  bgEl.addEventListener('input', function () {
    state.bg = this.value;
    bgValEl.textContent = this.value;
    refreshAll();
    scheduleSave();
  });
  transparentEl.addEventListener('change', function () {
    state.transparent = this.checked;
    refreshAll();
    scheduleSave();
  });

  /* ============================================================
   * 预设主题
   * ============================================================ */
  function renderPresets() {
    var html = '';
    PRESETS.forEach(function (p, idx) {
      html += '<button type="button" class="pt-preset-btn" data-idx="' + idx + '">' + escapeHtml(p.name) + '</button>';
    });
    presetGridEl.innerHTML = html;
  }
  presetGridEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.pt-preset-btn');
    if (!btn) return;
    var p = PRESETS[parseInt(btn.dataset.idx, 10)];
    if (!p) return;
    applyConfig(p, true);
    toast('已应用预设：' + p.name);
  });

  function applyConfig(cfg, recordHistory) {
    state.pattern = cfg.pattern || state.pattern;
    state.fg = cfg.fg || state.fg;
    state.bg = cfg.bg || state.bg;
    state.transparent = !!cfg.transparent;
    state.size = (cfg.size !== undefined) ? cfg.size : state.size;
    state.thickness = (cfg.thickness !== undefined) ? cfg.thickness : state.thickness;
    state.density = (cfg.density !== undefined) ? cfg.density : state.density;
    state.rotate = (cfg.rotate !== undefined) ? cfg.rotate : state.rotate;
    state.opacity = (cfg.opacity !== undefined) ? cfg.opacity : state.opacity;

    syncUIFromState();
    renderPatternGrid();
    refreshAll();
    if (recordHistory) pushHistory();
  }

  function syncUIFromState() {
    sizeEl.value = state.size; sizeValEl.textContent = state.size;
    thicknessEl.value = state.thickness; thicknessValEl.textContent = state.thickness;
    densityEl.value = state.density; densityValEl.textContent = state.density + '%';
    rotateEl.value = state.rotate; rotateValEl.textContent = state.rotate + '°';
    opacityEl.value = state.opacity; opacityValEl.textContent = state.opacity + '%';
    fgEl.value = state.fg; fgValEl.textContent = state.fg;
    bgEl.value = state.bg; bgValEl.textContent = state.bg;
    transparentEl.checked = state.transparent;
    zoomLabelEl.textContent = state.zoom + '%';
    sceneSel.value = state.scene;
    checkerSel.value = state.checker;
    pngSizeEl.value = String(state.pngSize);
  }

  function refreshAll() {
    renderPreview();
    updateCodePanel();
  }

  /* ============================================================
   * 场景 / 缩放 / 棋盘
   * ============================================================ */
  sceneSel.addEventListener('change', function () {
    state.scene = this.value;
    applyScene(state.scene);
    stageEl.setAttribute('data-scene', state.scene);
  });
  checkerSel.addEventListener('change', function () {
    state.checker = this.value;
    applyChecker();
  });
  zoomOutBtn.addEventListener('click', function () {
    state.zoom = Math.max(25, state.zoom - 25);
    zoomLabelEl.textContent = state.zoom + '%';
    renderPreview();
  });
  zoomInBtn.addEventListener('click', function () {
    state.zoom = Math.min(400, state.zoom + 25);
    zoomLabelEl.textContent = state.zoom + '%';
    renderPreview();
  });
  zoom100Btn.addEventListener('click', function () {
    state.zoom = 100;
    zoomLabelEl.textContent = '100%';
    renderPreview();
  });

  /* ============================================================
   * 随机与重置
   * ============================================================ */
  randomBtn.addEventListener('click', function () {
    var pat = PATTERNS[Math.floor(Math.random() * PATTERNS.length)];
    var pal = RANDOM_PALETTES[Math.floor(Math.random() * RANDOM_PALETTES.length)];
    applyConfig({
      pattern: pat.id,
      fg: pal[0],
      bg: pal[1],
      transparent: Math.random() < 0.12,
      size: 28 + Math.floor(Math.random() * 12) * 6,
      thickness: Math.round((1.5 + Math.random() * 4) * 2) / 2,
      density: 35 + Math.floor(Math.random() * 10) * 5,
      rotate: Math.random() < 0.35 ? Math.floor(Math.random() * 8) * 45 : 0,
      opacity: 100
    }, true);
    toast('已随机生成：' + pat.name);
  });

  resetBtn.addEventListener('click', function () {
    applyConfig(PRESETS[0], true);
    state.zoom = 100;
    state.scene = 'none';
    state.checker = 'checker';
    syncUIFromState();
    refreshAll();
    toast('已重置');
  });

  /* ============================================================
   * 导出
   * ============================================================ */
  dlSvgBtn.addEventListener('click', function () {
    var cfg = getConfig();
    var svg = buildFullSvg(cfg, 800, 600, 'pattern-bg');
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'pattern-' + cfg.pattern + '-' + Date.now() + '.svg');
    toast('已下载 SVG 文件');
  });

  dlPngBtn.addEventListener('click', function () {
    var cfg = getConfig();
    var size = parseInt(pngSizeEl.value, 10) || 1024;
    state.pngSize = size;
    toast('正在生成 PNG (' + size + '×' + size + ')...');

    var svgStr = buildFullSvg(cfg, size, size, 'pattern-bg');
    var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      canvas.toBlob(function (blob) {
        if (!blob) { toast('PNG 导出失败'); return; }
        downloadBlob(blob, 'pattern-' + cfg.pattern + '-' + size + '.png');
        toast('已下载 PNG (' + size + '×' + size + ')');
      }, 'image/png');
    };
    img.onerror = function () {
      toast('PNG 渲染失败');
    };
    img.src = url;
  });

  dlCssBtn.addEventListener('click', function () {
    var cfg = getConfig();
    var cssInfo = buildCssSnippet(cfg);
    downloadBlob(new Blob([cssInfo.css], { type: 'text/css;charset=utf-8' }), 'pattern-' + cfg.pattern + '.css');
    toast('已下载 CSS 片段');
  });

  dlHtmlBtn.addEventListener('click', function () {
    var cfg = getConfig();
    var info = buildPatternDef(cfg, 'pattern-bg');
    var cssInfo = buildCssSnippet(cfg);
    var title = '图案背景示例 · ' + info.pat.name;
    var html = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(title) + '</title>\n' +
      '<style>\n' +
      'body{margin:0;min-height:100vh;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2937;}\n' +
      '.pattern-bg{position:fixed;inset:0;z-index:-1;' +
      (cfg.transparent ? '' : 'background-color:' + cfg.bg + ';') +
      'background-image:url("' + cssInfo.dataUri + '");' +
      'background-size:' + cssInfo.tile.w + 'px ' + cssInfo.tile.h + 'px;background-repeat:repeat;}\n' +
      '.wrap{max-width:900px;margin:0 auto;padding:60px 24px;}\n' +
      '.card{background:rgba(255,255,255,.9);backdrop-filter:blur(8px);border:1px solid rgba(0,0,0,.08);border-radius:20px;padding:36px 40px;box-shadow:0 18px 50px rgba(0,0,0,.15);}\n' +
      'h1{margin:0 0 10px;font-size:1.8rem;}\n' +
      'p{line-height:1.8;color:#4b5563;}\n' +
      'pre{margin-top:20px;padding:16px;background:#111827;color:#e5e7eb;border-radius:12px;overflow:auto;font-size:13px;line-height:1.6;}\n' +
      '</style>\n</head>\n<body>\n' +
      '<div class="pattern-bg"></div>\n' +
      '<div class="wrap"><div class="card">\n' +
      '<h1>🌄 ' + escapeHtml(info.pat.name) + ' · 图案背景示例</h1>\n' +
      '<p>这是使用「图案背景生成器」导出的独立示例页。背景图案为 SVG 无缝平铺，任意缩放不失真。</p>\n' +
      '<p>图案：' + escapeHtml(info.pat.name) + ' · 尺寸 ' + n(cfg.size) + 'px · 前景 ' + cfg.fg + ' · 背景 ' + (cfg.transparent ? '透明' : cfg.bg) + ' · 旋转 ' + cfg.rotate + '°</p>\n' +
      '<pre>' + escapeHtml(cssInfo.css) + '</pre>\n' +
      '</div></div>\n</body>\n</html>';
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'pattern-demo-' + cfg.pattern + '.html');
    toast('已下载 HTML 示例页');
  });

  copyDataUriBtn.addEventListener('click', function () {
    var cfg = getConfig();
    var cssInfo = buildCssSnippet(cfg);
    copyText(cssInfo.dataUri);
  });

  /* ============================================================
   * 历史记录与自动保存
   * ============================================================ */
  var HISTORY_KEY = 'pattern_bg_history_v1';
  var historyData = [];
  try {
    var saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) historyData = saved.slice(0, 20);
  } catch (e) { historyData = []; }

  function saveHistoryList() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyData.slice(0, 20))); } catch (e) {}
  }

  function pushHistory() {
    var cfg = getConfig();
    var key = JSON.stringify(cfg);
    if (historyData[0] && JSON.stringify(historyData[0].cfg) === key) return;
    historyData = historyData.filter(function (h) { return JSON.stringify(h.cfg) !== key; });
    historyData.unshift({ cfg: cfg, time: Date.now() });
    if (historyData.length > 20) historyData.length = 20;
    saveHistoryList();
    renderHistory();
  }

  function renderHistory() {
    historyCountEl.textContent = historyData.length;
    if (!historyData.length) {
      historyListEl.innerHTML = '<div class="pt-history-empty">暂无记录</div>';
      return;
    }
    var html = '';
    historyData.forEach(function (h, idx) {
      var pat = getPatternById(h.cfg.pattern);
      var d = new Date(h.time);
      var ts = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      html += '<div class="pt-history-item" data-idx="' + idx + '">' +
        ts + ' · ' + escapeHtml(pat.name) + ' · ' + escapeHtml(h.cfg.fg) + '</div>';
    });
    historyListEl.innerHTML = html;
  }

  historyListEl.addEventListener('click', function (e) {
    var item = e.target.closest('.pt-history-item');
    if (!item) return;
    var h = historyData[parseInt(item.dataset.idx, 10)];
    if (!h) return;
    applyConfig(h.cfg, false);
    toast('已恢复历史配置');
  });

  historyClearBtn.addEventListener('click', function () {
    historyData = [];
    saveHistoryList();
    renderHistory();
    toast('已清空历史');
  });

  var DRAFT_KEY = 'pattern_bg_draft_v1';
  var draftTimer = null;
  function scheduleSave() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(getConfig())); } catch (e) {}
    }, 500);
  }

  function loadDraft() {
    try {
      var s = localStorage.getItem(DRAFT_KEY);
      if (!s) return false;
      var d = JSON.parse(s);
      if (!d || !d.pattern) return false;
      applyConfig(d, false);
      return true;
    } catch (e) { return false; }
  }

  /* ============================================================
   * 快捷键
   * ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      refreshAll();
      toast('已刷新预览');
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
      e.preventDefault();
      copyCodeBtn.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      dlSvgBtn.click();
    }
  });

  /* ============================================================
   * 初始化
   * ============================================================ */
  renderPresets();
  renderHistory();
  if (!loadDraft()) {
    state.size = 48;
    state.fg = '#8a5a2b';
    state.bg = '#fdf8ec';
    state.pattern = 'dots';
    syncUIFromState();
  }
  renderPatternGrid();
  refreshAll();
})();
(function () {
  'use strict';

  // ================= 通用工具 =================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  function copyToClipboard(text) {
    if (!text) return showToast('没有可复制的内容');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 已复制到剪贴板');
      }).catch(function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      showToast('✅ 已复制到剪贴板');
    }
  }

  // ================= Tab 切换 =================
  var tabs = document.querySelectorAll('.nt-tab');
  var panels = document.querySelectorAll('.nt-panel');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      document.getElementById(tab.dataset.target).classList.add('active');
    });
  });

  // ================= 1. CIDR 子网计算 (ipaddr.js) =================
  var cidrResBox = document.getElementById('cidr-result');
  var lastCidrText = '';

  window.copyCidrResult = function() {
    if (!lastCidrText) return showToast('无有效结果');
    copyToClipboard(lastCidrText);
  };

  function doCidrCalc() {
    var val = document.getElementById('cidr-input').value.trim();
    if (!val) return;
    cidrResBox.innerHTML = '';
    lastCidrText = '';

    if (typeof ipaddr === 'undefined') {
      cidrResBox.innerHTML = '<div class="cidr-error">ipaddr.js 未加载</div>';
      return;
    }

    try {
      var cidrParts = val.split('/');
      if (cidrParts.length !== 2) throw new Error('格式应为 IP/掩码，如 192.168.1.0/24');

      var addr = ipaddr.parse(cidrParts[0]);
      var bits = parseInt(cidrParts[1], 10);

      if (addr.kind() === 'ipv4' && (bits < 0 || bits > 32)) throw new Error('IPv4 掩码范围 0-32');
      if (addr.kind() === 'ipv6' && (bits < 0 || bits > 128)) throw new Error('IPv6 掩码范围 0-128');

      // 修复：networkAddressFromCIDR 返回的是地址对象本身，不能再拿去 parse
      var cidrFull = addr.toString() + '/' + bits;
      var network = addr.kind() === 'ipv4'
          ? ipaddr.IPv4.networkAddressFromCIDR(cidrFull)
          : ipaddr.IPv6.networkAddressFromCIDR(cidrFull);
      var networkStr = network.toString();

      var broadcastStr = '-';
      var broadcast = null;
      if (addr.kind() === 'ipv4') {
          // 该版本无实例方法 broadcastAddress，改用静态 broadcastAddressFromCIDR
          broadcast = ipaddr.IPv4.broadcastAddressFromCIDR(cidrFull);
          broadcastStr = broadcast.toString();
      }

      var totalSize = addr.kind() === 'ipv4'
        ? Math.pow(2, 32 - bits)
        : Math.pow(2, 128 - bits);

      var usableSize = totalSize > 2 ? totalSize - 2 : totalSize;

      var html = '';
      html += '<div class="cidr-item"><span class="cidr-label">网络地址 (Network)</span><span class="cidr-val">' + networkStr + '</span></div>';
      html += '<div class="cidr-item"><span class="cidr-label">广播地址 (Broadcast)</span><span class="cidr-val">' + broadcastStr + '</span></div>';

      var maskStr = addr.kind() === 'ipv4' ? ipaddr.IPv4.subnetMaskFromPrefixLength(bits).toString() : '/' + bits;
      html += '<div class="cidr-item"><span class="cidr-label">子网掩码 (Mask)</span><span class="cidr-val">' + maskStr + '</span></div>';
      html += '<div class="cidr-item"><span class="cidr-label">掩码长度 (CIDR)</span><span class="cidr-val">/' + bits + '</span></div>';

      if (addr.kind() === 'ipv4' && bits <= 30) {
        var firstUsable = network.toByteArray();
        firstUsable[3] += 1;
        var lastUsable = broadcast.toByteArray();
        lastUsable[3] -= 1;
        html += '<div class="cidr-item" style="grid-column: 1/-1;"><span class="cidr-label">可用 IP 范围</span><span class="cidr-val">' + ipaddr.fromByteArray(firstUsable).toString() + ' - ' + ipaddr.fromByteArray(lastUsable).toString() + '</span></div>';
      }

      html += '<div class="cidr-item"><span class="cidr-label">可用 IP 数量</span><span class="cidr-val">' + (addr.kind() === 'ipv6' ? '2^' + (128-bits) + ' (超大)' : usableSize.toLocaleString()) + '</span></div>';
      html += '<div class="cidr-item"><span class="cidr-label">总 IP 容量</span><span class="cidr-val">' + (addr.kind() === 'ipv6' ? '2^' + (128-bits) : totalSize.toLocaleString()) + '</span></div>';

      if (addr.kind() === 'ipv4') {
        var nBin = (network.toByteArray()).map(function(b){ return b.toString(2).padStart(8, '0'); }).join('.');
        var mBin = ipaddr.IPv4.subnetMaskFromPrefixLength(bits).toByteArray().map(function(b){ return b.toString(2).padStart(8, '0'); }).join('.');
        html += '<div class="cidr-item" style="grid-column: 1/-1;"><span class="cidr-label">网络地址 (二进制)</span><span class="cidr-val" style="font-size:0.85rem; letter-spacing:1px;">' + nBin + '</span></div>';
        html += '<div class="cidr-item" style="grid-column: 1/-1;"><span class="cidr-label">子网掩码 (二进制)</span><span class="cidr-val" style="font-size:0.85rem; letter-spacing:1px;">' + mBin + '</span></div>';
      }

      cidrResBox.innerHTML = html;
      lastCidrText = '网络地址: ' + networkStr + '\n广播地址: ' + broadcastStr + '\n掩码长度: /' + bits + '\n总容量: ' + totalSize;

      doCidrCheck(addr, bits);

    } catch (e) {
      cidrResBox.innerHTML = '<div class="cidr-error">❌ ' + e.message + '</div>';
      lastCidrText = '';
    }
  }

  function doCidrCheck(parsedAddr, bits) {
    var checkIp = document.getElementById('cidr-check-ip').value.trim();
    var checkResEl = document.getElementById('cidr-check-result');

    if (!checkResEl) {
      checkResEl = document.createElement('div');
      checkResEl.id = 'cidr-check-result';
      cidrResBox.appendChild(checkResEl);
    }

    if (!checkIp) {
      checkResEl.style.display = 'none';
      return;
    }

    try {
      var targetIp = ipaddr.parse(checkIp);

      if (targetIp.kind() !== parsedAddr.kind()) throw new Error('IP 与 CIDR 版本不一致');

      // 修复：match 方法直接传入原 IP 和 bits
      var inRange = targetIp.match(parsedAddr, bits);

      if (inRange) {
        checkResEl.className = 'cidr-success';
        checkResEl.innerHTML = '✅ IP <b>' + checkIp + '</b> 属于该子网。';
      } else {
        checkResEl.className = 'cidr-fail';
        checkResEl.innerHTML = '❌ IP <b>' + checkIp + '</b> 不在该子网内。';
      }
      checkResEl.style.display = 'block';
    } catch(e) {
      checkResEl.className = 'cidr-fail';
      checkResEl.innerHTML = '⚠️ 检测失败: ' + e.message;
      checkResEl.style.display = 'block';
    }
  }

  document.getElementById('btn-cidr').addEventListener('click', doCidrCalc);
  document.getElementById('btn-cidr-check').addEventListener('click', function(){
    var val = document.getElementById('cidr-input').value.trim();
    var parts = val.split('/');
    if (parts.length !== 2) return showToast('请先输入有效的 CIDR');
    try {
      doCidrCheck(ipaddr.parse(parts[0]), parseInt(parts[1], 10));
    } catch(e) {}
  });

  // ================= 2. UA 检测 (ua-parser-js) =================
  var uaInput = document.getElementById('ua-input');
  var lastUaData = null;
  
  uaInput.value = navigator.userAgent;

  window.copyUaResult = function() {
    if (!lastUaData) return showToast('请先解析 UA');
    var text = JSON.stringify(lastUaData, null, 2);
    copyToClipboard(text);
  };

  document.getElementById('btn-ua').addEventListener('click', function () {
    var ua = uaInput.value;
    var res = document.getElementById('ua-result');
    if (!ua) return showToast('请输入 UA 字符串');

    if (typeof UAParser === 'undefined') {
      return showToast('ua-parser-js 未加载');
    }

    var parser = new UAParser(ua);
    var result = parser.getResult();
    lastUaData = result;

    var browser = result.browser.name ? result.browser.name + ' ' + (result.browser.version || '') : '未知浏览器';
    var os = result.os.name ? result.os.name + ' ' + (result.os.version || '') : '未知系统';
    var engine = result.engine.name ? result.engine.name + ' ' + (result.engine.version || '') : '未知内核';
    var device = result.device.type ? (result.device.vendor || '') + ' ' + (result.device.model || '') : '桌面设备';
    if (device === '桌面设备' && result.device.vendor) device = result.device.vendor;
    var cpu = result.cpu.architecture || '未知';

    var html = '';
    html += '<div class="ua-item"><div class="ua-label">浏览器 (Browser)</div><div class="ua-val">' + browser + '</div></div>';
    html += '<div class="ua-item"><div class="ua-label">操作系统 (OS)</div><div class="ua-val">' + os + '</div></div>';
    html += '<div class="ua-item"><div class="ua-label">渲染引擎 (Engine)</div><div class="ua-val">' + engine + '</div></div>';
    html += '<div class="ua-item"><div class="ua-label">设备型号 (Device)</div><div class="ua-val">' + device + '</div></div>';
    html += '<div class="ua-item"><div class="ua-label">CPU 架构</div><div class="ua-val">' + cpu + '</div></div>';
    html += '<div class="ua-raw"><b>原始 UA:</b><br>' + ua + '</div>';

    res.innerHTML = html;
    showToast('UA 解析完成');
  });
  
  // 初始化解析一次
  document.getElementById('btn-ua').click();

  // ================= 3. HTTP 状态码 =================
  var httpCodes = [
    { code: 100, name: "Continue", desc: "继续。客户端应继续其请求" },
    { code: 101, name: "Switching Protocols", desc: "切换协议。服务端根据客户端的请求切换协议" },
    { code: 200, name: "OK", desc: "请求成功。一般用于 GET 与 POST 请求" },
    { code: 201, name: "Created", desc: "已创建。成功请求并创建了新的资源" },
    { code: 202, name: "Accepted", desc: "已接受。已经接受请求，但未处理完成" },
    { code: 204, name: "No Content", desc: "无内容。服务器成功处理，但未返回内容" },
    { code: 206, name: "Partial Content", desc: "部分内容。服务器成功处理了部分 GET 请求" },
    { code: 301, name: "Moved Permanently", desc: "永久移动。请求的资源已被永久移动到新 URI" },
    { code: 302, name: "Found", desc: "临时移动。请求的资源临时被移动到新 URI" },
    { code: 303, name: "See Other", desc: "查看其他地址。建议客户端使用 GET 访问新 URI" },
    { code: 304, name: "Not Modified", desc: "未修改。所请求的资源未修改，走缓存" },
    { code: 307, name: "Temporary Redirect", desc: "临时重定向。与 302 类似，但期望客户端保持原方法" },
    { code: 308, name: "Permanent Redirect", desc: "永久重定向。与 301 类似，但期望客户端保持原方法" },
    { code: 400, name: "Bad Request", desc: "客户端请求的语法错误，服务器无法理解" },
    { code: 401, name: "Unauthorized", desc: "请求要求用户的身份认证（通常未登录）" },
    { code: 403, name: "Forbidden", desc: "服务器理解请求客户端的请求，但是拒绝执行此请求" },
    { code: 404, name: "Not Found", desc: "服务器无法根据客户端的请求找到资源" },
    { code: 405, name: "Method Not Allowed", desc: "客户端请求中的方法被禁止" },
    { code: 406, name: "Not Acceptable", desc: "服务器无法根据客户端请求的内容特性完成请求" },
    { code: 408, name: "Request Timeout", desc: "请求超时。服务器等待客户端发送的请求时间过长" },
    { code: 409, name: "Conflict", desc: "冲突。服务器在处理请求时发生冲突" },
    { code: 410, name: "Gone", desc: "已失效。请求的资源已被永久删除" },
    { code: 413, name: "Payload Too Large", desc: "请求实体过大，服务器拒收" },
    { code: 414, name: "URI Too Long", desc: "请求的 URI 过长" },
    { code: 415, name: "Unsupported Media Type", desc: "不支持的媒体类型" },
    { code: 418, name: "I'm a teapot", desc: "我是一个茶壶 (愚人节彩蛋)" },
    { code: 429, name: "Too Many Requests", desc: "请求过多。客户端发送的请求频率过高" },
    { code: 451, name: "Unavailable For Legal Reasons", desc: "因法律原因不可用 (如被审查)" },
    { code: 500, name: "Internal Server Error", desc: "服务器内部错误，无法完成请求" },
    { code: 501, name: "Not Implemented", desc: "服务器不支持请求的功能" },
    { code: 502, name: "Bad Gateway", desc: "网关错误。作为网关或代理工作的服务器从远端服务器收到的响应无效" },
    { code: 503, name: "Service Unavailable", desc: "服务不可用。服务器暂时过载或维护" },
    { code: 504, name: "Gateway Timeout", desc: "网关超时。代理服务器未及时从远端服务器获取请求" },
    { code: 505, name: "HTTP Version Not Supported", desc: "服务器不支持请求的 HTTP 协议的版本" }
  ];

  var httpTbody = document.querySelector('#http-table tbody');
  var httpFilter = 'all';
  var httpQuery = '';

  function getCodeClass(code) {
    if (code < 200) return '';
    if (code < 300) return 'code-2xx';
    if (code < 400) return 'code-3xx';
    if (code < 500) return 'code-4xx';
    return 'code-5xx';
  }

  function highlight(text, q) {
    if (!q) return text;
    var reg = new RegExp('(' + q + ')', 'gi');
    return text.replace(reg, '<mark>$1</mark>');
  }

  function renderHttpCodes() {
    httpTbody.innerHTML = '';
    var q = httpQuery.toLowerCase();
    var filtered = httpCodes.filter(function(item) {
      var catMatch = true;
      if (httpFilter !== 'all') {
        catMatch = String(item.code).startsWith(httpFilter.replace('xx', ''));
      }
      var searchMatch = true;
      if (q) {
        searchMatch = String(item.code).includes(q) || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
      }
      return catMatch && searchMatch;
    });

    if (filtered.length === 0) {
      httpTbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#8a7a5f; padding: 20px;">没有找到匹配的状态码</td></tr>';
      return;
    }

    filtered.forEach(function (item) {
      var tr = document.createElement('tr');
      var cls = getCodeClass(item.code);
      tr.innerHTML = '<td><b class="' + cls + '">' + item.code + '</b></td>' +
                     '<td>' + highlight(item.name, httpQuery) + '</td>' +
                     '<td>' + highlight(item.desc, httpQuery) + '</td>';
      httpTbody.appendChild(tr);
    });
  }

  document.getElementById('http-input').addEventListener('input', function() {
    httpQuery = this.value.trim();
    renderHttpCodes();
  });

  document.querySelectorAll('.http-filter-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.http-filter-btn').forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      httpFilter = this.dataset.filter;
      renderHttpCodes();
    });
  });

  renderHttpCodes();

  // ================= 4. URL 参数解析 (uri-js + qs) =================
  var lastQueryObj = null;

  window.copyQueryJson = function() {
    if (!lastQueryObj || Object.keys(lastQueryObj).length === 0) return showToast('无参数可复制');
    copyToClipboard(JSON.stringify(lastQueryObj, null, 2));
  };

  document.getElementById('btn-url').addEventListener('click', function () {
    var urlStr = document.getElementById('url-input').value.trim();
    if (!urlStr) return showToast('请输入 URL');

    // 修改为：大写的 URI 和 Qs
    if (typeof URI === 'undefined' || typeof Qs === 'undefined') {
      return showToast('uri-js 或 qs 库未加载');
    }

    try {
      // 修改为：大写的 URI
      var parsed = URI.parse(urlStr);

      // 填充基础表格
      document.getElementById('url-protocol').textContent = parsed.scheme || '(无)';
      document.getElementById('url-host').textContent = parsed.host || '(无)';
      document.getElementById('url-port').textContent = parsed.port || '(默认)';
      document.getElementById('url-path').textContent = parsed.path || '/';
      document.getElementById('url-fragment').textContent = parsed.fragment || '(无)';

      // 修改为：大写的 Qs
      var queryObj = Qs.parse(parsed.query || '');
      lastQueryObj = queryObj;

      var tbody = document.querySelector('#url-query-table tbody');
      tbody.innerHTML = '';

      var keys = Object.keys(queryObj);
      if (keys.length === 0) {
        tbody.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#aaa;">暂无参数</td></tr>';
        document.getElementById('url-query-json').value = '{}';
      } else {
        keys.forEach(function(key) {
          var val = queryObj[key];
          var valStr = typeof val === 'object' ? JSON.stringify(val) : val;
          var tr = document.createElement('tr');
          tr.innerHTML = '<td>' + key + '</td><td>' + valStr + '</td>';
          tbody.appendChild(tr);
        });
        document.getElementById('url-query-json').value = JSON.stringify(queryObj, null, 2);
      }

      showToast('URL 解析成功');
    } catch(e) {
      showToast('解析失败: ' + e.message);
    }
  });

  // 初始执行一次
  document.getElementById('btn-cidr').click();
  document.getElementById('btn-url').click();

})();
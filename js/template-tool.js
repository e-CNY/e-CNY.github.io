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

  // ================= DOM 元素 =================
  var tmplInput = document.getElementById('tm-template');
  var dataInput = document.getElementById('tm-data');
  var output = document.getElementById('tm-output');
  var codeOutput = document.getElementById('tm-code-output');
  var tabBtns = document.querySelectorAll('.tm-tab');
  var btnFormatHtml = document.getElementById('btn-format-html');
  
  var currentView = 'preview';

  // 判断 Mustache 库是否加载
  if (typeof Mustache === 'undefined') {
    alert('Mustache 库未加载，请检查 js/libs/mustache.min.js');
    return;
  }

  // ================= 主渲染流程 =================
  function doRender() {
    var tmpl = tmplInput.value;
    var dataStr = dataInput.value.trim();
    if (!tmpl) {
      output.innerHTML = '<div style="color:#8a7a5f; text-align:center; margin-top:40px;">请在左侧输入模板</div>';
      codeOutput.value = '';
      return;
    }

    if (!dataStr) dataStr = '{}';

    try {
      var data = {};
      // 解析数据 (JSON 或 YAML)
      if (dataStr.startsWith('{') || dataStr.startsWith('[')) {
        data = JSON.parse(dataStr);
      } else {
        if (window.jsyaml) {
          data = jsyaml.load(dataStr);
        } else {
          throw new Error('未加载 YAML 解析库，请使用 JSON');
        }
      }

      // 解析 Partials (为了演示，把 data 中的 _partials 提取出来)
      var partials = data._partials || {};

      // 使用 Mustache 渲染
      var html = Mustache.render(tmpl, data, partials);
      
      // 更新视图
      output.innerHTML = html;
      codeOutput.value = html;

    } catch (e) {
      var errHtml = '<div class="tm-error">❌ 渲染失败：<br><pre>' + e.message + '</pre></div>';
      output.innerHTML = errHtml;
      codeOutput.value = '// 渲染失败:\n// ' + e.message;
    }
  }

  // 防抖
  var debounceTimer;
  function handleInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(doRender, 300);
  }

  tmplInput.addEventListener('input', handleInput);
  dataInput.addEventListener('input', handleInput);

  // 绑定 Tab 切换
  tabBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      tabBtns.forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      currentView = this.dataset.view;
      
      if (currentView === 'code') {
        output.style.display = 'none';
        codeOutput.style.display = 'block';
        btnFormatHtml.style.display = 'block';
      } else {
        output.style.display = 'block';
        codeOutput.style.display = 'none';
        btnFormatHtml.style.display = 'none';
      }
    });
  });

  // ================= 代码格式化 =================
  window.formatHtml = function() {
    var html = codeOutput.value;
    if (!html) return;
    // 使用简单的正则对 HTML 进行换行缩进美化 (不完美但够用)
    var formatted = html
      .replace(/(>)(<)(\/*)/g, '$1\n$2$3') // 将 > 和 < 之间的空隙换行
      .replace(/>\s+</g, '>\n<'); // 清理多余空格
    
    var pad = 0;
    var lines = formatted.split('\n');
    var result = lines.map(function (node) {
      var indent = 0;
      if (node.match(/.+<\/\w[^>]*>$/)) {
        indent = 0;
      } else if (node.match(/^<\/\w/)) {
        if (pad != 0) pad -= 1;
      } else if (node.match(/^<\w[^>]*[^\/]>.*$/)) {
        indent = 1;
      } else {
        indent = 0;
      }
      
      var padding = '';
      for (var i = 0; i < pad; i++) padding += '  ';
      pad += indent;
      return padding + node;
    }).join('\n');
    
    codeOutput.value = result;
    showToast('源码已格式化');
  };

  // ================= 文件导入导出 =================
  var tmplFile = document.getElementById('tmpl-file');
  var dataFile = document.getElementById('data-file');

  tmplFile.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      tmplInput.value = evt.target.result;
      doRender();
      showToast('模板导入成功');
    };
    reader.readAsText(file);
    this.value = '';
  });

  dataFile.addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(evt) {
      dataInput.value = evt.target.result;
      doRender();
      showToast('数据导入成功');
    };
    reader.readAsText(file);
    this.value = '';
  });

  window.copyResult = function() {
    var text = codeOutput.value;
    if (!text) return showToast('没有可复制的内容');
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 渲染源码已复制');
      }).catch(function () {
        fallbackCopy();
      });
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      codeOutput.select(); document.execCommand('copy'); showToast('✅ 已复制');
    }
  };

  window.downloadHtml = function() {
    var text = codeOutput.value;
    if (!text) return showToast('没有可下载的内容');
    var blob = new Blob([text], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'rendered_' + Date.now() + '.html';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
    showToast('HTML 已下载');
  };

  window.renderTemplate = function() {
    doRender();
    showToast('渲染完成');
  };

  // ================= 示例库 =================
  window.loadExample = function(type) {
    if (type === 'user') {
      tmplInput.value = `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 10px; max-width: 400px;">
  <h2 style="margin-top:0; color:#333;">👤 {{name}}</h2>
  <p style="color:#666;">📧 {{email}}</p>
  
  {{#isAdmin}}
    <div style="background: #fee2e2; color: #991b1b; padding: 8px; border-radius: 4px; display: inline-block;">管理员权限</div>
  {{/isAdmin}}
  {{^isAdmin}}
    <div style="background: #dcfce7; color: #166534; padding: 8px; border-radius: 4px; display: inline-block;">普通用户</div>
  {{/isAdmin}}

  <h3 style="color:#333; border-bottom:1px solid #eee; padding-bottom:5px;">技能标签</h3>
  <ul style="padding-left:20px; color:#444;">
    {{#skills}}
      <li>{{.}}</li>
    {{/skills}}
    {{^skills}}
      <li style="color:#999;">暂无技能记录</li>
    {{/skills}}
  </ul>
</div>`;
      
      dataInput.value = JSON.stringify({
        name: "张三",
        email: "zhangsan@example.com",
        isAdmin: false,
        skills: ["HTML", "CSS", "JavaScript", "Vue", "Node.js"]
      }, null, 2);
    }
    else if (type === 'product') {
      tmplInput.value = `<h2>🛒 商品列表</h2>
<table>
  <thead>
    <tr>
      <th>商品名称</th>
      <th>价格</th>
      <th>状态</th>
    </tr>
  </thead>
  <tbody>
    {{#products}}
      <tr>
        <td>{{name}}</td>
        <td>¥{{price}}</td>
        <td>
          {{#stock}}
            <span style="color:green;">有货</span>
          {{/stock}}
          {{^stock}}
            <span style="color:red;">缺货</span>
          {{/stock}}
        </td>
      </tr>
    {{/products}}
    {{^products}}
      <tr><td colspan="3" style="text-align:center;">暂无商品数据</td></tr>
    {{/products}}
  </tbody>
</table>`;

      dataInput.value = JSON.stringify({
        products: [
          { name: "机械键盘", price: 499, stock: true },
          { name: "人体工学鼠标", price: 299, stock: false },
          { name: "4K 显示器", price: 1999, stock: true }
        ]
      }, null, 2);
    }
    else if (type === 'nested') {
      tmplInput.value = `<h2>🗂️ 复杂嵌套演示 (循环套条件套循环)</h2>
{{#departments}}
  <div style="border: 1px solid #ccc; margin-bottom: 15px; padding: 15px; border-radius: 8px; background: #fafafa;">
    <h3 style="margin-top:0;">部门：{{deptName}}</h3>
    {{#employees}}
      <ul style="margin:0; padding-left:20px;">
        {{#.}}
          <li style="margin-bottom:8px;">
            <strong>{{name}}</strong> 
            {{#skills}}
              <br><small style="color:#666;">技能：{{.}}</small>
            {{/skills}}
            {{^skills}}
              <br><small style="color:#999;">（无技能记录）</small>
            {{/skills}}
          </li>
        {{/.}}
      </ul>
    {{/employees}}
    {{^employees}}
      <p style="color:#888;">该部门暂无员工</p>
    {{/employees}}
  </div>
{{/departments}}`;

      dataInput.value = JSON.stringify({
        departments: [
          {
            deptName: "技术部",
            employees: [
              { name: "张三", skills: ["前端", "Vue", "React"] },
              { name: "李四", skills: ["后端", "Java", "MySQL"] },
              { name: "王五", skills: [] }
            ]
          },
          {
            deptName: "人事部",
            employees: [
              { name: "赵六", skills: ["招聘", "培训"] }
            ]
          },
          {
            deptName: "财务部",
            employees: []
          }
        ]
      }, null, 2);
    }
    else if (type === 'partial') {
      tmplInput.value = `<h2>🧱 局部模板 (Partials) 演示</h2>
<p>下面的用户卡片通过 <code>{{> userCard }}</code> 引用了局部模板。</p>

<div style="display: flex; gap: 16px;">
  {{#users}}
    {{> userCard }}
  {{/users}}
</div>

<p style="margin-top:20px; color:#888; font-size:0.85rem;">注：局部模板在 JSON 数据的 <code>_partials</code> 字段中定义。</p>`;

      dataInput.value = JSON.stringify({
        users: [
          { name: "张三", role: "前端工程师", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=1" },
          { name: "李四", role: "后端工程师", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=2" }
        ],
        _partials: {
          userCard: `<div style="border: 1px solid #ddd; border-radius: 8px; padding: 16px; width: 150px; text-align: center; background: #fff;">
  <img src="{{avatar}}" style="width: 80px; height: 80px; border-radius: 50%; background: #eee;" />
  <h3 style="margin: 10px 0 5px;">{{name}}</h3>
  <p style="margin: 0; color: #666; font-size: 0.85rem;">{{role}}</p>
</div>`
        }
      }, null, 2);
    }
    
    doRender();
    showToast('示例已加载');
  };

  // ================= 初始化 =================
  loadExample('user');

})();
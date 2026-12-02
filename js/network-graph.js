(function () {
  'use strict';

  // ================= 通用工具 =================
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg, isError) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (isError) toastEl.style.background = 'rgba(168, 69, 42, 0.95)';
    else toastEl.style.background = 'rgba(61, 50, 38, 0.92)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  // ================= DOM 元素 =================
  var engineSelect = document.getElementById('ng-engine');
  var layoutSelect = document.getElementById('ng-layout');
  var rowFreeze = document.getElementById('row-freeze');
  var btnFreeze = document.getElementById('btn-freeze');
  var searchInput = document.getElementById('ng-search');
  var dataTextarea = document.getElementById('ng-data');
  var loadingOverlay = document.getElementById('ng-loading');
  var chartTitle = document.getElementById('chart-title');

  var echartsDom = document.getElementById('chart-echarts');
  var visDom = document.getElementById('chart-vis');
  var cytoDom = document.getElementById('chart-cytoscape');

  // ================= 全局状态 =================
  var currentEngine = 'echarts';
  var currentNodes = [];
  var currentLinks = [];
  var currentCategories = [];
  
  var myChart = echarts.init(echartsDom);
  var visNetwork = null;
  var cytoInstance = null;
  var isPhysicsFrozen = false;

  // ================= 默认示例数据 =================
  var defaultCategories = [
    { name: '核心', itemStyle: { color: '#a8452a' }, color: '#a8452a' },
    { name: '前端', itemStyle: { color: '#7ba05b' }, color: '#7ba05b' },
    { name: '后端', itemStyle: { color: '#4a90e2' }, color: '#4a90e2' },
    { name: '工具', itemStyle: { color: '#f1c40f' }, color: '#f1c40f' }
  ];

  var defaultNodes = [
    { id: '0', name: '工具站', symbolSize: 60, category: 0 },
    { id: '1', name: 'HTML', symbolSize: 40, category: 1 },
    { id: '2', name: 'CSS', symbolSize: 40, category: 1 },
    { id: '3', name: 'JavaScript', symbolSize: 50, category: 1 },
    { id: '4', name: 'Node.js', symbolSize: 45, category: 2 },
    { id: '5', name: 'Python', symbolSize: 45, category: 2 },
    { id: '6', name: 'GitHub', symbolSize: 35, category: 3 },
    { id: '7', name: 'Git', symbolSize: 35, category: 3 },
    { id: '8', name: 'Fabric.js', symbolSize: 30, category: 1 },
    { id: '9', name: 'ECharts', symbolSize: 30, category: 1 },
    { id: '10', name: 'Cytoscape', symbolSize: 30, category: 1 },
    { id: '11', name: 'Vis.js', symbolSize: 30, category: 1 }
  ];

  var defaultLinks = [
    { source: '0', target: '3' }, { source: '1', target: '0' }, { source: '2', target: '0' },
    { source: '3', target: '4' }, { source: '3', target: '8' }, { source: '3', target: '9' },
    { source: '3', target: '10' }, { source: '3', target: '11' }, { source: '4', target: '0' },
    { source: '5', target: '0' }, { source: '6', target: '0' }, { source: '7', target: '6' }
  ];

  // ================= 1. ECharts 引擎 =================
  function renderECharts() {
    myChart.clear();
    var option = {
      backgroundColor: 'transparent',
      tooltip: { formatter: '{b}' },
      legend: [{ data: currentCategories.map(function (a) { return a.name; }), bottom: 0 }],
      series: [{
        type: 'graph',
        layout: layoutSelect.value === 'force' ? 'force' : 'circular',
        data: currentNodes,
        links: currentLinks,
        categories: currentCategories,
        roam: true,
        draggable: true,
        label: { show: true, position: 'right', formatter: '{b}' },
        force: { repulsion: 300, edgeLength: 120, gravity: 0.1 },
        lineStyle: { color: 'source', curveness: 0.1, width: 1.5 },
        edgeSymbol: ['none', 'arrow'],
        edgeSymbolSize: 8,
        itemStyle: { borderColor: '#fff', borderWidth: 2, shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.1)' },
        emphasis: { focus: 'adjacency', lineStyle: { width: 3 } }
      }]
    };
    myChart.setOption(option);
  }

  // ================= 2. Vis.js 引擎 =================
  function renderVisNetwork() {
    if (visNetwork) visNetwork.destroy();
    isPhysicsFrozen = false;
    btnFreeze.textContent = '❄️ 冻结节点';
    btnFreeze.classList.remove('primary');

    var visNodes = new vis.DataSet(currentNodes.map(function(n) {
      var cat = currentCategories[n.category] || { color: '#ccc' };
      return {
        id: n.id,
        label: n.name,
        size: n.symbolSize / 2 || 15,
        color: {
          background: cat.color || cat.itemStyle.color,
          border: '#ffffff'
        },
        font: { face: 'sans-serif', color: '#333', size: 14 }
      };
    }));

    var visEdges = new vis.DataSet(currentLinks.map(function(l) {
      return {
        from: l.source,
        to: l.target,
        arrows: 'to',
        color: { color: '#c4b48f', highlight: '#8a5a2b' }
      };
    }));

    var data = { nodes: visNodes, edges: visEdges };
    var options = {
      nodes: {
        shape: 'dot',
        borderWidth: 2,
        shadow: true
      },
      edges: {
        width: 1.5,
        smooth: { type: 'continuous' }
      },
      physics: {
        enabled: true,
        barnesHut: { gravitationalConstant: -3000, centralGravity: 0.3, springLength: 150 },
        stabilization: { iterations: 150 }
      },
      interaction: {
        hover: true,
        tooltipDelay: 200
      }
    };

    // 处理布局配置
    if (layoutSelect.value === 'hierarchy') {
      options.layout = {
        hierarchical: {
          direction: 'UD', // Up-Down
          sortMethod: 'directed',
          levelSeparation: 100,
          nodeSpacing: 120
        }
      };
      options.physics.enabled = false; // 层次布局通常不需要物理引擎
    }

    visNetwork = new vis.Network(visDom, data, options);
  }

  // ================= 3. Cytoscape 引擎 =================
  function renderCytoscape() {
    if (cytoInstance) cytoInstance.destroy();

    var elements = [];
    currentNodes.forEach(function(n) {
      var cat = currentCategories[n.category] || { color: '#ccc' };
      elements.push({
        data: { id: n.id, label: n.name, color: cat.color || cat.itemStyle.color, size: n.symbolSize / 2 || 20 }
      });
    });

    currentLinks.forEach(function(l, i) {
      elements.push({
        data: { id: 'e' + i, source: l.source, target: l.target }
      });
    });

    cytoInstance = cytoscape({
      container: cytoDom,
      elements: elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            'label': 'data(label)',
            'width': 'data(size)',
            'height': 'data(size)',
            'font-size': '12px',
            'color': '#333',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'border-width': 2,
            'border-color': '#fff',
            'shadow-blur': 10,
            'shadow-color': '#ccc'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 1.5,
            'line-color': '#c4b48f',
            'target-arrow-color': '#c4b48f',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'opacity': 0.8
          }
        },
        {
          selector: ':selected',
          style: { 'border-width': 4, 'border-color': '#e74c3c', 'shadow-blur': 20 }
        }
      ],
      layout: { name: 'cose', animate: true, padding: 30 }
    });

    // 根据下拉框应用不同布局
    var layoutName = layoutSelect.value;
    var layoutOpts = { name: 'cose', animate: true, padding: 30 };
    
    if (layoutName === 'circle') layoutOpts = { name: 'circle', padding: 30 };
    else if (layoutName === 'grid') layoutOpts = { name: 'grid', padding: 30 };
    else if (layoutName === 'concentric') layoutOpts = { name: 'concentric', padding: 30, minNodeSpacing: 50 };
    else if (layoutName === 'hierarchy') layoutOpts = { name: 'breadthfirst', directed: true, padding: 30 };

    cytoInstance.layout(layoutOpts).run();
  }

  // ================= 统一渲染入口 =================
  function renderGraph() {
    loadingOverlay.style.display = 'flex';
    
    setTimeout(function() {
      echartsDom.style.display = 'none';
      visDom.style.display = 'none';
      cytoDom.style.display = 'none';

      try {
        if (currentEngine === 'echarts') {
          echartsDom.style.display = 'block';
          chartTitle.textContent = '👁️ ECharts 拓扑预览';
          renderECharts();
          myChart.resize();
        } else if (currentEngine === 'vis') {
          visDom.style.display = 'block';
          chartTitle.textContent = '👁️ Vis.js 物理引擎预览';
          renderVisNetwork();
        } else if (currentEngine === 'cytoscape') {
          cytoDom.style.display = 'block';
          chartTitle.textContent = '👁️ Cytoscape 拓扑预览';
          renderCytoscape();
        }
      } catch(e) {
        showToast('渲染出错: ' + e.message, true);
        console.error(e);
      } finally {
        loadingOverlay.style.display = 'none';
      }
    }, 50);
  }

  // ================= 引擎与布局动态切换 =================
  engineSelect.addEventListener('change', function() {
    currentEngine = this.value;
    
    // 动态更新可用布局
    layoutSelect.innerHTML = '';
    if (currentEngine === 'echarts') {
      layoutSelect.innerHTML = '<option value="force">力导向布局</option><option value="circle">环形布局</option>';
      rowFreeze.style.display = 'none';
    } else if (currentEngine === 'vis') {
      layoutSelect.innerHTML = '<option value="force">力导向布局</option><option value="hierarchy">层次树状图</option>';
      rowFreeze.style.display = 'flex';
    } else if (currentEngine === 'cytoscape') {
      layoutSelect.innerHTML = '<option value="force">力导向 (Cose)</option><option value="circle">环形</option><option value="grid">网格</option><option value="concentric">同心圆</option><option value="hierarchy">层次树状</option>';
      rowFreeze.style.display = 'none';
    }
    renderGraph();
  });

  layoutSelect.addEventListener('change', renderGraph);

  // Vis.js 冻结物理引擎功能
  btnFreeze.addEventListener('click', function() {
    if (currentEngine !== 'vis' || !visNetwork) return;
    isPhysicsFrozen = !isPhysicsFrozen;
    visNetwork.setOptions({ physics: { enabled: !isPhysicsFrozen } });
    
    if (isPhysicsFrozen) {
      btnFreeze.textContent = '🔥 解冻节点';
      btnFreeze.classList.add('primary');
      showToast('物理引擎已冻结');
    } else {
      btnFreeze.textContent = '❄️ 冻结节点';
      btnFreeze.classList.remove('primary');
      showToast('物理引擎已恢复');
    }
  });

  // ================= 数据解析与应用 =================
  function applyCustomData() {
    var raw = dataTextarea.value.trim();
    if (!raw) return showToast('请输入 JSON 数据', true);

    try {
      var json = JSON.parse(raw);
      if (!json.nodes || !json.links) throw new Error('缺少 nodes 或 links');

      currentNodes = json.nodes;
      currentLinks = json.links;
      currentCategories = json.categories || [];
      
      // 如果没有传入 categories，兜底生成空配色的类别
      if (currentCategories.length === 0) {
        var catSet = new Set();
        currentNodes.forEach(function(n) { if(n.category !== undefined) catSet.add(n.category); });
        currentCategories = Array.from(catSet).map(function(c) { return { name: '类别 ' + c, color: '#ccc' }; });
      }

      renderGraph();
      showToast('数据已更新并渲染');
    } catch(e) {
      showToast('JSON 解析失败: ' + e.message, true);
    }
  }

  // ================= 节点搜索功能 =================
  function searchNode() {
    var keyword = searchInput.value.trim().toLowerCase();
    if (!keyword) return resetSearch();

    if (currentEngine === 'echarts') {
      var foundIdx = currentNodes.findIndex(function(n) { return n.name.toLowerCase().includes(keyword); });
      if (foundIdx === -1) return showToast('未找到匹配节点', true);
      
      myChart.dispatchAction({ type: 'focusNodeAdjacency', seriesIndex: 0, dataIndex: foundIdx });
      showToast('已定位到 ECharts 节点');
    } 
    else if (currentEngine === 'vis') {
      if (!visNetwork) return;
      var foundId = currentNodes.find(function(n) { return n.name.toLowerCase().includes(keyword); });
      if (!foundId) return showToast('未找到匹配节点', true);
      
      visNetwork.selectNodes([foundId.id]);
      visNetwork.focus(foundId.id, { scale: 1.2, animation: true });
      showToast('已定位到 Vis 节点');
    } 
    else if (currentEngine === 'cytoscape') {
      if (!cytoInstance) return;
      var foundCyto = null;
      cytoInstance.nodes().forEach(function(node) {
        if (node.data('label').toLowerCase().includes(keyword)) foundCyto = node;
      });
      if (!foundCyto) return showToast('未找到匹配节点', true);

      cytoInstance.elements().unselect();
      foundCyto.select();
      cytoInstance.animate({ center: { eles: foundCyto }, zoom: 1.2 }, { duration: 500 });
      showToast('已定位到 Cytoscape 节点');
    }
  }

  function resetSearch() {
    searchInput.value = '';
    if (currentEngine === 'echarts') {
      myChart.dispatchAction({ type: 'unfocusNodeAdjacency', seriesIndex: 0 });
    } else if (currentEngine === 'vis') {
      if (visNetwork) visNetwork.unselectAll();
    } else if (currentEngine === 'cytoscape') {
      if (cytoInstance) cytoInstance.elements().unselect();
    }
  }

  // ================= 导出与重置 =================
  function downloadImage() {
    try {
      if (currentEngine === 'echarts') {
        var url = myChart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
        triggerDownload(url);
      } else if (currentEngine === 'vis') {
        var canvas = visDom.querySelector('canvas');
        if (canvas) triggerDownload(canvas.toDataURL('image/png'));
      } else if (currentEngine === 'cytoscape') {
        var png = cytoInstance.png({ output: 'dataURL', full: true, scale: 2, bg: '#ffffff' });
        triggerDownload(png);
      }
      showToast('图片已开始下载');
    } catch(e) {
      showToast('导出失败（可能是画布跨域污染）', true);
    }
  }

  function triggerDownload(url) {
    var a = document.createElement('a');
    a.href = url;
    a.download = 'network_graph_' + Date.now() + '.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }

  function resetData() {
    if (confirm('确定要恢复示例数据吗？')) {
      var raw = { categories: defaultCategories, nodes: defaultNodes, links: defaultLinks };
      dataTextarea.value = JSON.stringify(raw, null, 2);
      applyCustomData();
    }
  }

  function resetView() {
    if (currentEngine === 'echarts') myChart.resize();
    else if (currentEngine === 'vis' && visNetwork) visNetwork.fit({ animation: true });
    else if (currentEngine === 'cytoscape' && cytoInstance) cytoInstance.fit();
    showToast('视图已重置');
  }

  // ================= 事件绑定与初始化 =================
  document.getElementById('btn-search').addEventListener('click', searchNode);
  document.getElementById('btn-clear-search').addEventListener('click', resetSearch);
  searchInput.addEventListener('keypress', function(e) { if (e.key === 'Enter') searchNode(); });
  
  document.getElementById('btn-apply-data').addEventListener('click', applyCustomData);
  document.getElementById('btn-reset-data').addEventListener('click', resetData);
  document.getElementById('btn-download').addEventListener('click', downloadImage);
  document.getElementById('btn-reset-view').addEventListener('click', resetView);

  // 初始化
  var initRaw = { categories: defaultCategories, nodes: defaultNodes, links: defaultLinks };
  dataTextarea.value = JSON.stringify(initRaw, null, 2);
  applyCustomData();

  // 窗口自适应
  window.addEventListener('resize', function() {
    if (currentEngine === 'echarts') myChart.resize();
    else if (currentEngine === 'cytoscape' && cytoInstance) cytoInstance.resize();
    else if (currentEngine === 'vis' && visNetwork) visNetwork.redraw();
  });

})();
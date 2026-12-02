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

  function formatTime(secs) {
    if (isNaN(secs) || secs < 0) secs = 0;
    var m = Math.floor(secs / 60);
    var s = Math.floor(secs % 60);
    var ms = Math.floor((secs % 1) * 10);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + ms;
  }

  // ================= 音频核心：将 AudioBuffer 转换为 WAV Blob =================
  // 彻底解决浏览器原生 <audio> 无法解码某些 MP3/M4A/FLAC 格式导致的 NotSupportedError
  function bufferToWavBlob(buffer) {
    var numOfChan = buffer.numberOfChannels;
    var length = buffer.length * numOfChan * 2 + 44;
    var bufferArr = new ArrayBuffer(length);
    var view = new DataView(bufferArr);
    var channels = [], i, sample, offset = 0, pos = 0;

    function setUint16(data) { view.setUint16(pos, data, true); pos += 2; }
    function setUint32(data) { view.setUint32(pos, data, true); pos += 4; }

    // WAV 头信息
    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8); // file length - 8
    setUint32(0x45564157); // "WAVE"
    setUint32(0x20746d66); // "fmt " chunk
    setUint32(16);         // length = 16
    setUint16(1);          // PCM (uncompressed)
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
    setUint16(numOfChan * 2); // block-align
    setUint16(16);            // 16-bit
    setUint32(0x61746164);    // "data" - chunk
    setUint32(length - pos - 4); // chunk length

    // 获取各个声道的 PCM 数据
    for (i = 0; i < buffer.numberOfChannels; i++) {
      channels.push(buffer.getChannelData(i));
    }

    // 交错写入数据 (Interleave)
    while (pos < length) {
      for (i = 0; i < numOfChan; i++) {
        sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
        sample = (sample < 0 ? sample * 32768 : sample * 32767) | 0; // scale to 16-bit signed int
        view.setInt16(pos, sample, true);
        pos += 2;
      }
      offset++;
    }
    return new Blob([bufferArr], { type: "audio/wav" });
  }

  // ================= DOM 元素 =================
  var dropZone = document.getElementById('au-drop-zone');
  var fileInput = document.getElementById('au-input');
  var workspace = document.getElementById('au-workspace');
  var filenameEl = document.getElementById('au-filename');
  var timeDisplay = document.getElementById('au-time');
  var volSlider = document.getElementById('au-volume');
  var volVal = document.getElementById('au-vol-val');
  
  var btnPlay = document.getElementById('au-play');
  var btnPause = document.getElementById('au-pause');
  var btnReverse = document.getElementById('au-reverse');
  var btnRestore = document.getElementById('au-restore');
  
  var startInput = document.getElementById('au-start');
  var endInput = document.getElementById('au-end');
  var btnResetTrim = document.getElementById('btn-reset-trim');
  var btnSetStart = document.getElementById('btn-set-start');
  var btnSetEnd = document.getElementById('btn-set-end');
  var btnExport = document.getElementById('au-export');
  var loadingOverlay = document.getElementById('loading-overlay');
  
  var speedSelect = document.getElementById('au-speed');
  var zoomSlider = document.getElementById('au-zoom');

  // ================= 音频上下文与状态 =================
  var audioCtx = null;
  var originalBuffer = null;  // 原始解码 Buffer
  var currentBuffer = null;   // 当前使用的 Buffer (倒放后可能是反转的)
  var wavesurfer = null;

  function initAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  // ================= 初始化 Wavesurfer =================
  function initWaveSurfer() {
    if (wavesurfer) wavesurfer.destroy();
    wavesurfer = WaveSurfer.create({
      container: '#waveform-timeline',
      waveColor: '#c4b48f',
      progressColor: '#8a5a2b',
      cursorColor: '#e74c3c',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 120,
      normalize: true
    });

    wavesurfer.on('ready', function () {
      wavesurfer.setPlaybackRate(parseFloat(speedSelect.value));
      wavesurfer.setVolume(parseFloat(volSlider.value));
      updateTimeDisplay(0);
    });

    wavesurfer.on('audioprocess', function () {
      var time = wavesurfer.getCurrentTime();
      updateTimeDisplay(time);
    });

    wavesurfer.on('play', function () {
      btnPlay.style.display = 'none';
      btnPause.style.display = 'inline-flex';
      btnPause.disabled = false;
    });

    wavesurfer.on('pause', function () {
      btnPlay.style.display = 'inline-flex';
      btnPlay.disabled = false;
      btnPause.style.display = 'none';
      btnPause.disabled = true;
    });

    wavesurfer.on('finish', function () {
      btnPlay.style.display = 'inline-flex';
      btnPlay.disabled = false;
      btnPause.style.display = 'none';
    });

    wavesurfer.on('error', function (e) {
      showToast('波形加载出错: ' + e, true);
    });
  }

  function updateTimeDisplay(current) {
    var dur = currentBuffer ? currentBuffer.duration : 0;
    timeDisplay.textContent = formatTime(current) + ' / ' + formatTime(dur);
  }

  // ================= 文件加载与拖拽 =================
  dropZone.addEventListener('click', function() { fileInput.click(); });
  
  window.addEventListener('dragover', function(e) { e.preventDefault(); });
  window.addEventListener('drop', function(e) { e.preventDefault(); });

  dropZone.addEventListener('dragover', function() { dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', function() { dropZone.classList.remove('dragover'); });
  
  dropZone.addEventListener('drop', function(e) {
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAudioFile(e.dataTransfer.files[0]);
    }
  });
  
  document.body.addEventListener('dragover', function() { dropZone.classList.add('dragover'); });
  document.body.addEventListener('dragleave', function(e) {
    if (e.clientX === 0 && e.clientY === 0) dropZone.classList.remove('dragover');
  });
  document.body.addEventListener('drop', function(e) {
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleAudioFile(e.dataTransfer.files[0]);
    }
  });

  window.addEventListener('paste', function(e) {
    if (e.clipboardData && e.clipboardData.files.length > 0) {
      var file = e.clipboardData.files[0];
      if (file.type.indexOf('audio') === 0) {
        e.preventDefault();
        handleAudioFile(file);
      }
    }
  });

  fileInput.addEventListener('change', function() {
    if (this.files.length > 0) handleAudioFile(this.files[0]);
    this.value = '';
  });

  function handleAudioFile(file) {
    if (file.type.indexOf('audio') === -1 && !/\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)) {
      return showToast('请选择有效的音频文件', true);
    }

    dropZone.style.display = 'none';
    workspace.style.display = 'flex';
    filenameEl.textContent = file.name;
    timeDisplay.textContent = '解析中...';
    loadingOverlay.style.display = 'flex';

    initAudioCtx();
    
    var reader = new FileReader();
    reader.onload = function(e) {
      var arrayBuffer = e.target.result;
      
      audioCtx.decodeAudioData(arrayBuffer, function(buffer) {
        originalBuffer = buffer;
        currentBuffer = buffer;
        
        initWaveSurfer();
        
        // 【关键修复】：统一转为 WAV Blob 再交给 Wavesurfer 渲染，避免浏览器音频解码不兼容
        var wavBlob = bufferToWavBlob(buffer);
        wavesurfer.loadBlob(wavBlob);
        
        // 重置 UI
        btnRestore.style.display = 'none';
        btnReverse.disabled = false;
        btnPlay.style.display = 'inline-flex';
        btnPlay.disabled = false;
        btnPause.style.display = 'none';
        
        // 设置选区
        startInput.max = buffer.duration.toFixed(2);
        endInput.max = buffer.duration.toFixed(2);
        startInput.value = 0;
        endInput.value = buffer.duration.toFixed(2);
        
        updateTimeDisplay(0);
        loadingOverlay.style.display = 'none';
        showToast('音频解析成功');
      }, function(err) {
        console.error(err);
        loadingOverlay.style.display = 'none';
        showToast('音频解析失败，请检查文件格式', true);
        dropZone.style.display = 'flex';
        workspace.style.display = 'none';
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ================= 选区交互与快捷键 =================
  btnSetStart.addEventListener('click', function() {
    if (!wavesurfer || !currentBuffer) return;
    var cur = wavesurfer.getCurrentTime();
    if (cur >= parseFloat(endInput.value)) {
      endInput.value = Math.min(currentBuffer.duration, cur + 0.1).toFixed(2);
    }
    startInput.value = cur.toFixed(2);
    showToast('已设置起点');
  });

  btnSetEnd.addEventListener('click', function() {
    if (!wavesurfer || !currentBuffer) return;
    var cur = wavesurfer.getCurrentTime();
    if (cur <= parseFloat(startInput.value)) {
      startInput.value = Math.max(0, cur - 0.1).toFixed(2);
    }
    endInput.value = cur.toFixed(2);
    showToast('已设置终点');
  });

  btnResetTrim.addEventListener('click', function() {
    if (!currentBuffer) return;
    startInput.value = 0;
    endInput.value = currentBuffer.duration.toFixed(2);
    showToast('已重置选区');
  });

  startInput.addEventListener('input', function() {
    if (parseFloat(this.value) >= parseFloat(endInput.value)) {
      endInput.value = (parseFloat(this.value) + 0.1).toFixed(2);
    }
  });

  endInput.addEventListener('input', function() {
    if (parseFloat(this.value) <= parseFloat(startInput.value)) {
      startInput.value = Math.max(0, parseFloat(this.value) - 0.1).toFixed(2);
    }
  });

  // ================= 音量与播放控制 =================
  function updateVolume() {
    var vol = parseFloat(volSlider.value);
    if (wavesurfer) wavesurfer.setVolume(vol);
    volVal.textContent = Math.round(vol * 100) + '%';
  }
  volSlider.addEventListener('input', updateVolume);

  btnPlay.addEventListener('click', function() {
    if (wavesurfer) wavesurfer.play();
  });

  btnPause.addEventListener('click', function() {
    if (wavesurfer) wavesurfer.pause();
  });

  speedSelect.addEventListener('change', function() {
    if (wavesurfer) wavesurfer.setPlaybackRate(parseFloat(this.value));
  });

  zoomSlider.addEventListener('input', function() {
    if (wavesurfer) wavesurfer.zoom(parseInt(this.value, 10));
  });

  document.addEventListener('keydown', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Space' && currentBuffer) {
      e.preventDefault();
      wavesurfer.playPause();
    }
  });

  // ================= 倒放与恢复 =================
  btnReverse.addEventListener('click', function() {
    if (!currentBuffer) return;
    wavesurfer.pause();
    
    // 执行倒放
    var reversed = audioCtx.createBuffer(currentBuffer.numberOfChannels, currentBuffer.length, currentBuffer.sampleRate);
    for (var i = 0; i < currentBuffer.numberOfChannels; i++) {
      var channelData = currentBuffer.getChannelData(i);
      reversed.copyToChannel(channelData.slice().reverse(), i);
    }
    
    currentBuffer = reversed;
    // 将倒放的 buffer 转为 blob 交给 wavesurfer
    var wavBlob = bufferToWavBlob(currentBuffer);
    wavesurfer.loadBlob(wavBlob);
    
    startInput.value = 0;
    endInput.value = currentBuffer.duration.toFixed(2);
    
    btnRestore.style.display = 'inline-flex';
    btnReverse.disabled = true;
    showToast('已切换为倒放音频');
  });

  btnRestore.addEventListener('click', function() {
    if (!originalBuffer) return;
    wavesurfer.pause();
    
    currentBuffer = originalBuffer;
    var wavBlob = bufferToWavBlob(currentBuffer);
    wavesurfer.loadBlob(wavBlob);
    
    startInput.value = 0;
    endInput.value = currentBuffer.duration.toFixed(2);
    
    btnRestore.style.display = 'none';
    btnReverse.disabled = false;
    showToast('已恢复原始音频');
  });

  // ================= 导出 WAV =================
  btnExport.addEventListener('click', function() {
    if (!currentBuffer) return;
    
    var startSec = parseFloat(startInput.value);
    var endSec = parseFloat(endInput.value);
    var isMono = document.getElementById('au-channel').value === 'mono';
    var vol = parseFloat(volSlider.value); // 导出时应用音量

    if (isNaN(startSec) || isNaN(endSec) || startSec >= endSec) {
      return showToast('请输入有效的起点和终点时间', true);
    }

    loadingOverlay.style.display = 'flex';
    btnExport.disabled = true;

    setTimeout(function() {
      try {
        var sampleRate = currentBuffer.sampleRate;
        var startSample = Math.floor(startSec * sampleRate);
        var endSample = Math.floor(endSec * sampleRate);
        var length = endSample - startSample;
        
        var numChannels = isMono ? 1 : currentBuffer.numberOfChannels;
        var bufferArr = new ArrayBuffer(44 + length * numChannels * 2);
        var view = new DataView(bufferArr);

        function writeString(view, offset, string) {
          for (var i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
        }

        writeString(view, 0, 'RIFF');
        view.setUint32(4, 36 + length * numChannels * 2, true);
        writeString(view, 8, 'WAVE');
        writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true); // PCM
        view.setUint16(22, numChannels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * numChannels * 2, true);
        view.setUint16(32, numChannels * 2, true);
        view.setUint16(34, 16, true);
        writeString(view, 36, 'data');
        view.setUint32(40, length * numChannels * 2, true);

        var offset = 44;
        
        if (isMono) {
          var ch0 = currentBuffer.getChannelData(0);
          var ch1 = currentBuffer.numberOfChannels > 1 ? currentBuffer.getChannelData(1) : ch0;
          for (var i = startSample; i < endSample; i++) {
            var s = ((ch0[i] + ch1[i]) / 2) * vol;
            s = Math.max(-1, Math.min(1, s)); // 限幅
            view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
            offset += 2;
          }
        } else {
          var chData = [];
          for (var c = 0; c < currentBuffer.numberOfChannels; c++) chData.push(currentBuffer.getChannelData(c));
          for (var i = startSample; i < endSample; i++) {
            for (var c = 0; c < numChannels; c++) {
              var s = chData[c][i] * vol;
              s = Math.max(-1, Math.min(1, s));
              view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
              offset += 2;
            }
          }
        }
        
        var wavBlob = new Blob([view], { type: 'audio/wav' });
        var url = URL.createObjectURL(wavBlob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'cropped_' + Date.now() + '.wav';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
        
        showToast('WAV 文件已导出');
      } catch (e) {
        console.error(e);
        showToast('导出失败: ' + e.message, true);
      } finally {
        loadingOverlay.style.display = 'none';
        btnExport.disabled = false;
      }
    }, 100);
  });

})();
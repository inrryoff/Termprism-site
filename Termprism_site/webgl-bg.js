(function () {
  'use strict';

  if (document.getElementById('tp-webgl-bg')) return;

  var reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isCoarse =
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var isSimPage =
    window.location.pathname.indexOf('simulador') !== -1 || !!document.getElementById('sim-canvas');

  var canvas = document.createElement('canvas');
  canvas.id = 'tp-webgl-bg';
  canvas.setAttribute('aria-hidden', 'true');

  var gl = null;
  try {
    var opts = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default'
    };
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
  } catch (_) {
    gl = null;
  }

  if (!gl) return;

  var VERT_SRC = [
    'attribute vec2 aPos;',
    'void main() {',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  // Shader Liquid Glow (metaballs orgânicos + screen blend) em Ciano -> Preto puro
  var FRAG_SRC = [
    'precision mediump float;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uScroll;',
    'uniform vec2 uPointer;',
    'uniform float uHasPointer;',
    'uniform float uIntensity;',
    '',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);',
    '}',
    '',
    '// Contribuição suave de uma gota líquida (metaball)',
    'float blob(vec2 p, vec2 c, float r, float soft) {',
    '  vec2 d = p - c;',
    '  return (r * r) / (dot(d, d) + soft);',
    '}',
    '',
    '// Mistura equivalente ao mix-blend-mode: screen',
    'vec3 screenBlend(vec3 base, vec3 top) {',
    '  return 1.0 - (1.0 - clamp(base, 0.0, 1.0)) * (1.0 - clamp(top, 0.0, 1.0));',
    '}',
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));',
    '  float aspect = uRes.x / max(uRes.y, 1.0);',
    '  // Mantém as gotas grandes e equilibradas tanto no celular retrato quanto no PC',
    '  float norm = max(0.72, min(aspect, 1.15));',
    '  vec2 p = ((uv - 0.5) * vec2(aspect, 1.0)) / norm;',
    '',
    '  float t = uTime * 0.62;',
    '  float sc = uScroll * 0.00055;',
    '',
    '  // Distorção líquida orgânica (sem loops)',
    '  vec2 q = p;',
    '  q.x += sin(p.y * 2.6 + t * 0.85 + sc * 2.0) * 0.095 + cos(p.x * 1.9 - t * 0.55) * 0.055;',
    '  q.y += cos(p.x * 2.3 - t * 0.72 - sc * 1.5) * 0.095 + sin(p.y * 2.1 + t * 0.62) * 0.050;',
    '',
    '  // 4 gotas principais em órbitas fluidas que se encontram, esticam e se fundem',
    '  float sx = mix(0.46, 0.64, clamp(aspect * 0.65, 0.0, 1.0));',
    '  vec2 c1 = vec2(sin(t * 0.70) * sx,               cos(t * 0.52) * 0.38 + sin(sc) * 0.12);',
    '  vec2 c2 = vec2(cos(t * 0.56 + 1.8) * (sx * 0.9), sin(t * 0.64 + 0.7) * 0.42);',
    '  vec2 c3 = vec2(sin(t * 0.44 + 3.7) * (sx * 1.0), cos(t * 0.78 + 2.4) * 0.34);',
    '  vec2 c4 = vec2(cos(t * 0.62 + 5.1) * (sx * 0.65), sin(t * 0.46 + 4.0) * 0.44);',
    '',
    '  float f1 = blob(q, c1, 0.27, 0.048);',
    '  float f2 = blob(q, c2, 0.25, 0.045);',
    '  float f3 = blob(q, c3, 0.23, 0.042);',
    '  float f4 = blob(q, c4, 0.22, 0.050);',
    '',
    '  // Gota sutil atraída pelo cursor no desktop (funde-se às outras gotas)',
    '  vec2 mp = ((uPointer - 0.5) * vec2(aspect, 1.0)) / norm;',
    '  float fMouse = blob(q, mp, 0.17, 0.038) * uHasPointer;',
    '',
    '  float field = f1 + f2 + f3 + f4 + fMouse;',
    '',
    '  // Halo largo em transição contínua para o preto',
    '  float outerHalo = smoothstep(0.32, 1.38, field);',
    '  // Corpo líquido brilhante',
    '  float liquidBody = smoothstep(0.86, 1.52, field);',
    '  // Borda/rim luminosa característica de poster Liquid Glow',
    '  float rim = smoothstep(0.82, 1.24, field) * (1.0 - smoothstep(1.24, 1.88, field));',
    '  // Núcleo onde as gotas se sobrepõem e fundem (efeito screen blend)',
    '  float hotCore = smoothstep(1.62, 2.75, field);',
    '',
    '  // Paleta limpa: Preto puro -> Teal profundo -> Ciano -> Aqua luminoso',
    '  vec3 blackBg  = vec3(0.008, 0.014, 0.020);',
    '  vec3 deepTeal = vec3(0.008, 0.180, 0.235);',
    '  vec3 cyanMain = vec3(0.000, 0.840, 0.945);',
    '  vec3 cyanRim  = vec3(0.340, 0.935, 0.990);',
    '  vec3 iceCore  = vec3(0.760, 0.975, 1.000);',
    '',
    '  vec3 glowLayer = vec3(0.0);',
    '  glowLayer += deepTeal * (outerHalo * 0.88);',
    '  glowLayer += cyanMain * (liquidBody * 0.36);',
    '  glowLayer += cyanRim  * (rim * 0.28);',
    '  glowLayer += iceCore  * (hotCore * 0.34);',
    '',
    '  // Blend tipo screen sobre o preto puro (efeito Liquid Glow)',
    '  vec3 col = screenBlend(blackBg, glowLayer * uIntensity);',
    '',
    '  // Fade macio nas extremidades mantendo profundidade de poster',
    '  float edgeFade = 1.0 - smoothstep(0.55, 1.48, length(p * vec2(0.72, 0.86)));',
    '  col = mix(blackBg, col, mix(0.42, 1.0, edgeFade));',
    '',
    '  // Dither fino anti-banding',
    '  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.006;',
    '',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compileShader(type, src) {
    var s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  var program = null;
  var buffer = null;
  var uRes = null;
  var uTime = null;
  var uScroll = null;
  var uPointer = null;
  var uHasPointer = null;
  var uIntensity = null;

  function initPipeline() {
    var vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
    var fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      program = null;
      return false;
    }

    gl.useProgram(program);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    var aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    uRes = gl.getUniformLocation(program, 'uRes');
    uTime = gl.getUniformLocation(program, 'uTime');
    uScroll = gl.getUniformLocation(program, 'uScroll');
    uPointer = gl.getUniformLocation(program, 'uPointer');
    uHasPointer = gl.getUniformLocation(program, 'uHasPointer');
    uIntensity = gl.getUniformLocation(program, 'uIntensity');
    return true;
  }

  if (!initPipeline()) return;

  var vw = 1280;
  var vh = 720;
  var isMobile = isCoarse;
  var intensity = isSimPage ? 0.68 : 1.0;

  var targetScroll = 0;
  var smoothScroll = targetScroll;
  var targetPx = 0.5;
  var targetPy = 0.55;
  var smoothPx = targetPx;
  var smoothPy = targetPy;
  var hasPointer = 0.0;

  // Escala dinâmica pelo FPS real (100% em memória: sem cookies nem detecção de navegador)
  var dynScale = 1.0;
  var MIN_DYN_SCALE = 0.42;
  var frameCapMs = 0;
  var lastFrameTs = 0;
  var lastDrawTs = 0;
  var perfSum = 0;
  var perfCount = 0;
  var perfWindowMs = 0;
  var goodWindows = 0;

  function resetPerfWindow() {
    lastFrameTs = 0;
    perfSum = 0;
    perfCount = 0;
    perfWindowMs = 0;
  }

  function resize() {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || 720;
    isMobile = vw <= 768 || isCoarse;

    var baseScale = isSimPage ? 0.34 : (isMobile ? 0.50 : 0.70);
    var scale = baseScale * dynScale;
    var maxW = isMobile ? 480 : 1024;
    var cw = Math.max(128, Math.min(maxW, Math.round(vw * scale)));
    var maxH = isMobile ? 960 : 1024;
    var ch = Math.max(96, Math.min(maxH, Math.round(cw * (vh / Math.max(1, vw)))));

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function samplePerf(now) {
    if (lastFrameTs === 0) {
      lastFrameTs = now;
      return;
    }
    var dt = now - lastFrameTs;
    lastFrameTs = now;
    // Ignora picos de troca de aba ou suspensão do SO
    if (dt <= 0 || dt > 250) return;

    perfSum += dt;
    perfCount += 1;
    perfWindowMs += dt;

    // Aguarda pequeno aquecimento inicial e avalia em janelas de ~1s
    if (now - startTs < 600 || perfWindowMs < 1000 || perfCount < 10) return;

    var avgMs = perfSum / perfCount;
    perfSum = 0;
    perfCount = 0;
    perfWindowMs = 0;

    if (avgMs > 26.0) {
      goodWindows = 0;
      if (dynScale > MIN_DYN_SCALE) {
        dynScale = Math.max(MIN_DYN_SCALE, +(dynScale - 0.15).toFixed(2));
        resize();
      } else if (avgMs > 40.0 && frameCapMs === 0) {
        frameCapMs = 33.3;
      }
    } else if (avgMs < 17.8 && dynScale < 1.0 && frameCapMs === 0) {
      goodWindows += 1;
      if (goodWindows >= 3) {
        goodWindows = 0;
        dynScale = Math.min(1.0, +(dynScale + 0.05).toFixed(2));
        resize();
      }
    } else {
      goodWindows = 0;
    }
  }

  var rafId = 0;
  var running = false;
  var contextLost = false;
  var startTs = performance.now();

  function drawFrame(now) {
    if (contextLost || !program) return;
    var tSec = (now - startTs) * 0.001;
    smoothScroll += (targetScroll - smoothScroll) * 0.09;
    smoothPx += (targetPx - smoothPx) * 0.08;
    smoothPy += (targetPy - smoothPy) * 0.08;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, tSec);
    gl.uniform1f(uScroll, smoothScroll);
    gl.uniform2f(uPointer, smoothPx, smoothPy);
    gl.uniform1f(uHasPointer, hasPointer);
    gl.uniform1f(uIntensity, intensity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    if (!running || contextLost) return;
    samplePerf(now);
    if (frameCapMs === 0 || now - lastDrawTs >= frameCapMs) {
      lastDrawTs = now;
      drawFrame(now);
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (reducedMotion || contextLost || document.hidden || running) return;
    running = true;
    resetPerfWindow();
    lastDrawTs = 0;
    rafId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function bootBackdrop() {
    if (canvas.isConnected) return;
    document.body.insertBefore(canvas, document.body.firstChild);
    document.documentElement.classList.add('tp-webgl-active');
    targetScroll = window.scrollY || 0;
    smoothScroll = targetScroll;
    resize();
    drawFrame(performance.now());
    startLoop();
  }
  function scheduleBackdrop() {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(bootBackdrop, { timeout: 900 });
    } else {
      window.setTimeout(bootBackdrop, 320);
    }
  }
  if (document.readyState === 'complete') {
    scheduleBackdrop();
  } else {
    window.addEventListener('load', scheduleBackdrop, { once: true });
  }

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resize();
      if (reducedMotion) drawFrame(performance.now());
    }, 120);
  }, { passive: true });

  window.addEventListener('scroll', function () {
    targetScroll = window.scrollY || 0;
  }, { passive: true });

  if (!isMobile) {
    window.addEventListener('pointermove', function (ev) {
      if (!vw || !vh) return;
      hasPointer = 1.0;
      targetPx = Math.max(0, Math.min(1, ev.clientX / vw));
      targetPy = 1.0 - Math.max(0, Math.min(1, ev.clientY / vh));
    }, { passive: true });
    document.addEventListener('pointerleave', function () {
      hasPointer = 0.0;
    }, { passive: true });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopLoop();
    } else {
      drawFrame(performance.now());
      startLoop();
    }
  });

  canvas.addEventListener('webglcontextlost', function (ev) {
    ev.preventDefault();
    contextLost = true;
    stopLoop();
    document.documentElement.classList.remove('tp-webgl-active');
  });

  canvas.addEventListener('webglcontextrestored', function () {
    contextLost = false;
    if (initPipeline()) {
      document.documentElement.classList.add('tp-webgl-active');
      resize();
      drawFrame(performance.now());
      startLoop();
    }
  });

})();

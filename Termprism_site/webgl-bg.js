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

  // Shader preto obsidiana + azul claro com efeito fade suave e bem perceptível
  var FRAG_SRC = [
    'precision mediump float;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uScroll;',
    'uniform vec2 uPointer;',
    'uniform float uIntensity;',
    '',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));',
    '  float aspect = uRes.x / max(uRes.y, 1.0);',
    '  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);',
    '',
    '  float t = uTime * 0.52;',
    '  float sc = uScroll * 0.00055;',
    '',
    '  // Respiração / fade global suave entre preto profundo e azul claro',
    '  float breathA = 0.42 + 0.58 * (0.5 + 0.5 * sin(t * 0.95));',
    '  float breathB = 0.30 + 0.70 * (0.5 + 0.5 * sin(t * 0.72 + 2.2));',
    '  float breathC = 0.25 + 0.75 * (0.5 + 0.5 * cos(t * 0.58 + 1.1));',
    '',
    '  // Ondas sedosas atravessando a tela',
    '  float wave = sin(p.x * 1.9 + t * 0.85 + sc * 2.0) * 0.22',
    '             + cos(p.y * 2.2 - t * 0.62) * 0.12;',
    '',
    '  vec2 cTop  = vec2(-0.28 * aspect + sin(t * 0.52) * 0.26,  0.34 + wave * 0.35);',
    '  vec2 cSide = vec2( 0.36 * aspect + cos(t * 0.44) * 0.22,  0.04 - wave * 0.42);',
    '  vec2 cLow  = vec2( sin(t * 0.36 + 1.4) * 0.34 * aspect,  -0.38 + wave * 0.28 - sc * 0.18);',
    '',
    '  float gTop  = exp(-dot(p - cTop,  p - cTop)  * 1.45);',
    '  float gSide = exp(-dot(p - cSide, p - cSide) * 1.85);',
    '  float gLow  = exp(-dot(p - cLow,  p - cLow)  * 1.65);',
    '',
    '  // Véu diagonal de azul claro deslizando e sumindo em fade',
    '  float veilPos = sin(t * 0.48) * 0.55;',
    '  float dVeil = (p.y + p.x * 0.32 - wave * 0.30 - veilPos);',
    '  float veil = exp(-dVeil * dVeil * 6.5) * (0.35 + 0.65 * breathA);',
    '',
    '  // Brilho sutil seguindo o cursor no desktop',
    '  vec2 mp = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);',
    '  float mGlow = exp(-dot(p - mp, p - mp) * 4.4) * 0.28;',
    '',
    '  // Paleta refinada: preto obsidiana + azul claro macio (sem roxo/hyperblue)',
    '  vec3 obsidian = vec3(0.020, 0.026, 0.036);',
    '  vec3 slate    = vec3(0.065, 0.155, 0.235);',
    '  vec3 skySoft  = vec3(0.490, 0.827, 0.988);',
    '  vec3 skyIce   = vec3(0.729, 0.902, 0.992);',
    '',
    '  vec3 col = obsidian;',
    '  col = mix(col, slate, clamp((gTop * breathA + gLow * breathC) * 0.62 * uIntensity, 0.0, 0.72));',
    '  col += skySoft * (gTop * 0.22 * breathA + gSide * 0.18 * breathB + gLow * 0.14 * breathC) * uIntensity;',
    '  col += skyIce  * (veil * 0.13 + mGlow * 0.24) * uIntensity;',
    '',
    '  // Transição de fade escuro nas bordas para destacar o texto',
    '  float vig = 1.0 - smoothstep(0.32, 1.38, length(p * vec2(0.78, 0.96)));',
    '  col = mix(obsidian, col, mix(0.36, 1.0, vig));',
    '',
    '  // Dither fino anti-banding em gradientes escuros',
    '  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.0065;',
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
    uIntensity = gl.getUniformLocation(program, 'uIntensity');
    return true;
  }

  if (!initPipeline()) return;

  var vw = window.innerWidth || 1280;
  var vh = window.innerHeight || 720;
  var isMobile = vw <= 768 || isCoarse;
  var intensity = isSimPage ? 0.72 : 1.0;

  var targetScroll = window.scrollY || 0;
  var smoothScroll = targetScroll;
  var targetPx = 0.5;
  var targetPy = 0.62;
  var smoothPx = targetPx;
  var smoothPy = targetPy;

  function resize() {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || 720;
    isMobile = vw <= 768 || isCoarse;

    var scale = isSimPage ? 0.32 : (isMobile ? 0.45 : 0.65);
    var maxW = isMobile ? 420 : 960;
    var cw = Math.max(180, Math.min(maxW, Math.round(vw * scale)));
    var ch = Math.max(140, Math.round(cw * (vh / Math.max(1, vw))));

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  var rafId = 0;
  var running = false;
  var contextLost = false;
  var startTs = performance.now();

  function drawFrame(now) {
    if (contextLost || !program) return;
    var tSec = (now - startTs) * 0.001;
    smoothScroll += (targetScroll - smoothScroll) * 0.09;
    smoothPx += (targetPx - smoothPx) * 0.07;
    smoothPy += (targetPy - smoothPy) * 0.07;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, tSec);
    gl.uniform1f(uScroll, smoothScroll);
    gl.uniform2f(uPointer, smoothPx, smoothPy);
    gl.uniform1f(uIntensity, intensity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    if (!running || contextLost) return;
    drawFrame(now);
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (reducedMotion || contextLost || document.hidden || running) return;
    running = true;
    rafId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  document.body.insertBefore(canvas, document.body.firstChild);
  document.documentElement.classList.add('tp-webgl-active');
  resize();
  drawFrame(performance.now());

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
      targetPx = Math.max(0, Math.min(1, ev.clientX / vw));
      targetPy = 1.0 - Math.max(0, Math.min(1, ev.clientY / vh));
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

  startLoop();
})();

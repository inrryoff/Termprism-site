(function () {
  'use strict';

  if (document.getElementById('tp-webgl-bg')) return;

  var reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var saveData = !!(conn && conn.saveData);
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
      powerPreference: 'low-power'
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
    '  float t = uTime * 0.22;',
    '  float sc = uScroll * 0.00045;',
    '',
    '  // Distorção prismática suave (sem loops nem texturas)',
    '  float w1 = sin(p.x * 2.15 + t * 1.1 + sc * 2.2) * 0.24',
    '           + cos(p.y * 2.6 - t * 0.75) * 0.14;',
    '  float w2 = cos(p.x * 1.65 - t * 0.85 - sc * 1.6) * 0.22',
    '           + sin(p.y * 2.0 + t * 0.9) * 0.12;',
    '',
    '  vec2 cEmerald = vec2(-0.42 * aspect + sin(t * 0.6) * 0.14, 0.34 + w1 * 0.45);',
    '  vec2 cCyan    = vec2( 0.44 * aspect + cos(t * 0.5) * 0.16, 0.18 + w2 * 0.50);',
    '  vec2 cViolet  = vec2( sin(t * 0.38) * 0.22, -0.36 + w1 * 0.32 - sc * 0.20);',
    '',
    '  float gEmerald = exp(-dot(p - cEmerald, p - cEmerald) * 2.2);',
    '  float gCyan    = exp(-dot(p - cCyan,    p - cCyan)    * 2.5);',
    '  float gViolet  = exp(-dot(p - cViolet,  p - cViolet)  * 2.4);',
    '',
    '  // Faixa espectral sutil atravessando o fundo (assinatura do prisma)',
    '  float beam = exp(-pow((p.y + p.x * 0.38 + w1 * 0.35 - 0.05), 2.0) * 18.0);',
    '  vec3 prismBeam = mix(vec3(0.0, 0.898, 0.690), vec3(0.220, 0.741, 0.973), clamp(uv.x, 0.0, 1.0));',
    '  prismBeam = mix(prismBeam, vec3(0.545, 0.361, 0.965), smoothstep(0.45, 1.0, uv.x));',
    '',
    '  // Glow suave seguindo o cursor no desktop',
    '  vec2 mp = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);',
    '  float mGlow = exp(-dot(p - mp, p - mp) * 5.2) * 0.22;',
    '',
    '  vec3 base = vec3(0.031, 0.035, 0.051);',
    '  vec3 col = base;',
    '  col += vec3(0.000, 0.898, 0.690) * (gEmerald * 0.14 + mGlow * 0.42) * uIntensity;',
    '  col += vec3(0.220, 0.741, 0.973) * (gCyan    * 0.12 + mGlow * 0.38) * uIntensity;',
    '  col += vec3(0.545, 0.361, 0.965) * (gViolet  * 0.10) * uIntensity;',
    '  col += prismBeam * (beam * 0.055) * uIntensity;',
    '',
    '  // Vinheta sutil para foco no conteúdo + dither anti-banding',
    '  float vig = 1.0 - smoothstep(0.42, 1.28, length(p * vec2(0.85, 1.0)));',
    '  col *= mix(0.76, 1.0, vig);',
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
  var targetFrameMs = isMobile ? 33.3 : 16.6;
  var intensity = isSimPage ? 0.68 : 1.0;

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
    targetFrameMs = isMobile ? 33.3 : 16.6;

    var scale = isSimPage ? 0.25 : (isMobile ? 0.30 : 0.45);
    var maxW = isMobile ? 320 : 640;
    var cw = Math.max(160, Math.min(maxW, Math.round(vw * scale)));
    var ch = Math.max(120, Math.round(cw * (vh / Math.max(1, vw))));

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  var rafId = 0;
  var running = false;
  var contextLost = false;
  var lastDraw = 0;
  var startTs = performance.now();

  function drawFrame(now) {
    if (contextLost || !program) return;
    var tSec = (now - startTs) * 0.001;
    smoothScroll += (targetScroll - smoothScroll) * 0.08;
    smoothPx += (targetPx - smoothPx) * 0.06;
    smoothPy += (targetPy - smoothPy) * 0.06;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, tSec);
    gl.uniform1f(uScroll, smoothScroll);
    gl.uniform2f(uPointer, smoothPx, smoothPy);
    gl.uniform1f(uIntensity, intensity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    if (!running || contextLost) return;
    if (now - lastDraw >= targetFrameMs) {
      lastDraw = now;
      drawFrame(now);
    }
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (reducedMotion || saveData || contextLost || document.hidden || running) return;
    running = true;
    lastDraw = 0;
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
      if (reducedMotion || saveData) drawFrame(performance.now());
    }, 140);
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

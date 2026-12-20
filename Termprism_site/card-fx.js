(function () {
  'use strict';

  var PRESETS = [
    // Épicas / Explosão (burst + shader WebGL dedicado)
    { key: 'hsr', group: 'epic', label: 'Explosão Astral (HSR)', shortLabel: 'HSR', accent: '#facc15', secondary: '#00e5b0', desc: 'Estrela de 4 pontas, anéis dourados e vórtice WebGL' },
    { key: 'sovereign', group: 'epic', label: 'Coroa Soberana', shortLabel: 'Soberana', accent: '#fde047', secondary: '#38bdf8', desc: 'Estrela dupla imperial com raios prismáticos WebGL' },
    { key: 'nova', group: 'epic', label: 'Supernova Solar', shortLabel: 'Nova', accent: '#fb923c', secondary: '#fb7185', desc: 'Clarão solar em cruz com plasma quente WebGL' },
    { key: 'void', group: 'epic', label: 'Fenda Quântica', shortLabel: 'Void', accent: '#c084fc', secondary: '#f472b6', desc: 'Portal hexagonal e vórtice dimensional WebGL' },
    { key: 'prism', group: 'epic', label: 'Prisma Espectral', shortLabel: 'Prism', accent: '#22d3ee', secondary: '#a78bfa', desc: 'Dispersão cromática em feixes WebGL estilo Termprism' },
    // Novos Shaders WebGL Exclusivos (bem distintos entre si)
    { key: 'vortex', group: 'webgl', label: 'Vórtice Nebular (WebGL)', shortLabel: 'Vórtice', accent: '#a78bfa', secondary: '#22d3ee', desc: 'Braços espirais logarítmicos girando com poeira estelar' },
    { key: 'prism-ray', group: 'webgl', label: 'Refração Espectral (WebGL)', shortLabel: 'Refração', accent: '#38bdf8', secondary: '#f472b6', desc: 'Feixes cromáticos dispersos em ângulos móveis' },
    { key: 'warp', group: 'webgl', label: 'Salto Hiperespacial (WebGL)', shortLabel: 'Warp', accent: '#67e8f9', secondary: '#818cf8', desc: 'Túnel radial de estrelas em velocidade de dobra' },
    { key: 'plasma', group: 'webgl', label: 'Plasma Líquido (WebGL)', shortLabel: 'Plasma', accent: '#00e5b0', secondary: '#38bdf8', desc: 'Ondas de interferência metálicas e iridescentes' },
    { key: 'hexgrid', group: 'webgl', label: 'Malha Hexagonal (WebGL)', shortLabel: 'HexGrid', accent: '#2dd4bf', secondary: '#fbbf24', desc: 'Colmeia luminosa com ondas de energia viajando' },
    { key: 'cyber-rain', group: 'webgl', label: 'Tempestade Neon (WebGL)', shortLabel: 'Chuva', accent: '#4ade80', secondary: '#22d3ee', desc: 'Rastros verticais de fósforo e pulso scanline' },
    { key: 'laser-grid', group: 'webgl', label: 'Horizonte Synthwave (WebGL)', shortLabel: 'Synthwave', accent: '#f472b6', secondary: '#38bdf8', desc: 'Grade em perspectiva e horizonte solar retrô' },
    { key: 'caustics', group: 'webgl', label: 'Cáusticas Abissais (WebGL)', shortLabel: 'Cáusticas', accent: '#38bdf8', secondary: '#00e5b0', desc: 'Rede luminosa de refração subaquática em movimento' },
    // Atmosféricas / Tech (também ganham camada WebGL sutil e única)
    { key: 'aurora', group: 'ambient', label: 'Aurora Boreal', shortLabel: 'Aurora', accent: '#2dd4bf', secondary: '#818cf8', desc: 'Ondas luminosas suaves em esmeralda, ciano e índigo' },
    { key: 'matrix', group: 'ambient', label: 'Chuva Matrix', shortLabel: 'Matrix', accent: '#4ade80', secondary: '#059669', desc: 'Feixes verticais de código em cascata contínua' },
    { key: 'pulse', group: 'ambient', label: 'Pulso Cibernético', shortLabel: 'Pulso', accent: '#38bdf8', secondary: '#00e5b0', desc: 'Anéis de radar concêntricos respirando no fundo' },
    { key: 'circuit', group: 'ambient', label: 'Circuito Neon', shortLabel: 'Circuito', accent: '#22d3ee', secondary: '#c084fc', desc: 'Trilhas diagonais e nós de energia em pulso' },
    { key: 'ember', group: 'ambient', label: 'Brasa Calma', shortLabel: 'Brasa', accent: '#fbbf24', secondary: '#fb7185', desc: 'Faíscas quentes subindo suavemente no card' },
    // Limpa
    { key: 'none', group: 'clean', label: 'Brilho Clássico', shortLabel: 'Clássico', accent: '#5eead4', secondary: '#334155', desc: 'Apenas o brilho diagonal suave ou estático' }
  ];

  var SEAL_ANIMS = [
    { key: 'auto', label: 'Padrão do selo' },
    { key: 'float', label: 'Flutuar suave' },
    { key: 'spin', label: 'Girar devagar' },
    { key: 'pulse', label: 'Pulsar ritmo' },
    { key: 'glow', label: 'Brilho estelar' },
    { key: 'static', label: 'Estático (sem animação)' }
  ];

  // Patrocínio permanece acoplado ao tier/selo
  var SPONSOR_TIER_FX = {
    legend: 'sovereign',
    founder: 'nova',
    guardian: 'prism-ray',
    builder: 'hexgrid',
    booster: 'warp',
    spark: 'caustics',
    supporter: 'none'
  };

  var VALID_KEYS = PRESETS.map(function (p) { return p.key; });
  var VALID_SEAL_ANIMS = SEAL_ANIMS.map(function (s) { return s.key; });

  function isEligibleBadge(badge) {
    return typeof badge === 'string' && badge.trim().length > 0;
  }

  function defaultFxForBadge(badge) {
    var b = typeof badge === 'string' ? badge.trim().toLowerCase() : '';
    if (b === 'owner') return 'hsr';
    if (b === 'maintainer') return 'prism-ray';
    if (b === 'code' || b === 'dev') return 'hexgrid';
    if (b === 'reviewer') return 'caustics';
    if (b === 'tester') return 'cyber-rain';
    if (b === 'docs') return 'aurora';
    if (b === 'design' || b === 'ui' || b === 'ux') return 'plasma';
    return 'none';
  }

  function normalizeFx(raw, badge) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_KEYS.indexOf(clean) >= 0) return clean;
    }
    return defaultFxForBadge(badge);
  }

  function normalizeSealAnim(raw) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_SEAL_ANIMS.indexOf(clean) >= 0) return clean;
    }
    return 'auto';
  }

  function getSponsorTierFx(rank) {
    if (typeof rank === 'string' && SPONSOR_TIER_FX[rank]) {
      return SPONSOR_TIER_FX[rank];
    }
    return 'none';
  }

  function resolveEffectiveFx(item, seal) {
    var rank = seal && seal.rank ? seal.rank : '';
    if (item && item.isSponsor && !item.isContributor) {
      return getSponsorTierFx(rank);
    }
    var hasExplicitContribFx = item && typeof item.cardFx === 'string' && VALID_KEYS.indexOf(item.cardFx.trim().toLowerCase()) >= 0;
    if (hasExplicitContribFx) {
      var chosen = item.cardFx.trim().toLowerCase();
      if (item.isSponsor && chosen === 'none') {
        return getSponsorTierFx(rank);
      }
      return chosen;
    }
    if (item && item.isSponsor) {
      return getSponsorTierFx(rank);
    }
    return defaultFxForBadge(item && item.devBadge ? item.devBadge : rank);
  }

  function getPreset(key) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].key === key) return PRESETS[i];
    }
    return PRESETS[PRESETS.length - 1];
  }

  function isBurstFx(fxKey) {
    return fxKey === 'hsr' || fxKey === 'sovereign' || fxKey === 'nova' || fxKey === 'void' || fxKey === 'prism';
  }

  function isWebglOnlyFx(fxKey) {
    return fxKey === 'vortex' || fxKey === 'prism-ray' || fxKey === 'warp' ||
      fxKey === 'plasma' || fxKey === 'hexgrid' || fxKey === 'cyber-rain' ||
      fxKey === 'laser-grid' || fxKey === 'caustics';
  }

  function hexToRgbNorm(hex) {
    var h = (hex || '#00e5b0').replace('#', '');
    if (h.length !== 6) return [0.0, 0.9, 0.69];
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255
    ];
  }

  // Mapa preset -> modo numérico do shader GLSL (0..9)
  var SHADER_MODE_MAP = {
    'vortex': 0,
    'hsr': 0,
    'void': 0,
    'prism-ray': 1,
    'prism': 1,
    'sovereign': 1,
    'warp': 2,
    'plasma': 3,
    'nova': 3,
    'aurora': 3,
    'hexgrid': 4,
    'circuit': 4,
    'cyber-rain': 5,
    'matrix': 5,
    'laser-grid': 6,
    'caustics': 7,
    'pulse': 8,
    'ember': 9
  };

  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_err) {
      return false;
    }
  }

  // ── Shared Single-Context WebGL Card Shader Engine (zero context-limit / zero OOM) ──
  var glState = {
    initialized: false,
    ok: false,
    canvas: null,
    gl: null,
    program: null,
    uRes: null,
    uTime: null,
    uMode: null,
    uColA: null,
    uColB: null,
    uSeed: null,
    rafId: 0,
    running: false,
    lastDrawTs: 0,
    contextLost: false,
    cards: []
  };

  var GL_W = 160;
  var GL_H = 104;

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
    'uniform float uMode;',
    'uniform vec3 uColA;',
    'uniform vec3 uColB;',
    'uniform float uSeed;',
    '',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);',
    '}',
    '',
    'float noise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i);',
    '  float b = hash(i + vec2(1.0, 0.0));',
    '  float c = hash(i + vec2(0.0, 1.0));',
    '  float d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',
    '',
    'float hexDist(vec2 p) {',
    '  p = abs(p);',
    '  return max(dot(p, normalize(vec2(1.0, 1.732))), p.x);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));',
    '  float asp = uRes.x / max(1.0, uRes.y);',
    '  vec2 p = (uv - 0.5) * vec2(asp, 1.0);',
    '  float t = uTime + uSeed * 7.31;',
    '  vec3 base = vec3(0.025, 0.036, 0.056);',
    '  vec3 col = base;',
    '  int mode = int(uMode + 0.5);',
    '',
    '  if (mode == 0) {',
    '    // Vórtice Nebular: espiral logarítmica + poeira estelar',
    '    float r = length(p) + 0.001;',
    '    float a = atan(p.y, p.x);',
    '    float arm = sin(a * 3.0 - log(r) * 5.2 + t * 0.9);',
    '    float swirl = smoothstep(-0.35, 0.95, arm) * exp(-r * 2.1);',
    '    float core = exp(-r * 7.5);',
    '    vec2 sg = floor(uv * vec2(26.0, 18.0));',
    '    float st = step(0.985, hash(sg + floor(t * 0.5))) * 0.65;',
    '    col += mix(uColB, uColA, clamp(r * 1.4, 0.0, 1.0)) * swirl * 0.52;',
    '    col += uColA * core * 0.45 + mix(uColA, uColB, 0.5) * st * 0.35;',
    '  } else if (mode == 1) {',
    '    // Refração Espectral: feixes cromáticos rotativos estilo prisma',
    '    float a = atan(p.y, p.x) + t * 0.38;',
    '    float r = length(p);',
    '    float beamR = pow(max(0.0, cos(a * 4.0 + 0.0)), 6.0);',
    '    float beamG = pow(max(0.0, cos(a * 4.0 + 0.35)), 6.0);',
    '    float beamB = pow(max(0.0, cos(a * 4.0 + 0.70)), 6.0);',
    '    float fade = smoothstep(0.95, 0.08, r);',
    '    vec3 spec = vec3(beamR, beamG, beamB) * fade * 0.42;',
    '    col += spec * mix(uColA, uColB, 0.5 + 0.5 * sin(a * 2.0 - t));',
    '    col += uColA * exp(-r * 6.0) * 0.28;',
    '  } else if (mode == 2) {',
    '    // Salto Hiperespacial: túnel radial em velocidade de dobra',
    '    float r = length(p) + 0.04;',
    '    float a = atan(p.y, p.x);',
    '    float seg = floor((a + 3.14159) * 10.0);',
    '    float sp = 0.65 + hash(vec2(seg, 1.7)) * 1.6;',
    '    float streak = fract(0.28 / r - t * sp * 0.45 + hash(vec2(seg, 9.2)));',
    '    float glow = smoothstep(0.84, 0.99, streak) * smoothstep(0.05, 0.35, r) * (1.0 - smoothstep(0.65, 1.0, r));',
    '    float band = 0.5 + 0.5 * sin(seg * 1.3 + t);',
    '    col += mix(uColA, uColB, band) * glow * 0.72;',
    '    col += uColB * exp(-r * 5.0) * 0.16;',
    '  } else if (mode == 3) {',
    '    // Plasma Líquido: interferência orgânica iridescente',
    '    vec2 q = p * 3.4;',
    '    float v = sin(q.x + t * 0.85) + sin(q.y - t * 0.65);',
    '    v += sin((q.x + q.y) * 0.75 + t * 0.55);',
    '    v += sin(length(q + vec2(sin(t * 0.4), cos(t * 0.35))) * 1.4 - t);',
    '    float k = 0.5 + 0.5 * sin(v * 1.25);',
    '    float ridge = pow(abs(sin(v * 1.7)), 4.0);',
    '    col += mix(uColB, uColA, k) * (0.20 + ridge * 0.30);',
    '  } else if (mode == 4) {',
    '    // Malha Hexagonal: colmeia luminosa com ondas viajando',
    '    vec2 g = p * 7.2;',
    '    vec2 r = vec2(1.0, 1.732);',
    '    vec2 h = r * 0.5;',
    '    vec2 a = mod(g, r) - h;',
    '    vec2 b = mod(g - h, r) - h;',
    '    vec2 gv = length(a) < length(b) ? a : b;',
    '    vec2 id = g - gv;',
    '    float edge = smoothstep(0.41, 0.49, hexDist(gv));',
    '    float wave = 0.5 + 0.5 * sin(length(id) * 0.65 - t * 1.7 + uSeed * 4.0);',
    '    float pulse = pow(wave, 3.0);',
    '    col += mix(uColB, uColA, wave) * edge * (0.14 + pulse * 0.56);',
    '    col += uColA * (1.0 - edge) * pulse * 0.08;',
    '  } else if (mode == 5) {',
    '    // Tempestade Neon: rastros verticais de fósforo + scanline CRT',
    '    float cols = 22.0;',
    '    float cid = floor(uv.x * cols);',
    '    float fx = abs(fract(uv.x * cols) - 0.5);',
    '    float spd = 0.45 + hash(vec2(cid, 3.1)) * 0.9;',
    '    float off = hash(vec2(cid, 8.7)) * 10.0;',
    '    float drop = fract(uv.y + t * spd + off);',
    '    float trail = smoothstep(0.0, 0.85, drop) * smoothstep(1.0, 0.93, drop) * smoothstep(0.32, 0.04, fx);',
    '    float head = smoothstep(0.91, 0.985, drop) * smoothstep(0.28, 0.03, fx);',
    '    float scan = 0.88 + 0.12 * sin(uv.y * 90.0);',
    '    col += (mix(uColB, uColA, hash(vec2(cid, 5.2))) * trail * 0.45 + uColA * head * 0.65) * scan;',
    '  } else if (mode == 6) {',
    '    // Horizonte Synthwave: grade em perspectiva + sol em scanlines',
    '    float horizon = 0.44;',
    '    if (uv.y < horizon) {',
    '      float dy = max(0.018, horizon - uv.y);',
    '      float gx = abs(fract((uv.x - 0.5) / dy * 0.52) - 0.5);',
    '      float gz = abs(fract(0.18 / dy + t * 0.85) - 0.5);',
    '      float line = max(smoothstep(0.45, 0.5, gx), smoothstep(0.44, 0.5, gz));',
    '      float fade = smoothstep(0.02, 0.45, dy);',
    '      col += mix(uColA, uColB, fade) * line * (0.25 + (1.0 - fade) * 0.55);',
    '    } else {',
    '      vec2 sp = vec2((uv.x - 0.5) * asp, uv.y - horizon - 0.14);',
    '      float sd = length(sp);',
    '      float sun = smoothstep(0.23, 0.21, sd) * step(0.25, fract(uv.y * 22.0 + t * 0.35));',
    '      col += mix(uColB, uColA, smoothstep(-0.2, 0.2, sp.y)) * sun * 0.52;',
    '      col += uColA * exp(-sd * 4.5) * 0.26;',
    '    }',
    '    col += uColA * exp(-abs(uv.y - horizon) * 38.0) * 0.38;',
    '  } else if (mode == 7) {',
    '    // Cáusticas Abissais: rede luminosa refratada',
    '    vec2 cp = p * 3.8;',
    '    float n1 = noise(cp + vec2(t * 0.35, -t * 0.25));',
    '    float n2 = noise(cp * 1.45 - vec2(t * 0.28, t * 0.32) + n1 * 1.8);',
    '    float cLine = pow(max(0.0, 1.0 - abs(n2 - 0.5) * 3.8), 3.0);',
    '    float glow = 0.25 + 0.75 * smoothstep(0.0, 1.0, uv.y);',
    '    col += mix(uColB, uColA, cLine) * cLine * 0.62 * glow;',
    '    col += uColB * n1 * 0.14;',
    '  } else if (mode == 8) {',
    '    // Pulso Cibernético: anéis de radar concêntricos',
    '    float r = length(p);',
    '    float ring = sin(r * 22.0 - t * 2.8);',
    '    float line = smoothstep(0.65, 0.96, ring) * exp(-r * 1.5);',
    '    float a = atan(p.y, p.x);',
    '    float sweep = pow(max(0.0, cos(a + t * 1.25)), 12.0) * exp(-r * 1.2);',
    '    col += uColA * line * 0.44 + uColB * sweep * 0.42;',
    '  } else {',
    '    // Brasa Calma: partículas quentes subindo suavemente',
    '    vec2 ep = uv * vec2(10.0, 6.0);',
    '    vec2 id = floor(ep);',
    '    float spd = 0.35 + hash(id) * 0.65;',
    '    float y = fract(uv.y - t * spd * 0.32 + hash(id + 2.3));',
    '    float x = uv.x + sin(t * 1.1 + hash(id + 4.1) * 6.28) * 0.04;',
    '    vec2 d = vec2(fract(x * 10.0) - 0.5, fract(y * 6.0) - 0.5);',
    '    float spark = exp(-dot(d, d) * 14.0) * smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.15, uv.y);',
    '    col += mix(uColB, uColA, hash(id + 9.0)) * spark * 0.55;',
    '    col += uColA * exp(-uv.y * 3.4) * 0.16;',
    '  }',
    '',
    '  // Vinheta suave nas bordas para manter o texto sempre legível',
    '  float vig = smoothstep(1.05, 0.22, length(p * vec2(0.85, 1.05)));',
    '  col = mix(base, col, 0.55 + 0.45 * vig);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function initSharedGl() {
    if (glState.initialized) return glState.ok;
    glState.initialized = true;
    var canvas = document.createElement('canvas');
    canvas.width = GL_W;
    canvas.height = GL_H;
    var gl = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: 'default'
      }) || canvas.getContext('experimental-webgl');
    } catch (_err) {
      gl = null;
    }
    if (!gl) return false;

    var vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return false;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.useProgram(prog);
    gl.viewport(0, 0, GL_W, GL_H);

    glState.canvas = canvas;
    glState.gl = gl;
    glState.program = prog;
    glState.uRes = gl.getUniformLocation(prog, 'uRes');
    glState.uTime = gl.getUniformLocation(prog, 'uTime');
    glState.uMode = gl.getUniformLocation(prog, 'uMode');
    glState.uColA = gl.getUniformLocation(prog, 'uColA');
    glState.uColB = gl.getUniformLocation(prog, 'uColB');
    glState.uSeed = gl.getUniformLocation(prog, 'uSeed');
    glState.ok = true;

    canvas.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault();
      glState.contextLost = true;
      glState.running = false;
      if (glState.rafId) {
        window.cancelAnimationFrame(glState.rafId);
        glState.rafId = 0;
      }
    });
    canvas.addEventListener('webglcontextrestored', function () {
      glState.contextLost = false;
      glState.initialized = false;
      if (initSharedGl()) ensureLoop();
    });

    return true;
  }

  function hashSeed(str) {
    var h = 0;
    var s = String(str || '');
    for (var i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h % 97) / 97;
  }

  function drawCardEntry(entry, tSec) {
    if (!glState.ok || glState.contextLost || !entry.canvas.isConnected) return;
    if (entry.card.classList.contains('tp-card-offscreen')) return;
    var gl = glState.gl;
    gl.uniform2f(glState.uRes, GL_W, GL_H);
    gl.uniform1f(glState.uTime, tSec);
    gl.uniform1f(glState.uMode, entry.mode);
    gl.uniform3f(glState.uColA, entry.colA[0], entry.colA[1], entry.colA[2]);
    gl.uniform3f(glState.uColB, entry.colB[0], entry.colB[1], entry.colB[2]);
    gl.uniform1f(glState.uSeed, entry.seed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    try {
      entry.ctx.drawImage(glState.canvas, 0, 0, entry.canvas.width, entry.canvas.height);
    } catch (_err) {
      // ignora erro transitório se canvas foi desconectado
    }
  }

  function pruneDisconnectedCards() {
    glState.cards = glState.cards.filter(function (entry) {
      return entry && entry.canvas && entry.canvas.isConnected && entry.card && entry.card.isConnected;
    });
  }

  var isCoarse = false;
  try {
    isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  } catch (_err) {
    isCoarse = false;
  }
  var FRAME_INTERVAL = isCoarse ? 60 : 42;
  var rrCursor = 0;
  var loopAllowed = false;

  function renderLoop(now) {
    if (!glState.running || glState.contextLost || document.hidden) {
      glState.running = false;
      glState.rafId = 0;
      return;
    }
    if (now - glState.lastDrawTs >= FRAME_INTERVAL) {
      glState.lastDrawTs = now;
      pruneDisconnectedCards();
      if (!glState.cards.length) {
        glState.running = false;
        glState.rafId = 0;
        return;
      }
      var tSec = now * 0.001;
      var len = glState.cards.length;
      for (var tries = 0; tries < len; tries++) {
        var idx = rrCursor % len;
        rrCursor = (idx + 1) % len;
        var entry = glState.cards[idx];
        if (entry && entry.canvas.isConnected && !entry.card.classList.contains('tp-card-offscreen')) {
          drawCardEntry(entry, tSec);
          break;
        }
      }
    }
    glState.rafId = window.requestAnimationFrame(renderLoop);
  }

  function ensureLoop() {
    if (!loopAllowed || prefersReducedMotion() || document.hidden || glState.running || !glState.ok || glState.contextLost) return;
    if (!glState.cards.length) return;
    glState.running = true;
    glState.rafId = window.requestAnimationFrame(renderLoop);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      glState.running = false;
      if (glState.rafId) {
        window.cancelAnimationFrame(glState.rafId);
        glState.rafId = 0;
      }
    } else {
      ensureLoop();
    }
  });

  function unregisterCardWebgl(card) {
    glState.cards = glState.cards.filter(function (entry) {
      return entry.card !== card;
    });
  }

  function mountCardWebgl(card, container, fxKey) {
    if (typeof SHADER_MODE_MAP[fxKey] !== 'number') return false;
    if (!initSharedGl()) return false;
    var preset = getPreset(fxKey);
    var cv = document.createElement('canvas');
    cv.className = 'tp-fx-webgl-canvas';
    cv.width = GL_W;
    cv.height = GL_H;
    cv.setAttribute('aria-hidden', 'true');
    var ctx = cv.getContext('2d');
    if (!ctx) return false;
    container.appendChild(cv);

    var entry = {
      card: card,
      canvas: cv,
      ctx: ctx,
      mode: SHADER_MODE_MAP[fxKey],
      colA: hexToRgbNorm(preset.accent),
      colB: hexToRgbNorm(preset.secondary),
      seed: hashSeed((card.getAttribute('data-login') || card.textContent || fxKey))
    };
    unregisterCardWebgl(card);
    glState.cards.push(entry);

    // Desenha frame inicial de forma ociosa (evita travar load inicial)
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(function () {
        drawCardEntry(entry, (window.performance ? performance.now() : Date.now()) * 0.001);
        ensureLoop();
      }, { timeout: 600 });
    } else {
      window.setTimeout(function () {
        drawCardEntry(entry, (window.performance ? performance.now() : Date.now()) * 0.001);
        ensureLoop();
      }, 120);
    }
    return true;
  }

  // ── SVG Burst Overlays (para presets épicos) ──
  function buildSvgForPreset(fxKey) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('class', 'tp-owner-star-svg');
    svg.setAttribute('focusable', 'false');

    if (fxKey === 'sovereign') {
      var outerRays = document.createElementNS(ns, 'path');
      outerRays.setAttribute('d', 'M60 2 C64 38 82 56 118 60 C82 64 64 82 60 118 C56 82 38 64 2 60 C38 56 56 38 60 2 Z');
      outerRays.setAttribute('class', 'tp-owner-star-outer');
      var diagStar = document.createElementNS(ns, 'path');
      diagStar.setAttribute('d', 'M22 22 C49 44 71 44 98 22 C76 49 76 71 98 98 C71 76 49 76 22 98 C44 71 44 49 22 22 Z');
      diagStar.setAttribute('class', 'tp-owner-star-diag');
      var innerSov = document.createElementNS(ns, 'path');
      innerSov.setAttribute('d', 'M60 26 C63 46 74 57 94 60 C74 63 63 74 60 94 C57 74 46 63 26 60 C46 57 57 46 60 26 Z');
      innerSov.setAttribute('class', 'tp-owner-star-inner');
      var coreSov = document.createElementNS(ns, 'circle');
      coreSov.setAttribute('cx', '60'); coreSov.setAttribute('cy', '60'); coreSov.setAttribute('r', '6.5');
      coreSov.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(outerRays); svg.appendChild(diagStar); svg.appendChild(innerSov); svg.appendChild(coreSov);
      return svg;
    }

    if (fxKey === 'nova') {
      var corona = document.createElementNS(ns, 'path');
      corona.setAttribute('d', 'M60 2 L67 45 L108 18 L75 53 L118 60 L75 67 L108 102 L67 75 L60 118 L53 75 L12 102 L45 67 L2 60 L45 53 L12 18 L53 45 Z');
      corona.setAttribute('class', 'tp-owner-star-outer');
      var innerNova = document.createElementNS(ns, 'path');
      innerNova.setAttribute('d', 'M60 24 L65 50 L96 60 L65 70 L60 96 L55 70 L24 60 L55 50 Z');
      innerNova.setAttribute('class', 'tp-owner-star-inner');
      var dotNova = document.createElementNS(ns, 'circle');
      dotNova.setAttribute('cx', '60'); dotNova.setAttribute('cy', '60'); dotNova.setAttribute('r', '7');
      dotNova.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(corona); svg.appendChild(innerNova); svg.appendChild(dotNova);
      return svg;
    }

    if (fxKey === 'void') {
      var hexOuter = document.createElementNS(ns, 'polygon');
      hexOuter.setAttribute('points', '60,6 106,33 106,87 60,114 14,87 14,33');
      hexOuter.setAttribute('class', 'tp-owner-star-outer tp-void-poly');
      var hexInner = document.createElementNS(ns, 'polygon');
      hexInner.setAttribute('points', '60,24 91,60 60,96 29,60');
      hexInner.setAttribute('class', 'tp-owner-star-inner');
      var coreVoid = document.createElementNS(ns, 'circle');
      coreVoid.setAttribute('cx', '60'); coreVoid.setAttribute('cy', '60'); coreVoid.setAttribute('r', '6');
      coreVoid.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(hexOuter); svg.appendChild(hexInner); svg.appendChild(coreVoid);
      return svg;
    }

    if (fxKey === 'prism') {
      var triOuter = document.createElementNS(ns, 'polygon');
      triOuter.setAttribute('points', '60,8 110,92 10,92');
      triOuter.setAttribute('class', 'tp-owner-star-outer tp-prism-poly');
      var diamond = document.createElementNS(ns, 'polygon');
      diamond.setAttribute('points', '60,22 92,60 60,98 28,60');
      diamond.setAttribute('class', 'tp-owner-star-inner');
      var corePrism = document.createElementNS(ns, 'circle');
      corePrism.setAttribute('cx', '60'); corePrism.setAttribute('cy', '60'); corePrism.setAttribute('r', '5.5');
      corePrism.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(triOuter); svg.appendChild(diamond); svg.appendChild(corePrism);
      return svg;
    }

    var outerStar = document.createElementNS(ns, 'path');
    outerStar.setAttribute('d', 'M60 4 C64 40 80 56 116 60 C80 64 64 80 60 116 C56 80 40 64 4 60 C40 56 56 40 60 4 Z');
    outerStar.setAttribute('class', 'tp-owner-star-outer');
    var innerStar = document.createElementNS(ns, 'path');
    innerStar.setAttribute('d', 'M60 28 C62.5 47 73 57.5 92 60 C73 62.5 62.5 73 60 92 C57.5 73 47 62.5 28 60 C47 57.5 57.5 47 60 28 Z');
    innerStar.setAttribute('class', 'tp-owner-star-inner');
    var coreDot = document.createElementNS(ns, 'circle');
    coreDot.setAttribute('cx', '60'); coreDot.setAttribute('cy', '60'); coreDot.setAttribute('r', '5');
    coreDot.setAttribute('class', 'tp-owner-star-core');
    svg.appendChild(outerStar); svg.appendChild(innerStar); svg.appendChild(coreDot);
    return svg;
  }

  function buildFxElement(fxKey, card) {
    if (!fxKey || fxKey === 'none') return null;
    var fx = el('span', 'tp-owner-fx tp-fx-layer-' + fxKey);
    fx.setAttribute('aria-hidden', 'true');

    // Monta shader WebGL compartilhado (um único contexto GL para todos os cards)
    var hasWebgl = card ? mountCardWebgl(card, fx, fxKey) : false;

    if (isWebglOnlyFx(fxKey)) {
      if (!hasWebgl) {
        fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-a'));
        fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-b'));
      }
      return fx;
    }

    if (fxKey === 'aurora') {
      if (!hasWebgl) {
        fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-a'));
        fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-b'));
        for (var m = 1; m <= 5; m++) fx.appendChild(el('i', 'tp-fx-mote tp-mote-' + m));
      }
      return fx;
    }

    if (fxKey === 'matrix') {
      if (!hasWebgl) {
        for (var s = 1; s <= 7; s++) fx.appendChild(el('i', 'tp-fx-stream tp-stream-' + s));
      }
      return fx;
    }

    if (fxKey === 'pulse') {
      if (!hasWebgl) {
        fx.appendChild(el('span', 'tp-fx-radar-sweep'));
        for (var p = 1; p <= 3; p++) fx.appendChild(el('span', 'tp-fx-radar-ring tp-radar-' + p));
      }
      return fx;
    }

    if (fxKey === 'circuit') {
      if (!hasWebgl) {
        fx.appendChild(el('span', 'tp-fx-circuit-grid'));
        for (var c = 1; c <= 4; c++) fx.appendChild(el('i', 'tp-fx-circuit-pulse tp-circuit-' + c));
      }
      return fx;
    }

    if (fxKey === 'ember') {
      if (!hasWebgl) {
        fx.appendChild(el('span', 'tp-fx-ember-glow'));
        for (var e = 1; e <= 7; e++) fx.appendChild(el('i', 'tp-fx-ember-dot tp-ember-' + e));
      }
      return fx;
    }

    // Explosões épicas (hsr, sovereign, nova, void, prism): camada WebGL + burst SVG no hover/clique
    if (!hasWebgl) {
      fx.appendChild(el('span', 'tp-owner-nebula'));
    }
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-a'));
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-b'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-a'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-b'));
    var burst = el('span', 'tp-owner-burst');
    burst.appendChild(buildSvgForPreset(fxKey));
    fx.appendChild(burst);
    var sparks = el('span', 'tp-owner-sparks');
    for (var i = 1; i <= 8; i++) {
      sparks.appendChild(el('i', 'tp-owner-spark tp-spark-' + i));
    }
    fx.appendChild(sparks);
    return fx;
  }

  function replayBurst(card) {
    if (!card || prefersReducedMotion()) return;
    var fx = card.getAttribute('data-fx') || '';
    if (!fx || fx === 'none' || !isBurstFx(fx)) return;
    card.classList.remove('is-bursting');
    void card.offsetWidth;
    card.classList.add('is-bursting');
    if (card._tpBurstTimer) window.clearTimeout(card._tpBurstTimer);
    card._tpBurstTimer = window.setTimeout(function () {
      card.classList.remove('is-bursting');
      card._tpBurstTimer = null;
    }, 1300);
  }

  function applyCardFx(card, fxKey) {
    if (!card) return;
    var existing = card.querySelector('.tp-owner-fx');
    if (existing) existing.remove();
    unregisterCardWebgl(card);
    var clean = VALID_KEYS.indexOf(fxKey) >= 0 ? fxKey : 'none';
    if (clean === 'none') {
      card.removeAttribute('data-fx');
      card.classList.remove('is-bursting');
      return;
    }
    card.setAttribute('data-fx', clean);
    var fxEl = buildFxElement(clean, card);
    if (fxEl) {
      if (card.firstChild) card.insertBefore(fxEl, card.firstChild);
      else card.appendChild(fxEl);
    }
    if (!card._tpFxBound && isBurstFx(clean)) {
      card._tpFxBound = true;
      var lastTriggerAt = 0;
      function trigger() {
        var now = Date.now();
        if (now - lastTriggerAt < 550) return;
        lastTriggerAt = now;
        replayBurst(card);
      }
      card.addEventListener('pointerenter', trigger);
      card.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('a')) return;
        trigger();
      });
    }
  }

  function applySealAnim(sealWrap, sealAnim) {
    if (!sealWrap) return;
    var clean = normalizeSealAnim(sealAnim);
    if (clean === 'auto') {
      sealWrap.removeAttribute('data-seal-anim');
    } else {
      sealWrap.setAttribute('data-seal-anim', clean);
    }
  }

  // Pausa animações CSS e shaders WebGL dos cards fora da viewport
  function initSponsorCardVisibility() {
    if (typeof IntersectionObserver !== 'function') return;
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var card = entry.target;
        if (entry.isIntersecting) {
          card.classList.remove('tp-card-offscreen');
        } else {
          card.classList.add('tp-card-offscreen');
        }
      }
    }, { rootMargin: '140px 0px 140px 0px', threshold: 0.01 });

    function observeCards() {
      var cards = document.querySelectorAll('.sponsor-card');
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (c.dataset.tpVisBound === '1') continue;
        c.dataset.tpVisBound = '1';
        io.observe(c);
      }
    }

    var scheduled = false;
    function scheduleObserve() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(function () {
        scheduled = false;
        observeCards();
      });
    }

    observeCards();
    if (typeof MutationObserver === 'function' && document.body) {
      var mo = new MutationObserver(scheduleObserve);
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSponsorCardVisibility, { once: true });
  } else {
    initSponsorCardVisibility();
  }

  function allowCardLoop() {
    window.setTimeout(function () {
      loopAllowed = true;
      ensureLoop();
    }, 550);
  }
  if (document.readyState === 'complete') {
    allowCardLoop();
  } else {
    window.addEventListener('load', allowCardLoop, { once: true });
  }

  window.tpCardFx = {
    PRESETS: PRESETS,
    SEAL_ANIMS: SEAL_ANIMS,
    SPONSOR_TIER_FX: SPONSOR_TIER_FX,
    VALID_KEYS: VALID_KEYS,
    VALID_SEAL_ANIMS: VALID_SEAL_ANIMS,
    isEligibleBadge: isEligibleBadge,
    isBurstFx: isBurstFx,
    defaultFxForBadge: defaultFxForBadge,
    normalizeFx: normalizeFx,
    normalizeSealAnim: normalizeSealAnim,
    getSponsorTierFx: getSponsorTierFx,
    resolveEffectiveFx: resolveEffectiveFx,
    getPreset: getPreset,
    buildFxElement: buildFxElement,
    applyCardFx: applyCardFx,
    applySealAnim: applySealAnim,
    replayBurst: replayBurst
  };
})();

/* hero-gl.js — fundo WebGL do hero.
   Campo de ruído em movimento nas cores do clube, com linhas de corte de grama
   e uma onda que reage ao ponteiro. Falha em silêncio se não houver WebGL:
   o hero continua legível com a foto e o gradiente do CSS. */
(function () {
  'use strict';

  window.LECHero = { start: start, stop: stop, running: false };

  var gl, canvas, prog, raf = null, t0 = 0;
  var uTime, uRes, uMouse;
  var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

  var VERT = [
    'attribute vec2 p;',
    'void main(){ gl_Position = vec4(p, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'uniform float u_time;',
    'uniform vec2 u_res;',
    'uniform vec2 u_mouse;',

    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),',
    '             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);',
    '}',
    'float fbm(vec2 p){',
    '  float v = 0.0, a = 0.5;',
    '  for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.02; a *= 0.5; }',
    '  return v;',
    '}',

    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / u_res.xy;',
    '  vec2 st = uv; st.x *= u_res.x / u_res.y;',
    '  float t = u_time * 0.055;',

    /* ondulação base */
    '  vec2 q = vec2(fbm(st * 2.1 + t), fbm(st * 2.1 - t * 0.8 + 4.3));',
    '  float f = fbm(st * 2.6 + q * 1.6 + vec2(0.0, t * 0.6));',

    /* onda do ponteiro */
    '  vec2 m = u_mouse; m.x *= u_res.x / u_res.y;',
    '  float d = distance(st, m);',
    '  float ripple = sin(d * 16.0 - u_time * 1.6) * exp(-d * 3.4) * 0.16;',
    '  f += ripple;',

    /* cores do clube */
    '  vec3 night = vec3(0.004, 0.227, 0.251);',
    '  vec3 deep  = vec3(0.000, 0.106, 0.121);',
    '  vec3 green = vec3(0.165, 0.471, 0.196);',
    '  vec3 lime  = vec3(0.557, 0.745, 0.129);',
    '  vec3 col = mix(deep, night, smoothstep(0.15, 0.75, f));',
    '  col = mix(col, green, smoothstep(0.52, 0.95, f) * 0.72);',
    '  col = mix(col, lime, smoothstep(0.80, 1.05, f + ripple * 2.0) * 0.30);',

    /* listras de corte do gramado */
    '  float mow = sin(uv.x * 26.0 + f * 1.4) * 0.5 + 0.5;',
    '  col += mow * 0.016;',

    /* vinheta */
    '  float vig = smoothstep(1.25, 0.25, distance(uv, vec2(0.5)));',
    '  col *= 0.55 + vig * 0.65;',

    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
    return s;
  }

  function resize() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.25 : 1.75);
    var w = Math.round(canvas.clientWidth * dpr);
    var h = Math.round(canvas.clientHeight * dpr);
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
  }

  function frame(now) {
    if (!gl) return;
    resize();
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    gl.uniform1f(uTime, (now - t0) / 1000);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  }

  function onPointer(e) {
    if (!canvas) return;
    var r = canvas.getBoundingClientRect();
    mouse.tx = (e.clientX - r.left) / r.width;
    mouse.ty = 1 - (e.clientY - r.top) / r.height;
  }

  function start(el) {
    canvas = el || document.getElementById('heroGl');
    if (!canvas || raf) return false;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
        || canvas.getContext('experimental-webgl');
    } catch (err) { gl = null; }
    if (!gl) return false;

    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { gl = null; return false; }
    prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uTime = gl.getUniformLocation(prog, 'u_time');
    uRes = gl.getUniformLocation(prog, 'u_res');
    uMouse = gl.getUniformLocation(prog, 'u_mouse');

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('resize', resize);
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
    window.LECHero.running = true;
    return true;
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    window.removeEventListener('pointermove', onPointer);
    window.LECHero.running = false;
  }
})();

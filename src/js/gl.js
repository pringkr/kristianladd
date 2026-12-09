/**
 * A single full-frame WebGL plane that dissolves between project images.
 * set(p) takes a float position through the list: 2.4 means 40% of the way from project 3 to 4.
 * The dissolve front is noise-driven and carries a capiz-pearl sheen along its edge.
 * Returns null when WebGL is unavailable, so the caller can fall back to CSS.
 */
const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec2 uRes;
uniform vec2 uSizeA;
uniform vec2 uSizeB;
uniform float uMix;
uniform float uSeed;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
vec2 cover(vec2 uv, vec2 size) {
  float rs = uRes.x / uRes.y, ri = size.x / size.y;
  vec2 s = rs < ri ? vec2(rs / ri, 1.0) : vec2(1.0, ri / rs);
  return (uv - 0.5) * s + 0.5;
}

void main() {
  vec2 uv = vUv;
  float n = fbm(vec2(uv.x * uRes.x / uRes.y, uv.y) * 2.4 + uSeed);

  // A noisy front sweeping from the lower left to the upper right.
  float front = (uv.x * 0.4 + uv.y * 0.6) * 0.55 + n * 0.45;
  float w = 0.1;
  float m = smoothstep(front - w, front + w, uMix * (1.0 + 2.0 * w) - w);
  float edge = m * (1.0 - m) * 4.0;

  vec2 push = vec2(n - 0.5, n * 0.8 - 0.4) * 0.16;
  vec2 uvA = (uv - 0.5) * (1.0 - 0.07 * uMix) + 0.5 + push * m;
  vec2 uvB = (uv - 0.5) * (1.0 - 0.09 * (1.0 - uMix)) + 0.5 - push * (1.0 - m);

  vec3 a = texture2D(uA, cover(uvA, uSizeA)).rgb;
  vec3 b = texture2D(uB, cover(uvB, uSizeB)).rgb;
  vec3 col = mix(a, b, m);

  vec3 sheen = mix(mix(vec3(0.786, 0.828, 0.934), vec3(0.914, 0.922, 0.933), uv.x), vec3(0.843, 0.870, 0.934), n);
  col = mix(col, sheen, edge * 0.6);

  gl_FragColor = vec4(col, 1.0);
}`

export function createGL(canvas, urls) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null

  const shader = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram()
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
  } catch (e) {
    console.warn('[work] WebGL unavailable, using CSS fallback', e)
    return null
  }
  gl.useProgram(prog)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  const u = {}
  ;['uA', 'uB', 'uRes', 'uSizeA', 'uSizeB', 'uMix', 'uSeed'].forEach((k) => { u[k] = gl.getUniformLocation(prog, k) })
  gl.uniform1i(u.uA, 0)
  gl.uniform1i(u.uB, 1)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

  const textures = urls.map((url) => {
    const t = { tex: gl.createTexture(), w: 1, h: 1 }
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([30, 22, 18]))
    ;[[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v))
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    img.decode().then(() => {
      gl.bindTexture(gl.TEXTURE_2D, t.tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      t.w = img.naturalWidth; t.h = img.naturalHeight
      draw()
    }).catch(() => {})
    return t
  })

  let p = 0
  const n = textures.length
  function draw() {
    const a = Math.min(Math.floor(p), n - 1)
    const b = Math.min(a + 1, n - 1)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures[a].tex)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures[b].tex)
    gl.uniform2f(u.uSizeA, textures[a].w, textures[a].h)
    gl.uniform2f(u.uSizeB, textures[b].w, textures[b].h)
    gl.uniform1f(u.uMix, p - a)
    gl.uniform1f(u.uSeed, a * 3.17) // each handover gets its own noise pattern
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
    gl.uniform2f(u.uRes, w, h)
    draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  return {
    set(v) { if (v !== p) { p = v; draw() } },
    destroy() { ro.disconnect() },
  }
}

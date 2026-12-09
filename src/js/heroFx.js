import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { heroChars } from './hero.js'

/**
 * Liquid glass over the hero name. The name is redrawn into a WebGL texture so a lens
 * of water can follow the pointer across it; on touch screens a slow figure-eight over
 * the name stands in for the hand. The effect sleeps while the hero is off screen.
 */
export function heroFx() {
  const stage = document.querySelector('.hero__stage')
  // Pointer in stage pixels, eased toward its target every frame.
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
  const ptr = { x: innerWidth * 0.6, y: innerHeight * 0.4, tx: innerWidth * 0.6, ty: innerHeight * 0.4, vx: 0, vy: 0, on: false }
  if (fine) {
    stage.addEventListener('pointermove', (e) => { ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.on = true })
    stage.addEventListener('pointerleave', () => { ptr.on = false })
  }
  let awake = true
  ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top', onToggle: (s) => { awake = s.isActive } })

  // With no pointer, a slow figure-eight over the name stands in for the hand.
  const title = document.querySelector('.hero__title')
  let box = title.getBoundingClientRect()
  ScrollTrigger.addEventListener('refresh', () => { box = title.getBoundingClientRect() })

  const frame = glass(stage)
  gsap.ticker.add((time) => {
    if (!awake) return
    if (!ptr.on) {
      ptr.tx = box.left + box.width * (0.5 + 0.42 * Math.sin(time * 0.31))
      ptr.ty = box.top + box.height * (0.5 + 0.38 * Math.sin(time * 0.62 + 1.3))
    }
    const nx = ptr.x + (ptr.tx - ptr.x) * 0.09, ny = ptr.y + (ptr.ty - ptr.y) * 0.09
    ptr.vx = nx - ptr.x; ptr.vy = ny - ptr.y
    ptr.x = nx; ptr.y = ny
    frame(time, ptr)
  })
}

/* ── WebGL plumbing ── */
const VERT = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }'
function program(canvas, frag, names, opts) {
  const gl = canvas.getContext('webgl', { antialias: false, ...opts })
  if (!gl) return null
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram()
  try {
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog)
  } catch (e) { console.warn('[hero] WebGL unavailable', e); return null }
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  const u = {}; names.forEach((k) => { u[k] = gl.getUniformLocation(prog, k) })
  return { gl, u }
}
function fit(canvas, gl, scale) {
  const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
  return [w, h]
}

/* ── Liquid glass ─────────────────────────────────────────────
   The name is redrawn into a texture so a lens of water can pass over it:
   the letters magnify and ripple under the hand, split into cobalt at the rim,
   and the lens stretches in the direction it is moving. */
const GLASS = `precision highp float;
uniform sampler2D uText; uniform vec2 uRes; uniform vec2 uMouse; uniform vec2 uVel; uniform float uTime; uniform float uR;
float a(vec2 uv) { return texture2D(uText, uv).a; }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 d = (gl_FragCoord.xy - uMouse);
  // Stretch the lens along its motion so it reads as liquid, not a magnifier.
  vec2 v = uVel; float sp = length(v);
  vec2 dir = sp > 0.01 ? v / sp : vec2(1.0, 0.0);
  float along = dot(d, dir), across = dot(d, vec2(-dir.y, dir.x));
  float r = length(vec2(along / (1.0 + min(sp * 0.04, 0.8)), across));
  float lens = smoothstep(uR, 0.0, r);
  float rim = smoothstep(uR * 0.55, uR * 0.9, r) * smoothstep(uR * 1.05, uR * 0.85, r);
  vec2 push = -d / uRes * lens * 0.8 + d / uRes * sin(r * 0.06 - uTime * 3.0) * 0.012 * lens;
  float ca = 0.006 * rim + 0.0025 * lens;
  vec2 o = d / max(r, 1.0) * ca;
  float R = a(uv + push + o), G = a(uv + push), B = a(uv + push - o);
  vec3 pearl = vec3(0.914, 0.922, 0.933);
  vec3 col = vec3(R, G, B) * pearl;
  col = mix(col, vec3(0.29, 0.47, 1.0) * max(R, B), rim * 0.55 * (1.0 - G * 0.5));
  float alpha = max(max(R, G), B);
  gl_FragColor = vec4(col, alpha);
}`
function glass(stage) {
  const content = stage.querySelector('.hero__content')
  const title = document.querySelector('.hero__title')
  const chars = heroChars()
  const canvas = document.createElement('canvas')
  canvas.className = 'hero__glass'
  content.append(canvas)
  const ctx = program(canvas, GLASS, ['uText', 'uRes', 'uMouse', 'uVel', 'uTime', 'uR'], { alpha: true, premultipliedAlpha: false })
  if (!ctx) { canvas.remove(); return () => {} }
  const { gl, u } = ctx
  const DPR = Math.min(devicePixelRatio || 1, 2)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  ;[[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
    .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v))
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.uniform1i(u.uText, 0)

  // Paint each letter where the page laid it out, so the swap is invisible.
  const paper = document.createElement('canvas')
  const draw2d = paper.getContext('2d')
  function paint() {
    const box = content.getBoundingClientRect()
    paper.width = Math.round(box.width * DPR); paper.height = Math.round(box.height * DPR)
    const cs = getComputedStyle(title)
    const size = parseFloat(cs.fontSize)
    draw2d.setTransform(DPR, 0, 0, DPR, 0, 0)
    draw2d.clearRect(0, 0, box.width, box.height)
    draw2d.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`
    draw2d.fillStyle = '#fff'
    draw2d.textBaseline = 'alphabetic'
    const m = draw2d.measureText('Hg')
    const asc = m.fontBoundingBoxAscent ?? size * 0.95, desc = m.fontBoundingBoxDescent ?? size * 0.25
    chars.forEach((c) => {
      const r = c.getBoundingClientRect()
      // Inline-block letters: the glyph sits centred in the line box, baseline at ascent.
      const base = r.top - box.top + (r.height - (asc + desc)) / 2 + asc
      draw2d.fillText(c.textContent, r.left - box.left, base)
    })
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper)
  }
  paint()
  ScrollTrigger.addEventListener('refresh', paint)
  document.documentElement.classList.add('h-glass-on') // the DOM name goes transparent, still there for readers and selection
  const st = { r: 0 }
  gsap.to(st, { r: () => Math.min(innerWidth, innerHeight) * 0.2, duration: 1.6, ease: 'expo.out', delay: 0.2 })
  return (time, p) => {
    const box = content.getBoundingClientRect()
    const [w, h] = fit(canvas, gl, DPR)
    gl.uniform2f(u.uRes, w, h)
    gl.uniform2f(u.uMouse, (p.x - box.left) * DPR, h - (p.y - box.top) * DPR)
    gl.uniform2f(u.uVel, p.vx * DPR, -p.vy * DPR)
    gl.uniform1f(u.uTime, time)
    gl.uniform1f(u.uR, st.r * DPR)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}

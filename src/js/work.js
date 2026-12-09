import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { createGL } from './gl.js'

const vw = () => window.innerWidth
const vh = () => window.innerHeight

let gl // one context for the page's life, reused when matchMedia rebuilds the scene
let built = false

/** HUD markup and video elements are made once from the project list. */
function build(items) {
  const heading = document.querySelector('.work__heading')
  const index = document.querySelector('.work__index')
  const videos = document.querySelector('.work__videos')
  items.forEach((it, k) => {
    const name = it.querySelector('.work__name').textContent
    heading.insertAdjacentHTML('beforeend', `<h3>${name}</h3>`)
    index.insertAdjacentHTML('beforeend', `<li><span>${name}</span><span>${k + 1}</span></li>`)
    const v = document.createElement('video')
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' })
    if (it.dataset.video) v.dataset.src = it.dataset.video
    videos.append(v)
  })
  built = true
}

/**
 * One continuous sequence:
 *  1. a small frame opens to full screen
 *  2. the projects hand over through the WebGL dissolve; each one holds while its video plays
 *  3. the last project fades to the page colour with a slow push in, and contact rises out of the dark
 */
export function workScene({ small }) {
  const items = gsap.utils.toArray('.work__item')
  const n = items.length
  if (!built) build(items)
  if (gl === undefined) {
    gl = createGL(document.querySelector('.work__canvas'), items.map((it) => it.dataset.img))
    if (!gl) document.documentElement.classList.add('no-gl')
  }

  const titles = gsap.utils.toArray('.work__heading h3')
  const marks = gsap.utils.toArray('.work__index li')
  const videos = gsap.utils.toArray('.work__videos video')
  const splits = titles.map((t) => SplitText.create(t, { type: 'chars', charsClass: 'char', mask: 'chars' }))
  gsap.set(titles, { autoAlpha: 0 })

  const gut = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter')) || 20
  const cardIn = () => small
    ? `inset(${vh() * 0.42}px ${gut()}px ${vh() * 0.1}px ${gut()}px round 4px)`
    : `inset(${vh() * 0.4}px ${vw() * 0.3}px ${vh() * 0.08}px ${vw() * 0.3}px round 4px)`
  const full = 'inset(0px 0px 0px 0px round 0px)'

  const state = { p: 0 }
  let active = -1 // declared before the timeline: its onUpdate can fire during creation
  let playing = null
  const OPEN = 1.2, START = 1.5, STEP = 1.7, MOVE = 1
  const end = START + (n - 1) * STEP

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => update(),
    scrollTrigger: {
      trigger: '.work', start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true,
      onLeave: () => stopVideos(), onLeaveBack: () => stopVideos(),
    },
  })

  tl.fromTo('.work__frame', { clipPath: cardIn }, { clipPath: full, duration: OPEN, ease: 'power2.inOut' }, 0)
    .to('.work__intro', { y: () => -vh() * 0.08, autoAlpha: 0.3, duration: OPEN }, 0)
    .fromTo('.work__shade', { opacity: 0 }, { opacity: 1, duration: 0.4 }, OPEN - 0.4)
    .fromTo('.work__hud', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, OPEN - 0.2)
    .set('.work__intro', { autoAlpha: 0 }, OPEN + 0.05)
  for (let i = 0; i < n - 1; i++) {
    tl.to(state, { p: i + 1, duration: MOVE, ease: 'power2.inOut' }, START + i * STEP)
  }
  // The last project dims to the page colour like a film fade, with a slow push in,
  // so contact rises out of the same darkness with nothing left behind.
  tl.to('.work__hud', { autoAlpha: 0, y: -20, duration: 0.5, ease: 'power2.in' }, end + 0.3)
    .to('.work__frame', { scale: 1.08, duration: 1.6, ease: 'power1.in' }, end + 0.3)
    .to('.work__frame', { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, end + 0.6)

  function stopVideos() {
    videos.forEach((v) => { v.classList.remove('is-on'); v.pause() })
    playing = null
  }

  function title(i) {
    const prev = active
    active = i
    marks.forEach((m, k) => m.classList.toggle('is-active', k === i))
    items.forEach((it, k) => it.classList.toggle('is-on', k === i))
    if (prev >= 0) {
      gsap.to(splits[prev].chars, {
        yPercent: -110, duration: 0.5, stagger: 0.012, ease: 'power3.in', overwrite: true,
        onComplete: () => active !== prev && gsap.set(titles[prev], { autoAlpha: 0 }),
      })
    }
    gsap.set(titles[i], { autoAlpha: 1 })
    gsap.fromTo(splits[i].chars, { yPercent: 110 }, {
      yPercent: 0, duration: 0.9, stagger: 0.018, delay: prev >= 0 ? 0.2 : 0, ease: 'power4.out', overwrite: true,
    })
  }

  function update() {
    gl?.set(state.p)
    const i = Math.round(state.p)
    if (i !== active) title(i)

    // A project's video fades in only once its image has fully settled, and only mid-sequence.
    const t = tl.time()
    const settled = Math.abs(state.p - i) < 0.004 && t > OPEN && t < end + 0.5
    // Projects without a video simply hold on their still.
    const v = settled && videos[i].dataset.src ? videos[i] : null
    if (v === playing) return
    if (playing) { playing.classList.remove('is-on'); const p = playing; gsap.delayedCall(0.9, () => p !== playing && p.pause()) }
    playing = v
    if (v) {
      if (!v.src) v.src = v.dataset.src
      v.play().then(() => playing === v && v.classList.add('is-on')).catch(() => {})
      const next = videos[i + 1]
      if (next && !next.src && next.dataset.src) { next.preload = 'metadata'; next.src = next.dataset.src }
    }
  }
  update()

  return () => {
    stopVideos()
    splits.forEach((s) => s.revert())
    active = -1
  }
}

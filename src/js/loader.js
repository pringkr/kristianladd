import { gsap } from 'gsap'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const pad = (n) => String(Math.round(n)).padStart(3, '0')

/**
 * A frost curtain holds the page while the fonts and page load. A large count
 * climbs in the centre (the name waits small in the corner, so the hero is the
 * only place it is shown large), a hairline fills with progress, then the curtain
 * lifts away; a curved lip trails its lower edge and flattens as it goes.
 * Resolves as the lift begins, so the hero entrance plays underneath it.
 */
export function runLoader() {
  const el = document.querySelector('.loader')
  const panel = el.querySelector('.loader__panel')
  // Three digits, each in its own mask, so they can rise and leave one after another.
  const digits = [...el.querySelectorAll('[data-count] .mask > span')]
  const rest = el.querySelectorAll('.loader__sub > span, .loader__foot .mask > span')
  const state = { v: 0 }
  const render = () => {
    const s = pad(state.v)
    digits.forEach((d, i) => { if (d.textContent !== s[i]) d.textContent = s[i] })
    gsap.set('.loader__bar', { scaleX: state.v / 100 })
  }

  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from(digits, { yPercent: 110, rotate: 6, duration: 1.2, stagger: 0.09 }, 0.1)
    .from(rest, { yPercent: 110, duration: 1, stagger: 0.08 }, 0.45)

  const tasks = [
    document.fonts.ready,
    new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }))),
  ]
  let done = 0
  tasks.forEach((t) => t.then(() => {
    done += 1
    gsap.to(state, { v: (done / tasks.length) * 90, duration: 1.1, ease: 'power2.out', onUpdate: render, overwrite: true })
  }))

  // Never hold the page hostage: a slow asset gives up after 6s.
  const ready = Promise.race([Promise.all(tasks), wait(6000)])

  return Promise.all([ready, wait(1800)]).then(() => new Promise((resolve) => {
    gsap.timeline({ onComplete: () => el.remove() })
      .to(state, { v: 100, duration: 0.6, ease: 'power2.inOut', onUpdate: render, overwrite: true })
      // The type leaves upward in the same order it arrived.
      .to(digits, { yPercent: -110, duration: 0.7, stagger: 0.06, ease: 'power3.in' }, '+=0.15')
      .to(rest, { yPercent: -110, duration: 0.6, stagger: 0.04, ease: 'power3.in' }, '<0.05')
      // The lift starts while the last letters are still leaving, so there is no empty beat.
      .add(resolve, '-=0.45')
      .to('.loader__bar', { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, '<')
      .to(panel, { yPercent: -100, duration: 1.6, ease: 'expo.inOut' }, '<')
      // The lip hangs below the panel: it swells as the lift accelerates, then flattens.
      .fromTo('.loader__lip', { scaleY: 0 }, { scaleY: 1, duration: 0.75, ease: 'power2.in' }, '<0.1')
      .to('.loader__lip', { scaleY: 0, duration: 0.85, ease: 'power3.out' }, '>')
  }))
}

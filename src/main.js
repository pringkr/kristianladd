import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

import { runLoader } from './js/loader.js'
import { prepareHero, heroEntrance, heroScene } from './js/hero.js'
import { heroFx } from './js/heroFx.js'
import { aboutScene, servicesScene } from './js/profile.js'
import { workScene } from './js/work.js'
import { contactScene } from './js/contact.js'
import { magnetic, roll } from './js/ui.js'

gsap.registerPlugin(ScrollTrigger, SplitText)

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement

/* Smooth scroll on GSAP's ticker, so Lenis and ScrollTrigger share one frame. */
const lenis = new Lenis({ lerp: 0.085, smoothWheel: !reduced })
lenis.on('scroll', ScrollTrigger.update)
gsap.ticker.add((t) => lenis.raf(t * 1000))
gsap.ticker.lagSmoothing(0)

document.querySelectorAll('[data-scroll-to]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault()
    const id = a.getAttribute('href')
    const target = id === '#top' ? 0 : id === '#contact' ? root.scrollHeight : id
    lenis.scrollTo(target, { duration: reduced ? 0 : 2.4, easing: (x) => 1 - Math.pow(1 - x, 4) })
  }),
)

roll()

if (reduced) {
  root.classList.add('reduced')
  magnetic()
} else {
  lenis.stop()
  window.scrollTo(0, 0)
  prepareHero()

  runLoader()
    .then(heroEntrance)
    .then(() => {
      // Scenes are built after the entrance lands so their start states never fight it.
      // The hero effect goes first: the scroll-out fades whatever layers it adds.
      heroFx()
      gsap.matchMedia().add(
        { desktop: '(min-width: 992px)', small: '(max-width: 767px)', all: '(min-width: 0px)' },
        (ctx) => {
          const { desktop, small } = ctx.conditions
          // Built in page order, so ScrollTrigger refreshes top to bottom.
          heroScene()
          const cleanups = []
          aboutScene()
          if (desktop) cleanups.push(servicesScene())
          cleanups.push(workScene({ small }))
          contactScene()
          return () => cleanups.forEach((fn) => fn?.())
        },
      )
      ScrollTrigger.refresh()
      lenis.start()
      magnetic()
    })
}

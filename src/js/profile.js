import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** The statement comes into focus line by line as you read it, like a lens pulling focus. */
export function aboutScene() {
  SplitText.create('[data-focus]', {
    type: 'lines', linesClass: 'line', autoSplit: true,
    onSplit: (self) =>
      gsap.fromTo(self.lines,
        { opacity: 0.1, filter: 'blur(14px)', y: 28 },
        {
          opacity: 1, filter: 'blur(0px)', y: 0, ease: 'none', stagger: 0.18,
          scrollTrigger: { trigger: '.about__statement', start: 'top 88%', end: 'bottom 52%', scrub: true },
        }),
  })

  gsap.fromTo('.about__photo', { clipPath: 'inset(22% 18% 22% 18% round 3px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 3px)', ease: 'none',
    scrollTrigger: { trigger: '.about__photo', start: 'top 95%', end: 'center 55%', scrub: true },
  })
  gsap.fromTo('.about__photo img', { scale: 1.3 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.about__photo', start: 'top bottom', end: 'bottom top', scrub: true },
  })
}

/** Desktop: the services hold still while scroll fills each one's rule, and the detail panel swaps in step. */
export function servicesScene() {
  const names = gsap.utils.toArray('.services__name')
  const panels = gsap.utils.toArray('.services__panel')
  // One reusable setter per bar instead of a new set() call every scroll update.
  const bars = names.map((el) => gsap.quickSetter(el.querySelector('.services__bar b'), 'scaleX'))
  const n = names.length
  let active = 0

  const show = (i) => {
    if (i === active) return
    const prev = panels[active]
    active = i
    names.forEach((el, k) => el.classList.toggle('is-active', k === i))
    gsap.to(prev.children, {
      autoAlpha: 0, y: -14, duration: 0.35, stagger: 0.03, ease: 'power2.in', overwrite: true,
      onComplete: () => panels.indexOf(prev) !== active && prev.classList.remove('is-active'),
    })
    panels[i].classList.add('is-active')
    gsap.fromTo(panels[i].children, { autoAlpha: 0, y: 24 }, {
      autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.06, delay: 0.25, ease: 'power3.out', overwrite: true,
    })
  }

  ScrollTrigger.create({
    trigger: '.services', start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => {
      const p = self.progress * n
      bars.forEach((setX, k) => setX(gsap.utils.clamp(0, 1, p - k)))
      show(Math.min(n - 1, Math.floor(p)))
    },
  })

  return () => {
    names.forEach((el, k) => el.classList.toggle('is-active', k === 0))
    panels.forEach((el, k) => el.classList.toggle('is-active', k === 0))
    gsap.set(panels.flatMap((p) => [...p.children]), { clearProps: 'all' })
    active = 0
  }
}

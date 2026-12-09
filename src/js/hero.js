import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'

let name
const roles = '.hero__role > span'

/** Start states, set while the loader still covers the page. */
export function prepareHero() {
  // Letters live inside each line's mask, so the line can still move as one on scroll.
  name = SplitText.create('.hero__line .mask > span', { type: 'chars', charsClass: 'char' })
  gsap.set(name.chars, { yPercent: 110 })
  gsap.set(roles, { yPercent: 105 })
  gsap.set('.hero__content', { y: () => innerHeight * 0.14 })
  gsap.set('.site-header > *', { yPercent: -160, autoAlpha: 0 })
}

/** The split name, for the hero effects that work letter by letter. */
export const heroChars = () => name.chars

/**
 * The one orchestrated load moment, timed to the curtain lift:
 * the stage rises with the curtain, the name sets letter by letter,
 * the roles follow line by line, and the header drops in last.
 */
export function heroEntrance() {
  return new Promise((resolve) => {
    gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: resolve })
      .to('.hero__content', { y: 0, duration: 2, ease: 'expo.inOut' }, 0)
      .to(name.chars, { yPercent: 0, duration: 1.5, stagger: 0.028 }, 0.75)
      .to(roles, { yPercent: 0, duration: 1.3, stagger: 0.09 }, 1.1)
      .to('.site-header > *', { yPercent: 0, autoAlpha: 1, duration: 1.2, stagger: 0.08 }, 1.25)
  })
}

/**
 * No staged exit: the hero scrolls away like the rest of the page, in layers.
 * The roles leave first, lifting a touch; the name drifts down slower than the page,
 * recedes slightly, and fades out softly. The fade is on the whole plane, so the
 * liquid glass fades with it.
 */
export function heroScene() {
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  })
    .to('.hero__content', { yPercent: 22, scale: 0.97, duration: 1 }, 0)
    .to(roles, { yPercent: -60, autoAlpha: 0, duration: 0.3, stagger: 0.04, ease: 'sine.in' }, 0.04)
    // Paced so the name has faded before it reaches the top of the screen.
    .to('.hero__content', { autoAlpha: 0, duration: 0.5, ease: 'sine.inOut' }, 0.06)
}

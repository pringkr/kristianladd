import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'

export function contactScene() {
  SplitText.create('.contact__title', {
    type: 'lines', linesClass: 'line', mask: 'lines', autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 105, duration: 1.4, stagger: 0.1, ease: 'power4.out',
        scrollTrigger: { trigger: '.contact', start: 'top 55%', once: true },
      }),
  })
  gsap.from('.contact__mail', {
    autoAlpha: 0, y: 30, duration: 1.2, ease: 'power3.out',
    scrollTrigger: { trigger: '.contact', start: 'top 40%', once: true },
  })
}

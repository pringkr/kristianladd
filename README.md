# Kristian Laddaran, folio v4 ("Capiz")

Vite + GSAP (ScrollTrigger, SplitText) + Lenis + a hand-written WebGL shader.

```
npm run dev      # http://localhost:5174
npm run build
npm run deploy   # GitHub Pages
```

## Transitions
| Where | What happens |
| --- | --- |
| Load | Pearl capiz panes turn away from the centre while the name rises and the portrait opens |
| Hero to About | The hero recedes; pearl panes turn in from the lower left and settle flat, so About starts on the same pearl |
| About | The statement pulls into focus line by line (blur to sharp, scrubbed) |
| Services | Pinned; scroll fills each service's rule and swaps the detail panel |
| Work | A framed project opens to full screen, projects dissolve through a noise shader with a pearl edge, videos fade in once each settles, then the frame pulls back into the dark |
| Contact | Lines rise in on arrival |

Reduced motion and no-JS get a static layout. Without WebGL the projects crossfade as stills.

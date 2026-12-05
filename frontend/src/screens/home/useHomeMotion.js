// Owner: A-Story. GSAP reveal for the sections below the scene (MRE useHomeMotion pattern).
//   data-reveal   fade + rise when scrolled into view
//   data-stagger  container whose direct children reveal in sequence
//   data-rule     a rule that draws from the left
// prefers-reduced-motion: nothing animates.
import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function useHomeMotion(scope, deps = []) {
  useLayoutEffect(() => {
    const root = scope.current
    if (!root) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const q = gsap.utils.selector(root)
      q('[data-reveal]').forEach(el => {
        gsap.from(el, { y: 28, autoAlpha: 0, duration: 0.85, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } })
      })
      q('[data-stagger]').forEach(el => {
        gsap.from(el.children, { y: 26, autoAlpha: 0, duration: 0.7, stagger: 0.07, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 82%', once: true } })
      })
      q('[data-rule]').forEach(el => {
        gsap.from(el, { scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
      })
      const refresh = () => ScrollTrigger.refresh()
      window.addEventListener('load', refresh)
      const t = setTimeout(refresh, 600)
      return () => { window.removeEventListener('load', refresh); clearTimeout(t) }
    })
    return () => mm.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

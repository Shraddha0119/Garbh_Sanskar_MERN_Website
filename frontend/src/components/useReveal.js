import { useEffect, useRef } from 'react';

// Soft scroll reveal for the lower homepage sections.
// Content is visible by default: elements are only hidden (gs-pre) once
// JavaScript has confirmed they are below the fold, so nothing stays blank
// if the observer never fires. Honours prefers-reduced-motion.
export default function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const items = [...root.querySelectorAll('[data-reveal]')];
    const below = items.filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    below.forEach((el) => el.classList.add('gs-pre'));
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('gs-pre');
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    below.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      below.forEach((el) => el.classList.remove('gs-pre'));
    };
  }, []);
  return ref;
}

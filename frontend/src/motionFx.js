// Gentle Motion effects for the public site. Everything here is skipped when the
// visitor has asked their device to reduce motion.
import { animate } from "motion";

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Page change: the new page fades in and rises a little. */
export function pageEnter(el) {
  if (!el || reducedMotion()) return () => {};
  const a = animate(el, { opacity: [0, 1], y: [14, 0] }, { duration: 0.5, ease: [0.22, 0.7, 0.2, 1] });
  // Clear the transform afterwards: a transform on <main> would pin fixed bars (like the
  // phone buy bar) to the page instead of the screen.
  const clear = () => { el.style.transform = ""; el.style.opacity = ""; };
  a.then(clear, clear);
  return () => { a.stop(); clear(); };
}

/* Hero picture: the whole picture group leans gently toward the pointer, like a card
   held in the hand (laptops only). Its own CSS entrance animation stays as it is. */
export function heroTilt(visual) {
  if (!visual || reducedMotion()) return () => {};
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  let tilt;
  const to = (rx, ry, stiffness) => {
    tilt?.stop();
    tilt = animate(visual, { rotateX: rx, rotateY: ry }, { type: "spring", stiffness, damping: 18 });
  };
  const move = (e) => {
    const r = visual.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    to(-y * 7, x * 7, 120);
  };
  const leave = () => to(0, 0, 80);
  if (visual.parentElement) visual.parentElement.style.perspective = "1200px";
  visual.addEventListener("pointermove", move);
  visual.addEventListener("pointerleave", leave);
  return () => {
    tilt?.stop();
    visual.removeEventListener("pointermove", move);
    visual.removeEventListener("pointerleave", leave);
  };
}

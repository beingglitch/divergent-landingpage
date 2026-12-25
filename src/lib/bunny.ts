/* The bunny button jumps out to be noticed. Once a visitor has clicked it, it
   has done its job: it stays still from then on, on every page and visit. */
const KEY = "dc-bunny-met";

/* Runs in the head, so it is already still when the page appears. */
export const BUNNY_BOOT = `try{if(localStorage.getItem("${KEY}")==="1")document.documentElement.classList.add("bunny-met")}catch(e){}`;

/* Settles the bunny back into its circle on the first click. */
export function initBunny(signal: AbortSignal) {
  // On window, capturing: the contact card and the festival offers stop the click further down.
  window.addEventListener("click", (e) => {
    const bunny = (e.target as Element | null)?.closest?.("[data-bunny]");
    const html = document.documentElement;
    if (!bunny || html.classList.contains("bunny-met")) return;
    const parts = [...bunny.querySelectorAll(".bunny-fab-pop,.bunny-fab-jump,.bunny-fab-arm,.bunny-fab-call")];
    const look = (el: Element) => { const { transform, clipPath } = getComputedStyle(el); return { transform, clipPath }; };
    const from = parts.map(look);
    html.classList.add("bunny-met");
    try { localStorage.setItem(KEY, "1"); } catch { /* still for this page only */ }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    parts.forEach((el, i) => el.animate([from[i], look(el)], { duration: 320, easing: "ease-out" }));
  }, { capture: true, signal });
}
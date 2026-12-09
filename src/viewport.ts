// Mobile Safari ignores `user-scalable=no`, so pinch zoom (a second finger landing while the
// d-pad is held), double-tap zoom and the URL bar collapsing are all handled here.

const META = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

let probe: HTMLDivElement | null = null;

/** Size of the layout viewport in CSS px. Unlike visualViewport it ignores pinch zoom. */
export function layoutSize(): { w: number; h: number } {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(probe);
  }
  const r = probe.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) return { w: r.width, h: r.height };
  return { w: document.documentElement.clientWidth || window.innerWidth, h: document.documentElement.clientHeight || window.innerHeight };
}

/** Block every route to zoom, and snap back if the page is somehow zoomed anyway. */
export function lockZoom(onChange: () => void) {
  const stop = (e: Event) => e.preventDefault();
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => (e.touches.length > 1 || (e as TouchEvent & { scale?: number }).scale !== 1) && e.preventDefault(), { passive: false });
  document.addEventListener('touchstart', (e) => e.touches.length > 1 && e.preventDefault(), { passive: false });

  const meta = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
  let resetting = false;
  const reset = () => {
    const vv = window.visualViewport;
    if (!meta || !vv || resetting || vv.scale <= 1.01) return;
    resetting = true;
    meta.content = 'width=device-width, initial-scale=1, maximum-scale=1.0001, user-scalable=yes';
    requestAnimationFrame(() => {
      meta.content = META;
      setTimeout(() => {
        resetting = false;
        onChange();
      }, 60);
    });
  };

  let raf = 0;
  const refit = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      reset();
      onChange();
    });
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => setTimeout(refit, 150));
  window.visualViewport?.addEventListener('resize', refit);
  window.addEventListener('pageshow', refit);
  window.addEventListener('scroll', () => window.scrollTo(0, 0));
}

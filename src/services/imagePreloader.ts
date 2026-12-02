/**
 * TALOS Image Preloader Service
 * Preloads all heavy module background and banner images into browser cache
 * immediately upon application initialization for instant (0ms) tab switching.
 */

export const PRELOAD_IMAGES: string[] = [
  '/sindicato_movimentadores_logo.png',
  '/TALOS.png'
];

export function preloadAllModuleImages(): void {
  if (typeof window === 'undefined') return;

  // Use requestIdleCallback or setTimeout to not block initial render
  const runPreload = () => {
    PRELOAD_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  };

  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(runPreload);
  } else {
    setTimeout(runPreload, 100);
  }
}

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Controla alternância entre modo normal e Tela Cheia (Fullscreen API nativa com fallback visual CSS).
 */
export function useFullscreenToggle(isOpen: boolean) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isOpen]);

  const toggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen?.();
      } catch {
        // Ignora erro de saída
      }
      setIsFullscreen(false);
      return;
    }

    if (isFullscreen) {
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    try {
      const el = containerRef.current;
      if (el && typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
      }
    } catch {
      // Fallback visual em tela cheia (fixed inset-0 z-[9999] bg-black/95) já fica ativo
    }
  }, [isFullscreen]);

  return { containerRef, isFullscreen, toggleFullscreen };
}

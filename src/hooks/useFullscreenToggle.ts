import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Controla alternância entre modo normal, Tela Cheia (Fullscreen API nativa com fallback visual CSS)
 * e visualização em Tamanho Real (100% naturalWidth x naturalHeight).
 */
export function useFullscreenToggle(isOpen: boolean, onCloseModal?: () => void) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isActualSize, setIsActualSize] = useState(false);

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
      setIsActualSize(false);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.fullscreenElement) return;
      if (isFullscreen) {
        e.preventDefault();
        setIsFullscreen(false);
      } else if (isActualSize) {
        e.preventDefault();
        setIsActualSize(false);
      } else if (onCloseModal) {
        e.preventDefault();
        onCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFullscreen, isActualSize, onCloseModal]);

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

  const toggleActualSize = useCallback(() => {
    setIsActualSize(prev => !prev);
  }, []);

  return { containerRef, isFullscreen, toggleFullscreen, isActualSize, toggleActualSize };
}

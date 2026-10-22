// src/components/SidebarResizeHandle.tsx
// Componente Oficial do Resize Handle para a Barra Lateral Redimensionável do CAPRI NEXUS
import React, { useCallback, useRef, useState } from 'react';
import { 
  SIDEBAR_MIN_WIDTH, 
  SIDEBAR_MAX_WIDTH, 
  clampSidebarWidth 
} from '../constants/sidebarConfig';

interface SidebarResizeHandleProps {
  sidebarWidth: number;
  onWidthChange: (width: number) => void;
  onReset: () => void;
  className?: string;
}

export const SidebarResizeHandle: React.FC<SidebarResizeHandleProps> = ({
  sidebarWidth,
  onWidthChange,
  onReset,
  className = ''
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(sidebarWidth);
  const activePointerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  // Manipulador de arraste contínuo com requestAnimationFrame
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // Permite apenas o botão esquerdo (button === 0)
    if (e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    const target = e.currentTarget;
    const pointerId = e.pointerId;
    activePointerIdRef.current = pointerId;

    try {
      target.setPointerCapture(pointerId);
    } catch (_) {}

    startXRef.current = e.clientX;
    startWidthRef.current = sidebarWidth;
    setIsDragging(true);

    // Evita seleção acidental de textos e fixa cursor global
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== activePointerIdRef.current) return;

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }

      rafIdRef.current = requestAnimationFrame(() => {
        const deltaX = moveEvent.clientX - startXRef.current;
        const newWidth = clampSidebarWidth(startWidthRef.current + deltaX);
        onWidthChange(newWidth);
      });
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== activePointerIdRef.current) return;

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      try {
        target.releasePointerCapture(upEvent.pointerId);
      } catch (_) {}

      activePointerIdRef.current = null;
      setIsDragging(false);

      // Restaura estilos de seleção do documento
      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }, [sidebarWidth, onWidthChange]);

  // Acessibilidade por teclado (Setas Esquerda / Direita)
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onWidthChange(clampSidebarWidth(sidebarWidth - 16));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onWidthChange(clampSidebarWidth(sidebarWidth + 16));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onWidthChange(SIDEBAR_MIN_WIDTH);
    } else if (e.key === 'End') {
      e.preventDefault();
      onWidthChange(SIDEBAR_MAX_WIDTH);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onReset();
    }
  }, [sidebarWidth, onWidthChange, onReset]);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-valuenow={sidebarWidth}
      aria-valuemin={SIDEBAR_MIN_WIDTH}
      aria-valuemax={SIDEBAR_MAX_WIDTH}
      aria-label="Divisor redimensionável da barra lateral (arraste para ajustar ou clique duas vezes para restaurar)"
      tabIndex={0}
      title="Arraste para redimensionar a barra lateral | Clique duas vezes para restaurar o tamanho padrão"
      onPointerDown={handlePointerDown}
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onReset();
      }}
      onKeyDown={handleKeyDown}
      className={`absolute top-0 bottom-0 right-0 z-40 touch-none select-none cursor-col-resize group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/80 ${className}`}
      style={{
        // Hit-area ampla de 10px centralizada sobre a borda para captura ergonômica
        width: '10px',
        transform: 'translateX(50%)',
      }}
    >
      {/* Linha visual ultrafina e elegante (1px a 2px) */}
      <div 
        className={`w-[2px] h-full mx-auto transition-colors duration-150 rounded-full ${
          isDragging 
            ? 'bg-indigo-500 dark:bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.6)]' 
            : 'bg-transparent group-hover:bg-indigo-500/60 dark:group-hover:bg-indigo-400/60'
        }`}
      />
    </div>
  );
};

export default SidebarResizeHandle;

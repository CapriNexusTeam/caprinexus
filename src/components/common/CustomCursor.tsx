// src/components/common/CustomCursor.tsx
// Cursor Personalizado Exclusivo do CAPRI NEXUS com Leve Inércia, Deformação Suave e Alta Fidelidade
import React, { useEffect, useRef, useState } from 'react';

export const CustomCursor: React.FC = () => {
  const [isEnabled, setIsEnabled] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isClicking, setIsClicking] = useState(false);

  // Posições reais do mouse
  const mousePos = useRef({ x: -100, y: -100 });
  // Posições interpoladas com inércia (lerp)
  const followerPos = useRef({ x: -100, y: -100 });
  // Velocidade para deformação dinâmica
  const velocity = useRef({ x: 0, y: 0, speed: 0 });

  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    // 1. Desativa estritamente em dispositivos móveis / touch (sem ponteiro fino)
    const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!hasFinePointer) {
      setIsEnabled(false);
      return;
    }

    // 2. Respeita preferências de redução de movimento do usuário
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsEnabled(true);

    const onMouseMove = (e: MouseEvent) => {
      mousePos.current = { x: e.clientX, y: e.clientY };
      if (!isVisible) setIsVisible(true);

      // Atualiza ponto central de mira instantaneamente (zero latência para cliques precisos)
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }

      // Detecção de elementos interativos para expansão sutil
      const target = e.target as HTMLElement | null;
      if (target) {
        const isInteractive = Boolean(
          target.closest('button, a, input, select, textarea, [role="button"], .cursor-pointer, [data-interactive="true"]')
        );
        setIsHovering(isInteractive);
      }
    };

    const onMouseDown = () => setIsClicking(true);
    const onMouseUp = () => setIsClicking(false);
    const onMouseLeave = () => setIsVisible(false);
    const onMouseEnter = () => setIsVisible(true);

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    document.documentElement.addEventListener('mouseenter', onMouseEnter);

    // Loop de renderização fluida com interpolação (lerp) para a aura externa
    const render = () => {
      // Fator de amortecimento: se reduzida a movimentação, salta direto; senão, inércia de 0.18
      const factor = prefersReducedMotion ? 1 : 0.18;
      
      const dx = mousePos.current.x - followerPos.current.x;
      const dy = mousePos.current.y - followerPos.current.y;
      
      followerPos.current.x += dx * factor;
      followerPos.current.y += dy * factor;

      const speed = Math.sqrt(dx * dx + dy * dy);
      velocity.current = { x: dx, y: dy, speed };

      if (ringRef.current) {
        // Deformação dinâmica sutil conforme a velocidade do ponteiro (máximo 15% de alongamento)
        const angle = Math.atan2(dy, dx);
        const stretch = Math.min(speed * 0.008, 0.2);
        const scaleX = 1 + stretch;
        const scaleY = 1 - stretch * 0.5;

        // Fator de escala se estiver sobre elemento clicável ou em clique
        const baseScale = isClicking ? 0.8 : isHovering ? 1.45 : 1;

        ringRef.current.style.transform = `
          translate3d(${followerPos.current.x}px, ${followerPos.current.y}px, 0)
          rotate(${angle}rad)
          scale(${baseScale * scaleX}, ${baseScale * scaleY})
        `;
      }

      rafId.current = requestAnimationFrame(render);
    };

    rafId.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      document.documentElement.removeEventListener('mouseenter', onMouseEnter);
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, [isVisible, isHovering, isClicking]);

  if (!isEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[999999] overflow-hidden transition-opacity duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* 1. Aura externa com inércia e deformação sutil */}
      <div
        ref={ringRef}
        className={`fixed -top-4 -left-4 w-8 h-8 rounded-full border transition-[border-color,background-color] duration-150 will-change-transform ${
          isHovering
            ? 'border-amber-400/80 bg-amber-400/15 ring-2 ring-amber-400/20'
            : 'border-indigo-500/60 dark:border-indigo-400/60 bg-indigo-500/5 dark:bg-indigo-400/10'
        } ${isClicking ? 'scale-90 opacity-90' : ''}`}
        style={{
          boxShadow: isHovering 
            ? '0 0 14px rgba(245, 158, 11, 0.25)' 
            : '0 0 10px rgba(99, 102, 241, 0.15)'
        }}
      />

      {/* 2. Ponto central de alta precisão (sem lag) */}
      <div
        ref={dotRef}
        className={`fixed -top-1 -left-1 w-2 h-2 rounded-full transition-[background-color,transform] duration-75 will-change-transform ${
          isHovering
            ? 'bg-amber-400 ring-2 ring-amber-400/40'
            : 'bg-indigo-600 dark:bg-indigo-300 ring-1 ring-white/50 dark:ring-slate-900/50'
        }`}
      />
    </div>
  );
};


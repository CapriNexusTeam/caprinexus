import React, { useEffect, useRef, useState } from 'react';

/**
 * CustomCursor - Cursor Tecnológico com Leve Inércia e Elasticidade Dinâmica
 * 
 * Características:
 * - Design fiel à referência: ponteiro escuro (preto), borda nítida esbranquiçada/azul-clara e glow azul sutil.
 * - Leve inércia/deformação: reage suavemente à velocidade e direção (scaleX, scaleY, skew e rotação sutil).
 * - Retorno amortecido: volta com interpolação suave ao desacelerar/parar.
 * - Clique tátil: contração discreta ao pressionar (scale ~0.94) e expansão ao soltar.
 * - Hover interativo: brilho azul sutilmente realçado em elementos clicáveis (botões, links, cards).
 * - Campos de texto: esconde o cursor customizado e reativa o cursor 'text' nativo para digitação precisa.
 * - Touchscreens: desativado em dispositivos móveis/toque puro.
 * - Acessibilidade: respeita 'prefers-reduced-motion'.
 * - Performance: renderizado diretamente via requestAnimationFrame com transform GPU 60+ FPS sem re-render do React.
 */
export const CustomCursor: React.FC = () => {
  const cursorRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  // Estados e refs de física
  const mousePos = useRef({ x: -100, y: -100 });
  const currentPos = useRef({ x: -100, y: -100 });
  const velocity = useRef({ x: 0, y: 0 });
  const isMouseDown = useRef(false);
  const isHoveringClickable = useRef(false);
  const isHoveringText = useRef(false);
  const isVisible = useRef(false);
  const rafId = useRef<number | null>(null);

  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // 1. Desabilita se for dispositivo exclusivamente touch sem ponteiro fino
    if (typeof window === 'undefined') return;
    const isTouchOnly = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
    if (isTouchOnly) return;

    // Respeita preferência do usuário de redução de movimento
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setEnabled(true);

    // Adiciona classe no HTML para ocultar o cursor nativo no CAPRI NEXUS
    document.documentElement.classList.add('custom-cursor-active');

    // 2. Handlers de eventos com precisão absoluta
    const handleMouseMove = (e: MouseEvent) => {
      mousePos.current.x = e.clientX;
      mousePos.current.y = e.clientY;

      if (!isVisible.current) {
        isVisible.current = true;
        currentPos.current.x = e.clientX;
        currentPos.current.y = e.clientY;
      }

      // Detecção de tipo de elemento sob o mouse
      const target = e.target as HTMLElement | null;
      if (target) {
        // Verifica se é campo de texto/edição
        const isTextElement = 
          target.tagName === 'INPUT' && !['button', 'submit', 'checkbox', 'radio', 'range', 'color'].includes((target as HTMLInputElement).type) ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]');

        isHoveringText.current = Boolean(isTextElement);

        // Verifica se é clicável (botão, link, card com cursor-pointer)
        const isClickable = 
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.getAttribute('role') === 'button' ||
          target.closest('button, a, [role="button"], .cursor-pointer, [data-clickable="true"]');

        isHoveringClickable.current = Boolean(isClickable) && !isTextElement;
      }
    };

    const handleMouseDown = () => {
      isMouseDown.current = true;
    };

    const handleMouseUp = () => {
      isMouseDown.current = false;
    };

    const handleMouseLeave = () => {
      isVisible.current = false;
    };

    const handleMouseEnter = (e: MouseEvent) => {
      isVisible.current = true;
      mousePos.current.x = e.clientX;
      mousePos.current.y = e.clientY;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('mouseup', handleMouseUp, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);

    // 3. Loop de física via requestAnimationFrame (sem re-render React)
    let lastTime = performance.now();
    let currentAngle = 0;
    let currentStretch = 1;
    let currentSquish = 1;
    let currentClickScale = 1;
    let currentGlowOpacity = 0.5;

    const renderLoop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05); // proteção contra delta alto
      lastTime = time;

      const cursorEl = cursorRef.current;
      const glowEl = glowRef.current;

      if (cursorEl && glowEl) {
        if (!isVisible.current || isHoveringText.current) {
          cursorEl.style.opacity = '0';
          glowEl.style.opacity = '0';
        } else {
          cursorEl.style.opacity = '1';
          glowEl.style.opacity = isHoveringClickable.current ? '0.9' : '0.5';

          // Acompanhamento ultra-rápido da posição real (sem atraso visível para não prejudicar cliques)
          // Usamos lerp de 0.88 para acompanhamento quase instantâneo + inércia matemática pura
          const lerpPos = 0.88;
          currentPos.current.x += (mousePos.current.x - currentPos.current.x) * lerpPos;
          currentPos.current.y += (mousePos.current.y - currentPos.current.y) * lerpPos;

          // Velocidade instantânea em pixels/segundo
          const vx = (mousePos.current.x - currentPos.current.x) / (dt || 0.016);
          const vy = (mousePos.current.y - currentPos.current.y) / (dt || 0.016);
          velocity.current.x = vx;
          velocity.current.y = vy;

          const speed = Math.sqrt(vx * vx + vy * vy);

          // Escala de clique: 94% ao pressionar, 100% normal
          const targetClickScale = isMouseDown.current ? 0.94 : (isHoveringClickable.current ? 1.05 : 1.0);
          currentClickScale += (targetClickScale - currentClickScale) * 0.35;

          if (prefersReducedMotion) {
            // Em acessibilidade, sem deformações nem rotações dinâmicas
            cursorEl.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0) scale(${currentClickScale})`;
            glowEl.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0)`;
          } else {
            // Deformação baseada na velocidade (sutil e com teto rigoroso)
            // Velocidade baixa: quase nada. Velocidade alta: max 12% de extensão
            const maxSpeed = 1200;
            const normalizedSpeed = Math.min(speed / maxSpeed, 1.0);

            // Inércia: alonga suavemente no eixo do movimento (max 1.12) e afina lateralmente (min 0.92)
            const targetStretch = 1.0 + normalizedSpeed * 0.12;
            const targetSquish = 1.0 - normalizedSpeed * 0.08;

            currentStretch += (targetStretch - currentStretch) * 0.25;
            currentSquish += (targetSquish - currentSquish) * 0.25;

            // Rotação suave acompanhando curvas (apenas inclinação discreta, max +-18 graus)
            let targetAngle = 0;
            if (speed > 40) {
              const moveAngle = Math.atan2(vy, vx) * (180 / Math.PI);
              // Projeta a inclinação em relação ao vetor padrão da seta (que aponta a ~ -45 graus ou para cima-esquerda)
              const deltaAngle = ((moveAngle + 45 + 180) % 360) - 180;
              targetAngle = Math.max(-18, Math.min(18, deltaAngle * 0.25));
            }

            currentAngle += (targetAngle - currentAngle) * 0.2;

            cursorEl.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0) rotate(${currentAngle}deg) scale(${currentSquish * currentClickScale}, ${currentStretch * currentClickScale})`;
            glowEl.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0)`;
          }
        }
      }

      rafId.current = requestAnimationFrame(renderLoop);
    };

    rafId.current = requestAnimationFrame(renderLoop);

    return () => {
      document.documentElement.classList.remove('custom-cursor-active');
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      {/* 1. Halo Glow Azul Tecnológico Sutil (Atrás do ponteiro) */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none z-[999998] transition-opacity duration-150 will-change-transform"
        style={{
          width: '32px',
          height: '32px',
          marginLeft: '-10px',
          marginTop: '-10px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56, 189, 248, 0.45) 0%, rgba(14, 165, 233, 0.18) 45%, transparent 75%)',
          filter: 'blur(3px)',
          opacity: 0,
        }}
      />

      {/* 2. Ponteiro Escuro com Borda Branca/Azulada Fiel à Imagem de Referência */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none z-[999999] will-change-transform origin-top-left"
        style={{
          opacity: 0,
        }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_2px_7px_rgba(56,189,248,0.55)]"
          style={{
            transform: 'translate(-1px, -1px)', // alinhamento exato da ponta do mouse
          }}
        >
          {/* Contorno externo com glow azul-celeste */}
          <path
            d="M3 2L19 10.5L11.5 13L8 20.5L3 2Z"
            fill="rgba(14, 165, 233, 0.3)"
            stroke="rgba(56, 189, 248, 0.7)"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Borda esbranquiçada nítida */}
          <path
            d="M3 2L19 10.5L11.5 13L8 20.5L3 2Z"
            fill="#090d16"
            stroke="#f0f9ff"
            strokeWidth="1.75"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Miolo escuro/preto de alta precisão */}
          <path
            d="M4.5 4.2L16.2 10.3L10.8 12.1L8.2 17.5L4.5 4.2Z"
            fill="#050811"
          />
        </svg>
      </div>
    </>
  );
};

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

    // Cursor do mouse do sistema operacional mantido 100% nativo para garantir precisão e visibilidade perfeita
    document.documentElement.classList.remove('custom-cursor-active');

    // 2. Handlers de eventos com precisão absoluta (compensando o zoom: 0.9 global do sistema)
    const handleMouseMove = (e: MouseEvent) => {
      // Como o html possui zoom: 0.9, as coordenadas clientX / clientY precisam ser normalizadas
      // para o espaço de renderização do CSS do viewport (clientX / 0.9)
      const zoomFactor = 0.9;
      const posX = e.clientX / zoomFactor;
      const posY = e.clientY / zoomFactor;

      mousePos.current.x = posX;
      mousePos.current.y = posY;

      if (!isVisible.current) {
        isVisible.current = true;
        currentPos.current.x = posX;
        currentPos.current.y = posY;
      }

      // Detecção de tipo de elemento sob o mouse
      const target = e.target as HTMLElement | null;
      if (target) {
        // Verifica se é campo de texto/edição
        const isTextElement = 
          (target.tagName === 'INPUT' && !['button', 'submit', 'checkbox', 'radio', 'range', 'color'].includes((target as HTMLInputElement).type)) ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, [contenteditable="true"]');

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
      const zoomFactor = 0.9;
      const posX = e.clientX / zoomFactor;
      const posY = e.clientY / zoomFactor;
      mousePos.current.x = posX;
      mousePos.current.y = posY;
      currentPos.current.x = posX;
      currentPos.current.y = posY;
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

          // Acompanhamento instantâneo 1:1 da ponta do mouse real (zero lentidão, clique sempre na ponta)
          // O cursor acompanha exatamente a coordenada real, com inércia calculada apenas na deformação
          const targetX = mousePos.current.x;
          const targetY = mousePos.current.y;

          // Velocidade instantânea baseada no deslocamento
          const vx = (targetX - currentPos.current.x) / (dt || 0.016);
          const vy = (targetY - currentPos.current.y) / (dt || 0.016);
          velocity.current.x = vx;
          velocity.current.y = vy;

          // Posicionamento direto da ponta do cursor no ponto exato do clique físico
          currentPos.current.x = targetX;
          currentPos.current.y = targetY;

          const speed = Math.sqrt(vx * vx + vy * vy);

          // Escala de clique: 94% ao pressionar, 100% normal
          const targetClickScale = isMouseDown.current ? 0.94 : (isHoveringClickable.current ? 1.05 : 1.0);
          currentClickScale += (targetClickScale - currentClickScale) * 0.4;

          if (prefersReducedMotion) {
            // Em acessibilidade, sem deformações nem rotações dinâmicas
            cursorEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${currentClickScale})`;
            glowEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
          } else {
            // Deformação baseada na velocidade (sutil e com teto rigoroso)
            // Velocidade baixa: quase nada. Velocidade alta: max 10% de extensão
            const maxSpeed = 1400;
            const normalizedSpeed = Math.min(speed / maxSpeed, 1.0);

            // Inércia: alonga suavemente no eixo do movimento (max 1.10) e afina lateralmente (min 0.94)
            const targetStretch = 1.0 + normalizedSpeed * 0.10;
            const targetSquish = 1.0 - normalizedSpeed * 0.06;

            currentStretch += (targetStretch - currentStretch) * 0.3;
            currentSquish += (targetSquish - currentSquish) * 0.3;

            // Rotação suave acompanhando curvas (apenas inclinação discreta, max +-15 graus)
            let targetAngle = 0;
            if (speed > 60) {
              const moveAngle = Math.atan2(vy, vx) * (180 / Math.PI);
              const deltaAngle = ((moveAngle + 45 + 180) % 360) - 180;
              targetAngle = Math.max(-15, Math.min(15, deltaAngle * 0.2));
            }

            currentAngle += (targetAngle - currentAngle) * 0.25;

            // Origin no ponto (2px, 2px) para que a ponta do clique nunca saia do lugar durante a deformação
            cursorEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) rotate(${currentAngle}deg) scale(${currentSquish * currentClickScale}, ${currentStretch * currentClickScale})`;
            glowEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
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
        >
          {/* Contorno externo com glow azul-celeste */}
          <path
            d="M1 1L17 9.5L9.5 12L6 19.5L1 1Z"
            fill="rgba(14, 165, 233, 0.3)"
            stroke="rgba(56, 189, 248, 0.7)"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Borda esbranquiçada nítida */}
          <path
            d="M1 1L17 9.5L9.5 12L6 19.5L1 1Z"
            fill="#090d16"
            stroke="#f0f9ff"
            strokeWidth="1.75"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Miolo escuro/preto de alta precisão */}
          <path
            d="M2.5 3.2L14.2 9.3L8.8 11.1L6.2 16.5L2.5 3.2Z"
            fill="#050811"
          />
        </svg>
      </div>
    </>
  );
};

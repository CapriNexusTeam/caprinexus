// src/components/UpdateNotificationPopup.tsx
// Sincronizador de Atualização Silenciosa e Automática do CAPRI NEXUS.
// 100% invisível: sem popups, banners, toasts ou modais manuais.
// Aplica atualizações pendentes automaticamente na navegação de rotas sem interromper o usuário.

import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { updateCheckerService } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const location = useLocation();
  const previousPathRef = useRef<string>(location.pathname);

  // Escuta troca de rota para aplicar atualização em segundo plano sem perda de dados
  useEffect(() => {
    if (previousPathRef.current !== location.pathname) {
      previousPathRef.current = location.pathname;
      if (typeof document !== 'undefined' && document.body?.dataset?.presentationMode === 'true') {
        return;
      }
      updateCheckerService.onNavigationChange();
    }
  }, [location.pathname]);

  // Escuta eventos globais de navegação e popstate
  useEffect(() => {
    const handleNavigation = () => {
      if (typeof document !== 'undefined' && document.body?.dataset?.presentationMode === 'true') {
        return;
      }
      updateCheckerService.onNavigationChange();
    };

    window.addEventListener('talos_navigation_change', handleNavigation);
    window.addEventListener('popstate', handleNavigation);

    return () => {
      window.removeEventListener('talos_navigation_change', handleNavigation);
      window.removeEventListener('popstate', handleNavigation);
    };
  }, []);

  // Componente 100% silencioso e invisível: não renderiza nenhum elemento na interface
  return null;
};

export default UpdateNotificationPopup;

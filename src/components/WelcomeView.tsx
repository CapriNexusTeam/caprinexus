import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { UserRole, View, AppUser } from '../types';
import { getDefaultRouteForUser, getDefaultViewForUser } from '../rbac';

interface WelcomeViewProps {
  userRole?: UserRole;
  user?: AppUser;
  setView?: (view: View) => void;
}

/**
 * Componente de transição rápida que redireciona imediatamente o usuário para o seu módulo principal,
 * eliminando a antiga tela intermediária e estática de boas-vindas.
 */
export const WelcomeView: React.FC<WelcomeViewProps> = ({ userRole, user, setView }) => {
  const targetRoute = getDefaultRouteForUser(user || userRole);
  const targetView = getDefaultViewForUser(user || userRole);

  useEffect(() => {
    if (setView) {
      setView(targetView);
    }
  }, [setView, targetView]);

  return <Navigate to={targetRoute} replace />;
};

export default WelcomeView;

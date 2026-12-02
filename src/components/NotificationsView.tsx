import React from 'react';
import { Bell } from 'lucide-react';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { NotificationsTab } from './admin/tabs/NotificationsTab';
import { View } from '../types';

export interface NotificationsViewProps {
  userEmail?: string;
  onNavigate?: (view: View) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  userEmail,
  onNavigate
}) => {
  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="CENTRAL DE NOTIFICAÇÕES E ALERTAS"
          subtitle="Monitoramento contínuo de eventos do CAPRI NEXUS, alertas operacionais e integração Web Push."
          themeColor="amber"
          badgeText="Central de Alertas"
          icon={<Bell size={24} />}
        />

        <div className="mt-4 sm:mt-6">
          <NotificationsTab
            userEmail={userEmail}
            onNavigate={onNavigate}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default NotificationsView;

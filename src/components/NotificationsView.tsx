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
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/manutencao_bg.jpg?v=1" 
          alt="Central de Notificações e Alertas" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="CENTRAL DE NOTIFICAÇÕES E ALERTAS"
          subtitle="Monitoramento contínuo de eventos do CAPRI NEXUS, alertas operacionais e integração Web Push."
          themeColor="amber"
          backgroundImage="/manutencao_bg.jpg?v=1"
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

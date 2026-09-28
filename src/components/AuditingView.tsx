import React from 'react';
import { Shield } from 'lucide-react';
import { AuditLog, UserRole } from '../types';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { AuditingTab } from './admin/tabs/AuditingTab';

export interface AuditingViewProps {
  logs: AuditLog[];
  isLoading: boolean;
  goBack: () => void;
  canGoBack: boolean;
  userRole: UserRole;
  logAction: (action: string, details?: Record<string, any>) => void;
  loadMore: () => void;
  hasMore: boolean;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const AuditingView: React.FC<AuditingViewProps> = (props) => {
  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/log_sistema_bg.jpg?v=1" 
          alt="Log e Auditoria do Sistema" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-blue-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="LOG DO SISTEMA"
          subtitle="Trilha de auditoria em tempo real, rastreabilidade de ações críticas e governança de acessos."
          themeColor="blue"
          backgroundImage="/log_sistema_bg.jpg?v=1"
          badgeText="Administração & Segurança"
          icon={<Shield size={24} />}
        />

        <div className="mt-4 sm:mt-6">
          <AuditingTab
            logs={props.logs}
            isLoading={props.isLoading}
            userRole={props.userRole}
            loadMore={() => props.loadMore && props.loadMore()}
            hasMore={props.hasMore}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default AuditingView;



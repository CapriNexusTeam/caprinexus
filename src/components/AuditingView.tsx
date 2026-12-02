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
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="LOG DO SISTEMA"
          subtitle="Trilha de auditoria em tempo real, rastreabilidade de ações críticas e governança de acessos."
          themeColor="blue"
          badgeText="Administração e Segurança"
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



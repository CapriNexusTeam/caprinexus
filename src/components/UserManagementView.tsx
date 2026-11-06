import React from 'react';
import { Users } from 'lucide-react';
import { AppUser } from '../types';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { UserManagementTab } from './admin/tabs/UserManagementTab';

export interface UserManagementViewProps {
  users: AppUser[];
  isLoading: boolean;
  goBack: () => void;
  canGoBack: boolean;
  logAction: (action: string, details?: Record<string, any>) => void;
  addNotification: (message: string, type?: 'success' | 'info' | 'error' | 'warning', title?: string, eventId?: string) => void;
  loadMore: () => void;
  hasMore: boolean;
}

export const UserManagementView: React.FC<UserManagementViewProps> = (props) => {
  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/manutencao_bg.jpg?v=1" 
          alt="Gestão de Usuários e Acessos" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="GESTÃO DE USUÁRIOS E ACESSOS"
          subtitle="Governança de usuários, cargos, perfis e matriz de permissões ao sistema."
          themeColor="amber"
          backgroundImage="/manutencao_bg.jpg?v=1"
          badgeText="Segurança e Acessos"
          icon={<Users size={24} />}
        />

        <div className="mt-4 sm:mt-6">
          <UserManagementTab
            users={props.users}
            isLoading={props.isLoading}
            logAction={props.logAction}
            addNotification={props.addNotification}
            loadMore={() => props.loadMore && props.loadMore()}
            hasMore={props.hasMore}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default UserManagementView;

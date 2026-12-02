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
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="GESTÃO DE USUÁRIOS E ACESSOS"
          subtitle="Governança de usuários, cargos, perfis e matriz de permissões ao sistema."
          themeColor="amber"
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

import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { AppUser } from '../types';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { UserManagementTab } from './admin/tabs/UserManagementTab';
import { fetchUsersFromTurso, mergeUsersWithTurso } from '../services/userAccessService';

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
  const [tursoUsers, setTursoUsers] = useState<AppUser[]>([]);
  const [loadingDirect, setLoadingDirect] = useState(false);

  useEffect(() => {
    let active = true;
    const loadDirect = async () => {
      setLoadingDirect(true);
      try {
        const list = await fetchUsersFromTurso();
        if (active && list.length > 0) {
          setTursoUsers(list);
        }
      } finally {
        if (active) setLoadingDirect(false);
      }
    };
    void loadDirect();

    const handleRefresh = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      const updatedUser = detail?.user;
      if (updatedUser && (updatedUser.id || detail?.userId)) {
        const targetId = String(updatedUser.id || detail.userId);
        setTursoUsers(prev => {
          const idx = prev.findIndex(u => u.id === targetId);
          if (idx === -1) return prev;
          const next = [...prev];
          next[idx] = { ...next[idx], ...updatedUser };
          return next;
        });
      }
      void loadDirect();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('capri_permissions_updated', handleRefresh);
      window.addEventListener('capri_user_deleted', handleRefresh);
      window.addEventListener('capri_user_created', handleRefresh);
    }

    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('capri_permissions_updated', handleRefresh);
        window.removeEventListener('capri_user_deleted', handleRefresh);
        window.removeEventListener('capri_user_created', handleRefresh);
      }
    };
  }, []);

  const effectiveUsers = tursoUsers.length > 0
    ? mergeUsersWithTurso(props.users || [], tursoUsers)
    : (props.users || []);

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
            users={effectiveUsers}
            isLoading={props.isLoading || (loadingDirect && effectiveUsers.length === 0)}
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

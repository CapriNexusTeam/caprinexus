import React, { useState } from 'react';
import { Shield, Database } from 'lucide-react';
import { AuditLog, UserRole } from '../types';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { AuditingTab } from './admin/tabs/AuditingTab';
import { SystemBackupTab } from './admin/tabs/SystemBackupTab';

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
  const [activeTab, setActiveTab] = useState<'logs' | 'backups'>('logs');

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/manutencao_bg.jpg?v=1" 
          alt="Log e Auditoria do Sistema" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-blue-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="LOG & BACKUP DO SISTEMA"
          subtitle="Trilha de auditoria em tempo real, rastreabilidade de ações críticas e governança de backups do banco."
          themeColor="blue"
          backgroundImage="/manutencao_bg.jpg?v=1"
          badgeText="Administração & Segurança"
          icon={<Shield size={24} />}
        />

        {/* Sub-abas de Navegação */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-xs w-fit mt-4 sm:mt-6">
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'logs'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-950/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Shield size={15} />
            <span>Trilha de Logs do Sistema</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('backups')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'backups'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Database size={15} />
            <span>Central de Backups do Sistema</span>
          </button>
        </div>

        <div className="mt-4 sm:mt-6">
          {activeTab === 'logs' ? (
            <AuditingTab
              logs={props.logs}
              isLoading={props.isLoading}
              userRole={props.userRole}
              loadMore={() => props.loadMore && props.loadMore()}
              hasMore={props.hasMore}
            />
          ) : (
            <SystemBackupTab addNotification={props.addNotification} />
          )}
        </div>
      </ModuleContainer>
    </div>
  );
};

export default AuditingView;


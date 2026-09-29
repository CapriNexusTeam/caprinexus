import React from 'react';
import { Database } from 'lucide-react';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { SystemBackupTab } from './admin/tabs/SystemBackupTab';

export interface BackupViewProps {
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ addNotification }) => {
  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/log_sistema_bg.jpg?v=1" 
          alt="Backup e Restauração do Sistema" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-indigo-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="BACKUP E RESTAURAÇÃO DO SISTEMA"
          subtitle="Governança de snapshots, backups automáticos de segunda a sexta às 17:00h, downloads locais e restauração integral do banco de dados."
          themeColor="indigo"
          backgroundImage="/log_sistema_bg.jpg?v=1"
          badgeText="Administração e Segurança"
          icon={<Database size={24} />}
        />

        <div className="mt-4 sm:mt-6">
          <SystemBackupTab addNotification={addNotification} />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default BackupView;

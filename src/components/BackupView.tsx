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
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="BACKUP E RESTAURAÇÃO DO SISTEMA"
          subtitle="Governança de snapshots, backups automáticos de segunda a sexta às 17:00h, downloads locais e restauração integral do banco de dados."
          themeColor="indigo"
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

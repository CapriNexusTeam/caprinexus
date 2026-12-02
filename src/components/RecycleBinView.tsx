import React from 'react';
import { Trash2 } from 'lucide-react';
import { RecycledItem } from '../types';
import { ModuleContainer } from './ModuleContainer';
import { ModuleBanner } from './ModuleBanner';
import { RecycleBinTab } from './admin/tabs/RecycleBinTab';

export interface RecycleBinViewProps {
  items: RecycledItem[];
  isLoading: boolean;
  goBack: () => void;
  canGoBack: boolean;
  logAction: (action: string, details?: Record<string, any>) => void;
}

export const RecycleBinView: React.FC<RecycleBinViewProps> = (props) => {
  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="LIXEIRA DO SISTEMA"
          subtitle="Quarentena segura com restauração em 1 clique e expurgo definitivo com dupla confirmação."
          themeColor="rose"
          badgeText="Quarentena de Dados"
          icon={<Trash2 size={24} />}
        />

        <div className="mt-4 sm:mt-6">
          <RecycleBinTab
            items={props.items}
            isLoading={props.isLoading}
            logAction={props.logAction}
          />
        </div>
      </ModuleContainer>
    </div>
  );
};

export default RecycleBinView;

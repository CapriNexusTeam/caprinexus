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
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Módulo (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/manutencao_bg.jpg?v=1" 
          alt="Lixeira do Sistema" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-rose-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        <ModuleBanner
          title="LIXEIRA DO SISTEMA"
          subtitle="Quarentena segura com restauração em 1 clique e expurgo definitivo com dupla confirmação."
          themeColor="rose"
          backgroundImage="/manutencao_bg.jpg?v=1"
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

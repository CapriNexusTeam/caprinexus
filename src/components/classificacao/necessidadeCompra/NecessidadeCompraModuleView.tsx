import React, { useState, useEffect, useCallback } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  ShoppingCart, 
  LayoutDashboard, 
  History, 
  Plus, 
  RefreshCw 
} from 'lucide-react';
import { NecessidadeCompraDashboardTab } from './tabs/NecessidadeCompraDashboardTab';
import { NecessidadeCompraHistoricoTab } from './tabs/NecessidadeCompraHistoricoTab';
import { NecessidadeCompraImportModal } from './components/NecessidadeCompraImportModal';
import { NecessidadeCompraDetalhesModal } from './components/NecessidadeCompraDetalhesModal';
import { 
  NecessidadeCompraImportRecord, 
  NecessidadeCompraDatasetType 
} from './types';
import { necessidadeCompraService } from '../../../services/necessidadeCompraService';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export const NecessidadeCompraModuleView: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const [activeTab, setActiveTab] = useState<'dashboard' | 'historico'>('dashboard');
  const [imports, setImports] = useState<NecessidadeCompraImportRecord[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [selectedRecordForDetails, setSelectedRecordForDetails] = useState<NecessidadeCompraImportRecord | null>(null);
  
  // Parâmetros opcionais para pré-configurar o modal de importação
  const [importModalParams, setImportModalParams] = useState<{
    defaultType?: NecessidadeCompraDatasetType;
    defaultDate?: string;
  }>({});

  // Carrega e assina atualizações do histórico em tempo real
  useEffect(() => {
    const unsubscribe = necessidadeCompraService.subscribeImports((items) => {
      setImports(items);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    try {
      const updated = await necessidadeCompraService.getImports();
      setImports(updated);
      notify.info({ message: 'Dados atualizados com sucesso.' });
    } catch (_) {
      notify.warning({ message: 'Falha ao atualizar dados remotos.' });
    }
  }, [notify]);

  const handleOpenImport = (defaultType?: NecessidadeCompraDatasetType, defaultDate?: string) => {
    setImportModalParams({ defaultType, defaultDate });
    setIsImportModalOpen(true);
  };

  const handleImportSuccess = (imported: NecessidadeCompraImportRecord) => {
    const datasetLabel = imported.datasetType === 'STOCK_POSITION' 
      ? 'Posição do Estoque' 
      : 'CS Exportação';
    
    notify.success({
      message: `${datasetLabel} importada com sucesso. ${imported.rowCount} registros processados.`,
      title: 'Importação Concluída'
    });
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado Caprinexus (35% Opacidade) */}
      <div 
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" 
        aria-hidden="true"
      >
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt="" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65" />
        <div className="absolute inset-0 bg-radial from-amber-500/5 via-transparent to-slate-950/70" />
      </div>

      <ModuleContainer className="relative z-10">
        {/* Breadcrumb Contextual */}
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Módulo</span>
          <span>›</span>
          <span className="hover:text-slate-700 dark:hover:text-slate-200">Operações Classificação</span>
          <span>›</span>
          <span className="text-amber-600 dark:text-amber-400 font-bold">Necessidade de Compra</span>
        </div>

        {/* Banner Oficial do Módulo */}
        <ModuleBanner
          title="NECESSIDADE DE COMPRA"
          subtitle="Importação e consolidação diária de Posição do Estoque e CS Exportação para suprimentos"
          icon={<ShoppingCart size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Seletor de Abas Principais: Dashboard | Histórico */}
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              activeTab === 'dashboard'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/30'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={15} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('historico')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              activeTab === 'historico'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/30'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <History size={15} />
            <span>Histórico de Importações</span>
            {imports.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300 font-mono">
                {imports.length}
              </span>
            )}
          </button>
        </div>

        {/* Conteúdo da Aba Ativa */}
        <div className="w-full">
          {activeTab === 'dashboard' ? (
            <NecessidadeCompraDashboardTab
              imports={imports}
              onOpenImport={handleOpenImport}
              onViewDetails={(rec) => setSelectedRecordForDetails(rec)}
              onRefresh={handleRefresh}
            />
          ) : (
            <NecessidadeCompraHistoricoTab
              imports={imports}
              onViewDetails={(rec) => setSelectedRecordForDetails(rec)}
              onOpenImport={handleOpenImport}
              onRefresh={handleRefresh}
            />
          )}
        </div>

        {/* Botão Flutuante Homologado no Canto Inferior Direito (+) */}
        <button
          type="button"
          onClick={() => handleOpenImport()}
          className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-950/60 flex items-center justify-center transition-all hover:scale-105 active:scale-95 focus:outline-none focus:ring-4 focus:ring-emerald-500/30"
          title="Nova Importação"
          aria-label="Nova Importação"
        >
          <Plus size={26} />
        </button>

        {/* Modal de Nova Importação */}
        <NecessidadeCompraImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onSuccess={handleImportSuccess}
          currentUserEmail={user?.email || 'operador@caprinexus.com.br'}
          defaultReferenceDate={importModalParams.defaultDate}
        />

        {/* Modal de Detalhes dos Registros */}
        <NecessidadeCompraDetalhesModal
          importRecord={selectedRecordForDetails}
          onClose={() => setSelectedRecordForDetails(null)}
        />
      </ModuleContainer>
    </div>
  );
};

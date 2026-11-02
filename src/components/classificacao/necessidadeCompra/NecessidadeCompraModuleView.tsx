import React, { useState, useEffect, useCallback } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  ShoppingCart, 
  LayoutDashboard, 
  History, 
  Lightbulb, 
  FileText, 
  Plus, 
  RefreshCw 
} from 'lucide-react';
import { NecessidadeCompraDashboardTab } from './tabs/NecessidadeCompraDashboardTab';
import { NecessidadeCompraHistoricoTab } from './tabs/NecessidadeCompraHistoricoTab';
import { NecessidadeCompraImportModal } from './components/NecessidadeCompraImportModal';
import { NecessidadeCompraDetalhesModal } from './components/NecessidadeCompraDetalhesModal';
import { ModuloSugestoesTab } from '../../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../../common/moduleExtras/types';
import { 
  NecessidadeCompraImportRecord, 
  NecessidadeCompraDatasetType 
} from './types';
import { necessidadeCompraService } from '../../../services/necessidadeCompraService';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

const ONDE_SE_APLICA_PRESETS = [
  'Dashboard Geral',
  'Importação de Estoque',
  'Importação CS Exportação',
  'Motor de Cálculo',
  'Histórico de Importações',
  'Filtros e Visualização',
  'Exportação de Relatórios',
  'Outros'
];

type NecessidadeCompraTab = 'dashboard' | 'historico' | 'sugestoes' | 'log';

export const NecessidadeCompraModuleView: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const [activeTab, setActiveTab] = useState<NecessidadeCompraTab>('dashboard');
  const [imports, setImports] = useState<NecessidadeCompraImportRecord[]>([]);
  const [sugestoes, setSugestoes] = useState<ModuloSugestao[]>([]);
  const [logs, setLogs] = useState<ModuloLog[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [selectedRecordForDetails, setSelectedRecordForDetails] = useState<NecessidadeCompraImportRecord | null>(null);
  
  // Parâmetros opcionais para pré-configurar o modal de importação
  const [importModalParams, setImportModalParams] = useState<{
    defaultType?: NecessidadeCompraDatasetType;
    defaultDate?: string;
  }>({});

  // Carrega e assina atualizações do histórico em tempo real
  useEffect(() => {
    const unsubscribeImports = necessidadeCompraService.subscribeImports((items) => {
      setImports(items);
    });
    const unsubscribeSugestoes = necessidadeCompraService.subscribeSugestoes((items) => {
      setSugestoes(items);
    });
    const unsubscribeLogs = necessidadeCompraService.subscribeLogs((items) => {
      setLogs(items);
    });

    return () => {
      unsubscribeImports();
      unsubscribeSugestoes();
      unsubscribeLogs();
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    try {
      const [updatedImports, updatedSugestoes, updatedLogs] = await Promise.all([
        necessidadeCompraService.getImports(),
        necessidadeCompraService.getSugestoes(),
        necessidadeCompraService.getLogs()
      ]);
      setImports(updatedImports);
      setSugestoes(updatedSugestoes);
      setLogs(updatedLogs);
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

  // Handlers para Sugestões
  const handleAddSugestao = async (nova: Omit<ModuloSugestao, 'id'> & { id?: string }) => {
    try {
      await necessidadeCompraService.addSugestao(nova);
      notify.success({ message: 'Sugestão cadastrada com sucesso!' });
    } catch (e: any) {
      notify.error({ message: e?.message || 'Erro ao registrar sugestão' });
    }
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<ModuloSugestao>) => {
    try {
      await necessidadeCompraService.updateSugestao(id, updates);
      notify.success({ message: 'Sugestão atualizada!' });
    } catch (e: any) {
      notify.error({ message: e?.message || 'Erro ao atualizar sugestão' });
    }
  };

  const handleDeleteSugestao = async (id: string) => {
    try {
      await necessidadeCompraService.deleteSugestao(id);
      notify.success({ message: 'Sugestão removida com sucesso!' });
    } catch (e: any) {
      notify.error({ message: e?.message || 'Erro ao remover sugestão' });
    }
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    try {
      await necessidadeCompraService.batchDeleteSugestoes(ids);
      notify.success({ message: `${ids.length} sugestões removidas!` });
    } catch (e: any) {
      notify.error({ message: e?.message || 'Erro ao excluir sugestões em lote' });
    }
  };

  // Handler para Logs
  const handleClearLogs = async () => {
    try {
      await necessidadeCompraService.clearLogs();
      notify.success({ message: 'Histórico de logs limpo com sucesso!' });
    } catch (e: any) {
      notify.error({ message: e?.message || 'Erro ao limpar logs' });
    }
  };

  const handleRegistrarLog = (acao: ModuloLogAcao, titulo: string, detalhes?: string) => {
    const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';
    necessidadeCompraService.addLog(acao, titulo, detalhes, currentUserName).catch(() => {});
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
        {/* Banner Oficial do Módulo (sem breadcrumb anterior) */}
        <ModuleBanner
          title="NECESSIDADE DE COMPRA"
          subtitle="Importação e consolidação diária de Posição do Estoque e CS Exportação para suprimentos"
          icon={<ShoppingCart size={24} className="text-white" />}
          themeColor="amber"
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
        />

        {/* Seletor Oficial de 4 Abas: Dashboard | Histórico | Sugestões | Log */}
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 mb-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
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
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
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

          <button
            type="button"
            onClick={() => setActiveTab('sugestoes')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'sugestoes'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/30'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Lightbulb size={15} />
            <span>Sugestões</span>
            {sugestoes.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300 font-mono">
                {sugestoes.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === 'log'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/30'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileText size={15} />
            <span>Log</span>
            {logs.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-300 font-mono">
                {logs.length}
              </span>
            )}
          </button>
        </div>

        {/* Conteúdo Dinâmico da Aba Ativa */}
        <div className="w-full">
          {activeTab === 'dashboard' && (
            <NecessidadeCompraDashboardTab
              imports={imports}
              onOpenImport={handleOpenImport}
              onViewDetails={(rec) => setSelectedRecordForDetails(rec)}
              onRefresh={handleRefresh}
            />
          )}

          {activeTab === 'historico' && (
            <NecessidadeCompraHistoricoTab
              imports={imports}
              onViewDetails={(rec) => setSelectedRecordForDetails(rec)}
              onOpenImport={handleOpenImport}
              onRefresh={handleRefresh}
            />
          )}

          {activeTab === 'sugestoes' && (
            <ModuloSugestoesTab
              sugestoes={sugestoes}
              onAddSugestao={handleAddSugestao}
              onUpdateSugestao={handleUpdateSugestao}
              onDeleteSugestao={handleDeleteSugestao}
              onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
              ondeSeAplicaPresets={ONDE_SE_APLICA_PRESETS}
              areaName="Necessidade de Compra"
              themeColor="amber"
              onRegistrarLog={handleRegistrarLog}
            />
          )}

          {activeTab === 'log' && (
            <ModuloLogsTab
              logs={logs}
              onClearLogs={handleClearLogs}
              areaName="Necessidade de Compra"
              themeColor="amber"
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

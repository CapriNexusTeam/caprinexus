import React, { useState, useEffect } from 'react';
import { GuiaRebeneficio, GuiaStatus, FilaSubTab, ProducaoApontamento, FilaLog, ReorderDetalhe, FilaSugestao, FilaLogAcao } from '../types';
import { PcpDashboardTab } from './PcpDashboardTab';
import { RebeneficioFilaTab } from './RebeneficioFilaTab';
import { ProdutividadeFilaTab } from './ProdutividadeFilaTab';
import { FilaSugestoesTab } from './FilaSugestoesTab';
import { LogsFilaTab } from './LogsFilaTab';
import { FilaCadastrosTab } from './FilaCadastrosTab';
import { ItemCadastroFila, loadStoredDepositantes, loadStoredAspectos } from '../cadastrosData';
import { ApresentacaoFilaModal } from '../components/ApresentacaoFilaModal';
import { FilaSenhaModal } from '../components/FilaSenhaModal';
import { MercadoInternoProcessosView } from '../mercadoInterno/MercadoInternoProcessosView';
import { LayoutDashboard, Layers, ListOrdered, TrendingUp, Lightbulb, FileText, Tv, Eye, Sliders } from 'lucide-react';

interface FilaMaquinacaoTabProps {
  guias: GuiaRebeneficio[];
  apontamentos?: ProducaoApontamento[];
  logs?: FilaLog[];
  sugestoes?: FilaSugestao[];
  depositantesCadastrados?: ItemCadastroFila[];
  aspectosCadastrados?: ItemCadastroFila[];
  onAddDepositante?: (nome: string) => void;
  onEditDepositante?: (id: string, novoNome: string) => void;
  onToggleDepositante?: (id: string) => void;
  onDeleteDepositante?: (id: string) => void;
  onAddAspecto?: (nome: string) => void;
  onEditAspecto?: (id: string, novoNome: string) => void;
  onToggleAspecto?: (id: string) => void;
  onDeleteAspecto?: (id: string) => void;
  onAddGuia: (guia: Omit<GuiaRebeneficio, 'id'>) => void;
  onBatchAddGuias: (guias: Omit<GuiaRebeneficio, 'id'>[]) => void;
  onUpdateGuia: (guia: GuiaRebeneficio) => void;
  onDeleteGuia: (id: string) => void;
  onStatusChange: (id: string, newStatus: GuiaStatus) => void;
  onReorderGuias?: (guias: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => void;
  onAddApontamento?: (apontamento: Omit<ProducaoApontamento, 'id'>) => void;
  onUpdateApontamento?: (apontamento: ProducaoApontamento) => void;
  onDeleteApontamento?: (id: string) => void;
  onAddSugestao?: (sugestao: Omit<FilaSugestao, 'id'> & { id?: string }) => Promise<void>;
  onUpdateSugestao?: (id: string, updates: Partial<FilaSugestao>) => Promise<void>;
  onDeleteSugestao?: (id: string) => Promise<void>;
  onBatchDeleteSugestoes?: (ids: string[]) => Promise<void>;
  onRegistrarLog?: (acao: FilaLogAcao, titulo: string, detalhes?: string) => void;
  onClearLogs?: () => void;
  currentUser?: string;
  activeSubTab?: FilaSubTab;
  onSubTabChange?: (subTab: FilaSubTab) => void;
  operacaoNome?: string;
  operacaoTipo?: 'RECEBIMENTO' | 'EXPEDICAO' | 'REBENEFICIO';
  subTipo?: 'MERCADO_INTERNO' | 'EXPORTACAO';
  themeColor?: 'amber' | 'cyan' | 'emerald';
}

export const FilaMaquinacaoTab: React.FC<FilaMaquinacaoTabProps> = ({
  guias,
  apontamentos = [],
  logs = [],
  sugestoes = [],
  depositantesCadastrados,
  aspectosCadastrados,
  onAddDepositante = () => {},
  onEditDepositante = () => {},
  onToggleDepositante = () => {},
  onDeleteDepositante = () => {},
  onAddAspecto = () => {},
  onEditAspecto = () => {},
  onToggleAspecto = () => {},
  onDeleteAspecto = () => {},
  operacaoNome = 'Rebenefício',
  operacaoTipo = 'REBENEFICIO',
  subTipo,
  themeColor = 'amber',
  onAddGuia,
  onBatchAddGuias,
  onUpdateGuia,
  onDeleteGuia,
  onStatusChange,
  onReorderGuias,
  onAddApontamento = () => {},
  onUpdateApontamento = () => {},
  onDeleteApontamento = () => {},
  onAddSugestao = async () => {},
  onUpdateSugestao = async () => {},
  onDeleteSugestao = async () => {},
  onBatchDeleteSugestoes,
  onRegistrarLog,
  onClearLogs,
  currentUser = 'Operador',
  activeSubTab,
  onSubTabChange
}) => {
  // A sub-aba ativa é recuperada do localStorage para garantir persistência após reload/atualização
  const [localSubTab, setLocalSubTab] = useState<FilaSubTab>(() => {
    try {
      const saved = localStorage.getItem('talos_fila_maquinacao_subtab');
      if (saved && ['pcp_dashboard', 'sequencia', 'produtividade', 'sugestoes', 'logs', 'cadastros'].includes(saved)) {
        return saved as FilaSubTab;
      }
    } catch {}
    return 'pcp_dashboard';
  });
  const subTab = activeSubTab || localSubTab;
  const [isApresentacaoOpen, setIsApresentacaoOpen] = useState(false);
  const [isSenhaCadastroOpen, setIsSenhaCadastroOpen] = useState(false);

  // Auto-reabertura do Modo Apresentação caso o sistema tenha sido atualizado silenciosamente na TV
  useEffect(() => {
    const shouldReopen = sessionStorage.getItem('talos_reopen_modo_apresentacao');
    if (shouldReopen === 'true') {
      sessionStorage.removeItem('talos_reopen_modo_apresentacao');
      setIsApresentacaoOpen(true);
      try {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {}
    }
  }, []);

  const handleSubTabChange = (newSubTab: FilaSubTab) => {
    if (onSubTabChange) {
      onSubTabChange(newSubTab);
    } else {
      setLocalSubTab(newSubTab);
    }
    window.dispatchEvent(new CustomEvent('talos_navigation_change', { detail: { type: 'subtab', tabId: newSubTab } }));
  };

  const guiasAtivasCount = guias.filter(
    g => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado'
  ).length;

  const sugestoesPendentesCount = sugestoes.filter(s => s.status === 'PENDENTE').length;

  return (
    <div className="space-y-6">
      {/* Sub-Navegação Interna da Fila de Maquinação com 5 Abas Oficiais */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        {/* Menu Superior Otimizado: flexível e responsivo */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
          {/* Sub-Aba 1: PCP e Simuladores */}
          <button
            type="button"
            onClick={() => handleSubTabChange('pcp_dashboard')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'pcp_dashboard'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={15} className="shrink-0" />
            <span className="truncate">PCP e Simulador</span>
          </button>

          {/* Sub-Aba 2: Sequência de Rebenefício ou Processos de Mercado Interno */}
          <button
            type="button"
            onClick={() => handleSubTabChange('sequencia_fila')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'sequencia_fila'
                ? themeColor === 'cyan'
                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                  : themeColor === 'emerald'
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                  : 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ListOrdered size={15} className="shrink-0" />
            <span className="truncate">{subTipo === 'MERCADO_INTERNO' ? 'Processos e Fila' : 'Sequência'}</span>
            {subTipo !== 'MERCADO_INTERNO' && guiasAtivasCount > 0 && (
              <span className={`text-xs font-mono font-bold shrink-0 ${
                subTab === 'sequencia_fila' ? 'text-amber-100' : 'text-amber-600 dark:text-amber-400'
              }`}>
                {guiasAtivasCount}
              </span>
            )}
          </button>

          {/* Sub-Aba 3: Produtividade Diária */}
          <button
            type="button"
            onClick={() => handleSubTabChange('produtividade')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'produtividade'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp size={15} className="shrink-0" />
            <span className="truncate">Produtividade</span>
            {apontamentos.length > 0 && (
              <span className={`text-xs font-mono font-bold shrink-0 ${
                subTab === 'produtividade' ? 'text-amber-100' : 'text-slate-500 dark:text-slate-400'
              }`}>
                {apontamentos.length}
              </span>
            )}
          </button>

          {/* Sub-Aba 4: Cadastro Centralizado (Depositantes e Aspectos) - Protegido por Senha */}
          <button
            type="button"
            onClick={() => {
              if (subTab === 'cadastros') return;
              setIsSenhaCadastroOpen(true);
            }}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'cadastros'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sliders size={15} className="shrink-0" />
            <span className="truncate">Cadastro</span>
          </button>

          {/* Sub-Aba 5: Sugestões (Exibe contador SOMENTE quando houver pendentes) */}
          <button
            type="button"
            onClick={() => handleSubTabChange('sugestoes')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'sugestoes'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30 btn-sugestoes-pulse-active'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 btn-sugestoes-pulse'
            }`}
          >
            <Lightbulb size={15} className="shrink-0" />
            <span className="truncate">Sugestões</span>
            {sugestoesPendentesCount > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                subTab === 'sugestoes' ? 'bg-white/25 text-white' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
              }`}>
                {sugestoesPendentesCount}
              </span>
            )}
          </button>

          {/* Sub-Aba 6: Logs de Atividade */}
          <button
            type="button"
            onClick={() => handleSubTabChange('logs')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 cursor-pointer select-none ${
              subTab === 'logs'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileText size={15} className="shrink-0" />
            <span className="truncate">Logs</span>
            {logs.length > 0 && (
              <span className={`text-xs font-mono font-bold shrink-0 ${
                subTab === 'logs' ? 'text-amber-100' : 'text-slate-500 dark:text-slate-400'
              }`}>
                {logs.length}
              </span>
            )}
          </button>
        </div>

        {/* Botão de Modo Apresentação / Painel TV com alinhamento e toque fácil em mobile */}
        <div className="flex items-center shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setIsApresentacaoOpen(true);
              try {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                }
              } catch {
                // Silently handle if browser blocks
              }
            }}
            className={`w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer bg-slate-900 hover:bg-slate-800 text-white shadow-md shadow-slate-900/20 shrink-0 ${
              themeColor === 'cyan'
                ? 'dark:bg-cyan-600 dark:hover:bg-cyan-500 dark:shadow-cyan-600/20'
                : themeColor === 'emerald'
                ? 'dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:shadow-emerald-600/20'
                : 'dark:bg-amber-600 dark:hover:bg-amber-500 dark:shadow-amber-600/20'
            }`}
            title={`Abrir Dashboard de Apresentação em Tela Cheia para ${operacaoNome} (ESC para fechar)`}
          >
            <Tv size={15} className={
              themeColor === 'cyan' 
                ? 'text-cyan-400 dark:text-white' 
                : themeColor === 'emerald'
                ? 'text-emerald-400 dark:text-white'
                : 'text-amber-400 dark:text-white'
            } />
            <span>Modo Apresentação — {operacaoNome}</span>
          </button>
        </div>
      </div>

      {/* Renderização da Sub-Aba Selecionada */}
      <div>
        {subTab === 'pcp_dashboard' && (
          <PcpDashboardTab
            guias={guias}
            apontamentos={apontamentos}
            onNavigateToFila={() => handleSubTabChange('sequencia_fila')}
            operacaoNome={operacaoNome}
            operacaoTipo={operacaoTipo}
            subTipo={subTipo}
          />
        )}

        {subTab === 'sequencia_fila' && (
          subTipo === 'MERCADO_INTERNO' ? (
            <MercadoInternoProcessosView currentUser={currentUser} />
          ) : (
            <RebeneficioFilaTab
              guias={guias}
              apontamentos={apontamentos}
              logs={logs}
              themeColor={themeColor}
              depositantesCadastrados={depositantesCadastrados}
              aspectosCadastrados={aspectosCadastrados}
              onAddGuia={onAddGuia}
              onBatchAddGuias={onBatchAddGuias}
              onUpdateGuia={onUpdateGuia}
              onDeleteGuia={onDeleteGuia}
              onStatusChange={onStatusChange}
              onReorderGuias={onReorderGuias}
              operacaoNome={operacaoNome}
              operacaoTipo={operacaoTipo}
              subTipo={subTipo}
            />
          )
        )}

        {subTab === 'produtividade' && (
          <ProdutividadeFilaTab
            guias={guias}
            apontamentos={apontamentos}
            onAddApontamento={onAddApontamento}
            onUpdateApontamento={onUpdateApontamento}
            onDeleteApontamento={onDeleteApontamento}
            currentUser={currentUser}
            operacaoNome={operacaoNome}
            operacaoTipo={operacaoTipo}
            subTipo={subTipo}
          />
        )}

        {subTab === 'sugestoes' && (
          <FilaSugestoesTab
            sugestoes={sugestoes}
            onAddSugestao={onAddSugestao}
            onUpdateSugestao={onUpdateSugestao}
            onDeleteSugestao={onDeleteSugestao}
            onBatchDeleteSugestoes={onBatchDeleteSugestoes}
            onRegistrarLog={onRegistrarLog}
          />
        )}

        {subTab === 'logs' && (
          <LogsFilaTab
            logs={logs}
            onClearLogs={onClearLogs}
          />
        )}

        {subTab === 'cadastros' && (
          <FilaCadastrosTab
            depositantes={depositantesCadastrados || loadStoredDepositantes()}
            aspectos={aspectosCadastrados || loadStoredAspectos()}
            onAddDepositante={onAddDepositante}
            onEditDepositante={onEditDepositante}
            onToggleDepositante={onToggleDepositante}
            onDeleteDepositante={onDeleteDepositante}
            onAddAspecto={onAddAspecto}
            onEditAspecto={onEditAspecto}
            onToggleAspecto={onToggleAspecto}
            onDeleteAspecto={onDeleteAspecto}
          />
        )}
      </div>

      {/* Modal Fullscreen de Dashboard de Apresentação para TV */}
      <ApresentacaoFilaModal
        isOpen={isApresentacaoOpen}
        onClose={() => setIsApresentacaoOpen(false)}
        guias={guias}
        apontamentos={apontamentos}
        themeColor={themeColor}
        tvLabel={`MODO APRESENTAÇÃO ${operacaoNome.toUpperCase()}`}
        tituloPainel={
          operacaoNome === 'Recebimento' 
            ? 'PAINEL OPERACIONAL DE RECEBIMENTO' 
            : operacaoNome === 'Expedição' 
            ? 'PAINEL OPERACIONAL DE EXPEDIÇÃO' 
            : 'PAINEL OPERACIONAL DE MAQUINAÇÃO E CONTROLE DE FILA'
        }
      />

      {/* Modal de Senha para Acesso à Aba Cadastro */}
      <FilaSenhaModal
        isOpen={isSenhaCadastroOpen}
        onClose={() => setIsSenhaCadastroOpen(false)}
        onSuccess={() => {
          setIsSenhaCadastroOpen(false);
          handleSubTabChange('cadastros');
        }}
        acaoNome="Acessar Central de Cadastros"
        descricao="Informe a senha de autorização para acessar a Central de Cadastros de Depositantes e Aspectos da Fila."
        requiredPassword="REBENEFICIO"
      />
    </div>
  );
};

// src/components/projetos/ProjetosPdcaModuleView.tsx
// Módulo Oficial: Gestão → Projetos e Melhoria Contínua (Ciclo PDCA)
// Sistema: Caprinexus

import React, { useState, useEffect } from 'react';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca
} from '../../types/projetosPdcaTypes';
import { AppUser } from '../../types';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import {
  subscribeProjetosPdca,
  subscribeAtividadesPdca,
  subscribeIndicadoresPdca,
  subscribeMedicoesPdca,
  ensureDemonstrativoProjeto,
  verificarAlertasProjetosPdca
} from '../../services/projetosPdcaData';
import { auth } from '../../services/firebaseConfig';
import { exportarProjetosPdcaExcel } from '../../services/projetosPdcaExport';

// Abas do Módulo
import { ProjetosPainelPdcaTab } from './tabs/ProjetosPainelPdcaTab';
import { ProjetosListaTab } from './tabs/ProjetosListaTab';
import { ProjetosAtividadesTab } from './tabs/ProjetosAtividadesTab';
import { ProjetosIndicadoresTab } from './tabs/ProjetosIndicadoresTab';
import { ProjetosMedicoesTab } from './tabs/ProjetosMedicoesTab';
import { ProjetosPainelResultadosTab } from './tabs/ProjetosPainelResultadosTab';
import { ProjetosGuiaInstrucoesTab } from './tabs/ProjetosGuiaInstrucoesTab';

// Modais do Módulo
import { ProjetoFormModal } from './modals/ProjetoFormModal';
import { ProjetoDetalhesModal } from './modals/ProjetoDetalhesModal';
import { AtividadeFormModal } from './modals/AtividadeFormModal';
import { IndicadorFormModal } from './modals/IndicadorFormModal';
import { MedicaoFormModal } from './modals/MedicaoFormModal';

import {
  Target,
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Activity,
  BarChart3,
  BookOpen,
  Plus,
  FileSpreadsheet,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';

interface ProjetosPdcaModuleViewProps {
  user?: AppUser;
  currentUser?: AppUser;
  users?: AppUser[];
  goBack?: () => void;
  canGoBack?: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  projects?: any;
}

export type ProjetosTabType =
  | 'painel_pdca'
  | 'projetos'
  | 'atividades'
  | 'indicadores'
  | 'medicoes'
  | 'resultados'
  | 'guia';

export type ResourceLoadStatus =
  | 'authenticating'
  | 'loading'
  | 'loaded_with_data'
  | 'loaded_empty'
  | 'error';

function classifyFirestoreError(err: any, recurso: string): string {
  const msg = err?.message || String(err);
  const code = err?.code || '';
  if (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  ) {
    return `Permissão insuficiente no Firestore para acessar ${recurso}. Verifique se o perfil atual possui autorização nas regras de segurança.`;
  }
  if (
    code === 'unavailable' ||
    (typeof navigator !== 'undefined' && !navigator.onLine) ||
    msg.includes('offline') ||
    msg.includes('network')
  ) {
    return `Conexão indisponível ou instável ao sincronizar ${recurso}. Verifique sua conexão e tente novamente.`;
  }
  return `Erro ao sincronizar ${recurso}: ${msg}`;
}

export const ProjetosPdcaModuleView: React.FC<ProjetosPdcaModuleViewProps> = ({
  user,
  currentUser: propCurrentUser,
  users = [],
  goBack,
  canGoBack,
  logAction,
  addNotification
}) => {
  // Usuário ativo
  const activeUser = user || propCurrentUser;
  const safeCurrentUser: AppUser = activeUser || {
    id: 'anonymous',
    username: 'visitante',
    name: 'Visitante',
    email: 'visitante@caprinexus.com.br',
    role: 'requester'
  };

  // Aba ativa
  const [activeTab, setActiveTab] = useState<ProjetosTabType>('painel_pdca');

  // Estados de dados em tempo real
  const [projetos, setProjetos] = useState<ProjetoPdca[]>([]);
  const [atividades, setAtividades] = useState<AtividadePdca[]>([]);
  const [indicadores, setIndicadores] = useState<IndicadorPdca[]>([]);
  const [medicoes, setMedicoes] = useState<MedicaoPdca[]>([]);

  // Estados granulares de carregamento por recurso (Seção 4 do Escopo)
  const [projetosStatus, setProjetosStatus] = useState<ResourceLoadStatus>('authenticating');
  const [atividadesStatus, setAtividadesStatus] = useState<ResourceLoadStatus>('authenticating');
  const [indicadoresStatus, setIndicadoresStatus] = useState<ResourceLoadStatus>('authenticating');
  const [medicoesStatus, setMedicoesStatus] = useState<ResourceLoadStatus>('authenticating');

  const [projetosError, setProjetosError] = useState<string | null>(null);
  const [atividadesError, setAtividadesError] = useState<string | null>(null);
  const [indicadoresError, setIndicadoresError] = useState<string | null>(null);
  const [medicoesError, setMedicoesError] = useState<string | null>(null);

  const [retryTrigger, setRetryTrigger] = useState(0);

  // Estados dos Modais
  const [isNovoProjetoOpen, setIsNovoProjetoOpen] = useState(false);
  const [projetoEmEdicao, setProjetoEmEdicao] = useState<ProjetoPdca | null>(null);
  const [projetoDetalhes, setProjetoDetalhes] = useState<ProjetoPdca | null>(null);

  const [isNovaAtividadeOpen, setIsNovaAtividadeOpen] = useState(false);
  const [atividadeEmEdicao, setAtividadeEmEdicao] = useState<AtividadePdca | null>(null);
  const [atividadeProjetoPreSelecionadoId, setAtividadeProjetoPreSelecionadoId] = useState<string | undefined>();

  const [isNovoIndicadorOpen, setIsNovoIndicadorOpen] = useState(false);
  const [indicadorEmEdicao, setIndicadorEmEdicao] = useState<IndicadorPdca | null>(null);
  const [indicadorProjetoPreSelecionadoId, setIndicadorProjetoPreSelecionadoId] = useState<string | undefined>();

  const [isNovaMedicaoOpen, setIsNovaMedicaoOpen] = useState(false);
  const [medicaoIndicadorPreSelecionado, setMedicaoIndicadorPreSelecionado] = useState<IndicadorPdca | null>(null);

  // Gatilho controlado de reconexão / retry por recurso
  const handleRetry = (target: 'all' | 'projetos' | 'atividades' | 'indicadores' | 'medicoes' = 'all') => {
    if (target === 'all' || target === 'projetos') {
      setProjetosStatus('loading');
      setProjetosError(null);
    }
    if (target === 'all' || target === 'atividades') {
      setAtividadesStatus('loading');
      setAtividadesError(null);
    }
    if (target === 'all' || target === 'indicadores') {
      setIndicadoresStatus('loading');
      setIndicadoresError(null);
    }
    if (target === 'all' || target === 'medicoes') {
      setMedicoesStatus('loading');
      setMedicoesError(null);
    }
    setRetryTrigger(c => c + 1);
  };

  // 1. Inicialização e Subscrição em Tempo Real Resiliente com Auth Awareness
  useEffect(() => {
    let isMounted = true;
    let unsubProjetos: (() => void) | null = null;
    let unsubAtividades: (() => void) | null = null;
    let unsubIndicadores: (() => void) | null = null;
    let unsubMedicoes: (() => void) | null = null;

    const unsubAuth = auth.onAuthStateChanged(fbUser => {
      if (!isMounted) return;

      if (!fbUser) {
        if (safeCurrentUser.id !== 'anonymous') {
          // Token do Firebase em processo de sincronização/restauração pelo AuthContext
          setProjetosStatus('authenticating');
          setAtividadesStatus('authenticating');
          setIndicadoresStatus('authenticating');
          setMedicoesStatus('authenticating');
          return;
        } else {
          setProjetosStatus('error');
          setProjetosError('Sessão não autenticada no Firebase. Conecte-se para visualizar os dados do PDCA.');
          return;
        }
      }

      // Sessão autenticada no Firebase
      setProjetosStatus(prev => (prev === 'authenticating' ? 'loading' : prev));
      setAtividadesStatus(prev => (prev === 'authenticating' ? 'loading' : prev));
      setIndicadoresStatus(prev => (prev === 'authenticating' ? 'loading' : prev));
      setMedicoesStatus(prev => (prev === 'authenticating' ? 'loading' : prev));

      // Verificação idempotente e desvinculada do PRJ-000 demonstrativo
      ensureDemonstrativoProjeto(safeCurrentUser).catch(err => {
        console.warn('[ProjetosPDCA] Aviso não-impeditivo ao verificar demonstrativo:', err);
      });

      // 1. Assinatura de Projetos
      if (unsubProjetos) unsubProjetos();
      unsubProjetos = subscribeProjetosPdca(
        projs => {
          if (!isMounted) return;
          setProjetos(projs);
          setProjetosError(null);
          setProjetosStatus(projs.length > 0 ? 'loaded_with_data' : 'loaded_empty');
        },
        err => {
          if (!isMounted) return;
          setProjetosStatus('error');
          setProjetosError(classifyFirestoreError(err, 'projetos'));
        }
      );

      // 2. Assinatura de Atividades
      if (unsubAtividades) unsubAtividades();
      unsubAtividades = subscribeAtividadesPdca(
        ativs => {
          if (!isMounted) return;
          setAtividades(ativs);
          setAtividadesError(null);
          setAtividadesStatus(ativs.length > 0 ? 'loaded_with_data' : 'loaded_empty');
        },
        err => {
          if (!isMounted) return;
          setAtividadesStatus('error');
          setAtividadesError(classifyFirestoreError(err, 'atividades PDCA'));
        }
      );

      // 3. Assinatura de Indicadores
      if (unsubIndicadores) unsubIndicadores();
      unsubIndicadores = subscribeIndicadoresPdca(
        inds => {
          if (!isMounted) return;
          setIndicadores(inds);
          setIndicadoresError(null);
          setIndicadoresStatus(inds.length > 0 ? 'loaded_with_data' : 'loaded_empty');
        },
        err => {
          if (!isMounted) return;
          setIndicadoresStatus('error');
          setIndicadoresError(classifyFirestoreError(err, 'indicadores de desempenho'));
        }
      );

      // 4. Assinatura de Medições
      if (unsubMedicoes) unsubMedicoes();
      unsubMedicoes = subscribeMedicoesPdca(
        meds => {
          if (!isMounted) return;
          setMedicoes(meds);
          setMedicoesError(null);
          setMedicoesStatus(meds.length > 0 ? 'loaded_with_data' : 'loaded_empty');
        },
        err => {
          if (!isMounted) return;
          setMedicoesStatus('error');
          setMedicoesError(classifyFirestoreError(err, 'medições periódicas'));
        }
      );
    });

    return () => {
      isMounted = false;
      unsubAuth();
      if (unsubProjetos) unsubProjetos();
      if (unsubAtividades) unsubAtividades();
      if (unsubIndicadores) unsubIndicadores();
      if (unsubMedicoes) unsubMedicoes();
    };
  }, [safeCurrentUser.id, retryTrigger]);

  // 2. Verificação de Alertas e Notificações Periódicas (Projetos Reais Apenas)
  useEffect(() => {
    if (projetos.length > 0 && atividades.length > 0 && safeCurrentUser.id !== 'anonymous') {
      verificarAlertasProjetosPdca(projetos, atividades, indicadores, medicoes).catch(err => {
        console.warn('Aviso ao verificar alertas de projetos:', err);
      });
    }
  }, [projetos, atividades, indicadores, medicoes, safeCurrentUser]);

  // Se houver um projeto em detalhes aberto, mantê-lo sincronizado com a lista em tempo real
  useEffect(() => {
    if (projetoDetalhes) {
      const atualizado = projetos.find(p => p.id === projetoDetalhes.id);
      if (atualizado) {
        setProjetoDetalhes(atualizado);
      }
    }
  }, [projetos]);

  // Exportação consolidada para Excel com validação preventiva de integridade
  const handleExportarExcelConsolidado = () => {
    if (projetosStatus === 'loading' || projetosStatus === 'authenticating') {
      if (addNotification) {
        addNotification('Aguarde o término da sincronização dos projetos antes de exportar.', 'info');
      } else {
        alert('Aguarde o término da sincronização dos projetos antes de exportar.');
      }
      return;
    }

    if (projetosStatus === 'error') {
      const msg = `Não é possível exportar: ${projetosError || 'falha no carregamento dos projetos.'}`;
      if (addNotification) {
        addNotification(msg, 'error');
      } else {
        alert(msg);
      }
      return;
    }

    if (projetos.length === 0) {
      if (addNotification) {
        addNotification('Nenhum projeto cadastrado para exportação.', 'info');
      } else {
        alert('Nenhum projeto cadastrado para exportação.');
      }
      return;
    }

    try {
      exportarProjetosPdcaExcel(projetos, atividades, indicadores, medicoes);
      if (addNotification) {
        addNotification('Planilha de projetos exportada com sucesso.', 'success');
      }
    } catch (err: any) {
      if (addNotification) {
        addNotification(`Erro ao exportar planilha: ${err.message}`, 'error');
      } else {
        alert(`Erro ao exportar: ${err.message}`);
      }
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Background Temático Homologado conforme Diretriz do Sistema */}
      <div
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        <img
          src="/plano_acao_bg.jpg?v=1"
          alt=""
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65" />
        <div className="absolute inset-0 bg-radial from-blue-500/5 via-transparent to-slate-950/70" />
      </div>

      <ModuleContainer className="relative z-10">
        {/* Banner do Módulo */}
        <ModuleBanner
          title="Projetos e Melhoria Contínua"
          subtitle="Gestão Metodológica PDCA, Acompanhamento de Metas e Desempenho Operacional"
          badgeText="Ciclo PDCA"
          icon={<Target size={26} className="text-white" />}
          themeColor="blue"
          backgroundImage="/plano_acao_bg.jpg?v=1"
          onBack={canGoBack && goBack ? goBack : undefined}
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleExportarExcelConsolidado}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md border border-white/15 transition shadow-sm"
              >
                <FileSpreadsheet size={15} />
                <span className="hidden sm:inline">Exportar Planilha Completa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProjetoEmEdicao(null);
                  setIsNovoProjetoOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition"
              >
                <Plus size={16} />
                <span>Novo Projeto</span>
              </button>
            </div>
          }
        />

        {/* Barra de Navegação entre as 7 Abas */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1.5 shadow-sm overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1 min-w-max">
            <button
              type="button"
              onClick={() => setActiveTab('painel_pdca')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'painel_pdca'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard size={16} />
              <span>Painel PDCA</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('projetos')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'projetos'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FolderKanban size={16} />
              <span>Projetos ({projetos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('atividades')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'atividades'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <CheckSquare size={16} />
              <span>Atividades PDCA ({atividades.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('indicadores')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'indicadores'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Target size={16} />
              <span>Indicadores ({indicadores.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('medicoes')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'medicoes'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Activity size={16} />
              <span>Medições ({medicoes.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('resultados')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'resultados'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 size={16} />
              <span>Painel de Resultados</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guia')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'guia'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen size={16} />
              <span>Guia PDCA e Instruções</span>
            </button>
          </div>
        </div>

        {/* RENDERIZAÇÃO DESVINCULADA E RESILIENTE DAS ABAS */}

        {/* 1. Guia PDCA e Instruções: 100% independente de consultas ao Firestore */}
        {activeTab === 'guia' && (
          <ProjetosGuiaInstrucoesTab />
        )}

        {/* 2. Abas Operacionais com Tratamento Granular de Estados e Resiliência */}
        {activeTab !== 'guia' && (
          <div className="space-y-6">
            {/* Banner de Erro com Diagnóstico e Recuperação por Botão "Tentar Novamente" */}
            {(((activeTab === 'painel_pdca' || activeTab === 'projetos') && projetosStatus === 'error') ||
              (activeTab === 'atividades' && atividadesStatus === 'error') ||
              (activeTab === 'indicadores' && indicadoresStatus === 'error') ||
              (activeTab === 'medicoes' && medicoesStatus === 'error') ||
              (activeTab === 'resultados' && (indicadoresStatus === 'error' || medicoesStatus === 'error'))) && (
              <div className="p-6 bg-rose-500/10 border border-rose-500/25 rounded-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl shrink-0 mt-0.5">
                    <AlertTriangle size={22} />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <h4 className="text-sm font-bold text-rose-800 dark:text-rose-300">
                      Não foi possível sincronizar os dados desta aba
                    </h4>
                    <p className="text-xs text-rose-700/90 dark:text-rose-300/80 leading-relaxed">
                      {activeTab === 'painel_pdca' || activeTab === 'projetos'
                        ? projetosError
                        : activeTab === 'atividades'
                        ? atividadesError
                        : activeTab === 'indicadores'
                        ? indicadoresError
                        : activeTab === 'medicoes'
                        ? medicoesError
                        : indicadoresError || medicoesError}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleRetry(
                        activeTab === 'painel_pdca' || activeTab === 'projetos'
                          ? 'projetos'
                          : activeTab === 'atividades'
                          ? 'atividades'
                          : activeTab === 'indicadores'
                          ? 'indicadores'
                          : activeTab === 'medicoes'
                          ? 'medicoes'
                          : 'all'
                      )
                    }
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-sm shrink-0"
                  >
                    <RefreshCw size={14} />
                    <span>Tentar novamente</span>
                  </button>
                </div>
              </div>
            )}

            {/* Spinner Localizado Apenas Enquanto o Recurso Primário Carrega Sem Cache Prévio */}
            {(((activeTab === 'painel_pdca' || activeTab === 'projetos') &&
              (projetosStatus === 'loading' || projetosStatus === 'authenticating') &&
              projetos.length === 0) ||
              (activeTab === 'atividades' &&
                (atividadesStatus === 'loading' || atividadesStatus === 'authenticating') &&
                atividades.length === 0) ||
              (activeTab === 'indicadores' &&
                (indicadoresStatus === 'loading' || indicadoresStatus === 'authenticating') &&
                indicadores.length === 0) ||
              (activeTab === 'medicoes' &&
                (medicoesStatus === 'loading' || medicoesStatus === 'authenticating') &&
                medicoes.length === 0) ||
              (activeTab === 'resultados' &&
                (indicadoresStatus === 'loading' || indicadoresStatus === 'authenticating') &&
                indicadores.length === 0)) && (
              <div className="p-16 flex flex-col items-center justify-center text-center space-y-4 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {projetosStatus === 'authenticating'
                      ? 'Verificando credenciais e permissões de acesso...'
                      : 'Sincronizando projetos e indicadores PDCA...'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Conectando com o banco de dados oficial do sistema.
                  </p>
                </div>
              </div>
            )}

            {/* Aviso Secundário Não-Bloqueante se Recurso Auxiliar Falhar */}
            {(activeTab === 'painel_pdca' || activeTab === 'projetos') &&
              projetosStatus !== 'error' &&
              (atividadesError || indicadoresError || medicoesError) && (
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-200 text-xs">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      Aviso: Alguns indicadores ou atividades auxiliares estão com sincronização pendente. Os projetos continuam disponíveis.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRetry('all')}
                    className="flex items-center gap-1 font-bold underline hover:no-underline ml-2 shrink-0"
                  >
                    <RefreshCw size={13} />
                    <span>Sincronizar</span>
                  </button>
                </div>
              )}

            {/* Painel PDCA Executivo */}
            {activeTab === 'painel_pdca' &&
              projetosStatus !== 'error' &&
              (projetosStatus !== 'loading' || projetos.length > 0) && (
                projetosStatus === 'loaded_empty' ? (
                  <div className="p-12 text-center space-y-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 mx-auto flex items-center justify-center">
                      <FolderKanban size={24} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                        Nenhum projeto cadastrado ainda
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        Comece cadastrando o primeiro projeto de melhoria contínua da sua área ou consulte as boas práticas no Guia PDCA.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setProjetoEmEdicao(null);
                          setIsNovoProjetoOpen(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition"
                      >
                        <Plus size={15} />
                        <span>Novo Projeto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('guia')}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition"
                      >
                        <BookOpen size={15} />
                        <span>Abrir Guia PDCA</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <ProjetosPainelPdcaTab
                    projetos={projetos}
                    atividades={atividades}
                    indicadores={indicadores}
                    medicoes={medicoes}
                    onOpenNovoProjeto={() => {
                      setProjetoEmEdicao(null);
                      setIsNovoProjetoOpen(true);
                    }}
                    onSelectProjeto={proj => setProjetoDetalhes(proj)}
                  />
                )
              )}

            {/* Lista e Filtros de Projetos */}
            {activeTab === 'projetos' &&
              projetosStatus !== 'error' &&
              (projetosStatus !== 'loading' || projetos.length > 0) && (
                <ProjetosListaTab
                  projetos={projetos}
                  atividades={atividades}
                  indicadores={indicadores}
                  medicoes={medicoes}
                  onOpenNovoProjeto={() => {
                    setProjetoEmEdicao(null);
                    setIsNovoProjetoOpen(true);
                  }}
                  onSelectProjeto={proj => setProjetoDetalhes(proj)}
                />
              )}

            {/* Atividades PDCA */}
            {activeTab === 'atividades' &&
              atividadesStatus !== 'error' &&
              (atividadesStatus !== 'loading' || atividades.length > 0) && (
                <ProjetosAtividadesTab
                  atividades={atividades}
                  projetos={projetos}
                  currentUser={safeCurrentUser}
                  onOpenNovaAtividade={projId => {
                    setAtividadeEmEdicao(null);
                    setAtividadeProjetoPreSelecionadoId(projId);
                    setIsNovaAtividadeOpen(true);
                  }}
                  onSelectAtividade={(ativ, proj) => {
                    setAtividadeEmEdicao(ativ);
                    setAtividadeProjetoPreSelecionadoId(proj.id);
                    setIsNovaAtividadeOpen(true);
                  }}
                />
              )}

            {/* Indicadores de Desempenho */}
            {activeTab === 'indicadores' &&
              indicadoresStatus !== 'error' &&
              (indicadoresStatus !== 'loading' || indicadores.length > 0) && (
                <ProjetosIndicadoresTab
                  indicadores={indicadores}
                  projetos={projetos}
                  medicoes={medicoes}
                  currentUser={safeCurrentUser}
                  onOpenNovoIndicador={projId => {
                    setIndicadorEmEdicao(null);
                    setIndicadorProjetoPreSelecionadoId(projId);
                    setIsNovoIndicadorOpen(true);
                  }}
                  onEditarIndicador={(ind, proj) => {
                    setIndicadorEmEdicao(ind);
                    setIndicadorProjetoPreSelecionadoId(proj.id);
                    setIsNovoIndicadorOpen(true);
                  }}
                  onLancarMedicao={(ind, _proj) => {
                    setMedicaoIndicadorPreSelecionado(ind);
                    setIsNovaMedicaoOpen(true);
                  }}
                />
              )}

            {/* Medições Periódicas */}
            {activeTab === 'medicoes' &&
              medicoesStatus !== 'error' &&
              (medicoesStatus !== 'loading' || medicoes.length > 0) && (
                <ProjetosMedicoesTab
                  medicoes={medicoes}
                  indicadores={indicadores}
                  projetos={projetos}
                  currentUser={safeCurrentUser}
                  onOpenNovaMedicao={() => {
                    setMedicaoIndicadorPreSelecionado(null);
                    setIsNovaMedicaoOpen(true);
                  }}
                />
              )}

            {/* Painel Consolidado de Resultados */}
            {activeTab === 'resultados' &&
              indicadoresStatus !== 'error' &&
              medicoesStatus !== 'error' && (
                <ProjetosPainelResultadosTab
                  indicadores={indicadores}
                  projetos={projetos}
                  medicoes={medicoes}
                />
              )}
          </div>
        )}

        {/* MODAIS GLOBAIS DO MÓDULO */}

        {/* Modal de Projeto (Criação ou Edição) */}
        <ProjetoFormModal
          isOpen={isNovoProjetoOpen || Boolean(projetoEmEdicao)}
          onClose={() => {
            setIsNovoProjetoOpen(false);
            setProjetoEmEdicao(null);
          }}
          currentUser={safeCurrentUser}
          users={users.length > 0 ? users : [safeCurrentUser]}
          projetoExistente={projetoEmEdicao}
          onSuccess={() => {
            if (addNotification) {
              addNotification(
                projetoEmEdicao
                  ? 'Projeto atualizado com sucesso.'
                  : 'Projeto PDCA e indicador inicial criados com sucesso.',
                'success'
              );
            }
          }}
        />

        {/* Modal Dossiê Completo do Projeto */}
        <ProjetoDetalhesModal
          isOpen={Boolean(projetoDetalhes)}
          onClose={() => setProjetoDetalhes(null)}
          projeto={projetoDetalhes}
          atividades={atividades}
          indicadores={indicadores}
          medicoes={medicoes}
          currentUser={safeCurrentUser}
          onEditarProjeto={proj => {
            setProjetoDetalhes(null);
            setProjetoEmEdicao(proj);
          }}
          onNovaAtividade={projId => {
            setAtividadeEmEdicao(null);
            setAtividadeProjetoPreSelecionadoId(projId);
            setIsNovaAtividadeOpen(true);
          }}
          onEditarAtividade={(ativ, proj) => {
            setAtividadeEmEdicao(ativ);
            setAtividadeProjetoPreSelecionadoId(proj.id);
            setIsNovaAtividadeOpen(true);
          }}
          onNovoIndicador={projId => {
            setIndicadorEmEdicao(null);
            setIndicadorProjetoPreSelecionadoId(projId);
            setIsNovoIndicadorOpen(true);
          }}
          onEditarIndicador={(ind, proj) => {
            setIndicadorEmEdicao(ind);
            setIndicadorProjetoPreSelecionadoId(proj.id);
            setIsNovoIndicadorOpen(true);
          }}
          onNovaMedicao={(ind, _proj) => {
            setMedicaoIndicadorPreSelecionado(ind);
            setIsNovaMedicaoOpen(true);
          }}
          onProjetoExcluido={() => {
            setProjetoDetalhes(null);
            if (addNotification) {
              addNotification('Projeto e vínculos excluídos com sucesso.', 'success');
            }
          }}
        />

        {/* Modal de Atividade (Criação ou Edição) */}
        <AtividadeFormModal
          isOpen={isNovaAtividadeOpen}
          onClose={() => {
            setIsNovaAtividadeOpen(false);
            setAtividadeEmEdicao(null);
            setAtividadeProjetoPreSelecionadoId(undefined);
          }}
          currentUser={safeCurrentUser}
          users={users.length > 0 ? users : [safeCurrentUser]}
          projetos={projetos}
          atividades={atividades}
          projetoPreSelecionadoId={atividadeProjetoPreSelecionadoId}
          atividadeExistente={atividadeEmEdicao}
          onSuccess={() => {
            if (addNotification) {
              addNotification('Atividade PDCA salva com sucesso.', 'success');
            }
          }}
        />

        {/* Modal de Indicador (Criação ou Edição) */}
        <IndicadorFormModal
          isOpen={isNovoIndicadorOpen}
          onClose={() => {
            setIsNovoIndicadorOpen(false);
            setIndicadorEmEdicao(null);
            setIndicadorProjetoPreSelecionadoId(undefined);
          }}
          currentUser={safeCurrentUser}
          users={users.length > 0 ? users : [safeCurrentUser]}
          projetos={projetos}
          projetoPreSelecionadoId={indicadorProjetoPreSelecionadoId}
          indicadorExistente={indicadorEmEdicao}
          onSuccess={() => {
            if (addNotification) {
              addNotification('Indicador de desempenho salvo com sucesso.', 'success');
            }
          }}
        />

        {/* Modal de Medição Manual */}
        <MedicaoFormModal
          isOpen={isNovaMedicaoOpen}
          onClose={() => {
            setIsNovaMedicaoOpen(false);
            setMedicaoIndicadorPreSelecionado(null);
          }}
          currentUser={safeCurrentUser}
          indicadores={indicadores}
          projetos={projetos}
          indicadorPreSelecionado={medicaoIndicadorPreSelecionado}
          onSuccess={() => {
            if (addNotification) {
              addNotification('Medição registrada com sucesso.', 'success');
            }
          }}
        />
      </ModuleContainer>
    </div>
  );
};

export default ProjetosPdcaModuleView;

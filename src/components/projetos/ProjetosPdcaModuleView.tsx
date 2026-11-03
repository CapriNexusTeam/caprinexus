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
  const [loading, setLoading] = useState(true);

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

  // 1. Inicialização e Subscrição em Tempo Real
  useEffect(() => {
    // Garantir existência do PRJ-000 demonstrativo
    ensureDemonstrativoProjeto().catch(err => {
      console.warn('Aviso ao inicializar projeto demonstrativo:', err);
    });

    // Listeners do Firestore
    const unsubProjetos = subscribeProjetosPdca(projs => {
      setProjetos(projs);
      setLoading(false);
    });

    const unsubAtividades = subscribeAtividadesPdca(ativs => {
      setAtividades(ativs);
    });

    const unsubIndicadores = subscribeIndicadoresPdca(inds => {
      setIndicadores(inds);
    });

    const unsubMedicoes = subscribeMedicoesPdca(meds => {
      setMedicoes(meds);
    });

    return () => {
      unsubProjetos();
      unsubAtividades();
      unsubIndicadores();
      unsubMedicoes();
    };
  }, []);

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

  // Exportação consolidada para Excel
  const handleExportarExcelConsolidado = () => {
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

        {/* Indicador de Carregamento Inicial */}
        {loading && projetos.length === 0 ? (
          <div className="p-16 flex flex-col items-center justify-center text-center space-y-4 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Sincronizando projetos e indicadores PDCA...
            </p>
          </div>
        ) : (
          /* Renderização da Aba Ativa */
          <div className="space-y-6">
            {activeTab === 'painel_pdca' && (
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
            )}

            {activeTab === 'projetos' && (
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

            {activeTab === 'atividades' && (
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

            {activeTab === 'indicadores' && (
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

            {activeTab === 'medicoes' && (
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

            {activeTab === 'resultados' && (
              <ProjetosPainelResultadosTab
                indicadores={indicadores}
                projetos={projetos}
                medicoes={medicoes}
              />
            )}

            {activeTab === 'guia' && (
              <ProjetosGuiaInstrucoesTab />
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

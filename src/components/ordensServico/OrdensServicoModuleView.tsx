// src/components/ordensServico/OrdensServicoModuleView.tsx - Reconstrução do Módulo de Manutenção Industrial (CMMS) TALOS
import React, { useState, useEffect, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs, TabItem } from '../ModuleTabs';
import { 
  LayoutDashboard, 
  Wrench, 
  Calendar, 
  Activity, 
  FileText, 
  PlusCircle, 
  FileSpreadsheet,
  Clock, 
  ShieldCheck,
  Sparkles,
  Smartphone,
  ChevronRight
} from 'lucide-react';
import { 
  OrdemServico, 
  PlanoPreventiva, 
  OS_DOCUMENT_CODE, 
  OS_DOCUMENT_REV, 
  OS_DOCUMENT_TITLE 
} from './types';
import { manutencaoService } from '../../services/manutencaoService';
import { OsStatusGiroflex, summarizeOsPendencies } from '../manutencao/OsStatusGiroflex';
import type { StatusFilterType } from './tabs/ManutencaoOsTab';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { AssetRecord } from '../inventarioPatrimonial/types';
import { DEFAULT_ASSET_RECORDS } from '../inventarioPatrimonial/mockData';
import { ContextualCreateButton } from '../common';

// 5 Abas Oficiais
import { ManutencaoDashboardTab } from './tabs/ManutencaoDashboardTab';
import { ManutencaoOsTab } from './tabs/ManutencaoOsTab';
import { ManutencaoPreventivasTab } from './tabs/ManutencaoPreventivasTab';
import { ManutencaoAtivosTab } from './tabs/ManutencaoAtivosTab';
import { ManutencaoHistoricoTab } from './tabs/ManutencaoHistoricoTab';

// Modais Oficiais
import { ManutencaoAtendimentoModal } from './components/ManutencaoAtendimentoModal';
import { ManutencaoAtivoFichaModal } from './components/ManutencaoAtivoFichaModal';
import { ManutencaoPlanoPreventivoModal } from './components/ManutencaoPlanoPreventivoModal';
import { ManutencaoFichaModal } from './components/ManutencaoFichaModal';
import { ImportarOsExcelModal } from './components/ImportarOsExcelModal';
import { ModoTecnicoOperacionalModal } from './components/ModoTecnicoOperacionalModal';

export type ManutencaoTabKey = 'dashboard' | 'os' | 'preventivas' | 'ativos' | 'historico';

export const OrdensServicoModuleView: React.FC = () => {
  // Aba Ativa (Padrão: 'dashboard')
  const [activeTab, setActiveTab] = useState<ManutencaoTabKey>('dashboard');

  // Estados dos Dados Sincronizados em Tempo Real
  const [orders, setOrders] = useState<OrdemServico[]>(() => manutencaoService.getOrdens());
  const [preventivas, setPreventivas] = useState<PlanoPreventiva[]>(() => manutencaoService.getPreventivas());

  // Catálogo Oficial do Inventário Patrimonial (Sem Duplicação)
  const { data: ativosRaw } = useFirestoreCollection<AssetRecord>('inventario_patrimonial', {
    orderByField: 'tag',
    orderDirection: 'asc',
    initialData: []
  });

  const ativos = useMemo(() => {
    return ativosRaw || [];
  }, [ativosRaw]);

  // Listener para sincronização automática do ManutencaoService
  useEffect(() => {
    manutencaoService.init();
    const unsub = manutencaoService.subscribe(() => {
      setOrders(manutencaoService.getOrdens());
      setPreventivas(manutencaoService.getPreventivas());
    });
    return () => {
      unsub();
    };
  }, []);

  // Modais de Controle
  const [selectedOrderParaAtendimento, setSelectedOrderParaAtendimento] = useState<OrdemServico | null>(null);
  const [isAtendimentoModalOpen, setIsAtendimentoModalOpen] = useState(false);

  const [selectedAtivoParaFicha, setSelectedAtivoParaFicha] = useState<AssetRecord | null>(null);
  const [isAtivoFichaModalOpen, setIsAtivoFichaModalOpen] = useState(false);

  const [selectedPlanoParaEdicao, setSelectedPlanoParaEdicao] = useState<PlanoPreventiva | null>(null);
  const [isPlanoModalOpen, setIsPlanoModalOpen] = useState(false);

  const [selectedOrderParaFicha, setSelectedOrderParaFicha] = useState<OrdemServico | null>(null);
  const [isFichaModalOpen, setIsFichaModalOpen] = useState(false);
  const [isImportOsModalOpen, setIsImportOsModalOpen] = useState(false);
  const [isModoTecnicoOpen, setIsModoTecnicoOpen] = useState(false);
  const [osQuickFilter, setOsQuickFilter] = useState<StatusFilterType | null>(null);

  const pendencySummary = useMemo(() => summarizeOsPendencies(orders), [orders]);

  // Importação em Lote via Planilha
  const handleImportOrders = async (newOrders: OrdemServico[], mode: 'append' | 'replace' = 'append') => {
    try {
      await manutencaoService.importarOrdensEmLote(newOrders, mode);
      setIsImportOsModalOpen(false);
    } catch (err: any) {
      console.error('Erro na importação de O.S:', err);
      throw err;
    }
  };

  // Contadores para Badges das Abas
  const openOrdersCount = useMemo(() => {
    return orders.filter(o => {
      const st = (o.status || '').toUpperCase();
      return st !== 'CONCLUIDA' && st !== 'CONCLUÍDO' && st !== 'CANCELADA' && st !== 'CANCELADO';
    }).length;
  }, [orders]);

  // Handlers de Navegação e Interação
  const handleOpenNovaOs = (ativoTag?: string) => {
    // Abre o modal global flutuante sem sair da tela atual
    manutencaoService.openNovaOsModal(ativoTag);
  };

  const handleOpenAtendimento = (order: OrdemServico) => {
    setSelectedOrderParaAtendimento(order);
    setIsAtendimentoModalOpen(true);
  };

  const handleOpenFicha = (order: OrdemServico) => {
    setSelectedOrderParaFicha(order);
    setIsFichaModalOpen(true);
  };

  const handleOpenAtivoFicha = (ativo: AssetRecord) => {
    setSelectedAtivoParaFicha(ativo);
    setIsAtivoFichaModalOpen(true);
  };

  const handleOpenAtivoPorTag = (tagOrName: string) => {
    if (!tagOrName) return;
    const cleanSearch = tagOrName.trim().toUpperCase();
    
    // 1. Busca por tag exata ou contida
    let found = (ativos || []).find(a => 
      a.tag?.toUpperCase() === cleanSearch || 
      (a.tag && cleanSearch.includes(a.tag.toUpperCase()))
    );

    // 2. Busca por descrição ou nome
    if (!found) {
      found = (ativos || []).find(a => 
        a.description?.toUpperCase() === cleanSearch ||
        (a.description && cleanSearch.includes(a.description.toUpperCase())) ||
        (a.description && a.description.toUpperCase().includes(cleanSearch))
      );
    }

    // Se o ativo não foi localizado no catálogo de inventário patrimonial
    if (!found) {
      alert(`O ativo ou equipamento "${tagOrName}" não foi localizado no catálogo oficial do Inventário Patrimonial.`);
      return;
    }

    handleOpenAtivoFicha(found);
  };

  const handleOpenNovoPlano = () => {
    setSelectedPlanoParaEdicao(null);
    setIsPlanoModalOpen(true);
  };

  const handleEditPlano = (plano: PlanoPreventiva) => {
    setSelectedPlanoParaEdicao(plano);
    setIsPlanoModalOpen(true);
  };

  // Configuração das 5 Abas Oficiais com nomes limpos
  const tabs: TabItem[] = [
    { 
      id: 'dashboard', 
      label: 'Dashboard', 
      icon: LayoutDashboard 
    },
    { 
      id: 'os', 
      label: 'Registros de O.S.', 
      icon: Wrench, 
      badge: openOrdersCount > 0 ? openOrdersCount : undefined 
    },
    { 
      id: 'preventivas', 
      label: 'Planos Preventivos', 
      icon: Calendar, 
      badge: preventivas.length > 0 ? preventivas.length : undefined 
    },
    { 
      id: 'ativos', 
      label: 'Ativos e Equipamentos', 
      icon: Activity, 
      badge: (ativos || []).length > 0 ? (ativos || []).length : undefined 
    },
    { 
      id: 'historico', 
      label: 'Kardex e Relatórios', 
      icon: FileText 
    },
  ];

  return (
    <div className="relative min-h-screen bg-slate-100 dark:bg-slate-950">
      <ModuleContainer className="relative z-10">
        
        {/* Module Banner Oficial (Padronizado com Almoxarifado e Registro Patrimonial) */}
        <ModuleBanner
          title="Ordem de Serviço"
          subtitle="Gestão de solicitações, planejamento preventivo, execuções e histórico técnico de manutenções."
          badgeText="Manutenção e Execução de Serviços"
          icon={<Wrench size={24} />}
          themeColor="blue"
          backgroundImage="/ordens_servico_bg.jpg?v=1"
          className="border-slate-800/80 mb-4"
        />

        {/* Barra de Abas Oficiais Unificada Padronizada com Registro Patrimonial */}
        <ModuleTabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as ManutencaoTabKey)}
          themeColor="blue"
          className="mb-4"
          extraActions={
            <button
              type="button"
              onClick={() => setIsModoTecnicoOpen(true)}
              className="bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-xl px-4 h-10 font-medium transition-all duration-200 flex items-center gap-2 cursor-pointer shrink-0"
              title="Abrir o cockpit mobile do técnico com cronômetro de atendimento e fila de trabalho"
            >
              <Smartphone size={16} className="text-blue-400" />
              <span>Modo Técnico de Campo</span>
            </button>
          }
        />

        {/* Faixa de Alerta Evidente de Pendências de O.S. */}
        {pendencySummary.total > 0 && (
          <div
            className={`mb-4 rounded-2xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-sm ${
              pendencySummary.worstColor === 'red'
                ? 'border-red-500/50 bg-red-950/35 text-red-100'
                : pendencySummary.worstColor === 'orange'
                ? 'border-orange-500/50 bg-orange-950/30 text-orange-100'
                : pendencySummary.worstColor === 'amber'
                ? 'border-amber-500/40 bg-amber-950/25 text-amber-100'
                : 'border-emerald-500/40 bg-emerald-950/25 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <OsStatusGiroflex
                status="ABERTA"
                forceColor={pendencySummary.worstColor || 'emerald'}
                compact
              />
              <div className="text-xs sm:text-sm leading-snug">
                <span className="font-bold">Atenção:</span>{' '}
                Você possui{' '}
                <strong className="font-extrabold">{pendencySummary.vencidas}</strong> O.S. vencida(s),{' '}
                <strong className="font-extrabold">{pendencySummary.proximas}</strong> próxima(s) do vencimento e{' '}
                <strong className="font-extrabold">{pendencySummary.abertas + pendencySummary.emExecucao}</strong> aguardando atendimento ou em execução.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {pendencySummary.vencidas > 0 && (
                <button
                  type="button"
                  onClick={() => { setOsQuickFilter('VENCIDAS'); setActiveTab('os'); }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer"
                >
                  Ver Vencidas ({pendencySummary.vencidas})
                </button>
              )}
              {pendencySummary.proximas > 0 && (
                <button
                  type="button"
                  onClick={() => { setOsQuickFilter('PROXIMAS_VENCIMENTO'); setActiveTab('os'); }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-400 text-slate-950 transition-colors cursor-pointer"
                >
                  Ver Próximas de Vencer ({pendencySummary.proximas})
                </button>
              )}
              <button
                type="button"
                onClick={() => { setOsQuickFilter('ABERTAS'); setActiveTab('os'); }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-600/80 bg-slate-900/70 hover:bg-slate-800 text-slate-100 transition-colors cursor-pointer"
              >
                Ver Todas Pendentes ({pendencySummary.total})
              </button>
            </div>
          </div>
        )}

        {/* Trilha de Navegação (Breadcrumb) + Botão Contextual Global de Criação (+) */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="px-4 py-2 bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold shadow-2xs flex-1 min-w-0 overflow-x-auto">
            <span className="text-slate-400 dark:text-slate-500 shrink-0">Módulo</span>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            <span className="text-slate-700 dark:text-slate-300 font-bold shrink-0">Ordem de Serviço</span>
            <ChevronRight size={13} className="text-slate-400 shrink-0" />
            {activeTab === 'dashboard' && (
              <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">Dashboard Executivo</span>
            )}
            {activeTab === 'os' && (
              <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">Registros de O.S.</span>
            )}
            {activeTab === 'preventivas' && (
              <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">Planos Preventivos</span>
            )}
            {activeTab === 'ativos' && (
              <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">Ativos e Equipamentos</span>
            )}
            {activeTab === 'historico' && (
              <span className="text-blue-700 dark:text-blue-400 font-black shrink-0">Kardex e Relatórios</span>
            )}
          </div>

          <div className="shrink-0 flex items-center justify-end">
            <ContextualCreateButton
              label={
                activeTab === 'os'
                  ? 'Nova O.S.'
                  : activeTab === 'preventivas'
                  ? 'Novo Plano Preventivo'
                  : 'Novo Registro'
              }
              themeColor="blue"
              buttonClassName="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-xl bg-blue-600/90 hover:bg-blue-500 text-white border border-blue-400/20 shadow-sm transition-all cursor-pointer active:scale-95"
              onClick={activeTab === 'preventivas' ? handleOpenNovoPlano : undefined}
              options={
                activeTab === 'preventivas'
                  ? undefined
                  : activeTab === 'os'
                  ? [
                      {
                        id: 'nova_os',
                        label: 'Nova Ordem de Serviço',
                        description: 'Abrir solicitação de manutenção corretiva ou preventiva',
                        onClick: () => handleOpenNovaOs()
                      },
                      {
                        id: 'importar_os',
                        label: 'Importar O.S. via Planilha',
                        description: 'Carregar planilha Excel com histórico de O.S.',
                        onClick: () => setIsImportOsModalOpen(true)
                      }
                    ]
                  : [
                      {
                        id: 'nova_os',
                        label: 'Nova Ordem de Serviço',
                        description: 'Abrir solicitação de manutenção corretiva ou preventiva',
                        onClick: () => handleOpenNovaOs()
                      },
                      {
                        id: 'novo_plano',
                        label: 'Novo Plano Preventivo',
                        description: 'Cadastrar rotina preventiva periódica',
                        onClick: handleOpenNovoPlano
                      }
                    ]
              }
            />
          </div>
        </div>

        {/* Tab Content Render */}
        <div className="pt-2">
          
          {/* 1. Dashboard Executivo */}
          {activeTab === 'dashboard' && (
            <ManutencaoDashboardTab
              orders={orders}
              preventivas={preventivas}
              ativos={ativos || []}
              onOpenNovaOs={() => handleOpenNovaOs()}
              onOpenNovoPlano={handleOpenNovoPlano}
              onSelectOrder={handleOpenAtendimento}
              onSelectAtivo={handleOpenAtivoFicha}
              onNavigateToTab={(tabId) => setActiveTab(tabId as ManutencaoTabKey)}
            />
          )}

          {/* 2. Gestão de Ordens de Serviço */}
          {activeTab === 'os' && (
            <ManutencaoOsTab
              orders={orders}
              externalStatusFilter={osQuickFilter}
              onOpenNovaOs={() => handleOpenNovaOs()}
              onOpenImportarOs={() => setIsImportOsModalOpen(true)}
              onSelectOrderParaAtendimento={handleOpenAtendimento}
              onOpenFicha={handleOpenFicha}
              onOpenAtivoPorTag={handleOpenAtivoPorTag}
            />
          )}

          {/* 3. Rotinas & Planos Preventivos */}
          {activeTab === 'preventivas' && (
            <ManutencaoPreventivasTab
              preventivas={preventivas}
              ativosPatrimonio={ativos || []}
              onOpenNovoPlano={handleOpenNovoPlano}
              onEditPlano={handleEditPlano}
              onOsGeradaComSucesso={(numeroOs) => {
                const generated = orders.find(o => o.numeroOs === numeroOs);
                if (generated) handleOpenAtendimento(generated);
                else setActiveTab('os');
              }}
            />
          )}

          {/* 4. Ativos & Confiabilidade (Conectado ao Inventário Patrimonial) */}
          {activeTab === 'ativos' && (
            <ManutencaoAtivosTab
              ativos={ativos || []}
              orders={orders}
              onSelectAtivo={handleOpenAtivoFicha}
              onOpenNovaOsComAtivo={(tag) => handleOpenNovaOs(tag)}
            />
          )}

          {/* 5. Kardex & Relatórios F_013 */}
          {activeTab === 'historico' && (
            <ManutencaoHistoricoTab
              orders={orders}
              onOpenFicha={handleOpenFicha}
              onOpenAtivoPorTag={handleOpenAtivoPorTag}
            />
          )}

          {/* Espaçador inferior generoso para rolagem completa sem cortes */}
          <div className="h-16 sm:h-24 w-full shrink-0" aria-hidden="true" />

        </div>

      </ModuleContainer>

      {/* --- MODAIS CENTRAIS DO MÓDULO --- */}

      {/* Modal 2: Atendimento Técnico e Fechamento com Peças do Almoxarifado */}
      <ManutencaoAtendimentoModal
        isOpen={isAtendimentoModalOpen}
        order={selectedOrderParaAtendimento}
        onClose={() => {
          setIsAtendimentoModalOpen(false);
          setSelectedOrderParaAtendimento(null);
        }}
        onOpenFicha={(ord) => {
          setIsAtendimentoModalOpen(false);
          handleOpenFicha(ord);
        }}
      />

      {/* Modal 3: Ficha 360º de Confiabilidade do Ativo */}
      <ManutencaoAtivoFichaModal
        isOpen={isAtivoFichaModalOpen}
        ativo={selectedAtivoParaFicha}
        onClose={() => {
          setIsAtivoFichaModalOpen(false);
          setSelectedAtivoParaFicha(null);
        }}
        onOpenNovaOsParaAtivo={(tag) => handleOpenNovaOs(tag)}
        onSelectOrder={(ord) => handleOpenAtendimento(ord)}
      />

      {/* Modal 4: Cadastro / Edição de Plano Preventivo */}
      <ManutencaoPlanoPreventivoModal
        isOpen={isPlanoModalOpen}
        plano={selectedPlanoParaEdicao}
        onClose={() => {
          setIsPlanoModalOpen(false);
          setSelectedPlanoParaEdicao(null);
        }}
      />

      {/* Modal 5: Ficha Oficial de Manutenção F_013 Rev.02 (Impressão e PDF) */}
      <ManutencaoFichaModal
        isOpen={isFichaModalOpen}
        order={selectedOrderParaFicha}
        onClose={() => {
          setIsFichaModalOpen(false);
          setSelectedOrderParaFicha(null);
        }}
      />

      {/* Modal 6: Importação Especializada de Planilha de O.S com Download de Modelo */}
      <ImportarOsExcelModal
        isOpen={isImportOsModalOpen}
        onClose={() => setIsImportOsModalOpen(false)}
        onImportSuccess={handleImportOrders}
        currentCount={orders.length}
        existingIds={orders.map(o => o.id)}
        proximoNumeroInicial={manutencaoService.getProximoNumeroOs()}
      />

      {/* Modal 7: Modo Técnico de Campo (Mobile Cockpit com Cronômetro) */}
      <ModoTecnicoOperacionalModal
        isOpen={isModoTecnicoOpen}
        onClose={() => setIsModoTecnicoOpen(false)}
        orders={orders}
        onOpenAtendimento={(ord) => {
          setIsModoTecnicoOpen(false);
          handleOpenAtendimento(ord);
        }}
      />

    </div>
  );
};

import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import React, { useState, useEffect } from 'react';
import { ConfirmDeleteModal, ContextualCreateButton } from '../common';
import {
  MovimentacaoArmazem,
  ParametrosConfig,
  QuadroLagData,
  RuaArmazem,
  ChecklistOperacionalLogistica,
  OperacaoPatio,
  StatusOperacaoPatio
} from './types';
import {
  DEFAULT_PARAMETROS,
  DEFAULT_SEMANAS_MES,
  INITIAL_QUADRO_LAG,
  INITIAL_RUAS_ARMAZEM
} from './constants';
import { DashboardLagTab } from './tabs/DashboardLagTab';
import { ControleRuasTab } from './tabs/ControleRuasTab';
import { ResumoSetoresTab } from './tabs/ResumoSetoresTab';
import { MapaArmazemTab } from './tabs/MapaArmazemTab';
import { MovimentacoesTab } from './tabs/MovimentacoesTab';
import { ParametrosTab } from './tabs/ParametrosTab';
import { LeiaMeTab } from './tabs/LeiaMeTab';
import { ChecklistsAcessoTab } from './tabs/ChecklistsAcessoTab';
import { ChecklistLimpezaLinhaTab } from './checklistLimpeza/ChecklistLimpezaLinhaTab';
import { GestaoPatioTab } from './tabs/GestaoPatioTab';
import {

  LayoutDashboard,
  Table,
  PieChart,
  Map,
  ArrowLeftRight,
  Settings,
  BookOpen,
  Warehouse,
  Boxes,
  ClipboardCheck,
  Truck,
  Sparkles
} from 'lucide-react';

const STORAGE_KEYS = {
  RUAS: 'capricornio_lag_ruas_v1',
  CONFIG: 'capricornio_lag_config_v1',
  MOVIMENTACOES: 'capricornio_lag_movimentacoes_v1',
  QUADRO_LAG: 'capricornio_lag_quadro_v1',
  CHECKLISTS: 'capricornio_lag_checklists_v1',
  OPERACOES_PATIO: 'capricornio_lag_operacoes_patio_v1'
};

export const LogisticaArmazemModuleView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'controle_ruas' | 'resumo_setores' | 'mapa' | 'movimentacoes' | 'checklists' | 'limpeza_linha' | 'gestao_patio' | 'parametros' | 'leia_me'
  >('dashboard');

  const [isResetRuasModalOpen, setIsResetRuasModalOpen] = useState(false);
  const [isClearMovsModalOpen, setIsClearMovsModalOpen] = useState(false);

  // Estado das Ruas (255 posições)
  const [ruas, setRuas] = useState<RuaArmazem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.RUAS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Erro ao carregar ruas salvas:', e);
    }
    return INITIAL_RUAS_ARMAZEM;
  });

  // Estado de Parâmetros
  const [config, setConfig] = useState<ParametrosConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIG);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao carregar configurações:', e);
    }
    return DEFAULT_PARAMETROS;
  });

  // Estado de Movimentações
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoArmazem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MOVIMENTACOES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao carregar movimentações salvas:', e);
    }
    return [];
  });

  // Estado do Quadro LAG (Quadro operacional diário)
  const [quadroLag, setQuadroLag] = useState<QuadroLagData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.QUADRO_LAG);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao carregar quadro LAG:', e);
    }
    return INITIAL_QUADRO_LAG;
  });

  const [checklists, setChecklists] = useState<ChecklistOperacionalLogistica[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CHECKLISTS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao carregar checklists:', e);
    }
    return [];
  });

  const [operacoesPatio, setOperacoesPatio] = useState<OperacaoPatio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OPERACOES_PATIO);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao carregar operações de pátio:', e);
    }
    return [];
  });

  // Persistência no LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RUAS, JSON.stringify(ruas));
    } catch (e) {
      console.error('Erro ao salvar ruas:', e);
    }
  }, [ruas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
    } catch (e) {
      console.error('Erro ao salvar config:', e);
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MOVIMENTACOES, JSON.stringify(movimentacoes));
    } catch (e) {
      console.error('Erro ao salvar movimentações:', e);
    }
  }, [movimentacoes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.QUADRO_LAG, JSON.stringify(quadroLag));
    } catch (e) {
      console.error('Erro ao salvar quadro LAG:', e);
    }
  }, [quadroLag]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CHECKLISTS, JSON.stringify(checklists));
    } catch (e) {
      console.error('Erro ao salvar checklists:', e);
    }
  }, [checklists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OPERACOES_PATIO, JSON.stringify(operacoesPatio));
    } catch (e) {
      console.error('Erro ao salvar operações de pátio:', e);
    }
  }, [operacoesPatio]);

  // Manipuladores de Estado
  const handleUpdateRua = (updatedRua: RuaArmazem) => {
    setRuas(prev => prev.map(r => (r.id === updatedRua.id ? updatedRua : r)));
  };

  const handleBatchUpdateRuas = (updatedRuas: RuaArmazem[]) => {
    setRuas(updatedRuas);
  };

  const handleResetAllRuas = () => {
    setIsResetRuasModalOpen(true);
  };

  const handleConfirmResetAllRuas = () => {
    setRuas(prev => prev.map(r => ({ ...r, unidadesOcupadas: 0, loteAtual: undefined, tipoCafe: undefined })));
    setIsResetRuasModalOpen(false);
  };

  const handleAddMovimentacao = (novaMov: MovimentacaoArmazem) => {
    setMovimentacoes(prev => [novaMov, ...prev]);

    // Atualizar ocupação da rua correspondente
    setRuas(prev =>
      prev.map(r => {
        if (r.codigo === novaMov.codigoRua) {
          let novaOcupacao = r.unidadesOcupadas;
          if (novaMov.tipo === 'Entrada') {
            novaOcupacao = Math.min(r.capacidadeUnidades, r.unidadesOcupadas + novaMov.quantidade);
          } else if (novaMov.tipo === 'Saída') {
            novaOcupacao = Math.max(0, r.unidadesOcupadas - novaMov.quantidade);
          }
          return {
            ...r,
            unidadesOcupadas: novaOcupacao,
            loteAtual: novaOcupacao > 0 ? novaMov.lote : undefined,
            tipoCafe: novaOcupacao > 0 ? novaMov.tipoCafe : undefined
          };
        }
        return r;
      })
    );
  };

  const handleDeleteMovimentacao = (id: string) => {
    setMovimentacoes(prev => prev.filter(m => m.id !== id));
  };

  const handleClearMovimentacoes = () => {
    setIsClearMovsModalOpen(true);
  };

  const handleConfirmClearMovimentacoes = () => {
    setMovimentacoes([]);
    setIsClearMovsModalOpen(false);
  };

  const handleSalvarChecklist = (checklist: ChecklistOperacionalLogistica) => {
    setChecklists(prev => [checklist, ...prev]);
  };

  const handleAdicionarOperacaoPatio = (operacao: OperacaoPatio) => {
    setOperacoesPatio(prev => [operacao, ...prev]);
  };

  const handleAtualizarStatusPatio = (id: string, status: StatusOperacaoPatio) => {
    setOperacoesPatio(prev => prev.map(operacao => operacao.id === id ? { ...operacao, status } : operacao));
  };

  const tabsConfig = [
    { id: 'dashboard', label: 'Dashboard LAG', icon: LayoutDashboard },
    { id: 'controle_ruas', label: 'Controle de Ruas (255)', icon: Table },
    { id: 'resumo_setores', label: 'Resumo por Setores', icon: PieChart },
    { id: 'mapa', label: 'Mapa do Armazém', icon: Map },
    { id: 'movimentacoes', label: 'Movimentações', icon: ArrowLeftRight },
    { id: 'checklists', label: 'Checklists por Acesso', icon: ClipboardCheck },
    { id: 'limpeza_linha', label: 'Limpeza da Linha', icon: Sparkles },
    { id: 'gestao_patio', label: 'Gestão de Pátio', icon: Truck },
    { id: 'parametros', label: 'Parâmetros e Fórmulas', icon: Settings },
    { id: 'leia_me', label: 'Leia-me (Documentação)', icon: BookOpen }
  ];

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo da aba Logística Armazém (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/logistica_armazem_bg.jpg?v=1" 
          alt="Logística do Armazém e Ruas LAG" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-teal-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Top Banner */}
        <ModuleBanner
          title="Logística do Armazém (Sistema LAG)"
          subtitle="Gestão de capacidade, slotting, ocupação de pátio e plano de serviços de café da Capricornio Coffees."
          badgeText="255 Ruas LAG"
          icon={<Warehouse size={24} />}
          themeColor="teal"
          backgroundImage="/logistica_armazem_bg.jpg?v=1"
        />

        {/* Breadcrumb Contextual */}
        <div className="flex items-center gap-2 text-xs text-slate-400 my-2 font-medium">
          <span>Módulo</span>
          <span>/</span>
          <span className="text-teal-400 font-semibold">Logística do Armazém</span>
          <span>/</span>
          <span className="text-slate-200 capitalize">
            {tabsConfig.find(t => t.id === activeTab)?.label || activeTab}
          </span>
        </div>

      {/* Navegação de Abas do Módulo */}
      <ModuleTabs
        tabs={tabsConfig}
        activeTab={activeTab}
        onChange={(tabId) => setActiveTab(tabId as any)}
        themeColor="teal"
      />

      {/* Conteúdo da Aba Selecionada */}
      <div>
        {activeTab === 'dashboard' && (
          <DashboardLagTab
            ruas={ruas}
            config={config}
            previsaoLag={quadroLag}
            semanasMes={DEFAULT_SEMANAS_MES}
            onUpdateConfig={setConfig}
            onNavigateToTab={tabId => setActiveTab(tabId as any)}
          />
        )}

        {activeTab === 'controle_ruas' && (
          <ControleRuasTab
            ruas={ruas}
            config={config}
            onUpdateRua={handleUpdateRua}
            onBatchUpdateRuas={handleBatchUpdateRuas}
            onResetAllRuas={handleResetAllRuas}
          />
        )}

        {activeTab === 'resumo_setores' && (
          <ResumoSetoresTab
            ruas={ruas}
            config={config}
            onNavigateToTab={tabId => setActiveTab(tabId as any)}
          />
        )}

        {activeTab === 'mapa' && (
          <MapaArmazemTab
            ruas={ruas}
            config={config}
          />
        )}

        {activeTab === 'movimentacoes' && (
          <MovimentacoesTab
            movimentacoes={movimentacoes}
            ruas={ruas}
            config={config}
            onAddMovimentacao={handleAddMovimentacao}
            onDeleteMovimentacao={handleDeleteMovimentacao}
            onClearMovimentacoes={handleClearMovimentacoes}
          />
        )}

        {activeTab === 'checklists' && (
          <ChecklistsAcessoTab
            registros={checklists}
            onSalvar={handleSalvarChecklist}
          />
        )}

        {activeTab === 'limpeza_linha' && (
          <ChecklistLimpezaLinhaTab />
        )}

        {activeTab === 'gestao_patio' && (
          <GestaoPatioTab
            operacoes={operacoesPatio}
            onAdicionar={handleAdicionarOperacaoPatio}
            onAtualizarStatus={handleAtualizarStatusPatio}
          />
        )}

        {activeTab === 'parametros' && (
          <ParametrosTab
            config={config}
            onUpdateConfig={setConfig}
          />
        )}

        {activeTab === 'leia_me' && <LeiaMeTab />}
      </div>

      {/* Modal de Confirmação: Reset das 255 Ruas */}
      <ConfirmDeleteModal
        isOpen={isResetRuasModalOpen}
        onClose={() => setIsResetRuasModalOpen(false)}
        onConfirm={handleConfirmResetAllRuas}
        title="Zerar Ocupação de Ruas"
        itemDescription="Todas as 255 ruas do Armazém LAG"
        impactWarning="A ocupação de todas as ruas será zerada para 0 bags/sacas."
      />

      {/* Modal de Confirmação: Limpar Histórico de Movimentações */}
      <ConfirmDeleteModal
        isOpen={isClearMovsModalOpen}
        onClose={() => setIsClearMovsModalOpen(false)}
        onConfirm={handleConfirmClearMovimentacoes}
        title="Limpar Histórico de Movimentações"
        itemDescription={`${movimentacoes.length} registro(s) do livro de movimentações`}
        impactWarning="Todos os lançamentos do histórico de movimentações serão removidos."
      />

      {/* FAB Contextual de Ação Rápida */}
      <ContextualCreateButton
        label="Nova Movimentação"
        onClick={() => setActiveTab('movimentacoes')}
        options={[
          {
            id: 'nova_mov',
            label: 'Nova Movimentação no Livro',
            icon: <ArrowLeftRight size={16} />,
            onClick: () => setActiveTab('movimentacoes')
          },
          {
            id: 'novo_chk',
            label: 'Novo Checklist Operacional',
            icon: <ClipboardCheck size={16} />,
            onClick: () => setActiveTab('checklists')
          },
          {
            id: 'nova_op_patio',
            label: 'Nova Operação de Pátio',
            icon: <Truck size={16} />,
            onClick: () => setActiveTab('gestao_patio')
          }
        ]}
        themeColor="teal"
      />
      </ModuleContainer>
    </div>
  );
};

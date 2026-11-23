// src/components/almoxarifado/AlmoxarifadoModuleView.tsx - Gestão de Almoxarifado TALOS (Reestruturado em 3 Áreas Independentes)

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { 
  AlmoxarifadoItem, 
  AlmoxarifadoMovimentacao, 
  AlmoxarifadoSolicitacao, 
  AlmoxarifadoConfig,
  AlmoxarifadoArea
} from '../../types/almoxarifadoTypes';
import { almoxarifadoService, normalizarAreaAlmoxarifado } from '../../services/almoxarifadoService';
import { useNotify } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { hasPermission } from '../../rbac';

// Seleção Inicial de Almoxarifados Independentes
import { AlmoxarifadoAreaSelectionView } from './components/AlmoxarifadoAreaSelectionView';

// 3 Abas Operacionais Principais
import { AlmoxarifadoDashboardTab } from './tabs/AlmoxarifadoDashboardTab';
import { AlmoxarifadoEstoqueTab } from './tabs/AlmoxarifadoEstoqueTab';
import { AlmoxarifadoMovimentacoesTab } from './tabs/AlmoxarifadoMovimentacoesTab';

// Modais do Módulo
import { AlmoxarifadoItemFichaModal } from './components/AlmoxarifadoItemFichaModal';
import { AlmoxarifadoItemFormModal } from './components/AlmoxarifadoItemFormModal';
import { AlmoxarifadoMovimentoModal } from './components/AlmoxarifadoMovimentoModal';
import { AlmoxarifadoGestaoModal } from './components/AlmoxarifadoGestaoModal';
import { AlmoxarifadoPedidoCompraModal } from './components/AlmoxarifadoPedidoCompraModal';

import { 
  Boxes, 
  LayoutDashboard, 
  ArrowLeftRight, 
  Settings, 
  Plus, 
  ArrowUpRight,
  ArrowDownRight, 
  ChevronDown,
  ChevronRight,
  Sparkles,
  ShoppingCart,
  ArrowLeft,
  Warehouse,
  Package,
  Briefcase,
  ShieldCheck,
  Lock
} from 'lucide-react';
import { ContextualCreateButton } from '../common';

type AlmoxarifadoTabKey = 'dashboard' | 'estoque' | 'movimentacoes';

interface AreaInfo {
  title: string;
  subtitle: string;
  badgeText: string;
  themeColor: 'rose' | 'amber' | 'blue';
  icon: React.ReactNode;
}

const AREA_DETAILS: Record<AlmoxarifadoArea, AreaInfo> = {
  armazem: {
    title: 'Almoxarifado do Armazém',
    subtitle: 'Controle de peças, rolamentos, ferramentas e EPIs integrado às Ordens de Serviço e Registro Patrimonial.',
    badgeText: 'Almoxarifado do Armazém • Integrado com O.S',
    themeColor: 'rose',
    icon: <Warehouse size={28} />
  },
  embalagem: {
    title: 'Almoxarifado Embalagem',
    subtitle: 'Gestão independente de sacarias, fitas adesivas, filmes stretch, lacres e paletes operacionais.',
    badgeText: 'Almoxarifado Embalagem • Estoque Exclusivo',
    themeColor: 'amber',
    icon: <Package size={28} />
  },
  administrativo: {
    title: 'Almoxarifado Administrativo',
    subtitle: 'Gestão exclusiva de suprimentos de escritório, toners, papéis e materiais de suporte predial.',
    badgeText: 'Almoxarifado Administrativo • Estoque Geral',
    themeColor: 'blue',
    icon: <Briefcase size={28} />
  }
};

export const AlmoxarifadoModuleView: React.FC = () => {
  const { notify } = useNotify();
  const { user } = useAuth();

  // Almoxarifado Selecionado (null = tela inicial de seleção dos 3 cards)
  const [selectedArea, setSelectedArea] = useState<AlmoxarifadoArea | null>(() => {
    try {
      const savedArea = localStorage.getItem('talos_almoxarifado_selected_area');
      if (savedArea && ['armazem', 'embalagem', 'administrativo'].includes(savedArea)) {
        return savedArea as AlmoxarifadoArea;
      }
    } catch {}
    return null;
  });

  const [activeTab, setActiveTab] = useState<AlmoxarifadoTabKey>(() => {
    try {
      const saved = localStorage.getItem('talos_almoxarifado_subtab');
      if (saved && ['dashboard', 'estoque', 'movimentacoes'].includes(saved)) {
        return saved as AlmoxarifadoTabKey;
      }
    } catch {}
    return 'dashboard';
  });

  useEffect(() => {
    try {
      if (selectedArea) {
        localStorage.setItem('talos_almoxarifado_selected_area', selectedArea);
      } else {
        localStorage.removeItem('talos_almoxarifado_selected_area');
      }
    } catch {}
  }, [selectedArea]);

  useEffect(() => {
    try {
      localStorage.setItem('talos_almoxarifado_subtab', activeTab);
    } catch {}
  }, [activeTab]);

  // Estados de Dados Conectados ao Firestore
  const [allItens, setAllItens] = useState<AlmoxarifadoItem[]>([]);
  const [allMovimentacoes, setAllMovimentacoes] = useState<AlmoxarifadoMovimentacao[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<AlmoxarifadoSolicitacao[]>([]);
  const [config, setConfig] = useState<AlmoxarifadoConfig>(almoxarifadoService.getConfig());
  const [isLoading, setIsLoading] = useState(true);

  // Estados de Modais
  const [isFichaOpen, setIsFichaOpen] = useState(false);
  const [itemSelecionadoFicha, setItemSelecionadoFicha] = useState<AlmoxarifadoItem | null>(null);

  const [isFormItemOpen, setIsFormItemOpen] = useState(false);
  const [itemParaEditar, setItemParaEditar] = useState<AlmoxarifadoItem | null>(null);

  const [isMovimentoOpen, setIsMovimentoOpen] = useState(false);
  const [movimentoTipo, setMovimentoTipo] = useState<'ENTRADA' | 'SAIDA' | 'AJUSTE'>('ENTRADA');
  const [itemPreSelecionado, setItemPreSelecionado] = useState<AlmoxarifadoItem | undefined>(undefined);

  const [isGestaoOpen, setIsGestaoOpen] = useState(false);
  const [isPedidoCompraOpen, setIsPedidoCompraOpen] = useState(false);

  // Dropdown de Ações Rápidas do Cabeçalho
  const [isAcoesRapidasOpen, setIsAcoesRapidasOpen] = useState(false);
  const acoesRapidasRef = useRef<HTMLDivElement>(null);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (acoesRapidasRef.current && !acoesRapidasRef.current.contains(event.target as Node)) {
        setIsAcoesRapidasOpen(false);
      }
    };
    if (isAcoesRapidasOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAcoesRapidasOpen]);

  // Estado do Menu Rápido Mobile (Floating Action Button)
  const [isMobileFabOpen, setIsMobileFabOpen] = useState(false);

  // Notificações Unificadas
  const addNotification = useCallback((message: string, type: 'success' | 'info' | 'error' = 'info') => {
    notify[type]({
      title: type === 'success' ? 'Almoxarifado' : type === 'error' ? 'Atenção' : 'Almoxarifado',
      message
    });
  }, [notify]);

  // Áreas de almoxarifado estritamente autorizadas para o usuário logado
  const authorizedAreas = useMemo(() => {
    const areas = new Set<AlmoxarifadoArea>();
    if (!user) return areas;
    if (user.role === 'admin') {
      areas.add('armazem');
      areas.add('embalagem');
      areas.add('administrativo');
      return areas;
    }
    if (hasPermission(user, 'almoxarifado_armazem', 'view') || hasPermission(user, 'almoxarifado', 'view')) {
      areas.add('armazem');
    }
    if (hasPermission(user, 'almoxarifado_embalagem', 'view')) {
      areas.add('embalagem');
    }
    if (hasPermission(user, 'almoxarifado_administrativo', 'view')) {
      areas.add('administrativo');
    }
    return areas;
  }, [user]);

  // Se a área recuperada do localStorage não for autorizada para o usuário atual, reseta para a seleção
  useEffect(() => {
    if (selectedArea && !authorizedAreas.has(selectedArea)) {
      setSelectedArea(null);
    }
  }, [selectedArea, authorizedAreas]);

  // Carregamento de Dados do Firestore protegido por autorização na obtenção
  const carregarDados = useCallback(async () => {
    try {
      const [itensDb, movsDb, solsDb] = await Promise.all([
        almoxarifadoService.getItens(),
        almoxarifadoService.getMovimentacoes(),
        almoxarifadoService.getSolicitacoes()
      ]);

      // Proteção rigorosa na obtenção: Usuário só obtém itens e movimentações de áreas autorizadas
      const filteredItens = itensDb.filter(it => authorizedAreas.has((it.area || 'armazem') as AlmoxarifadoArea));
      const filteredMovs = movsDb.filter(m => authorizedAreas.has((m.area || 'armazem') as AlmoxarifadoArea));

      setAllItens(filteredItens);
      setAllMovimentacoes(filteredMovs);
      setSolicitacoes(solsDb);
      setConfig(almoxarifadoService.getConfig());
    } catch (err) {
      console.error('Erro ao carregar dados do almoxarifado:', err);
    } finally {
      setIsLoading(false);
    }
  }, [authorizedAreas]);

  // Inicialização e Inscrição em Tempo Real
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const iniciar = async () => {
      setIsLoading(true);
      await almoxarifadoService.init();
      await carregarDados();

      // Assinar atualizações automáticas
      unsubscribe = almoxarifadoService.subscribe(() => {
        carregarDados();
      });
    };

    iniciar();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [carregarDados]);

  // Itens e Movimentações filtrados rigorosamente para a área ativa com normalização semântica
  const areaItens = useMemo(() => {
    if (!selectedArea) return allItens;
    return allItens.filter(it => normalizarAreaAlmoxarifado(it.area) === selectedArea);
  }, [allItens, selectedArea]);

  const areaMovimentacoes = useMemo(() => {
    if (!selectedArea) return allMovimentacoes;
    return allMovimentacoes.filter(m => normalizarAreaAlmoxarifado(m.area) === selectedArea);
  }, [allMovimentacoes, selectedArea]);

  // Handlers para Abertura de Modais
  const handleOpenFicha = useCallback((item: AlmoxarifadoItem) => {
    setItemSelecionadoFicha(item);
    setIsFichaOpen(true);
  }, []);

  const handleOpenNovoItem = useCallback(() => {
    setItemParaEditar(null);
    setIsFormItemOpen(true);
    setIsMobileFabOpen(false);
  }, []);

  const handleOpenEditarItem = useCallback((item: AlmoxarifadoItem) => {
    setItemParaEditar(item);
    setIsFormItemOpen(true);
  }, []);

  const handleOpenMovimento = useCallback((
    tipo: 'ENTRADA' | 'SAIDA' | 'AJUSTE' = 'ENTRADA',
    item?: AlmoxarifadoItem
  ) => {
    setMovimentoTipo(tipo);
    setItemPreSelecionado(item);
    setIsMovimentoOpen(true);
    setIsMobileFabOpen(false);
  }, []);

  // Seleção e Proteção por Permissão de Área
  const handleSelectArea = (area: AlmoxarifadoArea) => {
    const modId = area === 'armazem' 
      ? 'almoxarifado_armazem' 
      : area === 'embalagem' 
      ? 'almoxarifado_embalagem' 
      : 'almoxarifado_administrativo';

    const isAuthorized = hasPermission(user, modId, 'view') || 
      (area === 'armazem' && hasPermission(user, 'almoxarifado', 'view'));

    if (!isAuthorized) {
      addNotification('Você não possui autorização para acessar este almoxarifado.', 'error');
      return;
    }

    setSelectedArea(area);
  };

  const handleVoltarSelecao = () => {
    setSelectedArea(null);
  };

  const itensCriticosCount = areaItens.filter(it => (it.quantidade ?? it.estoqueAtual ?? 0) <= (it.estoqueMinimo || 0)).length;

  // Renderizador de Abas Operacionais dentro de um Almoxarifado selecionado
  const renderTabContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center p-24">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600 mb-4"></div>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Sincronizando com Cloud Firestore...
          </span>
        </div>
      );
    }

    // Se estiver na tela de seleção geral dos 3 Almoxarifados
    if (!selectedArea) {
      return (
        <AlmoxarifadoAreaSelectionView
          itens={allItens}
          movimentacoes={allMovimentacoes}
          onSelectArea={handleSelectArea}
        />
      );
    }

    // Validação estrita de autorização no render
    const modId = selectedArea === 'armazem' 
      ? 'almoxarifado_armazem' 
      : selectedArea === 'embalagem' 
      ? 'almoxarifado_embalagem' 
      : 'almoxarifado_administrativo';

    const hasAccess = hasPermission(user, modId, 'view') || 
      (selectedArea === 'armazem' && hasPermission(user, 'almoxarifado', 'view'));

    if (!hasAccess) {
      return (
        <div className="p-8 sm:p-12 text-center bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-rose-300 dark:border-rose-900 shadow-sm max-w-xl mx-auto my-12">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center mb-4">
            <Lock size={28} />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
            Acesso Restrito
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Seu usuário não possui permissão para visualizar o <strong>{AREA_DETAILS[selectedArea].title}</strong>. Solicite acesso ao Administrador do Sistema na Gestão de Usuários.
          </p>
          <button
            type="button"
            onClick={handleVoltarSelecao}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold uppercase tracking-wider hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Voltar aos Almoxarifados</span>
          </button>
        </div>
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <AlmoxarifadoDashboardTab
            itens={areaItens}
            movimentacoes={areaMovimentacoes}
            solicitacoes={solicitacoes}
            area={selectedArea}
            onOpenNovoItem={handleOpenNovoItem}
            onOpenMovimento={handleOpenMovimento}
            onOpenFichaItem={handleOpenFicha}
            onOpenNovaSolicitacao={() => handleOpenMovimento('SAIDA')}
            onNavigateTab={(tab) => {
              if (tab === 'cadastros' || tab === 'configuracoes') {
                setIsGestaoOpen(true);
              } else {
                setActiveTab(tab as AlmoxarifadoTabKey);
              }
            }}
          />
        );

      case 'estoque':
        return (
          <AlmoxarifadoEstoqueTab
            itens={areaItens}
            area={selectedArea}
            onOpenNovoItem={handleOpenNovoItem}
            onOpenEditarItem={handleOpenEditarItem}
            onOpenFichaItem={handleOpenFicha}
            onOpenMovimento={handleOpenMovimento}
          />
        );

      case 'movimentacoes':
        return (
          <AlmoxarifadoMovimentacoesTab
            movimentacoes={areaMovimentacoes}
            itens={areaItens}
            area={selectedArea}
            onOpenMovimento={handleOpenMovimento}
            onOpenFichaItem={handleOpenFicha}
          />
        );

      default:
        return null;
    }
  };

  const currentAreaInfo = selectedArea ? AREA_DETAILS[selectedArea] : null;

  return (
    <div className="relative min-h-screen">
      {/* Background Exclusivo do Almoxarifado (35% Opacidade Homologada) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/almoxarifado_bg.jpg?v=1" 
          alt="Almoxarifado e Estoque de Peças" 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className="absolute inset-0 bg-radial from-rose-500/5 via-transparent to-slate-950/70"></div>
      </div>

      <ModuleContainer className="relative z-10">
        {/* Module Standard Banner */}
        <ModuleBanner
          title={currentAreaInfo ? currentAreaInfo.title : "Almoxarifado"}
          subtitle={
            currentAreaInfo 
              ? currentAreaInfo.subtitle 
              : "Estrutura centralizada com 3 estoques independentes: Almoxarifado do Armazém, Embalagem e Administrativo."
          }
          badgeText={currentAreaInfo ? currentAreaInfo.badgeText : "Controle de Materiais e Estoques Independentes"}
          icon={currentAreaInfo ? currentAreaInfo.icon : <Boxes size={28} />}
          themeColor={currentAreaInfo ? currentAreaInfo.themeColor : "rose"}
          backgroundImage="/almoxarifado_bg.jpg?v=1"
          className="border-slate-800/80 mb-4"
        />

        {/* Botão de Retorno e Barra de Navegação se dentro de uma área específica */}
        {selectedArea && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4 p-3.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
            <button
              type="button"
              onClick={handleVoltarSelecao}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-xs cursor-pointer group"
              title="Retornar à seleção dos 3 almoxarifados"
            >
              <ArrowLeft size={15} className="group-hover:-translate-x-1 transition-transform" />
              <span>Voltar aos Almoxarifados</span>
            </button>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Ambiente ativo:</span>
              <span className={`font-black uppercase px-2.5 py-1 rounded-xl border ${
                selectedArea === 'armazem' 
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' 
                  : selectedArea === 'embalagem'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  : 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20'
              }`}>
                {currentAreaInfo?.title}
              </span>
              {selectedArea === 'armazem' && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-xl border border-emerald-500/20 hidden md:inline-flex items-center gap-1">
                  <ShieldCheck size={11} /> Vinculado a O.S
                </span>
              )}
            </div>
          </div>
        )}

        {/* Barra de Abas Oficiais Unificada (Visível apenas após selecionar um Almoxarifado) */}
        {selectedArea && (
          <ModuleTabs
            tabs={[
              { id: 'dashboard', label: 'Painel e Indicadores', icon: LayoutDashboard },
              { id: 'estoque', label: 'Catálogo de Peças', icon: Boxes, badge: itensCriticosCount > 0 ? `${itensCriticosCount} crít.` : areaItens.length },
              { id: 'movimentacoes', label: 'Entradas e Saídas', icon: ArrowLeftRight, badge: areaMovimentacoes.length }
            ]}
            activeTab={activeTab}
            onChange={(tabId) => setActiveTab(tabId as AlmoxarifadoTabKey)}
            themeColor={currentAreaInfo?.themeColor || "rose"}
            className="mb-4"
            extraActions={
              <div className="flex items-center gap-2">
                {/* Botão de Gestão e Parâmetros */}
                <button
                  type="button"
                  onClick={() => setIsGestaoOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer"
                  title="Abrir Gestão de Cadastros e Parâmetros"
                >
                  <Settings size={15} />
                  <span className="hidden xl:inline">Gestão e Regras</span>
                </button>

                {/* Dropdown Único de Ações Rápidas */}
                <div className="relative" ref={acoesRapidasRef}>
                  <button
                    type="button"
                    onClick={() => setIsAcoesRapidasOpen(!isAcoesRapidasOpen)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold uppercase tracking-wider shadow-xs shadow-rose-600/20 active:scale-95 transition-all cursor-pointer"
                    title="Menu de Ações Rápidas do Almoxarifado"
                  >
                    <Sparkles size={15} />
                    <span>Ações Rápidas</span>
                    <ChevronDown size={14} className={`transition-transform duration-200 ${isAcoesRapidasOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isAcoesRapidasOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl py-2 z-50 animate-reveal-down backdrop-blur-xl">
                      <div className="px-3 py-1.5 text-[10px] font-bold tracking-wider uppercase text-slate-400 dark:text-slate-500">
                        Operações de Estoque ({currentAreaInfo?.title})
                      </div>

                      {/* Entrada de Estoque (Verde) */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAcoesRapidasOpen(false);
                          handleOpenMovimento('ENTRADA');
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors text-left group cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
                          <ArrowUpRight size={16} />
                        </div>
                        <div>
                          <div className="font-bold">Entrada de Estoque</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Repor itens e insumos</div>
                        </div>
                      </button>

                      {/* Baixa de Estoque (Vermelho/Rosa) */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAcoesRapidasOpen(false);
                          handleOpenMovimento('SAIDA');
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left group cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
                          <ArrowDownRight size={16} />
                        </div>
                        <div>
                          <div className="font-bold">Baixa de Estoque</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                            {selectedArea === 'armazem' ? 'Vincular a O.S ou consumo' : 'Registrar saída/consumo'}
                          </div>
                        </div>
                      </button>

                      {/* Solicitação de Cotação / Compras para Fornecedores */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAcoesRapidasOpen(false);
                          setIsPedidoCompraOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors text-left group cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
                          <ShoppingCart size={16} />
                        </div>
                        <div>
                          <div className="font-bold">Lista de Compras / Cotação</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Baixar PDF para orçamento externo</div>
                        </div>
                      </button>

                      <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />

                      {/* Novo Item (Neutro/Azul) */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAcoesRapidasOpen(false);
                          handleOpenNovoItem();
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors text-left group cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400 group-hover:scale-110 transition-transform">
                          <Plus size={16} />
                        </div>
                        <div>
                          <div className="font-bold">Novo Item</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Cadastrar no catálogo deste estoque</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            }
          />
        )}

        {/* Trilha de Navegação (Breadcrumb) + Botão Contextual Global de Criação (+) */}
        {selectedArea && (
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="px-4 py-2 bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold shadow-2xs flex-1 min-w-0 overflow-x-auto">
              <span className="text-slate-400 dark:text-slate-500 shrink-0">Módulo</span>
              <ChevronRight size={13} className="text-slate-400 shrink-0" />
              <button
                type="button"
                onClick={handleVoltarSelecao}
                className="text-slate-700 dark:text-slate-300 font-bold shrink-0 hover:underline cursor-pointer"
              >
                Almoxarifado
              </button>
              <ChevronRight size={13} className="text-slate-400 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300 font-bold shrink-0">{currentAreaInfo?.title}</span>
              <ChevronRight size={13} className="text-slate-400 shrink-0" />
              {activeTab === 'dashboard' && (
                <span className="text-rose-700 dark:text-rose-400 font-black shrink-0">Painel e Indicadores</span>
              )}
              {activeTab === 'estoque' && (
                <span className="text-rose-700 dark:text-rose-400 font-black shrink-0">Catálogo de Peças</span>
              )}
              {activeTab === 'movimentacoes' && (
                <span className="text-rose-700 dark:text-rose-400 font-black shrink-0">Entradas e Saídas</span>
              )}
            </div>

            <ContextualCreateButton
              label="Novo Item"
              onClick={handleOpenNovoItem}
              options={[
                {
                  id: 'novo_item',
                  label: 'Novo Item',
                  description: 'Cadastrar nova peça no catálogo',
                  onClick: handleOpenNovoItem,
                  icon: <Plus size={16} />
                },
                {
                  id: 'entrada',
                  label: 'Registrar Entrada',
                  description: 'Dar entrada em estoque e saldo',
                  onClick: () => handleOpenMovimento('ENTRADA'),
                  icon: <ArrowUpRight size={16} />
                },
                {
                  id: 'baixa',
                  label: 'Registrar Baixa',
                  description: 'Dar baixa ou saída de material',
                  onClick: () => handleOpenMovimento('SAIDA'),
                  icon: <ArrowDownRight size={16} />
                },
                {
                  id: 'compra',
                  label: 'Solicitar Compra',
                  description: 'Cotação de fornecedores',
                  onClick: () => setIsPedidoCompraOpen(true),
                  icon: <ShoppingCart size={16} />
                }
              ]}
              themeColor={selectedArea === 'embalagem' ? 'amber' : selectedArea === 'administrativo' ? 'blue' : 'rose'}
            />
          </div>
        )}

        {/* Conteúdo da Tela */}
        <div className="mt-4 mb-16 sm:mb-6">
          {renderTabContent()}
        </div>

        {/* BOTÃO FLUTUANTE DE AÇÃO RÁPIDA (FAB) PARA SMARTPHONE / MODO MOBILE (Quando em área selecionada) */}
        {selectedArea && (
          <div className="md:hidden fixed bottom-20 right-5 z-50">
            {isMobileFabOpen && (
              <div className="mb-3 flex flex-col items-end gap-2.5 animate-reveal-down">
                <button
                  onClick={() => handleOpenMovimento('ENTRADA')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-emerald-600 text-white text-xs font-bold shadow-xl active:scale-95 transition-transform cursor-pointer"
                >
                  <span>+ Registrar Entrada</span>
                  <ArrowUpRight size={16} />
                </button>

                <button
                  onClick={() => handleOpenMovimento('SAIDA')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-rose-600 text-white text-xs font-bold shadow-xl active:scale-95 transition-transform cursor-pointer"
                >
                  <span>- Registrar Baixa</span>
                  <ArrowDownRight size={16} />
                </button>

                <button
                  onClick={handleOpenNovoItem}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold shadow-xl active:scale-95 transition-transform cursor-pointer"
                >
                  <span>+ Novo Item</span>
                  <Plus size={16} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsMobileFabOpen(!isMobileFabOpen)}
              className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-2xl transition-all cursor-pointer ${
                isMobileFabOpen ? 'bg-slate-800 rotate-45' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/40'
              }`}
              aria-label="Ações Rápidas do Almoxarifado"
            >
              <Plus size={26} />
            </button>
          </div>
        )}

        {/* MODAIS DO MÓDULO */}
        {/* 1. Ficha 360º do Item */}
        <AlmoxarifadoItemFichaModal
          isOpen={isFichaOpen}
          onClose={() => {
            setIsFichaOpen(false);
            setItemSelecionadoFicha(null);
          }}
          item={itemSelecionadoFicha}
          movimentacoes={areaMovimentacoes}
          onOpenEntrada={(it) => {
            setIsFichaOpen(false);
            handleOpenMovimento('ENTRADA', it);
          }}
          onOpenSaida={(it) => {
            setIsFichaOpen(false);
            handleOpenMovimento('SAIDA', it);
          }}
          onEditItem={(it) => {
            setIsFichaOpen(false);
            handleOpenEditarItem(it);
          }}
        />

        {/* 2. Formulário de Cadastro / Edição de Item */}
        <AlmoxarifadoItemFormModal
          isOpen={isFormItemOpen}
          onClose={() => {
            setIsFormItemOpen(false);
            setItemParaEditar(null);
          }}
          itemToEdit={itemParaEditar}
          config={config}
          area={selectedArea || 'armazem'}
          userEmail={user?.username || user?.email || 'Operador'}
          onSuccess={() => {
            carregarDados();
            addNotification(
              itemParaEditar ? 'Item atualizado com sucesso!' : 'Novo item cadastrado com sucesso!', 
              'success'
            );
          }}
        />

        {/* 3. Lançador de Movimentações (Entrada, Saída, Ajuste) */}
        <AlmoxarifadoMovimentoModal
          isOpen={isMovimentoOpen}
          onClose={() => {
            setIsMovimentoOpen(false);
            setItemPreSelecionado(undefined);
          }}
          initialMode={movimentoTipo}
          selectedItem={itemPreSelecionado}
          itens={areaItens}
          config={config}
          area={selectedArea || 'armazem'}
          userEmail={user?.username || user?.email || 'Operador'}
          onSuccess={() => {
            carregarDados();
            addNotification('Movimentação registrada com sucesso no Firestore!', 'success');
          }}
        />

        {/* 4. Gestão Unificada de Cadastros e Parâmetros */}
        <AlmoxarifadoGestaoModal
          isOpen={isGestaoOpen}
          onClose={() => setIsGestaoOpen(false)}
          config={config}
          itens={areaItens}
          onRefresh={carregarDados}
        />

        {/* 5. Central de Solicitação de Cotação e Compras para Fornecedores */}
        <AlmoxarifadoPedidoCompraModal
          isOpen={isPedidoCompraOpen}
          onClose={() => setIsPedidoCompraOpen(false)}
          itens={areaItens}
        />
      </ModuleContainer>
    </div>
  );
};

export default AlmoxarifadoModuleView;

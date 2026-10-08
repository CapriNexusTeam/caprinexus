// src/components/almoxarifado/AlmoxarifadoModuleView.tsx - Gestão de Almoxarifado TALOS (Reestruturado)

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { 
  AlmoxarifadoItem, 
  AlmoxarifadoMovimentacao, 
  AlmoxarifadoSolicitacao, 
  AlmoxarifadoConfig 
} from '../../types/almoxarifadoTypes';
import { almoxarifadoService } from '../../services/almoxarifadoService';
import { useNotify } from '../../context/NotificationContext';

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
  FileText, 
  Settings, 
  Plus, 
  ArrowUpRight,
  ArrowDownRight,
  RotateCw,
  X,
  ChevronDown,
  Sparkles,
  ShoppingCart
} from 'lucide-react';

type AlmoxarifadoTabKey = 'dashboard' | 'estoque' | 'movimentacoes';

export const AlmoxarifadoModuleView: React.FC = () => {
  const { notify } = useNotify();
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
      localStorage.setItem('talos_almoxarifado_subtab', activeTab);
    } catch {}
  }, [activeTab]);

  // Estados de Dados Conectados ao Firestore
  const [itens, setItens] = useState<AlmoxarifadoItem[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<AlmoxarifadoMovimentacao[]>([]);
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

  // Carregamento de Dados do Firestore
  const carregarDados = useCallback(async () => {
    try {
      const [itensDb, movsDb, solsDb] = await Promise.all([
        almoxarifadoService.getItens(),
        almoxarifadoService.getMovimentacoes(),
        almoxarifadoService.getSolicitacoes()
      ]);
      setItens(itensDb);
      setMovimentacoes(movsDb);
      setSolicitacoes(solsDb);
      setConfig(almoxarifadoService.getConfig());
    } catch (err) {
      console.error('Erro ao carregar dados do almoxarifado:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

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

  const itensCriticosCount = itens.filter(it => (it.quantidade ?? it.estoqueAtual ?? 0) <= (it.estoqueMinimo || 0)).length;

  // Renderizador de Abas Operacionais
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

    switch (activeTab) {
      case 'dashboard':
        return (
          <AlmoxarifadoDashboardTab
            itens={itens}
            movimentacoes={movimentacoes}
            solicitacoes={solicitacoes}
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
            itens={itens}
            onOpenNovoItem={handleOpenNovoItem}
            onOpenEditarItem={handleOpenEditarItem}
            onOpenFichaItem={handleOpenFicha}
            onOpenMovimento={handleOpenMovimento}
          />
        );

      case 'movimentacoes':
        return (
          <AlmoxarifadoMovimentacoesTab
            movimentacoes={movimentacoes}
            itens={itens}
            onOpenMovimento={handleOpenMovimento}
            onOpenFichaItem={handleOpenFicha}
          />
        );

      default:
        return null;
    }
  };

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
          title="Almoxarifado"
          subtitle="Controle inteligente de materiais, peças e estoque com consumo integrado às Ordens de Serviço."
          badgeText="Controle de Materiais e Estoque"
          icon={<Boxes size={28} />}
          themeColor="rose"
          backgroundImage="/almoxarifado_bg.jpg?v=1"
        />

        {/* Barra de Abas Oficiais Unificada (3 Abas Operacionais) */}
        <ModuleTabs
          tabs={[
            { id: 'dashboard', label: 'Painel e Indicadores', icon: LayoutDashboard },
            { id: 'estoque', label: 'Catálogo de Peças', icon: Boxes, badge: itensCriticosCount > 0 ? `${itensCriticosCount} crít.` : itens.length },
            { id: 'movimentacoes', label: 'Entradas e Saídas', icon: ArrowLeftRight, badge: movimentacoes.length }
          ]}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as AlmoxarifadoTabKey)}
          themeColor="rose"
          extraActions={
            <div className="flex items-center gap-2">
              {/* Botão de Gestão e Parâmetros */}
              <button
                type="button"
                onClick={() => setIsGestaoOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200/80 dark:border-slate-700/80 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider shadow-xs transition-all cursor-pointer"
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
                  className="flex items-center gap-2 px-4 py-2 rounded-md bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold uppercase tracking-wider shadow-xs shadow-rose-600/20 active:scale-95 transition-all cursor-pointer"
                  title="Menu de Ações Rápidas do Almoxarifado"
                >
                  <Sparkles size={15} />
                  <span>Ações Rápidas</span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${isAcoesRapidasOpen ? 'rotate-180' : ''}`} />
                </button>

                {isAcoesRapidasOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-2xl py-2 z-50 animate-reveal-down backdrop-blur-xl">
                    <div className="px-3 py-1.5 text-[10px] font-bold tracking-wider uppercase text-slate-400 dark:text-slate-500">
                      Operações de Estoque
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
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Repor peças e insumos</div>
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
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Vincular a O.S ou consumo</div>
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

                    {/* Nova Peça (Neutro/Azul) */}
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
                        <div className="font-bold">Nova Peça</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Cadastrar item no catálogo</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          }
        />

        {/* Conteúdo da Aba Ativa */}
        <div className="mt-4 mb-16 sm:mb-6">
          {renderTabContent()}
        </div>

        {/* ========================================================================= */}
        {/* BOTÃO FLUTUANTE DE AÇÃO RÁPIDA (FAB) PARA SMARTPHONE                     */}
        {/* ========================================================================= */}
        <div className="sm:hidden fixed bottom-5 right-5 z-40">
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
                <span>+ Nova Peça</span>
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

        {/* ========================================================================= */}
        {/* MODAIS DO MÓDULO                                                          */}
        {/* ========================================================================= */}

        {/* 1. Ficha 360º do Item */}
        <AlmoxarifadoItemFichaModal
          isOpen={isFichaOpen}
          onClose={() => {
            setIsFichaOpen(false);
            setItemSelecionadoFicha(null);
          }}
          item={itemSelecionadoFicha}
          movimentacoes={movimentacoes}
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
          itens={itens}
          config={config}
          onSuccess={() => {
            carregarDados();
            addNotification('Movimentação registrada com sucesso no Firestore!', 'success');
          }}
        />

        {/* 4. Gestão Unificada de Cadastros & Parâmetros */}
        <AlmoxarifadoGestaoModal
          isOpen={isGestaoOpen}
          onClose={() => setIsGestaoOpen(false)}
          config={config}
          itens={itens}
          onRefresh={carregarDados}
        />

        {/* 5. Central de Solicitação de Cotação e Compras para Fornecedores */}
        <AlmoxarifadoPedidoCompraModal
          isOpen={isPedidoCompraOpen}
          onClose={() => setIsPedidoCompraOpen(false)}
          itens={itens}
        />
      </ModuleContainer>
    </div>
  );
};

export default AlmoxarifadoModuleView;

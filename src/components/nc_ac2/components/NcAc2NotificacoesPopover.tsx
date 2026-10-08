// src/components/nc_ac2/components/NcAc2NotificacoesPopover.tsx
// Popover de Notificações Operacionais Exclusivo da NCAC 2 Integrada

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  Lightbulb, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  Layers,
  Check,
  CheckCheck,
  Inbox,
  Trash2,
  MoreVertical,
  Settings,
  AlertTriangle,
  Radio,
  Clock,
  ShieldAlert,
  Target,
  FileCheck2
} from 'lucide-react';
import { 
  NcAc2Record, 
  NcAc2Sugestao, 
  NcAc2SubTab,
  NcAc2NotificacaoItem
} from '../../../types/ncAc2Types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface NcAc2NotificacoesPopoverProps {
  records?: NcAc2Record[];
  sugestoes?: NcAc2Sugestao[];
  onNavigateToTab: (subTab: NcAc2SubTab, recordId?: string) => void;
}

type NotificacaoFrequencia = 'instantanea' | 'periodica' | 'nunca';

export const NcAc2NotificacoesPopover: React.FC<NcAc2NotificacoesPopoverProps> = ({
  records = [],
  sugestoes = [],
  onNavigateToTab
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserId = user?.id || user?.email || user?.username || 'usuario_ncac2';

  const [isOpen, setIsOpen] = useState(false);
  const [apenasNaoLidas, setApenasNaoLidas] = useState(false);
  const [showConfigMenu, setShowConfigMenu] = useState(false);
  const [frequencia, setFrequencia] = useState<NotificacaoFrequencia>('instantanea');

  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const configMenuRef = useRef<HTMLDivElement>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; right: number }>({ top: 80, right: 24 });

  // IDs lidos salvos no localStorage
  const readStorageKey = `ncac2_notifs_read_${currentUserId}`;
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(readStorageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch (_) {
      return new Set();
    }
  });

  const saveReadIds = (newSet: Set<string>) => {
    setReadIds(newSet);
    try {
      localStorage.setItem(readStorageKey, JSON.stringify(Array.from(newSet)));
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    } catch (_) {}
  };

  const updatePopoverCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const distanceFromRight = window.innerWidth - rect.right;
      setPopoverCoords({
        top: rect.bottom + 8,
        right: Math.max(12, distanceFromRight)
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverCoords();
    const handleScrollOrResize = () => updatePopoverCoords();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  // Fechar ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setShowConfigMenu(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // ---------------------------------------------------------------------------
  // GERAÇÃO DINÂMICA DE NOTIFICAÇÕES ESPECÍFICAS DA NCAC 2
  // ---------------------------------------------------------------------------
  const notificacoesList = useMemo(() => {
    const list: NcAc2NotificacaoItem[] = [];
    const hojeStr = new Date().toISOString().split('T')[0];
    const hojeDate = new Date();

    // 1. Ocorrências em aberto
    records.forEach(r => {
      if (r.status === 'ABERTA') {
        list.push({
          id: `notif-aberta-${r.id}`,
          tipo: 'NOVA_NC',
          titulo: `Nova Ocorrência: ${r.numRegistro}`,
          detalhes: r.titulo || r.descricaoDesvio,
          subdetalhes: `Setor ${r.departamento} • Gravidade ${r.gravidade}`,
          dataHora: r.dataAbertura || hojeStr,
          timestamp: new Date(r.dataAbertura || hojeStr).getTime(),
          lida: readIds.has(`notif-aberta-${r.id}`),
          targetTab: 'visao_geral',
          registroId: r.id
        });
      }

      // 2. Ações atrasadas ou próximas do prazo
      r.planos5W2H?.forEach(p => {
        if (p.status !== 'Concluído' && p.whenDeadline) {
          if (p.whenDeadline < hojeStr) {
            list.push({
              id: `notif-atraso-${r.id}-${p.id}`,
              tipo: 'ACAO_ATRASADA',
              titulo: `Ação 5W2H Atrasada (${r.numRegistro})`,
              detalhes: p.what,
              subdetalhes: `Responsável: ${p.who} • Prazo venceu em ${p.whenDeadline.split('-').reverse().join('/')}`,
              dataHora: p.whenDeadline,
              timestamp: new Date(p.whenDeadline).getTime(),
              lida: readIds.has(`notif-atraso-${r.id}-${p.id}`),
              targetTab: 'plano_5w2h',
              registroId: r.id
            });
          } else {
            // Próxima do prazo (<= 3 dias)
            const deadlineDate = new Date(p.whenDeadline);
            const diffDias = Math.ceil((deadlineDate.getTime() - hojeDate.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDias >= 0 && diffDias <= 3) {
              list.push({
                id: `notif-prazo-${r.id}-${p.id}`,
                tipo: 'ACAO_PROXIMA',
                titulo: `Ação Próxima do Vencimento (${r.numRegistro})`,
                detalhes: p.what,
                subdetalhes: `Vence em ${diffDias === 0 ? 'hoje' : `${diffDias} dia(s)`} (${p.who})`,
                dataHora: p.whenDeadline,
                timestamp: deadlineDate.getTime(),
                lida: readIds.has(`notif-prazo-${r.id}-${p.id}`),
                targetTab: 'plano_5w2h',
                registroId: r.id
              });
            }
          }
        }
      });

      // 3. Eficácia aguardando avaliação
      if (
        (r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia') &&
        r.eficacia?.status === 'Pendente'
      ) {
        list.push({
          id: `notif-eficacia-${r.id}`,
          tipo: 'EFICACIA_PENDENTE',
          titulo: `Eficácia Aguardando Avaliação: ${r.numRegistro}`,
          detalhes: r.titulo || r.descricaoDesvio,
          subdetalhes: `Todas as ações foram concluídas. Requer validação técnica.`,
          dataHora: r.dataAbertura || hojeStr,
          timestamp: new Date().getTime(),
          lida: readIds.has(`notif-eficacia-${r.id}`),
          targetTab: 'plano_5w2h',
          registroId: r.id
        });
      }
    });

    // 4. Sugestões pendentes
    sugestoes.forEach(s => {
      if (s.status === 'PENDENTE') {
        list.push({
          id: `notif-sug-${s.id}`,
          tipo: 'NOVA_NC',
          titulo: `Sugestão Pendente: ${s.criadoPor}`,
          detalhes: s.sugestao,
          subdetalhes: `Local: ${s.ondeSeAplica}`,
          dataHora: s.data,
          timestamp: new Date(s.criadoEm || hojeStr).getTime(),
          lida: readIds.has(`notif-sug-${s.id}`),
          targetTab: 'sugestoes'
        });
      }
    });

    // Ordena do mais recente para o mais antigo
    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [records, sugestoes, readIds]);

  // Contagem de não lidas
  const naoLidasCount = useMemo(() => {
    return notificacoesList.filter(n => !n.lida).length;
  }, [notificacoesList]);

  // Itens filtrados para exibição
  const itemsFiltrados = useMemo(() => {
    if (apenasNaoLidas) {
      return notificacoesList.filter(n => !n.lida);
    }
    return notificacoesList;
  }, [notificacoesList, apenasNaoLidas]);

  const handleToggleLida = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const novoSet = new Set(readIds);
    if (novoSet.has(id)) {
      novoSet.delete(id);
    } else {
      novoSet.add(id);
    }
    saveReadIds(novoSet);
  };

  const handleMarcarTodasLidas = () => {
    const novoSet = new Set(readIds);
    notificacoesList.forEach(n => novoSet.add(n.id));
    saveReadIds(novoSet);
    notify.success('Todas as notificações foram marcadas como lidas.');
  };

  const handleItemClick = (item: NcAc2NotificacaoItem) => {
    // Marca como lida
    if (!item.lida) {
      const novoSet = new Set(readIds);
      novoSet.add(item.id);
      saveReadIds(novoSet);
    }
    setIsOpen(false);
    if (item.targetTab) {
      onNavigateToTab(item.targetTab, item.registroId);
    }
  };

  return (
    <>
      {/* BOTÃO DO SININHO NO BANNER */}
      <div className="relative inline-block">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`relative p-2.5 rounded-xl transition-all border ${
            isOpen
              ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30'
              : 'bg-white/10 dark:bg-slate-800/80 hover:bg-white/20 text-slate-200 border-white/20 dark:border-slate-700'
          }`}
          title="Notificações Operacionais da NCAC 2"
        >
          <Bell className="w-5 h-5" />
          {naoLidasCount > 0 && (
            <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black border-2 border-slate-900 shadow-sm animate-pulse">
              {naoLidasCount > 99 ? '99+' : naoLidasCount}
            </span>
          )}
        </button>
      </div>

      {/* PORTAL DO POPOVER */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${popoverCoords.top}px`,
            right: `${popoverCoords.right}px`,
            zIndex: 9999
          }}
          className="w-[360px] sm:w-[420px] max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn text-slate-800 dark:text-slate-100 text-xs"
        >
          {/* Cabeçalho do Popover */}
          <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Bell className="w-4 h-4" />
              <h4 className="font-bold text-sm">Notificações da NCAC 2</h4>
              {naoLidasCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-black">
                  {naoLidasCount} nova(s)
                </span>
              )}
            </div>

            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setShowConfigMenu(!showConfigMenu)}
                className="p-1 rounded-lg hover:bg-white/20 text-white transition-colors"
                title="Configurações de Notificações"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Menu de Configuração Dropdown */}
          {showConfigMenu && (
            <div 
              ref={configMenuRef}
              className="p-4 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 space-y-3 animate-fadeIn"
            >
              <span className="font-bold text-[11px] text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                <Settings className="w-3.5 h-3.5" />
                <span>Frequência de Notificações</span>
              </span>

              <div className="grid grid-cols-3 gap-2">
                {(['instantanea', 'periodica', 'nunca'] as NotificacaoFrequencia[]).map(freq => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => {
                      setFrequencia(freq);
                      setShowConfigMenu(false);
                      notify.success(`Frequência configurada para: ${freq.toUpperCase()}`);
                    }}
                    className={`p-2 rounded-xl border text-[10px] font-bold capitalize transition-all ${
                      frequencia === freq
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500'
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Barra de Filtro e Ações Rápidas */}
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <label className="flex items-center space-x-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={apenasNaoLidas}
                onChange={(e) => setApenasNaoLidas(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Apenas não lidas ({naoLidasCount})
              </span>
            </label>

            {naoLidasCount > 0 && (
              <button
                type="button"
                onClick={handleMarcarTodasLidas}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center space-x-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Marcar todas como lidas</span>
              </button>
            )}
          </div>

          {/* Lista com Scroll Interno */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[55vh]">
            {itemsFiltrados.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <Inbox className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-medium">Nenhuma notificação {apenasNaoLidas ? 'não lida' : 'registrada'}.</p>
              </div>
            ) : (
              itemsFiltrados.map(item => {
                const getIcone = () => {
                  switch (item.tipo) {
                    case 'ACAO_ATRASADA':
                      return <AlertTriangle className="w-4 h-4 text-rose-500" />;
                    case 'ACAO_PROXIMA':
                      return <Clock className="w-4 h-4 text-amber-500" />;
                    case 'EFICACIA_PENDENTE':
                      return <FileCheck2 className="w-4 h-4 text-teal-500" />;
                    default:
                      return <ShieldAlert className="w-4 h-4 text-emerald-500" />;
                  }
                };

                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`p-3.5 transition-colors cursor-pointer flex items-start space-x-3 ${
                      !item.lida 
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70' 
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 flex-shrink-0 mt-0.5">
                      {getIcone()}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className={`font-bold text-xs truncate ${!item.lida ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                          {item.titulo}
                        </span>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">
                          {item.dataHora}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.detalhes}
                      </p>

                      {item.subdetalhes && (
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                          {item.subdetalhes}
                        </p>
                      )}
                    </div>

                    {/* Botão de Bolinha Individual (Lida / Não Lida) */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleLida(item.id, e)}
                      className={`p-1.5 rounded-full transition-colors ${
                        item.lida 
                          ? 'text-slate-300 hover:text-slate-500' 
                          : 'text-emerald-600 hover:text-emerald-700 bg-emerald-100 dark:bg-emerald-900/40'
                      }`}
                      title={item.lida ? 'Marcar como não lida' : 'Marcar como lida'}
                    >
                      <div className={`w-2.5 h-2.5 rounded-full ${item.lida ? 'bg-slate-300 dark:bg-slate-600' : 'bg-emerald-500'}`} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Rodapé Informativo */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 text-center text-[10px] text-slate-400">
            Total de {notificacoesList.length} evento(s) monitorados em tempo real na NCAC 2
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

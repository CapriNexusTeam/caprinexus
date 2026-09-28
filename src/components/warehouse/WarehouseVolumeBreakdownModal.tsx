// src/components/warehouse/WarehouseVolumeBreakdownModal.tsx
// Modal de Resumo Analítico de Volume (Dia, Mês e Ano)
// Apresenta a quebra por Atividade em formato de CARDS horizontais (conforme imagem de referência)
// Separado por Cliente (Capricórnio e Terceiros).

import React, { useMemo } from 'react';
import { 
  X, 
  Users, 
  Building2, 
  Layers, 
  Calendar, 
  TrendingUp,
  Package, 
  CheckCircle2
} from 'lucide-react';
import { ProductionEntry } from '../../types';

export interface WarehouseVolumeBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodo: 'dia' | 'mes' | 'ano';
  operacao: 'ALL' | 'PROPRIA' | 'TERCEIRO';
  title: string;
  selectedDate: string;
  selectedMonth?: string;
  selectedYear?: string;
  entries: ProductionEntry[];
}

interface ActivityCardItem {
  setor: string;
  atividade: string;
  quantidade: number;
}

const STANDARD_ACTIVITIES: { setor: string; atividade: string; match: (str: string) => boolean }[] = [
  { 
    setor: 'RECEBIMENTO', 
    atividade: 'RECEBIMENTO', 
    match: s => s.includes('RECEB') || s.includes('DESCARG') 
  },
  { 
    setor: 'REBENEFÍCIO', 
    atividade: 'PRODUÇÃO', 
    match: s => (s.includes('REBENEF') && s.includes('PROD')) || (!s.includes('REPASSE') && (s.includes('PRODU') || s.includes('REBENEF')))
  },
  { 
    setor: 'REBENEFÍCIO', 
    atividade: 'REPASSE', 
    match: s => s.includes('REPASSE') 
  },
  { 
    setor: 'EMBALAGEM', 
    atividade: 'STICKERS / VDP', 
    match: s => s.includes('STICKER') || s.includes('VDP') 
  },
  { 
    setor: 'EXPEDIÇÃO', 
    atividade: 'PILHA SIMPLES', 
    match: s => s.includes('PILHA') || s.includes('SIMPLES') 
  },
  { 
    setor: 'EXPEDIÇÃO', 
    atividade: 'ENSAQUE', 
    match: s => s.includes('ENSAQ') || s.includes('SACARIA') 
  },
  { 
    setor: 'EXPEDIÇÃO', 
    atividade: 'EMBARQUE', 
    match: s => s.includes('EMBARQ') || s.includes('CONTAINER') 
  },
  { 
    setor: 'EMBALAGEM', 
    atividade: 'COLETA / VÁCUO', 
    match: s => s.includes('COLETA') || s.includes('VACUO') || s.includes('VÁCUO') 
  },
];

export const WarehouseVolumeBreakdownModal: React.FC<WarehouseVolumeBreakdownModalProps> = ({
  isOpen,
  onClose,
  periodo,
  operacao,
  title,
  selectedDate,
  selectedMonth,
  selectedYear,
  entries
}) => {
  if (!isOpen) return null;

  const refDate = selectedDate || new Date().toISOString().split('T')[0];
  const refYear = selectedYear || refDate.slice(0, 4);
  const refMonth = selectedMonth ? `${refYear}-${selectedMonth}` : refDate.slice(0, 7);

  // Formatação amigável do período
  const periodoLabel = useMemo(() => {
    if (periodo === 'dia') {
      return `Dia: ${refDate.split('-').reverse().join('/')}`;
    }
    if (periodo === 'mes') {
      const [y, m] = refMonth.split('-');
      const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      const mesNome = meses[parseInt(m, 10) - 1] || m;
      return `${mesNome} de ${y}`;
    }
    return `Ano: ${refYear} (Acumulado)`;
  }, [periodo, refDate, refMonth, refYear]);

  // Filtragem dos registros conforme período e operação
  const filteredEntries = useMemo(() => {
    if (!entries || entries.length === 0) return [];
    return entries.filter(e => {
      if (!e.data) return false;
      // Período
      if (periodo === 'dia' && e.data !== refDate) return false;
      if (periodo === 'mes' && !e.data.startsWith(refMonth)) return false;
      if (periodo === 'ano' && !e.data.startsWith(refYear)) return false;

      // Operação
      if (operacao === 'PROPRIA' && e.tipoOperacao !== 'PROPRIA') return false;
      if (operacao === 'TERCEIRO' && e.tipoOperacao === 'PROPRIA') return false;

      return true;
    });
  }, [entries, periodo, operacao, refDate, refMonth, refYear]);

  // Volume total consolidado de sacas
  const totalSacas = useMemo(() => {
    return filteredEntries.reduce((acc, curr) => acc + (Number(curr.qtddSacas) || 0), 0);
  }, [filteredEntries]);

  // Agrupamento estrito por Cliente -> Cards de Atividades -> Quantidade de Sacas
  const clientsData = useMemo(() => {
    const clientMap: Record<string, {
      clientName: string;
      isPropria: boolean;
      totalSacas: number;
      entries: ProductionEntry[];
    }> = {};

    filteredEntries.forEach(e => {
      const sacas = Number(e.qtddSacas) || 0;
      const rawCli = (e.clienteTerceiro || '').trim().toUpperCase();
      const isPropria = 
        e.tipoOperacao === 'PROPRIA' || 
        rawCli.includes('CAPRICORN') || 
        rawCli.includes('ECOM') || 
        rawCli.includes('PROPRIA') ||
        (!rawCli && e.tipoOperacao !== 'TERCEIRO');

      const clientName = isPropria 
        ? 'EMPRESA CAPRICÓRNIO (OPERAÇÃO PRÓPRIA)' 
        : (rawCli || 'TERCEIRO GERAL');

      if (!clientMap[clientName]) {
        clientMap[clientName] = {
          clientName,
          isPropria,
          totalSacas: 0,
          entries: [],
        };
      }

      clientMap[clientName].totalSacas += sacas;
      clientMap[clientName].entries.push(e);
    });

    return Object.values(clientMap)
      .map(c => {
        // Monta os 8 cards de atividades padrão
        const cardList: ActivityCardItem[] = STANDARD_ACTIVITIES.map(def => {
          let sum = 0;
          c.entries.forEach(e => {
            const ativUpper = (e.atividade || '').trim().toUpperCase();
            if (def.match(ativUpper)) {
              sum += (Number(e.qtddSacas) || 0);
            }
          });
          return {
            setor: def.setor,
            atividade: def.atividade,
            quantidade: Math.round(sum)
          };
        });

        // Verifica se há atividades customizadas que não bateram nos 8 cards
        const extraCardsMap: Record<string, { setor: string; quantidade: number }> = {};
        c.entries.forEach(e => {
          const ativUpper = (e.atividade || '').trim().toUpperCase();
          const matched = STANDARD_ACTIVITIES.some(def => def.match(ativUpper));
          if (!matched && ativUpper) {
            if (!extraCardsMap[ativUpper]) {
              extraCardsMap[ativUpper] = { setor: e.setor || 'GERAL', quantidade: 0 };
            }
            extraCardsMap[ativUpper].quantidade += (Number(e.qtddSacas) || 0);
          }
        });

        Object.entries(extraCardsMap).forEach(([extraAtiv, val]) => {
          cardList.push({
            setor: val.setor,
            atividade: extraAtiv,
            quantidade: Math.round(val.quantidade)
          });
        });

        return {
          clientName: c.clientName,
          isPropria: c.isPropria,
          totalSacas: c.totalSacas,
          atividadesCards: cardList
        };
      })
      .sort((a, b) => {
        // Capricórnio primeiro, depois clientes por volume decrescente
        if (a.isPropria && !b.isPropria) return -1;
        if (!a.isPropria && b.isPropria) return 1;
        return b.totalSacas - a.totalSacas;
      });
  }, [filteredEntries]);

  // Tema de cores
  const theme = useMemo(() => {
    if (operacao === 'PROPRIA') {
      return {
        badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
        badgeTitle: 'bg-sky-950 text-sky-300 border-sky-700',
        headerBorder: 'border-sky-500/30',
        accentText: 'text-sky-400'
      };
    }
    if (operacao === 'TERCEIRO') {
      return {
        badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
        badgeTitle: 'bg-purple-950 text-purple-300 border-purple-700',
        headerBorder: 'border-purple-500/30',
        accentText: 'text-purple-400'
      };
    }
    return {
      badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      badgeTitle: 'bg-emerald-950 text-emerald-300 border-emerald-700',
      headerBorder: 'border-emerald-500/30',
      accentText: 'text-emerald-400'
    };
  }, [operacao]);

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl border ${theme.badgeBg}`}>
              {operacao === 'PROPRIA' && <Building2 size={22} />}
              {operacao === 'TERCEIRO' && <Users size={22} />}
              {operacao === 'ALL' && <Layers size={22} />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  {title}
                </h3>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${theme.badgeTitle}`}>
                  {periodoLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Resumo analítico de volume de sacas por atividade separado por cliente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
            title="Fechar Pop-up"
          >
            <X size={18} />
          </button>
        </div>

        {/* Resumo Superior: Volume Total e Clientes */}
        <div className="px-5 py-3.5 bg-slate-100/60 dark:bg-slate-950/40 border-b border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Volume Total Geral:</span>
            <span className="text-base sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
              {totalSacas.toLocaleString('pt-BR')} <span className="text-xs font-semibold text-slate-400">sacas</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
              {clientsData.length} {clientsData.length === 1 ? 'Cliente Registrado' : 'Clientes Registrados'}
            </span>
          </div>
        </div>

        {/* Conteúdo: Blocos por Cliente com Cards de Atividade (Estilo Soma de Produtividade) */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 custom-scrollbar flex-1">
          {clientsData.length === 0 ? (
            <div className="py-12 text-center text-slate-400 dark:text-slate-500">
              <Package size={36} className="mx-auto mb-2 opacity-40" />
              <p className="font-bold text-sm">Nenhum apontamento com volume registrado para este período.</p>
              <p className="text-xs mt-1">Verifique a data selecionada ou adicione novos lançamentos no Boletim de Produção.</p>
            </div>
          ) : (
            clientsData.map(cli => {
              const isCapri = cli.isPropria;
              const headerBorder = isCapri ? 'border-sky-500/30' : 'border-purple-500/30';
              const cardBorder = isCapri 
                ? 'border-sky-200 dark:border-sky-900/60' 
                : 'border-purple-200/80 dark:border-purple-900/60';
              const cardBg = isCapri 
                ? 'bg-sky-50/15 dark:bg-sky-950/20' 
                : 'bg-purple-50/15 dark:bg-purple-950/20';
              const titleColor = isCapri ? 'text-sky-400' : 'text-purple-400';

              return (
                <div 
                  key={cli.clientName}
                  className={`p-4 sm:p-5 rounded-2xl border ${cardBorder} ${cardBg} shadow-sm space-y-3.5`}
                >
                  {/* Cabeçalho do Cliente: Nome + TOTAL ACUMULADO */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <TrendingUp size={18} className={titleColor} />
                      <h4 className="text-xs sm:text-sm font-black uppercase tracking-wide text-slate-900 dark:text-slate-100">
                        {cli.clientName} — <span className="capitalize">{periodoLabel}</span>
                      </h4>
                    </div>

                    <div className="px-3 py-1 rounded-lg flex items-center gap-2 bg-slate-900 text-white border border-slate-800 self-start sm:self-auto shadow-xs">
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-300">TOTAL ACUMULADO:</span>
                      <span className="text-xs sm:text-sm font-black text-emerald-400 font-mono">
                        {cli.totalSacas.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-slate-400">sacas</span>
                      </span>
                    </div>
                  </div>

                  {/* Grid de Cards de Atividades (8 Colunas Idêntico à Referência Visual) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3 mt-3">
                    {cli.atividadesCards.map((row, idx) => (
                      <div 
                        key={idx} 
                        className="p-2.5 rounded-xl text-center bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-xs flex flex-col justify-between"
                      >
                        <span className="text-[8.5px] font-black uppercase tracking-wider block truncate text-slate-400">
                          {row.setor}
                        </span>
                        <span className="text-[10px] font-bold block truncate text-slate-700 dark:text-slate-200 my-0.5" title={row.atividade}>
                          {row.atividade}
                        </span>
                        <span className="text-xs sm:text-sm font-black font-mono block text-slate-900 dark:text-slate-100">
                          {row.quantidade.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé com Fechar */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 size={14} className="text-emerald-500" />
            <span>Dados consolidados em tempo real com base no registro operacional.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-black text-white bg-slate-800 hover:bg-slate-700 active:scale-95 rounded-xl transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

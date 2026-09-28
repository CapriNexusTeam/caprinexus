// src/components/logisticaArmazem/aiMonitor/components/ContratosTabelaView.tsx
import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  Ship, 
  ExternalLink,
  ChevronDown,
  CheckSquare,
  Square
} from 'lucide-react';
import { ContratoLogistico, EtapaPendencia } from '../types';

interface ContratosTabelaViewProps {
  contratos: ContratoLogistico[];
  etapaFiltro: EtapaPendencia | null;
  riscoFiltro: string | null;
  onCobrarContrato: (contrato: ContratoLogistico) => void;
  onCobrarSelecionados?: (contratos: ContratoLogistico[], etapa?: EtapaPendencia) => void;
  onEditarStatus?: (contrato: ContratoLogistico) => void;
}

const ETAPAS_LISTA: { id: EtapaPendencia; nome: string; icon: string }[] = [
  { id: 'booking', nome: 'Booking', icon: '⚓' },
  { id: 'amostra', nome: 'Amostra', icon: '🧪' },
  { id: 'marcacao', nome: 'Marcação', icon: '🏷️' },
  { id: 'si', nome: 'SI', icon: '📄' },
  { id: 'cafe_pronto', nome: 'Café Pronto', icon: '☕' },
  { id: 'fumigacao', nome: 'Fumigação', icon: '☣️' },
  { id: 'estufagem', nome: 'Estufagem', icon: '📦' },
];

export const ContratosTabelaView: React.FC<ContratosTabelaViewProps> = ({
  contratos,
  etapaFiltro,
  riscoFiltro,
  onCobrarContrato,
  onCobrarSelecionados,
  onEditarStatus
}) => {
  const [busca, setBusca] = useState('');
  const [filtroStatusGeral, setFiltroStatusGeral] = useState<'TODOS' | 'PENDENTES' | 'RISCO_ALTO'>('TODOS');
  const [subEtapaFiltro, setSubEtapaFiltro] = useState<EtapaPendencia | 'TODAS'>('TODAS');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Sincroniza se vier etapaFiltro via props
  useEffect(() => {
    if (etapaFiltro) {
      setSubEtapaFiltro(etapaFiltro);
    }
  }, [etapaFiltro]);

  // Filtragem combinada
  const contratosFiltrados = React.useMemo(() => {
    return contratos.filter(c => {
      // Filtro de busca textual
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const match = 
          c.numeroContrato.toLowerCase().includes(termo) ||
          (c.numeroVenda && c.numeroVenda.toLowerCase().includes(termo)) ||
          c.cliente.toLowerCase().includes(termo) ||
          c.destino.toLowerCase().includes(termo) ||
          c.tipoCafe.toLowerCase().includes(termo);
        if (!match) return false;
      }

      // Filtro de Etapa vindo dos cards ou chips locais
      const etapaAtiva = subEtapaFiltro !== 'TODAS' ? subEtapaFiltro : etapaFiltro;
      if (etapaAtiva) {
        const temPendenciaNestaEtapa = c.pendenciasAtivas.some(p => p.etapa === etapaAtiva);
        if (!temPendenciaNestaEtapa) return false;
      }

      // Filtro de Risco vindo dos KPIs
      if (riscoFiltro === 'OK' && c.pendenciasAtivas.length > 0) return false;
      if (riscoFiltro === 'PENDENTES' && c.pendenciasAtivas.length === 0) return false;
      if (riscoFiltro === 'ALTO' && c.nivelRisco !== 'ALTO') return false;

      // Filtro de status rápido local
      if (filtroStatusGeral === 'PENDENTES' && c.pendenciasAtivas.length === 0) return false;
      if (filtroStatusGeral === 'RISCO_ALTO' && c.nivelRisco !== 'ALTO') return false;

      return true;
    });
  }, [contratos, busca, etapaFiltro, subEtapaFiltro, riscoFiltro, filtroStatusGeral]);

  return (
    <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      
      {/* Barra de Filtros e Busca */}
      <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nº contrato, venda, cliente, destino ou tipo de café..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500"
            />
          </div>
          {busca && (
            <button
              onClick={() => setBusca('')}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Filtros Rápidos */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFiltroStatusGeral('TODOS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              filtroStatusGeral === 'TODOS'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Todos ({contratos.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatusGeral('PENDENTES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              filtroStatusGeral === 'PENDENTES'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
            }`}
          >
            Pendentes ({contratos.filter(c => c.pendenciasAtivas.length > 0).length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroStatusGeral('RISCO_ALTO')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              filtroStatusGeral === 'RISCO_ALTO'
                ? 'bg-red-600 text-white shadow-xs'
                : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
            }`}
          >
            Risco Alto ({contratos.filter(c => c.nivelRisco === 'ALTO').length})
          </button>
        </div>
      </div>

      {/* Sub-barra de Filtro por Etapa Específica (Booking, Amostra, Marcação, etc.) */}
      <div className="px-3.5 sm:px-4 py-2 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto custom-scroll">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0 flex items-center gap-1">
          <Filter size={11} /> Filtrar Etapa:
        </span>
        <button
          type="button"
          onClick={() => setSubEtapaFiltro('TODAS')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer ${
            subEtapaFiltro === 'TODAS'
              ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
          }`}
        >
          Todas
        </button>
        {ETAPAS_LISTA.map(et => {
          const count = contratos.filter(c => c.pendenciasAtivas.some(p => p.etapa === et.id)).length;
          const isAtiva = subEtapaFiltro === et.id;
          return (
            <button
              key={et.id}
              type="button"
              onClick={() => setSubEtapaFiltro(isAtiva ? 'TODAS' : et.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition flex items-center gap-1.5 cursor-pointer ${
                isAtiva
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <span>{et.icon}</span>
              <span>{et.nome}</span>
              {count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isAtiva ? 'bg-indigo-800 text-white' : 'bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Barra de Ações em Lote (Quando houver contratos selecionados) */}
      {selectedIds.size > 0 && (
        <div className="px-3.5 sm:px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              {selectedIds.size} {selectedIds.size === 1 ? 'contrato selecionado' : 'contratos selecionados'} para cobrança
            </span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 hidden sm:inline">
              ({contratos.filter(c => selectedIds.has(c.id)).map(c => `#${c.numeroContrato}`).join(', ')})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const selecionados = contratos.filter(c => selectedIds.has(c.id));
                if (onCobrarSelecionados) {
                  onCobrarSelecionados(selecionados, subEtapaFiltro !== 'TODAS' ? subEtapaFiltro : undefined);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Send size={13} />
              <span>Cobrar Selecionados ({selectedIds.size})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-xs font-medium hover:bg-slate-200/50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Limpar Seleção
            </button>
          </div>
        </div>
      )}

      {/* Tabela de Contratos */}
      <div className="overflow-x-auto custom-scroll">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-3 w-10 text-center whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={contratosFiltrados.length > 0 && contratosFiltrados.every(c => selectedIds.has(c.id))}
                  onChange={() => {
                    if (contratosFiltrados.length > 0 && contratosFiltrados.every(c => selectedIds.has(c.id))) {
                      setSelectedIds(new Set());
                    } else {
                      const novos = new Set(selectedIds);
                      contratosFiltrados.forEach(c => novos.add(c.id));
                      setSelectedIds(novos);
                    }
                  }}
                  aria-label="Selecionar todos os contratos filtrados"
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
              </th>
              <th className="py-3 px-3.5 whitespace-nowrap">Contrato / Venda</th>
              <th className="py-3 px-3 whitespace-nowrap">Cliente & Destino</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">ETD / Dias</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Booking</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Amostra</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Marcação</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">SI</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Café Pronto</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Fumigação</th>
              <th className="py-3 px-2 text-center whitespace-nowrap">Estufagem</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Risco</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Cobrança</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {contratosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={13} className="py-12 text-center text-slate-400">
                  Nenhum contrato encontrado para os filtros selecionados.
                </td>
              </tr>
            ) : (
              contratosFiltrados.map(contrato => {
                const isRiscoAlto = contrato.nivelRisco === 'ALTO';
                const hasPendencias = contrato.pendenciasAtivas.length > 0;
                const isSelected = selectedIds.has(contrato.id);

                return (
                  <tr 
                    key={contrato.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                        : isRiscoAlto 
                        ? 'bg-red-500/5 dark:bg-red-950/20 hover:bg-red-500/10' 
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Checkbox de Seleção */}
                    <td className="py-3 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedIds(prev => {
                            const next = new Set(prev);
                            if (next.has(contrato.id)) next.delete(contrato.id);
                            else next.add(contrato.id);
                            return next;
                          });
                        }}
                        aria-label={`Selecionar contrato #${contrato.numeroContrato}`}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </td>

                    {/* Contrato / Venda */}
                    <td className="py-3 px-3.5 whitespace-nowrap font-mono">
                      <div className="flex items-center gap-2">
                        {isRiscoAlto && (
                          <span className="w-2 h-2 rounded-full bg-red-500 animate-ping shrink-0" title="Contrato em Risco Alto"></span>
                        )}
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            #{contrato.numeroContrato}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {contrato.quantidadeSacas} sacas • {contrato.numeroVenda || 'Venda'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Cliente & Destino */}
                    <td className="py-3 px-3 max-w-[220px]">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200" title={contrato.cliente}>
                        {contrato.cliente}
                      </div>
                      <div className="truncate text-[10px] text-slate-400 flex items-center gap-1" title={contrato.destino}>
                        <Ship size={11} className="shrink-0 text-teal-500" />
                        <span>{contrato.destino}</span>
                      </div>
                    </td>

                    {/* ETD e Dias */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {contrato.etd ? new Date(contrato.etd).toLocaleDateString('pt-BR') : 'N/D'}
                      </div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full inline-block mt-0.5 ${
                        contrato.diasAteEtd <= 7 
                          ? 'bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400' 
                          : 'text-slate-400'
                      }`}>
                        {contrato.diasAteEtd}d restantes
                      </span>
                    </td>

                    {/* 1. Booking */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusBooking === 'Pendente'
                          ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusBooking}
                      </span>
                    </td>

                    {/* 2. Amostras */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusAmostra !== 'Aprovada'
                          ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusAmostra}
                      </span>
                    </td>

                    {/* 3. Marcação */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusMarcacao !== 'Aprovado'
                          ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusMarcacao}
                      </span>
                    </td>

                    {/* 4. SI */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusSI === 'Aguardando'
                          ? 'bg-cyan-100 dark:bg-cyan-950/80 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusSI}
                      </span>
                    </td>

                    {/* 5. Café Pronto */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusCafePronto === 'Não'
                          ? 'bg-orange-100 dark:bg-orange-950/80 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusCafePronto === 'Sim' ? 'Pronto' : 'Não'}
                      </span>
                    </td>

                    {/* 6. Fumigação */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold inline-block ${
                        contrato.statusFumigacao === 'Pendente'
                          ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                          : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {contrato.statusFumigacao}
                      </span>
                    </td>

                    {/* 7. Estufagem */}
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      {contrato.pendenciasAtivas.some(p => p.etapa === 'estufagem') ? (
                        <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                          Vencida
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-mono">
                          {contrato.dataEstufagemPrevista ? new Date(contrato.dataEstufagemPrevista).toLocaleDateString('pt-BR') : 'OK'}
                        </span>
                      )}
                    </td>

                    {/* Nível de Risco */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        contrato.nivelRisco === 'ALTO'
                          ? 'bg-red-500 text-white shadow-xs'
                          : contrato.nivelRisco === 'MEDIO'
                          ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                      }`}>
                        {contrato.nivelRisco}
                      </span>
                    </td>

                    {/* Ação de Cobrança */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {hasPendencias ? (
                        <button
                          type="button"
                          onClick={() => onCobrarContrato(contrato)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center justify-center gap-1 mx-auto cursor-pointer shadow-xs"
                          title="Gerar cobrança WhatsApp / E-mail deste contrato"
                        >
                          <Send size={12} />
                          <span>Cobrar</span>
                        </button>
                      ) : (
                        <span className="text-emerald-500 dark:text-emerald-400 flex items-center justify-center gap-1 font-bold text-[11px]">
                          <CheckCircle2 size={13} />
                          OK
                        </span>
                      )}
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
};

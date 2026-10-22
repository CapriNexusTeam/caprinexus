import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Wrench, 
  Calendar, 
  Building2, 
  DollarSign, 
  Clock, 
  FileText, 
  PlusCircle, 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  Layers, 
  ShieldCheck,
  ExternalLink,
  Filter
} from 'lucide-react';
import { AssetRecord } from '../../inventarioPatrimonial/types';
import { OrdemServico } from '../types';
import { manutencaoService } from '../../../services/manutencaoService';

interface ManutencaoAtivoFichaModalProps {
  isOpen: boolean;
  ativo: AssetRecord | null;
  onClose: () => void;
  onOpenNovaOsParaAtivo?: (ativoTag: string) => void;
  onSelectOrder?: (order: OrdemServico) => void;
}

export const ManutencaoAtivoFichaModal: React.FC<ManutencaoAtivoFichaModalProps> = ({
  isOpen,
  ativo,
  onClose,
  onOpenNovaOsParaAtivo,
  onSelectOrder
}) => {
  if (!isOpen || !ativo) return null;

  // Busca histórico de ordens de serviço do ativo
  const ordens = useMemo(() => {
    return manutencaoService.getOrdensByAtivo(ativo.tag || ativo.id);
  }, [ativo]);

  // Filtros do Histórico de O.S
  const [filtroAno, setFiltroAno] = useState<string>('TODOS');
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [filtroTipo, setFiltroTipo] = useState<string>('TODOS');

  // Anos disponíveis nas ordens deste ativo
  const anosDisponiveis = useMemo(() => {
    const setAnos = new Set<string>();
    ordens.forEach(o => {
      if (o.dataAbertura) {
        const parts = o.dataAbertura.split(/[-/]/);
        const ano = parts.find(p => p.length === 4);
        if (ano) setAnos.add(ano);
      }
    });
    return Array.from(setAnos).sort().reverse();
  }, [ordens]);

  // Ordens filtradas para exibição no Kardex
  const ordensFiltradas = useMemo(() => {
    return ordens.filter(o => {
      if (filtroAno !== 'TODOS') {
        const parts = o.dataAbertura?.split(/[-/]/) || [];
        const ano = parts.find(p => p.length === 4);
        if (ano !== filtroAno) return false;
      }
      if (filtroStatus !== 'TODOS') {
        const st = (o.status || '').toUpperCase();
        if (filtroStatus === 'CONCLUIDAS' && st !== 'CONCLUIDA' && st !== 'CONCLUÍDO') return false;
        if (filtroStatus === 'ABERTAS' && (st === 'CONCLUIDA' || st === 'CONCLUÍDO' || st === 'CANCELADA' || st === 'CANCELADO')) return false;
        if (filtroStatus === 'EM_EXECUCAO' && st !== 'EM_EXECUCAO' && st !== 'EM EXECUÇÃO' && st !== 'ATRIBUIDA') return false;
      }
      if (filtroTipo !== 'TODOS' && o.tipoManutencao !== filtroTipo) {
        return false;
      }
      return true;
    });
  }, [ordens, filtroAno, filtroStatus, filtroTipo]);

  // Cálculos consolidados de Engenharia e Confiabilidade
  const metricas = useMemo(() => {
    let custoTotal = 0;
    let custoPecas = 0;
    let downtimeTotal = 0;
    let corretivas = 0;
    let preventivas = 0;
    let ordensValidas = 0;

    ordens.forEach(o => {
      const st = (o.status || '').toUpperCase();
      if (st === 'CANCELADA' || st === 'CANCELADO') return;

      ordensValidas++;
      custoTotal += (o.custo || 0);
      custoPecas += (o.custoPecas || 0);
      downtimeTotal += (o.tempoParadaHoras || 0);
      if (o.tipoManutencao === 'Preventiva') preventivas++;
      else corretivas++;
    });

    const totalHorasBase = 720; // 720 horas de operação mensal de referência
    const mttr = ordensValidas > 0 ? (downtimeTotal / ordensValidas).toFixed(1) : '0';
    const mtbf = corretivas > 0 
      ? Math.max(0, (totalHorasBase - downtimeTotal) / corretivas).toFixed(1) 
      : (totalHorasBase - downtimeTotal).toFixed(0);
    const disponibilidade = totalHorasBase > 0 
      ? Math.max(0, Math.min(100, (((totalHorasBase - downtimeTotal) / totalHorasBase) * 100))).toFixed(1)
      : '100.0';

    return {
      custoTotal,
      custoPecas,
      downtimeTotal,
      corretivas,
      preventivas,
      total: ordensValidas,
      totalRegistradas: ordens.length,
      mttr,
      mtbf,
      disponibilidade
    };
  }, [ordens]);

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header do Ativo */}
        <div className="relative bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-6 py-5 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-blue-600/20 text-blue-400 rounded-2xl border border-blue-500/30">
              <Activity size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black bg-blue-500 text-white px-2 py-0.5 rounded shadow-sm">
                  {ativo.tag || 'SEM TAG'}
                </span>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  {ativo.description}
                </h2>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  ativo.status === 'ATIVO' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                  ativo.status === 'EM_MANUTENCAO' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                  'bg-slate-500/20 text-slate-300 border-slate-500/30'
                }`}>
                  {ativo.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {ativo.manufacturer} {ativo.model ? `• Modelo: ${ativo.model}` : ''} • Localização: {ativo.macroArea} ({ativo.room || 'Principal'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onOpenNovaOsParaAtivo && (
              <button
                type="button"
                onClick={() => {
                  onOpenNovaOsParaAtivo(ativo.tag);
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench size={15} />
                <span>Abrir Ordem de Serviço</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-800 dark:text-slate-200">
          
          {/* Grid de Indicadores de Engenharia & Confiabilidade */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* 1. Total OS */}
            <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
              <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">Total de O.S</span>
                <Wrench size={14} />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                {metricas.total}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                {metricas.preventivas} Prev • {metricas.corretivas} Corr
              </p>
            </div>

            {/* 2. Downtime */}
            <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">Downtime</span>
                <Clock size={14} />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                {metricas.downtimeTotal}<span className="text-xs font-semibold">h</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                Parada total
              </p>
            </div>

            {/* 3. Disponibilidade % */}
            <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/50">
              <div className="flex items-center justify-between text-teal-600 dark:text-teal-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">Disponibilidade</span>
                <ShieldCheck size={14} />
              </div>
              <div className="text-xl font-black text-teal-700 dark:text-teal-300">
                {metricas.disponibilidade}%
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                Uptime operacional
              </p>
            </div>

            {/* 4. MTBF */}
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50">
              <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">MTBF</span>
                <Activity size={14} />
              </div>
              <div className="text-xl font-black text-indigo-700 dark:text-indigo-300">
                {metricas.mtbf}<span className="text-xs font-semibold">h</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate" title="Tempo Médio Entre Falhas">
                Entre falhas
              </p>
            </div>

            {/* 5. MTTR */}
            <div className="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50">
              <div className="flex items-center justify-between text-purple-600 dark:text-purple-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">MTTR</span>
                <Wrench size={14} />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                {metricas.mttr}<span className="text-xs font-semibold">h</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate" title="Tempo Médio para Reparo">
                Médio reparo
              </p>
            </div>

            {/* 6. Custo Total Acumulado */}
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider">Custo Total</span>
                <DollarSign size={14} />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                R$ {metricas.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate" title={`Peças: R$ ${metricas.custoPecas.toFixed(2)}`}>
                Peças: R$ {metricas.custoPecas.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>

          {/* Ficha Técnica Cadastral */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <FileText size={14} className="text-blue-500" />
              Especificações Técnicas do Inventário
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Número de Série:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{ativo.serialNumber || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Tensão Elétrica:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{ativo.voltage || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Potência:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{ativo.power || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Ano de Fabricação:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{ativo.manufactureYear || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Kardex de Manutenções do Ativo */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench size={16} className="text-blue-600 dark:text-blue-400" />
                Kardex de Manutenções do Ativo ({ordensFiltradas.length}{ordensFiltradas.length !== ordens.length ? ` de ${ordens.length}` : ''})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Histórico completo em ordem cronológica
              </span>
            </div>

            {/* Barra de Filtros por Período / Ano e Status */}
            {ordens.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-bold text-[11px]">
                  <Filter size={13} className="text-blue-500" />
                  <span>Filtrar Histórico:</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Filtro por Ano */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Ano:</span>
                    <select
                      value={filtroAno}
                      onChange={e => setFiltroAno(e.target.value)}
                      className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold dark:text-white focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="TODOS">Todos os Anos</option>
                      {anosDisponiveis.map(ano => (
                        <option key={ano} value={ano}>{ano}</option>
                      ))}
                    </select>
                  </div>

                  {/* Filtro por Status */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Status:</span>
                    <select
                      value={filtroStatus}
                      onChange={e => setFiltroStatus(e.target.value)}
                      className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold dark:text-white focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="TODOS">Todos os Status</option>
                      <option value="ABERTAS">Em Aberto</option>
                      <option value="EM_EXECUCAO">Em Execução</option>
                      <option value="CONCLUIDAS">Concluídas</option>
                    </select>
                  </div>

                  {/* Filtro por Tipo */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Tipo:</span>
                    <select
                      value={filtroTipo}
                      onChange={e => setFiltroTipo(e.target.value)}
                      className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold dark:text-white focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="TODOS">Todos os Tipos</option>
                      <option value="Corretiva">Corretiva</option>
                      <option value="Preventiva">Preventiva</option>
                      <option value="Preditiva">Preditiva</option>
                      <option value="Melhoria">Melhoria</option>
                    </select>
                  </div>

                  {(filtroAno !== 'TODOS' || filtroStatus !== 'TODOS' || filtroTipo !== 'TODOS') && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroAno('TODOS');
                        setFiltroStatus('TODOS');
                        setFiltroTipo('TODOS');
                      }}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold ml-1 cursor-pointer"
                    >
                      Limpar Filtros
                    </button>
                  )}
                </div>
              </div>
            )}

            {ordensFiltradas.length > 0 ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold">
                    <tr>
                      <th className="p-3">O.S #</th>
                      <th className="p-3">Data</th>
                      <th className="p-3">Tipo</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Técnico / Responsável</th>
                      <th className="p-3">Ocorrência e Ações</th>
                      <th className="p-3">Peças Aplicadas</th>
                      <th className="p-3 text-center">Downtime</th>
                      <th className="p-3 text-right">Custo</th>
                      <th className="p-3 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {ordensFiltradas.map(o => (
                      <tr key={o.id || o.numeroOs} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                        <td className="p-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {o.numeroOSFormatado || `OS-${String(o.numeroOs).padStart(2, '0')}`}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {o.dataAbertura}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full font-medium ${
                            o.tipoManutencao === 'Preventiva' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                            'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                          }`}>
                            {o.tipoManutencao}
                          </span>
                        </td>
                        <td className="p-3">
                          {(() => {
                            const st = (o.status || '').toUpperCase();
                            const isCancelada = st === 'CANCELADA' || st === 'CANCELADO';
                            if (isCancelada) {
                              return (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                  Cancelada
                                </span>
                              );
                            }
                            return (
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {o.status}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="p-3 text-slate-700 dark:text-slate-300">
                          {o.tecnicoResponsavel || o.responsavel || '-'}
                        </td>
                        <td className="p-3 max-w-xs truncate text-slate-600 dark:text-slate-400" title={o.descricaoOcorrencia || o.acoesRealizadas}>
                          {o.acoesRealizadas || o.descricaoOcorrencia || '-'}
                        </td>
                        <td className="p-3 max-w-[140px] truncate">
                          {(() => {
                            const isCancelada = (o.status || '').toUpperCase() === 'CANCELADA' || (o.status || '').toUpperCase() === 'CANCELADO';
                            if (isCancelada) {
                              return (
                                <span className="text-[10px] text-slate-400 italic">
                                  Estornada / Cancelada
                                </span>
                              );
                            }
                            if (o.pecasUtilizadas && o.pecasUtilizadas.length > 0) {
                              return (
                                <span 
                                  className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded"
                                  title={o.pecasUtilizadas.map(p => `${p.quantidade}x ${p.codigo} (${p.descricao})`).join(', ')}
                                >
                                  {o.pecasUtilizadas.map(p => `${p.quantidade}x ${p.codigo}`).join(', ')}
                                </span>
                              );
                            }
                            return <span className="text-slate-400 text-[10px]">-</span>;
                          })()}
                        </td>
                        <td className="p-3 text-center font-semibold text-slate-700 dark:text-slate-300">
                          {((o.status || '').toUpperCase() === 'CANCELADA' || (o.status || '').toUpperCase() === 'CANCELADO') ? '-' : (o.tempoParadaHoras ? `${o.tempoParadaHoras}h` : '-')}
                        </td>
                        <td className="p-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {((o.status || '').toUpperCase() === 'CANCELADA' || (o.status || '').toUpperCase() === 'CANCELADO') ? (
                            <div>
                              <span className="line-through text-slate-400 text-[11px] font-normal block">
                                R$ {Number(o.custo || 0).toFixed(2)}
                              </span>
                              <span className="text-[10px] text-rose-600 dark:text-rose-400 block font-bold">
                                R$ 0,00 (Cancelada)
                              </span>
                            </div>
                          ) : (
                            `R$ ${Number(o.custo || 0).toFixed(2)}`
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {onSelectOrder && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectOrder(o);
                                onClose();
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition"
                            >
                              Ver / Atender
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs space-y-2">
                <ShieldCheck size={32} className="mx-auto text-slate-400" />
                <p className="font-medium text-slate-600 dark:text-slate-300">
                  Nenhuma Ordem de Serviço registrada para este ativo até o momento.
                </p>
                <p className="text-[11px]">
                  Quando forem abertas ordens de serviço corretivas ou preventivas para este equipamento, o histórico e custos aparecerão consolidados aqui.
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-950 p-4 px-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Fechar Ficha
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};

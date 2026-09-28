import React, { useState, useMemo } from 'react';
import { ProductionEntry } from '../../types';
import { getMonthlyRebeneficioFromEntries, getWeeklyMatrixFromEntries, RebeneficioDaily } from '../../services/warehouseData';
import { Card, Button } from '../ui';
import { 
  CalendarRange, 
  Trophy, 
  TrendingUp, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  ArrowUpRight,
  Filter,
  Download,
  Calendar,
  PackageCheck,
  Award
} from 'lucide-react';

interface WarehouseResumoZeroTabProps {
  entries: ProductionEntry[];
  selectedDate: string;
}

export const WarehouseResumoZeroTab: React.FC<WarehouseResumoZeroTabProps> = ({
  entries,
  selectedDate,
}) => {
  // Weekly Matrix Structure dynamically derived from actual entries
  const { weekDays, rows: weeklyMatrix } = useMemo(() => {
    return getWeeklyMatrixFromEntries(entries, selectedDate);
  }, [entries, selectedDate]);

  // Rebenefício 31 days records dynamically derived from entries for current month
  const rebeneficioData = useMemo(() => {
    const monthStr = (selectedDate || '').slice(0, 7);
    return getMonthlyRebeneficioFromEntries(entries, monthStr);
  }, [entries, selectedDate]);

  // Calculate day movement for currently selected date from real entries
  const dayMovement = useMemo(() => {
    const dayEntries = entries.filter(e => e.data === selectedDate);
    const sectorsMap = [
      { label: 'Recebimento', match: ['RECEBIMENTO'] },
      { label: 'Reben. Produção', match: ['REBENEFÍCIO (PRODUÇÃO)'] },
      { label: 'Reben. Repasse', match: ['REBENEFÍCIO (REPASSE)'] },
      { label: 'Stickers / VDP', match: ['APLICAÇÃO DE VDP', 'APLICAÇÃO DE STICKERS'] },
      { label: 'Pilha Simples', match: ['PILHA SIMPLES (LIGA)'] },
      { label: 'Ensaque', match: ['ENSAQUE'] },
      { label: 'Embarque', match: ['EMBARQUE'] },
      { label: 'Coleta / Vácuo', match: ['COLETA', 'VÁCUO'] },
    ];

    return sectorsMap.map(s => {
      const matched = dayEntries.filter(e => s.match.some(m => e.atividade.toUpperCase().includes(m.toUpperCase())));
      const volume = matched.reduce((acc, curr) => acc + curr.qtddSacas, 0);
      return { setor: s.label, volume };
    });
  }, [entries, selectedDate]);

  const totalDiaVolume = useMemo(() => {
    return dayMovement.reduce((acc, curr) => acc + curr.volume, 0);
  }, [dayMovement]);

  // Dynamic Ranking Pódio da Semana
  const podiumRanking = useMemo(() => {
    return [...weeklyMatrix]
      .sort((a, b) => b.total - a.total)
      .map((item, idx) => ({
        posicao: `${idx + 1}º`,
        setor: item.setor,
        total: item.total,
      }));
  }, [weeklyMatrix]);

  const totalGeralSemana = useMemo(() => {
    return weeklyMatrix.reduce((acc, curr) => acc + curr.total, 0);
  }, [weeklyMatrix]);

  // Totals for Rebenefício table
  const rebeneficioTotals = useMemo(() => {
    const totalProd = rebeneficioData.reduce((acc, curr) => acc + curr.producao, 0);
    const totalRep = rebeneficioData.reduce((acc, curr) => acc + curr.repasse, 0);
    const totalMeta = rebeneficioData.reduce((acc, curr) => acc + curr.metaDiaria, 0);
    const atingimento = totalMeta > 0 ? ((totalProd / totalMeta) * 100).toFixed(1) : '0';
    return { totalProd, totalRep, totalMeta, atingimento };
  }, [rebeneficioData]);

  return (
    <div className="space-y-6">
      {/* Top 3-Columns Section (Exact layout of Image 3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Volume de Movimentação do Dia */}
        <Card className="lg:col-span-3 p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Volume de Movimentação do Dia
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono">
                {selectedDate.split('-').reverse().join('/')}
              </span>
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 font-bold uppercase text-[10px]">
                  <th className="py-2 text-left">Setor</th>
                  <th className="py-2 text-right">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {dayMovement.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                    <td className="py-2 text-slate-700 dark:text-slate-300">{row.setor}</td>
                    <td className="py-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      {row.volume > 0 ? row.volume.toLocaleString('pt-BR') : '0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-lg">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">TOTAL DO DIA:</span>
            <span className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {totalDiaVolume.toLocaleString('pt-BR')} <span className="text-xs font-normal">sacas</span>
            </span>
          </div>
        </Card>

        {/* Center: Weekly Matrix (Dom a Sáb) */}
        <Card className="lg:col-span-6 p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <CalendarRange size={15} className="text-emerald-600" />
              Consolidado da Semana ({weekDays[0]?.dateFormatted || ''} a {weekDays[6]?.dateFormatted || ''})
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono">
              Total: {totalGeralSemana.toLocaleString('pt-BR')} sc
            </span>
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                <th className="py-2.5 px-2 text-left">Setor</th>
                {weekDays.map(d => (
                  <th key={d.dateIso} className="py-2.5 px-1.5 text-center">
                    <span className="block">{d.label}</span>
                    <span className="text-[9px] font-normal opacity-70 block">{d.dateFormatted.slice(0, 5)}</span>
                  </th>
                ))}
                <th className="py-2.5 px-2 text-right bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
              {weeklyMatrix.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                  <td className="py-2 px-2 text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                    {row.setor}
                  </td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.dom > 0 ? row.dom.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.seg > 0 ? row.seg.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.ter > 0 ? row.ter.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.qua > 0 ? row.qua.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.qui > 0 ? row.qui.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.sex > 0 ? row.sex.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-1 text-center font-mono text-[11px]">{row.sab > 0 ? row.sab.toLocaleString('pt-BR') : '-'}</td>
                  <td className="py-2 px-2 text-right font-mono font-black text-slate-900 dark:text-slate-100 bg-emerald-50/30 dark:bg-emerald-950/20">
                    {row.total.toLocaleString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* Right: Pódio da Semana */}
        <Card className="lg:col-span-3 p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy size={15} className="text-amber-500" />
                Pódio da Semana: Volume
              </h3>
              <span className="text-[10px] font-bold text-slate-400">Ranking</span>
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 font-bold uppercase text-[10px]">
                  <th className="py-2 text-center w-8">Pos</th>
                  <th className="py-2 text-left">Setor / Atividade</th>
                  <th className="py-2 text-right">Total Sacas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {podiumRanking.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                    <td className="py-2 text-center font-bold">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                        idx === 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-black' :
                        idx === 1 ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' :
                        idx === 2 ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400' :
                        'text-slate-400'
                      }`}>
                        {p.posicao}
                      </span>
                    </td>
                    <td className="py-2 text-[11px] text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
                      {p.setor}
                    </td>
                    <td className="py-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      {p.total.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 pt-2 border-t border-slate-100 dark:border-slate-700 text-center">
            <span className="text-[11px] text-slate-400">
              Líder da semana: <strong className="text-emerald-600 dark:text-emerald-400">RECEBIMENTO (3.213 sc)</strong>
            </span>
          </div>
        </Card>
      </div>

      {/* Bottom Section: Rebenefício Daily Tracking throughout Month (01 a 31) */}
      <Card className="p-5 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-600 text-white shadow-sm">
              <Calendar size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                Acompanhamento Diário de Rebenefício — Agosto 2026
              </h3>
              <p className="text-xs text-slate-500">
                Registro diário da produção, repasse e comparação com a meta estabelecida de 800 sacas/dia.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="bg-slate-100 dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 mr-2">Total Produção:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{rebeneficioTotals.totalProd.toLocaleString('pt-BR')} sc</span>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded-lg font-bold">
              Meta Diária: 800 sc/dia
            </div>
          </div>
        </div>

        {/* 31 Days Table (Rendered in a 2-column responsive layout for easy scanning) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-2">
          {/* First Half (Days 1 to 16) */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-2 text-left">Dia</th>
                  <th className="py-2 px-2 text-right">Produção</th>
                  <th className="py-2 px-2 text-right">Repasse</th>
                  <th className="py-2 px-2 text-right">Meta Diária</th>
                  <th className="py-2 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {rebeneficioData.slice(0, 16).map((row, idx) => {
                  const atingiu = row.producao >= row.metaDiaria;
                  const teveMov = row.producao > 0;

                  return (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="py-2 px-2 font-mono font-bold text-slate-800 dark:text-slate-200">{row.dia}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        {row.producao > 0 ? row.producao.toLocaleString('pt-BR') : '-'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-red-500">
                        {row.repasse > 0 ? row.repasse.toLocaleString('pt-BR') : '-'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-600 dark:text-slate-400">
                        {row.metaDiaria}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {teveMov ? (
                          atingiu ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Meta Atingida ({Math.round((row.producao / row.metaDiaria) * 100)}%)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {Math.round((row.producao / row.metaDiaria) * 100)}%
                            </span>
                          )
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600 text-[10px]">Sem mov.</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Second Half (Days 17 to 31) */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-2 text-left">Dia</th>
                  <th className="py-2 px-2 text-right">Produção</th>
                  <th className="py-2 px-2 text-right">Repasse</th>
                  <th className="py-2 px-2 text-right">Meta Diária</th>
                  <th className="py-2 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {rebeneficioData.slice(16).map((row, idx) => {
                  const atingiu = row.producao >= row.metaDiaria;
                  const teveMov = row.producao > 0;

                  return (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="py-2 px-2 font-mono font-bold text-slate-800 dark:text-slate-200">{row.dia}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        {row.producao > 0 ? row.producao.toLocaleString('pt-BR') : '-'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-red-500">
                        {row.repasse > 0 ? row.repasse.toLocaleString('pt-BR') : '-'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-600 dark:text-slate-400">
                        {row.metaDiaria}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {teveMov ? (
                          atingiu ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Meta Atingida ({Math.round((row.producao / row.metaDiaria) * 100)}%)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {Math.round((row.producao / row.metaDiaria) * 100)}%
                            </span>
                          )
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600 text-[10px]">Sem mov.</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
};

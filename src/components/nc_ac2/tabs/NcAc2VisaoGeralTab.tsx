// src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx
// Aba Visão Geral (Dashboard Real e Operacional da NCAC 2 Integrada)

import React, { useState, useMemo } from 'react';
import { 
  NcAc2Record, 
  NcAc2Department, 
  NcAc2Severity, 
  NcAc2Origin 
} from '../../../types/ncAc2Types';
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  FileText, 
  ListTodo, 
  ShieldAlert, 
  TrendingUp, 
  Plus, 
  X, 
  ArrowRight, 
  Calendar, 
  User, 
  Building2, 
  ShieldCheck, 
  Flame, 
  Filter 
} from 'lucide-react';

interface NcAc2VisaoGeralTabProps {
  records: NcAc2Record[];
  onOpenNewModal: () => void;
  onFilterNavigate: (filterKey: string, filterValue: string) => void;
  onSelectRecord: (recordId: string, targetTab?: string) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2VisaoGeralTab: React.FC<NcAc2VisaoGeralTabProps> = ({
  records,
  onOpenNewModal,
  onFilterNavigate,
  onSelectRecord,
  currentUser
}) => {
  // ---------------------------------------------------------------------------
  // CÁLCULO DOS KPIS REAIS (ALIMENTADOS DIRETAMENTE PELOS REGISTROS REAIS)
  // ---------------------------------------------------------------------------
  const totalRecords = records.length;

  const abertas = useMemo(() => {
    return records.filter(r => (r.status === 'ABERTA' || r.workflowStage === 'aberto') && r.status !== 'CANCELADA').length;
  }, [records]);

  const emAnalise = useMemo(() => {
    return records.filter(r => (r.status === 'EM ANÁLISE' || r.workflowStage === 'analise_causa') && r.status !== 'CANCELADA').length;
  }, [records]);

  // Contagem de ações 5W2H em andamento e atrasadas
  const { planosEmAndamento, acoesAtrasadas, totalAcoes } = useMemo(() => {
    let emAndamentoCount = 0;
    let atrasadasCount = 0;
    let total = 0;
    const hojeStr = new Date().toISOString().split('T')[0];

    records.forEach(r => {
      if (!r.planos5W2H) return;
      r.planos5W2H.forEach(p => {
        total++;
        if (p.status === 'Em Andamento') emAndamentoCount++;
        if (p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr) {
          atrasadasCount++;
        }
      });
    });

    return { planosEmAndamento: emAndamentoCount, acoesAtrasadas: atrasadasCount, totalAcoes: total };
  }, [records]);

  const aguardandoEficacia = useMemo(() => {
    return records.filter(r => 
      (r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia' || r.eficacia?.status === 'Pendente') &&
      r.status !== 'ENCERRADA' && r.status !== 'CANCELADA'
    ).length;
  }, [records]);

  const encerradas = useMemo(() => {
    return records.filter(r => r.status === 'ENCERRADA' || r.workflowStage === 'encerrada' || r.statusGeral === 'Concluído').length;
  }, [records]);

  // Taxa de Encerramento (%)
  const taxaEncerramento = useMemo(() => {
    if (totalRecords === 0) return 0;
    return Math.round((encerradas / totalRecords) * 100);
  }, [totalRecords, encerradas]);

  // Tempo Médio de Tratamento (em dias)
  const tempoMedioDias = useMemo(() => {
    const encerradasComData = records.filter(r => 
      (r.status === 'ENCERRADA' || r.workflowStage === 'encerrada') && 
      r.dataAbertura && 
      (r.atualizadoEm || r.eficacia?.dataValidacao)
    );

    if (encerradasComData.length === 0) return 0;

    let somaDias = 0;
    encerradasComData.forEach(r => {
      const dataInicio = new Date(`${r.dataAbertura}T00:00:00`).getTime();
      const dataFimStr = r.eficacia?.dataValidacao || r.atualizadoEm?.split('T')[0] || r.dataAbertura;
      const dataFim = new Date(`${dataFimStr}T00:00:00`).getTime();
      const diff = Math.max(1, Math.round((dataFim - dataInicio) / (1000 * 60 * 60 * 24)));
      somaDias += diff;
    });

    return Math.round(somaDias / encerradasComData.length);
  }, [records]);

  // ---------------------------------------------------------------------------
  // RESUMO EXECUTIVO (CARDS COMPACTOS CLICÁVEIS)
  // ---------------------------------------------------------------------------
  const ncCriticasList = useMemo(() => {
    return records.filter(r => r.gravidade === 'Crítica' && r.status !== 'ENCERRADA' && r.status !== 'CANCELADA');
  }, [records]);

  const acoesAtrasadasList = useMemo(() => {
    const hojeStr = new Date().toISOString().split('T')[0];
    const list: { record: NcAc2Record; planoWhat: string; deadline: string; who: string }[] = [];
    records.forEach(r => {
      r.planos5W2H?.forEach(p => {
        if (p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr) {
          list.push({ record: r, planoWhat: p.what, deadline: p.whenDeadline, who: p.who });
        }
      });
    });
    return list;
  }, [records]);

  const prazosProximosList = useMemo(() => {
    const hoje = new Date();
    const hojeTime = hoje.getTime();
    const list: { record: NcAc2Record; planoWhat: string; deadline: string; who: string; diasRestantes: number }[] = [];
    
    records.forEach(r => {
      r.planos5W2H?.forEach(p => {
        if (p.status !== 'Concluído' && p.whenDeadline) {
          const deadlineTime = new Date(`${p.whenDeadline}T00:00:00`).getTime();
          const diffDias = Math.round((deadlineTime - hojeTime) / (1000 * 60 * 60 * 24));
          if (diffDias >= 0 && diffDias <= 5) {
            list.push({ record: r, planoWhat: p.what, deadline: p.whenDeadline, who: p.who, diasRestantes: diffDias });
          }
        }
      });
    });
    return list;
  }, [records]);

  const aguardandoEficaciaList = useMemo(() => {
    return records.filter(r => 
      (r.status === 'AGUARDANDO EFICÁCIA' || r.workflowStage === 'validacao_eficacia' || r.eficacia?.status === 'Pendente') &&
      r.status !== 'ENCERRADA' && r.status !== 'CANCELADA'
    );
  }, [records]);

  // Distribuição por Setor
  const setorDist = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      const dep = r.departamento || 'Não especificado';
      counts[dep] = (counts[dep] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [records]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Barra de Ação Superior da Visão Geral */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp size={20} className="text-emerald-500" />
            <span>Painel de Controle e Gestão de Desvios</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Métricas ativas e fluxo integrado da Não Conformidade ({totalRecords} registro{totalRecords === 1 ? '' : 's'} no total)
          </p>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1.5 font-medium">
          <ShieldCheck size={16} className="text-emerald-500" />
          <span>Base 100% Real</span>
        </div>
      </div>

      {/* Grid de 8 KPIs Reais Clicáveis */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* KPI 1: Abertas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'ABERTA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Abertas</span>
            <FileText size={15} className="group-hover:text-amber-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {abertas}
          </div>
          <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 2: Em Análise */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'EM ANÁLISE')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Em Análise</span>
            <Clock size={15} className="group-hover:text-blue-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
            {emAnalise}
          </div>
          <span className="text-[9px] text-blue-600 dark:text-blue-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 3: Planos em Andamento */}
        <button
          type="button"
          onClick={() => onFilterNavigate('planoStatus', 'Em Andamento')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Planos Ativos</span>
            <ListTodo size={15} className="group-hover:text-indigo-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400">
            {planosEmAndamento}
          </div>
          <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-semibold block mt-1">
            Filtrar na Lista →
          </span>
        </button>

        {/* KPI 4: Ações Atrasadas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('planoAtrasado', 'true')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-rose-500 dark:hover:border-rose-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Atrasadas</span>
            <AlertTriangle size={15} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
            {acoesAtrasadas}
          </div>
          <span className="text-[9px] text-rose-600 dark:text-rose-400 font-semibold block mt-1">
            {acoesAtrasadas > 0 ? 'Atenção imediata' : 'Sem atrasos'}
          </span>
        </button>

        {/* KPI 5: Aguardando Eficácia */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'AGUARDANDO EFICÁCIA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Aguard. Eficácia</span>
            <ShieldCheck size={15} className="group-hover:text-amber-500 transition-colors" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
            {aguardandoEficacia}
          </div>
          <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold block mt-1">
            Avaliar parecer →
          </span>
        </button>

        {/* KPI 6: NCs Encerradas */}
        <button
          type="button"
          onClick={() => onFilterNavigate('status', 'ENCERRADA')}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Encerradas</span>
            <CheckCircle2 size={15} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {encerradas}
          </div>
          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-1">
            Total concluído
          </span>
        </button>

        {/* KPI 7: Taxa de Encerramento */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Taxa Encerram.</span>
            <TrendingUp size={15} className="text-teal-500" />
          </div>
          <div className="text-2xl font-black font-mono text-teal-600 dark:text-teal-400">
            {taxaEncerramento}%
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1.5">
            <div 
              className="bg-teal-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${taxaEncerramento}%` }}
            />
          </div>
        </div>

        {/* KPI 8: Tempo Médio de Tratamento */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Tempo Médio</span>
            <Clock size={15} className="text-cyan-500" />
          </div>
          <div className="text-2xl font-black font-mono text-cyan-600 dark:text-cyan-400">
            {tempoMedioDias}d
          </div>
          <span className="text-[9px] text-slate-400 block mt-1">
            Dias até eficácia
          </span>
        </div>
      </div>

      {/* Resumo Executivo em 4 Colunas Compactas Clicáveis */}
      <div className="space-y-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <span>Resumo Executivo de Atenção Prioritária</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. NCs Críticas */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <Flame size={14} />
                <span>NCs Críticas ({ncCriticasList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('gravidade', 'Crítica')}
                className="text-[10px] text-rose-500 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {ncCriticasList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {ncCriticasList.slice(0, 4).map(nc => (
                  <div
                    key={nc.id}
                    onClick={() => onSelectRecord(nc.id, 'lista_mestre')}
                    className="p-2.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 hover:bg-rose-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{nc.numRegistro}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-600 font-extrabold">
                        Crítica
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {nc.descricaoDesvio}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                      <span>Setor: {nc.departamento}</span>
                      <span>{nc.dataAbertura}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhuma Não Conformidade crítica pendente.
              </p>
            )}
          </div>

          {/* 2. Ações Atrasadas */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>Ações Atrasadas ({acoesAtrasadasList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('planoAtrasado', 'true')}
                className="text-[10px] text-amber-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {acoesAtrasadasList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {acoesAtrasadasList.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => onSelectRecord(item.record.id, 'plano_5w2h')}
                    className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 hover:bg-amber-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{item.record.numRegistro}</span>
                      <span className="text-[10px] text-rose-500 font-bold">
                        Venceu: {item.deadline.split('-').reverse().join('/')}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {item.planoWhat}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Responsável: {item.who}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Todas as ações 5W2H estão rigorosamente em dia.
              </p>
            )}
          </div>

          {/* 3. Prazos Próximos (<= 5 dias) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Clock size={14} />
                <span>Prazos Próximos ({prazosProximosList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('planoProximo', 'true')}
                className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {prazosProximosList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {prazosProximosList.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => onSelectRecord(item.record.id, 'plano_5w2h')}
                    className="p-2.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 hover:bg-blue-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{item.record.numRegistro}</span>
                      <span className="text-[10px] text-blue-600 font-bold">
                        {item.diasRestantes === 0 ? 'Vence Hoje' : `Em ${item.diasRestantes}d`}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {item.planoWhat}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Responsável: {item.who}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhum prazo prestes a vencer nos próximos 5 dias.
              </p>
            )}
          </div>

          {/* 4. Aguardando Validação de Eficácia */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                <ShieldCheck size={14} />
                <span>Aguardando Eficácia ({aguardandoEficaciaList.length})</span>
              </span>
              <button
                type="button"
                onClick={() => onFilterNavigate('status', 'AGUARDANDO EFICÁCIA')}
                className="text-[10px] text-teal-600 hover:underline font-bold cursor-pointer"
              >
                Ver Todas →
              </button>
            </div>
            {aguardandoEficaciaList.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {aguardandoEficaciaList.slice(0, 4).map(nc => (
                  <div
                    key={nc.id}
                    onClick={() => onSelectRecord(nc.id, 'plano_5w2h')}
                    className="p-2.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 hover:bg-teal-100/60 transition cursor-pointer text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-bold text-slate-900 dark:text-white">
                      <span>{nc.numRegistro}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-500/20 text-teal-600 font-extrabold">
                        Validar
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] line-clamp-2 mt-1">
                      {nc.descricaoDesvio}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      Ações concluídas • Pendente parecer de eficácia
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-6">
                Nenhuma ocorrência aguardando parecer de eficácia.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Distribuição por Setor / Departamento */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Distribuição de Ocorrências por Setor
        </h3>
        {setorDist.length === 0 ? (
          <div className="p-6 text-center text-slate-400 italic text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            Nenhuma ocorrência registrada para distribuição setorial.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {setorDist.map(([dep, count]) => (
              <button
                key={dep}
                type="button"
                onClick={() => onFilterNavigate('departamento', dep)}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 hover:border-emerald-500 text-left transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                  {dep}
                </div>
                <div className="text-lg font-black font-mono text-slate-900 dark:text-white mt-1">
                  {count} <span className="text-[10px] font-normal text-slate-400">NC{count === 1 ? '' : 's'}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Botão Flutuante + Nova Ocorrência (Canto Inferior Direito - Padrão Pluviometria / Goteiras) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
        <button
          type="button"
          onClick={onOpenNewModal}
          aria-label="Nova Ocorrência"
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 ring-emerald-500/20 hover:scale-105 z-50 bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/30 group"
          title="Nova Ocorrência"
        >
          <Plus size={30} className="stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};

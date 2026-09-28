import React from 'react';
import {
  FileSpreadsheet,
  Layers,
  Calendar,
  Users,
  Building,
  CheckCircle2,
  Table,
  Info
} from 'lucide-react';
import { AbsenceRecord, Departamento, MotivoAusencia } from '../types';

interface DinamicasTabProps {
  records: AbsenceRecord[];
}

export const DinamicasTab: React.FC<DinamicasTabProps> = ({ records }) => {
  const total = records.length;

  // 1. PT_Mensal (Jan a Dez)
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const ptMensal = months.map(m => {
    const count = records.filter(r => r.mes === m).length;
    const pct = total > 0 ? (count / total) * 100 : 0;
    return { mes: m, count, pct: pct.toFixed(1) };
  });

  // 2. PT_Anual (2016 a 2020)
  const years = [2016, 2017, 2018, 2019, 2020];
  const ptAnual = years.map(y => {
    const count = records.filter(r => r.ano === y).length;
    const pct = total > 0 ? (count / total) * 100 : 0;
    return { ano: y, count, pct: pct.toFixed(1) };
  });

  // 3. PT_Genero
  const homens = records.filter(r => r.genero === 'Homem').length;
  const mulheres = records.filter(r => r.genero === 'Mulher').length;
  const ptGenero = [
    { genero: 'Homem', count: homens, pct: total > 0 ? ((homens / total) * 100).toFixed(1) : '0' },
    { genero: 'Mulher', count: mulheres, pct: total > 0 ? ((mulheres / total) * 100).toFixed(1) : '0' }
  ];

  // 4. PT_Depto
  const depts: Departamento[] = ['Separação', 'Cartonagem', 'Montagem', 'Envase'];
  const ptDepto = depts.map(d => {
    const count = records.filter(r => r.departamento === d).length;
    const pct = total > 0 ? (count / total) * 100 : 0;
    return { depto: d, count, pct: pct.toFixed(1) };
  }).sort((a, b) => b.count - a.count);

  // 5. PT_Tipo
  const direto = records.filter(r => r.tipo === 'Direto').length;
  const indireto = records.filter(r => r.tipo === 'Indireto').length;
  const ptTipo = [
    { tipo: 'Direto (Operação/Doca)', count: direto, pct: total > 0 ? ((direto / total) * 100).toFixed(1) : '0' },
    { tipo: 'Indireto (Gestão/Apoio)', count: indireto, pct: total > 0 ? ((indireto / total) * 100).toFixed(1) : '0' }
  ];

  // 6. PT_Motivo
  const motivos: MotivoAusencia[] = [
    'Atestado',
    'Atrasos Justificados',
    'Atrasos não Justificados',
    'Faltas Justificadas',
    'Acompanhamento',
    'Trânsito',
    'Faltas não Justificadas',
    'Odontológico',
    'Saída Antecipada'
  ];
  const ptMotivo = motivos.map(m => {
    const count = records.filter(r => r.motivo === m).length;
    const pct = total > 0 ? (count / total) * 100 : 0;
    return { motivo: m, count, pct: pct.toFixed(1) };
  }).sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              MOTOR ANALÍTICO DINÂMICO
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Table className="text-amber-500" size={20} />
            6 Tabelas Dinâmicas Nativas (Aba DINAMICA)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Consolidação das tabelas dinâmicas que processam os registros de absenteísmo cadastrados para alimentar os gráficos do Dashboard.
          </p>
        </div>

        <div className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
          Total Base: {total} registros
        </div>
      </div>

      {/* Grid of 6 Pivot Tables */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. PT_Mensal */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Calendar size={14} className="text-blue-500" />
              PT_Mensal (Soma Jan a Dez)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">12 meses</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Mês</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptMensal.map(r => (
                  <tr key={r.mes} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200">{r.mes}</td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. PT_Anual */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Calendar size={14} className="text-amber-500" />
              PT_Anual (Série Histórica)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">2016–2020</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Ano</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptAnual.map(r => (
                  <tr key={r.ano} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200">{r.ano}</td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. PT_Genero */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Users size={14} className="text-emerald-500" />
              PT_Genero (Homens vs Mulheres)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">2 Gêneros</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Gênero</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptGenero.map(r => (
                  <tr key={r.genero} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${r.genero === 'Mulher' ? 'bg-rose-500' : 'bg-blue-500'}`}></span>
                      {r.genero}
                    </td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. PT_Depto */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building size={14} className="text-purple-500" />
              PT_Depto (Por Setor)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">4 Deptos</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Departamento</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptDepto.map(r => (
                  <tr key={r.depto} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200">{r.depto}</td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. PT_Tipo */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Layers size={14} className="text-cyan-500" />
              PT_Tipo (Direto vs Indireto)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">2 Tipos</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Tipo Mão de Obra</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptTipo.map(r => (
                  <tr key={r.tipo} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200">{r.tipo}</td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. PT_Motivo */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <FileSpreadsheet size={14} className="text-rose-500" />
              PT_Motivo (Ranking de Causas)
            </h3>
            <span className="text-[10px] font-mono text-slate-400">9 Motivos</span>
          </div>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-100/50 dark:bg-slate-800/30 text-slate-500 text-[11px] font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="p-2.5">Motivo</th>
                  <th className="p-2.5 text-right">Faltas</th>
                  <th className="p-2.5 text-right">% Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {ptMotivo.map(r => (
                  <tr key={r.motivo} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-2 font-bold font-sans text-slate-800 dark:text-slate-200 truncate max-w-[120px]">{r.motivo}</td>
                    <td className="p-2 text-right font-bold text-slate-900 dark:text-white">{r.count}</td>
                    <td className="p-2 text-right text-slate-500">{r.pct}%</td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700 sticky bottom-0">
                  <td className="p-2 font-sans">Total Geral</td>
                  <td className="p-2 text-right text-amber-600 dark:text-amber-400">{total}</td>
                  <td className="p-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

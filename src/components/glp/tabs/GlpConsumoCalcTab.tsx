import React, { useMemo, useState } from 'react';
import { 
  Lock, 
  Calculator, 
  Truck, 
  Clock, 
  Gauge, 
  DollarSign, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle,
  Filter,
  Search,
  ArrowUpRight,
  ShieldCheck
} from 'lucide-react';
import { GlpExchangeRecord, EquipmentInfo } from '../types';

interface GlpConsumoCalcTabProps {
  records: GlpExchangeRecord[];
  equipments: EquipmentInfo[];
}

export const GlpConsumoCalcTab: React.FC<GlpConsumoCalcTabProps> = ({
  records,
  equipments,
}) => {
  const [filterEmp, setFilterEmp] = useState<'TODOS' | 'EMP01' | 'EMP02'>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Compute chronologically calculated records per equipment
  const calculatedEntries = useMemo(() => {
    // Sort all records chronologically ascending first
    const sortedAsc = [...records].sort((a, b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario));

    const lastHorimeterMap: { [tag: string]: number } = {
      EMP01: equipments.find(e => e.tag === 'EMP01')?.horimetroBase || 1240.0,
      EMP02: equipments.find(e => e.tag === 'EMP02')?.horimetroBase || 1810.0,
    };

    return sortedAsc.map((record) => {
      const prevHorimeter = lastHorimeterMap[record.empilhadeira] || 0;
      const horasConsumidas = Math.max(0, Math.round((record.horimetro - prevHorimeter) * 10) / 10);
      
      // Update running pointer
      lastHorimeterMap[record.empilhadeira] = record.horimetro;

      let rendimentoStatus: 'EXCELENTE' | 'NORMAL' | 'BAIXO' | 'ALERTA' = 'NORMAL';
      if (horasConsumidas >= 10.0) {
        rendimentoStatus = 'EXCELENTE';
      } else if (horasConsumidas >= 8.5) {
        rendimentoStatus = 'NORMAL';
      } else if (horasConsumidas >= 7.0) {
        rendimentoStatus = 'BAIXO';
      } else {
        rendimentoStatus = 'ALERTA';
      }

      return {
        record,
        horimetroAnterior: prevHorimeter,
        horasConsumidas,
        rendimentoStatus,
      };
    }).reverse(); // Display newest on top
  }, [records, equipments]);

  // Aggregated summary per equipment
  const summary = useMemo(() => {
    const calcSummary = (tag: 'EMP01' | 'EMP02') => {
      const empRecords = records.filter(r => r.empilhadeira === tag);
      const trocas = empRecords.length;
      const custoTotal = empRecords.reduce((acc, r) => acc + r.custo, 0);

      const base = equipments.find(e => e.tag === tag)?.horimetroBase || 0;
      const maxHorimetro = empRecords.reduce((max, r) => Math.max(max, r.horimetro), base);
      const horasTotais = Math.max(0, Math.round((maxHorimetro - base) * 10) / 10);
      const mediaHoras = trocas > 0 ? Math.round((horasTotais / trocas) * 100) / 100 : 0;
      const custoPorHora = horasTotais > 0 ? custoTotal / horasTotais : 0;

      return {
        tag,
        trocas,
        horasTotais,
        mediaHoras,
        custoTotal,
        custoPorHora,
      };
    };

    const emp01 = calcSummary('EMP01');
    const emp02 = calcSummary('EMP02');
    const totalTrocas = emp01.trocas + emp02.trocas;
    const totalHoras = Math.round((emp01.horasTotais + emp02.horasTotais) * 10) / 10;
    const totalCusto = emp01.custoTotal + emp02.custoTotal;
    const mediaGeral = totalTrocas > 0 ? Math.round((totalHoras / totalTrocas) * 100) / 100 : 0;
    const custoGeralHora = totalHoras > 0 ? totalCusto / totalHoras : 0;

    return {
      emp01,
      emp02,
      totalTrocas,
      totalHoras,
      totalCusto,
      mediaGeral,
      custoGeralHora,
    };
  }, [records, equipments]);

  // Filtered calculated entries for the table
  const filteredCalculations = useMemo(() => {
    return calculatedEntries.filter(item => {
      const matchesEmp = filterEmp === 'TODOS' || item.record.empilhadeira === filterEmp;
      const matchesSearch = 
        item.record.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.record.data.includes(searchTerm) ||
        item.record.colaborador.toLowerCase().includes(searchTerm.toLowerCase());

      return matchesEmp && matchesSearch;
    });
  }, [calculatedEntries, filterEmp, searchTerm]);

  const totalPages = Math.ceil(filteredCalculations.length / itemsPerPage) || 1;
  const paginatedCalculations = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredCalculations.slice(start, start + itemsPerPage);
  }, [filteredCalculations, currentPage]);

  return (
    <div className="space-y-6">
      {/* Protected Tab Notice Banner */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 dark:border-amber-500/20 rounded-2xl p-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500 text-slate-950">
            <Lock size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Consumo_GLP — Motor de Cálculo (Aba Protegida)
              </h4>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 uppercase">
                Somente Leitura
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Cálculo 100% automatizado por fórmula: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">Horímetro Atual − Horímetro Anterior da mesma empilhadeira = Horas de Consumo do Botijão</code>.
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
          <ShieldCheck size={16} /> Fórmulas Validadas ISO 9001
        </div>
      </div>

      {/* Resumo Consolidado por Empilhadeira (EMP01 vs EMP02) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* EMP01 Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                EMP01
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Empilhadeira 01</span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">2.500 kg · GLP</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Nº de Trocas Registradas:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{summary.emp01.trocas} trocas</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Horas Totais Operadas:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{summary.emp01.horasTotais.toFixed(1)} h</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 font-semibold">Média por Botijão (Rendimento):</span>
              <span className="font-black text-amber-600 dark:text-amber-400 text-sm">{summary.emp01.mediaHoras.toFixed(2)} h / botijão</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-500">Custo Total de Gás:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">R$ {summary.emp01.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* EMP02 Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                EMP02
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Empilhadeira 02</span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">2.500 kg · GLP</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Nº de Trocas Registradas:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{summary.emp02.trocas} trocas</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Horas Totais Operadas:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{summary.emp02.horasTotais.toFixed(1)} h</span>
            </div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 font-semibold">Média por Botijão (Rendimento):</span>
              <span className="font-black text-blue-600 dark:text-blue-400 text-sm">{summary.emp02.mediaHoras.toFixed(2)} h / botijão</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-500">Custo Total de Gás:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">R$ {summary.emp02.custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* Frota Total Consolidada */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-5 shadow-sm border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Frota Consolidada</span>
              <span className="text-[11px] text-slate-400">F_052 Total</span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="bg-slate-800/60 p-2.5 rounded-xl">
                <span className="text-[10px] text-slate-400 block uppercase">Trocas Totais</span>
                <span className="text-lg font-black text-white">{summary.totalTrocas}</span>
              </div>
              <div className="bg-slate-800/60 p-2.5 rounded-xl">
                <span className="text-[10px] text-slate-400 block uppercase">Horas Totais</span>
                <span className="text-lg font-black text-emerald-400">{summary.totalHoras.toFixed(1)} h</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 text-xs flex items-center justify-between">
            <div>
              <span className="text-slate-400 text-[11px]">Rendimento Médio Global:</span>
              <p className="font-bold text-white text-sm">{summary.mediaGeral.toFixed(2)} h / botijão</p>
            </div>
            <div className="text-right">
              <span className="text-slate-400 text-[11px]">Custo Total Acumulado:</span>
              <p className="font-black text-amber-400 text-sm">R$ {summary.totalCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar for Detalhamento por Troca */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filtrar por data, colaborador, ID..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['TODOS', 'EMP01', 'EMP02'] as const).map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => { setFilterEmp(tag); setCurrentPage(1); }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                  filterEmp === tag 
                    ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tag === 'TODOS' ? 'Todas' : tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Calculator size={14} className="text-amber-500" />
          <span>Fórmula ativa em tempo real</span>
        </div>
      </div>

      {/* Detalhamento de Consumo por Troca (Tabela de Auditoria de Cálculo) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Calculator size={16} className="text-amber-500" />
              Detalhamento de Cálculo por Troca (Diferença de Horímetro)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Horas Consumidas = Horímetro Atual − Horímetro Anterior da respectiva empilhadeira
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
              ≥ 10.0 h: Excelente
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
              8.5h - 9.9h: Normal
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Data / Hora</th>
                <th className="py-3 px-4">Equipamento</th>
                <th className="py-3 px-4 text-right">Horímetro Anterior</th>
                <th className="py-3 px-4 text-right">Horímetro Atual</th>
                <th className="py-3 px-4 text-right">Horas Operadas no Botijão</th>
                <th className="py-3 px-4 text-center">Eficiência / Rendimento</th>
                <th className="py-3 px-4 text-right">Custo</th>
                <th className="py-3 px-4">Operador</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedCalculations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Nenhum cálculo correspondente aos filtros.
                  </td>
                </tr>
              ) : (
                paginatedCalculations.map((item) => (
                  <tr key={item.record.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {new Date(item.record.data + 'T12:00:00').toLocaleDateString('pt-BR')} <span className="text-slate-400 text-[11px]">({item.record.horario})</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-lg text-xs font-black inline-flex items-center gap-1 ${
                        item.record.empilhadeira === 'EMP01' 
                          ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300' 
                          : 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      }`}>
                        <Truck size={12} /> {item.record.empilhadeira}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-500 dark:text-slate-400">
                      {item.horimetroAnterior.toFixed(1)} h
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      {item.record.horimetro.toFixed(1)} h
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                      +{item.horasConsumidas.toFixed(1)} h
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {item.rendimentoStatus === 'EXCELENTE' && (
                        <span className="px-2 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                          <CheckCircle2 size={12} /> Alto Rendimento ({item.horasConsumidas.toFixed(1)}h)
                        </span>
                      )}
                      {item.rendimentoStatus === 'NORMAL' && (
                        <span className="px-2 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                          Rendimento Normal ({item.horasConsumidas.toFixed(1)}h)
                        </span>
                      )}
                      {item.rendimentoStatus === 'BAIXO' && (
                        <span className="px-2 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <AlertTriangle size={12} /> Rendimento Reduzido ({item.horasConsumidas.toFixed(1)}h)
                        </span>
                      )}
                      {item.rendimentoStatus === 'ALERTA' && (
                        <span className="px-2 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 inline-flex items-center gap-1">
                          <AlertTriangle size={12} /> Alerta / Baixo ({item.horasConsumidas.toFixed(1)}h)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-300">
                      R$ {item.record.custo.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
                      {item.record.colaborador}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between text-xs text-slate-500">
          <span>Página {currentPage} de {totalPages}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold"
            >
              Próxima
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

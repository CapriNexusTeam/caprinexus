// src/components/ordensServico/tabs/ManutencaoAtivosTab.tsx - Catálogo de Confiabilidade Conectado ao Inventário Patrimonial
import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Wrench, 
  Activity, 
  Clock, 
  DollarSign, 
  PlusCircle, 
  ExternalLink, 
  Building2, 
  ShieldCheck, 
  Filter, 
  Sparkles,
  ChevronRight,
  Layers
} from 'lucide-react';
import { AssetRecord } from '../../inventarioPatrimonial/types';
import { OrdemServico } from '../types';
import { manutencaoService } from '../../../services/manutencaoService';

interface ManutencaoAtivosTabProps {
  ativos: AssetRecord[];
  orders: OrdemServico[];
  onSelectAtivo: (ativo: AssetRecord) => void;
  onOpenNovaOsComAtivo: (ativoTag: string) => void;
}

export const ManutencaoAtivosTab: React.FC<ManutencaoAtivosTabProps> = ({
  ativos,
  orders,
  onSelectAtivo,
  onOpenNovaOsComAtivo
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [macroAreaFilter, setMacroAreaFilter] = useState('TODAS');

  // Consolida métricas de cada ativo com o serviço
  const ativosComMetricas = useMemo(() => {
    return manutencaoService.getAtivosComResumo(ativos);
  }, [ativos, orders]);

  // Lista de MacroÁreas disponíveis
  const macroAreas = useMemo(() => {
    const set = new Set<string>();
    ativos.forEach(a => {
      if (a.macroArea) set.add(a.macroArea);
    });
    return Array.from(set);
  }, [ativos]);

  // Filtragem
  const filteredAtivos = useMemo(() => {
    return ativosComMetricas.filter(a => {
      if (macroAreaFilter !== 'TODAS' && !(a.localizacao || '').includes(macroAreaFilter)) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchTag = (a.tag || '').toLowerCase().includes(q);
        const matchDesc = (a.descricao || '').toLowerCase().includes(q);
        const matchFab = (a.fabricante || '').toLowerCase().includes(q);
        const matchLoc = (a.localizacao || '').toLowerCase().includes(q);
        if (!matchTag && !matchDesc && !matchFab && !matchLoc) return false;
      }

      return true;
    });
  }, [ativosComMetricas, searchTerm, macroAreaFilter]);

  return (
    <div className="space-y-6">
      
      {/* Top Banner de Ativos */}
      <div className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              Catálogo de Confiabilidade & Ativos Industriais
            </h2>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900">
              {ativos.length} ativos cadastrados
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Conexão direta ao Inventário Patrimonial com histórico acumulado de O.S, custos e MTTR
          </p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-md p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar ativo por TAG, descrição, fabricante, sala..."
            className="w-full text-xs pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:text-white"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-semibold whitespace-nowrap">Área / Setor:</span>
          <select
            value={macroAreaFilter}
            onChange={e => setMacroAreaFilter(e.target.value)}
            className="w-full sm:w-auto text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md dark:text-white"
          >
            <option value="TODAS">Todas as Áreas</option>
            {macroAreas.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabela de Ativos com Indicadores */}
      {filteredAtivos.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/90 backdrop-blur-md shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-200/70 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">TAG</th>
                <th className="p-3.5">Descrição do Equipamento</th>
                <th className="p-3.5">Localização / Sala</th>
                <th className="p-3.5">Fabricante / Modelo</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-center">Total O.S</th>
                <th className="p-3.5 text-center">Downtime</th>
                <th className="p-3.5 text-right">Custo Acumulado</th>
                <th className="p-3.5 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filteredAtivos.map((ativoResumo, idx) => {
                const ativoRef = ativos.find(a => a.id === ativoResumo.id || a.tag === ativoResumo.tag);

                return (
                  <tr 
                    key={ativoResumo.id} 
                    onClick={() => ativoRef && onSelectAtivo(ativoRef)}
                    className={`${
                      idx % 2 === 0
                        ? 'bg-[#F8FAFC] dark:bg-slate-900/95'
                        : 'bg-[#EEF2F6] dark:bg-slate-800/50'
                    } hover:bg-indigo-100/50 dark:hover:bg-slate-700/60 transition group cursor-pointer`}
                  >
                    <td className="p-3.5 font-mono font-black text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                      {ativoResumo.tag}
                    </td>

                    <td className="p-3.5 font-semibold text-slate-900 dark:text-white">
                      {ativoResumo.descricao}
                    </td>

                    <td className="p-3.5 text-slate-500">
                      {ativoResumo.localizacao}
                    </td>

                    <td className="p-3.5 text-slate-600 dark:text-slate-400">
                      {ativoResumo.fabricante || '-'} {ativoResumo.modelo ? `• ${ativoResumo.modelo}` : ''}
                    </td>

                    <td className="p-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        ativoResumo.statusPatrimonio === 'ATIVO' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                        ativoResumo.statusPatrimonio === 'EM_MANUTENCAO' ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}>
                        {ativoResumo.statusPatrimonio}
                      </span>
                    </td>

                    <td className="p-3.5 text-center font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {ativoResumo.totalOs}
                      </span>
                    </td>

                    <td className="p-3.5 text-center font-semibold text-slate-600 dark:text-slate-400">
                      {ativoResumo.horasDowntimeTotal ? `${ativoResumo.horasDowntimeTotal}h` : '0h'}
                    </td>

                    <td className="p-3.5 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                      R$ {ativoResumo.custoTotalAcumulado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>

                    <td className="p-3.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        {ativoRef && (
                          <button
                            type="button"
                            onClick={() => onSelectAtivo(ativoRef)}
                            className="px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-lg transition"
                          >
                            Ficha 360º
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenNovaOsComAtivo(ativoResumo.tag)}
                          className="p-1 text-slate-400 hover:text-blue-600 transition"
                          title="Abrir O.S para este Ativo"
                        >
                          <PlusCircle size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-12 text-center bg-[#F8FAFC]/80 dark:bg-slate-900/60 rounded-md border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
          <Activity size={36} className="mx-auto text-slate-400" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Nenhum ativo patrimonial encontrado.
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Verifique o filtro aplicado ou cadastre os equipamentos no módulo Inventário Patrimonial.
          </p>
        </div>
      )}

    </div>
  );
};

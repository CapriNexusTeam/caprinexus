import React from 'react';
import { 
  Settings2, 
  Info, 
  CheckCircle2, 
  Users, 
  Factory, 
  Wrench, 
  Truck, 
  ShoppingCart, 
  Handshake, 
  HardHat, 
  UserCheck, 
  Laptop, 
  DollarSign, 
  User, 
  Building, 
  Search, 
  Clock, 
  Hourglass, 
  Calendar, 
  CheckSquare,
  AlertCircle
} from 'lucide-react';

export const NcAcAuxParamsTab: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Brand Header */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-black uppercase tracking-widest text-rose-900 dark:text-rose-400">
              SPECIALTY RELATIONSHIPS BRAZIL
            </div>
            <div className="text-2xl font-black text-rose-950 dark:text-rose-300 tracking-tight flex items-center gap-2">
              <span>CAPRICORNIO</span>
              <span className="font-serif italic font-normal text-rose-800 dark:text-rose-400 text-lg">coffees</span>
            </div>
          </div>

          <div className="text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                PARÂMETROS AUXILIARES
              </h1>
              <Settings2 size={24} className="text-teal-700 dark:text-teal-400" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5">
              REFERÊNCIA DOS CAMPOS UTILIZADOS NO SISTEMA
            </p>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
            <Info size={16} className="text-teal-600 shrink-0" />
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Padronização de informações para análises consistentes
            </span>
          </div>
        </div>
      </div>

      {/* Auxiliary Parameters Reference Matrix */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-emerald-950 text-white font-bold text-[11px] uppercase tracking-wider select-none">
              <tr>
                <th className="px-4 py-3.5 border-r border-emerald-900">TIPO</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">DEPARTAMENTO</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">ORIGEM</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">RESPONSÁVEL</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">STATUS EFICÁCIA</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">GRAVIDADE</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">SITUAÇÃO PRAZO</th>
                <th className="px-4 py-3.5 border-r border-emerald-900">ANO (FILTRO)</th>
                <th className="px-4 py-3.5 min-w-[240px]">DESCRIÇÃO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
              {/* Row 1 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-sky-900 text-white text-[10px] font-black">NC</span>
                    <span>Não Conformidade</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Users size={14} className="text-teal-600" />
                    <span>Qualidade</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Cliente</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Responsável 1</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0"></span>
                    <span>Pendente</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
                    <span>Baixa</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <Hourglass size={14} className="text-teal-600" />
                    <span>No Prazo</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2024</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Classificação do registro como NC ou AC
                </td>
              </tr>

              {/* Row 2 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-black">AC</span>
                    <span>Ação Corretiva</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Factory size={14} className="text-teal-600" />
                    <span>Produção</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <Building size={14} className="text-slate-600" />
                    <span>Interno</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Responsável 2</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
                    <span>Eficaz</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                    <span>Média</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 text-rose-600 font-bold">
                    <Clock size={14} />
                    <span>Em Atraso</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2025</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Origem da ocorrência: cliente, interno, fornecedor ou auditoria
                </td>
              </tr>

              {/* Row 3 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-indigo-700 text-white text-[10px] font-black">OM</span>
                    <span>Oportunidade Melhoria</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Wrench size={14} className="text-teal-600" />
                    <span>Manutenção</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <Truck size={14} className="text-slate-600" />
                    <span>Fornecedor</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Responsável 3</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
                    <span>Ineficaz</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0"></span>
                    <span>Alta</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 text-blue-700 font-bold">
                    <CheckSquare size={14} />
                    <span>Concluído</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2026</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Responsável vinculado à tratativa da ocorrência
                </td>
              </tr>

              {/* Row 4 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Truck size={14} className="text-teal-600" />
                    <span>Logística</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <Search size={14} className="text-slate-600" />
                    <span>Auditoria</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Responsável 4</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                    <span>Em Análise</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-700 shrink-0"></span>
                    <span>Crítica</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2027</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Situação da verificação da eficácia da ação
                </td>
              </tr>

              {/* Row 5 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <ShoppingCart size={14} className="text-teal-600" />
                    <span>Compras</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-slate-600" />
                    <span>Responsável 5</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2028</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Nível de impacto da ocorrência ou ação
                </td>
              </tr>

              {/* Row 6 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Handshake size={14} className="text-teal-600" />
                    <span>Comercial / Vendas</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2029</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Situação em relação ao prazo acordado
                </td>
              </tr>

              {/* Row 7 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <HardHat size={14} className="text-teal-600" />
                    <span>Engenharia</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar size={14} className="text-slate-500" />
                    <span>2030</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  Ano utilizado para filtro e geração de relatórios
                </td>
              </tr>

              {/* Row 8 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <UserCheck size={14} className="text-teal-600" />
                    <span>RH</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 text-xs text-slate-400">—</td>
              </tr>

              {/* Row 9 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Laptop size={14} className="text-teal-600" />
                    <span>TI</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 text-xs text-slate-400">—</td>
              </tr>

              {/* Row 10 */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-750">
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <DollarSign size={14} className="text-teal-600" />
                    <span>Financeiro</span>
                  </div>
                </td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-700/60 text-slate-400">—</td>
                <td className="px-4 py-3 text-xs text-slate-400">—</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bottom Banner */}
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-t border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 text-xs text-emerald-950 dark:text-emerald-200 font-bold">
          <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
          <span>
            IMPORTANTE: Mantenha estes parâmetros sempre atualizados para garantir a padronização das informações e a qualidade das análises gerenciais.
          </span>
        </div>
      </div>
    </div>
  );
};

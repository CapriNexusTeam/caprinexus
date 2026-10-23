import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  ChevronLeft, 
  ChevronRight, 
  ShieldCheck,
  Building2,
  MapPin,
  Clock
} from 'lucide-react';
import { 
  getFeriadosEPontosDoAno, 
  CalendarioDiaInfo,
  TipoDiaCalendario,
  CategoriaDiaCalendario
} from '../calendarioProdutivo';
import { formatarDataBr } from '../calculations';

interface CalendarioFeriadosModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CalendarioFeriadosModal: React.FC<CalendarioFeriadosModalProps> = ({
  isOpen,
  onClose
}) => {
  const [ano, setAno] = useState<number>(() => new Date().getFullYear());
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'FERIADOS' | 'PONTOS_FACULTATIVOS'>('TODOS');

  const itensDoAno = useMemo(() => {
    const mapa = getFeriadosEPontosDoAno(ano);
    const lista = Array.from(mapa.values());
    // Ordena cronologicamente
    lista.sort((a, b) => a.dataIso.localeCompare(b.dataIso));
    return lista;
  }, [ano]);

  const itensFiltrados = useMemo(() => {
    return itensDoAno.filter(item => {
      if (filtroTipo === 'FERIADOS') {
        return item.categoria === 'Feriado';
      }
      if (filtroTipo === 'PONTOS_FACULTATIVOS') {
        return item.categoria === 'Ponto facultativo';
      }
      return true;
    });
  }, [itensDoAno, filtroTipo]);

  const totalFeriados = useMemo(() => {
    return itensDoAno.filter(i => i.categoria === 'Feriado').length;
  }, [itensDoAno]);

  const totalPontos = useMemo(() => {
    return itensDoAno.filter(i => i.categoria === 'Ponto facultativo').length;
  }, [itensDoAno]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-slate-800 dark:text-slate-100"
        role="dialog"
        aria-modal="true"
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Calendar size={20} />
            </span>
            <div>
              <h3 className="font-black text-base sm:text-lg tracking-tight text-slate-900 dark:text-slate-100 uppercase">
                Calendário Produtivo e Feriados
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Regras oficiais de dias úteis utilizadas nos Simuladores 1 e 2
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Informações da Regra de Negócio Homologada */}
        <div className="p-4 sm:p-5 bg-amber-50/50 dark:bg-amber-950/15 border-b border-amber-200/50 dark:border-amber-900/40 text-xs space-y-2">
          <div className="flex items-center gap-2 font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider text-[11px]">
            <ShieldCheck size={16} />
            Regra Oficial de Produção em Dias Úteis
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-slate-600 dark:text-slate-300">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-amber-200/60 dark:border-amber-900/50 flex flex-col justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200 block mb-0.5">Dias Produtivos:</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Segunda a Sexta-feira</span>
              <span className="text-[10px] text-slate-400 mt-1">Sábados e domingos são desconsiderados</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-amber-200/60 dark:border-amber-900/50 flex flex-col justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200 block mb-0.5">Feriados:</span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">Não Trabalhados</span>
              <span className="text-[10px] text-slate-400 mt-1">Deslocam a previsão para o próximo dia útil</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-amber-200/60 dark:border-amber-900/50 flex flex-col justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200 block mb-0.5">Pontos Facultativos:</span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">Dias Trabalhados</span>
              <span className="text-[10px] text-slate-400 mt-1">Não são tratados como feriados</span>
            </div>
          </div>
        </div>

        {/* Toolbar de Controle de Ano e Filtros */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAno(prev => prev - 1)}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-600 dark:text-slate-300"
              title="Ano anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono font-black text-sm text-slate-900 dark:text-slate-100 min-w-[70px] text-center">
              {ano}
            </div>
            <button
              onClick={() => setAno(prev => prev + 1)}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-600 dark:text-slate-300"
              title="Próximo ano"
            >
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => setAno(new Date().getFullYear())}
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer ml-1"
            >
              Ano Atual
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setFiltroTipo('TODOS')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filtroTipo === 'TODOS'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Todos ({itensDoAno.length})
            </button>
            <button
              onClick={() => setFiltroTipo('FERIADOS')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filtroTipo === 'FERIADOS'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50'
              }`}
            >
              Feriados ({totalFeriados})
            </button>
            <button
              onClick={() => setFiltroTipo('PONTOS_FACULTATIVOS')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filtroTipo === 'PONTOS_FACULTATIVOS'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50'
              }`}
            >
              Pontos Facultativos ({totalPontos})
            </button>
          </div>
        </div>

        {/* Lista Rolável de Feriados e Pontos */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2">
          {itensFiltrados.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              Nenhuma data cadastrada para este filtro no ano {ano}.
            </div>
          ) : (
            itensFiltrados.map((item) => {
              const [y, m, d] = item.dataIso.split('-').map(Number);
              const dataObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
              const diasSemana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
              const diaSemanaTexto = diasSemana[dataObj.getUTCDay()];
              const ehFimDeSemana = dataObj.getUTCDay() === 0 || dataObj.getUTCDay() === 6;

              return (
                <div
                  key={item.dataIso}
                  className={`p-3 sm:p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                    item.categoria === 'Feriado'
                      ? 'bg-rose-50/40 dark:bg-rose-950/15 border-rose-200/80 dark:border-rose-900/40'
                      : 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-200/80 dark:border-amber-900/40'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="text-center shrink-0 w-14 sm:w-16 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                      <div className="text-[10px] font-black uppercase text-slate-400">
                        {String(d).padStart(2, '0')}/{String(m).padStart(2, '0')}
                      </div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {diaSemanaTexto.slice(0, 3)}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {item.nome}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          item.tipo === 'FERIADO_NACIONAL'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                            : item.tipo === 'FERIADO_ESTADUAL'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300'
                            : item.tipo === 'FERIADO_MUNICIPAL'
                            ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        }`}>
                          {item.tipo === 'FERIADO_NACIONAL' && 'Feriado Nacional'}
                          {item.tipo === 'FERIADO_ESTADUAL' && 'Feriado Estadual SP'}
                          {item.tipo === 'FERIADO_MUNICIPAL' && 'Feriado Municipal Ourinhos'}
                          {item.tipo === 'PONTO_FACULTATIVO' && 'Ponto Facultativo'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        <span>{diaSemanaTexto}</span>
                        {item.legislacao && (
                          <>
                            <span>•</span>
                            <span className="text-[11px] italic">{item.legislacao}</span>
                          </>
                        )}
                        {ehFimDeSemana && (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                            (Cai no final de semana)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black ${
                      item.isProdutivo
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}>
                      {item.isProdutivo ? (
                        <>
                          <CheckCircle2 size={13} />
                          Dia Trabalhado (Produtivo)
                        </>
                      ) : (
                        <>
                          <Clock size={13} />
                          Sem Produção (Não Útil)
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs text-slate-500">
          <span>
            Exibindo <strong>{itensFiltrados.length}</strong> datas mapeadas para {ano}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold hover:opacity-90 transition-opacity cursor-pointer text-xs"
          >
            Fechar Visualização
          </button>
        </div>
      </div>
    </div>
  );
};

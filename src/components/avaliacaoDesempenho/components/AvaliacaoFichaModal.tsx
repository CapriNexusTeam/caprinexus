import React from 'react';
import { AvaliacaoDesempenhoItem } from '../../../types';
import { DOCUMENT_CODE, DOCUMENT_REV, CLASSIFICACAO_CONFIG } from '../types';
import { X, Printer, Award, CheckCircle2, Star, TrendingUp, Calendar, User, Briefcase, FileText } from 'lucide-react';

interface AvaliacaoFichaModalProps {
  isOpen: boolean;
  onClose: () => void;
  avaliacao: AvaliacaoDesempenhoItem | null;
}

export const AvaliacaoFichaModal: React.FC<AvaliacaoFichaModalProps> = ({
  isOpen,
  onClose,
  avaliacao
}) => {
  if (!isOpen || !avaliacao) return null;

  const classConfig = CLASSIFICACAO_CONFIG[avaliacao.classificacao] || CLASSIFICACAO_CONFIG['Atende Plenamente'];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header da Modal com Ações */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Award size={22} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                Ficha Individual de Avaliação e Metas
              </h3>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                {DOCUMENT_CODE} • {DOCUMENT_REV}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="Imprimir Ficha de Avaliação"
            >
              <Printer size={15} />
              <span className="hidden sm:inline">Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Conteúdo Rolável da Ficha */}
        <div className="p-6 overflow-y-auto custom-scroll space-y-6 text-slate-800 dark:text-slate-200">
          
          {/* 1. Dados Cadastrais */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Colaborador</span>
              <p className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5">{avaliacao.colaboradorNome}</p>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cargo / Função</span>
              <p className="font-bold text-indigo-600 dark:text-indigo-400 text-sm mt-0.5">{avaliacao.cargo}</p>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Período de Avaliação</span>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{avaliacao.periodo}</p>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Gestor Avaliador</span>
              <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{avaliacao.gestorAvaliador}</p>
            </div>
          </div>

          {/* 2. Banner de Resultado Consolidado */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-900/40 via-slate-900/60 to-slate-900/40 border border-indigo-500/30 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center sm:text-left">
              <span className="text-[11px] font-black uppercase tracking-widest text-indigo-400">
                Resultado Global Consolidado
              </span>
              <div className="flex items-center justify-center sm:justify-start gap-3">
                <span className="text-4xl font-black text-white">
                  {avaliacao.notaFinal}%
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-black border ${classConfig.bg} ${classConfig.text} ${classConfig.border}`}>
                  {avaliacao.classificacao}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-6 text-xs text-slate-300">
              <div className="text-center">
                <p className="text-[10px] uppercase font-bold text-slate-400">Nota de Metas (50%)</p>
                <p className="text-2xl font-black text-emerald-400">{avaliacao.notaMetas}%</p>
              </div>
              <div className="w-px h-10 bg-slate-700"></div>
              <div className="text-center">
                <p className="text-[10px] uppercase font-bold text-slate-400">Competências (50%)</p>
                <p className="text-2xl font-black text-blue-400">{avaliacao.notaCompetencias}%</p>
              </div>
            </div>
          </div>

          {/* 3. Tabela de Metas Operacionais */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <TrendingUp size={15} className="text-emerald-500" />
              <span>1. Metas Operacionais Quantitativas (Peso 50%)</span>
            </h4>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3">Indicador / Meta</th>
                    <th className="p-3 text-center">Meta</th>
                    <th className="p-3 text-center">Realizado</th>
                    <th className="p-3 text-center">Atingimento</th>
                    <th className="p-3 text-center">Peso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {avaliacao.metas.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">{m.descricao}</td>
                      <td className="p-3 text-center font-mono text-slate-500">{m.meta} {m.unidade}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">{m.realizado} {m.unidade}</td>
                      <td className="p-3 text-center font-bold text-emerald-600 dark:text-emerald-400">{m.atingimentoPercent}%</td>
                      <td className="p-3 text-center text-slate-400 font-mono">{m.peso}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Avaliação de Competências */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Star size={15} className="text-amber-500 fill-amber-500" />
              <span>2. Competências Técnicas, Comportamentais e Zelo (Peso 50%)</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {avaliacao.competencias.map((comp, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500">{comp.categoria}</span>
                      <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100">{comp.nome}</h5>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star
                          key={star}
                          size={14}
                          className={star <= comp.nota ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-700'}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {comp.descricao}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Feedback do Gestor e PDI */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <FileText size={15} className="text-blue-500" />
              <span>3. Feedback da Liderança e Plano de Desenvolvimento Individual (PDI)</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              
              <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Pontos Fortes Demonstrados</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {avaliacao.pontosFortes || 'Nenhum ponto registrado.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Oportunidades de Melhoria</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {avaliacao.oportunidadesMelhoria || 'Nenhuma oportunidade registrada.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Ações Acordadas (PDI)</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {avaliacao.planoAcaoPDI || 'Nenhum plano acordado.'}
                </p>
              </div>

            </div>
          </div>

          {/* 6. Bloco de Assinaturas */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-8 text-center text-xs">
            <div className="space-y-1 pt-6 border-t border-slate-300 dark:border-slate-700">
              <p className="font-bold text-slate-800 dark:text-slate-200">{avaliacao.gestorAvaliador}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Gestor Avaliador / Liderança</p>
            </div>
            <div className="space-y-1 pt-6 border-t border-slate-300 dark:border-slate-700">
              <p className="font-bold text-slate-800 dark:text-slate-200">{avaliacao.colaboradorNome}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Colaborador Avaliado</p>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

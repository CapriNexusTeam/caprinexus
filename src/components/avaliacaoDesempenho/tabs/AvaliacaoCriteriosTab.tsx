import React, { useState } from 'react';
import { CargoOperacional } from '../../../types';
import { CARGOS_DISPONIVEIS } from '../types';
import { CARGO_TEMPLATE_MAP } from '../mockData';
import { 
  Sliders, 
  TrendingUp, 
  Star, 
  ShieldCheck, 
  Layers, 
  Info,
  CheckCircle2
} from 'lucide-react';

export const AvaliacaoCriteriosTab: React.FC = () => {
  const [selectedCargo, setSelectedCargo] = useState<CargoOperacional>('Empilhadeirista');
  const template = CARGO_TEMPLATE_MAP[selectedCargo];

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Banner Explicativo */}
      <div className="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
            <Sliders size={20} />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
              Matriz Oficial de Critérios e Metas por Cargo Operacional
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Parâmetros padronizados do CAPRI NEXUS para garantir coerência, transparência e justiça nas avaliações periódicas.
            </p>
          </div>
        </div>
      </div>

      {/* Seleção do Cargo para Visualizar a Matriz */}
      <div className="flex flex-wrap items-center gap-2">
        {CARGOS_DISPONIVEIS.map(c => {
          const isSelected = selectedCargo === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCargo(c)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Detalhes da Matriz para o Cargo Selecionado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Metas Padrão */}
        <div className="p-6 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-500" />
              <span>Metas Operacionais Quantitativas (Peso 50%)</span>
            </h4>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              Setor: {template.setorPadrao}
            </span>
          </div>

          <div className="space-y-3">
            {template.metas.map((m, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <p className="font-bold text-slate-900 dark:text-slate-100">{m.descricao}</p>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg">
                    Alvo: {m.meta} {m.unidade}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                  <span>Peso na nota de metas: <strong>{m.peso} / 10</strong></span>
                  <span>Unidade de medição: <strong>{m.unidade}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Competências Padrão */}
        <div className="p-6 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <Star size={16} className="text-amber-500 fill-amber-500" />
              <span>Competências, Zelo & Segurança (Peso 50%)</span>
            </h4>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              Escala de 1 a 5
            </span>
          </div>

          <div className="space-y-3">
            {template.competencias.map((comp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500">
                      {comp.categoria}
                    </span>
                    <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{comp.nome}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    Peso {comp.peso}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {comp.descricao}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Regras e Diretrizes de Avaliação */}
      <div className="p-5 rounded-3xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40 space-y-3 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2 font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <Info size={16} />
          <span>Diretrizes de Aplicação da Gestão</span>
        </div>
        <ul className="space-y-1.5 list-disc pl-5 leading-relaxed text-[11px]">
          <li><strong>Equilíbrio 50/50:</strong> Metas quantitativas mensuráveis e competências comportamentais possuem pesos iguais na nota final consolidada.</li>
          <li><strong>Foco em Segurança e Ativos:</strong> Para operadores de empilhadeiras e manutenção, o checklist diário F_052 e o índice zero de acidentes possuem peso máximo (10).</li>
          <li><strong>Feedback e PDI Obrigatórios:</strong> Toda avaliação concluída deve conter ao menos um ponto forte destacado e um compromisso de desenvolvimento acordado.</li>
        </ul>
      </div>

    </div>
  );
};

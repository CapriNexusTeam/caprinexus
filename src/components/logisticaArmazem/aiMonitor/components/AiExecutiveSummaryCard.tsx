// src/components/logisticaArmazem/aiMonitor/components/AiExecutiveSummaryCard.tsx
import React from 'react';
import { 
  Sparkles, 
  RefreshCw, 
  Copy, 
  Check, 
  Share2, 
  AlertOctagon, 
  Lightbulb, 
  Flame,
  Bot
} from 'lucide-react';
import { ParecerIaExecutivo } from '../types';

interface AiExecutiveSummaryCardProps {
  parecer: ParecerIaExecutivo | null;
  isLoading: boolean;
  onRegenerar: () => void;
  onCompartilharGrupo: () => void;
}

export const AiExecutiveSummaryCard: React.FC<AiExecutiveSummaryCardProps> = ({
  parecer,
  isLoading,
  onRegenerar,
  onCompartilharGrupo
}) => {
  const [copiado, setCopiado] = React.useState(false);

  const handleCopiarTexto = () => {
    if (!parecer) return;
    const textoCompleto = `DIAGNÓSTICO EXECUTIVO • LOGÍSTICA AI MONITOR
${parecer.resumoExecutivo}

PRINCIPAIS GARGALOS:
${parecer.principaisGargalos.map(g => `• ${g}`).join('\n')}

RECOMENDAÇÕES OPERACIONAIS:
${parecer.recomendacoes.map(r => `• ${r}`).join('\n')}

Gerado por: ${parecer.modeloUtilizado}`;

    navigator.clipboard.writeText(textoCompleto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  if (!parecer) return null;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/40 border border-teal-500/30 p-4 sm:p-5 shadow-xl text-slate-100 relative overflow-hidden">
      
      {/* Luz ambiente de fundo */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-slate-950 shadow-md">
            <Bot size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-sm text-white tracking-wide">
                Parecer Executivo & Diagnóstico por IA
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-[10px] font-bold border border-teal-500/40 flex items-center gap-1">
                <Sparkles size={11} />
                OpenAI GPT / Gemini
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Análise cognitiva automatizada dos gargalos e contratos em risco
            </p>
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRegenerar}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            title="Atualizar diagnóstico com IA agora"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Analisando...' : 'Reavaliar'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopiarTexto}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            title="Copiar parecer completo para a área de transferência"
          >
            {copiado ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            <span>{copiado ? 'Copiado!' : 'Copiar'}</span>
          </button>

          <button
            type="button"
            onClick={onCompartilharGrupo}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            title="Enviar resumo executivo diretamente para o Grupo de WhatsApp"
          >
            <Share2 size={13} />
            <span>Enviar no Grupo</span>
          </button>
        </div>
      </div>

      {/* Corpo do Resumo Executivo */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4 relative z-10">
        
        {/* Coluna 1 & 2: Texto do Resumo Executivo */}
        <div className="lg:col-span-2 space-y-3">
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-line">
            {parecer.resumoExecutivo}
          </div>

          {/* Recomendações Táticas */}
          <div className="p-3.5 rounded-xl bg-teal-950/30 border border-teal-500/20 space-y-1.5">
            <h4 className="text-xs font-bold text-teal-300 flex items-center gap-1.5 uppercase tracking-wider">
              <Lightbulb size={14} className="text-amber-400" />
              Recomendações Táticas de Ação
            </h4>
            <ul className="space-y-1 text-xs text-slate-300">
              {parecer.recomendacoes.map((rec, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-teal-400 font-bold shrink-0">•</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Coluna 3: Principais Gargalos e Contratos Críticos */}
        <div className="space-y-3">
          
          {/* Contratos Críticos */}
          <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-500/30 space-y-2">
            <h4 className="text-xs font-bold text-red-400 flex items-center gap-1.5 uppercase tracking-wider">
              <AlertOctagon size={14} />
              Contratos com Risco Crítico
            </h4>
            {parecer.contratosCriticos.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {parecer.contratosCriticos.map(cnt => (
                  <span 
                    key={cnt}
                    className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 border border-red-500/40 text-xs font-mono font-bold"
                  >
                    Venda #{cnt}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Nenhum contrato em risco crítico no momento.</p>
            )}
          </div>

          {/* Principais Gargalos */}
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
            <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Flame size={14} />
              Gargalos Mapeados
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {parecer.principaisGargalos.map((gargalo, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-amber-500 font-bold shrink-0">⚠️</span>
                  <span className="leading-tight">{gargalo}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>

      </div>

    </div>
  );
};

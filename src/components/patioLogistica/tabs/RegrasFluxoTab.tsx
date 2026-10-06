import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Truck,
  Scale,
  Warehouse,
  FileText,
  Sparkles,
  Info
} from 'lucide-react';

export const RegrasFluxoTab: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Banner de Apresentação */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
            <BookOpen size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              Regras do Fluxo Operacional Piloto
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Diretrizes oficiais homologadas da Capricornio Coffees para gestão de pátio, portaria, armazém e liberação.
            </p>
          </div>
        </div>
      </div>

      {/* Grid de Fluxos por Operação */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Recebimento Próprio */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Truck size={18} className="text-emerald-600" />
              Recebimento Próprio
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              Fazendas do Grupo
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 overflow-x-auto">
            <span>Portaria</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Balança (Tara)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Qualidade (Amostragem)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Armazém (Descarga)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Liberação</span>
          </div>

          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
            <li>A placa identifica o veículo e recupera o último motorista cadastrado.</li>
            <li>Portaria registra fotos externas obrigatórias (frente, lateral e lacre).</li>
            <li>Amostra coletada passa por conferência física de umidade e laudo QUALILAB.</li>
            <li>Após descarga na doca designada, retorna à balança para peso bruto e liberação.</li>
          </ul>
        </div>

        {/* Recebimento Terceiros */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Truck size={18} className="text-teal-600" />
              Recebimento de Terceiros
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
              Cooperativas / Parceiros
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 overflow-x-auto">
            <span>Portaria</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Balança</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Armazém (Descarga)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Liberação</span>
          </div>

          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
            <li>Segue direto para o Armazém, sem passar obrigatoriamente pela mesa de prova prévia da Qualidade.</li>
            <li>Conferência estrita de notas fiscais e romaneios de produtor.</li>
            <li>Forração pendente bloqueia a descarga até regularização física.</li>
          </ul>
        </div>

        {/* Expedição Mercado Interno */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Truck size={18} className="text-amber-600" />
              Expedição Mercado Interno
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              Torrefações Nacionais
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 overflow-x-auto">
            <span>Portaria</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Balança</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Armazém (Carregamento)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Logística (NF)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Liberação</span>
          </div>

          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
            <li>Só passa pela Qualidade quando houver exigência expressa do cliente/embarcador.</li>
            <li>A documentação da Logística é paralela e não bloqueia o início do carregamento físico.</li>
            <li>Lacre de saída é aplicado e anotado na portaria antes da entrega do manifesto.</li>
          </ul>
        </div>

        {/* Expedição de Contêiner (Exportação) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Truck size={18} className="text-indigo-600" />
              Expedição de Contêiner
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Exportação Marítima (Santos)
            </span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 overflow-x-auto">
            <span>Portaria</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Armazém (Inspeção Interna)</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Estufagem</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Balança</span>
            <ArrowRight size={14} className="text-slate-400 shrink-0" />
            <span>Liberação</span>
          </div>

          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
            <li><strong>Inspeção Interna Obrigatória:</strong> Contêiner vazio deve ser inspecionado antes de receber a forração kraft.</li>
            <li>Quando houver embarcador, a aprovação das fotos do contêiner bloqueia a estufagem final.</li>
            <li>Lacre provisório e definitivo colocados e fotografados.</li>
          </ul>
        </div>
      </div>

      {/* Regras de Bloqueios e Travas Operacionais */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck size={18} className="text-rose-600" />
          Regras de Bloqueio Automático do Sistema
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60">
            <h4 className="text-xs font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <AlertTriangle size={15} />
              Forração Pendente
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              Veículo marcado como forração pendente fica travado na fila até a conferência presencial ser confirmada.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60">
            <h4 className="text-xs font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <AlertTriangle size={15} />
              Item Bloqueante Reprovado
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              Qualquer resposta "Não Conforme" em item classificado como bloqueante impede o avanço de etapa no pátio.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60">
            <h4 className="text-xs font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <AlertTriangle size={15} />
              Exigência do Embarcador
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              Quando assinalado, o caminhão aguarda a autorização expressa do cliente antes da saída física pela portaria.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

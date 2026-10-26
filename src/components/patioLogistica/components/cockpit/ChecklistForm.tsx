import React from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  User,
  ShieldAlert,
  FileText
} from 'lucide-react';
import { TruckEntry, ChecklistData } from './types';
import { ItemChecklistConfig, RespostaChecklist } from '../../types';
import { cn } from '../../../../utils/cn';

interface ChecklistFormProps {
  veiculo: TruckEntry;
  itens: ItemChecklistConfig[];
  checklistData: ChecklistData;
  responsavelNome: string;
  isSubmitting: boolean;
  onToggleConforme: (item: ItemChecklistConfig, aprovado: boolean) => void;
  onSelectOpcao: (item: ItemChecklistConfig, valor: string) => void;
  onChangeObservacoes: (obs: string) => void;
  onChangeResponsavel: (resp: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onSolicitarBloqueio: () => void;
  proximaEtapaLabel: string;
  etapaNome: string;
}

export const ChecklistForm: React.FC<ChecklistFormProps> = ({
  veiculo,
  itens,
  checklistData,
  responsavelNome,
  isSubmitting,
  onToggleConforme,
  onSelectOpcao,
  onChangeObservacoes,
  onChangeResponsavel,
  onSubmit,
  onSolicitarBloqueio,
  proximaEtapaLabel,
  etapaNome
}) => {
  const temBloqueanteReprovado = checklistData.bloqueanteReprovado;

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 transition-all duration-300 animate-in fade-in"
    >
      {/* 1. Header do Veículo Vinculado */}
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-3xl p-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="shrink-0 font-mono font-black text-xl px-3 py-1.5 rounded-xl bg-[#090D16] border border-[#00D2A0]/60 text-white tracking-wider shadow-inner">
              {veiculo.placa}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">{veiculo.motorista}</h3>
                {veiculo.bloqueado && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800 animate-pulse">
                    Bloqueado
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">{veiculo.transportadora}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSolicitarBloqueio}
              className="px-3.5 py-2 min-h-[44px] rounded-xl bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/30 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <AlertTriangle size={15} />
              <span>Bloquear Acesso</span>
            </button>
          </div>
        </div>

        {/* Metadados Operacionais */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 text-xs">
          <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1E293B]">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Operação</span>
            <span className="font-bold text-slate-200 truncate block mt-0.5">
              {veiculo.operacao}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1E293B]">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Produto / Carga</span>
            <span className="font-bold text-slate-200 truncate block mt-0.5">
              {veiculo.tipoProdutoCarga || veiculo.tipoCafe || 'Não informado'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1E293B]">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Horário Entrada</span>
            <span className="font-bold text-slate-200 block mt-0.5">
              {veiculo.horaEntrada}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1E293B]">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Status Atual</span>
            <span className="font-bold text-[#00D2A0] block mt-0.5">
              {veiculo.status}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Formulário Interativo do Checklist */}
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E293B]">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#00D2A0]/10 text-[#00D2A0] border border-[#00D2A0]/30">
                Checklist Oficial · {etapaNome}
              </span>
              <span className="text-xs text-slate-400">
                Conferência Técnica de Entrada
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white mt-1">
              Identificação, condições externas e liberação de entrada
            </h2>
          </div>

          {/* Operador Responsável */}
          <div className="w-full sm:w-64">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Operador Responsável *
            </label>
            <input
              type="text"
              required
              placeholder="Nome do operador..."
              value={responsavelNome}
              onChange={e => onChangeResponsavel(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
            />
          </div>
        </div>

        {/* Alerta de Item Bloqueante Reprovado */}
        {temBloqueanteReprovado && (
          <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs font-bold flex items-center gap-2.5 animate-pulse">
            <AlertTriangle size={18} className="shrink-0 text-rose-400" />
            <span>
              Atenção: Existe item bloqueante reprovado. O acesso à balança está impedido e o veículo deve ser direcionado ao pátio externo.
            </span>
          </div>
        )}

        {/* Grupo de Perguntas com Controles Ergonômicos (Pills / Segmented Controls) */}
        <div className="space-y-3" role="radiogroup" aria-label="Itens de inspeção do checklist">
          {itens.map((item, idx) => {
            const resp = checklistData.respostas[item.id];
            const isAprovado = resp?.aprovado === true;
            const isReprovado = resp?.aprovado === false;

            return (
              <div
                key={item.id}
                className={cn(
                  'p-4 rounded-2xl border transition-all',
                  isReprovado && item.bloqueante
                    ? 'border-rose-800 bg-rose-950/20'
                    : isAprovado
                    ? 'border-[#1E293B] bg-[#090D16]/50'
                    : 'border-[#1E293B] bg-[#090D16]/30'
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#1E293B] text-slate-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-white">
                        {item.texto}
                      </h4>
                      {item.bloqueante && (
                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800 shrink-0">
                          Bloqueante
                        </span>
                      )}
                    </div>
                    {item.orientacao && (
                      <p className="text-[11px] text-slate-400 mt-1 pl-7">
                        {item.orientacao}
                      </p>
                    )}
                  </div>

                  {/* Pills Ergonômicas com Alvos de Clique Confortáveis (min 44px) */}
                  <div className="shrink-0 pl-7 sm:pl-0">
                    {item.tipoResposta === 'select' && item.opcoes ? (
                      <div className="flex items-center gap-1.5">
                        {item.opcoes.map(opcao => {
                          const isSelected = resp?.valorTexto === opcao;
                          const isOpcaoPendente = opcao === 'Pendente';
                          const isOpcaoNao = opcao === 'Não';

                          return (
                            <button
                              key={opcao}
                              type="button"
                              onClick={() => onSelectOpcao(item, opcao)}
                              className={cn(
                                'px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition cursor-pointer',
                                'focus:outline-none focus:ring-2 focus:ring-[#00D2A0]/50',
                                isSelected
                                  ? isOpcaoPendente || (item.bloqueante && isOpcaoNao)
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'bg-[#00D2A0] text-[#090D16] shadow-xs'
                                  : 'border border-[#1E293B] text-slate-300 hover:bg-[#1E293B]'
                              )}
                            >
                              {opcao}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      /* Segmented Control / Pills: Conforme vs Não Conforme */
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleConforme(item, true)}
                          className={cn(
                            'inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold transition cursor-pointer',
                            'focus:outline-none focus:ring-2 focus:ring-emerald-500/50',
                            isAprovado
                              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                              : 'border border-[#1E293B] text-slate-300 hover:border-emerald-500/50 hover:bg-[#1E293B]'
                          )}
                          aria-label={`Marcar ${item.texto} como Conforme`}
                        >
                          <CheckCircle2 size={16} />
                          <span>Conforme (Sim)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleConforme(item, false)}
                          className={cn(
                            'inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold transition cursor-pointer',
                            'focus:outline-none focus:ring-2 focus:ring-rose-500/50',
                            isReprovado
                              ? 'bg-rose-600 text-white shadow-md shadow-rose-950/40'
                              : 'border border-[#1E293B] text-slate-300 hover:border-rose-500/50 hover:bg-[#1E293B]'
                          )}
                          aria-label={`Marcar ${item.texto} como Não Conforme`}
                        >
                          <XCircle size={16} />
                          <span>Não Conforme (Não)</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Observações Operacionais */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Observações Operacionais
          </label>
          <textarea
            rows={2}
            placeholder="Informações adicionais da conferência, anomalias ou observações de trânsito..."
            value={checklistData.observacoes || ''}
            onChange={e => onChangeObservacoes(e.target.value)}
            className="w-full px-3 py-2 min-h-[56px] rounded-xl bg-[#090D16] border border-[#1E293B] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#00D2A0]"
          />
        </div>

        {/* Barra de Ações de Conclusão / Transição com CTA Dinâmico */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-[#1E293B]">
          {temBloqueanteReprovado ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onSolicitarBloqueio}
              className="w-full px-6 py-3 min-h-[48px] rounded-xl bg-gradient-to-r from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-rose-950/50 border border-rose-400/40 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <AlertTriangle size={18} className="shrink-0" />
              <span>Bloquear Entrada / Enviar para Pátio Externo</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onSolicitarBloqueio}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-rose-800/80 hover:bg-rose-950/40 text-rose-400 font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2"
              >
                <AlertTriangle size={15} />
                <span>Bloquear Entrada</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'px-6 py-3 min-h-[48px] rounded-xl font-black text-xs uppercase tracking-wider shadow-lg transition cursor-pointer flex items-center justify-center gap-2',
                  'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/40 border border-emerald-400/40',
                  isSubmitting && 'opacity-60 pointer-events-none'
                )}
              >
                <CheckCircle2 size={18} className="stroke-[2.5]" />
                <span>
                  {isSubmitting ? 'Salvando...' : 'Liberar para Balança'}
                </span>
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
};

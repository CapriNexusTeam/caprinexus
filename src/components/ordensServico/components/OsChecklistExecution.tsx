// src/components/ordensServico/components/OsChecklistExecution.tsx
// Execução de Checklist Técnico Parametrizado (Conforme / Não Conforme / N/A + Medições Físicas)
// Nota de Projeto: Estritamente sem upload de fotos para preservar performance e banco de dados.

import React, { useState } from 'react';
import { 
  CheckSquare, 
  CheckCircle2, 
  XCircle, 
  MinusCircle, 
  Plus, 
  Trash2, 
  Gauge, 
  AlertTriangle,
  Sliders,
  Sparkles
} from 'lucide-react';
import { OsChecklistItem } from '../types';

interface OsChecklistExecutionProps {
  items: OsChecklistItem[];
  onChange: (items: OsChecklistItem[]) => void;
  readOnly?: boolean;
}

const COMMON_UNITS = ['ºC', 'bar', 'PSI', 'A', 'V', 'mm/s', 'RPM', 'dB', 'mm', 'kg'];

export const OsChecklistExecution: React.FC<OsChecklistExecutionProps> = ({
  items,
  onChange,
  readOnly = false
}) => {
  const [novoItemDescricao, setNovoItemDescricao] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Contadores
  const total = items.length;
  const conformes = items.filter(i => i.status === 'CONFORME').length;
  const naoConformes = items.filter(i => i.status === 'NAO_CONFORME').length;
  const nas = items.filter(i => i.status === 'NA').length;
  const respondidos = conformes + naoConformes + nas;
  const progressoPerc = total > 0 ? Math.round((respondidos / total) * 100) : 100;

  const handleStatusChange = (id: string, newStatus: 'CONFORME' | 'NAO_CONFORME' | 'NA') => {
    if (readOnly) return;
    const updated: OsChecklistItem[] = items.map(item => {
      if (item.id === id) {
        const nextStatus: OsChecklistItem['status'] = item.status === newStatus ? 'PENDENTE' : newStatus;
        return {
          ...item,
          status: nextStatus
        };
      }
      return item;
    });
    onChange(updated);
  };

  const handleObservationChange = (id: string, observacao: string) => {
    if (readOnly) return;
    const updated = items.map(item => {
      if (item.id === id) {
        return { ...item, observacao };
      }
      return item;
    });
    onChange(updated);
  };

  const handleMeasurementChange = (id: string, valorMedido: string, unidadeMedida?: string) => {
    if (readOnly) return;
    const updated = items.map(item => {
      if (item.id === id) {
        return {
          ...item,
          valorMedido,
          ...(unidadeMedida !== undefined ? { unidadeMedida } : {})
        };
      }
      return item;
    });
    onChange(updated);
  };

  const handleMarcarTodosConformes = () => {
    if (readOnly) return;
    const updated = items.map(item => ({
      ...item,
      status: 'CONFORME' as const
    }));
    onChange(updated);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoItemDescricao.trim() || readOnly) return;

    const novoItem: OsChecklistItem = {
      id: `chk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      descricao: novoItemDescricao.trim(),
      status: 'PENDENTE'
    };

    onChange([...items, novoItem]);
    setNovoItemDescricao('');
    setShowAddForm(false);
  };

  const handleRemoveItem = (id: string) => {
    if (readOnly) return;
    onChange(items.filter(i => i.id !== id));
  };

  return (
    <div className="space-y-4 bg-slate-50/80 dark:bg-slate-900/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
      
      {/* Cabeçalho do Checklist & Barra de Progresso */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Checklist Técnico de Inspeção & Parâmetros
            </h4>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {respondidos}/{total} inspecionados
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Validação técnica item a item com registro de conformidade e grandezas físicas medidas.
          </p>
        </div>

        {/* Botão de Preenchimento Rápido */}
        {!readOnly && total > 0 && (
          <button
            type="button"
            onClick={handleMarcarTodosConformes}
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900 border border-emerald-300 dark:border-emerald-800 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            title="Marcar todos os itens pendentes como conformes"
          >
            <Sparkles size={14} />
            <span>Todos Conformes</span>
          </button>
        )}
      </div>

      {/* Barra Visual de Conclusão */}
      <div className="space-y-1">
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">Progresso da Verificação</span>
          <span className="font-bold text-slate-700 dark:text-slate-300">{progressoPerc}%</span>
        </div>
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden flex">
          <div 
            className="bg-emerald-500 h-2 transition-all duration-300"
            style={{ width: `${total > 0 ? (conformes / total) * 100 : 0}%` }}
            title={`${conformes} conformes`}
          />
          <div 
            className="bg-rose-500 h-2 transition-all duration-300"
            style={{ width: `${total > 0 ? (naoConformes / total) * 100 : 0}%` }}
            title={`${naoConformes} não conformes`}
          />
          <div 
            className="bg-slate-400 h-2 transition-all duration-300"
            style={{ width: `${total > 0 ? (nas / total) * 100 : 0}%` }}
            title={`${nas} N/A`}
          />
        </div>
      </div>

      {/* Lista de Itens do Checklist */}
      {items.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-800 rounded-lg">
          Nenhum item de verificação cadastrado para esta ordem de serviço.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, index) => {
            const isNonConform = item.status === 'NAO_CONFORME';

            return (
              <div
                key={item.id}
                className={`p-3 rounded-lg border transition-all ${
                  item.status === 'CONFORME'
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40'
                    : item.status === 'NAO_CONFORME'
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-900/60 shadow-xs'
                    : item.status === 'NA'
                    ? 'bg-slate-100/50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 opacity-75'
                    : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-750'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  
                  {/* Descrição do Ponto de Inspeção */}
                  <div className="flex items-start gap-2.5 flex-1">
                    <span className="font-mono text-[11px] font-bold text-slate-400 shrink-0 mt-0.5">
                      #{index + 1}
                    </span>
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white leading-snug block">
                        {item.descricao}
                      </span>
                      {item.status === 'PENDENTE' && (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block">
                          Pendente de validação
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Controles de Status (Conforme / Não Conforme / N/A) */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => handleStatusChange(item.id, 'CONFORME')}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                        item.status === 'CONFORME'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 hover:text-emerald-700'
                      }`}
                      title="Item inspecionado e Aprovado"
                    >
                      <CheckCircle2 size={13} />
                      <span>Conforme</span>
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => handleStatusChange(item.id, 'NAO_CONFORME')}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                        item.status === 'NAO_CONFORME'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 hover:text-rose-700'
                      }`}
                      title="Item com irregularidade ou Reprovado"
                    >
                      <XCircle size={13} />
                      <span>Irregular</span>
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => handleStatusChange(item.id, 'NA')}
                      className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition cursor-pointer ${
                        item.status === 'NA'
                          ? 'bg-slate-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title="Não se aplica a esta inspeção"
                    >
                      <MinusCircle size={13} />
                      <span>N/A</span>
                    </button>

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition ml-1"
                        title="Remover ponto de inspeção"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Linha Opcional de Medição Física (Temperatura, Corrente, Pressão, etc.) */}
                <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-750 flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Gauge size={13} className="text-amber-500" />
                    <span className="text-[11px] font-medium">Medição Física:</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      disabled={readOnly}
                      value={item.valorMedido || ''}
                      onChange={e => handleMeasurementChange(item.id, e.target.value)}
                      placeholder="Valor (ex: 68.5)"
                      className="w-24 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white"
                    />
                    <select
                      disabled={readOnly}
                      value={item.unidadeMedida || 'ºC'}
                      onChange={e => handleMeasurementChange(item.id, item.valorMedido || '', e.target.value)}
                      className="px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white font-mono"
                    >
                      {COMMON_UNITS.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Justificativa / Observação Obrigatória se Não Conforme */}
                {isNonConform && (
                  <div className="mt-2.5 p-2 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-1">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      <AlertTriangle size={12} />
                      <span>Descreva a não conformidade ou ação corretiva adotada:</span>
                    </div>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={item.observacao || ''}
                      onChange={e => handleObservationChange(item.id, e.target.value)}
                      placeholder="Ex: Folga excessiva identificada no mancai. Lubrificado e programada troca na próxima parada."
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Formulário para Adicionar Ponto de Inspeção Avulso */}
      {!readOnly && (
        <div>
          {showAddForm ? (
            <form onSubmit={handleAddItem} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={novoItemDescricao}
                onChange={e => setNovoItemDescricao(e.target.value)}
                placeholder="Descrição do novo ponto de inspeção (ex: Verificar alinhamento a laser das polias)..."
                autoFocus
                className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
              >
                Adicionar
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 pt-1 cursor-pointer"
            >
              <Plus size={14} />
              <span>Adicionar Ponto de Inspeção ao Checklist</span>
            </button>
          )}
        </div>
      )}

    </div>
  );
};

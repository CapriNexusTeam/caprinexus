import React, { useState } from 'react';
import {
  Users,
  Building2,
  Tag,
  AlertCircle,
  CheckCircle,
  Plus,
  Trash2,
  Layers,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import {
  SECTORS,
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  COLLABORATORS
} from '../mockData';

interface Props {
  collaboratorsList: string[];
  onAddCollaborator: (name: string) => void;
  onRemoveCollaborator: (name: string) => void;
}

export const PlanoCadastrosTab: React.FC<Props> = ({
  collaboratorsList,
  onAddCollaborator,
  onRemoveCollaborator
}) => {
  const [newCollabName, setNewCollabName] = useState('');

  const handleAddCollab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollabName.trim()) return;
    onAddCollaborator(newCollabName.trim());
    setNewCollabName('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-600" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Cadastros — Listas Mestras de Apoio
          </h2>
          <span className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 text-xs px-2.5 py-0.5 rounded-full font-bold border border-indigo-200 dark:border-indigo-800">
            5 Listas de Referência
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Bases de apoio padronizadas que alimentam os seletores de Setor, Colaborador, Categoria, Prioridade e Status da planilha do Plano de Ação.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* 1. Setores (14) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Setores Operacionais ({SECTORS.length})
              </h3>
            </div>
            <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-400">
              Mestre
            </span>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto max-h-72 pr-1 text-xs">
            {SECTORS.map((s, idx) => (
              <div
                key={s}
                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-400 font-bold w-4">{idx + 1}.</span>
                  <span className="font-semibold">{s}</span>
                </div>
                {(s === 'Armazém' || s === 'Rebenefício') && (
                  <span className="text-[9px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded">
                    Rollout Ativo
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 2. Categorias (8) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Categorias de Ação ({CATEGORIES.length})
              </h3>
            </div>
            <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-400">
              Classificação
            </span>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto max-h-72 pr-1 text-xs">
            {CATEGORIES.map((c, idx) => (
              <div
                key={c}
                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-400 font-bold w-4">{idx + 1}.</span>
                  <span className="font-semibold">{c}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Prioridades & Status */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col space-y-4">
          {/* Prioridades */}
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 mb-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  3. Níveis de Prioridade ({PRIORITIES.length})
                </h3>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between p-2 rounded bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 font-bold">
                <span>Crítica</span>
                <span className="text-[10px] font-normal">Impacto imediato na operação/segurança</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-orange-50 dark:bg-orange-950/30 text-orange-800 dark:text-orange-300 font-bold">
                <span>Alta</span>
                <span className="text-[10px] font-normal">Gargalo operacional relevante</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold">
                <span>Média</span>
                <span className="text-[10px] font-normal">Oportunidade de melhoria</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold">
                <span>Baixa</span>
                <span className="text-[10px] font-normal">Ajuste rotineiro ou estético</span>
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="pt-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 mb-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  4. Status de Execução ({STATUSES.length})
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <span className="p-2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-center">
                Não Iniciado
              </span>
              <span className="p-2 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold text-center">
                Em Andamento
              </span>
              <span className="p-2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold text-center">
                Concluído
              </span>
              <span className="p-2 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold text-center">
                Atrasado
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Colaboradores & Duplas (26) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4 gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                5. Colaboradores e Responsáveis Cadastrados ({collaboratorsList.length})
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Colaboradores e responsáveis operacionais cadastrados no sistema.
            </p>
          </div>

          <form onSubmit={handleAddCollab} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Novo colaborador / responsável..."
              value={newCollabName}
              onChange={(e) => setNewCollabName(e.target.value)}
              className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-200"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {collaboratorsList.length === 0 ? (
            <div className="col-span-full py-8 text-center text-slate-500 dark:text-slate-400 italic">
              Nenhum colaborador cadastrado.
            </div>
          ) : (
            collaboratorsList.map(name => (
              <div
                key={name}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{name}</span>
                </div>
                <button
                  onClick={() => onRemoveCollaborator(name)}
                  title="Remover"
                  className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

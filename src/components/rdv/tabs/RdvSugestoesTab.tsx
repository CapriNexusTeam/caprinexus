import React, { useState } from 'react';
import { 
  Lightbulb, 
  Plus, 
  Search, 
  CheckCircle2, 
  Clock, 
  Check, 
  Trash2, 
  Calendar, 
  User, 
  X,
  Sparkles
} from 'lucide-react';
import { RdvSugestaoItem } from '../types/rdv';
import { formatLocalDateBr } from '../services/rdvService';

interface RdvSugestoesTabProps {
  sugestoes: RdvSugestaoItem[];
  onAddSugestao: (sugestao: Omit<RdvSugestaoItem, 'id' | 'createdAt'>) => Promise<void> | void;
  onUpdateStatus?: (id: string, newStatus: RdvSugestaoItem['status']) => Promise<void> | void;
  onDeleteSugestao?: (id: string) => Promise<void> | void;
  currentUserName: string;
  isAuthorizedAdmin: boolean;
}

export const RdvSugestoesTab: React.FC<RdvSugestoesTabProps> = ({
  sugestoes,
  onAddSugestao,
  onUpdateStatus,
  onDeleteSugestao,
  currentUserName,
  isAuthorizedAdmin
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredSugestoes = sugestoes.filter(s => {
    const term = searchTerm.toLowerCase();
    return (
      s.title.toLowerCase().includes(term) ||
      s.description.toLowerCase().includes(term) ||
      s.author.toLowerCase().includes(term)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    try {
      setIsSubmitting(true);
      await onAddSugestao({
        title: title.trim(),
        description: description.trim(),
        author: currentUserName || 'Colaborador',
        status: 'Pendente'
      });
      setTitle('');
      setDescription('');
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: RdvSugestaoItem['status']) => {
    switch (status) {
      case 'Implementada':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
      case 'Em Análise':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-700';
      case 'Arquivada':
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      default:
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700';
    }
  };

  return (
    <div className="space-y-4">
      
      {/* Header da Aba com Busca e Botão de Nova Sugestão */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[260px] max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar sugestões por título, descrição ou autor..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all"
        >
          <Plus size={15} />
          <span>Enviar Sugestão</span>
        </button>
      </div>

      {/* Grid de Sugestões */}
      {filteredSugestoes.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
            <Lightbulb size={32} />
          </div>
          <h4 className="font-bold text-slate-800 dark:text-slate-200">
            Nenhuma sugestão registrada
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Tem alguma ideia para otimizar o fluxo de viagens e pagamentos do RDV? Envie sua sugestão para a equipe.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Enviar Primeira Sugestão</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSugestoes.map(s => (
            <div 
              key={s.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(s.status)}`}>
                    {s.status}
                  </span>
                  
                  {isAuthorizedAdmin && onDeleteSugestao && (
                    <button
                      type="button"
                      onClick={() => onDeleteSugestao(s.id)}
                      title="Excluir sugestão"
                      className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded-md transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>

                <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {s.title}
                </h4>

                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4">
                  {s.description}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <User size={12} />
                  {s.author}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar size={12} />
                  {formatLocalDateBr(s.createdAt)}
                </span>
              </div>

              {/* Controles Administrativos de Status */}
              {isAuthorizedAdmin && onUpdateStatus && (
                <div className="pt-2 flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Status:</span>
                  <select
                    value={s.status}
                    onChange={(e) => onUpdateStatus(s.id, e.target.value as any)}
                    className="text-[11px] px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    <option value="Pendente">Pendente</option>
                    <option value="Em Análise">Em Análise</option>
                    <option value="Implementada">Implementada</option>
                    <option value="Arquivada">Arquivada</option>
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal para Enviar Sugestão */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
            role="dialog"
            aria-modal="true"
          >
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-bold text-base">
                <Lightbulb size={20} />
                <span>Nova Sugestão para o RDV</span>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Título da Sugestão *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Adicionar comprovante de pedágio, alerta de km..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição Detalhada *
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva a melhoria sugerida, o problema que resolve e como facilitaria o trabalho..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px] text-slate-500 dark:text-slate-400">
                Autor registrado automaticamente como: <strong className="text-slate-700 dark:text-slate-200">{currentUserName}</strong>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all flex items-center gap-1.5"
                >
                  <Sparkles size={14} />
                  <span>{isSubmitting ? 'Enviando...' : 'Registrar Sugestão'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};


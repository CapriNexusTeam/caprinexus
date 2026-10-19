import React, { useState } from 'react';
import { ItemCadastroFila } from '../cadastrosData';
import { 
  Building2, 
  Coffee, 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  Check, 
  X, 
  Power, 
  Layers, 
  AlertCircle,
  Sparkles
} from 'lucide-react';

interface FilaCadastrosTabProps {
  depositantes: ItemCadastroFila[];
  aspectos: ItemCadastroFila[];
  onAddDepositante: (nome: string) => void;
  onEditDepositante: (id: string, novoNome: string) => void;
  onToggleDepositante: (id: string) => void;
  onDeleteDepositante: (id: string) => void;
  onAddAspecto: (nome: string) => void;
  onEditAspecto: (id: string, novoNome: string) => void;
  onToggleAspecto: (id: string) => void;
  onDeleteAspecto: (id: string) => void;
}

export const FilaCadastrosTab: React.FC<FilaCadastrosTabProps> = ({
  depositantes,
  aspectos,
  onAddDepositante,
  onEditDepositante,
  onToggleDepositante,
  onDeleteDepositante,
  onAddAspecto,
  onEditAspecto,
  onToggleAspecto,
  onDeleteAspecto
}) => {
  // Estado para Bloco Depositantes
  const [novoDepositante, setNovoDepositante] = useState('');
  const [buscaDepositante, setBuscaDepositante] = useState('');
  const [editingDepositanteId, setEditingDepositanteId] = useState<string | null>(null);
  const [editingDepositanteNome, setEditingDepositanteNome] = useState('');

  // Estado para Bloco Aspectos
  const [novoAspecto, setNovoAspecto] = useState('');
  const [buscaAspecto, setBuscaAspecto] = useState('');
  const [editingAspectoId, setEditingAspectoId] = useState<string | null>(null);
  const [editingAspectoNome, setEditingAspectoNome] = useState('');

  // Submissão Depositante
  const handleAddDepositante = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoDepositante.trim()) return;
    onAddDepositante(novoDepositante.trim());
    setNovoDepositante('');
  };

  const handleSaveEditDepositante = (id: string) => {
    if (!editingDepositanteNome.trim()) return;
    onEditDepositante(id, editingDepositanteNome.trim());
    setEditingDepositanteId(null);
    setEditingDepositanteNome('');
  };

  // Submissão Aspecto
  const handleAddAspecto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoAspecto.trim()) return;
    onAddAspecto(novoAspecto.trim());
    setNovoAspecto('');
  };

  const handleSaveEditAspecto = (id: string) => {
    if (!editingAspectoNome.trim()) return;
    onEditAspecto(id, editingAspectoNome.trim());
    setEditingAspectoId(null);
    setEditingAspectoNome('');
  };

  // Listas filtradas
  const depositantesFiltrados = depositantes.filter(d => 
    d.nome.toLowerCase().includes(buscaDepositante.toLowerCase())
  );

  const aspectosFiltrados = aspectos.filter(a => 
    a.nome.toLowerCase().includes(buscaAspecto.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Banner de Apresentação da Aba Cadastro */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Central de Cadastros da Fila</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-extrabold uppercase">
                Operacional
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gerencie os depositantes e aspectos de café utilizados nos formulários, filtros e listas suspensas da fila.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Sincronização em tempo real na fila ativa</span>
        </div>
      </div>

      {/* Grid com 2 Blocos Independentes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* ===================================================================== */}
        {/* BLOCO 1: CADASTRO DE DEPOSITANTES                                    */}
        {/* ===================================================================== */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cadastro de Depositantes
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {depositantes.filter(d => d.ativo).length} ativos ({depositantes.length} total)
                </p>
              </div>
            </div>
          </div>

          {/* Formulário para Adicionar Novo Depositante */}
          <form onSubmit={handleAddDepositante} className="flex gap-2">
            <input
              type="text"
              value={novoDepositante}
              onChange={(e) => setNovoDepositante(e.target.value.toUpperCase())}
              placeholder="Nome do novo depositante..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-slate-900 dark:text-slate-100 uppercase outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="submit"
              disabled={!novoDepositante.trim()}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold text-xs flex items-center space-x-1.5 transition cursor-pointer disabled:cursor-not-allowed shadow-md shadow-amber-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar</span>
            </button>
          </form>

          {/* Barra de Busca de Depositantes */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={buscaDepositante}
              onChange={(e) => setBuscaDepositante(e.target.value)}
              placeholder="Pesquisar depositante cadastrado..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          {/* Lista de Depositantes */}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {depositantesFiltrados.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs italic bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Nenhum depositante encontrado.
              </div>
            ) : (
              depositantesFiltrados.map(dep => {
                const isEditing = editingDepositanteId === dep.id;
                return (
                  <div
                    key={dep.id}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      !dep.ativo 
                        ? 'bg-slate-100/60 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 opacity-60' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/70 hover:border-amber-500/40 shadow-2xs'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingDepositanteNome}
                          onChange={(e) => setEditingDepositanteNome(e.target.value.toUpperCase())}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-500 bg-white dark:bg-slate-800 text-xs font-bold uppercase outline-none text-slate-900 dark:text-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditDepositante(dep.id)}
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title="Salvar alteração"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEditingDepositanteId(null); setEditingDepositanteNome(''); }}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 cursor-pointer"
                          title="Cancelar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full ${dep.ativo ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                          <span className={`font-bold text-xs truncate ${dep.ativo ? 'text-slate-900 dark:text-white' : 'text-slate-500 line-through'}`}>
                            {dep.nome}
                          </span>
                          {!dep.ativo && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 font-bold uppercase">
                              Inativo
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          {/* Botão Ativar / Desativar */}
                          <button
                            type="button"
                            onClick={() => onToggleDepositante(dep.id)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              dep.ativo 
                                ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40' 
                                : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                            title={dep.ativo ? 'Desativar depositante' : 'Ativar depositante'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          {/* Botão Renomear / Editar */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDepositanteId(dep.id);
                              setEditingDepositanteNome(dep.nome);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                            title="Renomear depositante"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Botão Excluir */}
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Deseja realmente excluir o depositante "${dep.nome}"?`)) {
                                onDeleteDepositante(dep.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Excluir depositante"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* BLOCO 2: CADASTRO DE ASPECTOS                                        */}
        {/* ===================================================================== */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Coffee className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cadastro de Aspectos do Café
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {aspectos.filter(a => a.ativo).length} ativos ({aspectos.length} total)
                </p>
              </div>
            </div>
          </div>

          {/* Formulário para Adicionar Novo Aspecto */}
          <form onSubmit={handleAddAspecto} className="flex gap-2">
            <input
              type="text"
              value={novoAspecto}
              onChange={(e) => setNovoAspecto(e.target.value)}
              placeholder="Nome do novo aspecto..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={!novoAspecto.trim()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs flex items-center space-x-1.5 transition cursor-pointer disabled:cursor-not-allowed shadow-md shadow-emerald-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar</span>
            </button>
          </form>

          {/* Barra de Busca de Aspectos */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={buscaAspecto}
              onChange={(e) => setBuscaAspecto(e.target.value)}
              placeholder="Pesquisar aspecto cadastrado..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Lista de Aspectos */}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {aspectosFiltrados.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs italic bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                Nenhum aspecto encontrado.
              </div>
            ) : (
              aspectosFiltrados.map(asp => {
                const isEditing = editingAspectoId === asp.id;
                return (
                  <div
                    key={asp.id}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      !asp.ativo 
                        ? 'bg-slate-100/60 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 opacity-60' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/70 hover:border-emerald-500/40 shadow-2xs'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingAspectoNome}
                          onChange={(e) => setEditingAspectoNome(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-emerald-500 bg-white dark:bg-slate-800 text-xs font-bold outline-none text-slate-900 dark:text-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditAspecto(asp.id)}
                          className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title="Salvar alteração"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEditingAspectoId(null); setEditingAspectoNome(''); }}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 cursor-pointer"
                          title="Cancelar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full ${asp.ativo ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                          <span className={`font-bold text-xs truncate ${asp.ativo ? 'text-slate-900 dark:text-white' : 'text-slate-500 line-through'}`}>
                            {asp.nome}
                          </span>
                          {!asp.ativo && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 font-bold uppercase">
                              Inativo
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          {/* Botão Ativar / Desativar */}
                          <button
                            type="button"
                            onClick={() => onToggleAspecto(asp.id)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              asp.ativo 
                                ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40' 
                                : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                            title={asp.ativo ? 'Desativar aspecto' : 'Ativar aspecto'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          {/* Botão Renomear / Editar */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAspectoId(asp.id);
                              setEditingAspectoNome(asp.nome);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                            title="Renomear aspecto"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Botão Excluir */}
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Deseja realmente excluir o aspecto "${asp.nome}"?`)) {
                                onDeleteAspecto(asp.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Excluir aspecto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

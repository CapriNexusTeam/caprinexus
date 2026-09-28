// src/components/inventarioPatrimonial/components/GerenciarSetoresModal.tsx
// Modal de Gestão de Setores, Departamentos e Ambientes Físicos da Empresa

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Building2,
  Plus,
  Edit3,
  Trash2,
  Check,
  MapPin,
  Tag,
  Layers,
  AlertTriangle,
  FolderPlus,
  Info
} from 'lucide-react';
import { SetorPatrimonial, AssetRecord } from '../types';
import { AVAILABLE_SECTOR_ICONS, getSectorIcon } from '../mockData';

interface GerenciarSetoresModalProps {
  isOpen: boolean;
  onClose: () => void;
  setores: SetorPatrimonial[];
  assets: AssetRecord[];
  onSaveSetor: (setor: SetorPatrimonial) => Promise<void>;
  onDeleteSetor: (setorId: string) => Promise<void>;
  initialSetorId?: string;
  initialMode?: 'EDIT' | 'MANAGE' | 'CREATE';
}

const AVAILABLE_COLORS = [
  { key: 'amber', label: 'Âmbar / Laranja', bg: 'bg-amber-500', border: 'border-amber-500' },
  { key: 'emerald', label: 'Esmeralda / Verde', bg: 'bg-emerald-500', border: 'border-emerald-500' },
  { key: 'blue', label: 'Azul Industrial', bg: 'bg-blue-500', border: 'border-blue-500' },
  { key: 'purple', label: 'Roxo / Laboratório', bg: 'bg-purple-500', border: 'border-purple-500' },
  { key: 'rose', label: 'Vermelho / Oficina', bg: 'bg-rose-500', border: 'border-rose-500' },
  { key: 'cyan', label: 'Ciano / Escritório', bg: 'bg-cyan-500', border: 'border-cyan-500' },
  { key: 'slate', label: 'Grafite / Logística', bg: 'bg-slate-500', border: 'border-slate-500' },
  { key: 'stone', label: 'Pedra / Utilidades', bg: 'bg-stone-500', border: 'border-stone-500' },
];

export const GerenciarSetoresModal: React.FC<GerenciarSetoresModalProps> = ({
  isOpen,
  onClose,
  setores,
  assets,
  onSaveSetor,
  onDeleteSetor,
  initialSetorId,
  initialMode = 'MANAGE'
}) => {
  const [selectedSetorId, setSelectedSetorId] = useState<string | null>(initialSetorId || null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newRoomInput, setNewRoomInput] = useState('');

  // Form State
  const [formData, setFormData] = useState<Partial<SetorPatrimonial>>({
    nome: '',
    unidade: 'Matriz Capricornio',
    codigo: '',
    cor: 'amber',
    descricao: '',
    ambientes: []
  });

  // Sincroniza setor inicial e modo ao abrir o modal
  useEffect(() => {
    if (!isOpen) return;

    if (initialMode === 'CREATE') {
      setIsCreating(true);
      setIsEditing(false);
      setFormData({
        id: `SETOR_${Date.now()}`,
        nome: '',
        unidade: 'Matriz Capricornio',
        codigo: '',
        cor: 'amber',
        icone: 'Warehouse',
        descricao: '',
        ambientes: ['Geral']
      });
      setNewRoomInput('');
      return;
    }

    if (initialSetorId) {
      const found = setores.find(s => s.id === initialSetorId);
      if (found) {
        setSelectedSetorId(found.id);
        if (initialMode === 'EDIT') {
          setIsEditing(true);
          setIsCreating(false);
          setFormData({
            ...found,
            ambientes: [...(found.ambientes || [])]
          });
          setNewRoomInput('');
          return;
        }
      }
    }

    if (initialMode === 'MANAGE') {
      setIsEditing(false);
      setIsCreating(false);
      if (initialSetorId) {
        setSelectedSetorId(initialSetorId);
      } else if (!selectedSetorId && setores.length > 0) {
        setSelectedSetorId(setores[0].id);
      }
    }
  }, [isOpen, initialSetorId, initialMode, setores]);

  if (!isOpen) return null;

  const activeSetor = setores.find(s => s.id === selectedSetorId) || setores[0] || null;

  const handleStartCreate = () => {
    setIsCreating(true);
    setIsEditing(false);
    setFormData({
      id: `SETOR_${Date.now()}`,
      nome: '',
      unidade: 'Matriz Capricornio',
      codigo: '',
      cor: 'amber',
      icone: 'Warehouse',
      descricao: '',
      ambientes: ['Geral']
    });
    setNewRoomInput('');
  };

  const handleStartEdit = (setor: SetorPatrimonial) => {
    setSelectedSetorId(setor.id);
    setIsEditing(true);
    setIsCreating(false);
    setFormData({
      ...setor,
      ambientes: [...(setor.ambientes || [])]
    });
    setNewRoomInput('');
  };

  const handleCancelForm = () => {
    setIsCreating(false);
    setIsEditing(false);
  };

  const handleAddRoomToForm = () => {
    const trimmed = newRoomInput.trim();
    if (!trimmed) return;
    const current = formData.ambientes || [];
    if (current.includes(trimmed)) return;
    setFormData({
      ...formData,
      ambientes: [...current, trimmed]
    });
    setNewRoomInput('');
  };

  const handleRemoveRoomFromForm = (roomName: string) => {
    const current = formData.ambientes || [];
    setFormData({
      ...formData,
      ambientes: current.filter(r => r !== roomName)
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nome?.trim()) {
      alert('Por favor, informe o nome do setor.');
      return;
    }

    try {
      setIsSaving(true);
      const setorToSave: SetorPatrimonial = {
        id: formData.id || `setor_${Date.now()}`,
        nome: formData.nome.trim(),
        unidade: formData.unidade?.trim() || 'Matriz Capricornio',
        codigo: (formData.codigo || formData.nome.substring(0, 3)).toUpperCase().trim(),
        cor: formData.cor || 'amber',
        descricao: formData.descricao?.trim() || '',
        ambientes: (formData.ambientes && formData.ambientes.length > 0) ? formData.ambientes : ['Geral'],
        atualizadoEm: new Date().toISOString(),
        criadoEm: formData.criadoEm || new Date().toISOString()
      };

      await onSaveSetor(setorToSave);
      setSelectedSetorId(setorToSave.id);
      setIsCreating(false);
      setIsEditing(false);
    } catch (err) {
      console.error('Erro ao salvar setor:', err);
      alert('Ocorreu um erro ao salvar o setor.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (setor: SetorPatrimonial) => {
    const assetsInSetor = assets.filter(
      a => a.macroArea === setor.id || a.macroArea === setor.codigo || a.setor === setor.nome
    );

    if (assetsInSetor.length > 0) {
      const proceed = confirm(
        `Atenção: Existem ${assetsInSetor.length} ativo(s) vinculados ao setor "${setor.nome}".\n\nDeseja realmente excluir este setor da estrutura da fábrica?`
      );
      if (!proceed) return;
    } else {
      if (!confirm(`Deseja realmente excluir o setor "${setor.nome}"?`)) return;
    }

    try {
      await onDeleteSetor(setor.id);
      setIsEditing(false);
      setIsCreating(false);
      const remaining = setores.filter(s => s.id !== setor.id);
      if (remaining.length > 0) {
        setSelectedSetorId(remaining[0].id);
      } else {
        setSelectedSetorId(null);
      }
    } catch (err) {
      console.error('Erro ao excluir setor:', err);
      alert('Ocorreu um erro ao excluir o setor.');
    }
  };

  // Contagem de ativos no setor ativo
  const getAssetCountForSetor = (setor: SetorPatrimonial) => {
    return assets.filter(
      a => a.macroArea === setor.id || a.macroArea === setor.codigo || a.setor === setor.nome
    ).length;
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Building2 size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                Estrutura de Setores e Ambientes Físicos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastro, edição e organização de setores, departamentos e salas da planta (Matriz Capricornio).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isCreating && !isEditing && (
              <button
                type="button"
                onClick={handleStartCreate}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus size={16} />
                <span>Novo Setor</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content Body: Two columns or form */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {isCreating || isEditing ? (
            /* Formulário de Criação / Edição de Setor */
            <form onSubmit={handleSave} className="space-y-5">
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <FolderPlus size={18} />
                  <span>{isCreating ? 'Cadastrar Novo Setor / Departamento' : `Editando Setor: ${formData.nome}`}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Defina o nome, código e os ambientes físicos
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Nome do Setor / Departamento *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Torrefação e Moagem, Rebenefício, Almoxarifado"
                    value={formData.nome || ''}
                    onChange={e => setFormData({ ...formData, nome: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Sigla / Código (TAG)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: TOR, REB, REC"
                    value={formData.codigo || ''}
                    onChange={e => setFormData({ ...formData, codigo: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden uppercase"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Unidade Operacional
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Matriz Capricornio, Filial 01"
                    value={formData.unidade || 'Matriz Capricornio'}
                    onChange={e => setFormData({ ...formData, unidade: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Cor de Destaque
                  </label>
                  <select
                    value={formData.cor || 'amber'}
                    onChange={e => setFormData({ ...formData, cor: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  >
                    {AVAILABLE_COLORS.map(c => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Ícone Representativo do Setor
                  </label>
                  <select
                    value={formData.icone || 'Warehouse'}
                    onChange={e => setFormData({ ...formData, icone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  >
                    {AVAILABLE_SECTOR_ICONS.map(i => (
                      <option key={i.key} value={i.key}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Seletor Visual Rápido de Ícones Industriais */}
                <div className="sm:col-span-3 space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Ou clique para selecionar o símbolo industrial:
                  </label>
                  <div className="flex flex-wrap gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    {AVAILABLE_SECTOR_ICONS.map(item => {
                      const IconComp = item.icon;
                      const isSelected = (formData.icone || 'Warehouse') === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setFormData({ ...formData, icone: item.key })}
                          className={`p-2 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer border ${
                            isSelected
                              ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-500/50'
                          }`}
                          title={item.label}
                        >
                          <IconComp size={16} />
                          <span className="text-[10px] hidden sm:inline">{item.label.split(' / ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-3 space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Descrição das Atividades do Setor
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Breve descrição da função operacional deste setor na planta..."
                    value={formData.descricao || ''}
                    onChange={e => setFormData({ ...formData, descricao: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden resize-none"
                  />
                </div>
              </div>

              {/* Seção de Salas e Ambientes Físicos */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin size={14} className="text-amber-500" />
                      Salas e Ambientes Pertencentes a este Setor
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Cadastre as linhas, salas, mezaninos e áreas físicas específicas onde as máquinas ficam alocadas.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                    {(formData.ambientes || []).length} ambiente(s)
                  </span>
                </div>

                {/* Input para adicionar nova sala */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nome da nova sala / linha (ex: Moega 01, Mezanino 2, Sala de Baterias)..."
                    value={newRoomInput}
                    onChange={e => setNewRoomInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddRoomToForm();
                      }
                    }}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={handleAddRoomToForm}
                    disabled={!newRoomInput.trim()}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-slate-950 text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus size={14} /> Adicionar Sala
                  </button>
                </div>

                {/* Lista de Ambientes Atuais */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {(formData.ambientes || []).map((room, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 group"
                    >
                      <MapPin size={12} className="text-amber-500" />
                      <span>{room}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveRoomFromForm(room)}
                        className="p-0.5 rounded-md hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-900/40 dark:hover:text-rose-400 text-slate-400 transition"
                        title="Remover ambiente"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  {(!formData.ambientes || formData.ambientes.length === 0) && (
                    <span className="text-xs text-slate-400 italic">
                      Nenhum ambiente específico cadastrado. Será utilizado "Geral".
                    </span>
                  )}
                </div>
              </div>

              {/* Botões do Formulário */}
              <div className="flex items-center justify-between gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  {isEditing && activeSetor && (
                    <button
                      type="button"
                      onClick={() => handleDelete(activeSetor)}
                      className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={15} />
                      <span>Excluir Este Setor</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelForm}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition flex items-center gap-1.5 shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    <Check size={16} />
                    <span>{isSaving ? 'Salvando...' : isCreating ? 'Salvar Novo Setor' : 'Salvar Alterações'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* Visualização Master-Detail dos Setores */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              
              {/* Coluna 1: Lista de Setores */}
              <div className="md:col-span-1 space-y-2 max-h-[500px] overflow-y-auto pr-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1 mb-1">
                  Setores Cadastrados ({setores.length})
                </div>
                {setores.map(setor => {
                  const isSelected = (activeSetor?.id === setor.id);
                  const assetCount = getAssetCountForSetor(setor);

                  return (
                    <div
                      key={setor.id}
                      onClick={() => setSelectedSetorId(setor.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between ${
                        isSelected
                          ? 'bg-amber-500/10 border-amber-500/40 shadow-xs'
                          : 'bg-white dark:bg-slate-950/60 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                            {getSectorIcon(setor, 15)}
                          </span>
                          <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded bg-slate-900 text-white dark:bg-slate-800">
                            {setor.codigo || 'SET'}
                          </span>
                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-slate-900 dark:text-white'}`}>
                            {setor.nome}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 pl-8 text-[11px] text-slate-400">
                          <span>{(setor.ambientes || []).length} ambientes</span>
                          <span>•</span>
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{assetCount} ativos</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEdit(setor);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Editar Setor"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(setor);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                          title="Excluir Setor"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coluna 2 e 3: Detalhes do Setor Selecionado */}
              <div className="md:col-span-2 bg-slate-50 dark:bg-slate-950/40 rounded-2xl p-5 border border-slate-200 dark:border-slate-800/80 space-y-4">
                {activeSetor ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded-md bg-amber-500 text-slate-950">
                            {activeSetor.codigo || 'SET'}
                          </span>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {activeSetor.unidade || 'Matriz Capricornio'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 mt-1">
                          <span className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                            {getSectorIcon(activeSetor, 22)}
                          </span>
                          <h4 className="text-lg font-black text-slate-900 dark:text-white">
                            {activeSetor.nome}
                          </h4>
                        </div>
                        {activeSetor.descricao && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 pl-10">
                            {activeSetor.descricao}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(activeSetor)}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-slate-950 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 size={14} /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(activeSetor)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 size={14} /> Excluir
                        </button>
                      </div>
                    </div>

                    {/* Resumo dos Ativos no Setor */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Total de Ativos</span>
                        <span className="text-xl font-black text-slate-900 dark:text-white">
                          {getAssetCountForSetor(activeSetor)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Ambientes Físicos</span>
                        <span className="text-xl font-black text-amber-600 dark:text-amber-400">
                          {(activeSetor.ambientes || []).length}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Unidade Fabril</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block mt-1">
                          {activeSetor.unidade || 'Matriz Capricornio'}
                        </span>
                      </div>
                    </div>

                    {/* Relação de Salas e Ambientes do Setor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">
                          Salas / Ambientes Físicos Registrados
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Clique em Editar para adicionar ou remover ambientes
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                        {(activeSetor.ambientes || []).map((ambiente, idx) => {
                          const countInRoom = assets.filter(
                            a => (a.macroArea === activeSetor.id || a.macroArea === activeSetor.codigo || a.setor === activeSetor.nome) &&
                                 a.room === ambiente
                          ).length;

                          return (
                            <div
                              key={idx}
                              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <MapPin size={14} className="text-amber-500 shrink-0" />
                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {ambiente}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                                {countInRoom} ativo(s)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <Building2 size={32} className="mx-auto text-slate-300 dark:text-slate-700" />
                    <p className="text-xs">Nenhum setor selecionado.</p>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Info size={14} className="text-amber-500" />
            <span>As alterações em setores e ambientes são salvas em tempo real no Cloud Firestore.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};

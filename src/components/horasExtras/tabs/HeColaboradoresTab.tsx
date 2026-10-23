import React, { useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  Edit3, 
  Trash2, 
  Calendar, 
  Briefcase, 
  Building, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  X, 
  Save, 
  Filter
} from 'lucide-react';
import { Collaborator } from '../types';
import { ConfirmDeleteModal } from '../../common';

export interface HeColaboradoresTabProps {
  collaborators: Collaborator[];
  onAddCollaborator: (collaborator: Omit<Collaborator, 'id'>) => Promise<void>;
  onUpdateCollaborator: (collaborator: Collaborator) => Promise<void>;
  onDeleteCollaborator: (id: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'info' | 'warning' | 'error', title?: string) => void;
}

export const calculateTenure = (dataAdmissao?: string): string => {
  if (!dataAdmissao) return 'Não informada';
  try {
    const [year, month, day] = dataAdmissao.split('-').map(Number);
    if (!year || !month || !day) return 'Data inválida';

    const startDate = new Date(year, month - 1, day);
    const now = new Date();

    if (startDate > now) return 'Data futura';

    let years = now.getFullYear() - startDate.getFullYear();
    let months = now.getMonth() - startDate.getMonth();
    let days = now.getDate() - startDate.getDate();

    if (days < 0) {
      months -= 1;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    if (years === 0 && months === 0) {
      return 'Menos de 1 mês';
    }
    if (years === 0) {
      return `${months} ${months === 1 ? 'mês' : 'meses'}`;
    }
    if (months === 0) {
      return `${years} ${years === 1 ? 'ano' : 'anos'}`;
    }
    return `${years} ${years === 1 ? 'ano' : 'anos'} e ${months} ${months === 1 ? 'mês' : 'meses'}`;
  } catch {
    return 'Data inválida';
  }
};

export const HeColaboradoresTab: React.FC<HeColaboradoresTabProps> = ({
  collaborators,
  onAddCollaborator,
  onUpdateCollaborator,
  onDeleteCollaborator,
  showToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'Ativo' | 'Inativo'>('TODOS');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingColab, setEditingColab] = useState<Collaborator | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    role: '',
    department: 'Operações / Armazém',
    dataAdmissao: new Date().toISOString().split('T')[0],
    matricula: '',
    status: 'Ativo' as 'Ativo' | 'Inativo',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredCollaborators = useMemo(() => {
    return collaborators.filter((c) => {
      const matchSearch =
        (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.role || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.department || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.matricula || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus =
        statusFilter === 'TODOS' || (c.status || 'Ativo') === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [collaborators, searchTerm, statusFilter]);

  const activeCount = useMemo(
    () => collaborators.filter((c) => (c.status || 'Ativo') === 'Ativo').length,
    [collaborators]
  );

  const handleOpenAdd = () => {
    setEditingColab(null);
    setFormData({
      name: '',
      role: '',
      department: 'Operações / Armazém',
      dataAdmissao: new Date().toISOString().split('T')[0],
      matricula: '',
      status: 'Ativo',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (colab: Collaborator) => {
    setEditingColab(colab);
    setFormData({
      name: colab.name || '',
      role: colab.role || '',
      department: colab.department || 'Operações / Armazém',
      dataAdmissao: colab.dataAdmissao || '',
      matricula: colab.matricula || '',
      status: colab.status || 'Ativo',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Nome do colaborador é obrigatório.', 'warning');
      return;
    }
    if (!formData.role.trim()) {
      showToast('Cargo / Função é obrigatório.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingColab) {
        await onUpdateCollaborator({
          ...editingColab,
          name: formData.name.trim(),
          role: formData.role.trim(),
          department: formData.department.trim(),
          dataAdmissao: formData.dataAdmissao || undefined,
          matricula: formData.matricula.trim() || undefined,
          status: formData.status,
        });
        showToast(`Colaborador ${formData.name.trim()} atualizado com sucesso!`);
      } else {
        await onAddCollaborator({
          name: formData.name.trim(),
          role: formData.role.trim(),
          department: formData.department.trim(),
          dataAdmissao: formData.dataAdmissao || undefined,
          matricula: formData.matricula.trim() || undefined,
          status: formData.status,
        });
        showToast(`Colaborador ${formData.name.trim()} cadastrado com sucesso!`);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      console.error(err);
      showToast('Erro ao salvar colaborador: ' + (err.message || 'Falha na gravação'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const [colabToDelete, setColabToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = (id: string, name: string) => {
    setColabToDelete({ id, name });
  };

  const handleConfirmDelete = async () => {
    if (!colabToDelete) return;
    try {
      setIsDeleting(true);
      await onDeleteCollaborator(colabToDelete.id);
      showToast(`Colaborador "${colabToDelete.name}" removido com sucesso.`, 'info');
      setColabToDelete(null);
    } catch (err: any) {
      console.error(err);
      showToast('Erro ao excluir colaborador.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              Total de Colaboradores
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white">
              {collaborators.length}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              Colaboradores Ativos
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white">
              {activeCount}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              Escopo Exclusivo
            </p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Banco de Horas e Extras
            </p>
          </div>
        </div>
      </div>

      {/* Control Bar: Search + Filter + Add Button */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-center gap-3 w-full">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome, cargo, setor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter size={16} className="text-slate-400 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full sm:w-auto px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="TODOS">Todos os Status</option>
              <option value="Ativo">Apenas Ativos</option>
              <option value="Inativo">Apenas Inativos</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-[1.02]"
        >
          <UserPlus size={18} />
          <span>Novo Colaborador</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/40 text-[11px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                <th className="py-3.5 px-4">Colaborador</th>
                <th className="py-3.5 px-4">Cargo / Função</th>
                <th className="py-3.5 px-4">Departamento</th>
                <th className="py-3.5 px-4">Data Admissão</th>
                <th className="py-3.5 px-4">Tempo de Empresa</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
              {filteredCollaborators.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users size={36} className="mx-auto mb-2 opacity-40 text-indigo-400" />
                    <p className="font-semibold text-slate-600 dark:text-slate-300">
                      Nenhum colaborador encontrado.
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {searchTerm ? 'Tente ajustar os filtros de busca.' : 'Clique em "Novo Colaborador" para começar a cadastrar.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCollaborators.map((c) => {
                  const tenure = calculateTenure(c.dataAdmissao);
                  const isAtivo = (c.status || 'Ativo') === 'Ativo';
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-black text-xs shrink-0">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="block leading-tight">{c.name}</span>
                            {c.matricula && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                Matrícula: {c.matricula}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <Briefcase size={14} className="text-slate-400 shrink-0" />
                          <span>{c.role}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs">
                        <div className="flex items-center gap-1.5">
                          <Building size={14} className="text-slate-400 shrink-0" />
                          <span>{c.department || 'Geral'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={14} className="text-slate-400 shrink-0" />
                          <span>
                            {c.dataAdmissao
                              ? c.dataAdmissao.split('-').reverse().join('/')
                              : '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 text-xs font-semibold">
                        <div className="flex items-center gap-1.5">
                          <Clock size={14} className="text-indigo-500 shrink-0" />
                          <span>{tenure}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isAtivo
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300/40'
                          }`}
                        >
                          {isAtivo ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {isAtivo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Editar Colaborador"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id, c.name)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            title="Excluir Colaborador"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Cadastro / Edição de Colaborador */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 text-slate-900 dark:text-white">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  {editingColab ? <Edit3 size={20} /> : <UserPlus size={20} />}
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-wide">
                    {editingColab ? 'Editar Colaborador' : 'Novo Colaborador (Horas Extras)'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cadastro exclusivo para controle de banco de horas e turnos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Carlos Eduardo de Oliveira"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Cargo / Função *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Operador de Empilhadeira"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Departamento / Setor
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Operações Armazém"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Data de Admissão
                  </label>
                  <input
                    type="date"
                    value={formData.dataAdmissao}
                    onChange={(e) => setFormData({ ...formData, dataAdmissao: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {formData.dataAdmissao && (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-1">
                      Tempo de empresa: {calculateTenure(formData.dataAdmissao)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Matrícula / ID (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 1042"
                    value={formData.matricula}
                    onChange={(e) => setFormData({ ...formData, matricula: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Status Operacional
                </label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold">
                    <input
                      type="radio"
                      name="status"
                      value="Ativo"
                      checked={formData.status === 'Ativo'}
                      onChange={() => setFormData({ ...formData, status: 'Ativo' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">Ativo</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold">
                    <input
                      type="radio"
                      name="status"
                      value="Inativo"
                      checked={formData.status === 'Inativo'}
                      onChange={() => setFormData({ ...formData, status: 'Inativo' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-slate-500">Inativo</span>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-[1.02]"
                >
                  <Save size={18} />
                  <span>{isSubmitting ? 'Salvando...' : 'Salvar Colaborador'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {colabToDelete && (
        <ConfirmDeleteModal
          isOpen={!!colabToDelete}
          onClose={() => setColabToDelete(null)}
          onConfirm={handleConfirmDelete}
          title="Excluir Colaborador"
          itemDescription={`Colaborador: ${colabToDelete.name}`}
          impactWarning="Esta ação removerá o colaborador do cadastro de horas extras permanentemente."
          isLoading={isDeleting}
        />
      )}
    </div>
  );
};

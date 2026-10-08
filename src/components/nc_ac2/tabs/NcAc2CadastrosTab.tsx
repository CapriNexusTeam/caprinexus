// src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx
// Aba Oficial de Cadastros Centralizados da NCAC 2 Integrada (Setores / Departamentos)

import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Plus, 
  Search, 
  Edit2, 
  CheckCircle2, 
  XCircle, 
  Filter, 
  Layers, 
  ShieldCheck, 
  AlertCircle, 
  X,
  FileSpreadsheet
} from 'lucide-react';
import { NcAc2Setor, NcAc2Record } from '../../../types/ncAc2Types';
import { addNcAc2Log } from '../../../services/ncAc2Data';

interface NcAc2CadastrosTabProps {
  setores: NcAc2Setor[];
  records: NcAc2Record[];
  onSaveSetores: (setores: NcAc2Setor[]) => void;
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
}

export const NcAc2CadastrosTab: React.FC<NcAc2CadastrosTabProps> = ({
  setores,
  records,
  onSaveSetores,
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ATIVOS' | 'INATIVOS'>('TODOS');

  // Modais de Criação / Edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSetor, setEditingSetor] = useState<NcAc2Setor | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formAtivo, setFormAtivo] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Mapeamento de contagem de NCs reais vinculadas a cada setor
  const ncCountPorSetor = useMemo(() => {
    const map: Record<string, number> = {};
    records.forEach(r => {
      const dep = r.departamento;
      if (dep) {
        map[dep] = (map[dep] || 0) + 1;
      }
    });
    return map;
  }, [records]);

  // Setores filtrados
  const filteredSetores = useMemo(() => {
    return setores.filter(s => {
      const matchSearch = !searchTerm || 
        s.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (s.descricao && s.descricao.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = 
        statusFilter === 'TODOS' ? true :
        statusFilter === 'ATIVOS' ? s.ativo :
        !s.ativo;

      return matchSearch && matchStatus;
    });
  }, [setores, searchTerm, statusFilter]);

  // Contadores gerais
  const totalSetores = setores.length;
  const totalAtivos = useMemo(() => setores.filter(s => s.ativo).length, [setores]);
  const totalInativos = totalSetores - totalAtivos;

  // Abrir Modal de Novo Setor
  const handleOpenNewModal = () => {
    setEditingSetor(null);
    setFormNome('');
    setFormDescricao('');
    setFormAtivo(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Abrir Modal de Edição
  const handleOpenEditModal = (setor: NcAc2Setor) => {
    setEditingSetor(setor);
    setFormNome(setor.nome);
    setFormDescricao(setor.descricao || '');
    setFormAtivo(setor.ativo);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Salvar (Novo ou Edição)
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nomeTrim = formNome.trim();
    if (!nomeTrim) {
      setFormError('Informe o nome do setor/departamento.');
      return;
    }

    // Verificar se já existe outro setor com o mesmo nome
    const existeDuplicado = setores.some(
      s => s.nome.toLowerCase() === nomeTrim.toLowerCase() && s.id !== editingSetor?.id
    );
    if (existeDuplicado) {
      setFormError('Já existe um setor cadastrado com este nome.');
      return;
    }

    const agoraStr = new Date().toISOString();

    if (editingSetor) {
      const updated = setores.map(s => {
        if (s.id === editingSetor.id) {
          return {
            ...s,
            nome: nomeTrim,
            descricao: formDescricao.trim() || undefined,
            ativo: formAtivo,
            atualizadoEm: agoraStr
          };
        }
        return s;
      });

      onSaveSetores(updated);
      addNcAc2Log(
        'Edição de Cadastro',
        `Setor "${nomeTrim}" atualizado`,
        `Status: ${formAtivo ? 'Ativo' : 'Inativo'}. Descrição: ${formDescricao || 'N/A'}.`,
        currentUserName
      );
    } else {
      const novoSetor: NcAc2Setor = {
        id: `setor-${Date.now()}`,
        nome: nomeTrim,
        descricao: formDescricao.trim() || undefined,
        ativo: formAtivo,
        criadoEm: agoraStr.split('T')[0]
      };

      const updated = [...setores, novoSetor];
      onSaveSetores(updated);
      addNcAc2Log(
        'Novo Cadastro',
        `Novo setor "${nomeTrim}" cadastrado`,
        `Cadastrado para alimentação automática da Nova Ocorrência.`,
        currentUserName
      );
    }

    setIsModalOpen(false);
  };

  // Alternar Ativo/Inativo
  const handleToggleAtivo = (setor: NcAc2Setor) => {
    const novoStatus = !setor.ativo;
    const updated = setores.map(s => s.id === setor.id ? { ...s, ativo: novoStatus, atualizadoEm: new Date().toISOString() } : s);
    onSaveSetores(updated);
    addNcAc2Log(
      'Alteração de Status de Setor',
      `Setor "${setor.nome}" ${novoStatus ? 'ativado' : 'desativado'}`,
      `Setor ${novoStatus ? 'disponível' : 'oculto'} no formulário de Nova Ocorrência.`,
      currentUserName
    );
  };

  return (
    <div className="space-y-6">
      
      {/* CABEÇALHO E INDICADORES RÁPIDOS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total de Setores</div>
            <div className="text-2xl font-black font-mono text-slate-800 dark:text-white mt-0.5">{totalSetores}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Departamentos cadastrados</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Setores Ativos</div>
            <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">{totalAtivos}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Alimentam a abertura de NC</div>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Setores Inativos</div>
            <div className="text-2xl font-black font-mono text-slate-500 dark:text-slate-400 mt-0.5">{totalInativos}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Ocultos na abertura</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <XCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* BARRA DE AÇÕES: PESQUISA, FILTROS E NOVO SETOR */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar setor ou departamento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        {/* Filtro de Status + Botão Novo */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center space-x-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('TODOS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                statusFilter === 'TODOS'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Todos ({totalSetores})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ATIVOS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                statusFilter === 'ATIVOS'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Ativos ({totalAtivos})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('INATIVOS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                statusFilter === 'INATIVOS'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Inativos ({totalInativos})
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenNewModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold flex items-center space-x-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer whitespace-nowrap"
            title="Cadastrar novo setor / departamento"
          >
            <Plus className="w-4 h-4" />
            <span>+ NOVO SETOR</span>
          </button>
        </div>
      </div>

      {/* TABELA DE SETORES CADASTRADOS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Setor / Departamento</th>
                <th className="py-3 px-4">Descrição / Escopo</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Ocorrências Vinculadas</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSetores.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 italic">
                    Nenhum setor encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredSetores.map(setor => {
                  const ncCount = ncCountPorSetor[setor.nome] || 0;

                  return (
                    <tr 
                      key={setor.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center space-x-2">
                          <div className={`w-2 h-2 rounded-full ${setor.ativo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                          <span>{setor.nome}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {setor.descricao || <span className="text-slate-400 italic">Sem descrição</span>}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          setor.ativo
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}>
                          {setor.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        <span className={`px-2 py-0.5 rounded-lg text-xs ${
                          ncCount > 0 
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800' 
                            : 'text-slate-400'
                        }`}>
                          {ncCount} {ncCount === 1 ? 'ocorrência' : 'ocorrências'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(setor)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                            title="Editar Setor"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAtivo(setor)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                              setor.ativo
                                ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                            title={setor.ativo ? 'Desativar setor' : 'Reativar setor'}
                          >
                            {setor.ativo ? 'Desativar' : 'Ativar'}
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

      {/* MODAL POPUP: NOVO / EDITAR SETOR */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-scaleIn">
            
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40">
              <div className="flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {editingSetor ? 'Editar Setor / Departamento' : 'Novo Setor / Departamento'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center space-x-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Setor / Departamento *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Qualidade, Manutenção, Logística..."
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição / Escopo Operacional
                </label>
                <textarea
                  rows={3}
                  placeholder="Descreva a área de atuação do setor ou notas adicionais..."
                  value={formDescricao}
                  onChange={(e) => setFormDescricao(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="chk-setor-ativo"
                  checked={formAtivo}
                  onChange={(e) => setFormAtivo(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
                />
                <label htmlFor="chk-setor-ativo" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  Setor Ativo (disponível para novas ocorrências)
                </label>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition cursor-pointer"
                >
                  Salvar Setor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Botão Flutuante + NOVO SETOR (Canto Inferior Direito - Item 7) */}
      <div className="fixed bottom-24 sm:bottom-8 right-5 sm:right-7 z-50 flex flex-col items-end gap-2 print:hidden">
        <button
          type="button"
          onClick={handleOpenNewModal}
          aria-label="Novo Setor"
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 active:scale-90 cursor-pointer text-white ring-4 ring-emerald-500/20 hover:scale-105 z-50 bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/30 group"
          title="Novo Setor"
        >
          <Plus size={30} className="stroke-[2.5]" />
        </button>
      </div>

    </div>
  );
};

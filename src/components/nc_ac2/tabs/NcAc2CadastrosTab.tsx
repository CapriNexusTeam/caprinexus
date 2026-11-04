// src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx
// Aba Oficial de Cadastros Centralizados da NC e Melhorias
// Gerencia: Setores, Locais (desvinculados), Origens, Disposições e Tipos de Falha (Itens 12 e 13)

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, 
  Plus, 
  Search, 
  Edit2, 
  CheckCircle2, 
  XCircle,
  Trash2,
  AlertTriangle, 
  Filter, 
  Layers, 
  ShieldCheck, 
  AlertCircle, 
  X,
  FileSpreadsheet,
  Lock,
  Unlock,
  MapPin,
  Compass,
  PackageCheck,
  Wrench
} from 'lucide-react';
import { 
  NcAc2Setor, 
  NcAc2Record, 
  NcAc2Local, 
  NcAc2OrigemItem, 
  NcAc2DisposicaoItem, 
  NcAc2TipoFalhaItem 
} from '../../../types/ncAc2Types';
import { 
  addNcAc2Log,
  loadStoredNcAc2Locais,
  saveStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  saveStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  saveStoredNcAc2Disposicoes,
  loadStoredNcAc2TiposFalha,
  saveStoredNcAc2TiposFalha
} from '../../../services/ncAc2Data';

export type NcAc2CadastrosSecao = 'setores' | 'locais' | 'origens' | 'disposicoes' | 'tipos_falha';

interface NcAc2CadastrosTabProps {
  setores: NcAc2Setor[];
  locais?: NcAc2Local[];
  onSaveLocais?: (locais: NcAc2Local[]) => void;
  origens?: NcAc2OrigemItem[];
  onSaveOrigens?: (origens: NcAc2OrigemItem[]) => void;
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
  locais: locaisProp,
  onSaveLocais,
  origens: origensProp,
  onSaveOrigens,
  records,
  onSaveSetores,
  currentUser
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Seção ativa de cadastros (Item 12)
  const [secaoAtiva, setSecaoAtiva] = useState<NcAc2CadastrosSecao>('setores');

  // Controle de Proteção com Cadeado: Bloqueado (padrão) vs Desbloqueado (Item 13)
  const [isBloqueado, setIsBloqueado] = useState(true);

  // Estados locais para os outros 4 cadastros centralizados
  const [locais, setLocais] = useState<NcAc2Local[]>(() => locaisProp || loadStoredNcAc2Locais());

  useEffect(() => {
    if (locaisProp) {
      setLocais(locaisProp);
    }
  }, [locaisProp]);
  const [origens, setOrigens] = useState<NcAc2OrigemItem[]>(() => origensProp || loadStoredNcAc2Origens());

  useEffect(() => {
    if (origensProp) {
      setOrigens(origensProp);
    }
  }, [origensProp]);
  const [disposicoes, setDisposicoes] = useState<NcAc2DisposicaoItem[]>(() => loadStoredNcAc2Disposicoes());
  const [tiposFalha, setTiposFalha] = useState<NcAc2TipoFalhaItem[]>(() => loadStoredNcAc2TiposFalha());

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ATIVOS' | 'INATIVOS'>('TODOS');

  // Modais de Criação / Edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formNome, setFormNome] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formSubtipo, setFormSubtipo] = useState('');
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

  // Lista da seção ativa filtrada
  const itensFiltrados = useMemo(() => {
    const term = searchTerm.toLowerCase();

    if (secaoAtiva === 'setores') {
      return setores.filter(s => {
        const matchSearch = !term || s.nome.toLowerCase().includes(term) || (s.descricao && s.descricao.toLowerCase().includes(term));
        const matchStatus = statusFilter === 'TODOS' ? true : statusFilter === 'ATIVOS' ? s.ativo : !s.ativo;
        return matchSearch && matchStatus;
      }).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
    }

    if (secaoAtiva === 'locais') {
      return locais.filter(l => {
        const matchSearch = !term || l.nome.toLowerCase().includes(term) || (l.descricao && l.descricao.toLowerCase().includes(term));
        const matchStatus = statusFilter === 'TODOS' ? true : statusFilter === 'ATIVOS' ? l.ativo : !l.ativo;
        return matchSearch && matchStatus;
      }).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
    }

    if (secaoAtiva === 'origens') {
      return origens.filter(o => {
        const matchSearch = !term || o.nome.toLowerCase().includes(term) || (o.descricao && o.descricao.toLowerCase().includes(term)) || (o.tipo && o.tipo.toLowerCase().includes(term));
        const matchStatus = statusFilter === 'TODOS' ? true : statusFilter === 'ATIVOS' ? o.ativo : !o.ativo;
        return matchSearch && matchStatus;
      }).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
    }

    if (secaoAtiva === 'disposicoes') {
      return disposicoes.filter(d => {
        const matchSearch = !term || d.nome.toLowerCase().includes(term) || (d.descricao && d.descricao.toLowerCase().includes(term));
        const matchStatus = statusFilter === 'TODOS' ? true : statusFilter === 'ATIVOS' ? d.ativo : !d.ativo;
        return matchSearch && matchStatus;
      }).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
    }

    // tipos_falha
    return tiposFalha.filter(t => {
      const matchSearch = !term || t.nome.toLowerCase().includes(term) || (t.descricao && t.descricao.toLowerCase().includes(term));
      const matchStatus = statusFilter === 'TODOS' ? true : statusFilter === 'ATIVOS' ? t.ativo : !t.ativo;
      return matchSearch && matchStatus;
    }).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' }));
  }, [secaoAtiva, setores, locais, origens, disposicoes, tiposFalha, searchTerm, statusFilter]);

  // Verificação de bloqueio antes de qualquer ação de escrita
  const verificarPermissaoEdicao = (): boolean => {
    if (isBloqueado) {
      alert('🔒 Cadastros Bloqueados:\nPara prevenir alterações acidentais nas fontes de dados operacionais, clique no botão do Cadeado no topo da página para liberar a edição.');
      return false;
    }
    return true;
  };

  // Abrir Modal de Criação
  const handleOpenNewModal = () => {
    if (!verificarPermissaoEdicao()) return;
    setEditingId(null);
    setFormNome('');
    setFormDescricao('');
    setFormSubtipo(secaoAtiva === 'origens' ? 'Interno' : '');
    setFormAtivo(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Abrir Modal de Edição
  const handleOpenEditModal = (item: any) => {
    if (!verificarPermissaoEdicao()) return;
    setEditingId(item.id);
    setFormNome(item.nome);
    setFormDescricao(item.descricao || '');
    setFormSubtipo(item.tipo || '');
    setFormAtivo(item.ativo);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Alternar Ativo/Inativo
  const handleToggleAtivo = (item: any) => {
    if (!verificarPermissaoEdicao()) return;
    const novoStatus = !item.ativo;
    const agoraStr = new Date().toISOString();

    if (secaoAtiva === 'setores') {
      const updated = setores.map(s => s.id === item.id ? { ...s, ativo: novoStatus, atualizadoEm: agoraStr } : s);
      onSaveSetores(updated);
    } else if (secaoAtiva === 'locais') {
      const updated = locais.map(l => l.id === item.id ? { ...l, ativo: novoStatus } : l);
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (secaoAtiva === 'origens') {
      const updated = origens.map(o => o.id === item.id ? { ...o, ativo: novoStatus } : o);
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
      onSaveOrigens?.(updated);
    } else if (secaoAtiva === 'disposicoes') {
      const updated = disposicoes.map(d => d.id === item.id ? { ...d, ativo: novoStatus } : d);
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (secaoAtiva === 'tipos_falha') {
      const updated = tiposFalha.map(t => t.id === item.id ? { ...t, ativo: novoStatus } : t);
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Alteração de Status de Cadastro',
      `Item "${item.nome}" (${secaoAtiva}) ${novoStatus ? 'ativado' : 'inativado'}`,
      `Atualização autorizada por ${currentUserName}.`,
      currentUserName
    );
  };

  
  // Controle de Exclusão Segura com Verificação de Integridade Referencial (Item 26 e 27)
  const [itemToDelete, setItemToDelete] = useState<any | null>(null);
  const [deleteUsageCount, setDeleteUsageCount] = useState<number>(0);

  const countItemReferences = (item: any, secao: NcAc2CadastrosSecao): number => {
    if (!item || !item.nome) return 0;
    const nomeLower = item.nome.trim().toLowerCase();
    return records.filter(r => {
      if (secao === 'setores') {
        return (
          (r.departamento && r.departamento.trim().toLowerCase() === nomeLower) ||
          (r.setorEmitente && r.setorEmitente.trim().toLowerCase() === nomeLower) ||
          (r.setorDestino && r.setorDestino.trim().toLowerCase() === nomeLower)
        );
      }
      if (secao === 'locais') {
        return (
          (r.localOcorrido && r.localOcorrido.trim().toLowerCase() === nomeLower) ||
          (r.localEspecifico && r.localEspecifico.trim().toLowerCase() === nomeLower)
        );
      }
      if (secao === 'origens') {
        return (
          (r.origem && r.origem.trim().toLowerCase() === nomeLower) ||
          (r.origemEmpresa && r.origemEmpresa.trim().toLowerCase() === nomeLower)
        );
      }
      if (secao === 'disposicoes') {
        const rAny = r as any;
        return (
          (r.disposicao && r.disposicao.trim().toLowerCase() === nomeLower) ||
          (r.disposicaoDescricaoOutro && r.disposicaoDescricaoOutro.trim().toLowerCase() === nomeLower) ||
          (rAny.disposicaoDescricao && String(rAny.disposicaoDescricao).trim().toLowerCase() === nomeLower)
        );
      }
      if (secao === 'tipos_falha') {
        const rAny = r as any;
        return (
          (r.tipoFalhaMaquina && r.tipoFalhaMaquina.trim().toLowerCase() === nomeLower) ||
          (rAny.tipoFalha && String(rAny.tipoFalha).trim().toLowerCase() === nomeLower) ||
          (rAny.naturezaDesvio && String(rAny.naturezaDesvio).trim().toLowerCase() === nomeLower)
        );
      }
      return false;
    }).length;
  };

  const handleRequestDelete = (item: any) => {
    if (!verificarPermissaoEdicao()) return;
    const usage = countItemReferences(item, secaoAtiva);
    setItemToDelete(item);
    setDeleteUsageCount(usage);
  };

  const handleConfirmPermanentDelete = () => {
    if (!itemToDelete) return;
    const item = itemToDelete;
    const nomeItem = item.nome;

    if (secaoAtiva === 'setores') {
      const updated = setores.filter(s => s.id !== item.id);
      onSaveSetores(updated);
    } else if (secaoAtiva === 'locais') {
      const updated = locais.filter(l => l.id !== item.id);
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (secaoAtiva === 'origens') {
      const updated = origens.filter(o => o.id !== item.id);
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
    } else if (secaoAtiva === 'disposicoes') {
      const updated = disposicoes.filter(d => d.id !== item.id);
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (secaoAtiva === 'tipos_falha') {
      const updated = tiposFalha.filter(t => t.id !== item.id);
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Exclusão Definitiva de Cadastro',
      `Item "${nomeItem}" removido da categoria ${secaoAtiva}`,
      `Exclusão autorizada e realizada por ${currentUserName}.`,
      currentUserName
    );

    setItemToDelete(null);
  };

  const handleInactivateInsteadOfDelete = () => {
    if (!itemToDelete) return;
    if (itemToDelete.ativo) {
      handleToggleAtivo(itemToDelete);
    }
    setItemToDelete(null);
  };

  // Salvar Formulário
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificarPermissaoEdicao()) return;

    setFormError(null);
    const nomeTrim = formNome.trim();
    if (!nomeTrim) {
      setFormError('Informe o nome do item.');
      return;
    }

    const agoraStr = new Date().toISOString();

    if (secaoAtiva === 'setores') {
      const existeDuplicado = setores.some(s => s.nome.toLowerCase() === nomeTrim.toLowerCase() && s.id !== editingId);
      if (existeDuplicado) {
        setFormError('Já existe um setor cadastrado com este nome.');
        return;
      }
      if (editingId) {
        const updated = setores.map(s => s.id === editingId ? { ...s, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo, atualizadoEm: agoraStr } : s);
        onSaveSetores(updated);
      } else {
        const novo: NcAc2Setor = { id: `setor-${Date.now()}`, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo, criadoEm: agoraStr.split('T')[0] };
        onSaveSetores([...setores, novo]);
      }
    } else if (secaoAtiva === 'locais') {
      const existeDuplicado = locais.some(l => l.nome.toLowerCase() === nomeTrim.toLowerCase() && l.id !== editingId);
      if (existeDuplicado) {
        setFormError('Já existe um local cadastrado com este nome.');
        return;
      }
      let updated: NcAc2Local[];
      if (editingId) {
        updated = locais.map(l => l.id === editingId ? { ...l, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo } : l);
      } else {
        updated = [...locais, { id: `loc-${Date.now()}`, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo }];
      }
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (secaoAtiva === 'origens') {
      const existeDuplicado = origens.some(o => o.nome.toLowerCase() === nomeTrim.toLowerCase() && o.id !== editingId);
      if (existeDuplicado) {
        setFormError('Já existe uma origem cadastrada com este nome.');
        return;
      }
      let updated: NcAc2OrigemItem[];
      const tipoOrigem = (formSubtipo as 'Interno' | 'Externo') || 'Interno';
      if (editingId) {
        updated = origens.map(o => o.id === editingId ? { ...o, nome: nomeTrim, tipo: tipoOrigem, descricao: formDescricao.trim() || undefined, ativo: formAtivo } : o);
      } else {
        updated = [...origens, { id: `orig-${Date.now()}`, nome: nomeTrim, tipo: tipoOrigem, descricao: formDescricao.trim() || undefined, ativo: formAtivo }];
      }
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
    } else if (secaoAtiva === 'disposicoes') {
      const existeDuplicado = disposicoes.some(d => d.nome.toLowerCase() === nomeTrim.toLowerCase() && d.id !== editingId);
      if (existeDuplicado) {
        setFormError('Já existe uma disposição cadastrada com este nome.');
        return;
      }
      let updated: NcAc2DisposicaoItem[];
      if (editingId) {
        updated = disposicoes.map(d => d.id === editingId ? { ...d, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo } : d);
      } else {
        updated = [...disposicoes, { id: `disp-${Date.now()}`, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo }];
      }
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (secaoAtiva === 'tipos_falha') {
      const existeDuplicado = tiposFalha.some(t => t.nome.toLowerCase() === nomeTrim.toLowerCase() && t.id !== editingId);
      if (existeDuplicado) {
        setFormError('Já existe um tipo de falha cadastrado com este nome.');
        return;
      }
      let updated: NcAc2TipoFalhaItem[];
      if (editingId) {
        updated = tiposFalha.map(t => t.id === editingId ? { ...t, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo } : t);
      } else {
        updated = [...tiposFalha, { id: `tf-${Date.now()}`, nome: nomeTrim, descricao: formDescricao.trim() || undefined, ativo: formAtivo }];
      }
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Atualização de Cadastro',
      `Item "${nomeTrim}" salvo na seção ${secaoAtiva}`,
      `Salvo por ${currentUserName}.`,
      currentUserName
    );

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      
      {/* BARRA SUPERIOR: CONTROLE DE CADEADO E NAVEGAÇÃO DE CADASTROS (ITENS 12 e 13) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Abas dos 5 Cadastros */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs w-full md:w-auto">
          <button
            type="button"
            onClick={() => { setSecaoAtiva('setores'); setSearchTerm(''); }}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              secaoAtiva === 'setores'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Setores ({setores.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setSecaoAtiva('locais'); setSearchTerm(''); }}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              secaoAtiva === 'locais'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Locais ({locais.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setSecaoAtiva('origens'); setSearchTerm(''); }}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              secaoAtiva === 'origens'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Origens ({origens.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setSecaoAtiva('disposicoes'); setSearchTerm(''); }}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              secaoAtiva === 'disposicoes'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            <span>Disposições ({disposicoes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setSecaoAtiva('tipos_falha'); setSearchTerm(''); }}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
              secaoAtiva === 'tipos_falha'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Tipos de Falha ({tiposFalha.length})</span>
          </button>
        </div>

        {/* Controle com Cadeado (Item 13) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsBloqueado(prev => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer ${
              isBloqueado
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 animate-pulse'
            }`}
            title={isBloqueado ? "Cadastros protegidos. Clique para desbloquear e autorizar edições" : "Cadastros liberados para edição. Clique para bloquear novamente"}
          >
            {isBloqueado ? <Lock className="w-4 h-4 text-emerald-500" /> : <Unlock className="w-4 h-4 text-amber-500" />}
            <span>{isBloqueado ? 'Bloqueado (Somente Leitura)' : 'Desbloqueado (Edição Liberada)'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNewModal}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 text-white shadow-xs transition-all cursor-pointer ${
              isBloqueado ? 'bg-slate-400 cursor-not-allowed opacity-60' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
            title={isBloqueado ? "Desbloqueie o cadeado para adicionar novos cadastros" : "Adicionar novo item"}
          >
            <Plus className="w-4 h-4" />
            <span>Novo</span>
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS: PESQUISA E STATUS */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Pesquisa */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={`Buscar em ${secaoAtiva.replace('_', ' ')}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        {/* Filtro Status */}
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
            Todos ({itensFiltrados.length})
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
            Ativos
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
            Inativos
          </button>
        </div>
      </div>

      {/* TABELA DE REGISTROS DA SEÇÃO ATIVA */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto overscroll-contain">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950 text-white border-b border-slate-800 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 border-r border-slate-800">Nome / Identificação</th>
                {secaoAtiva === 'origens' && (
                  <th className="py-3 px-4 border-r border-slate-800 text-center w-28">Tipo</th>
                )}
                <th className="py-3 px-4 border-r border-slate-800">Descrição / Escopo</th>
                <th className="py-3 px-4 text-center border-r border-slate-800 w-28">Status</th>
                {secaoAtiva === 'setores' && (
                  <th className="py-3 px-4 text-center border-r border-slate-800 w-36">Ocorrências</th>
                )}
                <th className="py-3 px-4 text-center w-36">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {itensFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={secaoAtiva === 'setores' ? 5 : secaoAtiva === 'origens' ? 5 : 4} className="py-10 text-center text-slate-400 italic">
                    Nenhum registro encontrado nesta categoria com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                itensFiltrados.map((item: any) => {
                  const ncCount = secaoAtiva === 'setores' ? (ncCountPorSetor[item.nome] || 0) : 0;

                  return (
                    <tr 
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-800">
                        <div className="flex items-center space-x-2">
                          <div className={`w-2 h-2 rounded-full ${item.ativo ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                          <span>{item.nome}</span>
                        </div>
                      </td>

                      {secaoAtiva === 'origens' && (
                        <td className="py-3 px-4 text-center border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.tipo === 'Externo'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}>
                            {item.tipo || 'Interno'}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 max-w-xs">
                        {item.descricao || <span className="text-slate-400 italic">Sem descrição</span>}
                      </td>

                      <td className="py-3 px-4 text-center border-r border-slate-200 dark:border-slate-800">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          item.ativo
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}>
                          {item.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>

                      {secaoAtiva === 'setores' && (
                        <td className="py-3 px-4 text-center font-mono font-bold border-r border-slate-200 dark:border-slate-800">
                          <span className={`px-2 py-0.5 rounded-lg text-xs ${
                            ncCount > 0 
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800' 
                              : 'text-slate-400'
                          }`}>
                            {ncCount}
                          </span>
                        </td>
                      )}

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            disabled={isBloqueado}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isBloqueado 
                                ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed' 
                                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                            title={isBloqueado ? "Cadastros bloqueados" : "Editar item"}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(item)}
                            disabled={isBloqueado}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isBloqueado 
                                ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed' 
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                            }`}
                            title={isBloqueado ? "Cadastros bloqueados" : "Excluir cadastro"}
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAtivo(item)}
                            disabled={isBloqueado}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                              isBloqueado
                                ? 'text-slate-400 bg-slate-100 dark:bg-slate-800 cursor-not-allowed opacity-50'
                                : item.ativo
                                ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300'
                                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                            title={isBloqueado ? "Cadastros bloqueados" : item.ativo ? "Inativar" : "Ativar"}
                          >
                            {item.ativo ? 'Inativar' : 'Ativar'}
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

      {/* MODAL DE CRIAÇÃO / EDIÇÃO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingId ? 'Editar Cadastro' : 'Novo Cadastro'} — {secaoAtiva.replace('_', ' ').toUpperCase()}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nome / Identificação *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nome do item..."
                  value={formNome}
                  onChange={(e) => setFormNome(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {secaoAtiva === 'origens' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Origem *
                  </label>
                  <select
                    value={formSubtipo}
                    onChange={(e) => setFormSubtipo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Interno">Interno</option>
                    <option value="Externo">Externo</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição / Detalhes (Opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Descreva detalhes adicionais ou contexto de aplicação..."
                  value={formDescricao}
                  onChange={(e) => setFormDescricao(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="chk-cad-ativo"
                  checked={formAtivo}
                  onChange={(e) => setFormAtivo(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
                />
                <label htmlFor="chk-cad-ativo" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  Item Ativo (disponível para seleção nas ocorrências)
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
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    
      {/* MODAL DE EXCLUSÃO SEGURA / INATIVAÇÃO DE CADASTROS (ITENS 26 E 27) */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl shrink-0 ${deleteUsageCount > 0 ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400' : 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'}`}>
                {deleteUsageCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <Trash2 className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {deleteUsageCount > 0 ? 'Item em Uso Histórico' : 'Confirmar Exclusão Definitiva'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Categoria: <span className="capitalize font-semibold">{secaoAtiva.replace('_', ' ')}</span>
                </p>
              </div>
            </div>

            {deleteUsageCount > 0 ? (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  O cadastro <strong className="text-slate-900 dark:text-white">"{itemToDelete.nome}"</strong> está vinculado a <strong className="text-amber-600 dark:text-amber-400">{deleteUsageCount} ocorrência(s)</strong> de Não Conformidade ou Oportunidade de Melhoria.
                </p>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-amber-800 dark:text-amber-300 text-[11px]">
                  Para preservar a rastreabilidade e integridade dos registros históricos, a exclusão física está bloqueada. Recomendamos a <strong>Inativação</strong>: o item continuará visível nos relatórios passados, mas deixará de ser sugerido em novos cadastros.
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  Deseja realmente excluir definitivamente o item <strong className="text-slate-900 dark:text-white">"{itemToDelete.nome}"</strong>?
                </p>
                <p className="text-slate-400 text-[11px]">
                  Nenhum registro histórico depende deste item. Esta ação não poderá ser desfeita.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              {deleteUsageCount > 0 ? (
                <button
                  type="button"
                  onClick={handleInactivateInsteadOfDelete}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition cursor-pointer shadow-lg shadow-amber-600/20"
                >
                  Inativar Item
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmPermanentDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer shadow-lg shadow-rose-600/20"
                >
                  Excluir Definitivamente
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

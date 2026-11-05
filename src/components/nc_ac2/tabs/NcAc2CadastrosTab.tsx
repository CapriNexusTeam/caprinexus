// src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx
// Aba Oficial de Cadastros Centralizados da NC e Melhorias
// Padronizada integralmente no mesmo modelo visual, estrutural e funcional do Cadastro do Plano de Ação 5W2H
// Gerencia as 5 categorias: SETORES, LOCAIS, ORIGEM, DISPOSIÇÃO e TIPO DE FALHA

import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  MapPin,
  Compass,
  PackageCheck,
  Wrench,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Lock,
  Unlock,
  AlertTriangle,
  Search,
  Layers,
  CheckCircle2,
  AlertCircle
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

interface ColumnConfig {
  key: NcAc2CadastrosSecao;
  title: string;
  singular: string;
  icon: React.ElementType;
}

const COLUMNS_NCAC2: ColumnConfig[] = [
  {
    key: 'setores',
    title: 'SETORES',
    singular: 'Setor',
    icon: Building2
  },
  {
    key: 'locais',
    title: 'LOCAIS',
    singular: 'Local',
    icon: MapPin
  },
  {
    key: 'origens',
    title: 'ORIGEM',
    singular: 'Origem',
    icon: Compass
  },
  {
    key: 'disposicoes',
    title: 'DISPOSIÇÃO',
    singular: 'Disposição',
    icon: PackageCheck
  },
  {
    key: 'tipos_falha',
    title: 'TIPO DE FALHA',
    singular: 'Tipo de Falha',
    icon: Wrench
  }
];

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
  const currentUserName =
    currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';

  // Sincronização dos estados das 5 categorias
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

  // Estado de controle de visão: 'todas' para exibir todas as 5 colunas ou visualização focada em uma categoria
  const [activeViewFilter, setActiveViewFilter] = useState<'todas' | NcAc2CadastrosSecao>('todas');

  // Termo de busca opcional para pesquisa rápida nos cadastros
  const [searchTerm, setSearchTerm] = useState('');

  // Estado para itens desbloqueados (cadeado aberto individual idêntico ao modelo 5W2H)
  const [unlockedItems, setUnlockedItems] = useState<Set<string>>(new Set());

  const toggleLock = (itemKey: string) => {
    setUnlockedItems(prev => {
      const next = new Set(prev);
      if (next.has(itemKey)) {
        next.delete(itemKey);
      } else {
        next.add(itemKey);
      }
      return next;
    });
  };

  // Travar ou destravar todos os itens da categoria visível
  const handleToggleUnlockAll = () => {
    const allKeys: string[] = [];
    COLUMNS_NCAC2.forEach(col => {
      const list = getRawList(col.key);
      list.forEach(it => allKeys.push(`${col.key}-${it.id}`));
    });

    const isAllUnlocked = allKeys.length > 0 && allKeys.every(k => unlockedItems.has(k));
    if (isAllUnlocked) {
      setUnlockedItems(new Set());
    } else {
      setUnlockedItems(new Set(allKeys));
    }
  };

  // Estado para inclusão rápida por coluna no padrão do 5W2H (+ Adicionar {singular}...)
  const [newValues, setNewValues] = useState<Record<NcAc2CadastrosSecao, string>>({
    setores: '',
    locais: '',
    origens: '',
    disposicoes: '',
    tipos_falha: ''
  });

  // Estado para edição inline
  const [editingItem, setEditingItem] = useState<{
    category: NcAc2CadastrosSecao;
    id: string;
    value: string;
  } | null>(null);

  // Modal para exclusão segura / inativação preventiva de itens em uso histórico
  const [itemToDelete, setItemToDelete] = useState<{
    category: NcAc2CadastrosSecao;
    item: { id: string; nome: string; ativo?: boolean };
    usageCount: number;
  } | null>(null);

  // Retorna a lista bruta de uma categoria
  const getRawList = (key: NcAc2CadastrosSecao): Array<{ id: string; nome: string; ativo?: boolean; tipo?: string }> => {
    switch (key) {
      case 'setores':
        return setores;
      case 'locais':
        return locais;
      case 'origens':
        return origens;
      case 'disposicoes':
        return disposicoes;
      case 'tipos_falha':
        return tiposFalha;
      default:
        return [];
    }
  };

  // Contagem de referências históricas de um item para integridade referencial
  const countItemReferences = (item: { nome: string }, category: NcAc2CadastrosSecao): number => {
    if (!item || !item.nome) return 0;
    const nomeLower = item.nome.trim().toLowerCase();
    return records.filter(r => {
      if (category === 'setores') {
        return (
          (r.departamento && r.departamento.trim().toLowerCase() === nomeLower) ||
          (r.setorEmitente && r.setorEmitente.trim().toLowerCase() === nomeLower) ||
          (r.setorDestino && r.setorDestino.trim().toLowerCase() === nomeLower)
        );
      }
      if (category === 'locais') {
        return (
          (r.localOcorrido && r.localOcorrido.trim().toLowerCase() === nomeLower) ||
          (r.localEspecifico && r.localEspecifico.trim().toLowerCase() === nomeLower)
        );
      }
      if (category === 'origens') {
        return (
          (r.origem && r.origem.trim().toLowerCase() === nomeLower) ||
          (r.origemEmpresa && r.origemEmpresa.trim().toLowerCase() === nomeLower)
        );
      }
      if (category === 'disposicoes') {
        const rAny = r as any;
        return (
          (r.disposicao && r.disposicao.trim().toLowerCase() === nomeLower) ||
          (r.disposicaoDescricaoOutro && r.disposicaoDescricaoOutro.trim().toLowerCase() === nomeLower) ||
          (rAny.disposicaoDescricao && String(rAny.disposicaoDescricao).trim().toLowerCase() === nomeLower)
        );
      }
      if (category === 'tipos_falha') {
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

  // Listas ordenadas estritamente em ordem alfabética por padrão
  const sortedLists = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    const filterAndSort = <T extends { id: string; nome: string; ativo?: boolean }>(arr: T[]): T[] => {
      const filtered = term
        ? arr.filter(item => (item.nome || '').toLowerCase().includes(term))
        : arr;
      return [...filtered].sort((a, b) =>
        (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' })
      );
    };

    return {
      setores: filterAndSort(setores),
      locais: filterAndSort(locais),
      origens: filterAndSort(origens),
      disposicoes: filterAndSort(disposicoes),
      tipos_falha: filterAndSort(tiposFalha)
    };
  }, [setores, locais, origens, disposicoes, tiposFalha, searchTerm]);

  // Inclusão rápida de item no topo da coluna
  const handleAddSubmit = (category: NcAc2CadastrosSecao, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = (newValues[category] || '').trim();
    if (!val) return;

    const raw = getRawList(category);
    const duplicado = raw.some(it => it.nome.trim().toLowerCase() === val.toLowerCase());
    if (duplicado) {
      alert(`O item "${val}" já está cadastrado nesta categoria.`);
      return;
    }

    const agoraStr = new Date().toISOString();
    const ts = Date.now();

    if (category === 'setores') {
      const novo: NcAc2Setor = {
        id: `setor-${ts}`,
        nome: val,
        ativo: true,
        criadoEm: agoraStr.split('T')[0]
      };
      onSaveSetores([...setores, novo]);
    } else if (category === 'locais') {
      const novo: NcAc2Local = {
        id: `loc-${ts}`,
        nome: val,
        ativo: true
      };
      const updated = [...locais, novo];
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (category === 'origens') {
      const novo: NcAc2OrigemItem = {
        id: `orig-${ts}`,
        nome: val,
        tipo: 'Interno',
        ativo: true
      };
      const updated = [...origens, novo];
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
      onSaveOrigens?.(updated);
    } else if (category === 'disposicoes') {
      const novo: NcAc2DisposicaoItem = {
        id: `disp-${ts}`,
        nome: val,
        ativo: true
      };
      const updated = [...disposicoes, novo];
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (category === 'tipos_falha') {
      const novo: NcAc2TipoFalhaItem = {
        id: `tf-${ts}`,
        nome: val,
        ativo: true
      };
      const updated = [...tiposFalha, novo];
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Cadastro Realizado',
      `Novo item "${val}" cadastrado na categoria ${category.toUpperCase()}`,
      `Cadastrado por ${currentUserName}.`,
      currentUserName
    );

    setNewValues(prev => ({ ...prev, [category]: '' }));
  };

  // Iniciar edição inline
  const handleStartEdit = (category: NcAc2CadastrosSecao, item: { id: string; nome: string }) => {
    setEditingItem({
      category,
      id: item.id,
      value: item.nome
    });
  };

  // Salvar edição inline
  const handleSaveEdit = () => {
    if (!editingItem) return;
    const { category, id, value } = editingItem;
    const trimmed = value.trim();
    if (!trimmed) {
      setEditingItem(null);
      return;
    }

    const raw = getRawList(category);
    const duplicado = raw.some(
      it => it.id !== id && it.nome.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicado) {
      alert(`Já existe outro item com o nome "${trimmed}" nesta categoria.`);
      return;
    }

    const agoraStr = new Date().toISOString();

    if (category === 'setores') {
      const updated = setores.map(s =>
        s.id === id ? { ...s, nome: trimmed, atualizadoEm: agoraStr } : s
      );
      onSaveSetores(updated);
    } else if (category === 'locais') {
      const updated = locais.map(l =>
        l.id === id ? { ...l, nome: trimmed } : l
      );
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (category === 'origens') {
      const updated = origens.map(o =>
        o.id === id ? { ...o, nome: trimmed } : o
      );
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
      onSaveOrigens?.(updated);
    } else if (category === 'disposicoes') {
      const updated = disposicoes.map(d =>
        d.id === id ? { ...d, nome: trimmed } : d
      );
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (category === 'tipos_falha') {
      const updated = tiposFalha.map(t =>
        t.id === id ? { ...t, nome: trimmed } : t
      );
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Edição de Cadastro',
      `Item alterado para "${trimmed}" na categoria ${category.toUpperCase()}`,
      `Atualizado por ${currentUserName}.`,
      currentUserName
    );

    setEditingItem(null);
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
  };

  // Solicitar exclusão do item (com verificação de vínculos históricos)
  const handleRequestDelete = (
    category: NcAc2CadastrosSecao,
    item: { id: string; nome: string; ativo?: boolean }
  ) => {
    const usage = countItemReferences(item, category);
    if (usage > 0) {
      setItemToDelete({
        category,
        item,
        usageCount: usage
      });
      return;
    }

    if (window.confirm(`Excluir definitivamente o item "${item.nome}" da categoria ${category.toUpperCase()}?`)) {
      executePermanentDelete(category, item.id, item.nome);
    }
  };

  // Execução da exclusão definitiva (quando sem vínculos históricos)
  const executePermanentDelete = (category: NcAc2CadastrosSecao, id: string, nome: string) => {
    if (category === 'setores') {
      const updated = setores.filter(s => s.id !== id);
      onSaveSetores(updated);
    } else if (category === 'locais') {
      const updated = locais.filter(l => l.id !== id);
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (category === 'origens') {
      const updated = origens.filter(o => o.id !== id);
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
      onSaveOrigens?.(updated);
    } else if (category === 'disposicoes') {
      const updated = disposicoes.filter(d => d.id !== id);
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (category === 'tipos_falha') {
      const updated = tiposFalha.filter(t => t.id !== id);
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Exclusão de Cadastro',
      `Item "${nome}" excluído da categoria ${category.toUpperCase()}`,
      `Ação autorizada por ${currentUserName}.`,
      currentUserName
    );

    setItemToDelete(null);
  };

  // Inativação preventiva de item em uso histórico para proteção da integridade dos registros
  const handleInactivateItem = (
    category: NcAc2CadastrosSecao,
    id: string,
    nome: string,
    novoStatus: boolean
  ) => {
    const agoraStr = new Date().toISOString();

    if (category === 'setores') {
      const updated = setores.map(s =>
        s.id === id ? { ...s, ativo: novoStatus, atualizadoEm: agoraStr } : s
      );
      onSaveSetores(updated);
    } else if (category === 'locais') {
      const updated = locais.map(l =>
        l.id === id ? { ...l, ativo: novoStatus } : l
      );
      setLocais(updated);
      saveStoredNcAc2Locais(updated);
      onSaveLocais?.(updated);
    } else if (category === 'origens') {
      const updated = origens.map(o =>
        o.id === id ? { ...o, ativo: novoStatus } : o
      );
      setOrigens(updated);
      saveStoredNcAc2Origens(updated);
      onSaveOrigens?.(updated);
    } else if (category === 'disposicoes') {
      const updated = disposicoes.map(d =>
        d.id === id ? { ...d, ativo: novoStatus } : d
      );
      setDisposicoes(updated);
      saveStoredNcAc2Disposicoes(updated);
    } else if (category === 'tipos_falha') {
      const updated = tiposFalha.map(t =>
        t.id === id ? { ...t, ativo: novoStatus } : t
      );
      setTiposFalha(updated);
      saveStoredNcAc2TiposFalha(updated);
    }

    addNcAc2Log(
      'Alteração de Status de Cadastro',
      `Item "${nome}" (${category.toUpperCase()}) alterado para ${novoStatus ? 'Ativo' : 'Inativo'}`,
      `Atualização autorizada por ${currentUserName}.`,
      currentUserName
    );

    setItemToDelete(null);
  };

  // Colunas a renderizar conforme o filtro de visualização superior
  const visibleColumns = useMemo(() => {
    if (activeViewFilter === 'todas') {
      return COLUMNS_NCAC2;
    }
    return COLUMNS_NCAC2.filter(col => col.key === activeViewFilter);
  }, [activeViewFilter]);

  return (
    <div className="space-y-6">
      {/* BARRA SUPERIOR: SELETOR DE CATEGORIAS, BUSCA E DESTRAVAMENTO GLOBAL */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-3">
        {/* Seletor de Categorias / Abas compactas */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setActiveViewFilter('todas')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeViewFilter === 'todas'
                ? 'bg-[#1b5e91] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Todas as Categorias</span>
          </button>

          {COLUMNS_NCAC2.map(col => {
            const count = getRawList(col.key).length;
            const Icon = col.icon;
            const isActive = activeViewFilter === col.key;

            return (
              <button
                key={col.key}
                type="button"
                onClick={() => setActiveViewFilter(col.key)}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#1b5e91] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>
                  {col.title} ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Busca Rápida e Controle de Cadeados */}
        <div className="flex items-center gap-2 w-full lg:w-auto justify-end">
          <div className="relative flex-1 lg:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Filtrar por nome..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-1.5 focus:ring-indigo-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleUnlockAll}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 border ${
              unlockedItems.size > 0
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/60'
            }`}
            title={
              unlockedItems.size > 0
                ? 'Clique para travar todos os itens e proteger contra alterações acidentais'
                : 'Clique para destravar todos os itens e liberar edição rápida'
            }
          >
            {unlockedItems.size > 0 ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-amber-500" />
                <span>Bloquear Todos</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Destravar Todos</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* GRID DE COLUNAS: SETORES, LOCAIS, ORIGEM, DISPOSIÇÃO E TIPO DE FALHA */}
      {/* Modelo 100% idêntico ao do Plano de Ação 5W2H */}
      <div
        className={`grid gap-5 ${
          activeViewFilter !== 'todas'
            ? 'grid-cols-1 max-w-2xl mx-auto'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
        }`}
      >
        {visibleColumns.map(col => {
          const list = sortedLists[col.key] || [];
          const rawTotal = getRawList(col.key).length;
          const IconComponent = col.icon;

          return (
            <div
              key={col.key}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[560px]"
            >
              {/* Cabeçalho da Coluna (Azul Royal no padrão de layout homologado) */}
              <div className="bg-[#1b5e91] dark:bg-[#124268] text-white px-4 py-3.5 flex items-center justify-between border-b border-blue-900/30">
                <div className="flex items-center gap-2">
                  <IconComponent className="w-4 h-4 text-blue-200" />
                  <span className="font-extrabold text-sm tracking-wide text-white uppercase">
                    {col.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold bg-white/20 px-2.5 py-0.5 rounded-full text-white">
                    {rawTotal}
                  </span>
                </div>
              </div>

              {/* Input de Adicionar Novo Item (+ Maiszinho) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800">
                <form
                  onSubmit={(e) => handleAddSubmit(col.key, e)}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    placeholder={`+ Adicionar ${col.singular.toLowerCase()}...`}
                    value={newValues[col.key]}
                    onChange={(e) =>
                      setNewValues(prev => ({ ...prev, [col.key]: e.target.value }))
                    }
                    className="flex-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1.5 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!newValues[col.key]?.trim()}
                    className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold transition-colors cursor-pointer shrink-0"
                    title={`Adicionar ${col.singular}`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              </div>

              {/* Lista dos Itens Cadastrados em Ordem Alfabética (Item a Item) */}
              <div className="flex-1 overflow-y-auto max-h-[560px] divide-y divide-slate-100 dark:divide-slate-800/60 p-1">
                {list.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
                    {searchTerm ? 'Nenhum resultado para a busca' : 'Nenhum item cadastrado'}
                  </div>
                ) : (
                  list.map((item, originalIdx) => {
                    const itemKey = `${col.key}-${item.id}`;
                    const isUnlocked = unlockedItems.has(itemKey);
                    const isEditing =
                      editingItem?.category === col.key && editingItem?.id === item.id;
                    const isInativo = item.ativo === false;

                    return (
                      <div
                        key={item.id}
                        className={`group flex items-center justify-between px-3 py-2 text-xs transition-colors rounded-lg ${
                          isEditing
                            ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                        } ${isInativo ? 'opacity-60 bg-slate-50/50 dark:bg-slate-900/40' : ''}`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              autoFocus
                              value={editingItem.value}
                              onChange={(e) =>
                                setEditingItem(prev =>
                                  prev ? { ...prev, value: e.target.value } : null
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit();
                                if (e.key === 'Escape') handleCancelEdit();
                              }}
                              className="flex-1 text-xs bg-white dark:bg-slate-900 border border-indigo-400 dark:border-indigo-600 rounded px-2 py-1 text-slate-900 dark:text-white font-medium focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="p-1 text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors cursor-pointer"
                              title="Salvar alteração"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded transition-colors cursor-pointer"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 overflow-hidden pr-2 flex-1">
                              {/* Cadeado de Proteção (Travado por padrão para evitar alterações/exclusões acidentais) */}
                              <button
                                type="button"
                                onClick={() => toggleLock(itemKey)}
                                className={`p-1 rounded-md transition-all cursor-pointer shrink-0 ${
                                  isUnlocked
                                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/50 hover:bg-emerald-200'
                                    : 'text-amber-500 hover:text-amber-600 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-950/40'
                                }`}
                                title={
                                  isUnlocked
                                    ? 'Item desbloqueado para alteração ou exclusão. Clique para travar novamente.'
                                    : 'Item bloqueado contra alterações acidentais. Clique para destravar.'
                                }
                              >
                                {isUnlocked ? (
                                  <Unlock className="w-3.5 h-3.5 stroke-[2.2]" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 stroke-[2.2]" />
                                )}
                              </button>

                              <span className="text-[10px] font-mono text-slate-400 select-none w-4 text-right shrink-0">
                                {originalIdx + 1}.
                              </span>

                              <span
                                onDoubleClick={() => {
                                  if (isUnlocked) {
                                    handleStartEdit(col.key, item);
                                  }
                                }}
                                className={`truncate transition-colors flex items-center gap-1.5 ${
                                  isUnlocked
                                    ? 'cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 font-medium'
                                    : 'cursor-default text-slate-700 dark:text-slate-300'
                                } ${isInativo ? 'line-through text-slate-400 dark:text-slate-500' : ''}`}
                                title={
                                  isUnlocked
                                    ? 'Dê duplo clique para editar o nome do item'
                                    : 'Item bloqueado. Clique no cadeado para liberar edição ou exclusão.'
                                }
                              >
                                <span>{item.nome}</span>
                                {isInativo && (
                                  <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400 bg-amber-100/60 dark:bg-amber-950/40 px-1.5 py-0.2 rounded no-underline">
                                    Inativo
                                  </span>
                                )}
                              </span>
                            </div>

                            {/* Ações: Editar e Excluir protegidas pelo cadeado individual */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() => handleStartEdit(col.key, item)}
                                className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-20 disabled:hover:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
                                title={isUnlocked ? 'Editar item' : 'Desbloqueie o cadeado para editar'}
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>

                              <button
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() => handleRequestDelete(col.key, item)}
                                className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-20 disabled:hover:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
                                title={isUnlocked ? 'Excluir item' : 'Desbloqueie o cadeado para excluir'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Rodapé da Coluna */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 text-center font-mono">
                Total: {list.length} {list.length === 1 ? 'item' : 'itens'}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL DE EXCLUSÃO SEGURA / INATIVAÇÃO DE CADASTROS COM HISTÓRICO */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl shrink-0 bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Item com Registros Históricos
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Categoria: <span className="capitalize font-semibold">{itemToDelete.category}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                O item <strong className="text-slate-900 dark:text-white">"{itemToDelete.item.nome}"</strong> está vinculado a <strong className="text-amber-600 dark:text-amber-400">{itemToDelete.usageCount} ocorrência(s)</strong> já registradas no sistema.
              </p>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-amber-800 dark:text-amber-300 text-[11px]">
                Para manter a integridade dos relatórios e dossiês existentes, a exclusão física é desaconselhada. Recomendamos <strong>Inativar</strong>: o item deixará de aparecer em novas seleções, mas permanecerá preservado no histórico de ocorrências anteriores.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() =>
                  handleInactivateItem(
                    itemToDelete.category,
                    itemToDelete.item.id,
                    itemToDelete.item.nome,
                    false
                  )
                }
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition cursor-pointer shadow-lg shadow-amber-600/20"
              >
                Inativar Item
              </button>

              <button
                type="button"
                onClick={() =>
                  executePermanentDelete(
                    itemToDelete.category,
                    itemToDelete.item.id,
                    itemToDelete.item.nome
                  )
                }
                className="px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                title="Forçar exclusão física do item"
              >
                Excluir Mesmo Assim
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

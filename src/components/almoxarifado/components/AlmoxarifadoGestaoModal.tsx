// src/components/almoxarifado/components/AlmoxarifadoGestaoModal.tsx - Gestão Unificada de Cadastros e Parâmetros

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Settings, 
  Tags, 
  Building2, 
  MapPin, 
  ShieldAlert, 
  Plus, 
  Trash2, 
  Save, 
  CheckCircle2, 
  Ruler, 
  Sliders,
  Layers,
  Phone,
  Mail
} from 'lucide-react';
import { 
  AlmoxarifadoConfig, 
  AlmoxarifadoItem, 
  AlmoxarifadoCategoria, 
  AlmoxarifadoFornecedor, 
  AlmoxarifadoLocalizacao 
} from '../../../types/almoxarifadoTypes';
import { almoxarifadoService, normalizarCategoriasAlmoxarifado } from '../../../services/almoxarifadoService';
import { useNotify } from '../../../context/NotificationContext';

interface AlmoxarifadoGestaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AlmoxarifadoConfig;
  itens: AlmoxarifadoItem[];
  onRefresh: () => void;
}

type SubTabKey = 'categorias' | 'fornecedores' | 'locais' | 'parametros';

export const AlmoxarifadoGestaoModal: React.FC<AlmoxarifadoGestaoModalProps> = ({
  isOpen,
  onClose,
  config,
  itens,
  onRefresh,
}) => {
  const { notify } = useNotify();
  const [activeSubTab, setActiveSubTab] = useState<SubTabKey>('categorias');

  // Estados Categorias
  const [novaCatNome, setNovaCatNome] = useState('');
  const [novaCatPrefixo, setNovaCatPrefixo] = useState('');

  // Estados Fornecedores
  const [novoFornNome, setNovoFornNome] = useState('');
  const [novoFornCnpj, setNovoFornCnpj] = useState('');
  const [novoFornContato, setNovoFornContato] = useState('');
  const [novoFornEmail, setNovoFornEmail] = useState('');

  // Estados Localizações
  const [novoLocalNome, setNovoLocalNome] = useState('');
  const [novoLocalDesc, setNovoLocalDesc] = useState('');

  // Estados Parâmetros
  const [diasMargem, setDiasMargem] = useState(config.diasMargemSeguranca || 15);
  const [alertaEstoqueMinimo, setAlertaEstoqueMinimo] = useState(config.alertaEstoqueMinimo ?? true);
  const [bloquearSaldoNegativo, setBloquearSaldoNegativo] = useState(config.bloquearSaldoNegativo ?? true);
  const [exigirOsEmSaida, setExigirOsEmSaida] = useState(config.exigirOsEmSaida ?? true);
  const [unidades, setUnidades] = useState<string[]>(config.unidades || ['UN', 'KG', 'M', 'CX', 'PAR', 'LT', 'PCT', 'ROL', 'JOGO', 'BARRA']);
  const [novaUnidade, setNovaUnidade] = useState('');
  const [salvandoParametros, setSalvandoParametros] = useState(false);

  // Estado para Modal de Confirmação Homologado
  const [modalConfirm, setModalConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    onConfirm: () => {}
  });

  // Lista de categorias normalizada (garante compatibilidade total entre legadas e novas)
  const categoriasListaNormalizada = useMemo(() => {
    return normalizarCategoriasAlmoxarifado(config);
  }, [config]);

  // Contagens para feedback
  const contagemPorCategoria = useMemo(() => {
    const map: Record<string, number> = {};
    itens.forEach(it => {
      if (it.categoria) map[it.categoria] = (map[it.categoria] || 0) + 1;
    });
    return map;
  }, [itens]);

  const contagemPorLocalizacao = useMemo(() => {
    const map: Record<string, number> = {};
    itens.forEach(it => {
      if (it.localizacao) map[it.localizacao] = (map[it.localizacao] || 0) + 1;
    });
    return map;
  }, [itens]);

  if (!isOpen) return null;

  // --- Handlers Categorias ---
  const handleAddCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaCatNome.trim()) return;

    const prefixo = novaCatPrefixo.trim().toUpperCase() || novaCatNome.slice(0, 3).toUpperCase();
    const novaCat: AlmoxarifadoCategoria = {
      id: `cat_${Date.now()}`,
      nome: novaCatNome.trim(),
      prefixo
    };

    const categoriasAtuais = categoriasListaNormalizada;
    if (categoriasAtuais.some(c => c.nome.toLowerCase() === novaCat.nome.toLowerCase())) {
      notify.warning({ title: 'Atenção', message: 'Já existe uma categoria com este nome.' });
      return;
    }

    const novaLista = [...categoriasAtuais, novaCat];
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        categorias: novaLista.map(c => c.nome),
        categoriasLista: novaLista
      });
      setNovaCatNome('');
      setNovaCatPrefixo('');
      notify.success({ title: 'Categoria Adicionada', message: `Categoria "${novaCat.nome}" cadastrada.` });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Salvar', message: err?.message });
    }
  };

  const executarExclusaoCategoria = async (catNome: string) => {
    const novaLista = categoriasListaNormalizada.filter(c => c.nome.toLowerCase() !== catNome.toLowerCase());
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        categorias: novaLista.map(c => c.nome),
        categoriasLista: novaLista
      });
      notify.info({ title: 'Categoria Removida', message: `A categoria "${catNome}" foi excluída.` });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Remover', message: err?.message });
    } finally {
      setModalConfirm(prev => ({ ...prev, isOpen: false }));
    }
  };

  const handleRemoveCategoria = async (catNome: string) => {
    const qtdVinculada = contagemPorCategoria[catNome] || 0;
    if (qtdVinculada > 0) {
      setModalConfirm({
        isOpen: true,
        title: 'Remover Categoria Vinculada',
        description: `Existem ${qtdVinculada} ${qtdVinculada === 1 ? 'peça vinculada' : 'peças vinculadas'} à categoria "${catNome}". Tem certeza de que deseja remover esta categoria das configurações?`,
        confirmText: 'Sim, Remover Categoria',
        onConfirm: () => executarExclusaoCategoria(catNome)
      });
      return;
    }
    executarExclusaoCategoria(catNome);
  };

  // --- Handlers Fornecedores ---
  const handleAddFornecedor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoFornNome.trim()) return;

    const novoForn: AlmoxarifadoFornecedor = {
      id: `forn_${Date.now()}`,
      nome: novoFornNome.trim(),
      cnpj: novoFornCnpj.trim() || undefined,
      contato: novoFornContato.trim() || undefined,
      email: novoFornEmail.trim() || undefined,
      ativo: true
    };

    const fornecedoresAtuais = config.fornecedoresLista || [];
    const novaLista = [...fornecedoresAtuais, novoForn];
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        fornecedores: novaLista.map(f => f.nome),
        fornecedoresLista: novaLista
      });
      setNovoFornNome('');
      setNovoFornCnpj('');
      setNovoFornContato('');
      setNovoFornEmail('');
      notify.success({ title: 'Fornecedor Cadastrado', message: `"${novoForn.nome}" adicionado.` });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Salvar', message: err?.message });
    }
  };

  const handleRemoveFornecedor = async (id: string) => {
    const novaLista = (config.fornecedoresLista || []).filter(f => f.id !== id);
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        fornecedores: novaLista.map(f => f.nome),
        fornecedoresLista: novaLista
      });
      notify.info({ title: 'Fornecedor Removido', message: 'Fornecedor excluído com sucesso.' });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Remover', message: err?.message });
    }
  };

  // --- Handlers Locais ---
  const handleAddLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoLocalNome.trim()) return;

    const novoLoc: AlmoxarifadoLocalizacao = {
      id: `loc_${Date.now()}`,
      nome: novoLocalNome.trim(),
      descricao: novoLocalDesc.trim() || undefined
    };

    const locaisAtuais = config.localizacoesLista || [];
    const novaLista = [...locaisAtuais, novoLoc];
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        locais: novaLista.map(l => l.nome),
        localizacoesLista: novaLista
      });
      setNovoLocalNome('');
      setNovoLocalDesc('');
      notify.success({ title: 'Local Cadastrado', message: `Localização "${novoLoc.nome}" adicionada.` });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Salvar', message: err?.message });
    }
  };

  const executarExclusaoLocal = async (id: string, nome: string) => {
    const novaLista = (config.localizacoesLista || []).filter(l => l.id !== id);
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        locais: novaLista.map(l => l.nome),
        localizacoesLista: novaLista
      });
      notify.info({ title: 'Localização Removida', message: `Localização "${nome}" excluída.` });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Remover', message: err?.message });
    } finally {
      setModalConfirm(prev => ({ ...prev, isOpen: false }));
    }
  };

  const handleRemoveLocal = async (id: string, nome: string) => {
    const qtdVinculada = contagemPorLocalizacao[nome] || 0;
    if (qtdVinculada > 0) {
      setModalConfirm({
        isOpen: true,
        title: 'Remover Localização Vinculada',
        description: `Existem ${qtdVinculada} ${qtdVinculada === 1 ? 'peça cadastrada' : 'peças cadastradas'} nesta localização "${nome}". Tem certeza de que deseja remover esta localização?`,
        confirmText: 'Sim, Remover Localização',
        onConfirm: () => executarExclusaoLocal(id, nome)
      });
      return;
    }
    executarExclusaoLocal(id, nome);
  };

  // --- Handlers Parâmetros ---
  const handleAddUnidade = (e: React.FormEvent) => {
    e.preventDefault();
    const un = novaUnidade.trim().toUpperCase();
    if (!un) return;
    if (unidades.includes(un)) {
      notify.warning({ title: 'Atenção', message: 'Esta unidade já existe.' });
      return;
    }
    setUnidades([...unidades, un]);
    setNovaUnidade('');
  };

  const handleRemoveUnidade = (un: string) => {
    if (unidades.length <= 1) {
      notify.warning({ title: 'Atenção', message: 'Mantenha pelo menos uma unidade cadastrada.' });
      return;
    }
    setUnidades(unidades.filter(u => u !== un));
  };

  const handleSalvarParametros = async () => {
    setSalvandoParametros(true);
    try {
      await almoxarifadoService.salvarConfig({
        ...config,
        diasMargemSeguranca: Number(diasMargem),
        alertaEstoqueMinimo,
        bloquearSaldoNegativo,
        exigirOsEmSaida,
        unidades
      });
      notify.success({ title: 'Parâmetros Salvos', message: 'Regras do almoxarifado atualizadas no Firestore.' });
      onRefresh();
    } catch (err: any) {
      notify.error({ title: 'Erro ao Salvar', message: err?.message });
    } finally {
      setSalvandoParametros(false);
    }
  };

  const modalContent = (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-3 sm:p-6 overflow-y-auto"
    >
      <div 
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-reveal-down"
      >
        {/* Header Modal */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
              <Settings size={20} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Gestão de Apoio & Parâmetros
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastros auxiliares, fornecedores, locais físicos e regras de movimentação.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Sub-Abas Internas */}
        <div className="px-6 pt-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveSubTab('categorias')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'categorias'
                ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Tags size={15} />
            <span>Categorias ({config.categoriasLista?.length || config.categorias?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('fornecedores')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'fornecedores'
                ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Building2 size={15} />
            <span>Fornecedores ({config.fornecedoresLista?.length || config.fornecedores?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('locais')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'locais'
                ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MapPin size={15} />
            <span>Localizações ({config.localizacoesLista?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('parametros')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeSubTab === 'parametros'
                ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldAlert size={15} />
            <span>Políticas & Unidades</span>
          </button>
        </div>

        {/* Conteúdo da Sub-Aba */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* 1. Categorias */}
          {activeSubTab === 'categorias' && (
            <div className="space-y-4">
              <form onSubmit={handleAddCategoria} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Nome da Categoria
                  </label>
                  <input
                    type="text"
                    value={novaCatNome}
                    onChange={(e) => setNovaCatNome(e.target.value)}
                    placeholder="Ex: Correias & Polias"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>

                <div className="w-full sm:w-32">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Prefixo Código
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={novaCatPrefixo}
                    onChange={(e) => setNovaCatPrefixo(e.target.value.toUpperCase())}
                    placeholder="Ex: COR"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white uppercase focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                >
                  <Plus size={15} />
                  <span>Adicionar</span>
                </button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {categoriasListaNormalizada.map(cat => {
                  const qtd = contagemPorCategoria[cat.nome] || 0;
                  return (
                    <div key={cat.id || cat.nome} className="p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400">
                          {cat.prefixo || 'GEN'}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{cat.nome}</div>
                          <div className="text-[11px] text-slate-400">{qtd} peças associadas</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveCategoria(cat.nome)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        title="Remover Categoria"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Fornecedores */}
          {activeSubTab === 'fornecedores' && (
            <div className="space-y-4">
              <form onSubmit={handleAddFornecedor} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      Razão Social / Nome Fantasia
                    </label>
                    <input
                      type="text"
                      value={novoFornNome}
                      onChange={(e) => setNovoFornNome(e.target.value)}
                      placeholder="Ex: Comercial Rolamentos Ltda"
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      CNPJ (Opcional)
                    </label>
                    <input
                      type="text"
                      value={novoFornCnpj}
                      onChange={(e) => setNovoFornCnpj(e.target.value)}
                      placeholder="00.000.000/0001-00"
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      Contato / Representante
                    </label>
                    <input
                      type="text"
                      value={novoFornContato}
                      onChange={(e) => setNovoFornContato(e.target.value)}
                      placeholder="Ex: Roberto (Vendedor)"
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      E-mail para Pedidos
                    </label>
                    <input
                      type="email"
                      value={novoFornEmail}
                      onChange={(e) => setNovoFornEmail(e.target.value)}
                      placeholder="vendas@fornecedor.com.br"
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Cadastrar Fornecedor</span>
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {(config.fornecedoresLista || []).map(f => (
                  <div key={f.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{f.nome}</div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                        {f.cnpj && <span>CNPJ: {f.cnpj}</span>}
                        {f.contato && <span>Contato: {f.contato}</span>}
                        {f.email && <span>E-mail: {f.email}</span>}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveFornecedor(f.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      title="Remover Fornecedor"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Localizações */}
          {activeSubTab === 'locais' && (
            <div className="space-y-4">
              <form onSubmit={handleAddLocal} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Identificação da Localização
                  </label>
                  <input
                    type="text"
                    value={novoLocalNome}
                    onChange={(e) => setNovoLocalNome(e.target.value)}
                    placeholder="Ex: Prateleira B-04 / Gaveta 2"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>

                <div className="flex-1 w-full">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Descrição / Setor
                  </label>
                  <input
                    type="text"
                    value={novoLocalDesc}
                    onChange={(e) => setNovoLocalDesc(e.target.value)}
                    placeholder="Ex: Setor de Rolamentos Pesados"
                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                >
                  <Plus size={15} />
                  <span>Adicionar</span>
                </button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {(config.localizacoesLista || []).map(loc => {
                  const qtd = contagemPorLocalizacao[loc.nome] || 0;
                  return (
                    <div key={loc.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <div className="flex items-center gap-2.5">
                        <MapPin size={15} className="text-rose-500 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{loc.nome}</div>
                          <div className="text-[11px] text-slate-400">
                            {loc.descricao ? `${loc.descricao} • ` : ''}{qtd} peças estocadas
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveLocal(loc.id, loc.nome)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        title="Remover Localização"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Parâmetros e Unidades */}
          {activeSubTab === 'parametros' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <ShieldAlert size={15} className="text-amber-500" />
                  Políticas Operacionais
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start gap-3 cursor-pointer hover:border-slate-300">
                    <input
                      type="checkbox"
                      checked={bloquearSaldoNegativo}
                      onChange={(e) => setBloquearSaldoNegativo(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Bloquear Saldo Negativo</span>
                      <p className="text-[10px] text-slate-500">Impede saídas que excedam o saldo físico atual.</p>
                    </div>
                  </label>

                  <label className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start gap-3 cursor-pointer hover:border-slate-300">
                    <input
                      type="checkbox"
                      checked={exigirOsEmSaida}
                      onChange={(e) => setExigirOsEmSaida(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Exigir O.S em Baixas</span>
                      <p className="text-[10px] text-slate-500">Garante que toda peça consumida seja rastreada a uma O.S.</p>
                    </div>
                  </label>

                  <label className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start gap-3 cursor-pointer hover:border-slate-300">
                    <input
                      type="checkbox"
                      checked={alertaEstoqueMinimo}
                      onChange={(e) => setAlertaEstoqueMinimo(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Alertas de Estoque Mínimo</span>
                      <p className="text-[10px] text-slate-500">Destaca peças em amarelo/vermelho ao atingir limiar crítico.</p>
                    </div>
                  </label>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1">
                      Margem de Segurança (Dias)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={diasMargem}
                      onChange={(e) => setDiasMargem(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Unidades de Medida */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <Ruler size={15} className="text-indigo-500" />
                  Unidades de Medida Homologadas
                </h4>

                <form onSubmit={handleAddUnidade} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={novaUnidade}
                    onChange={(e) => setNovaUnidade(e.target.value.toUpperCase())}
                    placeholder="Ex: RESMA, FD, TAMBOR"
                    className="w-44 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold uppercase text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    + Adicionar
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-1">
                  {unidades.map(u => (
                    <span 
                      key={u}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                    >
                      {u}
                      <button
                        type="button"
                        onClick={() => handleRemoveUnidade(u)}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={handleSalvarParametros}
                  disabled={salvandoParametros}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save size={16} />
                  <span>{salvandoParametros ? 'Salvando...' : 'Salvar Regras no Firestore'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Confirmação Homologado com Backdrop Blur */}
      {modalConfirm.isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50">
                <ShieldAlert size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {modalConfirm.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ação com impacto em registros vinculados
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {modalConfirm.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalConfirm(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={modalConfirm.onConfirm}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                {modalConfirm.confirmText || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

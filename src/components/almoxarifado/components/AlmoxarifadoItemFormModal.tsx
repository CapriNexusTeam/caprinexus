// src/components/almoxarifado/components/AlmoxarifadoItemFormModal.tsx - Cadastro e Edição de Peças com Entrada Imediata e Portal

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Package, 
  Save, 
  MapPin, 
  DollarSign, 
  Sparkles,
  Lock,
  AlertCircle,
  ArrowDownLeft,
  Wrench,
  ShieldCheck
} from 'lucide-react';
import { AlmoxarifadoItem, AlmoxarifadoConfig, AlmoxarifadoArea } from '../../../types/almoxarifadoTypes';
import { almoxarifadoService, getPrefixoPorCategoria } from '../../../services/almoxarifadoService';
import { useNotify } from '../../../context/NotificationContext';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { AssetRecord } from '../../inventarioPatrimonial/types';

interface AlmoxarifadoItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: AlmoxarifadoItem | null;
  config: AlmoxarifadoConfig;
  area?: AlmoxarifadoArea;
  userEmail?: string;
  onSuccess?: (item: AlmoxarifadoItem) => void;
}

export const AlmoxarifadoItemFormModal: React.FC<AlmoxarifadoItemFormModalProps> = ({
  isOpen,
  onClose,
  itemToEdit = null,
  config,
  area = 'armazem',
  userEmail = 'Operador',
  onSuccess,
}) => {
  const { notify } = useNotify();
  const getCatNome = (c: any) => (typeof c === 'string' ? c : c?.nome || 'Geral');

  const [codigo, setCodigo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState(getCatNome(config.categorias?.[0]) || 'Peças & Mecânica');
  const [unidade, setUnidade] = useState(config.unidades?.[0] || 'UN');
  const [estoqueMinimo, setEstoqueMinimo] = useState<number | ''>(10);
  const [estoqueMaximo, setEstoqueMaximo] = useState<number | ''>('');
  const [localizacao, setLocalizacao] = useState('');
  const [fornecedorPadrao, setFornecedorPadrao] = useState('');
  const [custoUnitario, setCustoUnitario] = useState<number | ''>('');
  const [observacoes, setObservacoes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estados de Rastreabilidade, NR-6 e Validade
  const [caNumero, setCaNumero] = useState('');
  const [caValidade, setCaValidade] = useState('');
  const [lote, setLote] = useState('');
  const [dataValidade, setDataValidade] = useState('');

  // Estados de Lista Técnica de Materiais (BOM)
  const [equipamentosCompativeis, setEquipamentosCompativeis] = useState<string[]>([]);
  const [selectedEquipToAdd, setSelectedEquipToAdd] = useState('');
  const { data: ativosDb } = useFirestoreCollection<AssetRecord>('patrimonio_ativos');

  // Estados de Entrada Imediata no Cadastro
  const [jaDarEntrada, setJaDarEntrada] = useState(false);
  const [quantidadeEntradaInicial, setQuantidadeEntradaInicial] = useState<number | ''>('');
  const [motivoEntradaInicial, setMotivoEntradaInicial] = useState('Saldo de Implantação / Cadastro Inicial');

  // Estados de Validação e Feedback
  const [touchedSubmit, setTouchedSubmit] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [showErrorModal, setShowErrorModal] = useState(false);

  // Recálculo dinâmico do código sequencial ao alterar categoria (apenas em cadastro de novo item)
  const handleCategoriaChange = (novaCategoria: string) => {
    setCategoria(novaCategoria);
    if (!itemToEdit) {
      const prefixo = getPrefixoPorCategoria(novaCategoria, config.categorias);
      const novoCodigo = almoxarifadoService.getNextCodigoItem(prefixo, area);
      setCodigo(novoCodigo);
    }
  };

  useEffect(() => {
    setTouchedSubmit(false);
    setValidationErrors([]);
    setShowErrorModal(false);

    if (itemToEdit) {
      setCodigo(itemToEdit.codigo);
      setDescricao(itemToEdit.descricao);
      setCategoria(itemToEdit.categoria);
      setUnidade(itemToEdit.unidade);
      setEstoqueMinimo(itemToEdit.estoqueMinimo);
      setEstoqueMaximo((itemToEdit.estoqueMaximo !== undefined && itemToEdit.estoqueMaximo !== null) ? itemToEdit.estoqueMaximo : '');
      setLocalizacao(itemToEdit.localizacao || '');
      setFornecedorPadrao(itemToEdit.fornecedorPadrao || '');
      setCustoUnitario(itemToEdit.custoUnitario !== undefined && itemToEdit.custoUnitario !== null ? itemToEdit.custoUnitario : '');
      setObservacoes(itemToEdit.observacoes || '');
      setCaNumero(itemToEdit.caNumero || itemToEdit.ca || '');
      setCaValidade(itemToEdit.caValidade || '');
      setLote(itemToEdit.lote || '');
      setDataValidade(itemToEdit.dataValidade || itemToEdit.validade || '');
      setEquipamentosCompativeis(itemToEdit.equipamentosCompativeis || []);
      setSelectedEquipToAdd('');
      setJaDarEntrada(false);
      setQuantidadeEntradaInicial('');
      setMotivoEntradaInicial('Saldo de Implantação / Cadastro Inicial');
    } else {
      // Gera automaticamente o código dinâmico baseado no prefixo da categoria inicial e área
      const initialCat = getCatNome(config.categorias?.[0]) || 'Peças & Mecânica';
      setCategoria(initialCat);
      const prefixo = getPrefixoPorCategoria(initialCat, config.categorias);
      const autoCode = almoxarifadoService.getNextCodigoItem(prefixo, area);
      setCodigo(autoCode);
      setDescricao('');
      setUnidade(config.unidades?.[0] || 'UN');
      setEstoqueMinimo(10);
      setEstoqueMaximo('');
      setLocalizacao(area === 'embalagem' ? 'Almoxarifado Embalagem' : area === 'administrativo' ? 'Almoxarifado Administrativo' : 'Almoxarifado Geral');
      setFornecedorPadrao('');
      setCustoUnitario('');
      setObservacoes('');
      setCaNumero('');
      setCaValidade('');
      setLote('');
      setDataValidade('');
      setEquipamentosCompativeis([]);
      setSelectedEquipToAdd('');
      setJaDarEntrada(false);
      setQuantidadeEntradaInicial('');
      setMotivoEntradaInicial('Saldo de Implantação / Cadastro Inicial');
    }
  }, [itemToEdit, config, isOpen, area]);

  // Análise histórica inteligente para itens existentes
  const analiseItem = useMemo(() => {
    if (!itemToEdit) return null;
    try {
      return almoxarifadoService.analisarConsumoItem(itemToEdit.id);
    } catch (_) {
      return null;
    }
  }, [itemToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validação estrita dos campos obrigatórios
    const errors: string[] = [];
    if (!codigo.trim()) {
      errors.push('Código do Item');
    }
    if (!descricao.trim()) {
      errors.push('Descrição Completa da Peça / Insumo');
    }
    if (estoqueMinimo === '' || Number(estoqueMinimo) < 0) {
      errors.push('Estoque Mínimo (obrigatório, maior ou igual a 0)');
    }
    if (custoUnitario === '' || Number(custoUnitario) < 0) {
      errors.push('Valor Unitário R$ (obrigatório, maior ou igual a 0)');
    }
    if (!itemToEdit && jaDarEntrada && (quantidadeEntradaInicial === '' || Number(quantidadeEntradaInicial) <= 0)) {
      errors.push('Quantidade Inicial da Entrada (deve ser maior que zero)');
    }

    if (errors.length > 0) {
      setTouchedSubmit(true);
      setValidationErrors(errors);
      setShowErrorModal(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const custoNum = Number(custoUnitario) || 0;
      const qtdInicialNum = (!itemToEdit && jaDarEntrada) ? (Number(quantidadeEntradaInicial) || 0) : 0;

      // Cria ou atualiza o item com valores sanitizados (sem undefined para o Firestore)
      const saved = await almoxarifadoService.saveItem({
        id: itemToEdit?.id,
        area: itemToEdit?.area || area,
        codigo: codigo.trim().toUpperCase(),
        descricao: descricao.trim(),
        categoria,
        unidade,
        estoqueAtual: itemToEdit ? itemToEdit.estoqueAtual : 0, // se houver entrada, registrarMovimentacao atualizará para o saldo correto
        estoqueMinimo: Number(estoqueMinimo) || 0,
        estoqueMaximo: (estoqueMaximo !== '' && estoqueMaximo !== null) ? Number(estoqueMaximo) : null,
        localizacao: localizacao.trim() || (area === 'embalagem' ? 'Almoxarifado Embalagem' : area === 'administrativo' ? 'Almoxarifado Administrativo' : 'Almoxarifado Geral'),
        fornecedorPadrao: fornecedorPadrao.trim() || null,
        custoUnitario: itemToEdit ? (custoUnitario !== '' ? Number(custoUnitario) : itemToEdit.custoUnitario) : custoNum,
        custoMedio: itemToEdit ? itemToEdit.custoMedio : custoNum,
        caNumero: caNumero.trim() || null,
        caValidade: caValidade.trim() || null,
        lote: lote.trim() || null,
        dataValidade: dataValidade.trim() || null,
        equipamentosCompativeis: area === 'armazem' ? equipamentosCompativeis : [],
        observacoes: observacoes.trim() || null,
        atualizadoPor: userEmail,
      }, area);

      // Se marcou para registrar entrada inicial, cria a movimentação oficial com histórico
      if (!itemToEdit && jaDarEntrada && qtdInicialNum > 0) {
        await almoxarifadoService.registrarMovimentacao({
          itemId: saved.id,
          codigo: saved.codigo,
          tipo: 'ENTRADA',
          quantidade: qtdInicialNum,
          custoUnitario: custoNum,
          usuario: userEmail,
          fornecedor: fornecedorPadrao.trim() || 'Estoque Inicial',
          motivo: motivoEntradaInicial.trim() || 'Entrada Inicial de Cadastro',
        });
      }

      notify.success({
        title: itemToEdit ? 'Item Atualizado' : 'Item Cadastrado',
        message: `${saved.codigo} - ${saved.descricao} salvo com sucesso no Almoxarifado${jaDarEntrada ? ` (+${qtdInicialNum} ${unidade} de entrada registrada)` : ''}.`
      });

      if (onSuccess) onSuccess(saved);
      onClose();
    } catch (err: any) {
      console.error('[AlmoxarifadoItemFormModal] Erro:', err);
      notify.error({ title: 'Falha ao Salvar', message: err?.message || 'Erro ao persistir item.' });
    } finally {
      setIsSubmitting(false);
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
        className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-reveal-down my-auto"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
              <Package size={20} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {itemToEdit ? 'Editar Peça / Material' : 'Novo Item no Almoxarifado'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastro de peças com código sequencial automático por categoria.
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

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Código Sequencial Automático Dinâmico e Unidade */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Código do Item <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <Lock size={11} />
                  <span>Dinâmico por Categoria</span>
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={codigo}
                  readOnly
                  placeholder="Ex: PEC-001"
                  className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-black text-slate-900 dark:text-white uppercase cursor-not-allowed select-none shadow-inner"
                  title="Código recalculado automaticamente ao selecionar a Categoria"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Unidade de Medida <span className="text-rose-500">*</span>
              </label>
              <select
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 cursor-pointer"
                required
              >
                {(config.unidades || ['UN', 'CX', 'KG', 'L', 'M', 'PAR', 'ROLO', 'KIT']).map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Descrição Completa */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Descrição Completa da Peça / Insumo <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Rolamento Blindado 6208 2RS DDU NSK"
              className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 transition-colors ${
                touchedSubmit && !descricao.trim()
                  ? 'border-rose-500 ring-2 ring-rose-500/30 bg-rose-50/10'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
              required
            />
            {touchedSubmit && !descricao.trim() && (
              <p className="text-[11px] text-rose-500 font-semibold mt-1">Campo obrigatório.</p>
            )}
          </div>

          {/* Categoria (com recálculo do código onChange) e Localização Física */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Categoria <span className="text-rose-500">*</span>
              </label>
              <select
                value={categoria}
                onChange={(e) => handleCategoriaChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-rose-500 cursor-pointer"
              >
                {(config.categorias || []).map(c => {
                  const nome = getCatNome(c);
                  return <option key={nome} value={nome}>{nome}</option>;
                })}
              </select>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Define o prefixo do código (EPI-, PEC-, INS-, etc.)
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                <MapPin size={12} className="text-rose-500" />
                <span>Localização Física</span>
              </label>
              <input
                type="text"
                list="sugestoes-locais"
                value={localizacao}
                onChange={(e) => setLocalizacao(e.target.value)}
                placeholder="Ex: Prateleira B-02, Gaveta 4"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
              />
              <datalist id="sugestoes-locais">
                {(config.localizacoesLista || []).map(l => (
                  <option key={l.id} value={l.nome} />
                ))}
                {(config.locais || []).map(l => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Estoques Mínimo (Obrigatório) e Máximo (Opcional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Estoque Mínimo <span className="text-rose-500">*</span>
                </label>
                {analiseItem?.temHistoricoSuficiente && analiseItem.estoqueMinimoSugerido !== null && (
                  <button
                    type="button"
                    onClick={() => setEstoqueMinimo(analiseItem.estoqueMinimoSugerido!)}
                    className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                    title="Preencher com sugestão calculada pelo histórico de consumo"
                  >
                    <Sparkles size={11} />
                    <span>Usar Sugestão ({analiseItem.estoqueMinimoSugerido})</span>
                  </button>
                )}
              </div>
              <input
                type="number"
                min="0"
                value={estoqueMinimo}
                onChange={(e) => setEstoqueMinimo(e.target.value === '' ? '' : Number(e.target.value))}
                className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 transition-colors ${
                  touchedSubmit && (estoqueMinimo === '' || Number(estoqueMinimo) < 0)
                    ? 'border-rose-500 ring-2 ring-rose-500/30 bg-rose-50/10'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Alerta gerado quando saldo atingir este valor</span>
              {touchedSubmit && (estoqueMinimo === '' || Number(estoqueMinimo) < 0) && (
                <p className="text-[11px] text-rose-500 font-semibold mt-1">Informe o estoque mínimo.</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Estoque Máximo <span className="text-slate-400 font-normal text-[10px]">(Opcional)</span>
              </label>
              <input
                type="number"
                min="0"
                value={estoqueMaximo}
                onChange={(e) => setEstoqueMaximo(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="Ex: 50"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Limite superior de armazenamento</span>
            </div>
          </div>

          {/* Opção de Entrada Imediata no Cadastro (Apenas para novos itens) */}
          {!itemToEdit && (
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={jaDarEntrada}
                  onChange={(e) => {
                    setJaDarEntrada(e.target.checked);
                    if (e.target.checked && (!quantidadeEntradaInicial || Number(quantidadeEntradaInicial) <= 0)) {
                      setQuantidadeEntradaInicial(1);
                    }
                  }}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-600 cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <span>Já registrar entrada inicial deste item</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-black uppercase">
                    Entrada Imediata
                  </span>
                </span>
              </label>

              {jaDarEntrada && (
                <div className="pt-2 border-t border-emerald-200/50 dark:border-emerald-900/40 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-reveal-down">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1">
                      Quantidade Inicial <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={quantidadeEntradaInicial}
                      onChange={(e) => setQuantidadeEntradaInicial(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Ex: 10"
                      className={`w-full px-3.5 py-2 bg-white dark:bg-slate-900 border rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 ${
                        touchedSubmit && (!quantidadeEntradaInicial || Number(quantidadeEntradaInicial) <= 0)
                          ? 'border-rose-500 ring-2 ring-rose-500/30'
                          : 'border-emerald-300 dark:border-emerald-800'
                      }`}
                      required={jaDarEntrada}
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">Saldo físico inicial no Almoxarifado</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Motivo / Nota Fiscal <span className="text-slate-400 font-normal text-[10px]">(Opcional)</span>
                    </label>
                    <input
                      type="text"
                      value={motivoEntradaInicial}
                      onChange={(e) => setMotivoEntradaInicial(e.target.value)}
                      placeholder="Ex: Saldo de implantação / NF 1234"
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">Identificação para o extrato de movimentações</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Custo Unitário (Obrigatório) e Fornecedor Padrão */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Valor Unitário (R$) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 block">
                Preço de custo unitário padrão (Ex: R$ 2,50)
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={custoUnitario}
                onChange={(e) => setCustoUnitario(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="0.00"
                className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 transition-colors ${
                  touchedSubmit && (custoUnitario === '' || Number(custoUnitario) < 0)
                    ? 'border-rose-500 ring-2 ring-rose-500/30 bg-rose-50/10'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
                required
              />
              {touchedSubmit && (custoUnitario === '' || Number(custoUnitario) < 0) && (
                <p className="text-[11px] text-rose-500 font-semibold mt-1">Informe o valor unitário.</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fornecedor Padrão <span className="text-slate-400 font-normal text-[10px]">(Opcional)</span>
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 block">
                Origem usual de compras para reposição
              </span>
              <input
                type="text"
                list="sugestoes-fornecedores"
                value={fornecedorPadrao}
                onChange={(e) => setFornecedorPadrao(e.target.value)}
                placeholder="Ex: TecnoPeças Ltda"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          {/* Exibição informativa quando em edição */}
          {itemToEdit && (
            <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/40 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <DollarSign size={20} />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-rose-600 dark:text-rose-400 block">
                    Valor Total do Saldo Físico Atual
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    {itemToEdit.estoqueAtual} {itemToEdit.unidade} × R$ {(Number(custoUnitario) || 0).toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-lg font-black text-rose-600 dark:text-rose-400 font-mono block">
                  R$ {(itemToEdit.estoqueAtual * (Number(custoUnitario) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] font-bold text-slate-400">ESTOQUE FÍSICO × VALOR</span>
              </div>
            </div>
          )}

          {/* Lista Técnica de Equipamentos Compatíveis (BOM - Bill of Materials) - SOMENTE ALMOXARIFADO DO ARMAZÉM */}
          {area === 'armazem' && (
          <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                <Wrench size={14} className="text-blue-600 dark:text-blue-400" />
                <span>Equipamentos / Máquinas Compatíveis (BOM)</span>
              </label>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold bg-blue-100 dark:bg-blue-900/50 px-2 py-0.5 rounded-full">
                {equipamentosCompativeis.length} {equipamentosCompativeis.length === 1 ? 'máquina' : 'máquinas'}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Vincule os equipamentos onde esta peça é utilizada para sugestão automática durante as Ordens de Serviço.
            </p>

            {/* Seletor de Ativos do Inventário */}
            <div className="flex gap-2">
              <select
                value={selectedEquipToAdd}
                onChange={(e) => setSelectedEquipToAdd(e.target.value)}
                className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Selecione um equipamento do inventário...</option>
                {(ativosDb || [])
                  .filter(a => {
                    const tagLabel = a.tag ? `${a.tag} - ${a.description}` : a.description;
                    return !equipamentosCompativeis.includes(tagLabel) && !equipamentosCompativeis.includes(a.tag);
                  })
                  .map(a => (
                    <option key={a.id || a.tag} value={a.tag ? `${a.tag} - ${a.description}` : a.description}>
                      {a.tag ? `[${a.tag}] ` : ''}{a.description} {a.room ? `(${a.room})` : ''}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                disabled={!selectedEquipToAdd}
                onClick={() => {
                  if (!selectedEquipToAdd) return;
                  if (!equipamentosCompativeis.includes(selectedEquipToAdd)) {
                    setEquipamentosCompativeis(prev => [...prev, selectedEquipToAdd]);
                  }
                  setSelectedEquipToAdd('');
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0"
              >
                + Vincular
              </button>
            </div>

            {/* Chips de Equipamentos Vinculados */}
            {equipamentosCompativeis.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {equipamentosCompativeis.map(eq => (
                  <span
                    key={eq}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-xs"
                  >
                    <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">⚙️</span>
                    <span>{eq}</span>
                    <button
                      type="button"
                      onClick={() => setEquipamentosCompativeis(prev => prev.filter(item => item !== eq))}
                      className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                      title="Remover vínculo"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 italic">
                Nenhum equipamento vinculado à lista técnica desta peça ainda.
              </div>
            )}
          </div>
          )}

          {/* Validade, Lote & Certificado de Aprovação (NR-6) */}
          <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-amber-600 dark:text-amber-400" />
                <span>Rastreabilidade, Lote & Certificação NR-6</span>
              </label>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-100 dark:bg-amber-900/50 px-2 py-0.5 rounded-full">
                Opcional / Normativo
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Controle de C.A para EPIs (NR-6) e controle de lote/data de expiração para químicos, lubrificantes e consumíveis com prazo de validade.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nº do C.A (Certificado de Aprovação)
                </label>
                <input
                  type="text"
                  value={caNumero}
                  onChange={(e) => setCaNumero(e.target.value)}
                  placeholder="Ex: 34152 (para EPIs)"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">Exigido pela NR-6 para fornecimento de EPIs</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Validade do C.A
                </label>
                <input
                  type="date"
                  value={caValidade}
                  onChange={(e) => setCaValidade(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">Alerta proativo de renovação quando próximo</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Lote do Material / Recebimento
                </label>
                <input
                  type="text"
                  value={lote}
                  onChange={(e) => setLote(e.target.value)}
                  placeholder="Ex: LOT-2026/A"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">Rastreabilidade de tintas, óleos, graxas e colas</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Validade do Material
                </label>
                <input
                  type="date"
                  value={dataValidade}
                  onChange={(e) => setDataValidade(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">Evita uso de produto vencido ou degradado</span>
              </div>
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Observações Adicionais <span className="text-slate-400 font-normal text-[10px]">(Opcional)</span>
            </label>
            <textarea
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Especificações técnicas, aplicação recomendada, máquinas compatíveis..."
              rows={2}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 resize-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-black flex items-center gap-2 shadow-lg shadow-rose-600/20 transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{isSubmitting ? 'Salvando...' : itemToEdit ? 'Salvar Alterações' : 'Cadastrar Peça'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* POPUP / MODAL DE VALIDAÇÃO DE CAMPOS PENDENTES */}
      {showErrorModal && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setShowErrorModal(false); }}
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fade-in"
        >
          <div className="bg-white dark:bg-slate-900 max-w-md w-full rounded-3xl p-6 border border-rose-200 dark:border-rose-900/60 shadow-2xl space-y-4 animate-reveal-down">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                <AlertCircle size={24} />
              </div>
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white">Campos Obrigatórios Pendentes</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">Preencha os seguintes dados para continuar o cadastro:</p>
              </div>
            </div>

            <div className="bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/50 rounded-2xl p-4">
              <ul className="space-y-1.5 text-xs text-rose-700 dark:text-rose-300 font-bold">
                {validationErrors.map((field, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    <span>{field}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setShowErrorModal(false)}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/20 cursor-pointer"
            >
              Compreendi, vou preencher
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

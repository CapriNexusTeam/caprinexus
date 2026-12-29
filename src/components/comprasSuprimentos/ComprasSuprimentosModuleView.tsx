import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  Package,
  Tag,
  Building2,
  Users,
  Sliders,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pencil,
  Power,
  X,
  Check,
  Loader2,
  Scale,
  Home,
  ClipboardList,
  ShieldCheck,
  Layers,
  ShoppingBag,
  Truck,
  Boxes,
  FileText,
  BarChart3
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { useAuth } from '../../context/AuthContext';
import {
  ComprasBaseSnapshot,
  SuprimentoCategoria,
  SuprimentoDepartamentoCC,
  SuprimentoFornecedor,
  SuprimentoMaterial,
  SuprimentoMotivo,
  SuprimentoParametro,
  SuprimentoUnidade,
  TipoControleMaterial,
  buildDescricaoPadronizada,
  fetchComprasBaseSnapshot,
  findSimilarMaterials,
  saveComprasBaseEntity
} from '../../services/comprasBaseService';
import {
  LOCAIS_ALMOXARIFADO_HOMOLOGADOS,
  adicionarPropostaCotacaoLocal,
  aplicarImportacaoTrelloLocal,
  aprovarRequisicaoMaterialLocal,
  atualizarPcParaBaixoLocal,
  atualizarStatusPcLocal,
  criarContratoRecorrenteLocal,
  criarRequisicaoCompraLocal,
  criarRequisicaoMaterialLocal,
  decidirAprovacaoLocal,
  emitirPedidoCompraLocal,
  entregarRequisicaoMaterialLocal,
  enviarCotacaoParaAprovacaoLocal,
  fetchComprasWorkflowSnapshot,
  gerarCotacaoUnificadaLocal,
  loadComprasLocalMvpState,
  marcarEntregaFiscalLocal,
  mergeParametrosComPadroes,
  persistComprasWorkflowAction,
  registrarAceiteServicoLocal,
  registrarChegadaPortariaLocal,
  registrarConferenciaMensalContratoLocal,
  registrarConferenciaRecebimentoLocal,
  resetComprasDevMockData,
  resolvePerfilCompras,
  canAccessComprasTab,
  transferirEstoqueEntreLocaisLocal
} from '../../services/comprasWorkflowService';
import { ComprasInicioTab } from './tabs/ComprasInicioTab';
import { ComprasNovaSolicitacaoTab } from './tabs/ComprasNovaSolicitacaoTab';
import { ComprasMinhasSolicitacoesTab } from './tabs/ComprasMinhasSolicitacoesTab';
import { ComprasFilaAprovacoesTab } from './tabs/ComprasFilaAprovacoesTab';
import { ComprasCicloMesTab } from './tabs/ComprasCicloMesTab';
import { ComprasCotacoesTab } from './tabs/ComprasCotacoesTab';
import { ComprasPedidosTab } from './tabs/ComprasPedidosTab';
import { ComprasRecebimentoAceiteTab } from './tabs/ComprasRecebimentoAceiteTab';
import { ComprasAlmoxarifadoTab } from './tabs/ComprasAlmoxarifadoTab';
import { ComprasContratosTab } from './tabs/ComprasContratosTab';
import { ComprasRelatoriosImportacaoTab } from './tabs/ComprasRelatoriosImportacaoTab';

type ComprasTabId =
  | 'inicio'
  | 'c1_nova'
  | 'c2_minhas'
  | 'c3_aprovacoes'
  | 'c4_ciclo'
  | 'c5_cotacoes'
  | 'c8_pedidos'
  | 'c10_recebimento'
  | 'a2_almoxarifado'
  | 'c12_contratos'
  | 'e8_inteligencia'
  | 'materiais'
  | 'categorias'
  | 'fornecedores'
  | 'departamentos'
  | 'parametros';

const LOCAIS_PADRAO = [...LOCAIS_ALMOXARIFADO_HOMOLOGADOS, 'Limpeza', 'Manutenção', 'Almoxarifado Geral'];
const TIPOS_CONTROLE: Array<{ value: TipoControleMaterial; label: string }> = [
  { value: 'ESTOCAVEL', label: 'Estocável' },
  { value: 'CONSUMO_DIRETO', label: 'Consumo Direto' },
  { value: 'SERVICO', label: 'Serviço' },
  { value: 'ATIVO', label: 'Ativo Patrimonial' }
];

export const ComprasSuprimentosModuleView: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ComprasTabId>('inicio');
  const [snapshot, setSnapshot] = useState<ComprasBaseSnapshot | null>(null);
  const [mvpState, setMvpState] = useState(() => loadComprasLocalMvpState());
  const [workflowSource, setWorkflowSource] = useState<'api' | 'local_dev'>('local_dev');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [preSelectedPcForRecebimento, setPreSelectedPcForRecebimento] = useState<string | null>(null);

  // Filtros Aba 1 — Materiais
  const [buscaMaterial, setBuscaMaterial] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [filtroLocal, setFiltroLocal] = useState('TODOS');

  // Modal Material
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [matForm, setMatForm] = useState<Partial<SuprimentoMaterial>>({});

  // Modal Categoria
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState<Partial<SuprimentoCategoria>>({});

  // Form rápido Unidade
  const [novaUnSigla, setNovaUnSigla] = useState('');
  const [novaUnDesc, setNovaUnDesc] = useState('');

  // Modal Fornecedor
  const [buscaFornecedor, setBuscaFornecedor] = useState('');
  const [fornModalOpen, setFornModalOpen] = useState(false);
  const [fornForm, setFornForm] = useState<Partial<SuprimentoFornecedor>>({});

  // Modal Departamento / CC
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [deptForm, setDeptForm] = useState<Partial<SuprimentoDepartamentoCC>>({});

  // Edição Parâmetro
  const [editingParam, setEditingParam] = useState<SuprimentoParametro | null>(null);
  const [paramValorTemp, setParamValorTemp] = useState('');
  const [paramStatusTemp, setParamStatusTemp] = useState<'Aprovada' | 'Pendente'>('Aprovada');

  // Novo Motivo
  const [novoMotivoTipo, setNovoMotivoTipo] = useState<'URGENCIA' | 'EXCECAO_COTACAO' | 'AJUSTE_ESTOQUE'>('URGENCIA');
  const [novoMotivoDesc, setNovoMotivoDesc] = useState('');

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [data, wf] = await Promise.all([
        fetchComprasBaseSnapshot(),
        fetchComprasWorkflowSnapshot().catch(() => null)
      ]);
      setSnapshot(data);
      if (wf) {
        setWorkflowSource(wf.source);
        if (wf.source === 'api') {
          setMvpState(prev => ({
            ...prev,
            requisicoes: wf.requisicoes,
            cotacoes: wf.cotacoes,
            pedidos: wf.pedidos,
            recebimentos: wf.recebimentos || [],
            aceitesServico: wf.aceitesServico || [],
            saldos: wf.saldos || [],
            movimentacoes: wf.movimentacoes || [],
            requisicoesMaterial: wf.requisicoesMaterial || [],
            historicoPrecos: wf.historicoPrecos || [],
            contratos: wf.contratos || [],
            isDevSeeded: false,
            updatedAt: new Date().toISOString()
          }));
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao carregar base de Compras e Suprimentos.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const categorias = snapshot?.categorias || [];
  const unidades = snapshot?.unidades || [];
  const materiais = snapshot?.materiais || [];
  const fornecedores = snapshot?.fornecedores || [];
  const departamentos = snapshot?.departamentos || [];
  const parametros = useMemo(
    () => mergeParametrosComPadroes(snapshot?.parametros || []),
    [snapshot?.parametros]
  );
  const motivos = snapshot?.motivos || [];

  const categoriaById = useMemo(() => {
    const map = new Map<string, SuprimentoCategoria>();
    categorias.forEach(c => map.set(c.id, c));
    return map;
  }, [categorias]);

  const materiaisFiltrados = useMemo(() => {
    const q = buscaMaterial.trim().toLowerCase();
    return materiais.filter(m => {
      if (filtroCategoria !== 'TODAS' && m.categoria_id !== filtroCategoria) return false;
      if (filtroLocal !== 'TODOS' && m.local_padrao !== filtroLocal) return false;
      if (!q) return true;
      return (
        m.codigo.toLowerCase().includes(q) ||
        m.descricao_padronizada.toLowerCase().includes(q) ||
        m.tipo_item.toLowerCase().includes(q) ||
        m.caracteristica.toLowerCase().includes(q)
      );
    });
  }, [materiais, buscaMaterial, filtroCategoria, filtroLocal]);

  const fornecedoresFiltrados = useMemo(() => {
    const q = buscaFornecedor.trim().toLowerCase();
    if (!q) return fornecedores;
    return fornecedores.filter(f =>
      f.razao_social.toLowerCase().includes(q) ||
      f.nome_fantasia.toLowerCase().includes(q) ||
      f.cnpj_cpf.toLowerCase().includes(q)
    );
  }, [fornecedores, buscaFornecedor]);

  const itensSimilaresModal = useMemo(() => {
    if (!matModalOpen) return [];
    return findSimilarMaterials(
      materiais,
      matForm.tipo_item || '',
      matForm.caracteristica || '',
      matForm.medida || '',
      matForm.id
    );
  }, [matModalOpen, materiais, matForm.tipo_item, matForm.caracteristica, matForm.medida, matForm.id]);

  const descricaoPreview = buildDescricaoPadronizada(
    matForm.tipo_item || '',
    matForm.caracteristica || '',
    matForm.medida || ''
  );

  const parametrosAprovados = useMemo(
    () => parametros.filter(p => String(p.status_validacao).toLowerCase() === 'aprovada'),
    [parametros]
  );
  const parametrosPendentes = useMemo(
    () => parametros.filter(p => String(p.status_validacao).toLowerCase() !== 'aprovada'),
    [parametros]
  );

  const openNewMaterial = () => {
    const defaultCat = categorias[0]?.id || 'cat-pap';
    setMatForm({
      tipo_item: '',
      caracteristica: '',
      medida: '',
      categoria_id: defaultCat,
      unidade_base: unidades[0]?.sigla || 'UN',
      fator_conversao: 1,
      tipo_controle: 'ESTOCAVEL',
      local_padrao: 'Papelaria',
      estoque_minimo: 0,
      estoque_maximo: 0,
      ponto_reposicao: 0,
      critico: 0,
      ativo: 1
    });
    setMatModalOpen(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = buildDescricaoPadronizada(
      matForm.tipo_item || '',
      matForm.caracteristica || '',
      matForm.medida || ''
    );
    if (!desc || !matForm.categoria_id) {
      showToast('Preencha o Tipo do Item e a Categoria.', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await saveComprasBaseEntity('material', {
        ...matForm,
        descricao_padronizada: desc
      });
      await loadData();
      setMatModalOpen(false);
      showToast(`Material ${res.codigo || ''} salvo com sucesso.`);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar material.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategoriaCiclo = async (cat: SuprimentoCategoria) => {
    setSaving(true);
    try {
      await saveComprasBaseEntity('categoria', {
        ...cat,
        unificada_ciclo: cat.unificada_ciclo ? 0 : 1
      });
      await loadData();
      showToast(`Ciclo mensal de ${cat.nome} atualizado.`);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar categoria.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.nome || !catForm.prefixo_codigo) {
      showToast('Informe o nome e o prefixo da categoria.', 'err');
      return;
    }
    setSaving(true);
    try {
      await saveComprasBaseEntity('categoria', {
        ...catForm,
        prefixo_codigo: catForm.prefixo_codigo.toUpperCase().slice(0, 5),
        unificada_ciclo: catForm.unificada_ciclo ? 1 : 0,
        ativo: catForm.ativo === 0 ? 0 : 1
      });
      await loadData();
      setCatModalOpen(false);
      showToast('Categoria salva com sucesso.');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar categoria.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleAddUnidade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaUnSigla.trim() || !novaUnDesc.trim()) return;
    setSaving(true);
    try {
      await saveComprasBaseEntity('unidade', {
        sigla: novaUnSigla.trim().toUpperCase(),
        descricao: novaUnDesc.trim(),
        ativo: 1
      });
      setNovaUnSigla('');
      setNovaUnDesc('');
      await loadData();
      showToast('Unidade adicionada.');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar unidade.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFornecedor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fornForm.razao_social?.trim()) {
      showToast('Informe a Razão Social do fornecedor.', 'err');
      return;
    }
    setSaving(true);
    try {
      await saveComprasBaseEntity('fornecedor', {
        ...fornForm,
        ativo: fornForm.ativo === 0 ? 0 : 1
      });
      await loadData();
      setFornModalOpen(false);
      showToast('Fornecedor salvo com sucesso.');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar fornecedor.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDepartamento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.departamento?.trim() || !deptForm.centro_custo?.trim() || !deptForm.aprovador_nome?.trim()) {
      showToast('Preencha Departamento, Centro de Custo e Aprovador.', 'err');
      return;
    }
    setSaving(true);
    try {
      await saveComprasBaseEntity('departamento', {
        ...deptForm,
        aprovador_username: (deptForm.aprovador_username || deptForm.aprovador_nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
        ativo: deptForm.ativo === 0 ? 0 : 1
      });
      await loadData();
      setDeptModalOpen(false);
      showToast('Departamento e Centro de Custo atualizados.');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao salvar centro de custo.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveParametro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingParam) return;
    setSaving(true);
    try {
      await saveComprasBaseEntity('parametro', {
        ...editingParam,
        valor: paramValorTemp,
        status_validacao: paramStatusTemp
      });
      await loadData();
      setEditingParam(null);
      showToast(`Parâmetro ${editingParam.codigo} atualizado.`);
    } catch (err: any) {
      showToast(err?.message || 'Erro ao atualizar parâmetro.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMotivo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoMotivoDesc.trim()) return;
    setSaving(true);
    try {
      await saveComprasBaseEntity('motivo', {
        tipo: novoMotivoTipo,
        descricao: novoMotivoDesc.trim(),
        ativo: 1
      });
      setNovoMotivoDesc('');
      await loadData();
      showToast('Motivo cadastrado.');
    } catch (err: any) {
      showToast(err?.message || 'Erro ao cadastrar motivo.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const perfilCompras = useMemo(() => resolvePerfilCompras(user), [user]);

  type ComprasGroupId = 'inicio' | 'compras' | 'almoxarifado' | 'inteligencia' | 'cadastros';

  const comprasSubTabs: Array<{ id: ComprasTabId; label: string; icon: React.ReactNode }> = [
    { id: 'c2_minhas', label: 'Minhas Solicitações', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'c3_aprovacoes', label: 'Aprovações', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'c4_ciclo', label: 'Ciclo do Mês', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'c5_cotacoes', label: 'Cotações', icon: <Scale className="w-3.5 h-3.5" /> },
    { id: 'c8_pedidos', label: 'Pedidos', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'c10_recebimento', label: 'Recebimento e Aceite', icon: <Truck className="w-3.5 h-3.5" /> },
    { id: 'c12_contratos', label: 'Contratos', icon: <FileText className="w-3.5 h-3.5" /> }
  ];

  const cadastrosSubTabs: Array<{ id: ComprasTabId; label: string; icon: React.ReactNode }> = [
    { id: 'materiais', label: 'Materiais e Serviços', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'categorias', label: 'Categorias e Unidades', icon: <Tag className="w-3.5 h-3.5" /> },
    { id: 'fornecedores', label: 'Fornecedores', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'departamentos', label: 'Departamentos e CC', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'parametros', label: 'Parâmetros', icon: <Sliders className="w-3.5 h-3.5" /> }
  ];

  const visibleComprasSubTabs = useMemo(
    () => comprasSubTabs.filter(t => canAccessComprasTab(perfilCompras, t.id)),
    [perfilCompras]
  );

  const visibleCadastrosSubTabs = useMemo(
    () => cadastrosSubTabs.filter(t => canAccessComprasTab(perfilCompras, t.id)),
    [perfilCompras]
  );

  const navGroups: Array<{ id: ComprasGroupId; label: string; icon: React.ReactNode; visible: boolean; defaultTab: ComprasTabId }> = [
    { id: 'inicio', label: 'Início', icon: <Home className="w-4 h-4" />, visible: canAccessComprasTab(perfilCompras, 'inicio'), defaultTab: 'inicio' },
    {
      id: 'compras',
      label: 'Compras',
      icon: <ShoppingBag className="w-4 h-4" />,
      visible: visibleComprasSubTabs.length > 0,
      defaultTab: visibleComprasSubTabs[0]?.id || 'c2_minhas'
    },
    { id: 'almoxarifado', label: 'Almoxarifado', icon: <Boxes className="w-4 h-4" />, visible: canAccessComprasTab(perfilCompras, 'a2_almoxarifado'), defaultTab: 'a2_almoxarifado' },
    { id: 'inteligencia', label: 'Inteligência', icon: <BarChart3 className="w-4 h-4" />, visible: canAccessComprasTab(perfilCompras, 'e8_inteligencia'), defaultTab: 'e8_inteligencia' },
    {
      id: 'cadastros',
      label: 'Cadastros',
      icon: <Sliders className="w-4 h-4" />,
      visible: visibleCadastrosSubTabs.length > 0,
      defaultTab: visibleCadastrosSubTabs[0]?.id || 'materiais'
    }
  ];

  const visibleGroups = navGroups.filter(g => g.visible);

  const activeGroup: ComprasGroupId = useMemo(() => {
    if (activeTab === 'inicio') return 'inicio';
    if (activeTab === 'a2_almoxarifado') return 'almoxarifado';
    if (activeTab === 'e8_inteligencia') return 'inteligencia';
    if (['materiais', 'categorias', 'fornecedores', 'departamentos', 'parametros'].includes(activeTab)) {
      return 'cadastros';
    }
    return 'compras';
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-[#020617] text-slate-200">
      <ModuleContainer>
        <div className="space-y-4">
          {/* Toast Flutuante */}
          {toast && (
            <div
              className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold flex items-center gap-2 ${
                toast.type === 'err'
                  ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
                  : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              }`}
            >
              {toast.type === 'err' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{toast.msg}</span>
            </div>
          )}

          {/* Cabeçalho Compacto */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-black/20">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    Compras, Suprimentos e Almoxarifado
                  </h1>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                    {perfilCompras}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Solicitações, cotações, pedidos, recebimento, estoque e cadastros
                </p>
              </div>
            </div>

            {canAccessComprasTab(perfilCompras, 'c1_nova') && (
              <button
                type="button"
                aria-label="Abrir nova solicitação de compra"
                onClick={() => setActiveTab('c1_nova')}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center shadow-sm shadow-amber-500/20 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Solicitação</span>
              </button>
            )}
          </div>

          {/* Barra Horizontal Única (5 Grupos) */}
          <div className="space-y-2">
            <div
              role="tablist"
              aria-label="Navegação principal de Compras, Suprimentos e Almoxarifado"
              className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border border-slate-800/90 bg-slate-900/75"
            >
              {visibleGroups.map(g => {
                const active = activeGroup === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      if (!active || activeTab === 'c1_nova') {
                        setActiveTab(g.defaultTab);
                      }
                    }}
                    className={`h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/20'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    {g.icon}
                    <span>{g.label}</span>
                  </button>
                );
              })}
            </div>

            {activeGroup === 'compras' && visibleComprasSubTabs.length > 0 && (
              <div
                role="tablist"
                aria-label="Sub-abas de Compras"
                className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-xl border border-slate-800/80 bg-slate-950/70"
              >
                {visibleComprasSubTabs.map(sub => {
                  const active = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(sub.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      {sub.icon}
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeGroup === 'cadastros' && visibleCadastrosSubTabs.length > 0 && (
              <div
                role="tablist"
                aria-label="Sub-abas de Cadastros"
                className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-xl border border-slate-800/80 bg-slate-950/70"
              >
                {visibleCadastrosSubTabs.map(sub => {
                  const active = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(sub.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      {sub.icon}
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Conteúdo */}
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
              <span className="text-sm">Carregando base compartilhada...</span>
            </div>
          ) : (
            <>
              {activeTab === 'inicio' && (
                <ComprasInicioTab
                  mvpState={mvpState}
                  currentUserName={user?.displayName || user?.name || user?.username || 'Usuário Local'}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onToggleDevSeed={(populate) => {
                    const next = resetComprasDevMockData(populate);
                    setMvpState(next);
                    showToast(populate ? 'Dados de exemplo DEV carregados em memória local.' : 'Simulação local limpa.');
                  }}
                />
              )}

              {activeTab === 'c1_nova' && (
                <ComprasNovaSolicitacaoTab
                  materiais={materiais}
                  departamentos={departamentos}
                  motivos={motivos}
                  parametros={parametros}
                  mvpState={mvpState}
                  onSubmitRq={async (payload) => {
                    const { nextState, created } = criarRequisicaoCompraLocal(
                      {
                        ...payload,
                        solicitanteId: user?.id || 'local-user',
                        solicitanteNome: user?.displayName || user?.name || user?.username || 'Usuário Local',
                        solicitanteUsername: user?.username || 'local'
                      },
                      mvpState,
                      parametros
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('create_rq', created).catch(() => null);
                    }
                    setActiveTab('c2_minhas');
                    showToast(`${created.numero} criada (${created.status.replace(/_/g, ' ')}).`);
                  }}
                />
              )}

              {activeTab === 'c2_minhas' && (
                <ComprasMinhasSolicitacoesTab requisicoes={mvpState.requisicoes} />
              )}

              {activeTab === 'c3_aprovacoes' && (
                <ComprasFilaAprovacoesTab
                  mvpState={mvpState}
                  parametros={parametros}
                  onDecidir={async (params) => {
                    const next = decidirAprovacaoLocal(
                      {
                        ...params,
                        autorNome: user?.displayName || user?.name || user?.username || 'Aprovador Local',
                        autorUsername: user?.username
                      },
                      mvpState
                    );
                    setMvpState(next);
                    if (workflowSource === 'api') {
                      const statusMap =
                        params.decisao === 'APROVADA'
                          ? params.tipoFila === 'PRE_APROVACAO'
                            ? 'EMC'
                            : 'PED'
                          : params.decisao === 'DEVOLVIDA'
                            ? 'DEV'
                            : 'REP/CAN';
                      await persistComprasWorkflowAction(
                        params.tipoFila === 'COMPRA_COTADA' ? 'decide_cot' : 'decide_rq',
                        { id: params.cotId || params.rqId, rqId: params.rqId, cotId: params.cotId, status: statusMap }
                      ).catch(() => null);
                    }
                    showToast(`Decisão (${params.decisao}) registrada.`);
                  }}
                />
              )}

              {activeTab === 'c4_ciclo' && (
                <ComprasCicloMesTab
                  mvpState={mvpState}
                  categorias={categorias}
                  materiais={materiais}
                  parametros={parametros}
                  onGerarCotacaoUnificada={async (rqs) => {
                    const { nextState, created } = gerarCotacaoUnificadaLocal(rqs, mvpState);
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('save_cot', created).catch(() => null);
                    }
                    setActiveTab('c5_cotacoes');
                    showToast(`Cotação unificada ${created.numero} gerada.`);
                  }}
                />
              )}

              {activeTab === 'c5_cotacoes' && (
                <ComprasCotacoesTab
                  mvpState={mvpState}
                  fornecedores={fornecedores}
                  motivos={motivos}
                  parametros={parametros}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onAdicionarProposta={async (cotId, proposta) => {
                    const next = adicionarPropostaCotacaoLocal(cotId, proposta, mvpState);
                    setMvpState(next);
                    if (workflowSource === 'api') {
                      const cotAtual = next.cotacoes.find(c => c.id === cotId);
                      if (cotAtual) {
                        await persistComprasWorkflowAction('save_cot', cotAtual).catch(() => null);
                      }
                    }
                    showToast(`Proposta de ${proposta.fornecedorNome} adicionada.`);
                  }}
                  onEnviarParaAprovacao={async (cotId, justificativaExcecao) => {
                    const next = enviarCotacaoParaAprovacaoLocal(cotId, justificativaExcecao, mvpState);
                    setMvpState(next);
                    if (workflowSource === 'api') {
                      const cotAtual = next.cotacoes.find(c => c.id === cotId);
                      if (cotAtual) {
                        await persistComprasWorkflowAction('save_cot', cotAtual).catch(() => null);
                      }
                    }
                    showToast('Cotação enviada para aprovação (APC).');
                  }}
                />
              )}

              {activeTab === 'c8_pedidos' && (
                <ComprasPedidosTab
                  mvpState={mvpState}
                  onEmitirPc={async (cot, dataPrevistaEntrega, observacoes) => {
                    const { nextState, created } = emitirPedidoCompraLocal(
                      cot,
                      dataPrevistaEntrega,
                      observacoes,
                      mvpState
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('create_pc', created).catch(() => null);
                    }
                    showToast(`Pedido de Compra ${created.numero} emitido.`);
                  }}
                  onEditarPcParaBaixo={async (pcId, novoValorTotal, observacoes) => {
                    const next = atualizarPcParaBaixoLocal(pcId, novoValorTotal, observacoes, mvpState);
                    setMvpState(next);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('update_pc_downward', {
                        id: pcId,
                        valorTotal: novoValorTotal,
                        observacoes
                      }).catch(() => null);
                    }
                    showToast('Pedido de Compra atualizado para baixo.');
                  }}
                  onAlterarStatusPc={async (pcId, status) => {
                    const next = atualizarStatusPcLocal(pcId, status, mvpState);
                    setMvpState(next);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('update_status', {
                        target: 'pedido',
                        id: pcId,
                        status
                      }).catch(() => null);
                    }
                    showToast(`Status do PC atualizado para ${status}.`);
                  }}
                  onOpenRecebimento={(pcId) => {
                    setPreSelectedPcForRecebimento(pcId);
                    setActiveTab('c10_recebimento');
                  }}
                />
              )}

              {activeTab === 'c10_recebimento' && (
                <ComprasRecebimentoAceiteTab
                  mvpState={mvpState}
                  materiais={materiais}
                  parametros={parametros}
                  preSelectedPcId={preSelectedPcForRecebimento}
                  onClearPreSelectedPc={() => setPreSelectedPcForRecebimento(null)}
                  onNavigatePedidos={() => setActiveTab('c8_pedidos')}
                  onRegistrarChegada={async (input) => {
                    const usuarioNome = user?.displayName || user?.name || user?.username || 'Portaria Local';
                    const { nextState, created } = registrarChegadaPortariaLocal(
                      { ...input, usuarioNome },
                      mvpState
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('register_arrival', created).catch(() => null);
                    }
                    showToast(`Chegada da NF ${created.nfNumero} registrada na portaria.`);
                  }}
                  onConfirmarConferencia={async (input) => {
                    const usuarioNome = user?.displayName || user?.name || user?.username || 'Conferente Local';
                    const { nextState, updated, novoStatus } = registrarConferenciaRecebimentoLocal(
                      { ...input, usuarioNome },
                      mvpState,
                      parametros
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api' && updated) {
                      await persistComprasWorkflowAction('confirm_inspection', updated).catch(() => null);
                    }
                    showToast(`Conferência concluída — status atualizado para ${novoStatus}.`);
                  }}
                  onEntregarFiscal={async (recebimentoId) => {
                    const usuarioNome = user?.displayName || user?.name || user?.username || 'Almoxarifado Local';
                    const { nextState, updated } = marcarEntregaFiscalLocal(recebimentoId, usuarioNome, mvpState);
                    setMvpState(nextState);
                    if (workflowSource === 'api' && updated) {
                      await persistComprasWorkflowAction('deliver_fiscal', updated).catch(() => null);
                    }
                    showToast('Entrega ao Fiscal registrada — status CON.');
                  }}
                  onRegistrarAceiteServico={async (input) => {
                    const usuarioNome = user?.displayName || user?.name || user?.username || 'Solicitante Local';
                    const { nextState, created } = registrarAceiteServicoLocal(
                      { ...input, usuarioNome },
                      mvpState
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('register_service_acceptance', created).catch(() => null);
                    }
                    showToast(`Aceite de serviço registrado (${created.status}).`);
                  }}
                />
              )}

              {activeTab === 'a2_almoxarifado' && (
                <ComprasAlmoxarifadoTab
                  mvpState={mvpState}
                  materiais={materiais}
                  departamentos={departamentos}
                  parametros={parametros}
                  onCriarRm={async (input) => {
                    const mat = materiais.find(m => m.codigo.toUpperCase() === input.codigoMaterial.toUpperCase());
                    const saldo = mvpState.saldos.find(
                      s => s.local === input.localEstoque && s.codigoMaterial.toUpperCase() === input.codigoMaterial.toUpperCase()
                    );
                    const res = criarRequisicaoMaterialLocal(
                      {
                        localEstoque: input.localEstoque,
                        solicitanteNome: user?.displayName || user?.name || user?.username || 'Almoxarifado Local',
                        departamento: input.departamento,
                        centroCusto: input.centroCusto,
                        itens: [
                          {
                            materialId: mat?.id || saldo?.materialId,
                            codigo: input.codigoMaterial,
                            descricao: saldo?.descricaoMaterial || mat?.descricao_padronizada || input.codigoMaterial,
                            unidade: saldo?.unidade || mat?.unidade_base || 'UN',
                            quantidade: input.quantidade,
                            critico: input.critico
                          }
                        ]
                      },
                      mvpState,
                      parametros
                    );
                    if (!res.ok || !res.created) {
                      showToast(res.error || 'Erro ao criar RM.', 'err');
                      return;
                    }
                    setMvpState(res.nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('create_rm', res.created).catch(() => null);
                    }
                    showToast(`RM ${res.created.numero} criada (${res.created.status}).`);
                  }}
                  onAprovarRm={async (rmId) => {
                    const nome = user?.displayName || user?.name || user?.username || 'Aprovador Local';
                    const { nextState } = aprovarRequisicaoMaterialLocal(rmId, nome, mvpState);
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('approve_rm', { id: rmId, aprovadoPor: nome }).catch(() => null);
                    }
                    showToast('RM aprovada conforme PAR-14.');
                  }}
                  onEntregarRm={async (rmId) => {
                    const nome = user?.displayName || user?.name || user?.username || 'Almoxarife Local';
                    const res = entregarRequisicaoMaterialLocal(rmId, nome, mvpState);
                    if (!res.ok) {
                      showToast(res.error || 'Erro na entrega da RM.', 'err');
                      return;
                    }
                    setMvpState(res.nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('deliver_rm', { id: rmId }).catch(() => null);
                    }
                    showToast('Retirada concluída e saldo baixado.');
                  }}
                  onTransferir={async (input) => {
                    const nome = user?.displayName || user?.name || user?.username || 'Almoxarife Local';
                    const res = transferirEstoqueEntreLocaisLocal({ ...input, usuarioNome: nome }, mvpState);
                    if (!res.ok) {
                      showToast(res.error || 'Erro na transferência.', 'err');
                      return;
                    }
                    setMvpState(res.nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('transfer_stock', {
                        ...input,
                        docRef: res.docRef,
                        usuarioNome: nome
                      }).catch(() => null);
                    }
                    showToast(`Transferência ${res.docRef} concluída.`);
                  }}
                  onGerarRqReposicao={async (item) => {
                    const dept = departamentos[0];
                    const mat = materiais.find(m => m.codigo.toUpperCase() === item.codigoMaterial.toUpperCase());
                    const { nextState, created } = criarRequisicaoCompraLocal(
                      {
                        solicitanteId: user?.id || 'local-user',
                        solicitanteNome: user?.displayName || user?.name || user?.username || 'Almoxarifado Local',
                        solicitanteUsername: user?.username || 'local',
                        departamentoId: dept?.id,
                        departamento: dept?.departamento || 'Armazém',
                        centroCusto: dept?.centro_custo || 'Armazém e Rebenefício',
                        codigoCC: dept?.codigo_cc,
                        aprovadorNome: dept?.aprovador_nome,
                        aprovadorUsername: dept?.aprovador_username,
                        urgencia: item.saldoDisponivel <= 0 ? 'URGENTE' : 'NORMAL',
                        motivoUrgencia: item.saldoDisponivel <= 0 ? 'Saldo zerado em ponto de reposição (A7)' : undefined,
                        justificativa: `Reposição automática A7 — saldo disponível (${item.saldoDisponivel}) abaixo do mínimo (${item.estoqueMinimo}) em ${item.local}.`,
                        itens: [
                          {
                            id: `it-a7-${Date.now()}`,
                            materialId: mat?.id,
                            codigo: item.codigoMaterial,
                            descricao: item.descricaoMaterial,
                            unidade: item.unidade,
                            quantidade: item.quantidadeSugerida,
                            valorEstimadoUnitario: 10,
                            localEstoque: item.local,
                            reservaAplicada: 0,
                            atenderPorEstoque: false
                          }
                        ]
                      },
                      mvpState,
                      parametros
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('create_rq', created).catch(() => null);
                    }
                    showToast(`Solicitação ${created.numero} gerada para reposição de ${item.codigoMaterial}.`);
                    setActiveTab('c2_minhas');
                  }}
                />
              )}

              {activeTab === 'c12_contratos' && (
                <ComprasContratosTab
                  mvpState={mvpState}
                  fornecedores={fornecedores}
                  departamentos={departamentos}
                  parametros={parametros}
                  onCriarContrato={async (input) => {
                    const { nextState, created } = criarContratoRecorrenteLocal(input, mvpState);
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      await persistComprasWorkflowAction('save_contract', created).catch(() => null);
                    }
                    showToast(`Contrato ${created.numero} cadastrado.`);
                  }}
                  onRegistrarConferenciaMensal={async (input) => {
                    const nome = user?.displayName || user?.name || user?.username || 'Gestor Contrato';
                    const { nextState, updated, dentroTolerancia } = registrarConferenciaMensalContratoLocal(
                      { ...input, conferidoPor: nome },
                      mvpState,
                      parametros
                    );
                    setMvpState(nextState);
                    if (workflowSource === 'api' && updated) {
                      await persistComprasWorkflowAction('register_contract_check', updated).catch(() => null);
                    }
                    showToast(
                      dentroTolerancia
                        ? 'Conferência mensal registrada dentro da tolerância PAR-16.'
                        : 'Conferência registrada com divergência acima da tolerância PAR-16.',
                      dentroTolerancia ? 'ok' : 'err'
                    );
                  }}
                />
              )}

              {activeTab === 'e8_inteligencia' && (
                <ComprasRelatoriosImportacaoTab
                  mvpState={mvpState}
                  parametros={parametros}
                  onImportarTrello={async (items) => {
                    const nome = user?.displayName || user?.name || user?.username || 'Importador Trello';
                    const username = user?.username || 'trello';
                    const { nextState, importadas } = aplicarImportacaoTrelloLocal(items, mvpState, nome, username);
                    setMvpState(nextState);
                    if (workflowSource === 'api') {
                      for (const rq of importadas) {
                        await persistComprasWorkflowAction('create_rq', rq).catch(() => null);
                      }
                    }
                    showToast(`${importadas.length} solicitação(ões) importada(s) do Trello.`);
                  }}
                />
              )}

              {/* ABA 1 — MATERIAIS E SERVIÇOS */}
              {activeTab === 'materiais' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-1 flex-wrap items-center gap-2.5">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={buscaMaterial}
                          onChange={e => setBuscaMaterial(e.target.value)}
                          placeholder="Buscar por código, descrição ou tipo..."
                          className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-800 bg-slate-950/80 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/60"
                        />
                      </div>

                      <select
                        value={filtroCategoria}
                        onChange={e => setFiltroCategoria(e.target.value)}
                        aria-label="Filtrar por categoria"
                        className="h-10 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500/60"
                      >
                        <option value="TODAS">Todas as categorias</option>
                        {categorias.map(c => (
                          <option key={c.id} value={c.id}>{c.nome} ({c.prefixo_codigo})</option>
                        ))}
                      </select>

                      <select
                        value={filtroLocal}
                        onChange={e => setFiltroLocal(e.target.value)}
                        aria-label="Filtrar por local padrão"
                        className="h-10 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500/60"
                      >
                        <option value="TODOS">Todos os locais</option>
                        {LOCAIS_PADRAO.map(loc => (
                          <option key={loc} value={loc}>{loc}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={openNewMaterial}
                      className="h-10 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Novo Material ou Serviço</span>
                    </button>
                  </div>

                  {materiaisFiltrados.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-10 text-center text-slate-400 text-sm">
                      Nenhum material cadastrado para os filtros selecionados. Clique em <strong>Novo Material ou Serviço</strong> para iniciar o catálogo padronizado.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                            <th className="py-3 px-3">Código</th>
                            <th className="py-3 px-3">Descrição Padronizada</th>
                            <th className="py-3 px-3">Categoria</th>
                            <th className="py-3 px-3">Unidade</th>
                            <th className="py-3 px-3">Controle</th>
                            <th className="py-3 px-3">Local</th>
                            <th className="py-3 px-3">Mín / Rep / Máx</th>
                            <th className="py-3 px-3 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 text-xs">
                          {materiaisFiltrados.map(mat => {
                            const cat = categoriaById.get(mat.categoria_id);
                            return (
                              <tr key={mat.id} className="hover:bg-slate-800/30">
                                <td className="py-3 px-3 font-mono font-bold text-amber-300 whitespace-nowrap">{mat.codigo}</td>
                                <td className="py-3 px-3 text-slate-100 font-medium">
                                  <div>{mat.descricao_padronizada}</div>
                                  {Boolean(mat.critico) && (
                                    <span className="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                      Item Crítico (15d)
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-slate-300">{cat?.nome || mat.categoria_id}</td>
                                <td className="py-3 px-3 text-slate-300">{mat.unidade_base} (x{mat.fator_conversao})</td>
                                <td className="py-3 px-3 text-slate-300">{mat.tipo_controle}</td>
                                <td className="py-3 px-3 text-slate-300">{mat.local_padrao}</td>
                                <td className="py-3 px-3 font-mono text-slate-300">
                                  {mat.estoque_minimo} / {mat.ponto_reposicao} / {mat.estoque_maximo}
                                </td>
                                <td className="py-3 px-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => { setMatForm(mat); setMatModalOpen(true); }}
                                      aria-label={`Editar ${mat.codigo}`}
                                      className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => saveComprasBaseEntity('material', { ...mat, ativo: mat.ativo ? 0 : 1 }).then(loadData)}
                                      aria-label={mat.ativo ? `Inativar ${mat.codigo}` : `Reativar ${mat.codigo}`}
                                      className={`p-1.5 rounded-lg border cursor-pointer ${
                                        mat.ativo
                                          ? 'border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10'
                                          : 'border-slate-700 text-slate-500 hover:bg-slate-800'
                                      }`}
                                    >
                                      <Power className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ABA 2 — CATEGORIAS E UNIDADES */}
              {activeTab === 'categorias' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                  <div className="xl:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">Categorias de Suprimentos</h2>
                      <button
                        type="button"
                        onClick={() => { setCatForm({ nome: '', prefixo_codigo: '', unificada_ciclo: 1, ativo: 1 }); setCatModalOpen(true); }}
                        className="h-9 px-3.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nova Categoria</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {categorias.map(cat => {
                        const unificada = Boolean(cat.unificada_ciclo);
                        return (
                          <div
                            key={cat.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                {cat.prefixo_codigo}
                              </span>
                              <div>
                                <div className="text-sm font-semibold text-white">{cat.nome}</div>
                                <div className="text-[11px] text-slate-400">
                                  {unificada ? 'Participa da janela mensal unificada' : 'Compra sob demanda / fluxo independente'}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleToggleCategoriaCiclo(cat)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                  unificada
                                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                Unificada no ciclo mensal (Dia 10 ao dia 5): {unificada ? 'SIM' : 'NÃO'}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setCatForm(cat); setCatModalOpen(true); }}
                                aria-label={`Editar categoria ${cat.nome}`}
                                className="p-2 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-300 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <Scale className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">Unidades de Medida</h2>
                    </div>

                    <form onSubmit={handleAddUnidade} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={5}
                        value={novaUnSigla}
                        onChange={e => setNovaUnSigla(e.target.value)}
                        placeholder="Sigla"
                        className="w-20 h-9 px-2.5 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white uppercase focus:outline-none focus:border-amber-500/60"
                      />
                      <input
                        type="text"
                        value={novaUnDesc}
                        onChange={e => setNovaUnDesc(e.target.value)}
                        placeholder="Descrição (ex.: Rolo)"
                        className="flex-1 h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white focus:outline-none focus:border-amber-500/60"
                      />
                      <button
                        type="submit"
                        disabled={saving || !novaUnSigla.trim() || !novaUnDesc.trim()}
                        aria-label="Adicionar unidade"
                        className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </form>

                    <div className="divide-y divide-slate-800/80">
                      {unidades.map(u => (
                        <div key={u.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">{u.sigla}</span>
                            <span className="text-slate-200">{u.descricao}</span>
                          </div>
                          <span className={u.ativo ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                            {u.ativo ? 'Ativa' : 'Inativa'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 3 — FORNECEDORES */}
              {activeTab === 'fornecedores' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={buscaFornecedor}
                        onChange={e => setBuscaFornecedor(e.target.value)}
                        placeholder="Buscar fornecedor por razão social, fantasia ou CNPJ..."
                        className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-800 bg-slate-950/80 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500/60"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => { setFornForm({ razao_social: '', nome_fantasia: '', cnpj_cpf: '', contato_nome: '', telefone: '', email: '', condicao_pagamento: '', ativo: 1 }); setFornModalOpen(true); }}
                      className="h-10 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 cursor-pointer self-start"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Novo Fornecedor</span>
                    </button>
                  </div>

                  {fornecedoresFiltrados.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-10 text-center text-slate-400 text-sm">
                      Nenhum fornecedor homologado cadastrado ainda.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                            <th className="py-3 px-3">Razão Social / Fantasia</th>
                            <th className="py-3 px-3">CNPJ / CPF</th>
                            <th className="py-3 px-3">Contato</th>
                            <th className="py-3 px-3">Condição Pagamento</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {fornecedoresFiltrados.map(f => (
                            <tr key={f.id} className="hover:bg-slate-800/30">
                              <td className="py-3 px-3">
                                <div className="font-semibold text-white">{f.razao_social}</div>
                                {f.nome_fantasia && <div className="text-slate-400">{f.nome_fantasia}</div>}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-300">{f.cnpj_cpf || '-'}</td>
                              <td className="py-3 px-3 text-slate-300">
                                <div>{f.contato_nome || '-'}</div>
                                <div className="text-slate-400">{f.telefone || f.email || ''}</div>
                              </td>
                              <td className="py-3 px-3 text-slate-300">{f.condicao_pagamento || '-'}</td>
                              <td className="py-3 px-3">
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${f.ativo ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                                  {f.ativo ? 'Ativo' : 'Inativo'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => { setFornForm(f); setFornModalOpen(true); }}
                                  aria-label={`Editar fornecedor ${f.razao_social}`}
                                  className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ABA 4 — DEPARTAMENTOS E CENTROS DE CUSTO */}
              {activeTab === 'departamentos' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">Departamentos, Centros de Custo e Aprovadores</h2>
                      <p className="text-xs text-slate-400 mt-0.5">Vínculo oficial de aprovação por área (Administrativo e RH: Jessica | Demais áreas: Otávio).</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setDeptForm({ departamento: '', centro_custo: '', codigo_cc: '', aprovador_nome: 'Otávio', aprovador_username: 'otavio', ativo: 1 }); setDeptModalOpen(true); }}
                      className="h-9 px-3.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Novo Centro de Custo</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-3 px-3">Código CC</th>
                          <th className="py-3 px-3">Departamento</th>
                          <th className="py-3 px-3">Centro de Custo</th>
                          <th className="py-3 px-3">Aprovador Designado</th>
                          <th className="py-3 px-3 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {departamentos.map(d => (
                          <tr key={d.id} className="hover:bg-slate-800/30">
                            <td className="py-3 px-3 font-mono font-bold text-amber-300">{d.codigo_cc}</td>
                            <td className="py-3 px-3 font-semibold text-white">{d.departamento}</td>
                            <td className="py-3 px-3 text-slate-300">{d.centro_custo}</td>
                            <td className="py-3 px-3">
                              <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold">
                                {d.aprovador_nome}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => { setDeptForm(d); setDeptModalOpen(true); }}
                                aria-label={`Editar ${d.departamento}`}
                                className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ABA 5 — PARÂMETROS E REGRAS (PAR-01 A PAR-27) */}
              {activeTab === 'parametros' && (
                <div className="space-y-6">
                  {/* Regras Aprovadas */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                        Regras Aprovadas ({parametrosAprovados.length})
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {parametrosAprovados.map(p => (
                        <div key={p.codigo} className="rounded-xl border border-emerald-500/30 bg-slate-950/60 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-emerald-300">{p.codigo}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Aprovada
                              </span>
                            </div>
                            <h3 className="text-sm font-semibold text-white mt-1.5">{p.nome}</h3>
                            <p className="text-xs text-slate-400 mt-1">{p.descricao}</p>
                          </div>
                          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-amber-300">{p.valor}</span>
                            <button
                              type="button"
                              onClick={() => { setEditingParam(p); setParamValorTemp(p.valor); setParamStatusTemp('Aprovada'); }}
                              className="text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Editar</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Regras Pendentes de Validação */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                        Pendente de Validação ({parametrosPendentes.length})
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {parametrosPendentes.map(p => (
                        <div key={p.codigo} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-slate-300">{p.codigo}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Pendente de validação
                              </span>
                            </div>
                            <h3 className="text-sm font-semibold text-white mt-1.5">{p.nome}</h3>
                            <p className="text-xs text-slate-400 mt-1">{p.descricao}</p>
                          </div>
                          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-slate-200">{p.valor}</span>
                            <button
                              type="button"
                              onClick={() => { setEditingParam(p); setParamValorTemp(p.valor); setParamStatusTemp('Pendente'); }}
                              className="text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Validar / Editar</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Listas de Motivos */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
                    <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                      Motivos de Urgência, Exceção à Cotação e Ajuste de Estoque
                    </h2>
                    <form onSubmit={handleAddMotivo} className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={novoMotivoTipo}
                        onChange={e => setNovoMotivoTipo(e.target.value as any)}
                        aria-label="Tipo de motivo"
                        className="h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-slate-200"
                      >
                        <option value="URGENCIA">Urgência</option>
                        <option value="EXCECAO_COTACAO">Exceção à Cotação</option>
                        <option value="AJUSTE_ESTOQUE">Ajuste de Estoque</option>
                      </select>
                      <input
                        type="text"
                        value={novoMotivoDesc}
                        onChange={e => setNovoMotivoDesc(e.target.value)}
                        placeholder="Descreva o motivo padronizado..."
                        className="flex-1 h-9 px-3 rounded-xl border border-slate-800 bg-slate-950/80 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={saving || !novoMotivoDesc.trim()}
                        className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        Adicionar Motivo
                      </button>
                    </form>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(['URGENCIA', 'EXCECAO_COTACAO', 'AJUSTE_ESTOQUE'] as const).map(tipo => (
                        <div key={tipo} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-2">
                          <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                            {tipo === 'URGENCIA' ? 'Urgência' : tipo === 'EXCECAO_COTACAO' ? 'Exceção à Cotação' : 'Ajuste de Estoque'}
                          </div>
                          {motivos.filter(m => m.tipo === tipo).map(m => (
                            <div key={m.id} className="text-xs text-slate-300 flex items-center justify-between gap-2 py-1 border-t border-slate-800/60">
                              <span>{m.descricao}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* MODAL MATERIAL */}
        {matModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  {matForm.id ? `Editar Material (${matForm.codigo})` : 'Cadastrar Novo Material ou Serviço'}
                </h3>
                <button type="button" onClick={() => setMatModalOpen(false)} aria-label="Fechar modal" className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveMaterial} className="p-5 space-y-4 overflow-y-auto text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Tipo do Item *</label>
                    <input
                      type="text"
                      required
                      value={matForm.tipo_item || ''}
                      onChange={e => setMatForm(f => ({ ...f, tipo_item: e.target.value }))}
                      placeholder="Ex.: Papel Sulfite"
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Característica</label>
                    <input
                      type="text"
                      value={matForm.caracteristica || ''}
                      onChange={e => setMatForm(f => ({ ...f, caracteristica: e.target.value }))}
                      placeholder="Ex.: Branco 75g"
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Medida / Embalagem</label>
                    <input
                      type="text"
                      value={matForm.medida || ''}
                      onChange={e => setMatForm(f => ({ ...f, medida: e.target.value }))}
                      placeholder="Ex.: A4 500 fls"
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Descrição Padronizada Gerada:</span>
                  <div className="text-sm font-bold text-amber-300 mt-0.5">
                    {descricaoPreview || 'Preencha os campos acima para visualizar'}
                  </div>
                </div>

                {itensSimilaresModal.length > 0 && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-bold">Possível duplicidade detectada ({itensSimilaresModal.length} item(ns) parecido(s)):</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                        {itensSimilaresModal.slice(0, 4).map(sim => (
                          <li key={sim.id}>
                            <span className="font-mono font-bold">{sim.codigo}</span> — {sim.descricao_padronizada}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Categoria *</label>
                    <select
                      value={matForm.categoria_id || ''}
                      onChange={e => setMatForm(f => ({ ...f, categoria_id: e.target.value }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    >
                      {categorias.map(c => (
                        <option key={c.id} value={c.id}>{c.nome} ({c.prefixo_codigo})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Unidade Base</label>
                    <select
                      value={matForm.unidade_base || 'UN'}
                      onChange={e => setMatForm(f => ({ ...f, unidade_base: e.target.value }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    >
                      {unidades.map(u => (
                        <option key={u.id} value={u.sigla}>{u.sigla} — {u.descricao}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Fator de Conversão</label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      value={matForm.fator_conversao ?? 1}
                      onChange={e => setMatForm(f => ({ ...f, fator_conversao: Number(e.target.value) }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Tipo de Controle</label>
                    <select
                      value={matForm.tipo_controle || 'ESTOCAVEL'}
                      onChange={e => setMatForm(f => ({ ...f, tipo_controle: e.target.value as TipoControleMaterial }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    >
                      {TIPOS_CONTROLE.map(tc => (
                        <option key={tc.value} value={tc.value}>{tc.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Local Padrão</label>
                    <select
                      value={matForm.local_padrao || 'Papelaria'}
                      onChange={e => setMatForm(f => ({ ...f, local_padrao: e.target.value }))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                    >
                      {LOCAIS_PADRAO.map(loc => (
                        <option key={loc} value={loc}>{loc}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Estoque Mínimo</label>
                    <input type="number" min={0} value={matForm.estoque_minimo ?? 0} onChange={e => setMatForm(f => ({ ...f, estoque_minimo: Number(e.target.value) }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Ponto Reposição</label>
                    <input type="number" min={0} value={matForm.ponto_reposicao ?? 0} onChange={e => setMatForm(f => ({ ...f, ponto_reposicao: Number(e.target.value) }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Estoque Máximo</label>
                    <input type="number" min={0} value={matForm.estoque_maximo ?? 0} onChange={e => setMatForm(f => ({ ...f, estoque_maximo: Number(e.target.value) }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(matForm.critico)}
                    onChange={e => setMatForm(f => ({ ...f, critico: e.target.checked ? 1 : 0 }))}
                    className="rounded border-slate-700"
                  />
                  <span>Item crítico (aplicar margem de segurança de 15 dias)</span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button type="button" onClick={() => setMatModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer">
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>Salvar Material</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL CATEGORIA */}
        {catModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{catForm.id ? 'Editar Categoria' : 'Nova Categoria'}</h3>
                <button type="button" onClick={() => setCatModalOpen(false)} aria-label="Fechar" className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleSaveCategoria} className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nome da Categoria *</label>
                  <input type="text" required value={catForm.nome || ''} onChange={e => setCatForm(f => ({ ...f, nome: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Prefixo do Código (ex.: PAP) *</label>
                  <input type="text" required maxLength={5} value={catForm.prefixo_codigo || ''} onChange={e => setCatForm(f => ({ ...f, prefixo_codigo: e.target.value.toUpperCase() }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white uppercase" />
                </div>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={Boolean(catForm.unificada_ciclo)} onChange={e => setCatForm(f => ({ ...f, unificada_ciclo: e.target.checked ? 1 : 0 }))} />
                  <span>Unificada no ciclo mensal (Dia 10 ao dia 5)</span>
                </label>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer">Cancelar</button>
                  <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold cursor-pointer">Salvar</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL FORNECEDOR */}
        {fornModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{fornForm.id ? 'Editar Fornecedor' : 'Novo Fornecedor'}</h3>
                <button type="button" onClick={() => setFornModalOpen(false)} aria-label="Fechar" className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleSaveFornecedor} className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Razão Social *</label>
                  <input type="text" required value={fornForm.razao_social || ''} onChange={e => setFornForm(f => ({ ...f, razao_social: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Nome Fantasia</label>
                    <input type="text" value={fornForm.nome_fantasia || ''} onChange={e => setFornForm(f => ({ ...f, nome_fantasia: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">CNPJ / CPF</label>
                    <input type="text" value={fornForm.cnpj_cpf || ''} onChange={e => setFornForm(f => ({ ...f, cnpj_cpf: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Contato</label>
                    <input type="text" value={fornForm.contato_nome || ''} onChange={e => setFornForm(f => ({ ...f, contato_nome: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Telefone</label>
                    <input type="text" value={fornForm.telefone || ''} onChange={e => setFornForm(f => ({ ...f, telefone: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">E-mail</label>
                    <input type="email" value={fornForm.email || ''} onChange={e => setFornForm(f => ({ ...f, email: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Condição de Pagamento</label>
                  <input type="text" value={fornForm.condicao_pagamento || ''} onChange={e => setFornForm(f => ({ ...f, condicao_pagamento: e.target.value }))} placeholder="Ex.: 28 dias boleto" className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button type="button" onClick={() => setFornModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer">Cancelar</button>
                  <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold cursor-pointer">Salvar Fornecedor</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DEPARTAMENTO / CC */}
        {deptModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{deptForm.id ? 'Editar Departamento e CC' : 'Novo Centro de Custo'}</h3>
                <button type="button" onClick={() => setDeptModalOpen(false)} aria-label="Fechar" className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleSaveDepartamento} className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Departamento *</label>
                  <input type="text" required value={deptForm.departamento || ''} onChange={e => setDeptForm(f => ({ ...f, departamento: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Código CC *</label>
                    <input type="text" required value={deptForm.codigo_cc || ''} onChange={e => setDeptForm(f => ({ ...f, codigo_cc: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Centro de Custo *</label>
                    <input type="text" required value={deptForm.centro_custo || ''} onChange={e => setDeptForm(f => ({ ...f, centro_custo: e.target.value }))} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Aprovador Designado *</label>
                  <select
                    value={deptForm.aprovador_nome || 'Otávio'}
                    onChange={e => setDeptForm(f => ({ ...f, aprovador_nome: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                  >
                    <option value="Jessica">Jessica</option>
                    <option value="Otávio">Otávio</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button type="button" onClick={() => setDeptModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer">Cancelar</button>
                  <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold cursor-pointer">Salvar</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL PARÂMETRO */}
        {editingParam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{editingParam.codigo} — {editingParam.nome}</h3>
                <button type="button" onClick={() => setEditingParam(null)} aria-label="Fechar" className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleSaveParametro} className="space-y-3">
                <p className="text-slate-400">{editingParam.descricao}</p>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Valor da Regra</label>
                  <input type="text" required value={paramValorTemp} onChange={e => setParamValorTemp(e.target.value)} className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Status de Validação</label>
                  <select
                    value={paramStatusTemp}
                    onChange={e => setParamStatusTemp(e.target.value as 'Aprovada' | 'Pendente')}
                    className="w-full h-9 px-3 rounded-xl border border-slate-800 bg-slate-950 text-white"
                  >
                    <option value="Aprovada">Aprovada</option>
                    <option value="Pendente">Pendente de validação</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button type="button" onClick={() => setEditingParam(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer">Cancelar</button>
                  <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold cursor-pointer">Salvar Regra</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </ModuleContainer>
    </div>
  );
};

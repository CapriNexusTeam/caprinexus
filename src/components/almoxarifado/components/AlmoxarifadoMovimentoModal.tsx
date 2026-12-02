// src/components/almoxarifado/components/AlmoxarifadoMovimentoModal.tsx - Modal Exclusivo de Movimentação (Entrada vs Baixa vs Ajuste)

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  ArrowDownLeft, 
  ArrowUpRight, 
  RotateCcw, 
  AlertTriangle, 
  Wrench,
  Search,
  Check,
  Building,
  User,
  Plus,
  Sparkles,
  CheckCircle2,
  Package,
  Layers,
  MapPin,
  Tag,
  Camera,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { AlmoxarifadoItem, AlmoxarifadoTipoMovimento, AlmoxarifadoConfig, AlmoxarifadoArea } from '../../../types/almoxarifadoTypes';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { manutencaoService } from '../../../services/manutencaoService';
import { OrdemServico, OsMaterialItem, OsLogEntry } from '../../ordensServico/types';
import { useNotify } from '../../../context/NotificationContext';
import { AlmoxarifadoScannerModal } from './AlmoxarifadoScannerModal';

interface AlmoxarifadoMovimentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode: AlmoxarifadoTipoMovimento;
  selectedItem?: AlmoxarifadoItem | null;
  itens: AlmoxarifadoItem[];
  config: AlmoxarifadoConfig;
  area?: AlmoxarifadoArea;
  userEmail?: string;
  onSuccess?: () => void;
}

export const AlmoxarifadoMovimentoModal: React.FC<AlmoxarifadoMovimentoModalProps> = ({
  isOpen,
  onClose,
  initialMode,
  selectedItem = null,
  itens,
  config,
  area = 'armazem',
  userEmail = 'Operador',
  onSuccess,
}) => {
  const { notify } = useNotify();
  const tipo = initialMode;
  
  // Seleção e Busca de Item
  const [itemBusca, setItemBusca] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [itemId, setItemId] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Modo: Cadastrar Novo Material direto na Entrada
  const [isNovoMaterial, setIsNovoMaterial] = useState(false);
  const [codigoNovo, setCodigoNovo] = useState('');
  const [descricaoNova, setDescricaoNova] = useState('');
  const [unidadeNova, setUnidadeNova] = useState('UN');
  const [categoriaNova, setCategoriaNova] = useState('Peças & Mecânica');
  const [localizacaoNova, setLocalizacaoNova] = useState('Almoxarifado Geral');
  const [estoqueMinimoNovo, setEstoqueMinimoNovo] = useState<number | ''>(1);

  // Campos do Formulário
  const [quantidade, setQuantidade] = useState<number | ''>('');
  const [custoUnitario, setCustoUnitario] = useState<number | ''>('');
  const [fornecedor, setFornecedor] = useState('');
  const [setor, setSetor] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [motivo, setMotivo] = useState('');
  const [lote, setLote] = useState('');
  const [validade, setValidade] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Vínculo com Ordem de Serviço (O.S)
  const [vincularOs, setVincularOs] = useState(false);
  const [osBusca, setOsBusca] = useState('');
  const [isOsDropdownOpen, setIsOsDropdownOpen] = useState(false);
  const [selectedOs, setSelectedOs] = useState<OrdemServico | null>(null);
  const [numeroOs, setNumeroOs] = useState('');
  const osDropdownRef = useRef<HTMLDivElement>(null);
  const [todasOrdens, setTodasOrdens] = useState<OrdemServico[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Carregar Ordens de Serviço ao abrir o modal
  useEffect(() => {
    if (isOpen) {
      try {
        setTodasOrdens(manutencaoService.getOrdens());
      } catch (e) {
        console.warn('Erro ao carregar ordens de serviço:', e);
      }
    }
  }, [isOpen]);

  // Listener para fechar os dropdowns ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (osDropdownRef.current && !osDropdownRef.current.contains(target)) {
        setIsOsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Função de Reset do Formulário
  const resetForm = () => {
    if (selectedItem) {
      setItemId(selectedItem.id);
      setItemBusca(`${selectedItem.codigo} - ${selectedItem.descricao}`);
      setCustoUnitario(selectedItem.custoUnitario || selectedItem.custoMedio || '');
      setLote(selectedItem.lote || '');
      setValidade(selectedItem.dataValidade || selectedItem.validade || '');
    } else {
      setItemId('');
      setItemBusca('');
      setCustoUnitario('');
      setLote('');
      setValidade('');
    }
    setIsNovoMaterial(false);
    setCodigoNovo('');
    setDescricaoNova('');
    setUnidadeNova('UN');
    const firstCat = config.categorias && config.categorias[0];
    setCategoriaNova(typeof firstCat === 'string' ? firstCat : (firstCat?.nome || 'Peças & Mecânica'));
    setLocalizacaoNova('Almoxarifado Geral');
    setEstoqueMinimoNovo(1);

    setQuantidade('');
    setFornecedor('');
    setSetor('');
    setSolicitante('');
    setNumeroOs('');
    setMotivo('');
    setVincularOs(false);
    setSelectedOs(null);
    setOsBusca('');
    setIsDropdownOpen(false);
    setIsOsDropdownOpen(false);
    setIsSubmitting(false);
  };

  // Reset ao abrir ou alterar modo/item
  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, initialMode, selectedItem]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const currentItem = itens.find(i => i.id === itemId);

  // Filtragem de Peças / Materiais (apenas quando o usuário digitou algo)
  const termo = itemBusca.trim().toLowerCase();
  const itensSugeridos = termo.length > 0
    ? itens.filter(it => {
        const cod = (it.codigo || '').toLowerCase();
        const desc = (it.descricao || '').toLowerCase();
        const loc = (it.localizacao || '').toLowerCase();
        return cod.includes(termo) || desc.includes(termo) || loc.includes(termo);
      }).slice(0, 8)
    : [];

  const handleSelectItem = (it: AlmoxarifadoItem) => {
    setItemId(it.id);
    setItemBusca(`${it.codigo} - ${it.descricao}`);
    setCustoUnitario(it.custoUnitario || it.custoMedio || '');
    setLote(it.lote || '');
    setValidade(it.dataValidade || it.validade || '');
    setIsDropdownOpen(false);
    setIsNovoMaterial(false);
  };

  const handleScanCode = (code: string) => {
    const clean = code.trim().toLowerCase();
    const found = itens.find(it => (it.codigo || '').toLowerCase() === clean || (it.id || '').toLowerCase() === clean);
    if (found) {
      handleSelectItem(found);
      notify.success({
        title: 'Peça Identificada',
        message: `${found.codigo} - ${found.descricao}`
      });
    } else {
      setItemBusca(code);
      setIsDropdownOpen(true);
      notify.info({
        title: 'Código Escaneado',
        message: `Buscando no estoque por "${code}"`
      });
    }
  };

  const handleClearItem = () => {
    setItemId('');
    setItemBusca('');
    setCustoUnitario('');
    setIsNovoMaterial(false);
  };

  const handleAtivarNovoMaterial = () => {
    setIsNovoMaterial(true);
    setItemId('');
    setDescricaoNova(itemBusca.trim() || 'Novo Material');
    setCodigoNovo(almoxarifadoService.getNextCodigoItem('PEC', area));
    setUnidadeNova('UN');
    const firstCat = config.categorias && config.categorias[0];
    setCategoriaNova(typeof firstCat === 'string' ? firstCat : (firstCat?.nome || 'Peças & Mecânica'));
    setLocalizacaoNova(area === 'embalagem' ? 'Almoxarifado Embalagem' : area === 'administrativo' ? 'Almoxarifado Administrativo' : 'Almoxarifado Geral');
    setEstoqueMinimoNovo(1);
    setIsDropdownOpen(false);
  };

  // Filtragem de Ordens de Serviço Abertas / Em Execução
  const ordensFiltradas = todasOrdens.filter(o => {
    const st = String(o.status || '').toUpperCase();
    const isAtiva = st !== 'CONCLUIDA' && st !== 'CONCLUÍDO' && st !== 'CANCELADA' && st !== 'CANCELADO';
    if (!isAtiva) return false;
    if (!osBusca.trim()) return true;
    const t = osBusca.trim().toLowerCase();
    return (
      String(o.numeroOs).includes(t) ||
      (o.equipamento || '').toLowerCase().includes(t) ||
      (o.ativoTag || '').toLowerCase().includes(t) ||
      (o.titulo || '').toLowerCase().includes(t) ||
      (o.solicitante || '').toLowerCase().includes(t) ||
      (o.departamento || '').toLowerCase().includes(t)
    );
  }).slice(0, 8);

  const handleSelectOs = (os: OrdemServico) => {
    setSelectedOs(os);
    setNumeroOs(String(os.numeroOs));
    setOsBusca(`OS #${os.numeroOs} — ${os.equipamento || os.titulo}`);
    setIsOsDropdownOpen(false);

    // Auto-preenche Setor e Solicitante com base na O.S
    const setorOs = os.departamento || os.setor || '';
    if (setorOs) setSetor(setorOs);

    const solicitanteOs = os.solicitante || os.abertoPor || os.tecnicoResponsavel || '';
    if (solicitanteOs) setSolicitante(solicitanteOs);
  };

  // Cálculo do Saldo Projetado
  const saldoAtual = currentItem?.quantidade ?? currentItem?.estoqueAtual ?? 0;
  const qtdNum = Number(quantidade) || 0;
  let saldoProjetado = saldoAtual;
  let saldoInvalido = false;

  if (tipo === 'ENTRADA') {
    saldoProjetado = isNovoMaterial ? qtdNum : saldoAtual + qtdNum;
  } else if (tipo === 'SAIDA') {
    saldoProjetado = saldoAtual - qtdNum;
    if (saldoProjetado < 0 && (config.bloquearSaldoNegativo ?? true)) {
      saldoInvalido = true;
    }
  } else if (tipo === 'AJUSTE') {
    saldoProjetado = qtdNum;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validação de Item
    if (!isNovoMaterial && !currentItem) {
      notify.warning({ title: 'Atenção', message: 'Selecione uma peça válida do catálogo ou cadastre um novo item.' });
      return;
    }

    if (isNovoMaterial && !descricaoNova.trim()) {
      notify.warning({ title: 'Atenção', message: 'Informe a descrição do novo material a ser cadastrado.' });
      return;
    }

    if (isNaN(qtdNum) || (tipo !== 'AJUSTE' && qtdNum <= 0)) {
      notify.warning({ title: 'Atenção', message: 'Informe uma quantidade válida e maior que zero.' });
      return;
    }

    if (tipo === 'SAIDA' && saldoAtual < qtdNum && (config.bloquearSaldoNegativo ?? true)) {
      notify.error({ 
        title: 'Saldo Insuficiente', 
        message: `Estoque atual de ${currentItem?.descricao} é ${saldoAtual} ${currentItem?.unidade}. Baixa bloqueada pelas regras.` 
      });
      return;
    }

    if (tipo === 'AJUSTE' && !motivo.trim()) {
      notify.warning({ title: 'Atenção', message: 'Por favor, justifique o motivo da divergência / ajuste físico de estoque.' });
      return;
    }

    setIsSubmitting(true);
    try {
      let targetItem = currentItem;

      // 1. Se for novo material na Entrada, cria primeiro no catálogo
      if (isNovoMaterial) {
        const novoItemCriado = await almoxarifadoService.saveItem({
          area,
          codigo: codigoNovo.trim().toUpperCase() || almoxarifadoService.getNextCodigoItem('PEC', area),
          descricao: descricaoNova.trim(),
          unidade: unidadeNova || 'UN',
          categoria: categoriaNova || 'Peças & Mecânica',
          localizacao: localizacaoNova.trim() || (area === 'embalagem' ? 'Almoxarifado Embalagem' : area === 'administrativo' ? 'Almoxarifado Administrativo' : 'Almoxarifado Geral'),
          estoqueMinimo: Number(estoqueMinimoNovo) || 1,
          custoUnitario: custoUnitario !== '' ? Number(custoUnitario) : undefined,
          estoqueAtual: 0
        }, area);
        targetItem = novoItemCriado;
      }

      if (!targetItem) {
        throw new Error('Falha ao identificar a peça para movimentação.');
      }

      const valorUnitarioCalculado = custoUnitario !== '' 
        ? Number(custoUnitario) 
        : (targetItem.custoMedio || targetItem.custoUnitario || 0);

      // 2. Registra a movimentação oficial no Almoxarifado
      await almoxarifadoService.registrarMovimentacao({
        itemId: targetItem.id,
        tipo,
        quantidade: qtdNum,
        custoUnitario: valorUnitarioCalculado,
        usuario: userEmail,
        setor: setor.trim() || undefined,
        solicitante: solicitante.trim() || undefined,
        fornecedor: fornecedor.trim() || undefined,
        motivo: motivo.trim() || undefined,
        numeroOs: (vincularOs && selectedOs) ? String(selectedOs.numeroOs) : (numeroOs.trim() || undefined),
        equipamento: selectedOs?.equipamento || undefined,
        ativoTag: selectedOs?.ativoTag || undefined,
        ativoId: selectedOs?.ativoId || undefined,
        lote: lote.trim() || undefined,
        validade: validade.trim() || undefined,
      });

      // 3. Se for SAÍDA vinculada à O.S, atualiza a Ordem de Serviço em Manutenção
      if (tipo === 'SAIDA' && vincularOs && selectedOs) {
        try {
          const valorTotalPeca = qtdNum * valorUnitarioCalculado;

          const pecaUtilizada: OsMaterialItem = {
            itemId: targetItem.id,
            codigo: targetItem.codigo,
            descricao: targetItem.descricao,
            quantidade: qtdNum,
            unidade: targetItem.unidade,
            custoUnitario: valorUnitarioCalculado,
            valorTotal: valorTotalPeca,
            baixadaNoAlmoxarifado: true
          };

          const pecasExistentes = selectedOs.pecasUtilizadas || [];
          const novasPecas = [...pecasExistentes, pecaUtilizada];
          const novoCustoPecas = novasPecas.reduce((acc, p) => acc + (p.valorTotal || 0), 0);
          const outrosCustos = (selectedOs.custoMaoDeObra || 0) + (selectedOs.custoTerceiros || 0) + (selectedOs.custoOutros || 0);

          const novoLog: OsLogEntry = {
            id: `log-${Date.now()}`,
            dataHora: new Date().toLocaleString('pt-BR'),
            usuario: userEmail,
            acao: 'Peça Baixada no Almoxarifado',
            detalhes: `Baixa de ${qtdNum} ${targetItem.unidade} de [${targetItem.codigo}] ${targetItem.descricao} (R$ ${valorTotalPeca.toFixed(2)})`,
            tipo: 'peca'
          };

          await manutencaoService.atualizarOrdem(selectedOs.id, {
            pecasUtilizadas: novasPecas,
            custoPecas: novoCustoPecas,
            custo: novoCustoPecas + outrosCustos,
            historicoLogs: [novoLog, ...(selectedOs.historicoLogs || [])]
          }, userEmail, { skipAlmoxarifadoSync: true });

        } catch (osErr: any) {
          console.warn('[AlmoxarifadoMovimentoModal] Erro ao sincronizar peça com O.S:', osErr);
        }
      }

      notify.success({
        title: 'Movimentação Concluída',
        message: `${tipo === 'ENTRADA' ? 'Entrada' : tipo === 'SAIDA' ? 'Baixa' : 'Ajuste'} de ${qtdNum} ${targetItem.unidade} registrado com sucesso!`
      });

      resetForm();
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('[AlmoxarifadoMovimentoModal] Erro:', err);
      notify.error({ title: 'Erro na Movimentação', message: err?.message || 'Falha ao registrar movimentação.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEntrada = tipo === 'ENTRADA';
  const isSaida = tipo === 'SAIDA';
  const isAjuste = tipo === 'AJUSTE';

  const modalContent = (
    <div 
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-3 sm:p-6 overflow-y-auto"
    >
      <div 
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto animate-reveal-down"
      >
        {/* Header Exclusivo por Ação */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              isEntrada 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                : isSaida
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
            }`}>
              {isEntrada ? <ArrowDownLeft size={22} /> : isSaida ? <ArrowUpRight size={22} /> : <RotateCcw size={22} />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {isEntrada ? 'Entrada de Estoque' : isSaida ? 'Baixa de Estoque' : 'Ajuste Físico de Estoque'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEntrada 
                  ? 'Reposição de peças, compras e novos materiais no catálogo' 
                  : isSaida
                  ? 'Saída de material integrada à Ordem de Serviço ou setor'
                  : 'Ajuste e correção de inventário físico com justificativa'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário com Scroll */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          
          {/* Seletor Preditivo da Peça com Dropdown Seguro */}
          <div className="relative" ref={dropdownRef}>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Peça / Material <span className="text-rose-500">*</span>
              </label>

              {isEntrada && !isNovoMaterial && (
                <button
                  type="button"
                  onClick={handleAtivarNovoMaterial}
                  className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>+ Cadastrar Material Novo</span>
                </button>
              )}
            </div>

            {!isNovoMaterial ? (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    type="text"
                    value={itemBusca}
                    onChange={(e) => {
                      setItemBusca(e.target.value);
                      setIsDropdownOpen(true);
                      if (itemId && e.target.value !== `${currentItem?.codigo} - ${currentItem?.descricao}`) {
                        setItemId('');
                      }
                    }}
                    onFocus={() => {
                      if (itemBusca.trim().length > 0) setIsDropdownOpen(true);
                    }}
                    placeholder="Digite o código (ex: PEC-001) ou nome da peça..."
                    className={`w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:ring-2 ${
                      isEntrada ? 'focus:ring-emerald-500' : isSaida ? 'focus:ring-rose-500' : 'focus:ring-blue-500'
                    }`}
                    required
                  />
                  {itemBusca && (
                    <button
                      type="button"
                      onClick={handleClearItem}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      title="Limpar seleção"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 transition-colors shadow-xs flex items-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer"
                  title="Escanear QR Code ou Código de Barras com Câmera"
                >
                  <Camera size={16} className="text-rose-500" />
                  <span className="hidden sm:inline">Escanear</span>
                </button>
              </div>
            ) : (
              /* Banner de Cadastro de Novo Material */
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-emerald-200/50 dark:border-emerald-900/40">
                  <div className="flex items-center gap-2">
                    <Sparkles className="text-emerald-600 dark:text-emerald-400" size={16} />
                    <span className="text-xs font-black uppercase text-emerald-800 dark:text-emerald-300">
                      Cadastrando Novo Material no Catálogo
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNovoMaterial(false)}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                  >
                    Voltar à busca de peças existentes
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                      Código Sugerido / Personalizado <span className="text-emerald-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={codigoNovo}
                      onChange={(e) => setCodigoNovo(e.target.value.toUpperCase())}
                      placeholder="Ex: PEC-045"
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                      Unidade de Medida <span className="text-emerald-600">*</span>
                    </label>
                    <select
                      value={unidadeNova}
                      onChange={(e) => setUnidadeNova(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold"
                    >
                      {(config.unidades || ['UN', 'KG', 'M', 'CX', 'PAR', 'LT', 'PCT', 'ROL', 'JOGO', 'BARRA']).map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Descrição Completa do Material <span className="text-emerald-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={descricaoNova}
                    onChange={(e) => setDescricaoNova(e.target.value)}
                    placeholder="Ex: Rolamento Axial de Esferas 51105..."
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                      Categoria
                    </label>
                    <select
                      value={categoriaNova}
                      onChange={(e) => setCategoriaNova(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium"
                    >
                      {(config.categorias || []).map((cat, idx) => {
                        const nomeCat = typeof cat === 'string' ? cat : cat.nome;
                        const idCat = typeof cat === 'string' ? `cat-${idx}` : cat.id;
                        return (
                          <option key={idCat} value={nomeCat}>{nomeCat}</option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                      Localização Física
                    </label>
                    <input
                      type="text"
                      value={localizacaoNova}
                      onChange={(e) => setLocalizacaoNova(e.target.value)}
                      placeholder="Ex: Prateleira B2 - Gaveta 01"
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Dropdown de Sugestões Preditivas (Fecha ao clicar fora) */}
            {!isNovoMaterial && isDropdownOpen && termo.length > 0 && (
              <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
                {itensSugeridos.length > 0 ? (
                  itensSugeridos.map(it => (
                    <div
                      key={it.id}
                      onClick={() => handleSelectItem(it)}
                      className="p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded ${
                            isEntrada ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' : 'text-rose-600 bg-rose-50 dark:bg-rose-950/50'
                          }`}>
                            {it.codigo}
                          </span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{it.descricao}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                          <span>Local: {it.localizacao || 'Almoxarifado'}</span>
                          <span>•</span>
                          <span>Cat: {it.categoria}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {it.quantidade ?? it.estoqueAtual ?? 0} {it.unidade}
                        </span>
                        <span className="text-[10px] text-slate-400 block">Disponível</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                    Nenhum item encontrado com o termo "{itemBusca}".
                  </div>
                )}

                {/* Opção para cadastrar novo item na Entrada caso não encontre */}
                {isEntrada && (
                  <div
                    onClick={handleAtivarNovoMaterial}
                    className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-100/60 cursor-pointer flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors"
                  >
                    <Plus size={14} />
                    <span>Cadastrar "{itemBusca}" como novo material no catálogo</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Destaque Visual do Saldo Atual vs Projetado (Para ENTRADA) */}
          {currentItem && isEntrada && !isNovoMaterial && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/50 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-200/50 dark:border-emerald-900/40">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded">
                    {currentItem.codigo}
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {currentItem.descricao}
                  </span>
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                  Reposição
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/50 dark:border-emerald-900/30">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Estoque Atual</span>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                    {saldoAtual} {currentItem.unidade}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Mín: {currentItem.estoqueMinimo} {currentItem.unidade}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/50 dark:border-emerald-900/30">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Entrada</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    +{qtdNum} {currentItem.unidade}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Máx: {currentItem.estoqueMaximo || '—'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/50 dark:border-emerald-900/30">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Novo Estoque</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    {saldoProjetado} {currentItem.unidade}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {saldoProjetado <= (currentItem.estoqueMinimo || 0) ? 'Abaixo do mín.' : 'Estoque regular'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/50 dark:border-emerald-900/30">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total da Entrada</span>
                  <span className="text-sm font-black text-emerald-700 dark:text-emerald-300 font-mono">
                    R$ {(qtdNum * (Number(custoUnitario) || Number(currentItem.custoMedio) || Number(currentItem.custoUnitario) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {qtdNum} un. × R$ {(Number(custoUnitario) || Number(currentItem.custoMedio) || Number(currentItem.custoUnitario) || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Destaque Visual para SAÍDA */}
          {currentItem && isSaida && (
            <div className={`p-4 rounded-2xl border transition-all ${
              saldoInvalido 
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50' 
                : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-900/40'
            }`}>
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo Físico Atual</span>
                  <span className="text-base font-black text-slate-900 dark:text-white">
                    {saldoAtual} {currentItem.unidade}
                  </span>
                </div>

                <div className="text-center font-bold text-rose-500 text-sm">
                  - {qtdNum} {currentItem.unidade}
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Saldo Projetado</span>
                  <span className={`text-base font-black ${
                    saldoInvalido ? 'text-rose-600 dark:text-rose-400' :
                    saldoProjetado <= (currentItem.estoqueMinimo || 0) ? 'text-amber-600 dark:text-amber-400' :
                    'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {saldoProjetado} {currentItem.unidade}
                  </span>
                </div>
              </div>

              {saldoInvalido && (
                <div className="mt-2 text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle size={13} />
                  <span>Atenção: A quantidade informada excede o saldo físico disponível!</span>
                </div>
              )}
            </div>
          )}

          {/* CAMPOS ESPECÍFICOS DE ENTRADA */}
          {isEntrada && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Quantidade da Entrada <span className="text-emerald-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-black focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Valor Unitário (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={custoUnitario}
                    onChange={(e) => setCustoUnitario(e.target.value ? Number(e.target.value) : '')}
                    placeholder="R$ 0,00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                  <Building size={13} className="text-emerald-600" />
                  <span>Fornecedor / Nota Fiscal</span>
                </label>
                <input
                  type="text"
                  value={fornecedor}
                  onChange={(e) => setFornecedor(e.target.value)}
                  placeholder="Ex: Comercial Rolamentos S/A (NF 14920)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Rastreabilidade de Lote e Validade na Entrada */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <Tag size={13} className="text-slate-400" />
                    <span>Lote (Fabricante / NF)</span>
                  </label>
                  <input
                    type="text"
                    value={lote}
                    onChange={(e) => setLote(e.target.value)}
                    placeholder="Ex: LOT-2026/08"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Para químicos, tintas e graxas</span>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <Clock size={13} className="text-slate-400" />
                    <span>Data de Validade</span>
                  </label>
                  <input
                    type="date"
                    value={validade}
                    onChange={(e) => setValidade(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Vencimento de prateleira</span>
                </div>
              </div>
            </>
          )}

          {/* CAMPOS ESPECÍFICOS DE BAIXA / SAÍDA */}
          {isSaida && (
            <>
              {/* Alerta Proativo de NR-6 (C.A de EPI) e Validade de Lote */}
              {currentItem && (() => {
                const nowTime = new Date().setHours(0, 0, 0, 0);
                let caAlert: { type: 'expired' | 'warning'; days: number; dateStr: string } | null = null;
                if (currentItem.caValidade) {
                  const caDate = new Date(currentItem.caValidade).getTime();
                  const diffDays = Math.ceil((caDate - nowTime) / (1000 * 60 * 60 * 24));
                  if (diffDays < 0) {
                    caAlert = { type: 'expired', days: Math.abs(diffDays), dateStr: new Date(currentItem.caValidade).toLocaleDateString('pt-BR') };
                  } else if (diffDays <= 45) {
                    caAlert = { type: 'warning', days: diffDays, dateStr: new Date(currentItem.caValidade).toLocaleDateString('pt-BR') };
                  }
                }

                let valAlert: { expired: boolean; dateStr: string } | null = null;
                const itemVal = currentItem.dataValidade || currentItem.validade;
                if (itemVal) {
                  const vDate = new Date(itemVal).getTime();
                  if (vDate < nowTime) {
                    valAlert = { expired: true, dateStr: new Date(itemVal).toLocaleDateString('pt-BR') };
                  }
                }

                if (!caAlert && !valAlert) return null;

                return (
                  <div className="space-y-2.5">
                    {caAlert && (
                      <div className={`p-3.5 rounded-2xl border flex items-start gap-3 shadow-xs ${
                        caAlert.type === 'expired'
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      }`}>
                        <ShieldCheck size={20} className={`shrink-0 mt-0.5 ${caAlert.type === 'expired' ? 'text-rose-600' : 'text-amber-600'}`} />
                        <div className="text-xs">
                          <div className="font-black uppercase tracking-wide flex items-center gap-1.5">
                            <span>{caAlert.type === 'expired' ? '⚠️ Alerta de Segurança NR-6: C.A Vencido' : '⚡ Aviso NR-6: C.A Próximo do Vencimento'}</span>
                          </div>
                          <p className="mt-1 leading-relaxed text-[11px]">
                            {caAlert.type === 'expired' ? (
                              <>O Certificado de Aprovação <strong>CA nº {currentItem.caNumero || '—'}</strong> deste EPI venceu em <strong>{caAlert.dateStr}</strong> (há {caAlert.days} dias). A norma regulamentadora <strong>NR-6</strong> veda terminantemente a disponibilização de EPIs com CA vencido para atividades operacionais.</>
                            ) : (
                              <>O Certificado de Aprovação <strong>CA nº {currentItem.caNumero || '—'}</strong> deste EPI vence em <strong>{caAlert.dateStr}</strong> (em {caAlert.days} dias). Notifique o setor de Segurança do Trabalho (SESMT) para providenciar o lote substituto ou renovação.</>
                            )}
                          </p>
                        </div>
                      </div>
                    )}

                    {valAlert && (
                      <div className="p-3.5 rounded-2xl border bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-orange-900 dark:text-orange-200 flex items-start gap-3 shadow-xs">
                        <AlertTriangle size={20} className="shrink-0 mt-0.5 text-orange-600" />
                        <div className="text-xs">
                          <div className="font-black uppercase tracking-wide">
                            ⚠️ Validade do Material Expirada ({valAlert.dateStr})
                          </div>
                          <p className="mt-1 leading-relaxed text-[11px]">
                            A data de validade registrada para este lote expirou. Certifique-se da integridade e viscosidade/reação do produto antes da liberação.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Quantidade para Baixa <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-black focus:ring-2 focus:ring-rose-500"
                  required
                />
              </div>

              {/* Caixinha de Vínculo de Ordem de Serviço (O.S) - SOMENTE PARA ALMOXARIFADO DO ARMAZÉM */}
              {area === 'armazem' && (
                <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/50 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <div className="flex items-center gap-2">
                      <Wrench size={16} className="text-rose-600 dark:text-rose-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-200">
                        Vincular a Ordem de Serviço (O.S)?
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={vincularOs}
                      onChange={(e) => {
                        setVincularOs(e.target.checked);
                        if (!e.target.checked) {
                          setSelectedOs(null);
                          setNumeroOs('');
                          setOsBusca('');
                        }
                      }}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 cursor-pointer"
                    />
                  </label>

                {vincularOs && (
                  <div className="space-y-3 pt-2 border-t border-rose-200/50 dark:border-rose-900/40">
                    {/* Seletor / Busca de O.S */}
                    <div className="relative" ref={osDropdownRef}>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                        Selecione a O.S Aberta / Em Execução <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input
                          type="text"
                          value={osBusca}
                          onChange={(e) => {
                            setOsBusca(e.target.value);
                            setIsOsDropdownOpen(true);
                          }}
                          onFocus={() => setIsOsDropdownOpen(true)}
                          placeholder="Pesquise por número da O.S, máquina ou solicitante..."
                          className="w-full pl-9 pr-8 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:ring-2 focus:ring-rose-500"
                        />
                        {osBusca && (
                          <button
                            type="button"
                            onClick={() => {
                              setOsBusca('');
                              setSelectedOs(null);
                              setNumeroOs('');
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {/* Dropdown de O.S com clique fora protegido */}
                      {isOsDropdownOpen && ordensFiltradas.length > 0 && (
                        <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                          {ordensFiltradas.map(os => (
                            <div
                              key={os.id}
                              onClick={() => handleSelectOs(os)}
                              className="p-3 hover:bg-rose-50/60 dark:hover:bg-rose-950/30 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
                                    #{os.numeroOs}
                                  </span>
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-[240px]">
                                    {os.equipamento || os.nomeEquipamento || os.titulo}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                                  <span>Setor: {os.departamento || os.setor || 'Geral'}</span>
                                  <span>•</span>
                                  <span>Solic: {os.solicitante || os.abertoPor || '-'}</span>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                  {os.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Card de Informações da O.S Selecionada */}
                    {selectedOs && (
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-3 text-xs animate-fade-in">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">O.S #{selectedOs.numeroOs}</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedOs.equipamento || selectedOs.titulo}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Setor: <strong className="text-slate-600 dark:text-slate-300">{selectedOs.departamento || selectedOs.setor || 'Geral'}</strong> • Solicitante: <strong className="text-slate-600 dark:text-slate-300">{selectedOs.solicitante || selectedOs.abertoPor || '-'}</strong>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                          Vinculada
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              )}

              {/* Setor e Solicitante (Preenchidos automaticamente se houver O.S) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <Building size={13} className="text-slate-400" />
                    <span>Setor / Destino</span>
                  </label>
                  <input
                    type="text"
                    list="lista-setores-almoxarifado"
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    placeholder="Ex: Manutenção Mecânica"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-rose-500"
                  />
                  <datalist id="lista-setores-almoxarifado">
                    {(config.setores || []).map((s, idx) => (
                      <option key={idx} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                    <User size={13} className="text-slate-400" />
                    <span>Solicitante / Retirado Por</span>
                  </label>
                  <input
                    type="text"
                    list="lista-solicitantes-almoxarifado"
                    value={solicitante}
                    onChange={(e) => setSolicitante(e.target.value)}
                    placeholder="Ex: Gustavo Santos"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:ring-2 focus:ring-rose-500"
                  />
                  <datalist id="lista-solicitantes-almoxarifado">
                    {Array.from(new Set([
                      ...(config.solicitantes || []),
                      ...(config.responsaveis || [])
                    ])).map((sol, idx) => (
                      <option key={idx} value={sol} />
                    ))}
                  </datalist>
                </div>
              </div>
            </>
          )}

          {/* CAMPOS DE AJUSTE FÍSICO (COM JUSTIFICATIVA OBRIGATÓRIA E CÁLCULO DE DIVERGÊNCIA) */}
          {isAjuste && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Saldo Atual no Sistema</span>
                  <span className="text-base font-black text-slate-800 dark:text-slate-100">
                    {saldoAtual} {currentItem?.unidade || 'UN'}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Mínimo: {currentItem?.estoqueMinimo || 0} {currentItem?.unidade || 'UN'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Novo Saldo Físico Contado <span className="text-blue-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value !== '' ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-black focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              {/* Indicador de Divergência Físico vs Sistema */}
              {quantidade !== '' && currentItem && (
                <div className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
                  Number(quantidade) > saldoAtual
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : Number(quantidade) < saldoAtual
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}>
                  <span>Divergência de Contagem:</span>
                  <span>
                    {Number(quantidade) > saldoAtual && `Sobra de Estoque: +${Number(quantidade) - saldoAtual} ${currentItem.unidade}`}
                    {Number(quantidade) < saldoAtual && `Falta de Estoque: ${Number(quantidade) - saldoAtual} ${currentItem.unidade}`}
                    {Number(quantidade) === saldoAtual && `Sem Divergência Física (Saldo Inalterado)`}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Justificativa / Motivo (Obrigatório para Ajuste Físico) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Motivo / Observações {isAjuste ? <span className="text-rose-500">* (Obrigatório justificar)</span> : null}
            </label>
            <textarea
              rows={2}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={
                isAjuste
                  ? 'Justifique a divergência física encontrada (ex: contagem de inventário, quebra, avaria, recontagem)...'
                  : isSaida
                  ? 'Ex: Substituição corretiva de peça danificada na esteira 02...'
                  : 'Ex: Reposição mensal de estoque conforme NF...'
              }
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium"
              required={isAjuste}
            />
          </div>

          {/* Footer do Modal */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting || (isSaida && saldoInvalido)}
              className={`px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50 flex items-center gap-1.5 ${
                isEntrada 
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20' 
                  : isSaida 
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20' 
                  : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
              }`}
            >
              <Check size={16} />
              <span>{isSubmitting ? 'Gravando...' : `Confirmar ${isEntrada ? 'Entrada' : isSaida ? 'Baixa' : 'Ajuste'}`}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Leitor de Câmera Integrado ao Modal de Movimentação */}
      <AlmoxarifadoScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleScanCode}
        title="Identificar Peça para Movimentação"
        subtitle="Aponte a câmera para o QR Code da peça ou prateleira"
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

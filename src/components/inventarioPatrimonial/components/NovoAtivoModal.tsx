import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Save,
  Tag,
  Building2,
  Zap,
  Layers,
  Calendar,
  DollarSign,
  User,
  ShieldCheck,
  Check,
  ChevronRight,
  ChevronLeft,
  Activity,
  FileText,
  AlertCircle
} from 'lucide-react';
import {
  AssetRecord,
  MacroArea,
  AssetCategory,
  VoltageOption,
  AssetStatus,
  SetorPatrimonial
} from '../types';
import { MACRO_AREAS_INFO, DEFAULT_SETORES_PATRIMONIAIS } from '../mockData';

interface NovoAtivoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (asset: AssetRecord) => void;
  editingAsset?: AssetRecord | null;
  initialMacroArea?: MacroArea;
  initialRoom?: string;
  initialCategory?: AssetCategory;
  initialParentEquipment?: string;
  allAssets?: AssetRecord[];
  setores?: SetorPatrimonial[];
  onOpenGerenciarSetores?: () => void;
}

export const NovoAtivoModal: React.FC<NovoAtivoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingAsset,
  initialMacroArea,
  initialRoom,
  initialCategory,
  initialParentEquipment,
  allAssets = [],
  setores = DEFAULT_SETORES_PATRIMONIAIS,
  onOpenGerenciarSetores
}) => {
  // Navigation block
  const [currentBlock, setCurrentBlock] = useState<number>(1);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Setores efetivos
  const effectiveSetores = React.useMemo(() => {
    return setores || [];
  }, [setores]);

  // 1. Identificação
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [tipo, setTipo] = useState('Máquina / Equipamento Industrial');
  const [category, setCategory] = useState<AssetCategory>(initialCategory || 'MAQUINA');
  const [serialNumber, setSerialNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');

  // 2. Localização & Custódia
  const [unidade, setUnidade] = useState('Matriz - Capricornio');
  const [macroArea, setMacroArea] = useState<MacroArea>(initialMacroArea || 'ARMAZEM_EXPEDICAO');
  const [setor, setSetor] = useState('Operação Industrial');
  const [room, setRoom] = useState(initialRoom || 'Armazém / Expedição Geral');
  const [responsavel, setResponsavel] = useState('');

  // 3. Aquisição & Garantia
  const [dataAquisicao, setDataAquisicao] = useState(new Date().toISOString().split('T')[0]);
  const [fornecedor, setFornecedor] = useState('');
  const [notaFiscal, setNotaFiscal] = useState('');
  const [acquisitionValue, setAcquisitionValue] = useState<number | ''>('');
  const [garantiaMeses, setGarantiaMeses] = useState<number | ''>(12);
  const [dataFimGarantia, setDataFimGarantia] = useState('');

  // 4. Características Técnicas & Conformidade
  const [voltage, setVoltage] = useState<VoltageOption>('380V');
  const [power, setPower] = useState('');
  const [rpm, setRpm] = useState<string | number>('');
  const [manufactureYear, setManufactureYear] = useState<string | number>(new Date().getFullYear());
  const [parentEquipment, setParentEquipment] = useState('');
  const [criticality, setCriticality] = useState<'ALTA' | 'MEDIA' | 'BAIXA'>('MEDIA');
  const [necessitaCalibracao, setNecessitaCalibracao] = useState(false);
  const [dataUltimaCalibracao, setDataUltimaCalibracao] = useState('');
  const [dataProximaCalibracao, setDataProximaCalibracao] = useState('');
  const [certificadoCalibracao, setCertificadoCalibracao] = useState('');
  const [especificacoes, setEspecificacoes] = useState('');
  const [notes, setNotes] = useState('');

  // 5. Status
  const [status, setStatus] = useState<AssetStatus>('ATIVO');
  const [deactivationReason, setDeactivationReason] = useState('');
  const [destination, setDestination] = useState<'DESCARTE' | 'VENDA' | 'SUCATA_PEÇAS' | 'ARMAZEM_INSERVIVEIS' | 'A_DEFINIR'>('ARMAZEM_INSERVIVEIS');

  // Sincroniza dados na edição
  useEffect(() => {
    if (editingAsset) {
      setTag(editingAsset.tag || '');
      setDescription(editingAsset.description || '');
      setTipo(editingAsset.tipo || 'Máquina / Equipamento Industrial');
      setCategory(editingAsset.category || 'MAQUINA');
      setSerialNumber(editingAsset.serialNumber || '');
      setManufacturer(editingAsset.manufacturer || '');
      setModel(editingAsset.model || '');

      setUnidade(editingAsset.unidade || 'Matriz - Capricornio');
      setMacroArea(editingAsset.macroArea || 'ARMAZEM_EXPEDICAO');
      setSetor(editingAsset.setor || 'Operação Industrial');
      setRoom(editingAsset.room || 'Armazém / Expedição Geral');
      setResponsavel(editingAsset.responsavel || '');

      setDataAquisicao(editingAsset.dataAquisicao || editingAsset.installationDate || '');
      setFornecedor(editingAsset.fornecedor || editingAsset.manufacturer || '');
      setNotaFiscal(editingAsset.notaFiscal || '');
      setAcquisitionValue(editingAsset.acquisitionValue ?? '');
      setGarantiaMeses(editingAsset.garantiaMeses ?? '');
      setDataFimGarantia(editingAsset.dataFimGarantia || editingAsset.warrantyExpiry || '');

      setVoltage(editingAsset.voltage || '380V');
      setPower(editingAsset.power || '');
      setRpm(editingAsset.rpm || '');
      setManufactureYear(editingAsset.manufactureYear || '');
      setParentEquipment(editingAsset.parentEquipment || '');
      setCriticality(editingAsset.criticality || 'MEDIA');
      setNecessitaCalibracao(!!editingAsset.necessitaCalibracao);
      setDataUltimaCalibracao(editingAsset.dataUltimaCalibracao || '');
      setDataProximaCalibracao(editingAsset.dataProximaCalibracao || '');
      setCertificadoCalibracao(editingAsset.certificadoCalibracao || '');
      setEspecificacoes(editingAsset.especificacoes || '');
      setNotes(editingAsset.notes || '');

      setStatus(editingAsset.status || 'ATIVO');
      setDeactivationReason(editingAsset.deactivationReason || '');
      setDestination(editingAsset.destination || 'ARMAZEM_INSERVIVEIS');
    } else {
      // Defaults para novo ativo
      setTag('');
      setDescription('');
      setTipo('Máquina / Equipamento Industrial');
      setCategory(initialCategory || 'MAQUINA');
      setSerialNumber('');
      setManufacturer('');
      setModel('');
      setUnidade('Matriz - Capricornio');
      setMacroArea(initialMacroArea || 'ARMAZEM_EXPEDICAO');
      setRoom(initialRoom || 'Armazém / Expedição Geral');
      setResponsavel('');
      setDataAquisicao(new Date().toISOString().split('T')[0]);
      setFornecedor('');
      setNotaFiscal('');
      setAcquisitionValue('');
      setGarantiaMeses(12);
      setDataFimGarantia('');
      setVoltage('380V');
      setPower('');
      setRpm('');
      setManufactureYear(new Date().getFullYear());
      setParentEquipment(initialParentEquipment || '');
      setCriticality('MEDIA');
      setNecessitaCalibracao(false);
      setDataUltimaCalibracao('');
      setDataProximaCalibracao('');
      setCertificadoCalibracao('');
      setEspecificacoes('');
      setNotes('');
      setStatus('ATIVO');
      setDeactivationReason('');
      setDestination('ARMAZEM_INSERVIVEIS');
    }
    setCurrentBlock(1);
    setErrorMsg('');
  }, [editingAsset, isOpen, initialMacroArea, initialRoom, initialCategory, initialParentEquipment]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!tag.trim()) {
      setErrorMsg('O Código Patrimonial (TAG) é obrigatório.');
      setCurrentBlock(1);
      return;
    }
    if (!description.trim()) {
      setErrorMsg('A descrição / nome do ativo é obrigatória.');
      setCurrentBlock(1);
      return;
    }
    if (!room.trim()) {
      setErrorMsg('A localização / sala física é obrigatória.');
      setCurrentBlock(2);
      return;
    }

    // Se estiver criando, checar duplicação de TAG
    if (!editingAsset) {
      const duplicate = allAssets.find(a => a.tag.toUpperCase() === tag.trim().toUpperCase());
      if (duplicate) {
        setErrorMsg(`Já existe um ativo cadastrado com a TAG ${tag.trim().toUpperCase()}.`);
        setCurrentBlock(1);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const assetToSave: AssetRecord = {
        id: editingAsset?.id || tag.trim().toUpperCase(),
        tag: tag.trim().toUpperCase(),
        description: description.trim(),
        tipo: tipo.trim(),
        category,
        serialNumber: serialNumber.trim(),
        manufacturer: manufacturer.trim(),
        model: model.trim(),

        unidade: unidade.trim(),
        macroArea,
        setor: setor.trim(),
        room: room.trim(),
        responsavel: responsavel.trim(),

        dataAquisicao: dataAquisicao || undefined,
        fornecedor: fornecedor.trim() || undefined,
        notaFiscal: notaFiscal.trim() || undefined,
        acquisitionValue: typeof acquisitionValue === 'number' ? acquisitionValue : undefined,
        garantiaMeses: typeof garantiaMeses === 'number' ? garantiaMeses : undefined,
        dataFimGarantia: dataFimGarantia || undefined,
        warrantyExpiry: dataFimGarantia || (garantiaMeses ? `${garantiaMeses} meses` : undefined),

        voltage,
        power: power.trim() || undefined,
        rpm: rpm || undefined,
        manufactureYear: manufactureYear || undefined,
        installationDate: dataAquisicao || undefined,
        parentEquipment: parentEquipment.trim() || undefined,
        criticality,
        necessitaCalibracao,
        dataUltimaCalibracao: necessitaCalibracao ? dataUltimaCalibracao : undefined,
        dataProximaCalibracao: necessitaCalibracao ? dataProximaCalibracao : undefined,
        certificadoCalibracao: necessitaCalibracao ? certificadoCalibracao : undefined,
        especificacoes: especificacoes.trim() || undefined,
        notes: notes.trim() || undefined,

        status,
        deactivationReason: (status === 'DESATIVADO' || status === 'BAIXADO') ? deactivationReason : undefined,
        destination: (status === 'DESATIVADO' || status === 'BAIXADO') ? destination : undefined,
        is_test: Boolean(editingAsset?.is_test || false),

        // Preserva históricos e custos existentes se for edição
        custoTotalManutencaoAcumulado: editingAsset?.custoTotalManutencaoAcumulado || 0,
        totalOsRealizadas: editingAsset?.totalOsRealizadas || 0,
        historicoOsIds: editingAsset?.historicoOsIds || [],
        movimentacoes: editingAsset?.movimentacoes || [],
        documentos: editingAsset?.documentos || []
      };

      onSave(assetToSave);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const blocks = [
    { num: 1, label: 'Identificação', icon: Tag },
    { num: 2, label: 'Localização', icon: Building2 },
    { num: 3, label: 'Aquisição', icon: DollarSign },
    { num: 4, label: 'Características', icon: Zap },
    { num: 5, label: 'Status Operacional', icon: Activity }
  ];

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-start justify-center p-2 sm:p-4 pt-4 sm:pt-8 pb-6 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col h-[88vh] max-h-[840px] min-h-[580px] overflow-hidden">
        
        {/* HEADER MODAL */}
        <div className="p-4 sm:p-6 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Tag size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold">
                {editingAsset ? 'Editar Ativo Patrimonial' : 'Cadastrar Novo Ativo'}
              </h3>
              <p className="text-xs text-slate-400">
                Preencha os blocos estruturados para catalogação no Centro de Gestão de Ativos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* STEP / BLOCK NAVIGATION TABS */}
        <div className="bg-slate-50 dark:bg-slate-900 p-2 sm:p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1 overflow-x-auto scrollbar-none">
          {blocks.map(b => {
            const Icon = b.icon;
            const isActive = currentBlock === b.num;
            return (
              <button
                key={b.num}
                type="button"
                onClick={() => setCurrentBlock(b.num)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                  isActive ? 'bg-slate-950 text-amber-400' : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}>
                  {b.num}
                </span>
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* FORM BODY */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          
          {/* Banner de Subativo / Motor vinculado */}
          {parentEquipment && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in">
              <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <div className="p-1.5 rounded-lg bg-amber-500 text-slate-950 shrink-0">
                  <Zap size={16} />
                </div>
                <div>
                  <span className="font-black block">Vínculo de Subativo / Componente:</span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">
                    Este equipamento está sendo cadastrado como subativo acoplado à máquina principal <strong className="text-amber-600 dark:text-amber-400 font-mono">{parentEquipment}</strong>.
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 font-black shrink-0 self-start sm:self-center">
                SUBATIVO / MOTOR
              </span>
            </div>
          )}
          
          {/* BLOCO 1: IDENTIFICAÇÃO */}
          {currentBlock === 1 && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Tag size={16} className="text-amber-500" />
                  1. Identificação do Bem
                </h4>
                <p className="text-xs text-slate-500">
                  Defina o código de tombamento, nome comercial, categoria e dados de série.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Código Patrimonial (TAG) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: PAT-0012, M-EXP-01, DEN-01..."
                    value={tag}
                    onChange={e => setTag(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold uppercase"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Identificador físico gravado na plaqueta</span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome / Descrição do Ativo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Injetora Hidráulica 200T, Mesa Densimétrica, Empilhadeira Elétrica..."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Bem
                  </label>
                  <select
                    value={tipo}
                    onChange={e => setTipo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Máquina / Equipamento Industrial">Máquina / Equipamento Industrial</option>
                    <option value="Equipamento de Manutenção">Equipamento de Manutenção</option>
                    <option value="Ferramenta">Ferramenta Especial</option>
                    <option value="Veículo / Empilhadeira">Veículo / Empilhadeira</option>
                    <option value="Computador / Notebook">Computador / Notebook</option>
                    <option value="Impressora / Periférico">Impressora / Periférico</option>
                    <option value="Equipamento de Laboratório">Equipamento de Laboratório</option>
                    <option value="Infraestrutura Predial">Infraestrutura Predial</option>
                    <option value="Outro Bem Patrimonial">Outro Bem Patrimonial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Categoria Técnica *
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as AssetCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="MAQUINA">Máquina Principal</option>
                    <option value="EQUIPAMENTO_INDUSTRIAL">Equipamento Industrial</option>
                    <option value="MOTOR_MAQUINA">Motor Elétrico</option>
                    <option value="ELEVADOR">Elevador / Transporte Vertical</option>
                    <option value="CAIXA_ESTEIRA">Caixa / Esteira Transportadora</option>
                    <option value="COMPRESSOR_AR">Compressor de Ar</option>
                    <option value="EMPILHADEIRA_VEICULO">Empilhadeira / Veículo</option>
                    <option value="FERRAMENTA_OFICINA">Ferramenta de Oficina</option>
                    <option value="EQUIPAMENTO_LAB">Equipamento de Laboratório</option>
                    <option value="COMPUTADOR">Computador / TI</option>
                    <option value="IMPRESSORA">Impressora</option>
                    <option value="TI_ESCRITORIO">TI / Escritório</option>
                    <option value="INFRAESTRUTURA_PREDIAL">Infraestrutura Predial</option>
                    <option value="OUTROS">Outros Bens</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Número de Série (S/N)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: PIN-2024-8841"
                    value={serialNumber}
                    onChange={e => setSerialNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Fabricante / Marca
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Pinhalense, WEG, Dell, Toyota..."
                    value={manufacturer}
                    onChange={e => setManufacturer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Modelo do Equipamento
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: MD-300, W22 Plus, Latitude 5420..."
                    value={model}
                    onChange={e => setModel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* BLOCO 2: LOCALIZAÇÃO & CUSTÓDIA */}
          {currentBlock === 2 && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 size={16} className="text-emerald-500" />
                  2. Localização Física & Responsabilidade
                </h4>
                <p className="text-xs text-slate-500">
                  Indique a unidade fabril, o ambiente exato onde o ativo opera e quem responde pela sua custódia.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Unidade da Empresa
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Matriz, Armazém 1, Fazenda..."
                    value={unidade}
                    onChange={e => setUnidade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Setor / Macro-Área *
                    </label>
                    {onOpenGerenciarSetores && (
                      <button
                        type="button"
                        onClick={onOpenGerenciarSetores}
                        className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        + Gerenciar Setores
                      </button>
                    )}
                  </div>
                  <select
                    value={macroArea}
                    onChange={e => {
                      const selectedVal = e.target.value;
                      setMacroArea(selectedVal as MacroArea);
                      const foundSetor = effectiveSetores.find(s => s.id === selectedVal || s.codigo === selectedVal);
                      if (foundSetor) {
                        setSetor(foundSetor.nome);
                        if (foundSetor.unidade) setUnidade(foundSetor.unidade);
                        if (foundSetor.ambientes && foundSetor.ambientes.length > 0) {
                          if (!room || !foundSetor.ambientes.includes(room)) {
                            setRoom(foundSetor.ambientes[0]);
                          }
                        }
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {effectiveSetores.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.nome} ({s.codigo || 'SET'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Departamento / Divisão
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Produção Linha 1, Manutenção, Expedição..."
                    value={setor}
                    onChange={e => setSetor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Sala / Localização Exata *
                    </label>
                    <span className="text-[10px] text-slate-400">Selecione ou digite</span>
                  </div>
                  <input
                    type="text"
                    required
                    list="setor-ambientes-list"
                    placeholder="Ex: Sala de Torra, Moega 02, Oficina Mecânica, Portaria..."
                    value={room}
                    onChange={e => setRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  />
                  <datalist id="setor-ambientes-list">
                    {effectiveSetores
                      .find(s => s.id === macroArea || s.codigo === macroArea || s.nome === setor)
                      ?.ambientes?.map((amb, idx) => (
                        <option key={idx} value={amb} />
                      ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Responsável / Custodiante do Bem
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Wilian (Gerente de Operações), Carlos (Mecânico Líder), Amanda..."
                    value={responsavel}
                    onChange={e => setResponsavel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Colaborador responsável pela integridade física do bem
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* BLOCO 3: AQUISIÇÃO & GARANTIA */}
          {currentBlock === 3 && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign size={16} className="text-blue-500" />
                  3. Dados de Aquisição & Garantia
                </h4>
                <p className="text-xs text-slate-500">
                  Registre valores contábeis, notas fiscais e período de vigência de garantia.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Aquisição / Compra
                  </label>
                  <input
                    type="date"
                    value={dataAquisicao}
                    onChange={e => setDataAquisicao(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Valor de Aquisição (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={acquisitionValue}
                    onChange={e => setAcquisitionValue(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Número da Nota Fiscal (NF-e)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: NF 004512"
                    value={notaFiscal}
                    onChange={e => setNotaFiscal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Fornecedor / Revenda
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Pinhalense S/A, WEG Motores..."
                    value={fornecedor}
                    onChange={e => setFornecedor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Garantia (Meses)
                  </label>
                  <input
                    type="number"
                    placeholder="12"
                    value={garantiaMeses}
                    onChange={e => setGarantiaMeses(e.target.value ? parseInt(e.target.value, 10) : '')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data Final da Garantia
                  </label>
                  <input
                    type="date"
                    value={dataFimGarantia}
                    onChange={e => setDataFimGarantia(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* BLOCO 4: CARACTERÍSTICAS TÉCNICAS */}
          {currentBlock === 4 && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Zap size={16} className="text-amber-500" />
                  4. Características Técnicas & Calibração
                </h4>
                <p className="text-xs text-slate-500">
                  Potência, tensão, criticidade e exigências de calibração metrológica.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tensão Elétrica
                  </label>
                  <select
                    value={voltage}
                    onChange={e => setVoltage(e.target.value as VoltageOption)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="380V">380V</option>
                    <option value="220V">220V</option>
                    <option value="110V">110V</option>
                    <option value="440V">440V</option>
                    <option value="TRIFÁSICO 380V">Trifásico 380V</option>
                    <option value="BIVOLT">Bivolt</option>
                    <option value="N/A">N/A (Mecânico / Manual)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Potência (CV, HP, kW)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 5 CV, 15 kW, 2 HP..."
                    value={power}
                    onChange={e => setPower(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    RPM / Rotação
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 1750 RPM, 3500 RPM..."
                    value={rpm}
                    onChange={e => setRpm(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ano de Fabricação
                  </label>
                  <input
                    type="number"
                    placeholder="Ex: 2024"
                    value={manufactureYear}
                    onChange={e => setManufactureYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Equipamento Principal / Máquina Pai (Vínculo de Subativo)
                  </label>
                  <input
                    type="text"
                    list="parent-equipment-suggestions"
                    placeholder="Ex: Digite ou selecione a TAG da máquina principal..."
                    value={parentEquipment}
                    onChange={e => setParentEquipment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                  />
                  <datalist id="parent-equipment-suggestions">
                    {allAssets
                      .filter(a => a.category === 'MAQUINA' || a.category === 'EQUIPAMENTO_INDUSTRIAL' || !a.parentEquipment)
                      .map(a => (
                        <option key={a.id} value={a.tag}>
                          {a.tag} — {a.description} ({a.room || 'Geral'})
                        </option>
                      ))}
                  </datalist>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Vincule este motor, redutor ou bomba ao equipamento mecânico principal da planta.
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Grau de Criticidade Operacional
                  </label>
                  <select
                    value={criticality}
                    onChange={e => setCriticality(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="ALTA">Alta (Parada total de linha)</option>
                    <option value="MEDIA">Média (Gera gargalo)</option>
                    <option value="BAIXA">Baixa (Não compromete processo)</option>
                  </select>
                </div>
              </div>

              {/* Seção de Calibração */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={necessitaCalibracao}
                    onChange={e => setNecessitaCalibracao(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500"
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Este equipamento requer calibração metrológica periódica
                  </span>
                </label>

                {necessitaCalibracao && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Última Calibração
                      </label>
                      <input
                        type="date"
                        value={dataUltimaCalibracao}
                        onChange={e => setDataUltimaCalibracao(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Próxima Calibração
                      </label>
                      <input
                        type="date"
                        value={dataProximaCalibracao}
                        onChange={e => setDataProximaCalibracao(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Certificado Nº
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: RBC-2025/110"
                        value={certificadoCalibracao}
                        onChange={e => setCertificadoCalibracao(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Especificações Detalhadas & Ficha Técnica
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalhes adicionais de capacidades, dimensões, vazão, torque ou restrições de operação..."
                  value={especificacoes}
                  onChange={e => setEspecificacoes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* BLOCO 5: STATUS OPERACIONAL */}
          {currentBlock === 5 && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity size={16} className="text-emerald-500" />
                  5. Status Operacional & Conclusão
                </h4>
                <p className="text-xs text-slate-500">
                  Selecione o estado atual de operação do bem no chão de fábrica.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { key: 'ATIVO', label: 'Ativo / Em Operação', color: 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
                  { key: 'EM_MANUTENCAO', label: 'Em Manutenção', color: 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400' },
                  { key: 'PARADO', label: 'Parado Temporário', color: 'border-slate-500 bg-slate-500/10 text-slate-600 dark:text-slate-400' },
                  { key: 'SOBRESSALENTE', label: 'Sobressalente', color: 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400' },
                  { key: 'DESATIVADO', label: 'Inativo / Baixado', color: 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400' }
                ].map(st => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStatus(st.key as AssetStatus)}
                    className={`p-3 rounded-xl border-2 text-center text-xs font-bold transition cursor-pointer ${
                      status === st.key
                        ? st.color
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {(status === 'DESATIVADO' || status === 'BAIXADO') && (
                <div className="p-4 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-3 text-xs">
                  <h5 className="font-bold text-rose-600 dark:text-rose-400">
                    Informações de Baixa Patrimonial
                  </h5>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Destino do Ativo Baixado
                    </label>
                    <select
                      value={destination}
                      onChange={e => setDestination(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="ARMAZEM_INSERVIVEIS">Armazém de Inservíveis</option>
                      <option value="SUCATA_PEÇAS">Desmanche para Sucata / Peças</option>
                      <option value="VENDA">Leilão / Venda</option>
                      <option value="DESCARTE">Descarte Ecológico</option>
                      <option value="A_DEFINIR">A Definir pela Diretoria</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Motivo da Desativação / Baixa
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Descreva a razão da baixa (ex: Obsolescência técnica, quebra irreparável, etc.)..."
                      value={deactivationReason}
                      onChange={e => setDeactivationReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações Gerais de Cadastro
                </label>
                <textarea
                  rows={2}
                  placeholder="Informações adicionais para a equipe de manutenção ou patrimônio..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

        </form>

        {/* FOOTER CONTROLS */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            {currentBlock > 1 ? (
              <button
                type="button"
                onClick={() => setCurrentBlock(prev => prev - 1)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer flex items-center gap-1.5"
              >
                <ChevronLeft size={16} />
                <span>Bloco Anterior</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {currentBlock < 5 ? (
              <button
                type="button"
                onClick={() => setCurrentBlock(prev => prev + 1)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5"
              >
                <span>Próximo Bloco</span>
                <ChevronRight size={16} />
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Save size={16} />
              <span>{isSubmitting ? 'Salvando...' : editingAsset ? 'Atualizar Ativo' : 'Salvar Ativo'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};

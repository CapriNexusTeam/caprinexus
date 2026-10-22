import React, { useState, useRef, useMemo } from 'react';
import { 
  MercadoInternoProcesso, 
  MercadoInternoStageId, 
  MercadoInternoDocumento, 
  MercadoInternoDocType 
} from '../types';
import { MERCADO_INTERNO_STAGES, STAGE_MAP } from '../constants';
import { MercadoInternoService } from '../mercadoInternoService';
import { processAndOptimizeImage, formatFileSize } from '../imageOptimizer';
import { ClassificarDocumentoModal } from './ClassificarDocumentoModal';
import { 
  X, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Image as ImageIcon, 
  Files, 
  Upload, 
  Download, 
  Trash2, 
  Plus, 
  Check, 
  Calendar, 
  Truck, 
  History, 
  Edit3, 
  Save, 
  ExternalLink,
  Tag,
  MapPin,
  DollarSign,
  AlertCircle
} from 'lucide-react';

interface ProcessoDetalhesModalProps {
  isOpen: boolean;
  onClose: () => void;
  processo: MercadoInternoProcesso | null;
  onUpdate: (processo: MercadoInternoProcesso) => void;
  onDelete?: (processoId: string) => void;
  currentUser: string;
}

type TabAtiva = 'DADOS' | 'CHECKLIST' | 'DOCUMENTOS' | 'HISTORICO';

export const ProcessoDetalhesModal: React.FC<ProcessoDetalhesModalProps> = ({
  isOpen,
  onClose,
  processo,
  onUpdate,
  onDelete,
  currentUser
}) => {
  if (!isOpen || !processo) return null;

  const [activeTab, setActiveTab] = useState<TabAtiva>('DADOS');
  const [proc, setProc] = useState<MercadoInternoProcesso>(processo);

  // Sincroniza se a prop mudar
  React.useEffect(() => {
    setProc(processo);
  }, [processo]);

  // Cálculo dinâmico do progresso do Checklist (Requisito 17)
  const checklistTotal = proc.checklist?.length || 0;
  const checklistConcluidos = proc.checklist?.filter(c => c.isCompleted).length || 0;
  const checklistProgressoPct = checklistTotal > 0 
    ? Math.round((checklistConcluidos / checklistTotal) * 100) 
    : 0;

  // Estado do Estágio Atual
  const stageAtualDef = STAGE_MAP[proc.current_stage] || MERCADO_INTERNO_STAGES[0];

  // Mudança manual de Status (Requisitos 11 e 12)
  const handleStageChange = async (newStage: MercadoInternoStageId) => {
    if (newStage === proc.current_stage) return;
    try {
      const atualizado = await MercadoInternoService.changeStage(proc, newStage, currentUser);
      setProc(atualizado);
      onUpdate(atualizado);
    } catch (err) {
      console.error('Falha ao alterar status:', err);
    }
  };

  // Toggle do Checklist
  const handleToggleChecklist = async (itemId: string) => {
    try {
      const atualizado = await MercadoInternoService.toggleChecklistItem(proc, itemId, currentUser);
      setProc(atualizado);
      onUpdate(atualizado);
    } catch (err) {
      console.error('Falha ao marcar item do checklist:', err);
    }
  };

  // Adicionar item customizado no checklist (Requisito 16)
  const [novoItemLabel, setNovoItemLabel] = useState('');
  const [isAddingItem, setIsAddingItem] = useState(false);

  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoItemLabel.trim()) return;
    try {
      const atualizado = await MercadoInternoService.addCustomChecklistItem(proc, novoItemLabel.trim());
      setProc(atualizado);
      onUpdate(atualizado);
      setNovoItemLabel('');
      setIsAddingItem(false);
    } catch (err) {
      console.error('Falha ao adicionar item:', err);
    }
  };

  // Edição dos Dados Comerciais
  const [isEditingData, setIsEditingData] = useState(false);
  const [formData, setFormData] = useState({ ...proc });

  const handleSaveFormData = async () => {
    try {
      const atualizado: MercadoInternoProcesso = {
        ...proc,
        ...formData,
        atualizadoEm: new Date().toISOString()
      };
      await MercadoInternoService.persistProcesso(atualizado);
      setProc(atualizado);
      onUpdate(atualizado);
      setIsEditingData(false);
    } catch (err) {
      console.error('Falha ao salvar dados:', err);
    }
  };

  // Documentos: Upload, Drag & Drop e Classificação
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isClassifyModalOpen, setIsClassifyModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<MercadoInternoDocumento | null>(null);

  const handleFileSelect = (file: File) => {
    setPendingFile(file);
    setIsClassifyModalOpen(true);
  };

  const handleConfirmClassification = async (category: MercadoInternoDocType) => {
    if (!pendingFile) return;
    setIsClassifyModalOpen(false);
    setIsUploading(true);

    try {
      const optResult = await processAndOptimizeImage(pendingFile);

      const docPayload = {
        documentType: category,
        filename: pendingFile.name,
        mimeType: pendingFile.type || 'application/octet-stream',
        originalSize: optResult.originalSize,
        storedSize: optResult.storedSize,
        storageReference: optResult.dataUrl,
        thumbnailUrl: optResult.thumbnailUrl || undefined,
        uploadedBy: currentUser,
        uploadedAt: new Date().toISOString()
      };

      const atualizado = await MercadoInternoService.addDocumento(proc, docPayload);
      setProc(atualizado);
      onUpdate(atualizado);
    } catch (err) {
      console.error('Falha ao anexar documento:', err);
    } finally {
      setIsUploading(false);
      setPendingFile(null);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!window.confirm('Deseja realmente remover este documento?')) return;
    try {
      const atualizado = await MercadoInternoService.deleteDocumento(proc, docId);
      setProc(atualizado);
      onUpdate(atualizado);
    } catch (err) {
      console.error('Falha ao excluir documento:', err);
    }
  };

  // Agrupamento de documentos por categoria
  const docsGuia = useMemo(() => proc.documentos?.filter(d => d.documentType === 'GUIA') || [], [proc.documentos]);
  const docsArte = useMemo(() => proc.documentos?.filter(d => d.documentType === 'ARTE') || [], [proc.documentos]);
  const docsOutros = useMemo(() => proc.documentos?.filter(d => d.documentType === 'OUTROS') || [], [proc.documentos]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[94vh] max-h-[900px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="processo-detalhes-title"
      >
        {/* ============================================================ */}
        {/* CABEÇALHO DO PROCESSO: [CONTRATO] - [CLIENTE] + STATUS + PROGRESSO */}
        {/* ============================================================ */}
        <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 shrink-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            {/* Título Automático e Identificação */}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                  Mercado Interno
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  ID: {proc.id}
                </span>
                {proc.numeroGuia && (
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    Guia: {proc.numeroGuia}
                  </span>
                )}
              </div>
              <h2 id="processo-detalhes-title" className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 mt-1 truncate">
                {proc.contrato} — {proc.cliente}
              </h2>
            </div>

            {/* Ações Topo: Fechar */}
            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Barra de Status Atual e Progresso do Checklist */}
          <div className="mt-4 pt-4 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Seletor de Status (Requisito 9, 10, 11) */}
            <div className="flex items-center gap-2 flex-wrap">
              <label htmlFor="select-status-proc" className="text-xs font-bold text-slate-600 dark:text-slate-400 shrink-0">
                Status Atual:
              </label>
              <select
                id="select-status-proc"
                value={proc.current_stage}
                onChange={e => handleStageChange(e.target.value as MercadoInternoStageId)}
                className="px-3 py-1.5 rounded-xl text-xs font-black bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xs focus:ring-2 focus:ring-teal-500 cursor-pointer max-w-full sm:max-w-md"
              >
                {MERCADO_INTERNO_STAGES.map(stage => (
                  <option key={stage.id} value={stage.id}>
                    {stage.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Progresso do Checklist (Requisito 17) */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Checklist: <strong className="text-slate-900 dark:text-slate-100">{checklistConcluidos}/{checklistTotal}</strong>
              </span>
              <div className="w-28 sm:w-36 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div 
                  className="h-full bg-teal-500 rounded-full transition-all duration-300"
                  style={{ width: `${checklistProgressoPct}%` }}
                />
              </div>
              <span className="text-xs font-black text-teal-600 dark:text-teal-400 min-w-9">
                {checklistProgressoPct}%
              </span>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* NAVEGAÇÃO DE ABAS: DADOS, CHECKLIST, DOCUMENTOS, HISTÓRICO */}
        {/* ============================================================ */}
        <div className="flex items-center px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 overflow-x-auto gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('DADOS')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === 'DADOS'
                ? 'border-teal-500 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileText size={15} />
            <span>Dados e Informações Comerciais</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CHECKLIST')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === 'CHECKLIST'
                ? 'border-teal-500 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>Checklist Operacional ({checklistConcluidos}/{checklistTotal})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('DOCUMENTOS')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === 'DOCUMENTOS'
                ? 'border-teal-500 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Files size={15} />
            <span>Documentos ({proc.documentos?.length || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('HISTORICO')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === 'HISTORICO'
                ? 'border-teal-500 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <History size={15} />
            <span>Histórico de Auditoria</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* CORPO DA MODAL COM SCROLL */}
        {/* ============================================================ */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 dark:bg-slate-950/30">
          {/* ============================================================ */}
          {/* ABA 1: DADOS E INFORMAÇÕES COMERCIAIS */}
          {/* ============================================================ */}
          {activeTab === 'DADOS' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    Informações Comerciais do Processo
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Dados estruturados do contrato e operação de embarque
                  </p>
                </div>
                {!isEditingData ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({ ...proc });
                      setIsEditingData(true);
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Edit3 size={14} />
                    <span>Editar Informações</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingData(false)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveFormData}
                      className="px-4 py-1.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save size={14} />
                      <span>Salvar</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Grid dos Campos Comerciais (Requisitos 5 e 6) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                {/* Contrato */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Contrato
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.contrato}
                      onChange={e => setFormData({ ...formData, contrato: e.target.value.toUpperCase() })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                    />
                  ) : (
                    <p className="text-xs font-black text-slate-900 dark:text-slate-100 mt-1 font-mono">
                      {proc.contrato || '—'}
                    </p>
                  )}
                </div>

                {/* Cliente */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Cliente
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.cliente}
                      onChange={e => setFormData({ ...formData, cliente: e.target.value.toUpperCase() })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                    />
                  ) : (
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 truncate" title={proc.cliente}>
                      {proc.cliente || '—'}
                    </p>
                  )}
                </div>

                {/* Quantidade */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Quantidade
                  </span>
                  {isEditingData ? (
                    <input
                      type="number"
                      step="any"
                      value={formData.quantidade ?? ''}
                      onChange={e => setFormData({ ...formData, quantidade: e.target.value ? parseFloat(e.target.value) : null })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-black text-teal-600 dark:text-teal-400 mt-1">
                      {proc.quantidade != null ? `${proc.quantidade.toLocaleString('pt-BR')} sacas` : '—'}
                    </p>
                  )}
                </div>

                {/* Saldo */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Saldo
                  </span>
                  {isEditingData ? (
                    <input
                      type="number"
                      step="any"
                      value={formData.saldo ?? ''}
                      onChange={e => setFormData({ ...formData, saldo: e.target.value ? parseFloat(e.target.value) : null })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-1">
                      {proc.saldo != null ? `${proc.saldo.toLocaleString('pt-BR')} sacas` : '—'}
                    </p>
                  )}
                </div>

                {/* Embalagem */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Embalagem
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.embalagem || ''}
                      onChange={e => setFormData({ ...formData, embalagem: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.embalagem || '—'}
                    </p>
                  )}
                </div>

                {/* Embarque Previsto */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Embarque Previsto
                  </span>
                  {isEditingData ? (
                    <input
                      type="date"
                      value={formData.embarquePrevisto || ''}
                      onChange={e => setFormData({ ...formData, embarquePrevisto: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                      <Calendar size={13} className="text-teal-500" />
                      <span>{proc.embarquePrevisto ? new Date(proc.embarquePrevisto + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</span>
                    </p>
                  )}
                </div>

                {/* Destino Final */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Destino Final
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.destinoFinal || ''}
                      onChange={e => setFormData({ ...formData, destinoFinal: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                      <MapPin size={13} className="text-teal-500" />
                      <span>{proc.destinoFinal || '—'}</span>
                    </p>
                  )}
                </div>

                {/* Qualidade */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Qualidade
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.qualidade || ''}
                      onChange={e => setFormData({ ...formData, qualidade: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.qualidade || '—'}
                    </p>
                  )}
                </div>

                {/* Preço */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Preço
                  </span>
                  {isEditingData ? (
                    <input
                      type="number"
                      step="0.01"
                      value={formData.preco ?? ''}
                      onChange={e => setFormData({ ...formData, preco: e.target.value ? parseFloat(e.target.value) : null })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.preco != null ? `R$ ${proc.preco.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}
                    </p>
                  )}
                </div>

                {/* NY 'C' */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    NY 'C'
                  </span>
                  {isEditingData ? (
                    <input
                      type="number"
                      step="0.01"
                      value={formData.nyC ?? ''}
                      onChange={e => setFormData({ ...formData, nyC: e.target.value ? parseFloat(e.target.value) : null })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.nyC != null ? `${proc.nyC}` : '—'}
                    </p>
                  )}
                </div>

                {/* USD / BRL */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    USD/BRL
                  </span>
                  {isEditingData ? (
                    <input
                      type="number"
                      step="0.0001"
                      value={formData.usdBrl ?? ''}
                      onChange={e => setFormData({ ...formData, usdBrl: e.target.value ? parseFloat(e.target.value) : null })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.usdBrl != null ? `${proc.usdBrl.toFixed(4)}` : '—'}
                    </p>
                  )}
                </div>

                {/* Marcação de Sacaria */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Marcação de Sacaria
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.marcacaoSacaria || ''}
                      onChange={e => setFormData({ ...formData, marcacaoSacaria: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.marcacaoSacaria || '—'}
                    </p>
                  )}
                </div>

                {/* Peneira */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Peneira
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.peneira || ''}
                      onChange={e => setFormData({ ...formData, peneira: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.peneira || '—'}
                    </p>
                  )}
                </div>

                {/* Tipo */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Tipo
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.tipo || ''}
                      onChange={e => setFormData({ ...formData, tipo: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.tipo || '—'}
                    </p>
                  )}
                </div>

                {/* Certificado */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Certificado
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.certificado || ''}
                      onChange={e => setFormData({ ...formData, certificado: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.certificado || '—'}
                    </p>
                  )}
                </div>

                {/* Forma de Pagamento */}
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Forma de Pagamento
                  </span>
                  {isEditingData ? (
                    <input
                      type="text"
                      value={formData.formaPagamento || ''}
                      onChange={e => setFormData({ ...formData, formaPagamento: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                      {proc.formaPagamento || '—'}
                    </p>
                  )}
                </div>
              </div>

              {/* Endereço de Entrega e Contato */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Endereço de Entrega
                  </span>
                  {isEditingData ? (
                    <textarea
                      rows={2}
                      value={formData.enderecoEntrega || ''}
                      onChange={e => setFormData({ ...formData, enderecoEntrega: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs text-slate-800 dark:text-slate-200 mt-1">
                      {proc.enderecoEntrega || '—'}
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    Contato para Nota Fiscal e Boleto
                  </span>
                  {isEditingData ? (
                    <textarea
                      rows={2}
                      value={formData.contatoNfBoleto || ''}
                      onChange={e => setFormData({ ...formData, contatoNfBoleto: e.target.value })}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  ) : (
                    <p className="text-xs text-slate-800 dark:text-slate-200 mt-1">
                      {proc.contatoNfBoleto || '—'}
                    </p>
                  )}
                </div>
              </div>

              {/* Observações Gerais */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  Observações Gerais
                </span>
                {isEditingData ? (
                  <textarea
                    rows={3}
                    value={formData.observacoes || ''}
                    onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                ) : (
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                    {proc.observacoes || 'Nenhuma observação registrada.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ABA 2: CHECKLIST OPERACIONAL (15 PADRÃO + ADICIONAIS) */}
          {/* ============================================================ */}
          {activeTab === 'CHECKLIST' && (
            <div className="space-y-4 max-w-3xl mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    Checklist de Acompanhamento Operacional
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {checklistConcluidos} de {checklistTotal} etapas concluídas ({checklistProgressoPct}%)
                  </p>
                </div>
                {!isAddingItem ? (
                  <button
                    type="button"
                    onClick={() => setIsAddingItem(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-300 dark:border-teal-700 flex items-center gap-1.5 cursor-pointer hover:bg-teal-100 transition-colors"
                  >
                    <Plus size={14} />
                    <span>Adicionar Item</span>
                  </button>
                ) : null}
              </div>

              {/* Formulário para Novo Item Customizado (Requisito 16) */}
              {isAddingItem && (
                <form onSubmit={handleAddCustomItem} className="p-3.5 rounded-2xl bg-teal-50/50 dark:bg-teal-950/30 border border-teal-500/30 flex items-center gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Nome do item personalizado..."
                    value={novoItemLabel}
                    onChange={e => setNovoItemLabel(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-teal-600 text-white cursor-pointer hover:bg-teal-500 shadow-xs"
                  >
                    Adicionar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingItem(false);
                      setNovoItemLabel('');
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </form>
              )}

              {/* Lista dos Itens de Checklist */}
              <div className="space-y-2">
                {proc.checklist?.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => handleToggleChecklist(item.id)}
                    className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer select-none ${
                      item.isCompleted
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Checkbox Visual */}
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        item.isCompleted
                          ? 'bg-emerald-500 border-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                      }`}>
                        {item.isCompleted && <Check size={14} />}
                      </div>

                      <div className="min-w-0">
                        <span className={`text-xs font-bold block truncate ${
                          item.isCompleted ? 'line-through text-slate-500 dark:text-slate-400' : ''
                        }`}>
                          {item.sortOrder}. {item.label}
                        </span>
                        {item.isCompleted && item.completedBy && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                            Concluído por {item.completedBy} em {item.completedAt ? new Date(item.completedAt).toLocaleDateString('pt-BR') : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {!item.isDefault && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                        Personalizado
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ABA 3: DOCUMENTOS (GUIA, ARTE, OUTROS DOCUMENTOS) */}
          {/* ============================================================ */}
          {activeTab === 'DOCUMENTOS' && (
            <div className="space-y-6">
              {/* Área de Drop e Seleção de Arquivo */}
              <div
                onDragOver={e => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => {
                  e.preventDefault();
                  setIsDragging(false);
                  const files = e.dataTransfer.files;
                  if (files && files.length > 0) {
                    handleFileSelect(files[0]);
                  }
                }}
                className={`p-6 sm:p-8 rounded-3xl border-2 border-dashed transition-all text-center flex flex-col items-center justify-center ${
                  isDragging
                    ? 'border-teal-500 bg-teal-500/10'
                    : 'border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 hover:border-teal-400'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={e => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFileSelect(e.target.files[0]);
                      e.target.value = '';
                    }
                  }}
                  accept=".pdf, image/png, image/jpeg, image/webp"
                  className="hidden"
                />

                <div className="w-14 h-14 rounded-2xl bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3">
                  <Upload size={24} />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isUploading ? 'Processando e otimizando documento...' : 'Arraste e solte o arquivo aqui'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                  Suporte para Guia (PDF), Arte de Sacaria (PNG/JPG com otimização lossless) e Outros Documentos.
                </p>

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-60"
                >
                  <Plus size={15} />
                  <span>Selecionar do Dispositivo</span>
                </button>
              </div>

              {/* Categorias de Documentos Consolidadas (Requisito 20) */}
              <div className="space-y-6">
                {/* 1. SEÇÃO GUIA */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <FileText size={18} className="text-indigo-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      1. Guia ({docsGuia.length})
                    </h4>
                  </div>

                  {docsGuia.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">
                      Nenhuma Guia anexada neste processo ainda.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {docsGuia.map(doc => (
                        <div key={doc.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                              <FileText size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={doc.filename}>
                                {doc.filename}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {formatFileSize(doc.storedSize)} • {new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <a
                              href={doc.storageReference}
                              download={doc.filename}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-teal-600"
                              title="Baixar Guia"
                            >
                              <Download size={15} />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                              title="Excluir Guia"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. SEÇÃO ARTE */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <ImageIcon size={18} className="text-purple-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      2. Arte de Sacaria / Rótulo ({docsArte.length})
                    </h4>
                  </div>

                  {docsArte.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">
                      Nenhuma Arte de Sacaria anexada neste processo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {docsArte.map(doc => (
                        <div key={doc.id} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-2 overflow-hidden">
                          {/* Preview Leve com Thumbnail Otimizado */}
                          <div 
                            onClick={() => setPreviewDoc(doc)}
                            className="w-full h-32 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer relative group flex items-center justify-center border border-slate-200 dark:border-slate-700"
                          >
                            <img 
                              src={doc.thumbnailUrl || doc.storageReference} 
                              alt={doc.filename}
                              className="w-full h-full object-contain p-1"
                            />
                            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                              <ExternalLink size={14} />
                              <span>Ampliar</span>
                            </div>
                          </div>

                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={doc.filename}>
                              {doc.filename}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {formatFileSize(doc.storedSize)} • {new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}
                            </p>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <a
                              href={doc.storageReference}
                              download={doc.filename}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-purple-600"
                              title="Baixar Arte Original em Alta Resolução"
                            >
                              <Download size={15} />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                              title="Excluir Arte"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. SEÇÃO OUTROS DOCUMENTOS */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    <Files size={18} className="text-teal-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      3. Outros Documentos ({docsOutros.length})
                    </h4>
                  </div>

                  {docsOutros.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">
                      Nenhum outro documento anexado.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {docsOutros.map(doc => (
                        <div key={doc.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                              <Files size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={doc.filename}>
                                {doc.filename}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {formatFileSize(doc.storedSize)} • {new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <a
                              href={doc.storageReference}
                              download={doc.filename}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-teal-600"
                              title="Baixar Documento"
                            >
                              <Download size={15} />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                              title="Excluir Documento"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ABA 4: HISTÓRICO DE AUDITORIA */}
          {/* ============================================================ */}
          {activeTab === 'HISTORICO' && (
            <div className="space-y-4 max-w-3xl mx-auto">
              <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  Rastreabilidade e Histórico de Estágios
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Registro cronológico de todas as transições operacionais do processo
                </p>
              </div>

              {proc.historico?.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4">Nenhum evento no histórico.</p>
              ) : (
                <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 space-y-6 py-2">
                  {proc.historico?.map((item, idx) => {
                    const toDef = STAGE_MAP[item.toStage];
                    const fromDef = item.fromStage ? STAGE_MAP[item.fromStage] : null;

                    return (
                      <div key={item.id} className="relative pl-6">
                        {/* Ponto da Timeline */}
                        <div className="absolute -left-2 top-1 w-4 h-4 rounded-full bg-teal-500 border-2 border-white dark:border-slate-900" />

                        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {toDef ? toDef.label : item.toStage}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {new Date(item.changedAt).toLocaleString('pt-BR')}
                            </span>
                          </div>

                          {fromDef && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Transição de: <em>{fromDef.shortLabel}</em> para <em>{toDef?.shortLabel || item.toStage}</em>
                            </p>
                          )}

                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 pt-1">
                            <span>Operador:</span>
                            <strong className="text-slate-700 dark:text-slate-300">{item.changedBy}</strong>
                            {item.observacao && <span>• {item.observacao}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal de Classificação de Documentos */}
        <ClassificarDocumentoModal
          isOpen={isClassifyModalOpen}
          onClose={() => {
            setIsClassifyModalOpen(false);
            setPendingFile(null);
          }}
          file={pendingFile}
          onConfirm={handleConfirmClassification}
        />

        {/* Modal Preview de Imagem / Arte */}
        {previewDoc && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in">
            <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="absolute -top-10 right-0 text-white hover:text-slate-300 p-2 cursor-pointer"
                aria-label="Fechar visualização"
              >
                <X size={24} />
              </button>
              <img 
                src={previewDoc.storageReference} 
                alt={previewDoc.filename}
                className="max-h-[80vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-700"
              />
              <div className="mt-3 text-center text-white">
                <p className="text-xs font-bold">{previewDoc.filename}</p>
                <p className="text-[11px] text-slate-400">{formatFileSize(previewDoc.storedSize)}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx
// Modal de Abertura Oficial e Integrada da NCAC 2 (Não Conformidade)
// Totalmente integrado com Cadastros, Registro Patrimonial, O.S. e Lista Mestre

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Check,
  Calendar,
  User,
  Building2,
  FileText,
  ShieldAlert,
  Layers,
  ShieldCheck,
  Clock,
  Send,
  Paperclip,
  Wrench,
  ChevronDown,
  ChevronUp,
  Sparkles,
  MapPin,
  ExternalLink,
  ArrowRight,
  Cpu,
  Camera,
  Image as ImageIcon,
  ClipboardPaste,
  Clipboard,
  Trash2,
  Loader2,
  TrendingUp,
  UserCheck,
  Compass,
  Bookmark,
  Save,
  Search,
  Plus,
  Tag,
  Package,
  Settings,
  Sliders
} from 'lucide-react';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import {
  NcAc2Record,
  NcAc2Type,
  NcAc2Severity,
  NcAc2Origin,
  NcAc2Disposicao,
  NcAc2Setor,
  NcAc2Local,
  NcAc2OrigemItem,
  NcAc2NotificacaoItem,
  NcAc2FmeaItem,
  NCAC2_SETORES_HOMOLOGADOS,
  NcAc2EvidenciaItem,
  NcAc2CustomSlaConfig,
  NcAc2DisposicaoItem,
  NcAc2TipoFalhaItem
} from '../../../types/ncAc2Types';
import {
  loadStoredNcAc2Setores,
  INITIAL_NCAC2_SETORES,
  loadStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  adicionarDisposicaoSeInedita,
  adicionarLocalSeInedito,
  adicionarSetorSeInedito,
  adicionarOrigemSeInedita,
  adicionarTipoFalhaSeInedito,
  notifyNcAc2CadastrosUpdated,
  loadStoredNcAc2TiposFalha,
  addNcAc2Log,
  criarOsVinculadaNc,
  loadPatrimonioEquipamentos,
  isValidEvidenceUrl,
  saveStoredNcAc2Notificacoes,
  loadStoredNcAc2Notificacoes,
  generateNextNcAc2NumRegistro,
  allocateNextNcAc2NumRegistro,
  validateAndEnsureUniqueNcAc2NumRegistro,
  loadStoredNcAc2Records,
  getLocalDateStr,
  encontrarOcorrenciasSemelhantes,
  recomendarNivelNc,
  NCAC2_FOTOS_CONFIG,
  uploadNcAc2FotoEvidencia,
  uploadNcAc2ArquivoEvidencia,
  deleteNcAc2FotoEvidencia,
  isNcAc2TestRecord
} from '../../../services/ncAc2Data';
import {
  calculateBusinessDeadline,
  parseDateSafe,
  formatCustomSlaJornada,
  CustomSlaConfig
} from '../../../services/businessTimeService';

interface NcAc2NovaOcorrenciaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: NcAc2Record) => Promise<{ success: boolean; isRemoteConfirmed: boolean; error?: string } | void> | void;
  initialTipo?: NcAc2Type;
  setores?: NcAc2Setor[];
  locais?: NcAc2Local[];
  origens?: NcAc2OrigemItem[];
  disposicoes?: NcAc2DisposicaoItem[];
  tiposFalha?: NcAc2TipoFalhaItem[];
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  records?: NcAc2Record[];
  totalExistingRecords?: number;
  onNavigateAfterSave?: (tab: 'lista_mestre' | 'analises' | 'plano_5w2h' | 'tratamento', recordId: string) => void;
}


interface SearchableSelectBoxOption {
  id: string;
  nome: string;
  descricao?: string;
  badge?: string;
}

interface SearchableSelectBoxProps {
  label: string;
  icon?: React.ReactNode;
  infoCount?: string;
  value: string;
  onChange: (val: string) => void;
  options: SearchableSelectBoxOption[];
  placeholder?: string;
  required?: boolean;
  emptyNotFoundMessage?: string;
  onAddNew?: (newValue: string) => Promise<string | void> | string | void;
}

const SearchableSelectBox: React.FC<SearchableSelectBoxProps> = ({
  label,
  icon,
  infoCount,
  value,
  onChange,
  options,
  placeholder = 'Selecione...',
  required = false,
  emptyNotFoundMessage,
  onAddNew
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const normalizedSearch = search.trim().toLowerCase().replace(/\s+/g, ' ');
  const hasExactMatch = useMemo(() => {
    if (!normalizedSearch) return false;
    return options.some(o => o.nome.trim().toLowerCase().replace(/\s+/g, ' ') === normalizedSearch);
  }, [options, normalizedSearch]);
  const showAddNew = Boolean(normalizedSearch && !hasExactMatch);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options;
    return options.filter(o =>
      o.nome.toLowerCase().includes(term)
    );
  }, [options, search]);

  return (
    <div className="relative" ref={containerRef}>
      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
        <span className="flex items-center gap-1">
          {icon}
          <span>{label}</span>
          {required && <span className="text-rose-500">*</span>}
        </span>
        {infoCount && (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
            {infoCount}
          </span>
        )}
      </label>

      {/* Caixa do Seletor */}
      <div
        onClick={() => setIsOpen(prev => !prev)}
        className="relative flex items-center justify-between w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors cursor-pointer select-none"
      >
        <span className={`text-xs truncate ${value ? 'font-bold text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}>
          {value || placeholder}
        </span>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          {value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              title="Limpar seleção"
            >
              <X size={13} />
            </button>
          )}
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-emerald-500' : ''}`}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Menu Dropdown com Rolagem no Quadrado */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-fadeIn">
          {/* Campo de Busca Rápida */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center gap-2">
            <Search size={13} className="text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Digitar para filtrar..."
              className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-200 outline-none placeholder:text-slate-400"
              onClick={(e) => e.stopPropagation()}
            />
            {search && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearch('');
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Lista com rolagem suave no quadrado */}
          <div className="max-h-56 overflow-y-auto overscroll-contain py-1">
            {filtered.length === 0 ? (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {search.trim() ? (emptyNotFoundMessage || 'Nenhum resultado encontrado') : 'Nenhum item cadastrado'}
                </p>
                {showAddNew && (
                  <button
                    type="button"
                    onClick={async () => {
                      const val = search.trim();
                      if (onAddNew) {
                        await onAddNew(val);
                      } else {
                        onChange(val);
                      }
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className="w-full text-center px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-lg border border-emerald-200 dark:border-emerald-800/80 cursor-pointer transition-colors shadow-sm"
                  >
                    Adicionar &quot;{search.trim()}&quot;
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Opção prioritária "Adicionar" no TOPO da lista quando o termo ainda não existe */}
                {showAddNew && (
                  <button
                    type="button"
                    onClick={async () => {
                      const val = search.trim();
                      if (onAddNew) {
                        await onAddNew(val);
                      } else {
                        onChange(val);
                      }
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className="w-full text-left px-3 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between border-b border-emerald-200 dark:border-emerald-800/80 cursor-pointer sticky top-0 z-10 shadow-sm"
                  >
                    <span className="truncate">Adicionar &quot;{search.trim()}&quot;</span>
                  </button>
                )}

                {filtered.map((item) => {
                  const isSelected = item.nome === value;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onChange(item.nome);
                        setIsOpen(false);
                        setSearch('');
                      }}
                      className={`w-full text-left px-3 py-2 transition-colors flex items-center justify-between gap-2 border-b border-slate-100/50 dark:border-slate-800/50 last:border-b-0 cursor-pointer ${isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300'
                        }`}
                    >
                      <div className="truncate">
                        <div className="text-xs flex items-center gap-1.5 truncate">
                          <span>{item.nome}</span>
                          {item.badge && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.descricao && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-normal">
                            {item.descricao}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const NcAc2NovaOcorrenciaModal: React.FC<NcAc2NovaOcorrenciaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTipo = 'NC',
  setores,
  locais,
  origens,
  disposicoes,
  tiposFalha,
  currentUser,
  records,
  totalExistingRecords = 0,
  onNavigateAfterSave
}) => {
  const currentUserName = currentUser?.name || currentUser?.email?.split('@')[0] || 'Gestor da Qualidade';
  const hojeStr = getLocalDateStr();
  const agoraStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // Sincronização em tempo real de cadastros oficiais globais (Setores, Locais, Origens, Disposições, Tipos de Falha)
  const [liveSetores, setLiveSetores] = useState<NcAc2Setor[]>(() => (setores && setores.length > 0 ? setores : loadStoredNcAc2Setores()));
  const [liveLocais, setLiveLocais] = useState<NcAc2Local[]>(() => (locais && locais.length > 0 ? locais : loadStoredNcAc2Locais()));
  const [liveOrigens, setLiveOrigens] = useState<NcAc2OrigemItem[]>(() => (origens && origens.length > 0 ? origens : loadStoredNcAc2Origens()));
  const [liveDisposicoes, setLiveDisposicoes] = useState<NcAc2DisposicaoItem[]>(() => (disposicoes && disposicoes.length > 0 ? disposicoes : loadStoredNcAc2Disposicoes()));
  const [liveTiposFalha, setLiveTiposFalha] = useState<NcAc2TipoFalhaItem[]>(() => (tiposFalha && tiposFalha.length > 0 ? tiposFalha : loadStoredNcAc2TiposFalha()));

  useEffect(() => {
    if (setores && setores.length > 0) setLiveSetores(setores);
  }, [setores]);

  useEffect(() => {
    if (locais && locais.length > 0) setLiveLocais(locais);
  }, [locais]);

  useEffect(() => {
    if (origens && origens.length > 0) setLiveOrigens(origens);
  }, [origens]);

  useEffect(() => {
    if (disposicoes && disposicoes.length > 0) setLiveDisposicoes(disposicoes);
  }, [disposicoes]);

  useEffect(() => {
    if (tiposFalha && tiposFalha.length > 0) setLiveTiposFalha(tiposFalha);
  }, [tiposFalha]);

  useEffect(() => {
    const handleSync = () => {
      setLiveSetores(loadStoredNcAc2Setores());
      setLiveLocais(loadStoredNcAc2Locais());
      setLiveOrigens(loadStoredNcAc2Origens());
      setLiveDisposicoes(loadStoredNcAc2Disposicoes());
      setLiveTiposFalha(loadStoredNcAc2TiposFalha());
    };
    window.addEventListener('capri_ncac2_cadastros_updated', handleSync);
    return () => window.removeEventListener('capri_ncac2_cadastros_updated', handleSync);
  }, []);

  // Rascunho Persistente (Salvar e voltar de onde parou para NC e OM)
  const draftKey = `capri_ncac2_draft_${initialTipo || 'NC'}`;
  const [hasDraft, setHasDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [toastDraftMsg, setToastDraftMsg] = useState<string | null>(null);
  const [draftRecordId, setDraftRecordId] = useState<string | null>(null);


  // 1. Setores obtidos dinamicamente da aba Cadastros (Source of Truth Oficial)
  const setoresDisponiveis = useMemo(() => {
    const lista = liveSetores !== undefined ? liveSetores : loadStoredNcAc2Setores();
    const ativos = lista.filter(s => s.ativo !== false);
    return [...ativos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  }, [liveSetores]);

  // 2. Máquinas cadastradas no Registro Patrimonial sincronizadas em tempo real
  const { data: assetsPatrimonioData } = useFirestoreCollection<any>('inventario_patrimonial', { initialData: [] });

  const equipamentosPatrimonio = useMemo(() => {
    const map = new Map<string, any>();

    // Base local e padrão do sistema
    const baseLocal = loadPatrimonioEquipamentos();
    baseLocal.forEach(eq => {
      if (eq.tag) map.set(eq.tag, eq);
    });

    // Registros ao vivo do Registro Patrimonial no Firestore
    if (assetsPatrimonioData && assetsPatrimonioData.length > 0) {
      assetsPatrimonioData.forEach(a => {
        const tag = a.tag || a.id;
        if (tag) {
          map.set(tag, {
            id: a.id,
            tag,
            description: a.description || a.name || 'Equipamento',
            room: a.room,
            macroArea: a.macroArea,
            status: a.status
          });
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => (a.tag || '').localeCompare(b.tag || '', 'pt-BR', { numeric: true }));
  }, [assetsPatrimonioData, isOpen]);

  // 3. Cadastros Oficiais como fonte exclusiva dos formulários (Item 12)
  const locaisDisponiveis = useMemo(() => {
    const base = (locais && locais.length > 0) ? locais : loadStoredNcAc2Locais();
    return base.filter(l => l.ativo);
  }, [locais, isOpen]);
  const origensDisponiveis = useMemo(() => loadStoredNcAc2Origens().filter(o => o.ativo), []);
  const disposicoesDisponiveis = useMemo(() => loadStoredNcAc2Disposicoes().filter(d => d.ativo), []);
  const tiposFalhaDisponiveis = useMemo(() => loadStoredNcAc2TiposFalha().filter(tf => tf.ativo), []);

  // --- ESTADOS DO FORMULÁRIO (CHÃO DE FÁBRICA) ---
  const [titulo, setTitulo] = useState('');
  const [descricaoDesvio, setDescricaoDesvio] = useState('');
  const [dataOcorrido, setDataOcorrido] = useState(hojeStr);
  // Setor emitente e destino iniciam sempre vazios conforme solicitação
  const [setorEmitente, setSetorEmitente] = useState<string>('');
  const [setorDestino, setSetorDestino] = useState<string>('');
  const [departamento, setDepartamento] = useState<string>('');
  const [localEspecifico, setLocalEspecifico] = useState<string>('');
  const [localOcorrido, setLocalOcorrido] = useState<string>('');
  const [atividade, setAtividade] = useState<string>('');
  const [gravidade, setGravidade] = useState<NcAc2Severity>('Média');
  const [tipo, setTipo] = useState<NcAc2Type>(initialTipo || 'NC');

  useEffect(() => {
    if (isOpen && initialTipo) {
      setTipo(initialTipo);
    }
  }, [isOpen, initialTipo]);

  const isOM = tipo === 'OM';
  const [responsavelInicial, setResponsavelInicial] = useState('');
  const [prazoInicio, setPrazoInicio] = useState('');
  const [prazoInicial, setPrazoInicial] = useState('');
  const [tipoFalha, setTipoFalha] = useState('');

  // Configuração Personalizada de SLA no Item 4 (Padrão: 48h úteis, Seg-Sex, 07:30 às 17:30, ignora feriados)
  const [isConfigSlaExpanded, setIsConfigSlaExpanded] = useState(false);

  const handleToggleConfigSla = () => {
    setIsConfigSlaExpanded(prev => !prev);
    if (!slaCustomAtivo && !isConfigSlaExpanded) {
      setSlaCustomAtivo(true);
    }
  };
  const [slaCustomAtivo, setSlaCustomAtivo] = useState(false);
  const [slaHorasUteis, setSlaHorasUteis] = useState<number>(48);
  const [slaDiasUteis, setSlaDiasUteis] = useState<number[]>([1, 2, 3, 4, 5]);
  const [slaHoraInicio, setSlaHoraInicio] = useState<string>('07:30');
  const [slaHoraFim, setSlaHoraFim] = useState<string>('17:30');
  const [slaIgnoraFeriados, setSlaIgnoraFeriados] = useState<boolean>(true);

  // Cálculo da prévia de prazo do SLA em tempo real
  const slaPreviewResult = useMemo(() => {
    try {
      const startDt = prazoInicio ? parseDateSafe(prazoInicio) : new Date();
      const cfg: CustomSlaConfig | undefined = slaCustomAtivo ? {
        requiredBusinessHours: slaHorasUteis,
        workingDays: slaDiasUteis,
        startHour: parseInt(slaHoraInicio.split(':')[0], 10) || 7,
        startMinute: parseInt(slaHoraInicio.split(':')[1], 10) || 30,
        endHour: parseInt(slaHoraFim.split(':')[0], 10) || 17,
        endMinute: parseInt(slaHoraFim.split(':')[1], 10) || 30,
        ignoreHolidays: slaIgnoraFeriados
      } : undefined;
      const deadline = calculateBusinessDeadline(startDt, cfg?.requiredBusinessHours ?? 48, cfg);
      return {
        deadline,
        jornadaTxt: formatCustomSlaJornada(cfg),
        horasUteis: cfg?.requiredBusinessHours ?? 48
      };
    } catch {
      return null;
    }
  }, [prazoInicio, slaCustomAtivo, slaHorasUteis, slaDiasUteis, slaHoraInicio, slaHoraFim, slaIgnoraFeriados]);
  const [fotosEvidencias, setFotosEvidencias] = useState<Array<{
    id: string;
    file: File;
    previewUrl: string;
    descricao: string;
    tamanhoBytes: number;
  }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const formScrollRef = useRef<HTMLFormElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const [isDraggingOverEvidencias, setIsDraggingOverEvidencias] = useState(false);
  const [pasteFeedbackMsg, setPasteFeedbackMsg] = useState<string | null>(null);

  // Ação imediata livre ("O que você fez imediatamente?")
  const [acaoImediataTexto, setAcaoImediataTexto] = useState('');
  const [impactoCusto, setImpactoCusto] = useState('');

  // 1.2 Lote e Quantidade separados
  const [lote, setLote] = useState('');
  const [quantidade, setQuantidade] = useState('');

  // 1.3 Disposição do Lote / Produto com seleção predefinida (inicia vazio para escolha consciente)
  const [disposicao, setDisposicao] = useState<NcAc2Disposicao>('' as any);
  const [disposicaoDescricaoOutro, setDisposicaoDescricaoOutro] = useState('');

  // 1.4 Origem do Desvio consolidada e condicionais (inicia vazio conforme homologação)
  const [origem, setOrigem] = useState<NcAc2Origin>('' as any);
  const [origemEmpresa, setOrigemEmpresa] = useState('');
  const [origemContexto, setOrigemContexto] = useState('');

  // 1.5 Evidências e Fotos
  const [evidenciasAnexo, setEvidenciasAnexo] = useState('');

  // 2. Ocorrências envolvendo máquinas (Registro Patrimonial & O.S.)
  const [envolveMaquina, setEnvolveMaquina] = useState(false);
  const [selectedEquipamentoTag, setSelectedEquipamentoTag] = useState('');
  const [tipoFalhaMaquina, setTipoFalhaMaquina] = useState<'Mecânica' | 'Elétrica' | 'Operacional' | 'Outra'>('Mecânica');
  const [descricaoFalhaMaquina, setDescricaoFalhaMaquina] = useState('');
  const [gerarOsSimultanea, setGerarOsSimultanea] = useState(false);

  // Acordeão de campos complementares
  const [showAvancado, setShowAvancado] = useState(false);

  // Estados de controle e feedback
  const [erro, setErro] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgressState, setUploadProgressState] = useState<{
    current: number;
    total: number;
    stage: 'otimizando' | 'enviando' | 'salvando';
    porcentagem: number;
    nomeArquivo: string;
  } | null>(null);
  const [registroSucesso, setRegistroSucesso] = useState<{
    numRegistro: string;
    id: string;
    osNumero?: string;
    statusEnvio: 'CONFIRMADO_NUVEM' | 'LOCAL_PENDENTE' | 'ERRO_NUVEM';
    erroEnvio?: string;
  } | null>(null);


  // Handlers para seleção e captura de fotos
  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    adicionarArquivosFotos(Array.from(files));
    e.target.value = '';
  };

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    adicionarArquivosFotos(Array.from(files));
    e.target.value = '';
  };

  const adicionarArquivosFotos = (novosArquivos: File[]) => {
    setErro(null);
    const espacoDisponivel = NCAC2_FOTOS_CONFIG.MAX_FOTOS - fotosEvidencias.length;
    if (espacoDisponivel <= 0) {
      setErro(`Limite máximo de ${NCAC2_FOTOS_CONFIG.MAX_FOTOS} fotos atingido.`);
      return;
    }

    const arquivosParaAdicionar = novosArquivos.slice(0, espacoDisponivel);
    const novasFotos: Array<{ id: string; file: File; previewUrl: string; descricao: string; tamanhoBytes: number }> = [];

    for (const f of arquivosParaAdicionar) {
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      const maxBytes = isPdf ? 15 * 1024 * 1024 : NCAC2_FOTOS_CONFIG.MAX_FILE_SIZE_BYTES;
      if (f.size > maxBytes) {
        setErro(`O arquivo "${f.name}" excede o tamanho máximo de ${maxBytes / (1024 * 1024)} MB.`);
        continue;
      }
      const isAccepted = isPdf || NCAC2_FOTOS_CONFIG.ACCEPTED_MIME_TYPES.some(t => f.type.toLowerCase().includes(t.replace('image/', ''))) || f.type.startsWith('image/');
      if (!isAccepted) {
        setErro(`O arquivo "${f.name}" não é um formato suportado (use JPG, PNG, WEBP ou PDF).`);
        continue;
      }

      const previewUrl = isPdf ? '' : URL.createObjectURL(f);
      novasFotos.push({
        id: `foto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file: f,
        previewUrl,
        descricao: '',
        tamanhoBytes: f.size
      });
    }

    if (novasFotos.length > 0) {
      setFotosEvidencias(prev => [...prev, ...novasFotos]);
      setPasteFeedbackMsg(novasFotos.length === 1 ? 'Foto adicionada com sucesso!' : `${novasFotos.length} fotos adicionadas com sucesso!`);
      setTimeout(() => setPasteFeedbackMsg(null), 3000);
    }
  };

  const handleRemoveFoto = (id: string) => {
    setFotosEvidencias(prev => {
      const target = prev.find(p => p.id === id);
      if (target?.previewUrl) {
        try { URL.revokeObjectURL(target.previewUrl); } catch (_) { }
      }
      return prev.filter(p => p.id !== id);
    });
  };

  const handleUpdateDescricaoFoto = (id: string, descricao: string) => {
    setFotosEvidencias(prev => prev.map(p => p.id === id ? { ...p, descricao } : p));
  };

  // Processar itens de imagem vindos do clipboard (Ctrl+V ou menu de contexto "Colar")
  const processarClipboardParaFotos = useCallback((clipboardData: DataTransfer | null): boolean => {
    if (!clipboardData) return false;

    // 1. Verificar files diretamente no clipboardData
    const directFiles = Array.from(clipboardData.files || []).filter(f => f.type.startsWith('image/'));
    if (directFiles.length > 0) {
      adicionarArquivosFotos(directFiles);
      return true;
    }

    // 2. Verificar items do clipboard (captura prints/recortes do Windows, WhatsApp, navegadores)
    const items = Array.from(clipboardData.items || []);
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const ext = item.type.includes('png') ? 'png' : item.type.includes('webp') ? 'webp' : 'jpg';
          const namedFile = new File([file], `evidencia_colada_${Date.now()}_${i + 1}.${ext}`, { type: item.type });
          imageFiles.push(namedFile);
        }
      }
    }

    if (imageFiles.length > 0) {
      adicionarArquivosFotos(imageFiles);
      return true;
    }

    return false;
  }, [fotosEvidencias.length]);

  // Listener global de Ctrl + V quando o modal está aberto
  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;

      const items = Array.from(e.clipboardData.items || []);
      const temImagem = items.some(it => it.type.startsWith('image/')) ||
        Array.from(e.clipboardData.files || []).some(f => f.type.startsWith('image/'));

      // Se há imagem no clipboard, intercepta e adiciona como foto de evidência
      if (temImagem) {
        const capturou = processarClipboardParaFotos(e.clipboardData);
        if (capturou) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [isOpen, processarClipboardParaFotos]);

  const handlePasteOnDropZone = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget) {
      e.currentTarget.innerHTML = '';
    }
    const capturou = processarClipboardParaFotos(e.clipboardData);
    if (!capturou) {
      setErro('Nenhuma imagem encontrada na área de transferência. Copie uma imagem antes de colar.');
    }
  };

  const handleDropOnDropZone = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOverEvidencias(false);
    if (e.dataTransfer && e.dataTransfer.files) {
      const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
      if (files.length > 0) {
        adicionarArquivosFotos(files);
      } else {
        setErro('O arquivo arrastado não é uma imagem suportada.');
      }
    }
  };

  const handleColarDoClipboardClick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        const imageFiles: File[] = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const imageType = item.types.find(t => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            const ext = imageType.includes('png') ? 'png' : imageType.includes('webp') ? 'webp' : 'jpg';
            const f = new File([blob], `evidencia_colada_${Date.now()}_${i + 1}.${ext}`, { type: imageType });
            imageFiles.push(f);
          }
        }
        if (imageFiles.length > 0) {
          adicionarArquivosFotos(imageFiles);
          return;
        }
      }
      dropZoneRef.current?.focus();
      setErro('Nenhuma imagem encontrada na área de transferência. Copie uma foto e pressione Ctrl + V.');
    } catch (_) {
      dropZoneRef.current?.focus();
      setPasteFeedbackMsg('Clique na área pontilhada e pressione Ctrl + V para colar a imagem.');
      setTimeout(() => setPasteFeedbackMsg(null), 4000);
    }
  };

  // Cadastros centralizados homologados (Item 12): Locais ativos da aba Cadastro de Locais
  const cadastrosLocais = useMemo(() => {
    const base = (liveLocais && liveLocais.length > 0) ? liveLocais : loadStoredNcAc2Locais();
    return base.filter(l => l.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  }, [liveLocais, isOpen]);

  const cadastrosOrigens = useMemo(() => {
    const base = (liveOrigens && liveOrigens.length > 0) ? liveOrigens : loadStoredNcAc2Origens();
    return base.filter(o => o.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  }, [liveOrigens, isOpen]);

  const cadastrosDisposicoes = useMemo(() => {
    const base = (liveDisposicoes && liveDisposicoes.length > 0) ? liveDisposicoes : loadStoredNcAc2Disposicoes();
    return base.filter(d => d.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  }, [liveDisposicoes, isOpen]);

  const cadastrosTiposFalha = useMemo(() => {
    const base = (liveTiposFalha && liveTiposFalha.length > 0) ? liveTiposFalha : loadStoredNcAc2TiposFalha();
    return base.filter(t => t.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
  }, [liveTiposFalha, isOpen]);

  // Setor atual selecionado
  const setorAtual = useMemo(() => {
    return setoresDisponiveis.find(s => s.nome === departamento) || setoresDisponiveis[0];
  }, [setoresDisponiveis, departamento]);

  // Lista de nomes de locais da aba Cadastros -> Locais em ordem alfabética (sem mistura de setores)
  const locaisDisponiveisList = useMemo(() => {
    return cadastrosLocais.map(l => l.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [cadastrosLocais]);

  // Controle do dropdown filtrável do campo "Local do Ocorrido"
  const [isLocalDropdownOpen, setIsLocalDropdownOpen] = useState(false);
  const [localHighlightIndex, setLocalHighlightIndex] = useState(-1);
  const localContainerRef = useRef<HTMLDivElement>(null);

  // Filtragem dinâmica dos locais da aba Cadastros -> Locais em tempo real (por nome ou descrição)
  const locaisFiltrados = useMemo(() => {
    const termo = (localOcorrido || localEspecifico).trim().toLowerCase();
    if (!termo) {
      return cadastrosLocais;
    }
    return cadastrosLocais.filter(l =>
      l.nome.toLowerCase().includes(termo) ||
      (l.descricao && l.descricao.toLowerCase().includes(termo))
    );
  }, [cadastrosLocais, localOcorrido, localEspecifico]);

  // Fecha o dropdown de locais ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (localContainerRef.current && !localContainerRef.current.contains(e.target as Node)) {
        setIsLocalDropdownOpen(false);
      }
    };
    if (isLocalDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isLocalDropdownOpen]);


  // Carregar rascunho salvo ao abrir o modal (para NC e OM)
  // Carregar rascunho persistente ao abrir o modal (com validação estrita da regra do botão +)
  useEffect(() => {
    if (!isOpen) return;
    try {
      const currentDraftKey = `capri_ncac2_draft_${tipo || initialTipo || 'NC'}`;
      const raw = localStorage.getItem(currentDraftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object') {
          // Checar se este rascunho já possui um registro correspondente na base
          if (d.draftRecordId) {
            const allRecs = (records && records.length > 0) ? records : loadStoredNcAc2Records();
            const recExistente = allRecs.find(r => r.id === d.draftRecordId);
            if (recExistente) {
              const passouDeAbertura = 
                recExistente.workflowStage !== 'aberto' ||
                recExistente.atribuicaoConfirmada === true ||
                (recExistente.historicoPassagens && recExistente.historicoPassagens.length > 0) ||
                recExistente.status !== 'ABERTA';

              if (passouDeAbertura) {
                // REGRA DE BLOQUEIO DO BOTÃO '+':
                // Se a ocorrência já avançou da etapa de abertura pelos Registros,
                // limpa o rascunho do botão '+' para iniciar um formulário limpo!
                localStorage.removeItem(currentDraftKey);
                setHasDraft(false);
                setDraftSavedAt(null);
                setDraftRecordId(null);
                return;
              }
            }
            setDraftRecordId(d.draftRecordId);
          }

          if (d.tipo) setTipo(d.tipo);
          if (d.descricaoDesvio) setDescricaoDesvio(d.descricaoDesvio);
          if (d.titulo) setTitulo(d.titulo);
          if (d.acaoImediataTexto) setAcaoImediataTexto(d.acaoImediataTexto);
          if (d.impactoCusto) setImpactoCusto(d.impactoCusto);
          if (d.dataOcorrido) setDataOcorrido(d.dataOcorrido);
          if (d.setorEmitente) setSetorEmitente(d.setorEmitente);
          if (d.setorDestino) {
            setSetorDestino(d.setorDestino);
            setDepartamento(d.setorDestino);
          }
          if (d.localOcorrido) setLocalOcorrido(d.localOcorrido);
          if (d.localEspecifico) setLocalEspecifico(d.localEspecifico);
          if (d.atividade) setAtividade(d.atividade);
          if (d.origem) setOrigem(d.origem);
          if (d.origemEmpresa) setOrigemEmpresa(d.origemEmpresa);
          if (d.origemContexto) setOrigemContexto(d.origemContexto);
          if (d.disposicao) setDisposicao(d.disposicao);
          if (d.disposicaoDescricaoOutro) setDisposicaoDescricaoOutro(d.disposicaoDescricaoOutro);
          if (d.lote) setLote(d.lote);
          if (d.quantidade) setQuantidade(d.quantidade);
          if (d.prazoInicio) setPrazoInicio(d.prazoInicio);
          if (d.prazoInicial) setPrazoInicial(d.prazoInicial);
          if (d.tipoFalha) setTipoFalha(d.tipoFalha);
          if (d.gravidade) setGravidade(d.gravidade);
          if (d.responsavelInicial) setResponsavelInicial(d.responsavelInicial);
          if (d.envolveMaquina !== undefined) setEnvolveMaquina(Boolean(d.envolveMaquina));
          if (d.selectedEquipamentoTag) setSelectedEquipamentoTag(d.selectedEquipamentoTag);
          if (d.tipoFalhaMaquina) setTipoFalhaMaquina(d.tipoFalhaMaquina);
          if (d.descricaoFalhaMaquina) setDescricaoFalhaMaquina(d.descricaoFalhaMaquina);
          if (d.gerarOsSimultanea !== undefined) setGerarOsSimultanea(Boolean(d.gerarOsSimultanea));
          if (d.evidenciasAnexo) setEvidenciasAnexo(d.evidenciasAnexo);
          if (d.showAvancado !== undefined) setShowAvancado(Boolean(d.showAvancado));
          if (d.isConfigSlaExpanded !== undefined) setIsConfigSlaExpanded(Boolean(d.isConfigSlaExpanded));
          if (d.slaCustomAtivo !== undefined) setSlaCustomAtivo(Boolean(d.slaCustomAtivo));
          if (typeof d.slaHorasUteis === 'number') setSlaHorasUteis(d.slaHorasUteis);
          if (Array.isArray(d.slaDiasUteis)) setSlaDiasUteis(d.slaDiasUteis);
          if (d.slaHoraInicio) setSlaHoraInicio(d.slaHoraInicio);
          if (d.slaHoraFim) setSlaHoraFim(d.slaHoraFim);
          if (d.slaIgnoraFeriados !== undefined) setSlaIgnoraFeriados(Boolean(d.slaIgnoraFeriados));

          setHasDraft(true);
          const dataHoraSalva = d.salvoEm ? new Date(d.salvoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : null;
          setDraftSavedAt(dataHoraSalva);

          if (typeof d.scrollPosition === 'number' && d.scrollPosition > 0) {
            setTimeout(() => {
              if (formScrollRef.current) {
                formScrollRef.current.scrollTop = d.scrollPosition;
              }
            }, 100);
          }
          return;
        }
      }
    } catch (_) { }
    setHasDraft(false);
    setDraftSavedAt(null);
  }, [isOpen, initialTipo, tipo, records]);

  // Salvar rascunho manualmente ou no auto-save (com suporte a fechar e sair)
  const salvarRascunho = async (manual = false, fecharAposSalvar = false) => {
    try {
      const currentDraftKey = `capri_ncac2_draft_${tipo || initialTipo || 'NC'}`;
      const temDados = Boolean(
        titulo.trim() ||
        descricaoDesvio.trim() ||
        acaoImediataTexto.trim() ||
        localOcorrido.trim() ||
        localEspecifico.trim() ||
        atividade.trim() ||
        origemEmpresa.trim() ||
        origemContexto.trim() ||
        setorEmitente.trim() ||
        setorDestino.trim() ||
        departamento.trim() ||
        lote.trim() ||
        quantidade.trim() ||
        disposicao ||
        disposicaoDescricaoOutro.trim() ||
        origem ||
        prazoInicio ||
        prazoInicial ||
        tipoFalha.trim() ||
        envolveMaquina ||
        selectedEquipamentoTag ||
        descricaoFalhaMaquina.trim() ||
        evidenciasAnexo.trim() ||
        fotosEvidencias.length > 0 ||
        slaCustomAtivo
      );

      if (!temDados) {
        if (fecharAposSalvar) {
          setShowConfirmDiscard(false);
          onClose();
        }
        return;
      }

      let currentRecordId = draftRecordId;

      // Inserção Imediata nos Registros ao salvar para continuar depois (Requisito 3)
      if (manual || fecharAposSalvar) {
        const baseRegistros = (records && records.length > 0) ? records : loadStoredNcAc2Records();
        const targetId = draftRecordId || `ncac2-${Date.now()}`;
        currentRecordId = targetId;
        const existingRec = baseRegistros.find(r => r.id === targetId);
        const numReg =
          existingRec?.numRegistro ||
          `${tipo || initialTipo || 'NC'} RASCUNHO`;
        const nowIso = new Date().toISOString();
        const deptoFinal = setorDestino || departamento || setorAtual?.nome || 'Produção';
        const localFinal = localOcorrido.trim() || localEspecifico.trim() || (maquinaSelecionada ? `${maquinaSelecionada.tag} - ${maquinaSelecionada.description}` : undefined);
        const acaoImediataFinal = acaoImediataTexto.trim() || (
          disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : disposicao
        );

        const recordToSave: NcAc2Record = {
          id: targetId,
          numRegistro: numReg,
          titulo: titulo.trim() || (descricaoDesvio.trim() ? `${descricaoDesvio.trim().slice(0, 50)}...` : `Não Conformidade ${numReg}`),
          tipo: tipo || initialTipo || 'NC',
          dataAbertura: existingRec?.dataAbertura || hojeStr,
          dataOcorrido: dataOcorrido || hojeStr,
          emitente: existingRec?.emitente || currentUserName,
          opened_by_user_id: existingRec?.opened_by_user_id || (currentUser as any)?.id || currentUser?.email || currentUserName,
          opened_by_name: existingRec?.opened_by_name || currentUserName,
          opened_at: existingRec?.opened_at || nowIso,
          assigned_sector_id: deptoFinal,
          assigned_user_id: responsavelInicial.trim() || undefined,
          assigned_user_name: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
          assigned_at: existingRec?.assigned_at || nowIso,
          sla_status: existingRec?.sla_status || 'DENTRO_DO_PRAZO',
          sla_deadline: existingRec?.sla_deadline || new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
          sla_tempo_util_minutos: existingRec?.sla_tempo_util_minutos || 0,
          sla_atraso_minutos: existingRec?.sla_atraso_minutos || 0,
          setorEmitente: setorEmitente.trim() || undefined,
          setorDestino: deptoFinal,
          departamento: deptoFinal,
          localOcorrido: localFinal,
          localEspecifico: localFinal,
          atividade: atividade.trim() || undefined,
          origem,
          origemEmpresa: (origem === 'Cliente' || origem === 'Fornecedor' || origem === 'Empresa/Parceiro') ? (origemEmpresa.trim() || undefined) : undefined,
          empresaOrigem: (origem === 'Cliente' || origem === 'Fornecedor' || origem === 'Empresa/Parceiro') ? (origemEmpresa.trim() || undefined) : undefined,
          origemContexto: origem === 'Auditoria' ? (origemContexto.trim() || undefined) : undefined,
          gravidade,
          descricaoDesvio: (descricaoDesvio.trim() || titulo.trim()),
          onde: localFinal,
          quando: `${dataOcorrido || hojeStr} às ${agoraStr}`,
          lote: lote.trim() || undefined,
          quantidade: quantidade.trim() || undefined,
          acaoImediataContencao: acaoImediataFinal,
          responsavelInicial: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
          responsavelEtapaAtual: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
          prazoInicio: prazoInicio || undefined,
          prazoInicial: prazoInicial || undefined,
          tipoFalha: tipoFalha.trim() || undefined,
          prazoEtapaAtual: prazoInicial || undefined,
          proximaEntrega: 'Atribuição da condução e investigação',
          evidenciasAnexo: evidenciasAnexo.trim() || undefined,
          nivel: recomendarNivelNc(gravidade, false, envolveMaquina),
          disposicao: disposicao === 'Outro' && disposicaoDescricaoOutro.trim() ? disposicaoDescricaoOutro.trim() as any : disposicao,
          disposicaoOutros: disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : undefined,
          disposicaoDescricaoOutro: disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : undefined,
          disposicaoResponsavel: currentUserName,
          disposicaoData: hojeStr,
          envolveMaquina,
          equipamentoId: maquinaSelecionada?.id,
          equipamentoTag: maquinaSelecionada?.tag,
          equipamentoNome: maquinaSelecionada?.description,
          tipoFalhaMaquina: envolveMaquina ? tipoFalhaMaquina : undefined,
          descricaoFalhaMaquina: envolveMaquina ? (descricaoFalhaMaquina.trim() || descricaoDesvio.trim()) : undefined,
          ishikawa: existingRec?.ishikawa || {
            metodo: [],
            maquina: [],
            maoDeObra: [],
            material: [],
            medicao: [],
            meioAmbiente: [],
            causaRaizConclusiva: '',
            cincoPorques: { p1: '', r1: '', p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: '' }
          },
          fmea: existingRec?.fmea || [],
          planos5W2H: existingRec?.planos5W2H || [],
          eficacia: existingRec?.eficacia || { status: 'Pendente' },
          status: existingRec?.status || 'ABERTA',
          workflowStage: existingRec?.workflowStage || 'aberto',
          statusGeral: existingRec?.statusGeral || 'Aberto',
          criadoEm: existingRec?.criadoEm || nowIso,
          atualizadoEm: nowIso,
          criadoPor: existingRec?.criadoPor || currentUserName
        };

        // Salvar imediatamente nos registros do sistema para aparecer na tabela e visão geral
        onSave(recordToSave);
        setDraftRecordId(targetId);
      }

      const draftObj = {
        draftRecordId: currentRecordId || undefined,
        tipo: tipo || initialTipo || 'NC',
        descricaoDesvio,
        titulo,
        acaoImediataTexto,
        impactoCusto,
        dataOcorrido,
        setorEmitente,
        setorDestino,
        departamento: setorDestino || departamento,
        localOcorrido: localOcorrido || localEspecifico,
        localEspecifico: localEspecifico || localOcorrido,
        atividade,
        origem,
        origemEmpresa,
        origemContexto,
        disposicao,
        disposicaoDescricaoOutro,
        lote,
        quantidade,
        prazoInicio,
        prazoInicial,
        tipoFalha,
        gravidade,
        responsavelInicial,
        envolveMaquina,
        selectedEquipamentoTag,
        tipoFalhaMaquina,
        descricaoFalhaMaquina,
        gerarOsSimultanea,
        evidenciasAnexo,
        showAvancado,
        isConfigSlaExpanded,
        slaCustomAtivo,
        slaHorasUteis,
        slaDiasUteis,
        slaHoraInicio,
        slaHoraFim,
        slaIgnoraFeriados,
        scrollPosition: formScrollRef.current ? formScrollRef.current.scrollTop : 0,
        salvoEm: new Date().toISOString()
      };

      try {
        localStorage.setItem(currentDraftKey, JSON.stringify(draftObj));
      } catch (storageErr) {
        console.warn('Falha ao salvar rascunho no localStorage:', storageErr);
      }

      setHasDraft(true);
      const horario = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setDraftSavedAt(horario);

      if (fecharAposSalvar) {
        setShowConfirmDiscard(false);
        onClose();
      } else if (manual) {
        setToastDraftMsg('Progresso salvo com sucesso! Ocorrência inserida nos Registros. Você pode fechar e continuar de onde parou a qualquer momento.');
        setTimeout(() => setToastDraftMsg(null), 3500);
      }
    } catch (_) { }
  };

  // Auto-save inteligente a cada 1.2 segundos após alterações
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      salvarRascunho(false, false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    isOpen,
    titulo,
    descricaoDesvio,
    acaoImediataTexto,
    impactoCusto,
    dataOcorrido,
    setorEmitente,
    setorDestino,
    localOcorrido,
    localEspecifico,
    atividade,
    origem,
    origemEmpresa,
    origemContexto,
    disposicao,
    disposicaoDescricaoOutro,
    lote,
    quantidade,
    prazoInicio,
    prazoInicial,
    tipoFalha,
    gravidade,
    responsavelInicial,
    envolveMaquina,
    selectedEquipamentoTag,
    tipoFalhaMaquina,
    descricaoFalhaMaquina,
    gerarOsSimultanea,
    evidenciasAnexo,
    showAvancado,
    slaCustomAtivo,
    slaHorasUteis,
    slaDiasUteis,
    slaHoraInicio,
    slaHoraFim,
    slaIgnoraFeriados
  ]);

  const descartarRascunho = () => {
    try {
      const currentDraftKey = `capri_ncac2_draft_${tipo || initialTipo || 'NC'}`;
      localStorage.removeItem(currentDraftKey);
      setHasDraft(false);
      setDraftSavedAt(null);
      resetFormState();
      setToastDraftMsg('Rascunho descartado com sucesso. O formulário foi reiniciado do zero.');
      setTimeout(() => setToastDraftMsg(null), 3000);
    } catch (_) { }
  };

  // Atualiza dados da máquina selecionada
  const maquinaSelecionada = useMemo(() => {
    if (!selectedEquipamentoTag) return null;
    return equipamentosPatrimonio.find(e => e.tag === selectedEquipamentoTag) || null;
  }, [equipamentosPatrimonio, selectedEquipamentoTag]);

  // Se selecionou uma máquina e não tinha local específico, preenche com a sala/área da máquina
  useEffect(() => {
    if (maquinaSelecionada) {
      if (!localEspecifico && (maquinaSelecionada.room || maquinaSelecionada.macroArea)) {
        setLocalEspecifico(maquinaSelecionada.room || maquinaSelecionada.macroArea || '');
      }
    }
  }, [maquinaSelecionada]);

  // Limpeza completa do estado ao fechar o modal (Item 4)
  const resetFormState = () => {
    setTitulo('');
    setIsLocalDropdownOpen(false);
    setLocalHighlightIndex(-1);
    setDescricaoDesvio('');
    setDataOcorrido(hojeStr);
    setSetorEmitente('');
    setSetorDestino('');
    setDepartamento('');
    setLocalEspecifico('');
    setLocalOcorrido('');
    setAtividade('');
    setGravidade('Média');
    setTipo(initialTipo || 'NC');
    setResponsavelInicial('');
    setPrazoInicio('');
    setPrazoInicial('');
    setTipoFalha('');
    setAcaoImediataTexto('');
    setImpactoCusto('');
    setLote('');
    setQuantidade('');
    setDisposicao('' as any);
    setDisposicaoDescricaoOutro('');
    setOrigem('' as any);
    setOrigemEmpresa('');
    setOrigemContexto('');
    setEvidenciasAnexo('');
    setEnvolveMaquina(false);
    setSelectedEquipamentoTag('');
    setDescricaoFalhaMaquina('');
    setGerarOsSimultanea(false);
    setShowAvancado(false);
    setIsConfigSlaExpanded(false);
    setSlaCustomAtivo(false);
    setSlaHorasUteis(48);
    setSlaDiasUteis([1, 2, 3, 4, 5]);
    setSlaHoraInicio('07:30');
    setSlaHoraFim('17:30');
    setSlaIgnoraFeriados(true);
    setErro(null);
    setIsSubmitting(false);
    setUploadProgressState(null);
    setRegistroSucesso(null);
    setFotosEvidencias([]);
    setDraftRecordId(null);
  };

  // Controle do modal de confirmação de descarte de dados não salvos
  const [showConfirmDiscard, setShowConfirmDiscard] = useState(false);

  // Verificação de alterações não salvas (proteção contra fechamento acidental)
  const hasUnsavedChanges = useMemo(() => {
    return Boolean(
      titulo.trim() ||
      descricaoDesvio.trim() ||
      localOcorrido.trim() ||
      localEspecifico.trim() ||
      atividade.trim() ||
      lote.trim() ||
      quantidade.trim() ||
      acaoImediataTexto.trim() ||
      impactoCusto.trim() ||
      origemEmpresa.trim() ||
      fotosEvidencias.length > 0 ||
      descricaoFalhaMaquina.trim()
    );
  }, [
    titulo,
    descricaoDesvio,
    localOcorrido,
    localEspecifico,
    atividade,
    lote,
    quantidade,
    acaoImediataTexto,
    impactoCusto,
    origemEmpresa,
    fotosEvidencias,
    descricaoFalhaMaquina
  ]);

  // Fechamento forçado (limpa tudo e fecha)
  const handleForceCloseModal = () => {
    salvarRascunho(false);
    setShowConfirmDiscard(false);
    onClose();
  };

  // Solicitação de fechamento: protege alterações e fecha lista suspensa primeiro se aberta
  const handleRequestCloseModal = () => {
    if (isSubmitting) return; // Impede fechar enquanto há upload ou salvamento ativo

    // Se estiver na tela de sucesso já gravado, fecha direto
    if (registroSucesso) {
      handleForceCloseModal();
      return;
    }

    // Se a lista suspensa de locais estiver aberta, fecha primeiro a lista
    if (isLocalDropdownOpen) {
      setIsLocalDropdownOpen(false);
      return;
    }

    // Se houver dados digitados que ainda não foram salvos, pede confirmação
    if (hasUnsavedChanges) {
      setShowConfirmDiscard(true);
      return;
    }

    handleForceCloseModal();
  };

  const handleCloseModal = handleRequestCloseModal;

  // Resetar completamente o formulário e status sempre que isOpen mudar
  useEffect(() => {
    if (isOpen) {
      setShowConfirmDiscard(false);
    } else {
      setShowConfirmDiscard(false);
      resetFormState();
    }
  }, [isOpen]);

  // Fechar com tecla Escape (com proteção estrita: se a lista de locais estiver aberta, fecha SOMENTE ela)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        // Se a lista suspensa de locais estiver aberta, fecha SOMENTE a lista e preserva o formulário intacto
        if (isLocalDropdownOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsLocalDropdownOpen(false);
          return;
        }

        // Se o diálogo de confirmação de descarte estiver aberto, fecha apenas ele
        if (showConfirmDiscard) {
          e.preventDefault();
          e.stopPropagation();
          setShowConfirmDiscard(false);
          return;
        }

        handleRequestCloseModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSubmitting, isLocalDropdownOpen, showConfirmDiscard, hasUnsavedChanges]);

  // Ocorrências semelhantes em tempo real para alerta de reincidência (Item 28)
  const ocorrenciasSemelhantes = useMemo(() => {
    if (!isOpen) return [];
    return encontrarOcorrenciasSemelhantes(
      titulo || descricaoDesvio,
      setorDestino || departamento,
      maquinaSelecionada?.id,
      undefined,
      records || []
    );
  }, [isOpen, titulo, descricaoDesvio, setorDestino, departamento, maquinaSelecionada, records]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!titulo.trim() && !descricaoDesvio.trim()) {
      setErro('Por favor, informe o título da ocorrência ou a descrição detalhada do que ocorreu.');
      return;
    }

    if (!setorEmitente.trim()) {
      setErro('Por favor, selecione o Setor Emitente.');
      return;
    }

    if (!setorDestino.trim()) {
      setErro('Por favor, selecione o Setor Destino (Tratamento).');
      return;
    }

    if (!disposicao || !disposicao.trim()) {
      setErro('Por favor, selecione ou informe a Disposição.');
      return;
    }

    if (disposicao === 'Outro' && !disposicaoDescricaoOutro.trim()) {
      setErro('Por favor, descreva a medida adotada para a opção "Outro" na Disposição.');
      return;
    }

    if (evidenciasAnexo.trim() && !isValidEvidenceUrl(evidenciasAnexo.trim())) {
      setErro('O link de evidência deve ser uma URL web válida (iniciando por http://, https:// ou www).');
      return;
    }

    setIsSubmitting(true);
    setUploadProgressState(null);

    // Identificador único da ocorrência e lista de fotos para controle transacional
    const id = draftRecordId || `ncac2-${Date.now()}`;
    const evidenciasCadastradas: NcAc2EvidenciaItem[] = [];

    try {
      // 1. Obter base de registros mais atualizada para cálculo atômico único (Item 4: NC/AC-01/2026 e OM-01/2026)
      const baseRegistros = (records && records.length > 0) ? records : loadStoredNcAc2Records();
      const existingDraftRec = draftRecordId ? baseRegistros.find(r => r.id === draftRecordId) : null;
      const existingOfficialNum =
        existingDraftRec?.numRegistro &&
        !/RASCUNHO/i.test(existingDraftRec.numRegistro)
          ? existingDraftRec.numRegistro
          : undefined;
      const numRegistro =
        existingOfficialNum ||
        (await allocateNextNcAc2NumRegistro(baseRegistros, tipo, { titulo }));
      const nowIso = existingDraftRec?.criadoEm || new Date().toISOString();

      // 1.1 Upload das fotos anexadas (com proteção contra perdas, timeout estrito, feedback de etapa e limpeza de órfãos)
      if (fotosEvidencias.length > 0) {
        for (let i = 0; i < fotosEvidencias.length; i++) {
          const foto = fotosEvidencias[i];
          setUploadProgressState({
            current: i + 1,
            total: fotosEvidencias.length,
            stage: 'otimizando',
            porcentagem: 15,
            nomeArquivo: foto.file.name
          });

          try {
            const isPdf = foto.file.type === 'application/pdf' || foto.file.name.toLowerCase().endsWith('.pdf');
            const item = isPdf
              ? await uploadNcAc2ArquivoEvidencia(
                  id,
                  foto.file,
                  currentUserName,
                  'interna',
                  foto.descricao,
                  (prog) => {
                    setUploadProgressState({
                      current: i + 1,
                      total: fotosEvidencias.length,
                      stage: prog.etapa,
                      porcentagem: prog.porcentagem,
                      nomeArquivo: foto.file.name
                    });
                  },
                  'abertura'
                )
              : await uploadNcAc2FotoEvidencia(
                  id,
                  foto.file,
                  currentUserName,
                  foto.descricao,
                  (prog) => {
                    setUploadProgressState({
                      current: i + 1,
                      total: fotosEvidencias.length,
                      stage: prog.etapa,
                      porcentagem: prog.porcentagem,
                      nomeArquivo: foto.file.name
                    });
                  }
                );
            evidenciasCadastradas.push(item);
          } catch (uploadErr: any) {
            // Limpeza transacional imediata de fotos já enviadas para evitar órfãos
            for (const itemEnviado of evidenciasCadastradas) {
              await deleteNcAc2FotoEvidencia(id, itemEnviado.id).catch(() => { });
            }
            setIsSubmitting(false);
            setUploadProgressState(null);
            setErro(`Falha no envio da foto ${i + 1} de ${fotosEvidencias.length} ("${foto.file.name}"): ${uploadErr?.message || 'Tempo limite esgotado ou falha de conexão'}. Todos os dados digitados e as fotos selecionadas foram preservados. Tente novamente.`);
            return;
          }
        }
      }

      setUploadProgressState({
        current: fotosEvidencias.length,
        total: fotosEvidencias.length,
        stage: 'salvando',
        porcentagem: 100,
        nomeArquivo: 'Registro da Ocorrência'
      });

      // Monta ação imediata e disposição
      const acaoImediataTextoFinal = acaoImediataTexto.trim() || (
        disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : disposicao
      );

      // Monta string combinada para lote/quantidade preservando compatibilidade
      const loteQtdStr = [
        lote.trim() ? `Lote: ${lote.trim()}` : null,
        quantidade.trim() ? `Qtd: ${quantidade.trim()}` : null
      ].filter(Boolean).join(' | ');

      const causasIniciaisMetodo: string[] = [];
      const causasIniciaisMaquina: string[] = [];
      const causasIniciaisMaoDeObra: string[] = [];
      const causasIniciaisMaterial: string[] = [];
      const causasIniciaisMedicao: string[] = [];
      const causasIniciaisMeioAmbiente: string[] = [];
      const fmeaInicial: NcAc2FmeaItem[] = [];

      const deptoFinal = setorDestino || departamento || setorAtual?.nome || 'Produção';
      const localFinal = localOcorrido.trim() || localEspecifico.trim() || (maquinaSelecionada ? `${maquinaSelecionada.tag} - ${maquinaSelecionada.description}` : undefined);

      // Configuração de SLA (Personalizada ou Padrão de 48h úteis)
      const customSlaCfg: NcAc2CustomSlaConfig | undefined = slaCustomAtivo ? {
        requiredBusinessHours: slaHorasUteis,
        workingDays: slaDiasUteis,
        startHour: parseInt(slaHoraInicio.split(':')[0], 10) || 7,
        startMinute: parseInt(slaHoraInicio.split(':')[1], 10) || 30,
        endHour: parseInt(slaHoraFim.split(':')[0], 10) || 17,
        endMinute: parseInt(slaHoraFim.split(':')[1], 10) || 30,
        ignoreHolidays: slaIgnoraFeriados
      } : undefined;

      const effectiveStart = prazoInicio ? parseDateSafe(prazoInicio) : new Date(nowIso);
      const computedDeadline = calculateBusinessDeadline(
        effectiveStart,
        customSlaCfg?.requiredBusinessHours ?? 48,
        customSlaCfg
      );
      const prazoFinalCalculadoIso = prazoInicial || computedDeadline.toISOString().split('T')[0];

      const isTestOcorrencia = isNcAc2TestRecord({
        numRegistro,
        titulo: titulo.trim(),
        descricaoDesvio: descricaoDesvio.trim()
      } as NcAc2Record);

      const newRecord: NcAc2Record = {
        id,
        numRegistro,
        titulo: titulo.trim() || (descricaoDesvio.trim() ? `${descricaoDesvio.trim().slice(0, 50)}...` : `Não Conformidade ${numRegistro}`),
        tipo,
        ...(isTestOcorrencia ? { isTestRecord: true, is_test: true } : {}),
        dataAbertura: hojeStr,
        dataOcorrido: dataOcorrido || hojeStr,
        emitente: currentUserName,

        // SLA (48 Horas Úteis ou Personalizado) e Rastreabilidade de Autoria / Destino (NCE Melhorias)
        opened_by_user_id: (currentUser as any)?.id || currentUser?.email || currentUserName,
        opened_by_name: currentUserName,
        opened_at: nowIso,
        assigned_sector_id: deptoFinal,
        assigned_user_id: responsavelInicial.trim() || undefined,
        assigned_user_name: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
        assigned_at: nowIso,
        sla_status: 'DENTRO_DO_PRAZO',
        sla_deadline: computedDeadline.toISOString(),
        sla_tempo_util_minutos: 0,
        sla_atraso_minutos: 0,
        slaCustomConfig: customSlaCfg,

        setorEmitente: setorEmitente.trim() || undefined,
        setorDestino: deptoFinal,
        departamento: deptoFinal,
        localOcorrido: localFinal,
        localEspecifico: localFinal,
        atividade: atividade.trim() || undefined,
        origem,
        origemEmpresa: (origem === 'Cliente' || origem === 'Fornecedor' || origem === 'Empresa/Parceiro') ? (origemEmpresa.trim() || undefined) : undefined,
        empresaOrigem: (origem === 'Cliente' || origem === 'Fornecedor' || origem === 'Empresa/Parceiro') ? (origemEmpresa.trim() || undefined) : undefined,
        origemContexto: origem === 'Auditoria' ? (origemContexto.trim() || undefined) : undefined,
        gravidade,
        descricaoDesvio: (descricaoDesvio.trim() || titulo.trim()),
        onde: localFinal,
        quando: `${dataOcorrido || hojeStr} às ${agoraStr}`,
        quantidadeLoteAfetado: loteQtdStr || undefined,
        lote: lote.trim() || undefined,
        quantidade: quantidade.trim() || undefined,
        acaoImediataContencao: acaoImediataTextoFinal,
        impactoCusto: impactoCusto.trim() || undefined,
        responsavelInicial: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
        responsavelEtapaAtual: responsavelInicial.trim() || (setorDestino ? `Liderança - ${setorDestino}` : 'Qualidade'),
        prazoInicio: prazoInicio || undefined,
        prazoInicial: prazoFinalCalculadoIso,
        tipoFalha: tipoFalha.trim() || undefined,
        prazoEtapaAtual: prazoFinalCalculadoIso,
        proximaEntrega: 'Atribuição da condução e investigação',
        evidenciasAnexo: evidenciasAnexo.trim() || undefined,
        nivel: recomendarNivelNc(gravidade, false, envolveMaquina),
        disposicao: disposicao === 'Outro' && disposicaoDescricaoOutro.trim() ? disposicaoDescricaoOutro.trim() as any : disposicao,
        disposicaoOutros: disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : undefined,
        disposicaoDescricaoOutro: disposicao === 'Outro' ? disposicaoDescricaoOutro.trim() : undefined,
        disposicaoResponsavel: currentUserName,
        disposicaoData: hojeStr,

        // Vínculo Patrimonial de Máquina
        envolveMaquina,
        equipamentoId: maquinaSelecionada?.id,
        equipamentoTag: maquinaSelecionada?.tag,
        equipamentoNome: maquinaSelecionada?.description,
        tipoFalhaMaquina: envolveMaquina ? tipoFalhaMaquina : undefined,
        descricaoFalhaMaquina: envolveMaquina ? (descricaoFalhaMaquina.trim() || descricaoDesvio.trim()) : undefined,

        equipeEnvolvida: [
          {
            id: '1',
            nome: currentUserName,
            funcao: 'Emissor / Responsável Inicial',
            departamento: setorEmitente || deptoFinal
          }
        ],
        ishikawa: {
          metodo: causasIniciaisMetodo,
          maquina: causasIniciaisMaquina,
          maoDeObra: causasIniciaisMaoDeObra,
          material: causasIniciaisMaterial,
          medicao: causasIniciaisMedicao,
          meioAmbiente: causasIniciaisMeioAmbiente,
          causaRaizConclusiva: '',
          categoriaPrincipal: causasIniciaisMaquina.length > 0 ? 'Máquina' : causasIniciaisMaterial.length > 0 ? 'Material' : causasIniciaisMetodo.length > 0 ? 'Método' : causasIniciaisMedicao.length > 0 ? 'Medição' : undefined,
          cincoPorques: {
            p1: '', r1: '',
            p2: '', r2: '',
            p3: '', r3: '',
            p4: '', r4: '',
            p5: '', r5: '',
            causaRaizFinal: ''
          }
        },
        fmea: fmeaInicial,
        planos5W2H: [],
        eficacia: {
          status: 'Pendente',
          parecer: undefined
        },
        status: 'ABERTA',
        workflowStage: 'aberto',
        statusGeral: 'Aberto',
        evidencias: evidenciasCadastradas.length > 0 ? evidenciasCadastradas : undefined,
        criadoEm: nowIso,
        atualizadoEm: nowIso,
        criadoPor: currentUserName
      };

      // Cadastra automaticamente no catálogo se for uma nova disposição especificada em "Outro" (Item 12.4)
      if (disposicao === 'Outro' && disposicaoDescricaoOutro.trim()) {
        try {
          adicionarDisposicaoSeInedita(disposicaoDescricaoOutro.trim(), currentUserName);
        } catch (_) { }
      }

      // Se marcou para gerar O.S. simultânea de manutenção
      let numeroOsGerada: string | undefined = undefined;
      if (envolveMaquina && gerarOsSimultanea && maquinaSelecionada) {
        try {
          const osRes = await criarOsVinculadaNc(
            newRecord,
            currentUserName,
            descricaoFalhaMaquina.trim() || descricaoDesvio.trim(),
            {
              equipamentoId: maquinaSelecionada.id,
              equipamentoTag: maquinaSelecionada.tag,
              equipamentoNome: maquinaSelecionada.description,
              tipoFalha: tipoFalhaMaquina
            }
          );
          newRecord.osVinculadaId = osRes.id;
          newRecord.osVinculadaNumero = osRes.numeroOSFormatado;
          numeroOsGerada = osRes.numeroOSFormatado;
        } catch (osErr) {
          console.warn('Erro ao gerar O.S. vinculada:', osErr);
        }
      }

      // 3. Persistência prévia garantida e obtenção honesta do status de gravação
      let isRemoteConfirmed = false;
      let erroEnvioRemoto: string | undefined;

      try {
        const saveRes = await onSave(newRecord);
        if (saveRes && typeof saveRes === 'object') {
          isRemoteConfirmed = !!saveRes.isRemoteConfirmed;
          erroEnvioRemoto = saveRes.error;
        }
      } catch (errOnSave: any) {
        erroEnvioRemoto = errOnSave?.message || 'Falha na transmissão remota';
      }

      // Notificação oficial no padrão da NCAC 2
      const notif: NcAc2NotificacaoItem = {
        id: `notif-${Date.now()}`,
        tipo: 'NOVA_NC',
        titulo: tipo === 'OM' ? `Oportunidade de Melhoria Registrada: ${numRegistro}` : `Não Conformidade Registrada: ${numRegistro}`,
        detalhes: `${newRecord.titulo} • Setor: ${newRecord.departamento}`,
        subdetalhes: `Gravidade: ${newRecord.gravidade} | Emitente: ${currentUserName}${numeroOsGerada ? ` | O.S.: ${numeroOsGerada}` : ''}`,
        dataHora: `${new Date().toLocaleDateString('pt-BR')} ${agoraStr}`,
        timestamp: Date.now(),
        lida: false,
        registroId: newRecord.id,
        targetTab: 'lista_mestre'
      };
      saveStoredNcAc2Notificacoes([notif, ...loadStoredNcAc2Notificacoes()]);

      addNcAc2Log(
        'Abertura de Ocorrência',
        `Não Conformidade ${numRegistro} registrada com sucesso`,
        `Título: "${newRecord.titulo}". Setor: ${newRecord.departamento}. Gravidade: ${newRecord.gravidade}.${numeroOsGerada ? ` O.S. vinculada: ${numeroOsGerada}.` : ''}`,
        currentUserName,
        newRecord.id
      );

      // Limpeza do rascunho persistente após o registro ser concluído com sucesso
      try {
        const currentDraftKey = `capri_ncac2_draft_${tipo || initialTipo || 'NC'}`;
        localStorage.removeItem(currentDraftKey);
        setHasDraft(false);
        setDraftSavedAt(null);
        setDraftRecordId(null);
      } catch (_) { }

      // Exibe a tela de confirmação de registro com feedback honesto
      setRegistroSucesso({
        numRegistro,
        id: newRecord.id,
        osNumero: numeroOsGerada,
        statusEnvio: isRemoteConfirmed ? 'CONFIRMADO_NUVEM' : (erroEnvioRemoto ? 'ERRO_NUVEM' : 'LOCAL_PENDENTE'),
        erroEnvio: erroEnvioRemoto
      });
      setIsSubmitting(false);
      setUploadProgressState(null);

    } catch (saveError: any) {
      console.error('Falha ao salvar Não Conformidade:', saveError);
      // Limpeza de fotos enviadas se a gravação final falhou
      if (evidenciasCadastradas.length > 0) {
        for (const itemEnviado of evidenciasCadastradas) {
          await deleteNcAc2FotoEvidencia(id, itemEnviado.id).catch(() => { });
        }
      }
      setErro(saveError?.message || 'Falha ao registrar ocorrência. Todos os dados digitados foram preservados.');
      setIsSubmitting(false);
      setUploadProgressState(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full my-6 overflow-hidden animate-scaleIn">

        {/* =================================================================== */}
        {/* TELA DE CONFIRMAÇÃO DE REGISTRO REALIZADO COM SUCESSO (ITEM 3)     */}
        {/* =================================================================== */}
        {registroSucesso ? (
          <div className="relative p-8 text-center space-y-6">
            {/* Botão de Fechar no topo direito do modal de sucesso */}
            <button
              type="button"
              onClick={handleCloseModal}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Fechar (Esc)"
              aria-label="Fechar modal de sucesso"
            >
              <X className="w-5 h-5" />
            </button>

            <div className={`w-16 h-16 rounded-3xl mx-auto flex items-center justify-center shadow-inner ${registroSucesso.statusEnvio === 'CONFIRMADO_NUVEM'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : registroSucesso.statusEnvio === 'LOCAL_PENDENTE'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}>
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className={`text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full border ${registroSucesso.statusEnvio === 'CONFIRMADO_NUVEM'
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500/20'
                  : registroSucesso.statusEnvio === 'LOCAL_PENDENTE'
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-500/20'
                    : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border-rose-500/20'
                }`}>
                {registroSucesso.statusEnvio === 'CONFIRMADO_NUVEM'
                  ? 'Salvo e Confirmado na Nuvem'
                  : registroSucesso.statusEnvio === 'LOCAL_PENDENTE'
                    ? 'Salvo Localmente • Envio Pendente'
                    : 'Salvo Localmente • Erro no Envio Remoto'}
              </span>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {isOM ? 'Oportunidade de Melhoria registrada com sucesso.' : 'Não Conformidade registrada com sucesso.'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                {registroSucesso.statusEnvio === 'CONFIRMADO_NUVEM'
                  ? 'A ocorrência foi persistida e confirmada no Cloud Firestore, estando disponível em todas as sessões e relatórios autorizados.'
                  : registroSucesso.statusEnvio === 'LOCAL_PENDENTE'
                    ? 'A ocorrência foi armazenada neste dispositivo com segurança. O envio para a nuvem ocorrerá automaticamente assim que a conexão for concluída.'
                    : `A ocorrência foi salva localmente para evitar qualquer perda, mas o envio à nuvem reportou falha (${registroSucesso.erroEnvio || 'rede instável'}). Utilize o botão de sincronização no topo para reenviar.`}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 max-w-md mx-auto text-xs space-y-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Identificador / Número:</span>
                <strong className="font-mono text-sm text-emerald-600 dark:text-emerald-400">{registroSucesso.numRegistro}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Setor:</span>
                <strong className="text-slate-800 dark:text-slate-200">{departamento}</strong>
              </div>
              {localEspecifico && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Local Específico:</span>
                  <strong className="text-slate-800 dark:text-slate-200">{localEspecifico}</strong>
                </div>
              )}
              {registroSucesso.osNumero && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-sky-600 dark:text-sky-400 font-bold flex items-center gap-1">
                    <Wrench size={13} /> Ordem de Serviço Gerada:
                  </span>
                  <strong className="font-mono text-sky-600 dark:text-sky-400">{registroSucesso.osNumero}</strong>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>Fechar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCloseModal();
                  if (onNavigateAfterSave) {
                    onNavigateAfterSave('lista_mestre', registroSucesso.id);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>Ver na Lista Mestre</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCloseModal();
                  if (onNavigateAfterSave) {
                    onNavigateAfterSave('tratamento', registroSucesso.id);
                  }
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition cursor-pointer"
              >
                <span>Ir para Tratamento Direto</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          /* =================================================================== */
          /* FORMULÁRIO DE REGISTRO DA NÃO CONFORMIDADE                          */
          /* =================================================================== */
          <>
            {/* Cabeçalho do Modal */}
            <div className={`px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between ${isOM
                ? 'bg-gradient-to-r from-emerald-600/10 via-teal-600/5 to-transparent'
                : 'bg-gradient-to-r from-amber-600/15 via-orange-600/10 to-transparent'
              }`}>
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-2xl text-white shadow-md ${isOM
                    ? 'bg-gradient-to-br from-emerald-600 to-teal-600 shadow-emerald-600/20'
                    : 'bg-gradient-to-br from-amber-600 to-orange-600 shadow-amber-600/20'
                  }`}>
                  {isOM ? <TrendingUp className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {isOM ? 'Abertura de Oportunidade de Melhoria' : 'Abertura de Não Conformidade'}
                    </h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isOM
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                      }`}>
                      {isOM ? 'Oportunidade de Melhoria' : 'Não Conformidade'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isOM
                      ? 'Registro de proposta de melhoria contínua, otimização de processo ou ação preventiva.'
                      : 'Registro central único: integra Lista Mestre, 6M, Pareto, FMEA e 5W2H.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulário */}
            <form ref={formScrollRef} onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">

              {/* Toast de notificação de rascunho */}
              {toastDraftMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold shadow-md flex items-center justify-between animate-fadeIn">
                  <div className="flex items-center gap-2">
                    <Check size={15} />
                    <span>{toastDraftMsg}</span>
                  </div>
                  <button type="button" onClick={() => setToastDraftMsg(null)} className="text-emerald-200 hover:text-white cursor-pointer">
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Banner de Rascunho Recuperado */}
              {hasDraft && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-fadeIn">
                  <div className="flex items-center gap-2">
                    <Bookmark size={15} className="text-amber-600 shrink-0" />
                    <span>
                      <strong>Rascunho recuperado</strong> {draftSavedAt ? `(salvo às ${draftSavedAt})` : ''} • Você está continuando exatamente de onde parou.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => salvarRascunho(true, false)}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
                      title="Salvar rascunho imediatamente e continuar editando"
                    >
                      <Bookmark size={12} />
                      <span>Salvar rascunho</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => salvarRascunho(true, true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1 shadow-sm"
                      title="Salvar progresso e fechar o formulário com segurança"
                    >
                      <Save size={12} />
                      <span>Salvar e Sair</span>
                    </button>
                    <button
                      type="button"
                      onClick={descartarRascunho}
                      className="px-2.5 py-1 rounded-lg border border-amber-600/40 hover:bg-amber-500/20 text-amber-900 dark:text-amber-100 font-bold text-[11px] transition cursor-pointer"
                      title="Descartar este rascunho e recomeçar do zero"
                    >
                      Descartar Rascunho
                    </button>
                  </div>
                </div>
              )}


              {erro && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{erro}</span>
                </div>
              )}

              {/* BLOCO 1 — CONTEXTO DO OCORRIDO */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin size={14} className="text-emerald-600" />
                    <span>1. Contexto do Ocorrido</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">Onde e quando a situação foi identificada</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Calendar size={13} className="text-emerald-600" />
                      <span>Data do Ocorrido *</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={dataOcorrido}
                      onChange={(e) => setDataOcorrido(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                    />
                  </div>

                  <SearchableSelectBox
                    label="Setor Emitente"
                    icon={<Building2 size={13} className="text-emerald-600" />}
                    value={setorEmitente}
                    onChange={setSetorEmitente}
                    options={setoresDisponiveis.map(s => ({ id: s.id, nome: s.nome, descricao: s.descricao }))}
                    placeholder="Selecione o setor emitente..."
                    emptyNotFoundMessage="Nenhum setor encontrado"
                    required
                    onAddNew={async (novoValor) => {
                      const criado = adicionarSetorSeInedito(novoValor, currentUserName);
                      if (criado) {
                        setSetorEmitente(criado.nome);
                        setLiveSetores(loadStoredNcAc2Setores());
                        notifyNcAc2CadastrosUpdated();
                        setToastDraftMsg(`Setor "${criado.nome}" cadastrado com sucesso!`);
                      }
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SearchableSelectBox
                    label="Local do Ocorrido"
                    icon={<MapPin size={13} className="text-emerald-600" />}
                    value={localOcorrido || localEspecifico}
                    onChange={(val) => {
                      setLocalOcorrido(val);
                      setLocalEspecifico(val);
                    }}
                    options={cadastrosLocais.map(l => ({ id: l.id, nome: l.nome, descricao: l.descricao }))}
                    placeholder="Selecione ou digite para filtrar os locais..."
                    emptyNotFoundMessage="Nenhum local encontrado"
                    onAddNew={async (novoValor) => {
                      const criado = adicionarLocalSeInedito(novoValor, currentUserName);
                      if (criado) {
                        setLocalOcorrido(criado.nome);
                        setLocalEspecifico(criado.nome);
                        setLiveLocais(loadStoredNcAc2Locais());
                        notifyNcAc2CadastrosUpdated();
                        setToastDraftMsg(`Local "${criado.nome}" cadastrado com sucesso!`);
                      }
                    }}
                  />

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Atividade / Operação
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Descarregamento de sacaria, Rebenefício, Empilhamento..."
                      value={atividade}
                      onChange={(e) => setAtividade(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                </div>

                {/* Origem do Desvio */}
                <div className="space-y-3 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SearchableSelectBox
                      label="Origem do Desvio"
                      icon={<Compass size={13} className="text-emerald-600" />}
                      value={origem}
                      onChange={(val) => setOrigem(val as NcAc2Origin)}
                      options={cadastrosOrigens.map(o => ({ id: o.id, nome: o.nome, descricao: o.descricao, badge: o.tipo }))}
                      placeholder="Selecione a origem do desvio..."
                      emptyNotFoundMessage="Nenhuma origem encontrada"
                      required
                      onAddNew={async (novoValor) => {
                        const criado = adicionarOrigemSeInedita(novoValor, currentUserName);
                        if (criado) {
                          setOrigem(criado.nome as NcAc2Origin);
                          setLiveOrigens(loadStoredNcAc2Origens());
                          notifyNcAc2CadastrosUpdated();
                          setToastDraftMsg(`Origem "${criado.nome}" cadastrada com sucesso!`);
                        }
                      }}
                    />

                    {/* Campos condicionais de Origem (somente quando aplicável: Cliente, Fornecedor ou Auditoria) */}
                    <div>
                      {origem === 'Cliente' && (
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Cliente (Nome da Empresa / Solicitante) *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Cooperativa Sul, Cafés do Brasil..."
                            value={origemEmpresa}
                            onChange={(e) => setOrigemEmpresa(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>
                      )}
                      {(origem === 'Fornecedor' || origem === 'Matéria-prima' || origem === 'Insumo' || origem === 'Empresa/Parceiro') && (
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Fornecedor / Parceiro (Nome da Empresa) *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Embalagens São José, Transportadora..."
                            value={origemEmpresa}
                            onChange={(e) => setOrigemEmpresa(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>
                      )}
                      {origem === 'Auditoria' && (
                        <div>
                          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Identificação / Contexto da Auditoria *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Auditoria Interna SGQ 2026, Auditoria Rainforest..."
                            value={origemContexto}
                            onChange={(e) => setOrigemContexto(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* BLOCO 2 — IDENTIFICAÇÃO DO PROBLEMA / OPORTUNIDADE */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <AlertTriangle size={14} className={isOM ? 'text-emerald-600' : 'text-amber-600'} />
                    <span>2. {isOM ? 'Identificação da Melhoria' : 'Identificação da Ocorrência'}</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">Título, descrição clara e ação inicial</span>
                </div>

                {/* Título */}
                <div>
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                    {isOM ? 'Título da Oportunidade de Melhoria *' : 'Título da Ocorrência *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isOM ? 'Ex: Melhoria no fluxo de pesagem de sacarias...' : 'Ex: Sacos rasgados identificados no recebimento...'}
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                  {ocorrenciasSemelhantes.length > 0 && (
                    <div className="mt-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] space-y-2 animate-fade-in">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            {isOM
                              ? `Proposta relacionada (${ocorrenciasSemelhantes.length} encontrada(s)):`
                              : `Possível ocorrência semelhante (${ocorrenciasSemelhantes.length} encontrada(s)):`}
                          </span>
                        </div>
                        <span className="text-[10px] text-amber-700 dark:text-amber-300 font-bold bg-amber-200/50 dark:bg-amber-900/50 px-2 py-0.5 rounded">
                          SGQ Análise
                        </span>
                      </div>

                      <div className="space-y-1 max-h-24 overflow-y-auto pl-1 border-l-2 border-amber-300 dark:border-amber-700">
                        {ocorrenciasSemelhantes.slice(0, 3).map((sem, idx) => (
                          <div key={idx} className="text-[10px]">
                            <strong className="font-mono text-emerald-700 dark:text-emerald-400">{sem.numRegistro}</strong>: {sem.titulo || sem.descricaoDesvio}
                            <span className="text-slate-500 block">Critério: Setor ({sem.departamento}){sem.equipamentoTag ? ` • Equipamento: ${sem.equipamentoTag}` : ''}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Descrição Principal */}
                <div>
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                    {isOM ? 'O que você identificou que pode ser melhorado? *' : 'O que você encontrou de errado? *'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder={isOM
                      ? 'Ex: Sugiro automatizar a pesagem para reduzir o tempo de fila e evitar retrabalho...'
                      : 'Ex: Durante o recebimento, encontrei três sacos rasgados no palete.'}
                    value={descricaoDesvio}
                    onChange={(e) => setDescricaoDesvio(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 resize-y ${isOM ? 'focus:ring-2 focus:ring-emerald-500' : 'focus:ring-2 focus:ring-amber-500'
                      }`}
                  />
                </div>

                {/* Ação Imediata */}
                <div>
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                    {isOM
                      ? 'O que foi feito inicialmente? (quando aplicável)'
                      : 'O que você fez imediatamente? (Ação imediata de contenção)'}
                  </label>
                  <textarea
                    rows={3}
                    placeholder={isOM
                      ? 'Ex: Testar uma guia ajustável com a equipe do primeiro turno.'
                      : 'Ex: Separei o palete e avisei o responsável.'}
                    value={acaoImediataTexto}
                    onChange={(e) => setAcaoImediataTexto(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 resize-y ${isOM ? 'focus:ring-2 focus:ring-emerald-500' : 'focus:ring-2 focus:ring-amber-500'
                      }`}
                  />
                </div>

                {/* Impacto / Custo Potencial (NC) ou Investimento Estimado e Payback (OM) */}
                <div>
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1 flex items-center justify-between">
                    <span>
                      {isOM
                        ? 'Investimento Estimado / Retorno e Payback Previsto'
                        : 'Impacto Financeiro / Custo Potencial'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">(Opcional)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder={isOM
                      ? 'Ex: Investimento de R$ 5.000 em melhoria de sensores; Payback estimado em 2 meses (economia de R$ 2.500/mês).'
                      : 'Ex: R$ 2.500 (perda de insumos, retrabalho na linha, frete extra ou custo operacional gerado pelo desvio).'}
                    value={impactoCusto}
                    onChange={(e) => setImpactoCusto(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 resize-y ${isOM ? 'focus:ring-2 focus:ring-emerald-500' : 'focus:ring-2 focus:ring-amber-500'
                      }`}
                  />
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                    {isOM
                      ? 'Estime custos de implantação, ferramentas necessárias ou o tempo/valor de retorno (Payback) esperado com esta melhoria.'
                      : 'Estime o valor aproximado do prejuízo, retrabalho, perda de produto, frete extra ou custos gerados pelo desvio.'}
                  </p>
                </div>
              </div>

              {/* BLOCO 3 — IMPACTO / RASTREABILIDADE */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Layers size={14} className="text-emerald-600" />
                    <span>3. {isOM ? 'Impacto e Abrangência' : 'Impacto e Rastreabilidade'}</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">Lote, quantidade, gravidade e falha</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Lote Afetado
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: CE042, L-2026-08..."
                      value={lote}
                      onChange={(e) => setLote(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Quantidade Afetada
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 50 sacas, 3.000 kg, 2 pallets..."
                      value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Gravidade / Impacto *
                    </label>
                    <select
                      value={gravidade}
                      onChange={(e) => setGravidade(e.target.value as NcAc2Severity)}
                      className={`w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold ${gravidade === 'Crítica' ? 'text-rose-600' :
                          gravidade === 'Alta' ? 'text-orange-600' :
                            gravidade === 'Média' ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                    >
                      <option value="Baixa">Baixa (Menor / Sem parada)</option>
                      <option value="Média">Média (Moderada)</option>
                      <option value="Alta">Alta (Impacto na operação)</option>
                      {!isOM && <option value="Crítica">Crítica (Interrupção / Risco)</option>}
                    </select>
                  </div>

                  <SearchableSelectBox
                    label="Tipo de Falha"
                    icon={<Tag size={13} className="text-emerald-600" />}
                    value={tipoFalha}
                    onChange={setTipoFalha}
                    options={cadastrosTiposFalha.map((tf) => ({ id: tf.id, nome: tf.nome, descricao: tf.descricao }))}
                    placeholder="Selecione ou digite..."
                    emptyNotFoundMessage="Nenhum tipo de falha encontrado"
                    onAddNew={async (novoValor) => {
                      const criado = adicionarTipoFalhaSeInedito(novoValor, currentUserName);
                      if (criado) {
                        setTipoFalha(criado.nome);
                        setLiveTiposFalha(loadStoredNcAc2TiposFalha());
                        notifyNcAc2CadastrosUpdated();
                        setToastDraftMsg(`Tipo de falha "${criado.nome}" cadastrado com sucesso!`);
                      }
                    }}
                  />
                </div>
              </div>

              {/* BLOCO 4 — DISPOSIÇÃO, DESTINO E PRAZOS */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Building2 size={14} className="text-emerald-600" />
                    <span>4. {isOM ? 'Direcionamento e Prazos' : 'Disposição, Destino e Prazos'}</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">Tratamento, encaminhamento e datas previstas</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SearchableSelectBox
                    label="Disposição do Produto / Lote Afetado"
                    icon={<Package size={13} className="text-emerald-600" />}
                    value={disposicao}
                    onChange={(val) => setDisposicao(val as NcAc2Disposicao)}
                    options={cadastrosDisposicoes.map((dispItem) => ({ id: dispItem.id, nome: dispItem.nome, descricao: dispItem.descricao }))}
                    placeholder="Selecione ou adicione..."
                    emptyNotFoundMessage="Nenhuma disposição encontrada"
                    required
                    onAddNew={async (novoValor) => {
                      const criado = adicionarDisposicaoSeInedita(novoValor, currentUserName);
                      if (criado) {
                        setDisposicao(criado.nome as NcAc2Disposicao);
                        setLiveDisposicoes(loadStoredNcAc2Disposicoes());
                        notifyNcAc2CadastrosUpdated();
                        setToastDraftMsg(`Disposição "${criado.nome}" cadastrada com sucesso!`);
                      }
                    }}
                  />

                  <SearchableSelectBox
                    label="Setor Destino (Tratamento)"
                    icon={<Building2 size={13} className="text-emerald-600" />}
                    value={setorDestino}
                    onChange={(val) => {
                      setSetorDestino(val);
                      setDepartamento(val);
                    }}
                    options={setoresDisponiveis.map(s => ({ id: s.id, nome: s.nome, descricao: s.descricao }))}
                    placeholder="Selecione o setor destino..."
                    emptyNotFoundMessage="Nenhum setor encontrado"
                    required
                    onAddNew={async (novoValor) => {
                      const criado = adicionarSetorSeInedito(novoValor, currentUserName);
                      if (criado) {
                        setSetorDestino(criado.nome);
                        setDepartamento(criado.nome);
                        setLiveSetores(loadStoredNcAc2Setores());
                        notifyNcAc2CadastrosUpdated();
                        setToastDraftMsg(`Setor "${criado.nome}" cadastrado com sucesso!`);
                      }
                    }}
                  />
                </div>

                {disposicao === 'Outro' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 animate-fadeIn">
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Descreva a Medida Adotada na Disposição *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Especifique a medida tomada para o produto/lote..."
                      value={disposicaoDescricaoOutro}
                      onChange={(e) => setDisposicaoDescricaoOutro(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Clock size={13} className="text-emerald-600" />
                      <span>Prazo de Início (Opcional)</span>
                    </label>
                    <input
                      type="date"
                      value={prazoInicio}
                      onChange={(e) => setPrazoInicio(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Clock size={13} className="text-emerald-600" />
                      <span>Prazo de Conclusão (Opcional)</span>
                    </label>
                    <input
                      type="date"
                      value={prazoInicial}
                      onChange={(e) => setPrazoInicial(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                    />
                  </div>
                </div>

                {/* CONFIGURAÇÃO PERSONALIZADA DE SLA (ITEM 4) */}
                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleToggleConfigSla}
                      className={isOM
                        ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-emerald-500 hover:border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 hover:ring-emerald-500/40 text-xs font-bold transition shadow-sm cursor-pointer"
                        : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-orange-500 hover:border-orange-400 bg-orange-50/40 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 ring-2 ring-orange-500/20 hover:ring-orange-500/40 text-xs font-bold transition shadow-sm cursor-pointer"}
                      title="Configuração personalizada de SLA"
                    >
                      <Settings size={13} className={isOM ? (slaCustomAtivo ? "text-emerald-600 dark:text-emerald-400" : "text-emerald-500") : (slaCustomAtivo ? "text-orange-600 dark:text-orange-400" : "text-orange-500")} />
                      <span>{isConfigSlaExpanded ? 'Recolher Configuração de SLA' : (slaCustomAtivo ? 'SLA Personalizado (Configurado)' : 'Configurar SLA')}</span>
                    </button>

                    {slaCustomAtivo && (
                      <span className={`text-[11px] font-semibold ${isOM ? 'text-emerald-600 dark:text-emerald-400' : 'text-orange-600 dark:text-orange-400'}`}>
                        {slaHorasUteis}h úteis • {slaPreviewResult?.jornadaTxt}
                      </span>
                    )}
                  </div>

                  {isConfigSlaExpanded && (
                    <div className="mt-3 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3 animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <div>
                          <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                            <Sliders size={13} className="text-emerald-600" />
                            <span>Configuração de SLA Específica deste Registro</span>
                          </h5>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Padrão corporativo oficial: 48 horas úteis • Segunda a sexta-feira, 07:30 às 17:30.
                          </p>
                        </div>
                        {slaCustomAtivo && (
                          <button
                            type="button"
                            onClick={() => {
                              setSlaCustomAtivo(false);
                              setSlaHorasUteis(48);
                              setSlaDiasUteis([1, 2, 3, 4, 5]);
                              setSlaHoraInicio('07:30');
                              setSlaHoraFim('17:30');
                              setSlaIgnoraFeriados(true);
                            }}
                            className="text-[11px] text-slate-500 hover:text-rose-600 font-semibold underline cursor-pointer"
                          >
                            Restaurar padrão (48h)
                          </button>
                        )}
                      </div>

                      {/* Horas úteis necessárias */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Horas Úteis Necessárias
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          {[24, 48, 72, 120].map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => {
                                setSlaHorasUteis(h);
                                setSlaCustomAtivo(true);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${slaHorasUteis === h
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                                }`}
                            >
                              {h}h {h === 48 ? '(Padrão)' : ''}
                            </button>
                          ))}
                          <div className="flex items-center gap-1.5 ml-2">
                            <input
                              type="number"
                              min={1}
                              max={720}
                              value={slaHorasUteis}
                              onChange={(e) => {
                                setSlaHorasUteis(Math.max(1, parseInt(e.target.value, 10) || 1));
                                setSlaCustomAtivo(true);
                              }}
                              className="w-16 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold font-mono outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                            <span className="text-xs text-slate-500">horas úteis</span>
                          </div>
                        </div>
                      </div>

                      {/* Dias úteis */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Dias Úteis da Jornada
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: 1, label: 'Seg' },
                            { id: 2, label: 'Ter' },
                            { id: 3, label: 'Qua' },
                            { id: 4, label: 'Qui' },
                            { id: 5, label: 'Sex' },
                            { id: 6, label: 'Sáb' },
                            { id: 0, label: 'Dom' },
                          ].map((d) => {
                            const isChecked = slaDiasUteis.includes(d.id);
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => {
                                  setSlaCustomAtivo(true);
                                  setSlaDiasUteis(prev =>
                                    isChecked
                                      ? (prev.length > 1 ? prev.filter(x => x !== d.id) : prev)
                                      : [...prev, d.id]
                                  );
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${isChecked
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                                  }`}
                              >
                                {d.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Horário diário e Feriados */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Início do Expediente
                          </label>
                          <input
                            type="time"
                            value={slaHoraInicio}
                            onChange={(e) => {
                              setSlaHoraInicio(e.target.value);
                              setSlaCustomAtivo(true);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Fim do Expediente
                          </label>
                          <input
                            type="time"
                            value={slaHoraFim}
                            onChange={(e) => {
                              setSlaHoraFim(e.target.value);
                              setSlaCustomAtivo(true);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono outline-none"
                          />
                        </div>
                        <div className="flex items-center pb-1">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={slaIgnoraFeriados}
                              onChange={(e) => {
                                setSlaIgnoraFeriados(e.target.checked);
                                setSlaCustomAtivo(true);
                              }}
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>Pausar em Feriados</span>
                          </label>
                        </div>
                      </div>

                      {/* Prévia em tempo real do SLA */}
                      {slaPreviewResult && (
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Prazo Limite Estimado ({slaPreviewResult.horasUteis}h úteis):
                            </div>
                            <div className="font-bold text-emerald-700 dark:text-emerald-400">
                              {slaPreviewResult.deadline.toLocaleDateString('pt-BR')} às {slaPreviewResult.deadline.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const iso = slaPreviewResult.deadline.toISOString().split('T')[0];
                              setPrazoInicial(iso);
                              setToastDraftMsg(`Prazo de conclusão preenchido com ${slaPreviewResult.deadline.toLocaleDateString('pt-BR')}!`);
                            }}
                            className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-900/60 hover:bg-emerald-200 text-emerald-800 dark:text-emerald-200 font-bold text-[11px] transition self-start sm:self-auto cursor-pointer"
                          >
                            Aplicar como Prazo de Conclusão
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* BLOCO 5 — EVIDÊNCIAS */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Camera size={14} className="text-emerald-600" />
                    <span>5. Evidências ({fotosEvidencias.length}/{NCAC2_FOTOS_CONFIG.MAX_FOTOS})</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">
                    JPG, PNG, WEBP ou PDF (máx. 15 MB PDF, até 5 anexos)
                  </span>
                </div>

                {/* Botões de Ação para Fotos */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/jpg,application/pdf,.pdf"
                    ref={fileInputRef}
                    onChange={handleFilesSelected}
                    className="hidden"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    ref={cameraInputRef}
                    onChange={handleCameraCapture}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={fotosEvidencias.length >= NCAC2_FOTOS_CONFIG.MAX_FOTOS || isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 min-h-[46px] rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50 active:scale-98"
                  >
                    <Camera size={16} />
                    <span>TIRAR FOTO (CÂMERA)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={fotosEvidencias.length >= NCAC2_FOTOS_CONFIG.MAX_FOTOS || isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 min-h-[46px] rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer disabled:opacity-50 active:scale-98"
                  >
                    <ImageIcon size={16} className="text-emerald-600" />
                    <span>ADICIONAR DA GALERIA</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleColarDoClipboardClick}
                    disabled={fotosEvidencias.length >= NCAC2_FOTOS_CONFIG.MAX_FOTOS || isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-3 min-h-[46px] rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer disabled:opacity-50 active:scale-98 shadow-sm"
                    title="Colar imagem copiada da área de transferência (Ctrl+V)"
                  >
                    <ClipboardPaste size={16} className="text-emerald-600 dark:text-emerald-400" />
                    <span>COLAR IMAGEM (CTRL+V)</span>
                  </button>
                </div>

                {/* Área Interativa para Colar (Ctrl+V ou Botão Direito) e Arrastar */}
                <div
                  ref={dropZoneRef}
                  contentEditable={fotosEvidencias.length < NCAC2_FOTOS_CONFIG.MAX_FOTOS && !isSubmitting}
                  suppressContentEditableWarning
                  onPaste={handlePasteOnDropZone}
                  onDrop={handleDropOnDropZone}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (fotosEvidencias.length < NCAC2_FOTOS_CONFIG.MAX_FOTOS) {
                      setIsDraggingOverEvidencias(true);
                    }
                  }}
                  onDragLeave={() => setIsDraggingOverEvidencias(false)}
                  onClick={() => dropZoneRef.current?.focus()}
                  tabIndex={0}
                  className={`relative p-3.5 rounded-xl border-2 border-dashed transition-all cursor-pointer outline-none select-none ${isDraggingOverEvidencias
                      ? 'border-emerald-500 bg-emerald-500/10 scale-[1.01]'
                      : 'border-slate-300 dark:border-slate-700 hover:border-emerald-500/70 bg-white/70 dark:bg-slate-900/60'
                    } ${fotosEvidencias.length >= NCAC2_FOTOS_CONFIG.MAX_FOTOS ? 'opacity-50 cursor-not-allowed' : ''}`}
                  title="Clique aqui e pressione Ctrl + V ou clique com botão direito e escolha Colar para adicionar imagem copiada"
                >
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 text-center sm:text-left pointer-events-none">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <ClipboardPaste size={20} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                        <span>Cole qualquer imagem copiada aqui</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono">
                          Ctrl + V
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 font-normal">ou</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Botão direito → Colar
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        Copie de capturas de tela (Print Screen), WhatsApp, navegadores ou pastas e cole diretamente nesta área.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Feedback temporário de colagem */}
                {pasteFeedbackMsg && (
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
                    <Sparkles size={14} className="shrink-0 text-emerald-600" />
                    <span>{pasteFeedbackMsg}</span>
                  </div>
                )}

                {/* Grade de Miniaturas das Fotos Selecionadas */}
                {fotosEvidencias.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {fotosEvidencias.map((foto, idx) => {
                      const isPdf = foto.file.type === 'application/pdf' || foto.file.name.toLowerCase().endsWith('.pdf');
                      return (
                      <div
                        key={foto.id}
                        className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
                      >
                        {isPdf ? (
                          <div className="w-14 h-14 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                            <FileText size={20} />
                            <span className="text-[8px] font-black uppercase tracking-wider">PDF</span>
                          </div>
                        ) : (
                          <img
                            src={foto.previewUrl}
                            alt={`Prévia ${idx + 1}`}
                            className="w-14 h-14 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-200 truncate" title={foto.file.name}>
                              {foto.file.name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                              {(foto.tamanhoBytes / 1024).toFixed(0)} KB
                            </span>
                          </div>
                          <input
                            type="text"
                            placeholder="Descrição opcional desta foto..."
                            value={foto.descricao}
                            onChange={(e) => handleUpdateDescricaoFoto(foto.id, e.target.value)}
                            disabled={isSubmitting}
                            className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:ring-1 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFoto(foto.id)}
                          disabled={isSubmitting}
                          title="Remover este anexo"
                          className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      );
                    })}
                  </div>
                )}

                {/* Link de Evidências Complementares (Google Drive, SharePoint, etc.) */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1 flex items-center space-x-1.5 text-xs">
                    <Paperclip size={12} className="text-emerald-600" />
                    <span>Link Complementar de Pasta / Documento (Opcional)</span>
                  </label>
                  <input
                    type="url"
                    placeholder="Ex: https://drive.google.com/drive/folders/... ou link de nuvem"
                    value={evidenciasAnexo}
                    onChange={(e) => setEvidenciasAnexo(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* BLOCO 6 — MÁQUINA / EQUIPAMENTO CADASTRADO */}
              <div className={`p-4 rounded-2xl border transition-all ${envolveMaquina
                  ? 'bg-sky-500/10 border-sky-500/40'
                  : 'bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                }`}>
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Wrench size={14} className={envolveMaquina ? "text-sky-600 dark:text-sky-400" : "text-slate-400"} />
                    <span>6. Máquina / Equipamento</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">Integração Registro Patrimonial</span>
                </div>

                <div className="mt-2">
                  <label className="flex items-center space-x-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={envolveMaquina}
                      onChange={(e) => {
                        setEnvolveMaquina(e.target.checked);
                        if (e.target.checked && !gerarOsSimultanea) {
                          setGerarOsSimultanea(true);
                        }
                      }}
                      className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                    />
                    <span className="font-bold text-slate-900 dark:text-white">
                      A ocorrência envolve máquina ou equipamento cadastrado?
                    </span>
                  </label>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 ml-6.5">
                    <span className="font-semibold text-sky-700 dark:text-sky-300">Contexto Operacional:</span> Este campo apenas disponibiliza o equipamento e falha como contexto para investigação humana. Não cria incidência automática na categoria Máquina do Ishikawa nem no Pareto.
                  </p>
                </div>

                {envolveMaquina && (
                  <div className="mt-3 pt-3 border-t border-sky-200 dark:border-sky-800/60 space-y-3 animate-fadeIn">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-sky-950 dark:text-sky-200 text-[11px] mb-1">
                          Equipamento no Registro Patrimonial *
                        </label>
                        <select
                          value={selectedEquipamentoTag}
                          onChange={(e) => setSelectedEquipamentoTag(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none font-semibold text-slate-800 dark:text-slate-200"
                        >
                          <option value="">Selecione o equipamento...</option>
                          {equipamentosPatrimonio.map(eq => (
                            <option key={eq.id} value={eq.tag}>
                              [{eq.tag}] {eq.description} {eq.room ? `(${eq.room})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-sky-950 dark:text-sky-200 text-[11px] mb-1">
                          Tipo de Falha / Quebra
                        </label>
                        <select
                          value={tipoFalhaMaquina}
                          onChange={(e) => setTipoFalhaMaquina(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none font-semibold text-slate-800 dark:text-slate-200"
                        >
                          {cadastrosTiposFalha.map((tf) => (
                            <option key={tf.id} value={tf.nome}>{tf.nome}</option>
                          ))}
                          {!cadastrosTiposFalha.some(tf => tf.nome === tipoFalhaMaquina) && (
                            <option value={tipoFalhaMaquina}>{tipoFalhaMaquina}</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-sky-950 dark:text-sky-200 text-[11px] mb-1">
                        Descrição do Problema na Máquina
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Travamento da correia transportadora, queima de sensor, folga de eixo..."
                        value={descricaoFalhaMaquina}
                        onChange={(e) => setDescricaoFalhaMaquina(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none"
                      />
                    </div>

                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800 flex items-center justify-between">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={gerarOsSimultanea}
                          onChange={(e) => setGerarOsSimultanea(e.target.checked)}
                          className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-sky-900 dark:text-sky-300">
                          Gerar Ordem de Serviço (O.S.) vinculada automaticamente no CMMS
                        </span>
                      </label>
                      <span className="text-[10px] text-sky-600 dark:text-sky-400 font-mono">
                        Vínculo bidirecional NC ↔ Equipamento ↔ O.S.
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Rodapé com Informação do Emitente, Progresso Granular e Botões */}
              <div className="flex flex-col pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                {/* Barra de Progresso Granular com indicação da etapa ativa */}
                {isSubmitting && uploadProgressState && (
                  <div className="w-full p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs animate-fadeIn">
                    <div className="flex items-center justify-between font-bold text-emerald-800 dark:text-emerald-300 mb-1.5">
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                        {uploadProgressState.stage === 'otimizando' && `Otimizando foto ${uploadProgressState.current} de ${uploadProgressState.total}...`}
                        {uploadProgressState.stage === 'enviando' && `Enviando foto ${uploadProgressState.current} de ${uploadProgressState.total}...`}
                        {uploadProgressState.stage === 'salvando' && (uploadProgressState.total > 0 ? 'Salvando ocorrência no sistema...' : 'Registrando ocorrência...')}
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-400">{uploadProgressState.porcentagem}%</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all duration-300 ease-out rounded-full"
                        style={{ width: `${uploadProgressState.porcentagem}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {uploadProgressState.nomeArquivo}
                    </p>
                  </div>
                )}

                <div className="sticky bottom-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md -mx-6 -mb-6 p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-lg">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => salvarRascunho(true, true)}
                      disabled={isSubmitting}
                      className="flex-1 sm:flex-initial px-3.5 py-2.5 min-h-[44px] rounded-xl border border-emerald-500/50 bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition flex items-center justify-center gap-1.5 text-xs cursor-pointer active:scale-98 shadow-sm"
                      title="Salvar o progresso e fechar para continuar depois de onde parou exatamente"
                    >
                      <Save size={14} className="text-white" />
                      <span>Salvar e Sair</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => salvarRascunho(true, false)}
                      disabled={isSubmitting}
                      className="flex-1 sm:flex-initial px-3.5 py-2.5 min-h-[44px] rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold transition flex items-center justify-center gap-1.5 text-xs cursor-pointer active:scale-98"
                      title="Salvar rascunho e continuar preenchendo nesta tela"
                    >
                      <Bookmark size={14} />
                      <span>Salvar Rascunho</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      disabled={isSubmitting}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold transition disabled:opacity-50 cursor-pointer active:scale-98"
                    >
                      Cancelar
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-xl text-white font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center space-x-2 transition disabled:opacity-50 cursor-pointer active:scale-98 ${isOM
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-500/20'
                      }`}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {uploadProgressState
                            ? (uploadProgressState.stage === 'salvando'
                              ? (isOM ? 'Gravando melhoria...' : 'Gravando ocorrência...')
                              : `Enviando ${uploadProgressState.current}/${uploadProgressState.total}...`)
                            : (isOM ? 'Registrando melhoria...' : 'Registrando ocorrência...')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>{isOM ? 'Salvar Oportunidade de Melhoria' : 'Salvar Registro'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

            </form>
          </>
        )}


        {/* Diálogo de confirmação de descarte de alterações não salvas */}
        {showConfirmDiscard && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleIn">
              <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Salvar progresso antes de sair?
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Você possui dados preenchidos no formulário de {isOM ? 'Oportunidade de Melhoria' : 'Não Conformidade'}. Deseja salvar seu progresso para continuar exatamente de onde parou depois?
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmDiscard(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold transition cursor-pointer text-xs"
                >
                  Continuar Preenchendo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    descartarRascunho();
                    setShowConfirmDiscard(false);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition cursor-pointer shadow-lg shadow-rose-600/20 text-xs"
                >
                  Descartar e Sair
                </button>
                <button
                  type="button"
                  onClick={() => {
                    salvarRascunho(true, true);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition cursor-pointer shadow-lg shadow-emerald-600/20 text-xs flex items-center gap-1.5"
                >
                  <Save size={13} />
                  <span>Salvar e Sair</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ProductionEntry, WarehouseActivity, WarehouseSector } from '../../types';
import { 
  ACTIVITY_SECTOR_MAP, 
  ALL_ACTIVITIES, 
  calculateDuration, 
  timeToHours, 
  hoursToTime,
  RebeneficioTargetConfig,
  loadRebeneficioTarget,
  saveRebeneficioTarget,
  DEFAULT_REBENEFICIO_TARGET,
  ShiftPreset,
  DEFAULT_SHIFT_PRESETS,
  loadShiftPresets,
  saveShiftPresets,
  SectorTargetConfig,
  loadSectorTargets,
  getSectorTarget
} from '../../services/warehouseData';
import { GlpExchangeRecord } from '../glp/types';
import { AssetRecord } from '../inventarioPatrimonial/types';
import { 
  GlpEquipmentInfo,
  EmpilhadeiraItem,
  getEmpilhadeirasConsolidadas,
  calcularTaxasMediasGlp,
  calcularCustoGlpAtividade,
  carregarEquipeDia,
  salvarEquipeDia,
  calcularEquipeDiaResumo,
  EquipeDisponivelDia
} from './utils/glpIntegrationUtils';
import { 
  STOPPAGE_REASONS, 
  exportProductionEntriesCSV, 
  isDateLocked, 
  setDateLock, 
  getGuideTraceability 
} from '../../services/warehouseEntryHelpers';
import { WarehouseQuickGridModal } from './WarehouseQuickGridModal';
import { WarehouseActivityChecklist } from './WarehouseActivityChecklist';
import { WarehouseOEEAnalyticsModal } from './WarehouseOEEAnalyticsModal';
import { WarehouseLotTraceAndCostModal } from './WarehouseLotTraceAndCostModal';
import { WarehouseQuickNCModal } from './WarehouseQuickNCModal';
import { WarehouseProductionReportModal } from './WarehouseProductionReportModal';
import { WarehouseCustomExporterModal } from './WarehouseCustomExporterModal';
import { WarehouseImportExcelModal, downloadDailyEntryTemplate } from './WarehouseImportExcelModal';
import { WarehouseBackupRestoreModal } from './WarehouseBackupRestoreModal';
import { 
  WarehouseBatchActionsBar, 
  BatchDateModal, 
  BatchDeleteModal, 
  WarehouseGuideTraceabilityCard 
} from './WarehouseBatchActions';
import { Card, Button } from '../ui';
import { 
  PlusCircle, 
  Clock, 
  Calendar, 
  Layers, 
  Calculator, 
  CheckCircle2, 
  Trash2, 
  Edit3, 
  Search, 
  ArrowRight,
  Target,
  TrendingUp,
  RotateCcw,
  Sliders,
  Check,
  ChevronDown,
  ChevronUp,
  Save,
  AlertTriangle,
  AlertCircle,
  X,
  Lock,
  Unlock,
  Plus,
  Copy,
  FileText,
  Download,
  Table,
  FileSpreadsheet,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  CheckSquare,
  Square,
  CopyCheck,
  History,
  Percent,
  Zap,
  Building2,
  Users,
  Database,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Flame,
  Truck,
  CalendarCheck
} from 'lucide-react';

// Multi-interval Time Calculator interface
interface CalcInterval {
  id: string;
  start: string;
  end: string;
}

// Helper to parse localized / dot-separated numbers safely into integer/number
export const parseFormattedSacas = (val: string | number | undefined | null): number => {
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return 0;
    if (val > 1000000) {
      const s = String(val);
      const match = s.match(/^(\d{1,5})0{6,}\d*$/);
      return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
    }
    return Math.round(val);
  }
  if (!val) return 0;
  const str = String(val).trim();
  if (!str) return 0;

  let cleanStr = str;
  if (cleanStr.includes('.') && cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/\./g, '').replace(/,/g, '.');
  } else if (cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/,/g, '.');
  } else if (cleanStr.includes('.')) {
    const parts = cleanStr.split('.');
    if (parts.length > 2) {
      cleanStr = cleanStr.replace(/\./g, '');
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      cleanStr = cleanStr.replace(/\./g, '');
    }
  }

  const num = parseFloat(cleanStr);
  if (isNaN(num) || num <= 0) return 0;

  if (num > 1000000) {
    const s = String(Math.round(num));
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  }

  return Math.round(num);
};

// Helper to format numbers with pt-BR thousand dots (e.g. 2308 -> 2.308)
export const formatSacasDisplay = (val: string | number | undefined | null): string => {
  if (val === '' || val === undefined || val === null) return '';
  const num = parseFormattedSacas(val);
  return num.toLocaleString('pt-BR');
};

// LocalStorage key and helpers for Automatic Shift Mode based on day of week
const AUTO_SHIFT_MODE_KEY = 'warehouse_auto_shift_mode';

export const loadAutoShiftMode = (): boolean => {
  try {
    const val = localStorage.getItem(AUTO_SHIFT_MODE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
};

export const saveAutoShiftMode = (enabled: boolean): void => {
  try {
    localStorage.setItem(AUTO_SHIFT_MODE_KEY, String(enabled));
  } catch {}
};

export const getAutoShiftPresetForDate = (dateStr: string, presets: ShiftPreset[]): ShiftPreset | null => {
  if (!dateStr || !presets || presets.length === 0) return null;
  try {
    const parts = dateStr.split('-').map(Number);
    if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return null;
    const [y, m, d] = parts;
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat

    if (dayOfWeek === 5) {
      // Sexta-feira: 07:30 às 17:00 (Jornada 08:30)
      const fri = presets.find(p => p.id === 'sexta' || p.name.toLowerCase().includes('sexta'));
      if (fri) return fri;
    } else if (dayOfWeek >= 1 && dayOfWeek <= 4) {
      // Segunda a Quinta: 07:30 às 17:30 (Jornada 08:52)
      const segQui = presets.find(p => p.id === 'seg_qui' || p.name.toLowerCase().includes('segunda'));
      if (segQui) return segQui;
    }
  } catch {
    return null;
  }
  return presets[0] || null;
};

// Modal for editing any shift preset (Segunda a Quinta, Sexta, Turma 05:00, 2º Turno, custom)
interface EditShiftModalProps {
  preset: ShiftPreset;
  onClose: () => void;
  onSave: (updated: ShiftPreset) => void;
  onDelete?: (id: string, name: string) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const DIAS_SEMANA_OPCOES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const EditShiftModal: React.FC<EditShiftModalProps> = ({
  preset,
  onClose,
  onSave,
  onDelete,
  addNotification,
}) => {
  const [name, setName] = useState(preset.name);
  const [entrada, setEntrada] = useState(preset.entrada);
  const [intervalo, setIntervalo] = useState(preset.intervalo);
  const [saida, setSaida] = useState(preset.saida);
  const [diasSemana, setDiasSemana] = useState<string[]>(preset.diasSemana || ['Seg', 'Ter', 'Qua', 'Qui', 'Sex']);

  const toggleDia = (dia: string) => {
    setDiasSemana(prev => prev.includes(dia) ? prev.filter(d => d !== dia) : [...prev, dia]);
  };

  const netTimeStr = useMemo(() => {
    const rawDur = calculateDuration(entrada, saida);
    const rawH = timeToHours(rawDur);
    const intH = timeToHours(intervalo);
    const netH = Math.max(0, rawH - intH);
    return hoursToTime(netH);
  }, [entrada, intervalo, saida]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      addNotification?.('Informe o nome da jornada / turno.', 'error');
      return;
    }

    const updated: ShiftPreset = {
      ...preset,
      name: name.trim(),
      badge: `${entrada} às ${saida}`,
      entrada,
      intervalo,
      saida,
      description: `Almoço/Pausa: ${intervalo} (Líq. ${netTimeStr})`,
      diasSemana,
    };

    onSave(updated);
    addNotification?.(`Jornada "${updated.name}" atualizada com sucesso!`, 'success');
  };

  return (
    <div 
      style={{ zIndex: 999990 }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Editar Dados da Jornada
              </h3>
              <p className="text-xs text-slate-400">
                Ajuste os horários de entrada, pausa, saída e dias da semana para esta escala.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Nome do Turno / Escala <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 1º Turno, Turma 05:00, 2º Turno..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Entrada
              </label>
              <input
                type="time"
                required
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Almoço / Pausa
              </label>
              <input
                type="time"
                required
                value={intervalo}
                onChange={(e) => setIntervalo(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Saída
              </label>
              <input
                type="time"
                required
                value={saida}
                onChange={(e) => setSaida(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Dias da Semana Aplicáveis */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Dias da Semana Aplicáveis:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DIAS_SEMANA_OPCOES.map(d => {
                const active = diasSemana.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDia(d)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Computed Net Working Hours */}
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Jornada Líquida Calculada:
            </span>
            <span className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-lg border border-emerald-300 dark:border-emerald-700">
              {netTimeStr}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {onDelete && preset.isCustom ? (
              <button
                type="button"
                onClick={() => onDelete(preset.id, preset.name)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Jornada
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={15} /> Salvar Jornada
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// Modal for creating a New Production Entry with Integrated Tabbed Calculator, Meta Configurator & Shift Schedule
interface NewEntryModalProps {
  selectedDate: string;
  setSelectedDate: (d: string) => void;
  autoHorasSemProducao: string;
  rebeneficioTarget: RebeneficioTargetConfig;
  onUpdateRebeneficioTarget?: (updated: RebeneficioTargetConfig) => void;
  totalRebeneficioDia: number;
  onClose: () => void;
  onAdd: (entry: Omit<ProductionEntry, 'id'>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  initialHorasProducao?: string;
  initialTab?: 'form' | 'calculator' | 'meta' | 'jornada';
  
  // Shift / Jornada state and handlers
  shiftPresets: ShiftPreset[];
  selectedPresetId: string;
  onSelectPreset: (preset: ShiftPreset) => void;
  onDeleteShift: (id: string, name: string, e: React.MouseEvent) => void;
  onClearAllShifts: () => void;
  onResetDefaultShifts: () => void;
  onAddNewShift: (e: React.FormEvent) => void;
  isAddShiftOpen: boolean;
  setIsAddShiftOpen: React.Dispatch<React.SetStateAction<boolean>>;
  newShiftName: string;
  setNewShiftName: (val: string) => void;
  newShiftEntrada: string;
  setNewShiftEntrada: (val: string) => void;
  newShiftIntervalo: string;
  setNewShiftIntervalo: (val: string) => void;
  newShiftSaida: string;
  setNewShiftSaida: (val: string) => void;
  setShiftToEdit: (preset: ShiftPreset | null) => void;
  newShiftDiasSemana?: string[];
  setNewShiftDiasSemana?: (val: string[]) => void;
  
  horaEntrada: string;
  setHoraEntrada: (val: string) => void;
  horaIntervalo: string;
  setHoraIntervalo: (val: string) => void;
  horaSaida: string;
  setHoraSaida: (val: string) => void;
  setSelectedPresetId: (val: string) => void;
  jornadaTotal: string;
  autoShiftMode?: boolean;
  setAutoShiftMode?: (enabled: boolean) => void;
  listaTerceiros?: string[];
  empilhadeiras?: EmpilhadeiraItem[];
  glpRecords?: GlpExchangeRecord[];
}

const NewEntryModal: React.FC<NewEntryModalProps> = ({
  selectedDate,
  setSelectedDate,
  autoHorasSemProducao,
  rebeneficioTarget,
  onUpdateRebeneficioTarget,
  totalRebeneficioDia,
  onClose,
  onAdd,
  addNotification,
  initialHorasProducao = '',
  initialTab = 'form',
  shiftPresets,
  selectedPresetId,
  onSelectPreset,
  onDeleteShift,
  onClearAllShifts,
  onResetDefaultShifts,
  onAddNewShift,
  isAddShiftOpen,
  setIsAddShiftOpen,
  newShiftName,
  setNewShiftName,
  newShiftEntrada,
  setNewShiftEntrada,
  newShiftIntervalo,
  setNewShiftIntervalo,
  newShiftSaida,
  setNewShiftSaida,
  setShiftToEdit,
  newShiftDiasSemana,
  setNewShiftDiasSemana,
  horaEntrada,
  setHoraEntrada,
  horaIntervalo,
  setHoraIntervalo,
  horaSaida,
  setHoraSaida,
  setSelectedPresetId,
  jornadaTotal,
  autoShiftMode = true,
  setAutoShiftMode,
  listaTerceiros = [],
  empilhadeiras = [],
  glpRecords = [],
}) => {
  const [activeTab, setActiveTab] = useState<'form' | 'calculator' | 'meta' | 'jornada'>(initialTab);

  // Form Fields - starts clean/zeroed with empty selection
  const [data, setData] = useState(selectedDate);
  const [turno, setTurno] = useState<string>('1º');
  const [tipoOperacao, setTipoOperacao] = useState<'PROPRIA' | 'TERCEIRO'>('PROPRIA');
  const [clienteTerceiro, setClienteTerceiro] = useState<string>('');
  const [atividade, setAtividade] = useState<WarehouseActivity | ''>('');
  const [qtddSacas, setQtddSacas] = useState<string>('');
  const [numGuia, setNumGuia] = useState<string>('');
  const [horasProducao, setHorasProducao] = useState<string>(initialHorasProducao);
  const [numColab, setNumColab] = useState<string>('');
  const [detalhes, setDetalhes] = useState<string>('');
  const [motivoParada, setMotivoParada] = useState<string>('');
  const [showStoppageSection, setShowStoppageSection] = useState<boolean>(false);

  // Empilhadeira & Consumo de GLP
  const [empilhadeiraTag, setEmpilhadeiraTag] = useState<string>('');
  const [empilhadeiraNome, setEmpilhadeiraNome] = useState<string>('');
  const [empilhadeiraHoras, setEmpilhadeiraHoras] = useState<string>('');
  const [showEmpilhadeiraSection, setShowEmpilhadeiraSection] = useState<boolean>(false);

  const handleSelectEmpilhadeira = (tag: string) => {
    setEmpilhadeiraTag(tag);
    const found = empilhadeiras.find(e => e.tag === tag);
    if (found) {
      setEmpilhadeiraNome(`${found.tag} - ${found.nome}`);
    } else {
      setEmpilhadeiraNome('');
    }
    if (!empilhadeiraHoras && horasProducao && horasProducao !== '00:00') {
      setEmpilhadeiraHoras(horasProducao);
    }
  };

  const liveGlpPreview = useMemo(() => {
    if (!empilhadeiraTag || !empilhadeiraHoras || empilhadeiraHoras === '00:00') return null;
    const taxas = calcularTaxasMediasGlp(glpRecords || []);
    return calcularCustoGlpAtividade({
      empilhadeiraTag,
      empilhadeiraHoras,
      horasProducao,
      qtddSacas: parseFormattedSacas(qtddSacas)
    }, taxas);
  }, [empilhadeiraTag, empilhadeiraHoras, horasProducao, qtddSacas, glpRecords]);
  
  // Rebenefício Yield Calculator State
  const [showYieldHelper, setShowYieldHelper] = useState(false);
  const [yieldEntrada, setYieldEntrada] = useState('');
  const [yieldSaida, setYieldSaida] = useState('');
  const [yieldQuebra, setYieldQuebra] = useState('');

  // Global Form Validation & Active Sector Target State
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [activeSectorTarget, setActiveSectorTarget] = useState<SectorTargetConfig | null>(null);

  // When activity is chosen, auto load sector target
  const handleSelectActivity = (act: WarehouseActivity | '') => {
    setAtividade(act);
    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.atividade;
      return copy;
    });

    if (act) {
      const target = getSectorTarget(act);
      setActiveSectorTarget(target);
    } else {
      setActiveSectorTarget(null);
    }
  };

  // Keyboard Navigation Refs & Focus Management
  const dataInputRef = useRef<HTMLInputElement>(null);
  const atividadeSelectRef = useRef<HTMLSelectElement>(null);
  const qtddSacasInputRef = useRef<HTMLInputElement>(null);
  const numGuiaInputRef = useRef<HTMLInputElement>(null);
  const horasProducaoInputRef = useRef<HTMLInputElement>(null);
  const motivoParadaSelectRef = useRef<HTMLSelectElement>(null);
  const numColabInputRef = useRef<HTMLInputElement>(null);
  const detalhesTextareaRef = useRef<HTMLTextAreaElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);

  // Consecutive Batch Mode State (allows filling consecutive lots without closing modal)
  const [isConsecutiveMode, setIsConsecutiveMode] = useState<boolean>(true);
  const [keepActivityOnSave, setKeepActivityOnSave] = useState<boolean>(true);
  const [consecutiveSessionCount, setConsecutiveSessionCount] = useState<number>(0);
  const [lastSavedSummary, setLastSavedSummary] = useState<string | null>(null);

  // Auto focus first relevant input when modal opens or tab changes
  useEffect(() => {
    if (activeTab === 'form') {
      const timer = setTimeout(() => {
        if (!atividade && atividadeSelectRef.current) {
          atividadeSelectRef.current.focus();
        } else if (qtddSacasInputRef.current) {
          qtddSacasInputRef.current.focus();
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  // Form Draft & Unsaved Changes Management (talos_warehouse_entry_draft_v1)
  const [showDraftPrompt, setShowDraftPrompt] = useState<boolean>(false);
  const [existingDraft, setExistingDraft] = useState<any | null>(null);

  // Check on mount if a draft was previously saved
  useEffect(() => {
    try {
      const raw = localStorage.getItem('talos_warehouse_entry_draft_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.atividade || parsed.qtddSacas || parsed.numGuia || parsed.horasProducao)) {
          setExistingDraft(parsed);
        }
      }
    } catch (_) {}
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    return (
      Boolean(atividade) ||
      Boolean(qtddSacas && qtddSacas.trim() !== '') ||
      Boolean(numGuia && numGuia.trim() !== '') ||
      Boolean(horasProducao && horasProducao.trim() !== '' && horasProducao !== '--:--' && horasProducao !== initialHorasProducao) ||
      Boolean(detalhes && detalhes.trim() !== '') ||
      Boolean(clienteTerceiro && clienteTerceiro.trim() !== '')
    );
  }, [atividade, qtddSacas, numGuia, horasProducao, initialHorasProducao, detalhes, clienteTerceiro]);

  const handleAttemptClose = () => {
    if (hasUnsavedChanges) {
      setShowDraftPrompt(true);
    } else {
      onClose();
    }
  };

  const handleSaveDraftAndClose = () => {
    try {
      const draftObj = {
        data,
        tipoOperacao,
        clienteTerceiro,
        atividade,
        qtddSacas,
        numGuia,
        horasProducao,
        numColab,
        detalhes,
        motivoParada,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem('talos_warehouse_entry_draft_v1', JSON.stringify(draftObj));
      addNotification?.('Rascunho do apontamento salvo com sucesso!', 'success');
    } catch (_) {}
    setShowDraftPrompt(false);
    onClose();
  };

  const handleDiscardDraftAndClose = () => {
    try {
      localStorage.removeItem('talos_warehouse_entry_draft_v1');
    } catch (_) {}
    setShowDraftPrompt(false);
    onClose();
  };

  const handleRestoreDraft = () => {
    if (!existingDraft) return;
    if (existingDraft.data) setData(existingDraft.data);
    if (existingDraft.tipoOperacao) setTipoOperacao(existingDraft.tipoOperacao);
    if (existingDraft.clienteTerceiro) setClienteTerceiro(existingDraft.clienteTerceiro);
    if (existingDraft.atividade) handleSelectActivity(existingDraft.atividade);
    if (existingDraft.qtddSacas) setQtddSacas(existingDraft.qtddSacas);
    if (existingDraft.numGuia) setNumGuia(existingDraft.numGuia);
    if (existingDraft.horasProducao) setHorasProducao(existingDraft.horasProducao);
    if (existingDraft.numColab) setNumColab(existingDraft.numColab);
    if (existingDraft.detalhes) setDetalhes(existingDraft.detalhes);
    if (existingDraft.motivoParada) {
      setMotivoParada(existingDraft.motivoParada);
      setShowStoppageSection(true);
    }
    setExistingDraft(null);
    addNotification?.('Rascunho restaurado com sucesso!', 'info');
  };

  // Global keydown handler inside modal for Escape & Ctrl+Enter
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleAttemptClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [hasUnsavedChanges, onClose]);

  // Form Field Enter/Tab/Shift navigation handler
  const handleFieldKeyDown = (
    e: React.KeyboardEvent,
    currentField: 'data' | 'atividade' | 'qtddSacas' | 'numGuia' | 'horasProducao' | 'motivoParada' | 'numColab' | 'detalhes'
  ) => {
    // Ctrl+Enter or Cmd+Enter -> Instant Save & Next Lot
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();

      if (e.shiftKey) {
        // Navigate backwards
        switch (currentField) {
          case 'detalhes':
            numColabInputRef.current?.focus();
            break;
          case 'numColab':
            if (dynamicAutoHorasSemProducao !== '00:00') {
              motivoParadaSelectRef.current?.focus();
            } else {
              horasProducaoInputRef.current?.focus();
            }
            break;
          case 'motivoParada':
            horasProducaoInputRef.current?.focus();
            break;
          case 'horasProducao':
            numGuiaInputRef.current?.focus();
            break;
          case 'numGuia':
            qtddSacasInputRef.current?.focus();
            break;
          case 'qtddSacas':
            atividadeSelectRef.current?.focus();
            break;
          case 'atividade':
            dataInputRef.current?.focus();
            break;
        }
        return;
      }

      // Navigate forward
      switch (currentField) {
        case 'data':
          atividadeSelectRef.current?.focus();
          break;
        case 'atividade':
          qtddSacasInputRef.current?.focus();
          break;
        case 'qtddSacas':
          numGuiaInputRef.current?.focus();
          break;
        case 'numGuia':
          horasProducaoInputRef.current?.focus();
          break;
        case 'horasProducao':
          if (dynamicAutoHorasSemProducao !== '00:00') {
            motivoParadaSelectRef.current?.focus();
          } else {
            numColabInputRef.current?.focus();
          }
          break;
        case 'motivoParada':
          numColabInputRef.current?.focus();
          break;
        case 'numColab':
          detalhesTextareaRef.current?.focus();
          break;
        case 'detalhes':
          // Submits and immediately focuses next lot!
          handleSubmit(e);
          break;
      }
    }
  };

  // Meta Tab Local Draft State
  const [modalMetaDraft, setModalMetaDraft] = useState<RebeneficioTargetConfig>({ ...rebeneficioTarget });
  const [isSavedMetaMessage, setIsSavedMetaMessage] = useState(false);

  // Multi-interval Time Calculator State inside Modal - Starts with 1 single clean line
  const [modalIntervals, setModalIntervals] = useState<CalcInterval[]>([
    { id: '1', start: '', end: '' },
  ]);
  const [copiedCalc, setCopiedCalc] = useState(false);

  const modalCalcResult = useMemo(() => {
    let totalHours = 0;
    modalIntervals.forEach(interval => {
      if (interval.start && interval.end) {
        const dur = calculateDuration(interval.start, interval.end);
        totalHours += timeToHours(dur);
      }
    });
    return hoursToTime(totalHours);
  }, [modalIntervals]);

  const handleCopyCalc = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(modalCalcResult);
      } else {
        const el = document.createElement('textarea');
        el.value = modalCalcResult;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedCalc(true);
      setTimeout(() => setCopiedCalc(false), 2000);
      addNotification?.(`Total ${modalCalcResult} copiado para a área de transferência!`, 'success');
    } catch {
      addNotification?.(`Total: ${modalCalcResult}`, 'info');
    }
  };

  const handleApplyCalcToForm = () => {
    setHorasProducao(modalCalcResult);
    setActiveTab('form');
    addNotification?.(`Horas de Produção preenchidas com ${modalCalcResult}!`, 'success');
  };

  const handleUpdateInterval = (id: string, field: 'start' | 'end', value: string) => {
    setModalIntervals(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleAddInterval = () => {
    setModalIntervals(prev => [...prev, { id: String(Date.now()), start: '', end: '' }]);
  };

  const handleRemoveInterval = (id: string) => {
    if (modalIntervals.length <= 1) return;
    setModalIntervals(prev => prev.filter(item => item.id !== id));
  };

  const handleClearIntervals = () => {
    setModalIntervals([
      { id: '1', start: '', end: '' },
    ]);
  };

  // Dynamic calculation of Horas Sem Produção in Modal based on active Jornada:
  // Horas sem Produção = Math.max(0, Jornada Líquida - Horas c/ Produção)
  const dynamicAutoHorasSemProducao = useMemo(() => {
    const jH = timeToHours(jornadaTotal);
    const pH = timeToHours(horasProducao || '00:00');
    return hoursToTime(Math.max(0, jH - pH));
  }, [jornadaTotal, horasProducao]);

  // Current parsed numeric sacas
  const currentSacasNum = useMemo(() => {
    return parseFormattedSacas(qtddSacas);
  }, [qtddSacas]);

  // Live Metrics
  const liveSacasPorHora = useMemo(() => {
    const sacas = currentSacasNum;
    const hProd = timeToHours(horasProducao);
    return hProd > 0 ? Math.round(sacas / hProd) : 0;
  }, [currentSacasNum, horasProducao]);

  const liveTaxaUtilizacao = useMemo(() => {
    const hProd = timeToHours(horasProducao);
    const jH = timeToHours(jornadaTotal);
    const total = jH > 0 ? jH : (hProd + timeToHours(dynamicAutoHorasSemProducao));
    return total > 0 ? Math.min(100, Math.round((hProd / total) * 100)) : 0;
  }, [horasProducao, jornadaTotal, dynamicAutoHorasSemProducao]);

  const isRebeneficioActivity = useMemo(() => {
    if (!atividade) return false;
    return (
      atividade === 'REBENEFÍCIO (PRODUÇÃO)' ||
      atividade === 'REBENEFÍCIO (REPASSE)'
    );
  }, [atividade]);

  // Real-time calculation if current activity volume reached the sector's expected target
  const sectorAttainment = useMemo(() => {
    if (!activeSectorTarget || currentSacasNum <= 0) return null;
    const isReached = currentSacasNum >= activeSectorTarget.metaDiaria;
    const pct = Math.round((currentSacasNum / (activeSectorTarget.metaDiaria || 1)) * 100);
    return {
      isReached,
      pct,
      metaDiaria: activeSectorTarget.metaDiaria,
      metaPorHora: activeSectorTarget.metaPorHora,
      setor: activeSectorTarget.setor,
    };
  }, [activeSectorTarget, currentSacasNum]);

  const hasFilledProduction = useMemo(() => {
    return (
      Boolean(atividade) &&
      qtddSacas.trim() !== '' &&
      Boolean(horasProducao) &&
      horasProducao.trim() !== '' &&
      horasProducao !== '--:--' &&
      numColab.trim() !== ''
    );
  }, [atividade, qtddSacas, horasProducao, numColab]);

  const isMetaNotReached = useMemo(() => {
    if (!isRebeneficioActivity || !hasFilledProduction) return false;
    const somaComEste = totalRebeneficioDia + currentSacasNum;
    return (
      somaComEste < modalMetaDraft.metaDiaria ||
      (liveSacasPorHora > 0 && liveSacasPorHora < modalMetaDraft.metaPorHora)
    );
  }, [isRebeneficioActivity, hasFilledProduction, totalRebeneficioDia, currentSacasNum, liveSacasPorHora, modalMetaDraft]);

  const hasJustification = useMemo(() => {
    const trimmed = detalhes.trim();
    return (
      trimmed.length >= 3 &&
      trimmed !== '-' &&
      trimmed !== 'N/A' &&
      trimmed !== 'SEM MOVIMENTAÇÕES NO DIA'
    );
  }, [detalhes]);

  const showJustificationAlert = isRebeneficioActivity && hasFilledProduction && isMetaNotReached && !hasJustification;

  const isFormComplete = useMemo(() => {
    if (!atividade) return false;
    if (qtddSacas.trim() === '') return false;
    if (!horasProducao || horasProducao.trim() === '' || horasProducao === '--:--') return false;
    if (numColab.trim() === '') return false;
    if (!numGuia.trim() && qtddSacas.trim() !== '0') return false;
    if (showJustificationAlert) return false;
    return true;
  }, [atividade, qtddSacas, horasProducao, numColab, numGuia, showJustificationAlert]);

  const handleQtddSacasChange = (newVal: string) => {
    const trimmed = newVal.trim();
    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.qtddSacas;
      return copy;
    });

    if (!trimmed) {
      setQtddSacas('');
      setNumGuia(prev => (prev === 'N/A' ? '' : prev));
      setHorasProducao(prev => (prev === '00:00' ? '' : prev));
      setNumColab(prev => (prev === '0' ? '' : prev));
      setDetalhes(prev => (prev === 'SEM MOVIMENTAÇÕES NO DIA' ? '' : prev));
      return;
    }

    const digitsOnly = trimmed.replace(/\D/g, '');
    if (!digitsOnly) {
      setQtddSacas('');
      return;
    }

    const numVal = parseInt(digitsOnly, 10);
    // Automatic dot separation for numbers above 1000 (pt-BR)
    const formatted = numVal.toLocaleString('pt-BR');
    setQtddSacas(formatted);

    if (numVal === 0) {
      setNumGuia(prev => (prev === '' || prev === '-' ? 'N/A' : prev));
      setHorasProducao(prev => (prev === '' || prev === '--:--' ? '00:00' : prev));
      setNumColab(prev => (prev === '' ? '0' : prev));
      setDetalhes(prev => (prev === '' ? 'SEM MOVIMENTAÇÕES NO DIA' : prev));
    } else {
      setNumGuia(prev => (prev === 'N/A' ? '' : prev));
      setHorasProducao(prev => (prev === '00:00' ? '' : prev));
      setNumColab(prev => (prev === '0' ? '' : prev));
      setDetalhes(prev => (prev === 'SEM MOVIMENTAÇÕES NO DIA' ? '' : prev));
    }
  };

  // Handlers for Meta tab inside modal
  const handleUpdateDraftTimes = (inicio: string, fim: string, intervalo: string) => {
    const rawDur = calculateDuration(inicio, fim);
    const rawH = timeToHours(rawDur);
    const intH = timeToHours(intervalo);
    const netH = Math.max(0, rawH - intH);
    const netHorasStr = hoursToTime(netH);
    const currentMetaHora = modalMetaDraft.metaPorHora || 64;
    const calculatedDiaria = Math.round(currentMetaHora * (netH > 0 ? netH : 8.87));

    setModalMetaDraft(prev => ({
      ...prev,
      horaInicio: inicio,
      horaFim: fim,
      horaIntervalo: intervalo,
      horasDisponiveis: netHorasStr,
      metaDiaria: calculatedDiaria,
    }));
  };

  const handleUpdateDraftMetaHora = (val: number) => {
    const netH = timeToHours(modalMetaDraft.horasDisponiveis);
    const calculatedDiaria = Math.round(val * (netH > 0 ? netH : 8.87));
    setModalMetaDraft(prev => ({
      ...prev,
      metaPorHora: val,
      metaDiaria: calculatedDiaria,
    }));
  };

  const handleUpdateDraftMetaDiaria = (val: number) => {
    const netH = timeToHours(modalMetaDraft.horasDisponiveis);
    const calculatedHora = netH > 0 ? Math.round(val / netH) : 0;
    setModalMetaDraft(prev => ({
      ...prev,
      metaDiaria: val,
      metaPorHora: calculatedHora > 0 ? calculatedHora : prev.metaPorHora,
    }));
  };

  const handleSaveModalMeta = () => {
    if (onUpdateRebeneficioTarget) {
      onUpdateRebeneficioTarget(modalMetaDraft);
    }
    setIsSavedMetaMessage(true);
    setTimeout(() => setIsSavedMetaMessage(false), 3000);
    addNotification?.(`Meta de Rebenefício atualizada para ${modalMetaDraft.metaDiaria} sacas (${modalMetaDraft.metaPorHora} sc/h)!`, 'success');
  };

  const handleResetModalMetaDefault = () => {
    const def = { ...DEFAULT_REBENEFICIO_TARGET };
    setModalMetaDraft(def);
    if (onUpdateRebeneficioTarget) {
      onUpdateRebeneficioTarget(def);
    }
    addNotification?.('Meta padrão restaurada (64 sc/h e 800 sc/dia)!', 'info');
  };

  const handleSubmit = (e: React.FormEvent, forceCloseAfterSave: boolean = false) => {
    e.preventDefault();

    // Global Form Validation: identify all empty or invalid mandatory fields
    const errors: Record<string, string> = {};
    if (!data) {
      errors.data = 'Selecione a data do registro.';
    }
    if (!atividade) {
      errors.atividade = 'Selecione uma atividade operacional.';
    }
    if (qtddSacas.trim() === '') {
      errors.qtddSacas = 'Informe a quantidade de sacas (ou 0).';
    }
    if (!numGuia.trim() && qtddSacas.trim() !== '0') {
      errors.numGuia = 'Informe o Nº da Guia / Lote.';
    }
    if (!horasProducao || horasProducao.trim() === '' || horasProducao === '--:--') {
      errors.horasProducao = 'Informe as Horas C/Prod. (HH:MM).';
    }
    if (numColab.trim() === '') {
      errors.numColab = 'Informe o Nº de Colaboradores.';
    }
    if (isRebeneficioActivity && isMetaNotReached && !hasJustification) {
      errors.detalhes = 'Justificativa obrigatória quando a meta não é atingida.';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      addNotification?.('Preencha os campos obrigatórios destacados em vermelho.', 'error');
      // Focus first error field for fast keyboard correction
      if (errors.data) dataInputRef.current?.focus();
      else if (errors.atividade) atividadeSelectRef.current?.focus();
      else if (errors.qtddSacas) qtddSacasInputRef.current?.focus();
      else if (errors.numGuia) numGuiaInputRef.current?.focus();
      else if (errors.horasProducao) horasProducaoInputRef.current?.focus();
      else if (errors.numColab) numColabInputRef.current?.focus();
      else if (errors.detalhes) detalhesTextareaRef.current?.focus();
      return;
    }

    setValidationErrors({});
    const sacas = parseFormattedSacas(qtddSacas);
    const colab = Number(numColab) || 0;
    const currentAct = atividade as WarehouseActivity;
    const setor = ACTIVITY_SECTOR_MAP[currentAct] || 'RECEBIMENTO';

    const rendimentoInfo = (yieldEntrada || yieldSaida || yieldQuebra) ? {
      sacasEntrada: parseFormattedSacas(yieldEntrada),
      sacasSaida: parseFormattedSacas(yieldSaida),
      sacasQuebra: parseFormattedSacas(yieldQuebra),
      percentualRendimento: parseFormattedSacas(yieldEntrada) > 0 
        ? Math.round((parseFormattedSacas(yieldSaida) / parseFormattedSacas(yieldEntrada)) * 100) 
        : 0,
      percentualQuebra: parseFormattedSacas(yieldEntrada) > 0 
        ? Math.round((parseFormattedSacas(yieldQuebra) / parseFormattedSacas(yieldEntrada)) * 100) 
        : 0,
    } : undefined;

    const finalGuia = numGuia.trim().toUpperCase() || (sacas === 0 ? 'N/A' : `LOTE-${Date.now().toString().slice(-4)}`);

    onAdd({
      data,
      turno: turno || '1º',
      horaEntrada,
      horaIntervalo,
      horaSaida,
      jornadaTotal,
      atividade: currentAct,
      setor,
      qtddSacas: sacas,
      numGuia: finalGuia,
      horasProducao: horasProducao || '00:00',
      horasSemProducao: dynamicAutoHorasSemProducao,
      motivoParada: dynamicAutoHorasSemProducao !== '00:00' ? (motivoParada || undefined) : undefined,
      rendimentoInfo,
      numColab: colab,
      empilhadeiraTag: empilhadeiraTag || undefined,
      empilhadeiraNome: empilhadeiraNome || undefined,
      empilhadeiraHoras: empilhadeiraHoras && empilhadeiraHoras !== '00:00' ? empilhadeiraHoras : undefined,
      custoGlpEstimado: liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 ? liveGlpPreview.custoGlpTotal : undefined,
      detalhes: detalhes.trim().toUpperCase() || (sacas === 0 ? 'SEM MOVIMENTAÇÕES NO DIA' : '-'),
      tipoOperacao,
      clienteTerceiro: tipoOperacao === 'TERCEIRO' ? (clienteTerceiro.trim().toUpperCase() || 'TERCEIRO') : undefined,
      sacasPorHora: liveSacasPorHora,
      taxaUtilizacao: liveTaxaUtilizacao,
      createdAt: new Date().toISOString(),
      updatedBy: 'Operador Armazém',
    });

    setConsecutiveSessionCount(prev => prev + 1);
    const opLabel = tipoOperacao === 'TERCEIRO' ? ` • Terceiro: ${clienteTerceiro || 'Geral'}` : ' • Capricornio';
    setLastSavedSummary(`${finalGuia} (${sacas.toLocaleString('pt-BR')} sc) • ${currentAct}${opLabel}`);

    if (isConsecutiveMode && !forceCloseAfterSave) {
      if (!keepActivityOnSave) {
        // Auto-advance activity to next in sequence
        const currentIndex = ALL_ACTIVITIES.indexOf(currentAct);
        const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % ALL_ACTIVITIES.length : 0;
        const nextAct = ALL_ACTIVITIES[nextIndex];
        handleSelectActivity(nextAct);
      }

      // Reset lot-specific fields while preserving session context (date, shift, team)
      setQtddSacas('');
      setNumGuia('');
      setHorasProducao('');
      setDetalhes('');
      setMotivoParada('');
      setShowStoppageSection(false);
      setYieldEntrada('');
      setYieldSaida('');
      setYieldQuebra('');
      setShowYieldHelper(false);
      setTipoOperacao('PROPRIA');
      setClienteTerceiro('');

      try {
        localStorage.removeItem('talos_warehouse_entry_draft_v1');
      } catch (_) {}
      addNotification?.(`✓ Lote ${finalGuia} salvo! Pronto para o próximo lote (Tab/Enter).`, 'success');

      // Auto focus next input for consecutive keyboard entry
      setTimeout(() => {
        if (keepActivityOnSave) {
          qtddSacasInputRef.current?.focus();
        } else {
          atividadeSelectRef.current?.focus();
        }
      }, 50);
    } else {
      try {
        localStorage.removeItem('talos_warehouse_entry_draft_v1');
      } catch (_) {}
      addNotification?.(`✓ Apontamento de ${currentAct} salvo com sucesso!`, 'success');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-6xl h-[88vh] max-h-[780px] min-h-[580px] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header (Pinned) */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <PlusCircle size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-base sm:text-lg font-black uppercase tracking-wide">
                  Boletim Diário • Apontamento Consecutivo
                </h3>
                {consecutiveSessionCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[11px] font-black flex items-center gap-1">
                    <CheckCircle2 size={13} /> {consecutiveSessionCount} {consecutiveSessionCount === 1 ? 'lote gravado' : 'lotes gravados'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Preenchimento contínuo de múltiplos lotes com navegação por teclado (<span className="font-mono text-emerald-400 font-bold">Tab / Enter</span>).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAttemptClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Fechar (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Navigation (Pinned, 4 Tabs side-by-side in grid) */}
        <div className="grid grid-cols-2 md:grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/80 px-2 sm:px-4 pt-2 shrink-0 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`w-full flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer text-center ${
              activeTab === 'form'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <FileText size={15} className="shrink-0" />
            <span className="truncate">Formulário</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`w-full flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer text-center ${
              activeTab === 'calculator'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Calculator size={15} className="shrink-0" />
            <span className="truncate">Calculadora</span>
            <span className="font-mono text-[10px] sm:text-xs px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black shrink-0">
              {modalCalcResult}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('meta')}
            className={`w-full flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer text-center ${
              activeTab === 'meta'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Target size={15} className="shrink-0" />
            <span className="truncate">Meta Rebenefício</span>
            <span className="font-mono text-[10px] sm:text-xs px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold shrink-0">
              {modalMetaDraft.metaDiaria} sc
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('jornada')}
            className={`w-full flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs lg:text-sm font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer text-center ${
              activeTab === 'jornada'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 rounded-t-xl shadow-xs'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Clock size={15} className="shrink-0" />
            <span className="truncate">Jornada</span>
            <span className="font-mono text-[10px] sm:text-xs px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold shrink-0">
              {jornadaTotal}
            </span>
          </button>
        </div>

        {/* Tab Content Container (Scrollable, Fixed Flexible Frame) */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {/* TAB 1: FORMULÁRIO DE REGISTRO */}
          {activeTab === 'form' && (
            <form onSubmit={(e) => handleSubmit(e, false)} className="p-5 sm:p-7 space-y-4">
              
              {/* Banner de Rascunho Salvo */}
              {existingDraft && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex flex-wrap items-center justify-between gap-3 text-amber-800 dark:text-amber-200 text-xs animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-500 shrink-0" />
                    <span>
                      Existe um <strong>rascunho de apontamento não finalizado</strong> ({existingDraft.atividade || 'Geral'} • {existingDraft.qtddSacas || 0} sacas).
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestoreDraft}
                      className="px-3 py-1 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold rounded-lg text-[11px] shadow-xs cursor-pointer transition-colors"
                    >
                      Restaurar Rascunho
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.removeItem('talos_warehouse_entry_draft_v1');
                        } catch (_) {}
                        setExistingDraft(null);
                      }}
                      className="px-2.5 py-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold text-[11px] cursor-pointer transition-colors"
                    >
                      Descartar
                    </button>
                  </div>
                </div>
              )}
              
              {/* Consecutive Mode Toolbar & Keyboard Helpers */}
              <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-slate-900 rounded-xl border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-600 text-white shadow-xs shrink-0">
                    <Zap size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase text-emerald-900 dark:text-emerald-200">
                        Modo Consecutivo
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer ml-1">
                        <input
                          type="checkbox"
                          checked={isConsecutiveMode}
                          onChange={e => setIsConsecutiveMode(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                      </label>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {isConsecutiveMode 
                        ? 'Permite lançar múltiplos lotes consecutivos sem fechar o modal. Ao salvar, limpa os campos e foca o próximo lote.'
                        : 'O modal será fechado automaticamente após o registro deste lote.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={keepActivityOnSave}
                      onChange={e => setKeepActivityOnSave(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Manter mesma atividade</span>
                  </label>

                  {lastSavedSummary && (
                    <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-800 rounded-lg border border-emerald-300 dark:border-emerald-700 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      <Check size={13} className="text-emerald-500" />
                      <span>Salvo: {lastSavedSummary}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Validation Summary Alert when errors exist */}
              {Object.keys(validationErrors).length > 0 && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1 duration-200 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle size={18} className="text-red-600 dark:text-red-400 shrink-0" />
                    <div>
                      <strong className="font-bold">Campos Obrigatórios Pendentes:</strong> Por favor, preencha todos os campos destacados em vermelho abaixo antes de gravar o registro.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setValidationErrors({})}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold px-2 py-1 rounded cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Sector Target Auto-Loaded Card (when activity selected) */}
              {activeSectorTarget && (
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-slate-900 to-slate-800 text-white border border-slate-700/80 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
                      <Target size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Meta do Setor:</span>
                        <span className="text-xs font-black text-emerald-400 uppercase">{activeSectorTarget.setor}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-mono border border-slate-700">
                          {activeSectorTarget.horaInicio} às {activeSectorTarget.horaFim} (Int: {activeSectorTarget.horaIntervalo})
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-300 mt-0.5">
                        Meta esperada: <strong className="text-white font-mono font-bold">{activeSectorTarget.metaDiaria.toLocaleString('pt-BR')} sacas/dia</strong> ({activeSectorTarget.metaPorHora} sc/h)
                      </div>
                    </div>
                  </div>

                  {sectorAttainment && (
                    <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border shadow-xs ${
                      sectorAttainment.isReached
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                        : 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                    }`}>
                      {sectorAttainment.isReached ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                      <span>
                        {sectorAttainment.isReached ? 'Meta Atingida' : 'Abaixo da Meta'} ({sectorAttainment.pct}% - {currentSacasNum.toLocaleString('pt-BR')} sc)
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Tipo de Operação: Capricornio (Própria) vs Terceiro */}
              <div className="p-3.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <span>Tipo de Operação</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">
                    {tipoOperacao === 'PROPRIA' ? '🏢 Operação Própria Capricornio' : '🤝 Prestação de Serviço a Terceiros'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoOperacao('PROPRIA')}
                    className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      tipoOperacao === 'PROPRIA'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200 shadow-xs ring-2 ring-emerald-500/20'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-base">🏢</span>
                    <span className="truncate">Capricornio (Própria)</span>
                    {tipoOperacao === 'PROPRIA' && <Check size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 ml-auto" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipoOperacao('TERCEIRO')}
                    className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      tipoOperacao === 'TERCEIRO'
                        ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-800 dark:text-purple-200 shadow-xs ring-2 ring-purple-500/20'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-base">🤝</span>
                    <span className="truncate">Terceiro (Prestação)</span>
                    {tipoOperacao === 'TERCEIRO' && <Check size={16} className="text-purple-600 dark:text-purple-400 shrink-0 ml-auto" />}
                  </button>
                </div>

                {tipoOperacao === 'TERCEIRO' && (
                  <div className="pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 block mb-1">
                      Identificação do Terceiro / Cliente / Parceiro <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      list="terceiros-autocomplete-novo"
                      value={clienteTerceiro}
                      onChange={(e) => setClienteTerceiro(e.target.value.toUpperCase())}
                      placeholder="Ex: FAZENDA PRIMAVERA, EXPORTADORA ALIANÇA, COOXUPÉ..."
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 border border-indigo-300 dark:border-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
                    />
                    <datalist id="terceiros-autocomplete-novo">
                      {listaTerceiros?.map((terc) => (
                        <option key={terc} value={terc} />
                      ))}
                    </datalist>
                    {listaTerceiros && listaTerceiros.length > 0 && (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                        💡 Sugestões cadastradas: {listaTerceiros.slice(0, 5).join(', ')}{listaTerceiros.length > 5 ? '...' : ''}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Data */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.data ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Data do Registro <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <input
                    ref={dataInputRef}
                    type="date"
                    required
                    value={data}
                    onKeyDown={(e) => handleFieldKeyDown(e, 'data')}
                    onChange={(e) => {
                      setData(e.target.value);
                      setSelectedDate(e.target.value);
                      setValidationErrors(prev => {
                        const copy = { ...prev };
                        delete copy.data;
                        return copy;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none transition-colors ${
                      validationErrors.data
                        ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                        : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                    }`}
                  />
                  {validationErrors.data && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.data}</span>
                  )}
                </div>

                {/* Turno */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-black uppercase block text-slate-700 dark:text-slate-300">
                      Turno Operacional <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <select
                    value={turno}
                    onChange={(e) => setTurno(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="1º">1º Turno</option>
                    <option value="2º">2º Turno</option>
                    <option value="3º">3º Turno</option>
                    <option value="Geral">Turno Geral / Único</option>
                  </select>
                </div>

                {/* Atividade (Showing ONLY Activity Name, without sector) */}
                <div className="md:col-span-2 lg:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.atividade ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Atividade Operacional <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <select
                    ref={atividadeSelectRef}
                    value={atividade}
                    onKeyDown={(e) => handleFieldKeyDown(e, 'atividade')}
                    onChange={(e) => handleSelectActivity(e.target.value as WarehouseActivity)}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs sm:text-sm font-bold uppercase text-slate-800 dark:text-slate-200 focus:outline-none transition-colors ${
                      validationErrors.atividade
                        ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                        : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                    }`}
                    required
                  >
                    <option value="" disabled className="text-slate-400">
                      SELECIONE A ATIVIDADE (OU USE ↑/↓ + ENTER)
                    </option>
                    {ALL_ACTIVITIES.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                  {validationErrors.atividade && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.atividade}</span>
                  )}
                </div>

                {/* Qtdd Sacas */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.qtddSacas ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Qtdd. Sacas / Volumes <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      ref={qtddSacasInputRef}
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={qtddSacas}
                      onKeyDown={(e) => handleFieldKeyDown(e, 'qtddSacas')}
                      onChange={(e) => handleQtddSacasChange(e.target.value)}
                      className={`w-full pl-3.5 pr-14 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-base font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none transition-colors ${
                        validationErrors.qtddSacas
                          ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                          : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                      }`}
                      required
                    />
                    <span className="absolute right-3.5 top-3 text-xs text-slate-400 font-bold uppercase">sacas</span>
                  </div>
                  {validationErrors.qtddSacas && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.qtddSacas}</span>
                  )}
                </div>

                {/* Nº Guia / Lote */}
                <div className="md:col-span-2 lg:col-span-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.numGuia ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Nº Guia/Lote <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      (Várias guias: separe por vírgula)
                    </span>
                  </div>
                  <input
                    ref={numGuiaInputRef}
                    type="text"
                    required
                    placeholder="EX: 23/26RFA/26, 23/227RFA/26, RC0545/26, LOTE 02..."
                    value={numGuia}
                    onKeyDown={(e) => handleFieldKeyDown(e, 'numGuia')}
                    onChange={(e) => {
                      setNumGuia(e.target.value.toUpperCase());
                      setValidationErrors(prev => {
                        const copy = { ...prev };
                        delete copy.numGuia;
                        return copy;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm uppercase font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none transition-colors ${
                      validationErrors.numGuia
                        ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                        : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                    }`}
                  />
                  {validationErrors.numGuia && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.numGuia}</span>
                  )}
                </div>

                {/* Horas com Produção with switch to calculator */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.horasProducao ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Horas C/Prod. <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('calculator')}
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Calculator size={13} /> Somar
                    </button>
                  </div>
                  <input
                    ref={horasProducaoInputRef}
                    type="time"
                    required
                    value={horasProducao}
                    onKeyDown={(e) => handleFieldKeyDown(e, 'horasProducao')}
                    onChange={(e) => {
                      setHorasProducao(e.target.value);
                      setValidationErrors(prev => {
                        const copy = { ...prev };
                        delete copy.horasProducao;
                        return copy;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none transition-colors ${
                      validationErrors.horasProducao
                        ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                        : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                    }`}
                  />
                  {validationErrors.horasProducao && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.horasProducao}</span>
                  )}
                </div>

                {/* Horas sem Produção */}
                <div>
                  <label className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 block mb-1.5">
                    Horas S/Prod. (Auto)
                  </label>
                  <div className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-black text-emerald-600 dark:text-emerald-400 flex items-center justify-between select-none">
                    <span>{dynamicAutoHorasSemProducao}</span>
                    <span className="text-[10px] font-sans font-black uppercase text-slate-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                      Calculado
                    </span>
                  </div>
                </div>

                {/* Nº Colaboradores */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className={`text-xs font-black uppercase block ${validationErrors.numColab ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      Nº Colaboradores <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <input
                    ref={numColabInputRef}
                    type="number"
                    required
                    min={0}
                    value={numColab}
                    onKeyDown={(e) => handleFieldKeyDown(e, 'numColab')}
                    onChange={(e) => {
                      setNumColab(e.target.value);
                      setValidationErrors(prev => {
                        const copy = { ...prev };
                        delete copy.numColab;
                        return copy;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      validationErrors.numColab
                        ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                        : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                    }`}
                  />
                  {validationErrors.numColab && (
                    <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.numColab}</span>
                  )}
                </div>
              </div>

              {/* Caixinha de Parada Operacional */}
              <div className="p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showStoppageSection}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowStoppageSection(checked);
                        if (!checked) {
                          setMotivoParada('');
                        }
                      }}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>⏸️</span>
                      <span>Registrar Parada Operacional</span>
                    </span>
                  </label>

                  {motivoParada && (
                    <button
                      type="button"
                      onClick={() => {
                        setMotivoParada('');
                        setShowStoppageSection(false);
                      }}
                      className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                    >
                      Limpar Parada
                    </button>
                  )}
                </div>

                {showStoppageSection && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-xl space-y-2.5 animate-in fade-in duration-150">
                    <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400" />
                      <span>Selecione o motivo comum ou descreva no campo abaixo:</span>
                    </div>

                    {/* Chips de seleção rápida */}
                    <div className="flex flex-wrap gap-1.5">
                      {STOPPAGE_REASONS.map(r => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setMotivoParada(r)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border ${
                            motivoParada === r
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-amber-200 dark:border-amber-800/80 hover:bg-amber-100/50'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>

                    {/* Descrição livre da parada */}
                    <div className="pt-1">
                      <input
                        type="text"
                        ref={motivoParadaSelectRef as any}
                        placeholder="Ou descreva o motivo da parada detalhadamente (ex: Manutenção na correia do elevador 02)..."
                        value={motivoParada}
                        onChange={e => setMotivoParada(e.target.value.toUpperCase())}
                        onKeyDown={e => handleFieldKeyDown(e, 'motivoParada')}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-medium uppercase text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Seção Opcional: Integração com Empilhadeira & Consumo de GLP */}
              <div className="p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showEmpilhadeiraSection}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowEmpilhadeiraSection(checked);
                        if (!checked) {
                          setEmpilhadeiraTag('');
                          setEmpilhadeiraNome('');
                          setEmpilhadeiraHoras('');
                        } else if (!empilhadeiraTag && empilhadeiras.length > 0) {
                          handleSelectEmpilhadeira(empilhadeiras[0].tag);
                        }
                      }}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Flame size={14} className="text-amber-500" />
                      <span>Utilizou Empilhadeira nesta Atividade?</span>
                    </span>
                  </label>

                  {empilhadeiraTag && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmpilhadeiraTag('');
                        setEmpilhadeiraNome('');
                        setEmpilhadeiraHoras('');
                        setShowEmpilhadeiraSection(false);
                      }}
                      className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                    >
                      Remover Máquina
                    </button>
                  )}
                </div>

                {showEmpilhadeiraSection && (
                  <div className="p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-xl space-y-3 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                          <Truck size={12} className="text-amber-600" />
                          <span>Equipamento (Patrimônio / GLP)</span>
                        </label>
                        <select
                          value={empilhadeiraTag}
                          onChange={(e) => handleSelectEmpilhadeira(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        >
                          <option value="">Selecione o equipamento...</option>
                          {empilhadeiras.map(eq => (
                            <option key={eq.tag} value={eq.tag}>
                              [{eq.tag}] {eq.nome} ({eq.fonte === 'patrimonio' ? 'Patrimônio' : 'GLP'})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                          <Clock size={12} className="text-amber-600" />
                          <span>Horas de Utilização na Atividade</span>
                        </label>
                        <input
                          type="time"
                          value={empilhadeiraHoras}
                          onChange={(e) => setEmpilhadeiraHoras(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 && (
                      <div className="p-2.5 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-amber-950 dark:text-amber-100">
                            Custo Estimado de GLP:
                          </span>
                          <span className="font-mono font-black text-amber-700 dark:text-amber-300 text-sm">
                            R$ {liveGlpPreview.custoGlpTotal.toFixed(2)}
                          </span>
                          {liveGlpPreview.custoGlpPorSaca > 0 && (
                            <span className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                              (R$ {liveGlpPreview.custoGlpPorSaca.toFixed(4)} / saca)
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100">
                          {liveGlpPreview.isEstimado ? 'Estimativa Operacional' : 'Base Horímetro'}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Rebenefício Yield Assistant (Accordion) */}
              {isRebeneficioActivity && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <div 
                    onClick={() => setShowYieldHelper(!showYieldHelper)}
                    className="flex items-center justify-between cursor-pointer select-none"
                  >
                    <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Percent size={14} className="text-emerald-500" />
                      Assistente de Rendimento & Quebra (Bica Corrida / Escolha)
                    </span>
                    <span className="text-xs text-slate-400">
                      {showYieldHelper ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  </div>

                  {showYieldHelper && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-700 animate-in fade-in duration-150">
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Entrada (Bica Corrida)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Ex: 1000"
                          value={yieldEntrada}
                          onChange={e => setYieldEntrada(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Saída (Exportação / Limpo)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Ex: 860"
                          value={yieldSaida}
                          onChange={e => {
                            setYieldSaida(e.target.value);
                            // Auto fill qtddSacas with yieldSaida
                            if (e.target.value && !qtddSacas) {
                              setQtddSacas(e.target.value);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Escolha / Quebra</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Ex: 140"
                          value={yieldQuebra}
                          onChange={e => setYieldQuebra(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Observações */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`text-xs font-black uppercase block ${validationErrors.detalhes ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                    Observações {showJustificationAlert && <span className="text-red-500">*</span>}
                  </label>
                  {hasJustification && isRebeneficioActivity && isMetaNotReached && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-lg border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                      <Check size={13} /> Justificativa preenchida
                    </span>
                  )}
                </div>

                {showJustificationAlert && (
                  <div className="mb-3 p-3 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
                    <AlertTriangle size={17} className="text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <strong className="block font-bold">Meta de Rebenefício não atingida:</strong>
                      Informe o motivo nas observações abaixo (ex: manutenção na máquina, impureza no café, aguardando lote).
                    </div>
                  </div>
                )}

                <textarea
                  ref={detalhesTextareaRef}
                  rows={2}
                  placeholder="EX: MANUTENÇÃO PREVENTIVA, TROCA DE PENEIRAS, AGUARDANDO LOTE... (Enter ou Ctrl+Enter grava o lote)"
                  value={detalhes}
                  onKeyDown={(e) => handleFieldKeyDown(e, 'detalhes')}
                  onChange={(e) => {
                    setDetalhes(e.target.value.toUpperCase());
                    setValidationErrors(prev => {
                      const copy = { ...prev };
                      delete copy.detalhes;
                      return copy;
                    });
                  }}
                  className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs uppercase font-mono font-medium text-slate-800 dark:text-slate-200 focus:outline-none resize-none transition-colors ${
                    validationErrors.detalhes
                      ? 'border-2 border-red-500 dark:border-red-500 ring-2 ring-red-500/20'
                      : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500'
                  }`}
                />
                {validationErrors.detalhes && (
                  <span className="text-[11px] font-semibold text-red-500 mt-1 block">{validationErrors.detalhes}</span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                    <Zap size={13} /> {isConsecutiveMode ? 'Modo Consecutivo Ativo' : 'Modo Padrão'}
                  </span>
                  <span>• Atalho <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px] text-slate-700 dark:text-slate-300">Ctrl+Enter</kbd> para gravar</span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={handleAttemptClose}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Fechar (Esc)
                  </button>

                  {isConsecutiveMode && (
                    <button
                      type="button"
                      onClick={(e) => handleSubmit(e, true)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer"
                      title="Salva o lote atual e fecha o formulário"
                    >
                      Salvar e Fechar
                    </button>
                  )}

                  <button
                    ref={submitButtonRef}
                    type="submit"
                    className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider shadow-md transition-all flex items-center gap-2 cursor-pointer ${
                      isFormComplete
                        ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-emerald-600/20'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    <CheckCircle2 size={18} />
                    {isConsecutiveMode ? 'Gravar e Novo Lote (Ctrl+Enter)' : 'Registrar Produção'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: CALCULADORA DE HORAS (SOMA) */}
          {activeTab === 'calculator' && (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white border border-slate-700/80 flex flex-wrap items-center justify-between gap-4 shadow-md">
                <div>
                  <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">
                    Total Calculado das Horas (Soma de Intervalos):
                  </span>
                  <div className="text-3xl font-black font-mono text-emerald-400 flex items-center gap-3 mt-1">
                    {modalCalcResult}
                    <button
                      type="button"
                      onClick={handleCopyCalc}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700 cursor-pointer"
                      title="Copiar Horas Calculadas"
                    >
                      {copiedCalc ? <Check size={18} className="text-emerald-400" /> : <Copy size={18} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleApplyCalcToForm}
                    className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs sm:text-sm font-black uppercase tracking-wide shadow-lg shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 size={17} /> Aplicar no Formulário ({modalCalcResult})
                  </button>
                </div>
              </div>

              {/* Intervals list */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-black uppercase text-slate-600 dark:text-slate-400 pb-1">
                  <span>Horários / Intervalos Operacionais</span>
                  <span>Subtotal do Intervalo</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {modalIntervals.map((interval, idx) => {
                    const dur = interval.start && interval.end ? calculateDuration(interval.start, interval.end) : '--:--';
                    return (
                      <div
                        key={interval.id}
                        className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700"
                      >
                        <span className="w-8 text-center font-black text-xs text-slate-400">
                          #{idx + 1}
                        </span>

                        <div className="flex-1 grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block mb-1">Início</span>
                            <input
                              type="time"
                              value={interval.start}
                              onChange={(e) => handleUpdateInterval(interval.id, 'start', e.target.value)}
                              className="w-full text-xs sm:text-sm font-mono font-bold px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block mb-1">Fim</span>
                            <input
                              type="time"
                              value={interval.end}
                              onChange={(e) => handleUpdateInterval(interval.id, 'end', e.target.value)}
                              className="w-full text-xs sm:text-sm font-mono font-bold px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col items-end min-w-[80px] pr-2">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Duração</span>
                          <span className="font-mono font-black text-sm sm:text-base text-emerald-600 dark:text-emerald-400">
                            {dur}
                          </span>
                        </div>

                        {modalIntervals.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveInterval(interval.id)}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Remover horário"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleAddInterval}
                  className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle size={17} /> + Adicionar Outro Intervalo
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearIntervals}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors cursor-pointer"
                  >
                    Limpar Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    Voltar ao Formulário
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: META OPERACIONAL DE REBENEFÍCIO */}
          {activeTab === 'meta' && (
            <div className="p-6 sm:p-8 space-y-6">
              {/* Header Info */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white border border-slate-700/80 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-700/80">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      <Target size={22} />
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-black text-white tracking-wide uppercase">
                        Meta Operacional de Rebenefício & Horários
                      </h4>
                      <p className="text-xs text-slate-400">
                        Ajuste os parâmetros de horário de produção, ritmo por hora e meta total diária. Sincronizado automaticamente.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResetModalMetaDefault}
                      className="text-xs font-semibold text-slate-400 hover:text-slate-200 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 hover:border-slate-600 flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Restaurar valores padrão"
                    >
                      <RotateCcw size={13} /> Restaurar Padrão
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveModalMeta}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save size={15} /> Salvar Meta
                    </button>
                  </div>
                </div>

                {/* Progress bar Realizado Hoje */}
                <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <TrendingUp size={18} />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Rebenefício Hoje (Soma de Turnos):
                      </span>
                      <span className="text-lg font-mono font-black text-white">
                        {totalRebeneficioDia.toLocaleString('pt-BR')} <span className="text-xs text-slate-400 font-normal">/ {modalMetaDraft.metaDiaria} sacas</span>
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="flex items-center justify-between text-xs text-slate-300 font-mono mb-1.5">
                      <span>
                        Atingimento: <strong className={totalRebeneficioDia >= modalMetaDraft.metaDiaria ? 'text-emerald-400' : 'text-amber-400'}>
                          {Math.round((totalRebeneficioDia / (modalMetaDraft.metaDiaria || 1)) * 100)}%
                        </strong>
                      </span>
                      <span>
                        {totalRebeneficioDia >= modalMetaDraft.metaDiaria ? (
                          <strong className="text-emerald-400 font-bold">Meta Diária Atingida! 🎯</strong>
                        ) : (
                          <>Faltam: <strong className="text-amber-400">{Math.max(0, modalMetaDraft.metaDiaria - totalRebeneficioDia)} sc</strong></>
                        )}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden border border-slate-700/50">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          totalRebeneficioDia >= modalMetaDraft.metaDiaria ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((totalRebeneficioDia / (modalMetaDraft.metaDiaria || 1)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-3 text-right">
                    {isSavedMetaMessage ? (
                      <span className="text-xs text-emerald-400 font-bold flex items-center justify-end gap-1">
                        <Check size={14} /> Meta Salva com Sucesso!
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">
                        Consumido no <strong className="text-slate-200">Dashboard & Gráficos</strong>.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Editable Fields Grid */}
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-4">
                <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Parâmetros de Horário e Ritmo de Produção
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Horário Início */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Início da Meta
                    </label>
                    <input
                      type="time"
                      value={modalMetaDraft.horaInicio}
                      onChange={e => handleUpdateDraftTimes(e.target.value, modalMetaDraft.horaFim, modalMetaDraft.horaIntervalo)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* Horário Término */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Término da Meta
                    </label>
                    <input
                      type="time"
                      value={modalMetaDraft.horaFim}
                      onChange={e => handleUpdateDraftTimes(modalMetaDraft.horaInicio, e.target.value, modalMetaDraft.horaIntervalo)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* Intervalo / Pausa */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Intervalo / Almoço
                    </label>
                    <input
                      type="time"
                      value={modalMetaDraft.horaIntervalo}
                      onChange={e => handleUpdateDraftTimes(modalMetaDraft.horaInicio, modalMetaDraft.horaFim, e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* Horas Disponíveis */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Horas Disponíveis Calculadas
                    </label>
                    <div className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-black text-emerald-600 dark:text-emerald-400">
                      {modalMetaDraft.horasDisponiveis} ({timeToHours(modalMetaDraft.horasDisponiveis).toFixed(2)}h)
                    </div>
                  </div>

                  {/* Meta por Hora (sc/h) */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Meta por Hora (Ritmo)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={modalMetaDraft.metaPorHora}
                        onChange={e => handleUpdateDraftMetaHora(Number(e.target.value) || 0)}
                        className="w-full pl-3.5 pr-14 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">sc/h</span>
                    </div>
                  </div>

                  {/* Meta Diária Total */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Meta Diária Total (Sacas)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        step="10"
                        value={modalMetaDraft.metaDiaria}
                        onChange={e => handleUpdateDraftMetaDiaria(Number(e.target.value) || 0)}
                        className="w-full pl-3.5 pr-16 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-black text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">sacas</span>
                    </div>
                  </div>
                </div>

                {/* Quick Presets for Rebenefício inside modal */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500 font-bold text-xs">Ajustes Rápidos:</span>
                    <button
                      type="button"
                      onClick={() => handleUpdateDraftMetaDiaria(modalMetaDraft.metaDiaria - 50)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold cursor-pointer"
                    >
                      -50 sc
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateDraftMetaDiaria(modalMetaDraft.metaDiaria + 50)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold cursor-pointer"
                    >
                      +50 sc
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateDraftMetaHora(modalMetaDraft.metaPorHora - 5)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold cursor-pointer"
                    >
                      -5 sc/h
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateDraftMetaHora(modalMetaDraft.metaPorHora + 5)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold cursor-pointer"
                    >
                      +5 sc/h
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveModalMeta}
                    className="px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save size={13} /> Salvar Alterações
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: JORNADA DE TRABALHO & ESCALAS OPERACIONAIS */}
          {activeTab === 'jornada' && (
            <div className="p-6 sm:p-8 space-y-6">
              {/* Header Info */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white border border-slate-700/80 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-700/80">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      <Clock size={22} />
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-black text-white tracking-wide uppercase">
                        Jornada de Trabalho & Escalas Operacionais
                      </h4>
                      <p className="text-xs text-slate-400">
                        Defina os horários operacionais do turno para o cálculo automático de horas produtivas e ociosidade.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block">Jornada Líquida</span>
                      <span className="text-2xl font-black text-emerald-400 font-mono">{jornadaTotal}</span>
                    </div>
                  </div>
                </div>

                {/* Automatic Shift Mode toggle based on registration date */}
                <div className="mt-4 p-3.5 rounded-xl bg-slate-800/90 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg shrink-0 ${autoShiftMode ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-700 text-slate-400 border border-slate-600'}`}>
                      <Calendar size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white uppercase tracking-wider">
                          Modo Automático por Dia da Semana
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${autoShiftMode ? 'bg-emerald-900/80 text-emerald-300 border border-emerald-700' : 'bg-slate-700 text-slate-300'}`}>
                          {autoShiftMode ? 'Ativo' : 'Manual'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {autoShiftMode 
                          ? 'O sistema reconhece o dia do registro e lança o horário pré-definido (Segunda a Quinta: 07:30 às 17:30 / Sexta: 07:30 às 17:00).'
                          : 'Modo manual: você pode escolher qualquer turno ou personalizar horários livremente.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoShiftMode;
                      if (setAutoShiftMode) {
                        setAutoShiftMode(next);
                      }
                      saveAutoShiftMode(next);
                      if (next) {
                        const autoP = getAutoShiftPresetForDate(data, shiftPresets);
                        if (autoP) {
                          onSelectPreset(autoP);
                        }
                        addNotification?.('Modo Automático de Jornada ativado!', 'success');
                      } else {
                        addNotification?.('Modo Manual de Jornada ativado! Você pode escolher qualquer horário.', 'info');
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                      autoShiftMode
                        ? 'bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-500 shadow-sm'
                    }`}
                  >
                    {autoShiftMode ? 'Desabilitar Modo Automático' : 'Habilitar Modo Automático'}
                  </button>
                </div>

                {/* Presets Quick Selector with Add Shift Action */}
                <div className="mt-4 pt-3 border-t border-slate-700/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                      Selecione a Escala / Turno Ativo:
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsAddShiftOpen(prev => !prev)}
                        className="text-xs font-bold text-white px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 border border-emerald-500 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                        title="Cadastrar uma nova jornada de trabalho"
                      >
                        <Plus size={14} /> {isAddShiftOpen ? 'Fechar Cadastro' : '+ Adicionar Jornada'}
                      </button>

                      {shiftPresets.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearAllShifts}
                          className="text-xs font-semibold text-rose-300 hover:text-rose-100 px-3 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Apagar todos os turnos e deixar a lista em branco"
                        >
                          <Trash2 size={13} /> Limpar Turnos
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={onResetDefaultShifts}
                        className="text-xs font-semibold text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-xl bg-slate-800/90 border border-slate-700 hover:border-slate-600 flex items-center gap-1 transition-colors cursor-pointer"
                        title="Restaurar as escalas operacionais de turno padrão"
                      >
                        <RotateCcw size={13} /> Padrões
                      </button>
                    </div>
                  </div>

                  {/* Expandable Add Shift Panel / Modal */}
                  {isAddShiftOpen && (
                    <form onSubmit={onAddNewShift} className="mb-4 p-4 rounded-xl bg-slate-950/90 border border-emerald-500/60 shadow-lg animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            <Clock size={15} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Cadastrar Nova Jornada / Escala</h4>
                            <p className="text-[10px] text-slate-400">Preencha os horários e dias da semana para calcular a jornada líquida</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAddShiftOpen(false)}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="text-[11px] font-bold text-slate-300 block mb-1">Nome da Jornada *</label>
                          <input
                            type="text"
                            required
                            placeholder="EX: 2º TURNO, NOTURNO 22:00..."
                            value={newShiftName}
                            onChange={e => setNewShiftName(e.target.value.toUpperCase())}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-bold text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none uppercase"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-slate-300 block mb-1">Horário Entrada *</label>
                          <input
                            type="time"
                            required
                            value={newShiftEntrada}
                            onChange={e => setNewShiftEntrada(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono font-bold text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-slate-300 block mb-1">Intervalo / Almoço *</label>
                          <input
                            type="time"
                            required
                            value={newShiftIntervalo}
                            onChange={e => setNewShiftIntervalo(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono font-bold text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-slate-300 block mb-1">Horário Saída *</label>
                          <input
                            type="time"
                            required
                            value={newShiftSaida}
                            onChange={e => setNewShiftSaida(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono font-bold text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Dias da semana para a nova jornada */}
                      <div className="pt-2">
                        <label className="text-[11px] font-bold text-slate-300 block mb-1">Dias da Semana Aplicáveis:</label>
                        <div className="flex flex-wrap gap-1.5">
                          {DIAS_SEMANA_OPCOES.map(d => {
                            const active = (newShiftDiasSemana || []).includes(d);
                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  if (setNewShiftDiasSemana) {
                                    setNewShiftDiasSemana(
                                      active
                                        ? (newShiftDiasSemana || []).filter(item => item !== d)
                                        : [...(newShiftDiasSemana || []), d]
                                    );
                                  }
                                }}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                                }`}
                              >
                                {d}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Preview & Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-800/80">
                        <div className="text-xs text-emerald-400 font-mono flex items-center gap-1.5">
                          <Check size={13} />
                          <span>
                            Jornada Líquida Resultante:{' '}
                            <strong className="text-white bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700/60">
                              {hoursToTime(Math.max(0, timeToHours(calculateDuration(newShiftEntrada, newShiftSaida)) - timeToHours(newShiftIntervalo)))}
                            </strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsAddShiftOpen(false)}
                            className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="text-xs font-bold text-white px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 border border-emerald-500 shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Save size={13} /> Salvar e Ativar Jornada
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* List of Shift Presets */}
                  {shiftPresets.length === 0 ? (
                    <div className="p-6 rounded-xl bg-slate-950/60 border border-dashed border-slate-700/80 text-center">
                      <Clock size={24} className="mx-auto text-slate-500 mb-2" />
                      <p className="text-sm font-bold text-slate-200">Nenhuma jornada cadastrada no momento</p>
                      <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                        A lista de jornadas está completamente em branco. Clique em <strong className="text-emerald-400">+ Adicionar Jornada</strong> para criar novas jornadas do zero, ou utilize os campos manuais de Entrada e Saída logo abaixo.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {shiftPresets.map(preset => {
                        const isSelected = selectedPresetId === preset.id;
                        return (
                          <div
                            key={preset.id}
                            onClick={() => onSelectPreset(preset)}
                            className={`p-3 rounded-xl text-left transition-all border cursor-pointer relative group ${
                              isSelected
                                ? 'bg-emerald-600/90 border-emerald-400 text-white shadow-md shadow-emerald-950/40 ring-2 ring-emerald-400/40'
                                : 'bg-slate-800/90 hover:bg-slate-700/80 border-slate-700 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between pr-12">
                              <span className="text-xs font-black truncate">{preset.name}</span>
                              {isSelected && (
                                <span className="text-[9px] font-black uppercase tracking-wider bg-white text-emerald-800 px-1.5 py-0.5 rounded shrink-0 font-bold">
                                  Ativo
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono font-bold mt-1 text-slate-100">
                              {preset.badge}
                            </div>
                            <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                              {preset.description}
                            </div>
                            {preset.diasSemana && preset.diasSemana.length > 0 && (
                              <div className={`text-[10px] font-bold mt-1 flex flex-wrap gap-1 ${isSelected ? 'text-emerald-200' : 'text-emerald-400'}`}>
                                <span>Dias: {preset.diasSemana.join(' • ')}</span>
                              </div>
                            )}

                            {/* Action buttons */}
                            <div className="absolute right-2 top-2 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShiftToEdit(preset);
                                }}
                                className={`p-1 rounded transition-colors ${
                                  isSelected 
                                    ? 'text-emerald-200 hover:text-white hover:bg-emerald-700' 
                                    : 'text-slate-400 hover:text-white hover:bg-slate-700'
                                }`}
                                title={`Editar horários de "${preset.name}"`}
                              >
                                <Edit3 size={13} />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => onDeleteShift(preset.id, preset.name, e)}
                                className={`p-1 rounded transition-colors ${
                                  isSelected 
                                    ? 'text-emerald-200 hover:text-white hover:bg-emerald-700' 
                                    : 'text-slate-500 hover:text-rose-400 hover:bg-slate-700'
                                }`}
                                title={`Excluir turno "${preset.name}"`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Manual adjustment of Entrance, Interval, Exit */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-700/60">
                  <div className="bg-slate-800/90 p-3 rounded-xl border border-slate-700">
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Entrada</label>
                    <input
                      type="time"
                      value={horaEntrada}
                      onChange={e => {
                        setHoraEntrada(e.target.value);
                        setSelectedPresetId('custom');
                      }}
                      className="w-full bg-slate-900 text-white font-mono font-bold px-3 py-2 rounded-lg border border-slate-600 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="bg-slate-800/90 p-3 rounded-xl border border-slate-700">
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Intervalo / Almoço</label>
                    <input
                      type="time"
                      value={horaIntervalo}
                      onChange={e => {
                        setHoraIntervalo(e.target.value);
                        setSelectedPresetId('custom');
                      }}
                      className="w-full bg-slate-900 text-white font-mono font-bold px-3 py-2 rounded-lg border border-slate-600 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="bg-slate-800/90 p-3 rounded-xl border border-slate-700">
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Saída</label>
                    <input
                      type="time"
                      value={horaSaida}
                      onChange={e => {
                        setHoraSaida(e.target.value);
                        setSelectedPresetId('custom');
                      }}
                      className="w-full bg-slate-900 text-white font-mono font-bold px-3 py-2 rounded-lg border border-slate-600 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 mt-2 border-t border-slate-800">
                  <span className="text-xs text-slate-400 font-medium">
                    As alterações são aplicadas instantaneamente a todos os cálculos operacionais.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={15} /> Voltar ao Formulário
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Prompt de Rascunho ao Tentar Fechar com Dados Preenchidos */}
      {showDraftPrompt && (
        <div 
          style={{ zIndex: 999999 }}
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <AlertCircle size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Salvar Rascunho?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Existem dados preenchidos neste formulário.
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Deseja salvar as informações digitadas como rascunho para continuar depois ou prefere descartar e fechar?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleDiscardDraftAndClose}
                className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                Descartar e Fechar
              </button>
              <button
                type="button"
                onClick={() => setShowDraftPrompt(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Continuar Editando
              </button>
              <button
                type="button"
                onClick={handleSaveDraftAndClose}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
              >
                Salvar Rascunho
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Modal for editing an existing production entry
interface EditEntryModalProps {
  entry: ProductionEntry;
  onClose: () => void;
  onSave: (entry: ProductionEntry) => void;
  rebeneficioTarget: RebeneficioTargetConfig;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  listaTerceiros?: string[];
  empilhadeiras?: EmpilhadeiraItem[];
  glpRecords?: GlpExchangeRecord[];
}

const EditEntryModal: React.FC<EditEntryModalProps> = ({
  entry,
  onClose,
  onSave,
  rebeneficioTarget,
  addNotification,
  listaTerceiros = [],
  empilhadeiras = [],
  glpRecords = [],
}) => {
  const [data, setData] = useState(entry.data);
  const [turno, setTurno] = useState<string>(entry.turno || '1º');
  const [tipoOperacao, setTipoOperacao] = useState<'PROPRIA' | 'TERCEIRO'>(entry.tipoOperacao || 'PROPRIA');
  const [clienteTerceiro, setClienteTerceiro] = useState(entry.clienteTerceiro || '');
  const [atividade, setAtividade] = useState<WarehouseActivity>(entry.atividade);
  const [qtddSacas, setQtddSacas] = useState(
    entry.qtddSacas > 0 ? entry.qtddSacas.toLocaleString('pt-BR') : String(entry.qtddSacas ?? 0)
  );
  const [numGuia, setNumGuia] = useState(entry.numGuia || '');
  const [horasProducao, setHorasProducao] = useState(entry.horasProducao || '00:00');
  const [horasSemProducao, setHorasSemProducao] = useState(entry.horasSemProducao || '00:00');
  const [numColab, setNumColab] = useState(String(entry.numColab || '1'));
  const [detalhes, setDetalhes] = useState(entry.detalhes || '');
  const [motivoParada, setMotivoParada] = useState<string>(entry.motivoParada || '');
  const [showStoppageSection, setShowStoppageSection] = useState<boolean>(
    Boolean(entry.motivoParada || (entry.horasSemProducao && entry.horasSemProducao !== '00:00'))
  );

  // Empilhadeira & Consumo de GLP
  const [empilhadeiraTag, setEmpilhadeiraTag] = useState<string>(entry.empilhadeiraTag || '');
  const [empilhadeiraNome, setEmpilhadeiraNome] = useState<string>(entry.empilhadeiraNome || '');
  const [empilhadeiraHoras, setEmpilhadeiraHoras] = useState<string>(entry.empilhadeiraHoras || '');
  const [showEmpilhadeiraSection, setShowEmpilhadeiraSection] = useState<boolean>(
    Boolean(entry.empilhadeiraTag || (entry.empilhadeiraHoras && entry.empilhadeiraHoras !== '00:00'))
  );

  const handleSelectEmpilhadeira = (tag: string) => {
    setEmpilhadeiraTag(tag);
    const found = empilhadeiras.find(e => e.tag === tag);
    if (found) {
      setEmpilhadeiraNome(`${found.tag} - ${found.nome}`);
    } else {
      setEmpilhadeiraNome('');
    }
    if (!empilhadeiraHoras && horasProducao && horasProducao !== '00:00') {
      setEmpilhadeiraHoras(horasProducao);
    }
  };

  const currentSacasNum = useMemo(() => {
    return parseFormattedSacas(qtddSacas);
  }, [qtddSacas]);

  const liveGlpPreview = useMemo(() => {
    if (!empilhadeiraTag || !empilhadeiraHoras || empilhadeiraHoras === '00:00') return null;
    const taxas = calcularTaxasMediasGlp(glpRecords || []);
    return calcularCustoGlpAtividade({
      empilhadeiraTag,
      empilhadeiraHoras,
      horasProducao,
      qtddSacas: currentSacasNum
    }, taxas);
  }, [empilhadeiraTag, empilhadeiraHoras, horasProducao, currentSacasNum, glpRecords]);

  const liveSacasPorHora = useMemo(() => {
    const sacas = currentSacasNum;
    const hProd = timeToHours(horasProducao);
    return hProd > 0 ? Math.round(sacas / hProd) : 0;
  }, [currentSacasNum, horasProducao]);

  const liveTaxaUtilizacao = useMemo(() => {
    const hProd = timeToHours(horasProducao);
    const hSemProd = timeToHours(horasSemProducao);
    const total = hProd + hSemProd;
    return total > 0 ? Math.min(100, Math.round((hProd / total) * 100)) : 0;
  }, [horasProducao, horasSemProducao]);

  const isRebeneficio = useMemo(() => {
    return (
      atividade === 'REBENEFÍCIO (PRODUÇÃO)' ||
      atividade === 'REBENEFÍCIO (REPASSE)'
    );
  }, [atividade]);

  const isMetaNotReached = useMemo(() => {
    if (!isRebeneficio) return false;
    const sacas = currentSacasNum;
    return (
      sacas < rebeneficioTarget.metaDiaria ||
      (liveSacasPorHora > 0 && liveSacasPorHora < rebeneficioTarget.metaPorHora)
    );
  }, [isRebeneficio, currentSacasNum, liveSacasPorHora, rebeneficioTarget]);

  const hasJustification = useMemo(() => {
    const trimmed = detalhes.trim();
    return (
      trimmed.length >= 3 &&
      trimmed !== '-' &&
      trimmed !== 'N/A' &&
      trimmed !== 'SEM MOVIMENTAÇÕES NO DIA'
    );
  }, [detalhes]);

  const showJustificationWarning = isRebeneficio && isMetaNotReached && !hasJustification;

  const handleEditQtddSacasChange = (newVal: string) => {
    const trimmed = newVal.trim();
    if (!trimmed) {
      setQtddSacas('');
      return;
    }
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (!digitsOnly) {
      setQtddSacas('');
      return;
    }
    const num = parseInt(digitsOnly, 10);
    setQtddSacas(num.toLocaleString('pt-BR'));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!qtddSacas.trim()) {
      addNotification?.('Preencha a Quantidade de Sacas (digite 0 se não houver).', 'error');
      return;
    }
    if (!numGuia.trim()) {
      addNotification?.('Preencha o Nº da Guia / Lote (digite N/A se não houver).', 'error');
      return;
    }
    if (!horasProducao.trim() || horasProducao === '--:--') {
      addNotification?.('Informe as Horas com Produção (HH:MM).', 'error');
      return;
    }
    if (!numColab.trim()) {
      addNotification?.('Informe o Nº de Colaboradores.', 'error');
      return;
    }
    if (isRebeneficio && isMetaNotReached && !hasJustification) {
      addNotification?.('Preencha a justificativa no campo Detalhes/Observações antes de salvar as alterações.', 'error');
      return;
    }

    const sacas = parseFormattedSacas(qtddSacas);
    const colab = Number(numColab) || 0;
    const setor = ACTIVITY_SECTOR_MAP[atividade];

    onSave({
      ...entry,
      data,
      turno: turno.trim() || '1º',
      tipoOperacao,
      clienteTerceiro: tipoOperacao === 'TERCEIRO' ? (clienteTerceiro.trim().toUpperCase() || 'TERCEIRO') : undefined,
      atividade,
      setor,
      qtddSacas: sacas,
      numGuia: numGuia.trim().toUpperCase(),
      horasProducao,
      horasSemProducao: horasSemProducao || '00:00',
      motivoParada: horasSemProducao !== '00:00' ? (motivoParada || undefined) : undefined,
      numColab: colab,
      empilhadeiraTag: empilhadeiraTag || undefined,
      empilhadeiraNome: empilhadeiraNome || undefined,
      empilhadeiraHoras: empilhadeiraHoras && empilhadeiraHoras !== '00:00' ? empilhadeiraHoras : undefined,
      custoGlpEstimado: liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 ? liveGlpPreview.custoGlpTotal : (entry.custoGlpEstimado || undefined),
      detalhes:
        detalhes.trim().toUpperCase() ||
        (sacas === 0 ? 'SEM MOVIMENTAÇÕES NO DIA' : '-'),
      sacasPorHora: liveSacasPorHora,
      taxaUtilizacao: liveTaxaUtilizacao,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Supervisor / Operador',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Edit3 size={18} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Editar Apontamento de Produção
              </h3>
              <p className="text-xs text-slate-400">
                Altere os campos e clique em Salvar para atualizar imediatamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Tipo de Operação: Capricornio vs Terceiro */}
          <div className="p-3.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <span>Tipo de Operação</span>
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">
                {tipoOperacao === 'PROPRIA' ? '🏢 Operação Própria Capricornio' : '🤝 Prestação de Serviço a Terceiros'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipoOperacao('PROPRIA')}
                className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  tipoOperacao === 'PROPRIA'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200 shadow-xs ring-2 ring-emerald-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-base">🏢</span>
                <span className="truncate">Capricornio (Própria)</span>
                {tipoOperacao === 'PROPRIA' && <Check size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 ml-auto" />}
              </button>

              <button
                type="button"
                onClick={() => setTipoOperacao('TERCEIRO')}
                className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  tipoOperacao === 'TERCEIRO'
                    ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-800 dark:text-purple-200 shadow-xs ring-2 ring-purple-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-base">🤝</span>
                <span className="truncate">Terceiro (Prestação)</span>
                {tipoOperacao === 'TERCEIRO' && <Check size={16} className="text-purple-600 dark:text-purple-400 shrink-0 ml-auto" />}
              </button>
            </div>

            {tipoOperacao === 'TERCEIRO' && (
              <div className="pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                <label className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 block mb-1">
                  Identificação do Terceiro / Cliente / Parceiro <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  list="terceiros-autocomplete-edit"
                  value={clienteTerceiro}
                  onChange={(e) => setClienteTerceiro(e.target.value.toUpperCase())}
                  placeholder="Ex: FAZENDA PRIMAVERA, EXPORTADORA ALIANÇA, COOXUPÉ..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 border border-indigo-300 dark:border-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
                />
                <datalist id="terceiros-autocomplete-edit">
                  {listaTerceiros?.map((terc) => (
                    <option key={terc} value={terc} />
                  ))}
                </datalist>
                {listaTerceiros && listaTerceiros.length > 0 && (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    💡 Sugestões cadastradas: {listaTerceiros.slice(0, 5).join(', ')}{listaTerceiros.length > 5 ? '...' : ''}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Data */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Data do Registro <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Turno */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Turno <span className="text-red-500">*</span>
              </label>
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="1º">1º Turno</option>
                <option value="2º">2º Turno</option>
                <option value="3º">3º Turno</option>
                <option value="Geral">Turno Geral / Único</option>
              </select>
            </div>

            {/* Atividade (Showing ONLY Activity name, without sector) */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Atividade <span className="text-red-500">*</span>
              </label>
              <select
                value={atividade}
                onChange={(e) => setAtividade(e.target.value as WarehouseActivity)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold uppercase text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {ALL_ACTIVITIES.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            {/* Qtdd Sacas */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Qtdd. Sacas / Volumes <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={qtddSacas}
                onChange={(e) => handleEditQtddSacasChange(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Nº Guia / Lote */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº Guia/Lote <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={numGuia}
                onChange={(e) => setNumGuia(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm uppercase font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Horas com Produção */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Horas C/Prod. <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                required
                value={horasProducao}
                onChange={(e) => setHorasProducao(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Horas sem Produção */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Horas S/Prod. (Auto)
              </label>
              <input
                type="time"
                value={horasSemProducao}
                onChange={(e) => setHorasSemProducao(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Caixinha de Parada Operacional */}
            <div className="sm:col-span-2 p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showStoppageSection}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setShowStoppageSection(checked);
                      if (!checked) {
                        setMotivoParada('');
                      }
                    }}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
                  />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span>⏸️</span>
                    <span>Registrar Parada Operacional</span>
                  </span>
                </label>

                {motivoParada && (
                  <button
                    type="button"
                    onClick={() => {
                      setMotivoParada('');
                      setShowStoppageSection(false);
                    }}
                    className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                  >
                    Limpar Parada
                  </button>
                )}
              </div>

              {showStoppageSection && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-xl space-y-2.5 animate-in fade-in duration-150">
                  <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle size={13} className="text-amber-600 dark:text-amber-400" />
                    <span>Selecione o motivo comum ou descreva abaixo:</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {STOPPAGE_REASONS.map(r => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setMotivoParada(r)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border ${
                          motivoParada === r
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-amber-200 dark:border-amber-800/80 hover:bg-amber-100/50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1">
                    <input
                      type="text"
                      placeholder="Ou descreva o motivo detalhado da parada..."
                      value={motivoParada}
                      onChange={e => setMotivoParada(e.target.value.toUpperCase())}
                      className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-medium uppercase text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Nº Colaboradores */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Nº Colaboradores <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={numColab}
                onChange={(e) => setNumColab(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          </div>

          {/* Seção Opcional: Integração com Empilhadeira & Consumo de GLP */}
          <div className="p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEmpilhadeiraSection}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowEmpilhadeiraSection(checked);
                    if (!checked) {
                      setEmpilhadeiraTag('');
                      setEmpilhadeiraNome('');
                      setEmpilhadeiraHoras('');
                    } else if (!empilhadeiraTag && empilhadeiras.length > 0) {
                      handleSelectEmpilhadeira(empilhadeiras[0].tag);
                    }
                  }}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Flame size={14} className="text-amber-500" />
                  <span>Utilizou Empilhadeira nesta Atividade?</span>
                </span>
              </label>

              {empilhadeiraTag && (
                <button
                  type="button"
                  onClick={() => {
                    setEmpilhadeiraTag('');
                    setEmpilhadeiraNome('');
                    setEmpilhadeiraHoras('');
                    setShowEmpilhadeiraSection(false);
                  }}
                  className="text-[10px] text-red-500 hover:underline font-bold cursor-pointer"
                >
                  Remover Máquina
                </button>
              )}
            </div>

            {showEmpilhadeiraSection && (
              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-xl space-y-3 animate-in fade-in duration-150">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                      <Truck size={12} className="text-amber-600" />
                      <span>Equipamento (Patrimônio / GLP)</span>
                    </label>
                    <select
                      value={empilhadeiraTag}
                      onChange={(e) => handleSelectEmpilhadeira(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    >
                      <option value="">Selecione o equipamento...</option>
                      {empilhadeiras.map(eq => (
                        <option key={eq.tag} value={eq.tag}>
                          [{eq.tag}] {eq.nome} ({eq.fonte === 'patrimonio' ? 'Patrimônio' : 'GLP'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-black text-amber-900 dark:text-amber-200 uppercase block mb-1 flex items-center gap-1">
                      <Clock size={12} className="text-amber-600" />
                      <span>Horas de Utilização na Atividade</span>
                    </label>
                    <input
                      type="time"
                      value={empilhadeiraHoras}
                      onChange={(e) => setEmpilhadeiraHoras(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {liveGlpPreview && liveGlpPreview.custoGlpTotal > 0 && (
                  <div className="p-2.5 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-950 dark:text-amber-100">
                        Custo Estimado de GLP:
                      </span>
                      <span className="font-mono font-black text-amber-700 dark:text-amber-300 text-sm">
                        R$ {liveGlpPreview.custoGlpTotal.toFixed(2)}
                      </span>
                      {liveGlpPreview.custoGlpPorSaca > 0 && (
                        <span className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                          (R$ {liveGlpPreview.custoGlpPorSaca.toFixed(4)} / saca)
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100">
                      {liveGlpPreview.isEstimado ? 'Estimativa Operacional' : 'Base Horímetro'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Observações */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Observações
            </label>
            <textarea
              rows={3}
              value={detalhes}
              onChange={(e) => setDetalhes(e.target.value.toUpperCase())}
              placeholder="DESCREVA INFORMAÇÕES OU JUSTIFICATIVA..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs uppercase font-mono font-medium text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            {showJustificationWarning && (
              <div className="mt-1.5 p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-1.5">
                <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                <span>
                  Rebenefício abaixo da meta: informe a justificativa nas observações.
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={16} />
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const DeleteConfirmModal: React.FC<{
  entry: ProductionEntry;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ entry, onClose, onConfirm }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-500 border border-rose-500/30 flex items-center justify-center mx-auto">
            <Trash2 size={24} />
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
              Confirmar Exclusão
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tem certeza que deseja excluir o apontamento operacional abaixo?
            </p>
          </div>

          {/* Entry details card */}
          <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700 text-left text-xs space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Atividade:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {entry.atividade}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Data:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {entry.data.split('-').reverse().join('/')}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Qtdd. Sacas:</span>
              <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                {entry.qtddSacas.toLocaleString('pt-BR')} sc
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Guia / Lote:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                {entry.numGuia || '-'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-1/2 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onConfirm();
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer w-1/2"
            >
              <Trash2 size={15} />
              Sim, Excluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface WarehouseDailyEntryTabProps {
  entries: ProductionEntry[];
  onAddEntry: (entry: Omit<ProductionEntry, 'id'>) => void;
  onUpdateEntry: (entry: ProductionEntry) => void;
  onDeleteEntry: (id: string) => void;
  onBatchSaveEntries?: (newOrUpdated: ProductionEntry[], deletedIds?: string[]) => void;
  onBatchDeleteEntries?: (ids: string[]) => void;
  onImportEntries?: (newEntries: ProductionEntry[], mode: 'append' | 'replace') => Promise<void> | void;
  onResetAllEntries?: () => Promise<void> | void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
  isNewEntryModalOpen?: boolean;
  setIsNewEntryModalOpen?: (open: boolean) => void;
  initialModalTab?: 'form' | 'calculator' | 'meta' | 'jornada';
  glpRecords?: GlpExchangeRecord[];
  glpEquipments?: GlpEquipmentInfo[];
  patrimonioAssets?: AssetRecord[];
  onOpenFechamentoModal?: () => void;
}

export const WarehouseDailyEntryTab: React.FC<WarehouseDailyEntryTabProps> = ({
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onBatchSaveEntries,
  onBatchDeleteEntries,
  onImportEntries,
  onResetAllEntries,
  selectedDate,
  setSelectedDate,
  addNotification,
  isNewEntryModalOpen: controlledIsNewEntryModalOpen,
  setIsNewEntryModalOpen: controlledSetIsNewEntryModalOpen,
  initialModalTab,
  glpRecords = [],
  glpEquipments = [],
  patrimonioAssets = [],
  onOpenFechamentoModal,
}) => {
  // Controle de Equipe Disponível no Dia (Headcount Único, H.H Disponível vs Utilizado)
  const [equipeDia, setEquipeDia] = useState<EquipeDisponivelDia>(() => carregarEquipeDia(selectedDate));
  const [isEditingEquipe, setIsEditingEquipe] = useState(false);
  const [tempColabCount, setTempColabCount] = useState<string>(String(equipeDia.colaboradoresDisponiveis));

  useEffect(() => {
    const loaded = carregarEquipeDia(selectedDate);
    setEquipeDia(loaded);
    setTempColabCount(String(loaded.colaboradoresDisponiveis));
  }, [selectedDate]);

  const equipeResumo = useMemo(() => {
    return calcularEquipeDiaResumo(selectedDate, entries, equipeDia);
  }, [selectedDate, entries, equipeDia]);

  const handleSalvarEquipe = () => {
    const val = parseInt(tempColabCount, 10);
    const count = isNaN(val) || val < 0 ? 0 : val;
    const updated: EquipeDisponivelDia = {
      ...equipeDia,
      data: selectedDate,
      colaboradoresDisponiveis: count,
      horasJornadaPadrao: equipeDia.horasJornadaPadrao || '08:48',
    };
    setEquipeDia(updated);
    salvarEquipeDia(updated);
    setIsEditingEquipe(false);
    addNotification?.(`Equipe de ${count} colaboradores definida para ${selectedDate.split('-').reverse().join('/')}`, 'success');
  };

  // Consolidação de Empilhadeiras disponíveis diretamente do Patrimônio e do GLP (sem duplicidade)
  const empilhadeirasDisponiveis = useMemo(() => {
    return getEmpilhadeirasConsolidadas(patrimonioAssets, glpEquipments);
  }, [patrimonioAssets, glpEquipments]);

  // Lista única de clientes terceiros existentes para sugestão inteligente / autocomplete
  const listaTerceiros = useMemo(() => {
    const setTerc = new Set<string>();
    entries.forEach(e => {
      if (e.clienteTerceiro && typeof e.clienteTerceiro === 'string' && e.clienteTerceiro.trim()) {
        setTerc.add(e.clienteTerceiro.trim().toUpperCase());
      }
    });
    return Array.from(setTerc).sort();
  }, [entries]);

  // Batch, Grid, Lock & Sort States
  const [isQuickGridOpen, setIsQuickGridOpen] = useState(false);
  const [isImportExcelOpen, setIsImportExcelOpen] = useState(false);
  const [isBackupRestoreOpen, setIsBackupRestoreOpen] = useState(false);
  const [isOeeModalOpen, setIsOeeModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isCustomExportOpen, setIsCustomExportOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [selectedLotForTrace, setSelectedLotForTrace] = useState<ProductionEntry | null>(null);
  const [quickNcState, setQuickNcState] = useState<{
    isOpen: boolean;
    entry?: ProductionEntry | null;
    lot?: string;
    sector?: string;
    reason?: string;
  }>({ isOpen: false });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);
  const [isBatchDateModalOpen, setIsBatchDateModalOpen] = useState(false);
  const [sortField, setSortField] = useState<string | null>('data');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [isDayLocked, setIsDayLocked] = useState<boolean>(() => isDateLocked(selectedDate));

  const handleConfirmReset = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'ZERAR') return;
    if (!onResetAllEntries) return;
    setIsResetting(true);
    try {
      await onResetAllEntries();
      setIsResetModalOpen(false);
      setResetConfirmText('');
      setSelectedIds([]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsResetting(false);
    }
  };

  useEffect(() => {
    setIsDayLocked(isDateLocked(selectedDate));
    setSelectedIds([]);
  }, [selectedDate]);

  const handleToggleDayLock = () => {
    const next = !isDayLocked;
    setDateLock(selectedDate, next);
    setIsDayLocked(next);
    addNotification?.(
      next 
        ? `Lançamentos do dia ${selectedDate.split('-').reverse().join('/')} BLOQUEADOS para alterações!` 
        : `Lançamentos do dia ${selectedDate.split('-').reverse().join('/')} DESBLOQUEADOS com sucesso.`,
      next ? 'info' : 'success'
    );
  };
  // Global Shift Configuration for the active session with dynamic presets
  const [shiftPresets, setShiftPresets] = useState<ShiftPreset[]>(() => {
    return loadShiftPresets();
  });
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    const loaded = loadShiftPresets();
    return loaded.length > 0 ? loaded[0].id : '';
  });
  const [horaEntrada, setHoraEntrada] = useState(() => {
    const loaded = loadShiftPresets();
    return loaded.length > 0 ? loaded[0].entrada : '';
  });
  const [horaIntervalo, setHoraIntervalo] = useState(() => {
    const loaded = loadShiftPresets();
    return loaded.length > 0 ? loaded[0].intervalo : '';
  });
  const [horaSaida, setHoraSaida] = useState(() => {
    const loaded = loadShiftPresets();
    return loaded.length > 0 ? loaded[0].saida : '';
  });

  // State for Add New Shift Modal / Form
  const [isAddShiftOpen, setIsAddShiftOpen] = useState(false);
  const [newShiftName, setNewShiftName] = useState('');
  const [newShiftEntrada, setNewShiftEntrada] = useState('13:00');
  const [newShiftIntervalo, setNewShiftIntervalo] = useState('01:00');
  const [newShiftSaida, setNewShiftSaida] = useState('22:00');
  const [newShiftDiasSemana, setNewShiftDiasSemana] = useState<string[]>(['Seg', 'Ter', 'Qua', 'Qui', 'Sex']);
  const [shiftToDelete, setShiftToDelete] = useState<ShiftPreset | null>(null);

  const handleSelectPreset = (preset: ShiftPreset) => {
    setSelectedPresetId(preset.id);
    setHoraEntrada(preset.entrada);
    setHoraIntervalo(preset.intervalo);
    setHoraSaida(preset.saida);
    if (addNotification) {
      addNotification(`Horário ativo: ${preset.name} (${preset.entrada} - ${preset.saida})`, 'info');
    }
  };

  // Add new shift
  const handleAddNewShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShiftName.trim()) {
      if (addNotification) addNotification('Informe o nome da jornada / turno.', 'error');
      return;
    }

    const rawDur = calculateDuration(newShiftEntrada, newShiftSaida);
    const rawH = timeToHours(rawDur);
    const intH = timeToHours(newShiftIntervalo);
    const netH = Math.max(0, rawH - intH);
    const netTimeStr = hoursToTime(netH);

    const newPreset: ShiftPreset = {
      id: `shift_${Date.now()}`,
      name: newShiftName.trim(),
      badge: `${newShiftEntrada} às ${newShiftSaida}`,
      entrada: newShiftEntrada,
      intervalo: newShiftIntervalo,
      saida: newShiftSaida,
      description: `Almoço/Pausa: ${newShiftIntervalo} (Líq. ${netTimeStr})`,
      isCustom: true,
      diasSemana: newShiftDiasSemana,
    };

    const updated = [...shiftPresets, newPreset];
    setShiftPresets(updated);
    saveShiftPresets(updated);

    // Automatically activate new shift
    setSelectedPresetId(newPreset.id);
    setHoraEntrada(newPreset.entrada);
    setHoraIntervalo(newPreset.intervalo);
    setHoraSaida(newPreset.saida);

    setIsAddShiftOpen(false);
    setNewShiftName('');
    setNewShiftDiasSemana(['Seg', 'Ter', 'Qua', 'Qui', 'Sex']);
    if (addNotification) {
      addNotification(`Nova jornada "${newPreset.name}" cadastrada e ativada!`, 'success');
    }
  };

  // Request deletion of a shift (opens confirmation modal)
  const handleDeleteShift = (presetId: string, presetName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const found = shiftPresets.find(p => p.id === presetId);
    if (found) {
      setShiftToDelete(found);
    } else {
      setShiftToDelete({ id: presetId, name: presetName, entrada: '', intervalo: '', saida: '', badge: '', description: '' });
    }
  };

  const handleConfirmDeleteShift = () => {
    if (!shiftToDelete) return;
    const presetId = shiftToDelete.id;
    const presetName = shiftToDelete.name;
    const updated = shiftPresets.filter(p => p.id !== presetId);
    setShiftPresets(updated);
    saveShiftPresets(updated);

    // If deleted preset was active, fallback to first preset or clear
    if (selectedPresetId === presetId) {
      if (updated.length > 0) {
        handleSelectPreset(updated[0]);
      } else {
        setSelectedPresetId('');
        setHoraEntrada('');
        setHoraIntervalo('');
        setHoraSaida('');
      }
    }
    if (shiftToEdit?.id === presetId) {
      setShiftToEdit(null);
    }
    setShiftToDelete(null);
    if (addNotification) {
      addNotification(`Jornada "${presetName}" excluída com sucesso.`, 'info');
    }
  };

  // Clear all shifts (deixar lista em branco)
  const handleClearAllShifts = () => {
    setShiftPresets([]);
    saveShiftPresets([]);
    setSelectedPresetId('');
    setHoraEntrada('');
    setHoraIntervalo('');
    setHoraSaida('');
    if (addNotification) {
      addNotification('Todos os turnos foram excluídos. A lista de jornadas está em branco.', 'info');
    }
  };

  // Reset to default shifts
  const handleResetDefaultShifts = () => {
    setShiftPresets(DEFAULT_SHIFT_PRESETS);
    saveShiftPresets(DEFAULT_SHIFT_PRESETS);
    handleSelectPreset(DEFAULT_SHIFT_PRESETS[0]);
    if (addNotification) {
      addNotification('Escalas padrão de turno restauradas!', 'info');
    }
  };

  // Multi-interval Time Calculator Quick Tool (Soma de múltiplos horários)
  interface CalcInterval {
    id: string;
    start: string;
    end: string;
  }

  const [calcIntervals, setCalcIntervals] = useState<CalcInterval[]>([
    { id: '1', start: '', end: '' },
  ]);

  const [copiedTopCalc, setCopiedTopCalc] = useState(false);

  const handleUpdateInterval = (id: string, field: 'start' | 'end', value: string) => {
    setCalcIntervals(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleAddInterval = () => {
    setCalcIntervals(prev => [
      ...prev,
      { id: String(Date.now()), start: '', end: '' },
    ]);
  };

  const handleRemoveInterval = (id: string) => {
    if (calcIntervals.length <= 1) return;
    setCalcIntervals(prev => prev.filter(item => item.id !== id));
  };

  const handleClearIntervals = () => {
    setCalcIntervals([
      { id: '1', start: '', end: '' },
    ]);
  };

  // Auto-shift preset determination mode
  const [autoShiftMode, setAutoShiftMode] = useState<boolean>(() => loadAutoShiftMode());

  // Auto apply shift based on day of week if autoShiftMode is active
  useEffect(() => {
    if (!autoShiftMode) return;
    const autoPreset = getAutoShiftPresetForDate(selectedDate, shiftPresets);
    if (autoPreset && autoPreset.id !== selectedPresetId) {
      setSelectedPresetId(autoPreset.id);
      setHoraEntrada(autoPreset.entrada);
      setHoraIntervalo(autoPreset.intervalo);
      setHoraSaida(autoPreset.saida);
    }
  }, [selectedDate, shiftPresets, autoShiftMode, selectedPresetId]);

  // Sum all valid intervals
  const calcResult = useMemo(() => {
    let totalHours = 0;
    calcIntervals.forEach(interval => {
      if (interval.start && interval.end) {
        const dur = calculateDuration(interval.start, interval.end);
        totalHours += timeToHours(dur);
      }
    });
    return hoursToTime(totalHours);
  }, [calcIntervals]);

  const handleCopyTopCalc = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(calcResult);
      setCopiedTopCalc(true);
      setTimeout(() => setCopiedTopCalc(false), 2000);
      if (addNotification) {
        addNotification(`Total ${calcResult} copiado para a área de transferência!`, 'success');
      }
    }
  };

  // Editing & Deleting Modals state
  const [entryToEdit, setEntryToEdit] = useState<ProductionEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<ProductionEntry | null>(null);
  const [shiftToEdit, setShiftToEdit] = useState<ShiftPreset | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<'form' | 'calculator' | 'meta' | 'jornada'>(() => initialModalTab || 'form');
  const [internalNewEntryModalOpen, setInternalNewEntryModalOpen] = useState<boolean>(false);
  const [isPlanilhasDropdownOpen, setIsPlanilhasDropdownOpen] = useState<boolean>(false);
  const isNewEntryModalOpen = controlledIsNewEntryModalOpen !== undefined ? controlledIsNewEntryModalOpen : internalNewEntryModalOpen;
  const setIsNewEntryModalOpen = controlledSetIsNewEntryModalOpen || setInternalNewEntryModalOpen;

  useEffect(() => {
    if (initialModalTab) {
      setModalInitialTab(initialModalTab);
    }
  }, [initialModalTab]);

  const handleSaveEditedShift = (updated: ShiftPreset) => {
    const updatedPresets = shiftPresets.map(p => p.id === updated.id ? updated : p);
    setShiftPresets(updatedPresets);
    saveShiftPresets(updatedPresets);
    if (selectedPresetId === updated.id) {
      setHoraEntrada(updated.entrada);
      setHoraIntervalo(updated.intervalo);
      setHoraSaida(updated.saida);
    }
    setShiftToEdit(null);
    if (addNotification) {
      addNotification(`Turno "${updated.name}" atualizado com sucesso!`, 'success');
    }
  };

  // Form State - Starts always with empty values so operator enters fresh data
  const [turno, setTurno] = useState<string>('1º');
  const [atividade, setAtividade] = useState<WarehouseActivity>('RECEBIMENTO');
  const [qtddSacas, setQtddSacas] = useState<string>('');
  const [numGuia, setNumGuia] = useState<string>('');
  const [horasProducao, setHorasProducao] = useState<string>('');
  const [horasSemProducao, setHorasSemProducao] = useState<string>('');
  const [numColab, setNumColab] = useState<string>('');
  const [detalhes, setDetalhes] = useState<string>('');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [operacaoFilter, setOperacaoFilter] = useState<'ALL' | 'PROPRIA' | 'TERCEIRO'>('ALL');
  const [periodFilterMode, setPeriodFilterMode] = useState<'day' | 'range' | 'month' | 'all'>('day');
  const [filterStartDate, setFilterStartDate] = useState<string>(selectedDate);
  const [filterEndDate, setFilterEndDate] = useState<string>(selectedDate);
  const [filterMonth, setFilterMonth] = useState<string>(selectedDate ? selectedDate.slice(0, 7) : new Date().toISOString().slice(0, 7));

  // Sync date filter states when selectedDate changes from outside
  useEffect(() => {
    if (selectedDate) {
      setFilterStartDate(selectedDate);
      setFilterEndDate(selectedDate);
      setFilterMonth(selectedDate.slice(0, 7));
    }
  }, [selectedDate]);

  // Rebenefício Target Configuration (Metas Operacionais de Rebenefício & Horários Personalizados)
  const [rebeneficioTarget, setRebeneficioTarget] = useState<RebeneficioTargetConfig>(() => {
    return loadRebeneficioTarget();
  });

  // Edit Mode state and draft buffer to prevent accidental loss
  const [isEditingMeta, setIsEditingMeta] = useState<boolean>(false);
  const [draftMeta, setDraftMeta] = useState<RebeneficioTargetConfig>(() => {
    return loadRebeneficioTarget();
  });
  const [isMetasExpanded, setIsMetasExpanded] = useState<boolean>(true);

  // Auto populate defaults when Qtdd Sacas is set to 0, and clear them back if 0 is erased
  const handleQtddSacasChange = (newVal: string) => {
    setQtddSacas(newVal);
    const trimmed = newVal.trim();

    if (trimmed === '0') {
      // User entered 0: auto-fill day with no movement
      setNumGuia(prev => (prev === '' || prev === '-' ? 'N/A' : prev));
      setHorasProducao(prev => (prev === '' || prev === '--:--' ? '00:00' : prev));
      setNumColab(prev => (prev === '' ? '0' : prev));
      setDetalhes(prev => (prev === '' ? 'SEM MOVIMENTAÇÕES NO DIA' : prev));
    } else if (trimmed === '') {
      // User erased the 0 or left field empty: auto-clear all fields that were populated by the zero preset
      setNumGuia(prev => (prev === 'N/A' ? '' : prev));
      setHorasProducao(prev => (prev === '00:00' ? '' : prev));
      setNumColab(prev => (prev === '0' ? '' : prev));
      setDetalhes(prev => (prev === 'SEM MOVIMENTAÇÕES NO DIA' ? '' : prev));
    } else {
      // User typed a real number > 0: clean up "SEM MOVIMENTAÇÕES" and 'N/A' defaults if they were left from zero
      setNumGuia(prev => (prev === 'N/A' ? '' : prev));
      setHorasProducao(prev => (prev === '00:00' ? '' : prev));
      setNumColab(prev => (prev === '0' ? '' : prev));
      setDetalhes(prev => (prev === 'SEM MOVIMENTAÇÕES NO DIA' ? '' : prev));
    }
  };

  const handleQtddSacasBlur = () => {
    const val = qtddSacas.trim();
    if (val === '0' || val === '00' || val === '000') {
      setQtddSacas('0');
      setNumGuia(prev => (prev === '' || prev === '-' ? 'N/A' : prev));
      setHorasProducao(prev => (prev === '' || prev === '--:--' ? '00:00' : prev));
      setNumColab(prev => (prev === '' ? '0' : prev));
      setDetalhes(prev => (prev === '' ? 'SEM MOVIMENTAÇÕES NO DIA' : prev));
    } else if (val === '') {
      setNumGuia(prev => (prev === 'N/A' ? '' : prev));
      setHorasProducao(prev => (prev === '00:00' ? '' : prev));
      setNumColab(prev => (prev === '0' ? '' : prev));
      setDetalhes(prev => (prev === 'SEM MOVIMENTAÇÕES NO DIA' ? '' : prev));
    }
  };

  // Compute shift total jornada: (Saída - Entrada) - Intervalo
  const jornadaTotal = useMemo(() => {
    if (!horaEntrada || !horaSaida) return '00:00';
    const rawShift = calculateDuration(horaEntrada, horaSaida);
    const rawH = timeToHours(rawShift);
    const intervalH = timeToHours(horaIntervalo || '00:00');
    const netH = Math.max(0, rawH - intervalH);
    return hoursToTime(netH);
  }, [horaEntrada, horaSaida, horaIntervalo]);

  // Handlers for starting edit, canceling and saving Rebenefício Meta
  const handleStartEditMeta = () => {
    setDraftMeta({ ...rebeneficioTarget });
    setIsEditingMeta(true);
  };

  const handleCancelEditMeta = () => {
    setDraftMeta({ ...rebeneficioTarget });
    setIsEditingMeta(false);
  };

  const handleSaveMeta = () => {
    setRebeneficioTarget(draftMeta);
    saveRebeneficioTarget(draftMeta);
    setIsEditingMeta(false);
    if (addNotification) {
      addNotification('Meta de Rebenefício salva e sincronizada com o Dashboard!', 'success');
    }
  };

  const handleResetMetaDefault = () => {
    const def = { ...DEFAULT_REBENEFICIO_TARGET };
    setDraftMeta(def);
    setRebeneficioTarget(def);
    saveRebeneficioTarget(def);
    setIsEditingMeta(false);
    if (addNotification) {
      addNotification('Meta padrão restaurada com sucesso (64 sc/h e 800 sc/dia)!', 'info');
    }
  };

  // Updating draft start time, end time, and interval
  const handleUpdateDraftTimes = (inicio: string, fim: string, intervalo: string) => {
    const rawDur = calculateDuration(inicio, fim);
    const rawH = timeToHours(rawDur);
    const intH = timeToHours(intervalo);
    const netH = Math.max(0, rawH - intH);
    const netHorasStr = hoursToTime(netH);
    const currentMetaHora = draftMeta.metaPorHora || 64;
    const calculatedDiaria = Math.round(currentMetaHora * (netH > 0 ? netH : 8.87));

    setDraftMeta(prev => ({
      ...prev,
      horaInicio: inicio,
      horaFim: fim,
      horaIntervalo: intervalo,
      horasDisponiveis: netHorasStr,
      metaDiaria: calculatedDiaria,
    }));
  };

  // Updating draft available hours directly
  const handleUpdateDraftHorasDisp = (horasStr: string) => {
    const netH = timeToHours(horasStr);
    const currentMetaHora = draftMeta.metaPorHora || 64;
    const calculatedDiaria = Math.round(currentMetaHora * (netH > 0 ? netH : 8.87));

    setDraftMeta(prev => ({
      ...prev,
      horasDisponiveis: horasStr,
      metaDiaria: calculatedDiaria,
    }));
  };

  // Updating draft meta por hora (sc/h)
  const handleUpdateDraftMetaHora = (val: number) => {
    const netH = timeToHours(draftMeta.horasDisponiveis);
    const calculatedDiaria = Math.round(val * (netH > 0 ? netH : 8.87));
    setDraftMeta(prev => ({
      ...prev,
      metaPorHora: val,
      metaDiaria: calculatedDiaria,
    }));
  };

  // Updating draft meta diária (sacas)
  const handleUpdateDraftMetaDiaria = (val: number) => {
    const netH = timeToHours(draftMeta.horasDisponiveis);
    const calculatedHora = netH > 0 ? Math.round(val / netH) : 0;
    setDraftMeta(prev => ({
      ...prev,
      metaDiaria: val,
      metaPorHora: calculatedHora,
    }));
  };

  // Total Rebenefício produced on selectedDate (summing 1º and 2º turns, Produção and Repasse)
  const totalRebeneficioDia = useMemo(() => {
    return entries
      .filter(e => e.data === selectedDate && (
        e.setor === 'REBENEFÍCIO' || 
        e.atividade === 'REBENEFÍCIO (PRODUÇÃO)' || 
        e.atividade === 'REBENEFÍCIO (REPASSE)'
      ))
      .reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  }, [entries, selectedDate]);

  // Production calculated per sector for selected date
  const sectorProduction = useMemo(() => {
    const map: Record<WarehouseSector, number> = {
      'RECEBIMENTO': 0,
      'REBENEFÍCIO': 0,
      'EXPEDIÇÃO': 0,
      'EMBALAGEM': 0,
    };
    entries
      .filter(e => e.data === selectedDate)
      .forEach(entry => {
        const s = entry.setor || ACTIVITY_SECTOR_MAP[entry.atividade] || 'RECEBIMENTO';
        if (map[s] !== undefined) {
          map[s] += entry.qtddSacas;
        }
      });
    return map;
  }, [entries, selectedDate]);

  // Compute calculated idle hours automatically based on production hours
  const autoHorasSemProducao = useMemo(() => {
    const jH = timeToHours(jornadaTotal);
    const pH = timeToHours(horasProducao || '00:00');
    return hoursToTime(Math.max(0, jH - pH));
  }, [jornadaTotal, horasProducao]);

  // Automatically sync idle hours with production hours
  useEffect(() => {
    setHorasSemProducao(autoHorasSemProducao);
  }, [autoHorasSemProducao]);

  // Live calculation of Sacas/Hora and % Utilização
  const currentSacasNum = useMemo(() => {
    return parseFormattedSacas(qtddSacas);
  }, [qtddSacas]);

  const liveSacasPorHora = useMemo(() => {
    const sacas = currentSacasNum;
    const h = timeToHours(horasProducao);
    return h > 0 ? Math.round(sacas / h) : 0;
  }, [currentSacasNum, horasProducao]);

  const liveTaxaUtilizacao = useMemo(() => {
    const jH = timeToHours(jornadaTotal);
    const pH = timeToHours(horasProducao);
    return jH > 0 ? Math.min(100, Math.round((pH / jH) * 100)) : 0;
  }, [jornadaTotal, horasProducao]);

  // Justification validation for Rebenefício target
  const isRebeneficioActivity = useMemo(() => {
    return atividade === 'REBENEFÍCIO (PRODUÇÃO)' || 
           atividade === 'REBENEFÍCIO (REPASSE)';
  }, [atividade]);

  // Check if operator has actually filled/entered production values first
  const hasFilledProduction = useMemo(() => {
    const hasSacas = qtddSacas.trim() !== '';
    const hasHours = horasProducao.trim() !== '' && horasProducao !== '--:--';
    return hasSacas && hasHours;
  }, [qtddSacas, horasProducao]);

  const isMetaNotReached = useMemo(() => {
    if (!isRebeneficioActivity || !hasFilledProduction) return false;
    const totalComAtual = totalRebeneficioDia + currentSacasNum;
    return totalComAtual < rebeneficioTarget.metaDiaria ||
           (liveSacasPorHora > 0 && liveSacasPorHora < rebeneficioTarget.metaPorHora);
  }, [isRebeneficioActivity, hasFilledProduction, totalRebeneficioDia, currentSacasNum, rebeneficioTarget, liveSacasPorHora]);

  // Has justification: True as soon as user types anything meaningful in detalhes
  const hasJustification = useMemo(() => {
    const trimmed = detalhes.trim();
    return trimmed.length >= 3 && 
           trimmed !== '-' && 
           trimmed !== 'N/A' && 
           trimmed !== 'SEM MOVIMENTAÇÕES NO DIA';
  }, [detalhes]);

  const showJustificationAlert = isRebeneficioActivity && hasFilledProduction && isMetaNotReached && !hasJustification;

  const handleApplyCalc = () => {
    setHorasProducao(calcResult);
    const jH = timeToHours(jornadaTotal);
    const pH = timeToHours(calcResult);
    setHorasSemProducao(hoursToTime(Math.max(0, jH - pH)));
    if (addNotification) {
      addNotification(`Horas com produção atualizadas para ${calcResult}`, 'info');
    }
  };

  const isFormComplete = useMemo(() => {
    if (qtddSacas.trim() === '') return false;
    if (!horasProducao || horasProducao.trim() === '' || horasProducao === '--:--') return false;
    if (!numGuia.trim()) return false;
    if (!numColab.trim()) return false;
    if (showJustificationAlert) return false;
    return true;
  }, [qtddSacas, horasProducao, numGuia, numColab, showJustificationAlert]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Validação estrita de campos em branco
    if (!qtddSacas.trim()) {
      if (addNotification) {
        addNotification('Campo obrigatório em branco: Preencha a Quantidade de Sacas / Volumes (digite 0 se não houver).', 'error');
      }
      return;
    }

    if (!numGuia.trim()) {
      if (addNotification) {
        addNotification('Campo obrigatório em branco: Preencha o Nº da Guia / Lote (digite N/A se não houver guia).', 'error');
      }
      return;
    }

    if (!horasProducao || horasProducao.trim() === '' || horasProducao === '--:--') {
      if (addNotification) {
        addNotification('Campo obrigatório em branco: Informe as Horas com Produção (HH:MM) (digite 00:00 se não houver produção).', 'error');
      }
      return;
    }

    if (!numColab.trim()) {
      if (addNotification) {
        addNotification('Campo obrigatório em branco: Informe o Nº de Colaboradores (digite 0 se nenhum).', 'error');
      }
      return;
    }

    // 2. Validação de Justificativa de Meta de Rebenefício
    if (isRebeneficioActivity && isMetaNotReached && !hasJustification) {
      if (addNotification) {
        addNotification('Atenção: A meta de Rebenefício não foi atingida. É obrigatório preencher a justificativa no campo Detalhes/Observações antes de gravar!', 'error');
      }
      return;
    }

    const sacas = parseFormattedSacas(qtddSacas);
    const colab = Number(numColab) || 0;
    const finalSemProd = autoHorasSemProducao;
    const setor = ACTIVITY_SECTOR_MAP[atividade];

    onAddEntry({
      data: selectedDate,
      turno: turno || '1º',
      horaEntrada,
      horaIntervalo,
      horaSaida,
      jornadaTotal,
      atividade,
      setor,
      tipoOperacao: 'PROPRIA',
      qtddSacas: sacas,
      numGuia: numGuia.trim().toUpperCase() || (sacas === 0 ? 'N/A' : 'GUIA PENDENTE'),
      horasProducao: horasProducao || '00:00',
      horasSemProducao: finalSemProd,
      numColab: colab,
      detalhes: detalhes.trim().toUpperCase() || (sacas === 0 ? 'SEM MOVIMENTAÇÕES NO DIA' : '-'),
      sacasPorHora: liveSacasPorHora,
      taxaUtilizacao: liveTaxaUtilizacao,
      createdAt: new Date().toISOString(),
    });

    // Auto-jump to next sequential activity in the warehouse flow
    const currentIndex = ALL_ACTIVITIES.indexOf(atividade);
    const nextIndex = (currentIndex + 1) % ALL_ACTIVITIES.length;
    setAtividade(ALL_ACTIVITIES[nextIndex]);

    // Clear all editable options for the next entry
    setQtddSacas('');
    setNumGuia('');
    setHorasProducao('');
    setNumColab('');
    setDetalhes('');

    if (addNotification) {
      addNotification(`Apontamento de ${atividade} registrado com sucesso!`, 'success');
    }
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBatchDeleteConfirm = () => {
    if (selectedIds.length === 0) return;
    const idsToDelete = [...selectedIds];
    setSelectedIds([]);
    setIsBatchDeleteModalOpen(false);
    if (onBatchDeleteEntries) {
      onBatchDeleteEntries(idsToDelete);
    } else {
      idsToDelete.forEach(id => onDeleteEntry(id));
    }
  };

  const handleBatchDateConfirm = (targetDate: string) => {
    if (selectedIds.length === 0) return;
    const toUpdate = entries.filter(e => selectedIds.includes(e.id)).map(e => ({
      ...e,
      data: targetDate,
      updatedAt: new Date().toISOString(),
      updatedBy: 'Edição em Lote',
    }));

    if (onBatchSaveEntries) {
      onBatchSaveEntries(toUpdate);
    } else {
      toUpdate.forEach(item => onUpdateEntry(item));
    }
    addNotification?.(`${toUpdate.length} apontamentos movidos para o dia ${targetDate.split('-').reverse().join('/')}!`, 'success');
    setSelectedIds([]);
    setIsBatchDateModalOpen(false);
  };

  const handleBatchExportCSV = () => {
    const selectedEntries = entries.filter(e => selectedIds.includes(e.id));
    if (selectedEntries.length === 0) return;
    exportProductionEntriesCSV(selectedEntries, `apontamentos_selecionados_${selectedDate}`);
    addNotification?.(`Exportados ${selectedEntries.length} registros em formato CSV com sucesso!`, 'success');
  };

  const handleExportFullCSV = () => {
    if (filteredEntries.length === 0) {
      addNotification?.('Nenhum registro para exportar com os filtros atuais.', 'error');
      return;
    }
    exportProductionEntriesCSV(filteredEntries, `boletim_producao_${selectedDate}`);
    addNotification?.(`Exportados ${filteredEntries.length} registros para CSV!`, 'success');
  };

  const handleSort = (field: string) => {
    if (field === 'data') {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    }
  };

  // Guide Traceability Lookup
  const traceabilityData = useMemo(() => {
    return getGuideTraceability(entries, searchTerm);
  }, [entries, searchTerm]);

  // Filtered and Sorted list
  const filteredEntries = useMemo(() => {
    const isSearching = searchTerm.trim() !== '';
    let result = entries.filter(item => {
      // 1. Period Match (Sempre respeita o filtro de período ativo: Dia, Intervalo, Mês ou Todos)
      let matchesPeriod = true;
      if (periodFilterMode === 'day') {
        matchesPeriod = !selectedDate || item.data === selectedDate;
      } else if (periodFilterMode === 'range') {
        const d = item.data;
        matchesPeriod = (!filterStartDate || d >= filterStartDate) && (!filterEndDate || d <= filterEndDate);
      } else if (periodFilterMode === 'month') {
        matchesPeriod = !filterMonth || item.data.startsWith(filterMonth);
      } else if (periodFilterMode === 'all') {
        matchesPeriod = true;
      }

      // 2. Sector Match
      const matchesSector = sectorFilter === 'ALL' || item.setor === sectorFilter;

      // 3. Operacao Match (Capricornio vs Terceiros)
      const matchesOperacao = 
        operacaoFilter === 'ALL' ||
        (operacaoFilter === 'TERCEIRO' && item.tipoOperacao === 'TERCEIRO') ||
        (operacaoFilter === 'PROPRIA' && item.tipoOperacao !== 'TERCEIRO');

      // 4. Search Term Match
      const termLower = searchTerm.toLowerCase();
      const matchesSearch = !isSearching || 
        item.atividade.toLowerCase().includes(termLower) ||
        item.numGuia.toLowerCase().includes(termLower) ||
        item.detalhes.toLowerCase().includes(termLower) ||
        item.data.toLowerCase().includes(termLower) ||
        (item.clienteTerceiro && item.clienteTerceiro.toLowerCase().includes(termLower)) ||
        (item.motivoParada && item.motivoParada.toLowerCase().includes(termLower)) ||
        (item.setor && item.setor.toLowerCase().includes(termLower)) ||
        (termLower.includes('capricorn') && item.tipoOperacao !== 'TERCEIRO') ||
        (termLower.includes('terceir') && item.tipoOperacao === 'TERCEIRO');

      return matchesPeriod && matchesSector && matchesOperacao && matchesSearch;
    });

    // Ordenação estrita: somente pela Data (Mais Novo vs Mais Antiga)
    // Dentro da mesma data, os registros aparecem rigorosamente conforme registrados no lançamento
    result = [...result].sort((a, b) => {
      const dateA = a.data || '';
      const dateB = b.data || '';
      if (dateA !== dateB) {
        return sortDirection === 'asc' ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
      }
      // Mantém a ordem em que foram registradas no lançamento
      const idA = a.id || '';
      const idB = b.id || '';
      return idA.localeCompare(idB);
    });

    return result;
  }, [entries, selectedDate, periodFilterMode, filterStartDate, filterEndDate, filterMonth, sectorFilter, operacaoFilter, searchTerm, sortDirection]);

  // Identifica a última data que possui registros gravados
  const latestDateWithEntries = useMemo(() => {
    if (!entries || entries.length === 0) return null;
    const dates = entries.map(e => e.data).filter(Boolean).sort();
    return dates.length > 0 ? dates[dates.length - 1] : null;
  }, [entries]);

  // Estados de Paginação da Tabela de Registros
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Reinicia a paginação para a página 1 ao alterar qualquer critério de filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedDate, periodFilterMode, filterStartDate, filterEndDate, filterMonth, sectorFilter, operacaoFilter, searchTerm, pageSize]);

  // Total de páginas calculadas e fatia de registros para renderização
  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const paginatedEntries = useMemo(() => {
    if (pageSize === -1) return filteredEntries;
    const startIndex = (currentPage - 1) * pageSize;
    return filteredEntries.slice(startIndex, startIndex + pageSize);
  }, [filteredEntries, currentPage, pageSize]);

  // Batch Selection and Action Handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredEntries.length && filteredEntries.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEntries.map(e => e.id));
    }
  };

  const isAllSelected = filteredEntries.length > 0 && selectedIds.length === filteredEntries.length;
  const isSomeSelected = selectedIds.length > 0 && selectedIds.length < filteredEntries.length;

  // Formatted human-readable period label
  const periodLabel = useMemo(() => {
    if (searchTerm.trim() !== '') {
      return `Busca: "${searchTerm.trim()}" (Todos os Períodos)`;
    }
    if (periodFilterMode === 'day') {
      return `Data: ${selectedDate ? selectedDate.split('-').reverse().join('/') : 'Todas'}`;
    }
    if (periodFilterMode === 'range') {
      const s = filterStartDate ? filterStartDate.split('-').reverse().join('/') : 'Início';
      const e = filterEndDate ? filterEndDate.split('-').reverse().join('/') : 'Fim';
      return `Período: ${s} até ${e}`;
    }
    if (periodFilterMode === 'month') {
      const [year, month] = (filterMonth || '').split('-');
      const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      const mIdx = parseInt(month, 10) - 1;
      const mName = monthNames[mIdx] || month;
      return `Mês: ${mName}/${year}`;
    }
    return 'Histórico Completo';
  }, [searchTerm, periodFilterMode, selectedDate, filterStartDate, filterEndDate, filterMonth]);

  // Day summary calculations (unified across the active day)
  const daySummary = useMemo(() => {
    const dayEntries = entries.filter(e => e.data === selectedDate);
    const totalSacas = dayEntries.reduce((acc, curr) => acc + curr.qtddSacas, 0);
    const totalHorasProd = dayEntries.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
    const avgSacasHora = totalHorasProd > 0 ? Math.round(totalSacas / totalHorasProd) : 0;
    return { totalSacas, totalHorasProd: hoursToTime(totalHorasProd), avgSacasHora, count: dayEntries.length };
  }, [entries, selectedDate]);

  return (
    <div className="space-y-6">
      {/* Equipe Disponível no Dia & Balanço de Horas-Homem (Item 2 do Registro Operacional) */}
      <Card className="p-4 bg-gradient-to-br from-white via-slate-50 to-slate-100 dark:from-slate-900 dark:via-slate-850 dark:to-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Users size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 tracking-wide">
                  Equipe Disponível & Balanço de Horas-Homem (H.H)
                </h4>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {selectedDate ? selectedDate.split('-').reverse().join('/') : 'Hoje'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Acompanhamento de efetivo único, jornada padrão e horas apontadas nas atividades operacionais.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isEditingEquipe ? (
              <div className="flex items-center gap-1.5 animate-in fade-in">
                <input
                  type="number"
                  min={0}
                  value={tempColabCount}
                  onChange={(e) => setTempColabCount(e.target.value)}
                  className="w-20 px-2 py-1 text-center font-mono font-black text-xs rounded-lg border border-emerald-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
                  placeholder="Nº"
                />
                <button
                  type="button"
                  onClick={handleSalvarEquipe}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingEquipe(false)}
                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-800 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTempColabCount(String(equipeDia.colaboradoresDisponiveis));
                  setIsEditingEquipe(true);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Edit3 size={13} />
                <span>Ajustar Equipe ({equipeDia.colaboradoresDisponiveis} colab.)</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
          <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
              Equipe do Dia
            </span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100 mt-0.5">
              {equipeResumo.colaboradoresDisponiveis} <span className="text-xs font-normal text-slate-500">pessoas</span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Jornada: {equipeDia.horasJornadaPadrao || '08:48'}h / colab
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
              Total H.H Disponível
            </span>
            <div className="text-xl font-black font-mono text-blue-600 dark:text-blue-400 mt-0.5">
              {equipeResumo.totalHhDisponivelStr}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Capacidade da equipe no dia
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
              Total H.H Apontado
            </span>
            <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
              {equipeResumo.totalHhUtilizadoStr}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {equipeResumo.totalParticipacoes} participações somadas
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
              Saldo Não Alocado
            </span>
            <div className={`text-xl font-black font-mono mt-0.5 ${equipeResumo.saldoHhNaoAlocadoHoras < 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}`}>
              {equipeResumo.saldoHhNaoAlocadoStr}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {equipeResumo.taxaAlocacaoPercent}% alocado no dia
            </span>
          </div>
        </div>

        <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/50 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between flex-wrap gap-2">
          <span>
            ℹ️ <strong className="text-slate-700 dark:text-slate-300">Nota Operacional:</strong> A soma de participações pode superar colaboradores únicos por movimentação entre setores.
          </span>
          <span className="italic">
            O saldo não alocado não deve ser classificado automaticamente como ociosidade (intervalos, manutenções ou períodos não apontados).
          </span>
        </div>
      </Card>

      {/* Summary KPI Cards of the Active Day */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
            Volume do Dia
          </span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 font-mono mt-1">
            {daySummary.totalSacas.toLocaleString('pt-BR')} <span className="text-xs font-semibold text-slate-400">sacas</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {daySummary.count} {daySummary.count === 1 ? 'atividade registrada no dia' : 'atividades registradas no dia'}
          </span>
        </Card>

        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
            Horas Produtivas
          </span>
          <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">
            {daySummary.totalHorasProd}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Horas trabalhadas no dia
          </span>
        </Card>

        <Card className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
            Produtividade Média
          </span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
            {daySummary.avgSacasHora} <span className="text-xs font-semibold text-slate-400">sc/h</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Média por hora ativa
          </span>
        </Card>
      </div>

      {/* Visual Activity Tracker Checklist for the day */}
      <WarehouseActivityChecklist
        selectedDate={selectedDate}
        entries={entries}
        onQuickEntryClick={() => setIsNewEntryModalOpen(true)}
      />

      {/* Guide Traceability Panel when searching guides */}
      {traceabilityData && traceabilityData.totalMatches > 0 && (
        <WarehouseGuideTraceabilityCard result={traceabilityData} />
      )}

      {/* Barra Superior Contextual de Ações em Lote (Fixa no topo da tabela quando houver linhas selecionadas) */}
      {selectedIds.length > 0 && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border-2 border-emerald-500 shadow-xl flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 font-black text-sm flex items-center justify-center shadow-sm">
              {selectedIds.length}
            </span>
            <div>
              <span className="text-xs font-black uppercase text-emerald-400 block leading-tight">
                {selectedIds.length === 1 ? '1 Registro Selecionado' : `${selectedIds.length} Registros Selecionados`}
              </span>
              <span className="text-[11px] text-slate-300">
                Selecione as ações abaixo para aplicar aos registros marcados na caixa de seleção
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Editar registro único */}
            {selectedIds.length === 1 && (
              <button
                type="button"
                onClick={() => {
                  const singleEntry = entries.find(e => e.id === selectedIds[0]);
                  if (singleEntry) setEntryToEdit(singleEntry);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                title="Editar este registro"
              >
                <Edit3 size={13} />
                <span>Editar Registro</span>
              </button>
            )}

            {/* Mudar Data em Lote */}
            <button
              type="button"
              onClick={() => setIsBatchDateModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Alterar a data de todos os registros selecionados"
            >
              <Calendar size={13} />
              <span>Mudar Data</span>
            </button>

            {/* Exportar Selecionados para CSV */}
            <button
              type="button"
              onClick={handleBatchExportCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Exportar registros selecionados para CSV"
            >
              <Download size={13} />
              <span>Exportar CSV</span>
            </button>

            {/* Excluir Selecionados */}
            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="Excluir registros selecionados"
            >
              <Trash2 size={13} />
              <span>Excluir</span>
            </button>

            {/* Desmarcar / Limpar Seleção */}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer border border-slate-700"
              title="Desmarcar todos"
            >
              <X size={13} />
              <span>Desmarcar</span>
            </button>
          </div>
        </div>
      )}

      {/* Table of Daily Entries (Replicating Excel Table) */}
      <Card className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Table Filters Bar */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Layers size={18} className="text-slate-500 shrink-0" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Registros Operacionais — {periodLabel}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono">
                {filteredEntries.length} {filteredEntries.length === 1 ? 'item' : 'itens'}
              </span>

              {isDayLocked && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1 border border-amber-300 dark:border-amber-700">
                  <Lock size={12} /> Dia Bloqueado
                </span>
              )}
            </div>

            {/* Actions: Search, Quick Grid, Continuous Batch, OEE, Espelho, Custom Export, Lock, Copy & Exports */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Search Box */}
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="BUSCA GLOBAL (GUIA, ATIVIDADE, OBS)..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value.toUpperCase())}
                  className="pl-8 pr-3 py-1.5 text-xs uppercase rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 w-44 sm:w-56"
                />
              </div>

              {/* Menu Agrupado: Planilhas Excel */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPlanilhasDropdownOpen(prev => !prev)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm border border-emerald-500"
                  title="Opções de Planilhas: Carregar Planilha com os Dados ou Baixar Modelo"
                >
                  <FileSpreadsheet size={13} className="text-emerald-200" />
                  <span>Planilhas Excel</span>
                  <ChevronDown size={12} className={`transition-transform duration-200 ${isPlanilhasDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isPlanilhasDropdownOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setIsPlanilhasDropdownOpen(false)} 
                    />
                    <div className="absolute left-0 mt-1 w-60 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlanilhasDropdownOpen(false);
                          setIsImportExcelOpen(true);
                        }}
                        className="w-full px-3 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                      >
                        <FileSpreadsheet size={15} className="text-emerald-500 shrink-0" />
                        <div>
                          <span className="font-bold block">Carregar Planilha com Dados</span>
                          <span className="text-[10px] text-slate-400 block font-normal">Sobrescrever ou apenas faltantes</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlanilhasDropdownOpen(false);
                          downloadDailyEntryTemplate();
                        }}
                        className="w-full px-3 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-700/60"
                      >
                        <Download size={15} className="text-emerald-500 shrink-0" />
                        <div>
                          <span className="font-bold block">Baixar Modelo (.xlsx)</span>
                          <span className="text-[10px] text-slate-400 block font-normal">Planilha oficial pré-formatada</span>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Matriz de Lançamento Rápido Button */}
              <button
                type="button"
                onClick={() => setIsQuickGridOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm shrink-0 border border-emerald-500"
                title="Abrir Matriz de Lançamento Rápido"
              >
                <Table size={13} />
                <span>Matriz de Lançamento</span>
              </button>

              {/* Central de Backup e Restauração Button */}
              <button
                type="button"
                onClick={() => setIsBackupRestoreOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm shrink-0 border border-indigo-500"
                title="Central de Backup Diário e Restauração de Dados"
              >
                <Database size={13} />
                <span>Backup & Restauração</span>
              </button>
            </div>
          </div>

          {/* Secondary Controls Bar: Filter by Mode (Dia, Intervalo, Mês, Todos) + Sector */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/80 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Período:
              </span>

              {/* Mode Switcher Buttons */}
              <div className="inline-flex rounded-lg p-0.5 bg-slate-200 dark:bg-slate-700/80">
                <button
                  type="button"
                  onClick={() => setPeriodFilterMode('day')}
                  className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer ${
                    periodFilterMode === 'day'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Dia Único
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilterMode('range')}
                  className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer ${
                    periodFilterMode === 'range'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Intervalo De/Até
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilterMode('month')}
                  className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer ${
                    periodFilterMode === 'month'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Mês
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilterMode('all')}
                  className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer ${
                    periodFilterMode === 'all'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Todos
                </button>
              </div>

              {/* Dynamic Period Inputs according to active mode */}
              {periodFilterMode === 'day' && (
                <div className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 font-bold text-slate-700 dark:text-slate-200">
                  <Calendar size={13} className="text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                    className="bg-transparent focus:outline-none font-mono text-xs cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const todayStr = new Date().toISOString().split('T')[0];
                      setSelectedDate(todayStr);
                      if (addNotification) {
                        addNotification('Visualizando registros da data de Hoje!', 'info');
                      }
                    }}
                    className="px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/80 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300 font-bold text-[10px] uppercase transition-colors cursor-pointer"
                    title="Ir para a data de hoje"
                  >
                    Hoje
                  </button>
                </div>
              )}

              {periodFilterMode === 'range' && (
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs text-slate-700 dark:text-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">De:</span>
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={e => setFilterStartDate(e.target.value)}
                      className="bg-transparent focus:outline-none font-mono text-xs cursor-pointer"
                    />
                  </div>
                  <span className="text-slate-400 font-bold text-xs">—</span>
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs text-slate-700 dark:text-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Até:</span>
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={e => setFilterEndDate(e.target.value)}
                      className="bg-transparent focus:outline-none font-mono text-xs cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {periodFilterMode === 'month' && (
                <div className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs text-slate-700 dark:text-slate-200">
                  <Calendar size={13} className="text-slate-400 shrink-0" />
                  <input
                    type="month"
                    value={filterMonth}
                    onChange={e => setFilterMonth(e.target.value)}
                    className="bg-transparent focus:outline-none font-mono text-xs cursor-pointer"
                  />
                </div>
              )}
            </div>

            {/* Operação Segment Filter Tabs: Todos | Capricornio | Terceiros */}
            <div className="flex items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setOperacaoFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  operacaoFilter === 'ALL'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Todas as Operações
              </button>
              <button
                type="button"
                onClick={() => setOperacaoFilter('PROPRIA')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  operacaoFilter === 'PROPRIA'
                    ? 'bg-emerald-600 text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Building2 size={13} />
                <span>Capricornio</span>
              </button>
              <button
                type="button"
                onClick={() => setOperacaoFilter('TERCEIRO')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  operacaoFilter === 'TERCEIRO'
                    ? 'bg-indigo-600 text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users size={13} />
                <span>Terceiros</span>
              </button>
            </div>

            {/* Sector Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Setor:
              </span>
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <option value="ALL">Todos os Setores (Geral)</option>
                <option value="RECEBIMENTO">1. Recebimento</option>
                <option value="REBENEFÍCIO">2/3. Rebenefício</option>
                <option value="EXPEDIÇÃO">4/5/6. Expedição</option>
                <option value="EMBALAGEM">7/8. Embalagem</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto pb-1">
          <table className="w-full min-w-[1320px] text-center text-xs border-collapse table-fixed">
            <colgroup>
              <col style={{ width: '3%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-3 px-2 text-center border-r border-slate-200 dark:border-slate-700/70">
                  <input 
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={handleToggleSelectAll}
                    disabled={filteredEntries.length === 0}
                    className="w-4 h-4 rounded border-slate-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    title="Selecionar Todos os Registros"
                  />
                </th>
                <th 
                  onClick={() => setSortDirection(prev => prev === 'desc' ? 'asc' : 'desc')}
                  className="py-3 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70 cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors select-none group"
                  title={sortDirection === 'desc' ? 'Data: Mais Novo (Clique para alternar para Mais Antiga)' : 'Data: Mais Antiga (Clique para alternar para Mais Novo)'}
                >
                  <div className="inline-flex items-center gap-1.5 justify-center">
                    <span>Data</span>
                    <span className="inline-flex items-center gap-0.5">
                      <ArrowUp 
                        size={11} 
                        className={`transition-colors ${
                          sortDirection === 'asc' 
                            ? 'text-emerald-500 dark:text-emerald-400' 
                            : 'text-slate-400/40 dark:text-slate-600'
                        }`} 
                      />
                      <ArrowDown 
                        size={11} 
                        className={`transition-colors ${
                          sortDirection === 'desc' 
                            ? 'text-emerald-500 dark:text-emerald-400' 
                            : 'text-slate-400/40 dark:text-slate-600'
                        }`} 
                      />
                    </span>
                  </div>
                </th>
                <th className="py-3 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span>Operação</span>
                </th>
                <th className="py-3 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span>Atividade</span>
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] whitespace-nowrap">QTDD. SACAS</span>
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] whitespace-nowrap">N° GUIA</span>
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] whitespace-nowrap">HORAS C/PROD.</span>
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] whitespace-nowrap">HORAS S/PROD.</span>
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap border-r border-slate-200 dark:border-slate-700/70">
                  <span className="text-[11px] whitespace-nowrap">N° COLAB.</span>
                </th>
                <th className="py-3 px-2 text-center whitespace-nowrap">
                  <span className="text-[11px] whitespace-nowrap">Observações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-normal text-slate-700 dark:text-slate-300">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 px-4 text-center text-slate-400 dark:text-slate-500 font-normal">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-lg mx-auto">
                      <Layers size={32} className="text-slate-400 dark:text-slate-600 mb-1" />
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        {periodFilterMode === 'day' 
                          ? `Nenhum apontamento registrado para ${selectedDate ? selectedDate.split('-').reverse().join('/') : 'esta data'}.` 
                          : 'Nenhum registro encontrado para os filtros selecionados.'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        O sistema possui <strong className="text-emerald-600 dark:text-emerald-400 font-bold">{entries.length} registros</strong> salvos no histórico total.
                        {periodFilterMode === 'day' && ' O filtro atual está exibindo apenas o dia selecionado.'}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 mt-3">
                        {periodFilterMode !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setPeriodFilterMode('all')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5"
                          >
                            <Layers size={14} />
                            <span>Ver Todos os {entries.length} Registros</span>
                          </button>
                        )}
                        {latestDateWithEntries && latestDateWithEntries !== selectedDate && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(latestDateWithEntries);
                              setPeriodFilterMode('day');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 active:bg-slate-800 text-white text-xs font-semibold transition shadow-sm cursor-pointer flex items-center gap-1.5"
                          >
                            <Calendar size={14} />
                            <span>Ir para Último Dia com Dados ({latestDateWithEntries.split('-').reverse().join('/')})</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedEntries.map(row => {
                  const isSelected = selectedIds.includes(row.id);
                  return (
                    <tr 
                      key={row.id} 
                      onClick={() => handleToggleSelectRow(row.id)}
                      className={`transition-all cursor-pointer select-none group font-normal ${
                        isSelected 
                          ? 'bg-emerald-500/20 dark:bg-emerald-950/60 ring-2 ring-emerald-500/60' 
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-700/30'
                      }`}
                    >
                      <td className="py-2.5 px-2 text-center border-r border-slate-100 dark:border-slate-800/80" onClick={e => e.stopPropagation()}>
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectRow(row.id)}
                          className="w-4 h-4 rounded border-slate-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap font-mono font-normal text-slate-300 border-r border-slate-100 dark:border-slate-800/80">
                        {row.data.split('-').reverse().join('/')}{row.turno && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30 font-sans">{row.turno}</span>}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap border-r border-slate-100 dark:border-slate-800/80 text-xs font-normal">
                        {row.tipoOperacao === 'TERCEIRO' ? (
                          <span className="text-slate-400 font-normal truncate block" title={row.clienteTerceiro ? `Terceiro (${row.clienteTerceiro})` : 'Terceiro'}>
                            Terceiro{row.clienteTerceiro ? ` (${row.clienteTerceiro})` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">
                            Capricornio
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-normal text-slate-300 uppercase text-xs whitespace-nowrap border-r border-slate-100 dark:border-slate-800/80 truncate">
                        <span className="font-normal">{row.atividade}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-normal text-slate-300 border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                        {row.qtddSacas > 0 ? row.qtddSacas.toLocaleString('pt-BR') : <span className="text-slate-400 font-normal">0</span>}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-xs font-normal border-r border-slate-100 dark:border-slate-800/80 text-slate-300 truncate" title={row.numGuia}>
                        {row.numGuia && row.numGuia !== '-' ? (
                          <span className="font-normal">{row.numGuia}</span>
                        ) : (
                          <span className="text-slate-500 font-normal">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-normal text-emerald-400 border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                        <span className="font-normal">{row.horasProducao}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-normal text-slate-400 border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                        <span className="font-normal">{row.horasSemProducao}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-normal text-slate-300 border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                        <span className="font-normal">{row.numColab}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center text-[11px] font-normal uppercase text-slate-400 whitespace-normal break-words leading-relaxed truncate" title={row.detalhes}>
                        <div className="flex flex-col items-center gap-1 font-normal">
                          {row.detalhes && row.detalhes.trim() !== '' && row.detalhes !== '-' ? (
                            <span className="font-normal truncate max-w-full block">{row.detalhes}</span>
                          ) : (
                            <span className="text-slate-400 font-normal">-</span>
                          )}
                          
                          {/* Badges for Stoppage and Yield */}
                          <div className="flex flex-wrap items-center justify-center gap-1 mt-0.5 font-normal">
                            {row.motivoParada && (
                              <span 
                                className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[9px] font-normal border border-amber-300 dark:border-amber-700"
                                title={`Motivo de Parada: ${row.motivoParada}`}
                              >
                                Parada: {row.motivoParada}
                              </span>
                            )}
                            {row.rendimentoInfo && (
                              <span 
                                className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[9px] font-normal border border-blue-300 dark:border-blue-700"
                                title={`Rendimento: ${row.rendimentoInfo.percentualRendimento}% (Quebra: ${row.rendimentoInfo.percentualQuebra}%)`}
                              >
                                Rend: {row.rendimentoInfo.percentualRendimento}%
                              </span>
                            )}
                            {row.empilhadeiraTag && (
                              <span 
                                className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold border border-amber-500/30 flex items-center gap-1"
                                title={`Empilhadeira: ${row.empilhadeiraTag} (${row.empilhadeiraNome || ''}) • Horas: ${row.empilhadeiraHoras || row.horasProducao}${row.custoGlpEstimado ? ` • Custo GLP: R$ ${row.custoGlpEstimado.toFixed(2)}` : ''}`}
                              >
                                <Flame size={10} className="text-amber-500 shrink-0" />
                                <span>{row.empilhadeiraTag}{row.empilhadeiraHoras ? ` (${row.empilhadeiraHoras}h)` : ''}{row.custoGlpEstimado ? ` • R$ ${row.custoGlpEstimado.toFixed(2)}` : ''}</span>
                              </span>
                            )}
                            {row.updatedBy && (
                              <span 
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 text-[9px] font-mono font-normal"
                                title={`Auditado por: ${row.updatedBy}`}
                              >
                                {row.updatedBy}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Barra Inferior de Paginação e Totalização de Registros */}
        {filteredEntries.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-900/80 flex flex-col lg:flex-row items-center justify-between gap-3 text-xs">
            {/* Informações de Contagem e Total de Sacas */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-slate-600 dark:text-slate-400 font-medium">
              <span>
                Exibindo <strong className="text-slate-900 dark:text-slate-100 font-bold">
                  {pageSize === -1 ? 1 : (currentPage - 1) * pageSize + 1}
                </strong> a <strong className="text-slate-900 dark:text-slate-100 font-bold">
                  {pageSize === -1 ? filteredEntries.length : Math.min(currentPage * pageSize, filteredEntries.length)}
                </strong> de <strong className="text-slate-900 dark:text-slate-100 font-bold">
                  {filteredEntries.length}
                </strong> registros
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">•</span>
              <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                Total Filtrado: {filteredEntries.reduce((acc, c) => acc + (c.qtddSacas || 0), 0).toLocaleString('pt-BR')} sc
              </span>
            </div>

            {/* Controles de Navegação e Seletor de Itens por Página */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {/* Botão Atalho "Carregar Mais" (+25) */}
              {pageSize !== -1 && (currentPage * pageSize < filteredEntries.length) && (
                <button
                  type="button"
                  onClick={() => setPageSize(prev => prev + 25)}
                  className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 font-bold text-xs cursor-pointer transition flex items-center gap-1 shadow-2xs"
                  title="Expandir visualização com mais 25 registros na mesma tela"
                >
                  <Plus size={13} />
                  <span>Carregar mais (+25)</span>
                </button>
              )}

              {/* Seletor de Registros por Página */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Itens:</span>
                <select
                  value={pageSize}
                  onChange={e => {
                    const newSize = Number(e.target.value);
                    setPageSize(newSize);
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value={10}>10 por pág</option>
                  <option value={25}>25 por pág</option>
                  <option value={50}>50 por pág</option>
                  <option value={100}>100 por pág</option>
                  <option value={-1}>Todos (Sem limite)</option>
                </select>
              </div>

              {/* Botoeira de Páginas (1, 2, 3...) */}
              {pageSize !== -1 && totalPages > 1 && (
                <div className="flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition shadow-2xs"
                    title="Primeira Página"
                  >
                    <ChevronsLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition shadow-2xs"
                    title="Página Anterior"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  {/* Números das páginas */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2))
                      .reduce<(number | string)[]>((acc, p, idx, arr) => {
                        if (idx > 0 && (p as number) - (arr[idx - 1] as number) > 1) {
                          acc.push('...');
                        }
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((p, pIdx) => {
                        if (p === '...') {
                          return (
                            <span key={`ellipsis-${pIdx}`} className="px-1 text-slate-400 font-bold select-none">
                              ...
                            </span>
                          );
                        }
                        const pageNum = p as number;
                        const isActive = pageNum === currentPage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setCurrentPage(pageNum)}
                            className={`min-w-7 h-7 px-2 flex items-center justify-center rounded-lg text-xs font-bold transition cursor-pointer ${
                              isActive
                                ? 'bg-emerald-600 text-white shadow-xs font-black ring-2 ring-emerald-500/50'
                                : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition shadow-2xs"
                    title="Próxima Página"
                  >
                    <ChevronRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition shadow-2xs"
                    title="Última Página"
                  >
                    <ChevronsRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Pop-up Gestão de Horas Paradas & Análise OEE */}
      <WarehouseOEEAnalyticsModal
        isOpen={isOeeModalOpen}
        onClose={() => setIsOeeModalOpen(false)}
        selectedDate={selectedDate}
        entries={entries}
        onOpenQuickNC={(lot, sector, reason) => {
          setQuickNcState({
            isOpen: true,
            lot,
            sector,
            reason,
          });
        }}
      />

      {/* Pop-up Rateio de Energia/GLP & Rastreabilidade de Lote */}
      <WarehouseLotTraceAndCostModal
        isOpen={!!selectedLotForTrace}
        onClose={() => setSelectedLotForTrace(null)}
        entry={selectedLotForTrace}
        onOpenQuickNC={(lot, sector, reason) => {
          setQuickNcState({
            isOpen: true,
            entry: selectedLotForTrace,
            lot,
            sector,
            reason,
          });
        }}
      />

      {/* Pop-up Registro Rápido de Não Conformidade com Vínculo ao Lote */}
      <WarehouseQuickNCModal
        isOpen={quickNcState.isOpen}
        onClose={() => setQuickNcState({ isOpen: false })}
        initialEntry={quickNcState.entry || null}
        initialLot={quickNcState.lot}
        initialSector={quickNcState.sector}
        initialReason={quickNcState.reason}
        addNotification={addNotification}
      />

      {/* Pop-up Espelho de Produção / Romaneio Oficial (Visualização & Impressão) */}
      <WarehouseProductionReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        entries={filteredEntries}
        selectedDate={selectedDate}
        jornadaTotal={jornadaTotal}
        addNotification={addNotification}
      />

      {/* Pop-up Exportador Personalizado & Auditoria (CSV / Certificações) */}
      <WarehouseCustomExporterModal
        isOpen={isCustomExportOpen}
        onClose={() => setIsCustomExportOpen(false)}
        entries={filteredEntries}
        addNotification={addNotification}
      />

      {/* Pop-up Matriz de Apontamento Rápido em Lote */}
      <WarehouseQuickGridModal
        isOpen={isQuickGridOpen}
        onClose={() => setIsQuickGridOpen(false)}
        selectedDate={selectedDate}
        existingEntries={entries}
        onBatchSave={(newOrUpdated) => {
          if (onBatchSaveEntries) {
            onBatchSaveEntries(newOrUpdated);
          } else {
            newOrUpdated.forEach(e => onAddEntry(e));
          }
          addNotification?.('Matriz rápida de apontamentos sincronizada com sucesso!', 'success');
        }}
        addNotification={addNotification}
      />

      {/* Pop-up de Alteração de Data em Lote */}
      <BatchDateModal
        isOpen={isBatchDateModalOpen}
        onClose={() => setIsBatchDateModalOpen(false)}
        onConfirm={handleBatchDateConfirm}
        selectedCount={selectedIds.length}
        currentDate={selectedDate}
      />

      {/* Pop-up de Confirmação de Exclusão em Lote */}
      <BatchDeleteModal
        isOpen={isBatchDeleteModalOpen}
        onClose={() => setIsBatchDeleteModalOpen(false)}
        onConfirm={handleBatchDeleteConfirm}
        selectedCount={selectedIds.length}
      />

      {/* Pop-up Modal de Edição de Apontamento */}
      {entryToEdit && (
        <EditEntryModal
          entry={entryToEdit}
          rebeneficioTarget={rebeneficioTarget}
          listaTerceiros={listaTerceiros}
          empilhadeiras={empilhadeirasDisponiveis}
          glpRecords={glpRecords}
          onClose={() => setEntryToEdit(null)}
          onSave={(updated) => {
            onUpdateEntry(updated);
            setEntryToEdit(null);
            if (addNotification) {
              addNotification(`Apontamento de ${updated.atividade} atualizado com sucesso!`, 'success');
            }
          }}
          addNotification={addNotification}
        />
      )}

      {/* Modal de Confirmação de Exclusão */}
      {entryToDelete && (
        <DeleteConfirmModal
          entry={entryToDelete}
          onClose={() => setEntryToDelete(null)}
          onConfirm={() => {
            const targetId = entryToDelete.id;
            const targetAtividade = entryToDelete.atividade;
            setEntryToDelete(null);
            onDeleteEntry(targetId);
            if (addNotification) {
              addNotification(`Apontamento de ${targetAtividade} excluído com sucesso!`, 'info');
            }
          }}
        />
      )}

      {/* Pop-up Modal de Novo Registro de Produção com Calculadora Integrada, Metas & Jornada */}
      {isNewEntryModalOpen && (
        <NewEntryModal
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          autoHorasSemProducao={autoHorasSemProducao}
          listaTerceiros={listaTerceiros}
          empilhadeiras={empilhadeirasDisponiveis}
          glpRecords={glpRecords}
          horaEntrada={horaEntrada}
          setHoraEntrada={setHoraEntrada}
          horaIntervalo={horaIntervalo}
          setHoraIntervalo={setHoraIntervalo}
          horaSaida={horaSaida}
          setHoraSaida={setHoraSaida}
          setSelectedPresetId={setSelectedPresetId}
          jornadaTotal={jornadaTotal}
          rebeneficioTarget={rebeneficioTarget}
          onUpdateRebeneficioTarget={(updated) => {
            setRebeneficioTarget(updated);
            saveRebeneficioTarget(updated);
          }}
          totalRebeneficioDia={totalRebeneficioDia}
          initialHorasProducao={horasProducao}
          initialTab={modalInitialTab}
          shiftPresets={shiftPresets}
          selectedPresetId={selectedPresetId}
          onSelectPreset={handleSelectPreset}
          onDeleteShift={handleDeleteShift}
          onClearAllShifts={handleClearAllShifts}
          onResetDefaultShifts={handleResetDefaultShifts}
          onAddNewShift={handleAddNewShift}
          isAddShiftOpen={isAddShiftOpen}
          setIsAddShiftOpen={setIsAddShiftOpen}
          newShiftName={newShiftName}
          setNewShiftName={setNewShiftName}
          newShiftEntrada={newShiftEntrada}
          setNewShiftEntrada={setNewShiftEntrada}
          newShiftIntervalo={newShiftIntervalo}
          setNewShiftIntervalo={setNewShiftIntervalo}
          newShiftSaida={newShiftSaida}
          setNewShiftSaida={setNewShiftSaida}
          newShiftDiasSemana={newShiftDiasSemana}
          setNewShiftDiasSemana={setNewShiftDiasSemana}
          setShiftToEdit={setShiftToEdit}
          autoShiftMode={autoShiftMode}
          setAutoShiftMode={setAutoShiftMode}
          onClose={() => setIsNewEntryModalOpen(false)}
          onAdd={(newEntry) => {
            onAddEntry(newEntry);
          }}
          addNotification={addNotification}
        />
      )}

      {/* Pop-up Modal de Edição de Turno */}
      {shiftToEdit && (
        <EditShiftModal
          preset={shiftToEdit}
          onClose={() => setShiftToEdit(null)}
          onSave={handleSaveEditedShift}
          onDelete={(id, name) => handleDeleteShift(id, name)}
        />
      )}

      {/* Modal de Confirmação para Exclusão de Jornada */}
      {shiftToDelete && (
        <div 
          style={{ zIndex: 999999 }}
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/20">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Confirmar Exclusão de Jornada
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Esta ação não poderá ser desfeita.
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Deseja realmente remover a escala/jornada <strong className="text-slate-900 dark:text-white">"{shiftToDelete.name}"</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShiftToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteShift}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all cursor-pointer"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Especializado de Importação de Planilha Excel com Download de Modelo */}
      <WarehouseImportExcelModal
        isOpen={isImportExcelOpen}
        onClose={() => setIsImportExcelOpen(false)}
        onImportSuccess={async (newEntries, mode) => {
          if (onImportEntries) {
            await onImportEntries(newEntries, mode);
          } else if (onBatchSaveEntries) {
            onBatchSaveEntries(newEntries);
          }
          setIsImportExcelOpen(false);
        }}
        currentCount={entries.length}
        existingIds={entries.map(e => e.id)}
        existingEntries={entries}
        defaultDate={selectedDate}
      />

      {/* Modal Central de Backup & Restauração */}
      <WarehouseBackupRestoreModal
        isOpen={isBackupRestoreOpen}
        onClose={() => setIsBackupRestoreOpen(false)}
        entries={entries}
        onRefreshEntries={() => {
          window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
        }}
        addNotification={addNotification}
      />

      {/* Modal de Limpeza Operacional (Zerar Banco de Testes) */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border-2 border-rose-500 overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="bg-rose-600 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-white/20 text-white">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-wide">
                    Zerar Dados de Teste
                  </h3>
                  <p className="text-xs text-rose-100">
                    Limpeza operacional definitiva do armazém
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isResetting) setIsResetModalOpen(false);
                }}
                disabled={isResetting}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 text-slate-700 dark:text-slate-300 text-xs">
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200 space-y-2">
                <p className="font-bold">
                  Atenção: Esta operação irá excluir permanentemente todos os{' '}
                  <span className="font-black underline">{entries.length} apontamentos operacionais</span> do armazém.
                </p>
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  • Os dados serão apagados do Cloud Firestore e do cache local.<br />
                  • Usuários, ordens de serviço, preventivas e configurações NÃO serão alterados.
                </p>
              </div>

              <div className="space-y-2">
                <label className="font-bold block text-slate-800 dark:text-slate-200">
                  Para confirmar, digite a palavra <span className="font-black text-rose-600 font-mono">ZERAR</span> abaixo:
                </label>
                <input
                  type="text"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value.toUpperCase())}
                  placeholder="DIGITE 'ZERAR'"
                  disabled={isResetting}
                  className="w-full px-3 py-2 text-center text-sm font-black font-mono tracking-widest uppercase rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  disabled={isResetting}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={resetConfirmText.trim().toUpperCase() !== 'ZERAR' || isResetting}
                  className={`px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all ${
                    resetConfirmText.trim().toUpperCase() === 'ZERAR' && !isResetting
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30 cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {isResetting ? (
                    <span>Excluindo...</span>
                  ) : (
                    <>
                      <Trash2 size={14} />
                      <span>Sim, Zerar Todos os Registros</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// src/components/inventarioPatrimonial/tabs/InventarioCentralAtivosTab.tsx
// Central de Gestão de Ativos - Visão Unificada com Alternância Cards / Lista e Integração com O.S e QR Code

import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  Wrench,
  QrCode,
  Building2,
  Tag,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  PauseCircle,
  Truck,
  Edit3,
  Trash2,
  Eye,
  LayoutGrid,
  List,
  RotateCcw,
  Sparkles,
  Box,
  DollarSign,
  User,
  MapPin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Copy,
  Check,
  Zap,
  Layers,
  Share2,
  FolderTree
} from 'lucide-react';
import { AssetRecord, AssetStatus, AssetCategory, MacroArea } from '../types';
import { MACRO_AREAS_INFO } from '../mockData';
import { exportAssetsToCsv, exportAssetsToPdf, getMacroAreaLabel } from '../utils';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OrdemServico } from '../../ordensServico/types';
import { EtiquetaQrModal } from '../components/EtiquetaQrModal';
import { AssetHierarchyTreeView } from '../components/AssetHierarchyTreeView';

interface InventarioCentralAtivosTabProps {
  assets: AssetRecord[];
  onOpenNewAsset: () => void;
  onSelectAsset: (asset: AssetRecord) => void;
  onOpenNovaOs?: (ativoTag: string) => void;
  onOpenTransferir?: (asset: AssetRecord) => void;
  onEditAsset?: (asset: AssetRecord) => void;
  onDeleteAsset?: (tag: string) => void;
  onViewHistoricoManutencao?: (asset: AssetRecord) => void;
  onOpenQrCode?: (asset: AssetRecord) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  MAQUINA: 'Máquina',
  EQUIPAMENTO_INDUSTRIAL: 'Equipamento Industrial',
  FERRAMENTA_OFICINA: 'Ferramenta de Oficina',
  VEICULO: 'Veículo',
  COMPUTADOR: 'Computador / TI',
  IMPRESSORA: 'Impressora',
  TI_ESCRITORIO: 'TI & Escritório',
  EQUIPAMENTO_LAB: 'Equipamento Lab',
  COMPRESSOR_AR: 'Compressor de Ar',
  COMPRESSOR_UTILIDADES: 'Compressor / Utilidades',
  EMPILHADEIRA_VEICULO: 'Empilhadeira / Veículo',
  MOTOR_MAQUINA: 'Motor de Máquina',
  ELEVADOR: 'Elevador',
  MOTOR_ELEVADOR: 'Motor de Elevador',
  CAIXA_ESTEIRA: 'Caixa / Esteira',
  INFRAESTRUTURA_PREDIAL: 'Infraestrutura Predial',
  OUTROS: 'Outros'
};

export const InventarioCentralAtivosTab: React.FC<InventarioCentralAtivosTabProps> = ({
  assets,
  onOpenNewAsset,
  onSelectAsset,
  onOpenNovaOs,
  onOpenTransferir,
  onEditAsset,
  onDeleteAsset,
  onViewHistoricoManutencao,
  onOpenQrCode
}) => {
  // Modo de Exibição: 'CARDS' (Padrão Moderno), 'LISTA' (Tabela de Alta Densidade) ou 'TREE' (Árvore Hierárquica Pai-Filho)
  const [viewMode, setViewMode] = useState<'CARDS' | 'LISTA' | 'TREE'>('CARDS');

  // Filtros de Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterMacroArea, setFilterMacroArea] = useState<string>('ALL');
  const [filterBrand, setFilterBrand] = useState<string>('ALL');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Estado do Modal de QR Code e Plaqueta Patrimonial
  const [qrModalAsset, setQrModalAsset] = useState<AssetRecord | null>(null);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  // Consulta em tempo real de Ordens de Serviço
  const { data: ordensServico } = useFirestoreCollection<OrdemServico>('ordens_servico');

  // Mapeia O.S ativas para saber quais ativos estão sob manutenção
  const activeOsMap = useMemo(() => {
    const map = new Map<string, OrdemServico>();
    (ordensServico || []).forEach(os => {
      const isClosed =
        os.status === 'CONCLUIDA' ||
        os.status === 'CANCELADA' ||
        os.status === 'Concluído' ||
        os.status === 'Cancelado';
      if (isClosed) return;

      if (os.ativoTag) map.set(os.ativoTag.toLowerCase().trim(), os);
      if (os.ativoId) map.set(os.ativoId.toLowerCase().trim(), os);
      if (os.equipamentoTag) map.set(os.equipamentoTag.toLowerCase().trim(), os);
      if (os.equipamento) map.set(os.equipamento.toLowerCase().trim(), os);
    });
    return map;
  }, [ordensServico]);

  // Estado do Modal de Inativação / Baixa / Exclusão de Ativo
  const [assetParaInativar, setAssetParaInativar] = useState<AssetRecord | null>(null);
  const [motivoBaixa, setMotivoBaixa] = useState('');
  const [isSubmittingBaixa, setIsSubmittingBaixa] = useState(false);

  // Verifica se o ativo selecionado possui vínculo com O.S ativas ou histórico de O.S
  const osVinculadasAoAtivo = useMemo(() => {
    if (!assetParaInativar) return [];
    const t = assetParaInativar.tag.toLowerCase().trim();
    const id = assetParaInativar.id ? assetParaInativar.id.toLowerCase().trim() : '';
    const sn = assetParaInativar.serialNumber ? assetParaInativar.serialNumber.toLowerCase().trim() : '';
    return (ordensServico || []).filter(os => {
      const matchTag = os.ativoTag && os.ativoTag.toLowerCase().trim() === t;
      const matchId = os.ativoId && os.ativoId.toLowerCase().trim() === id;
      const matchEquip = os.equipamentoTag && os.equipamentoTag.toLowerCase().trim() === t;
      const matchSn = sn && os.equipamento && os.equipamento.toLowerCase().includes(sn);
      return matchTag || matchId || matchEquip || matchSn;
    });
  }, [assetParaInativar, ordensServico]);

  const temOsEmAndamento = useMemo(() => {
    return osVinculadasAoAtivo.some(os => {
      const s = (os.status || '').toUpperCase();
      return s !== 'CONCLUIDA' && s !== 'CONCLUÍDO' && s !== 'CANCELADA' && s !== 'CANCELADO';
    });
  }, [osVinculadasAoAtivo]);

  const handleConfirmarInativacao = async () => {
    if (!assetParaInativar || !onDeleteAsset) return;
    if (temOsEmAndamento) {
      alert('Não é possível desativar um equipamento com Ordens de Serviço abertas ou em andamento. Conclua ou cancele as O.S pendentes primeiro.');
      return;
    }
    setIsSubmittingBaixa(true);
    try {
      await onDeleteAsset(assetParaInativar.tag);
      setAssetParaInativar(null);
      setMotivoBaixa('');
    } finally {
      setIsSubmittingBaixa(false);
    }
  };

  // Lista dinâmica de marcas existentes nos ativos
  const existingBrands = useMemo(() => {
    const brands = new Set<string>();
    assets.forEach(a => {
      if (a.manufacturer && a.manufacturer.trim()) {
        brands.add(a.manufacturer.trim());
      }
    });
    return Array.from(brands).sort();
  }, [assets]);

  // Estatísticas dos 5 Indicadores
  const stats = useMemo(() => {
    const total = assets.length;
    let active = 0;
    let inMaintenance = 0;
    let stopped = 0;
    let inactive = 0;
    let totalValue = 0;

    assets.forEach(a => {
      if (a.acquisitionValue) totalValue += a.acquisitionValue;

      const hasActiveOs =
        (a.tag && activeOsMap.has(a.tag.toLowerCase().trim())) ||
        (a.id && activeOsMap.has(a.id.toLowerCase().trim()));

      if (a.status === 'DESATIVADO' || a.status === 'BAIXADO' || a.status === 'INATIVO') {
        inactive++;
      } else if (a.status === 'EM_MANUTENCAO' || hasActiveOs) {
        inMaintenance++;
      } else if (a.status === 'PARADO' || a.status === 'SOBRESSALENTE') {
        stopped++;
      } else {
        active++;
      }
    });

    return { total, active, inMaintenance, stopped, inactive, totalValue };
  }, [assets, activeOsMap]);

  // Filtragem Inteligente
  const filteredAssets = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();

    return assets.filter(asset => {
      // 1. Pesquisa textual ampla
      if (term) {
        const matchTag = asset.tag?.toLowerCase().includes(term);
        const matchDesc = asset.description?.toLowerCase().includes(term);
        const matchManuf = asset.manufacturer?.toLowerCase().includes(term);
        const matchModel = asset.model?.toLowerCase().includes(term);
        const matchSerial = asset.serialNumber?.toLowerCase().includes(term);
        const matchRoom = asset.room?.toLowerCase().includes(term);
        const matchSetor = asset.setor?.toLowerCase().includes(term);
        const matchResp = asset.responsavel?.toLowerCase().includes(term);
        const matchTipo = asset.tipo?.toLowerCase().includes(term);

        if (
          !matchTag &&
          !matchDesc &&
          !matchManuf &&
          !matchModel &&
          !matchSerial &&
          !matchRoom &&
          !matchSetor &&
          !matchResp &&
          !matchTipo
        ) {
          return false;
        }
      }

      // 2. Filtro de Status
      if (filterStatus !== 'ALL') {
        const hasActiveOs =
          (asset.tag && activeOsMap.has(asset.tag.toLowerCase().trim())) ||
          (asset.id && activeOsMap.has(asset.id.toLowerCase().trim()));

        if (filterStatus === 'ATIVO') {
          if (asset.status !== 'ATIVO' || hasActiveOs) return false;
        } else if (filterStatus === 'EM_MANUTENCAO') {
          if (asset.status !== 'EM_MANUTENCAO' && !hasActiveOs) return false;
        } else if (filterStatus === 'PARADO') {
          if (asset.status !== 'PARADO' && asset.status !== 'SOBRESSALENTE') return false;
        } else if (filterStatus === 'INATIVO') {
          if (
            asset.status !== 'INATIVO' &&
            asset.status !== 'DESATIVADO' &&
            asset.status !== 'BAIXADO'
          ) {
            return false;
          }
        }
      }

      // 3. Filtro de Categoria
      if (filterCategory !== 'ALL' && asset.category !== filterCategory) {
        return false;
      }

      // 4. Filtro de Macro-Área
      if (filterMacroArea !== 'ALL' && asset.macroArea !== filterMacroArea) {
        return false;
      }

      // 5. Filtro de Marca
      if (
        filterBrand !== 'ALL' &&
        (!asset.manufacturer || asset.manufacturer.trim() !== filterBrand)
      ) {
        return false;
      }

      return true;
    });
  }, [assets, searchTerm, filterStatus, filterCategory, filterMacroArea, filterBrand, activeOsMap]);

  // Paginação Oficial (Até 12 registros por página)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus, filterCategory, filterMacroArea, filterBrand]);

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize));
  const paginatedAssets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAssets.slice(start, start + pageSize);
  }, [filteredAssets, currentPage]);

  // Limpa todos os filtros
  const handleClearFilters = () => {
    setSearchTerm('');
    setFilterStatus('ALL');
    setFilterCategory('ALL');
    setFilterMacroArea('ALL');
    setFilterBrand('ALL');
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    filterStatus !== 'ALL' ||
    filterCategory !== 'ALL' ||
    filterMacroArea !== 'ALL' ||
    filterBrand !== 'ALL';

  const handleCopyTag = (e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(tag);
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 2000);
  };

  const handleOpenQr = (e: React.MouseEvent, asset: AssetRecord) => {
    e.stopPropagation();
    if (onOpenQrCode) {
      onOpenQrCode(asset);
    } else {
      setQrModalAsset(asset);
    }
  };

  // Renderizador do Badge de Status
  const renderStatusBadge = (asset: AssetRecord) => {
    const activeOs =
      (asset.tag && activeOsMap.get(asset.tag.toLowerCase().trim())) ||
      (asset.id && activeOsMap.get(asset.id.toLowerCase().trim()));

    if (activeOs) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
          Em Manutenção (O.S #{activeOs.numeroOs})
        </span>
      );
    }

    switch (asset.status) {
      case 'ATIVO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            Em Operação
          </span>
        );
      case 'EM_MANUTENCAO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            Em Manutenção
          </span>
        );
      case 'PARADO':
      case 'SOBRESSALENTE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30">
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            {asset.status === 'SOBRESSALENTE' ? 'Sobressalente' : 'Parado'}
          </span>
        );
      case 'DESATIVADO':
      case 'BAIXADO':
      case 'INATIVO':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            Baixado / Inativo
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {asset.status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 1. CABEÇALHO EXECUTIVO E BARRA DE CONTROLE */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            Central de Gestão de Ativos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Acompanhe o status operacional, histórico de manutenções e documentação técnica de cada ativo da empresa.
          </p>
        </div>

        {/* Alternância de Modo de Visão e Ações Primárias */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          
          {/* Alternador CARDS / LISTA */}
          <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center">
            <button
              type="button"
              onClick={() => setViewMode('CARDS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'CARDS'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              title="Visualização em Cards Modernos"
            >
              <LayoutGrid size={14} />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LISTA')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'LISTA'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              title="Visualização em Tabela de Alta Densidade"
            >
              <List size={14} />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TREE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'TREE'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              title="Visualização em Árvore Hierárquica SMRP (Unidade > Setor > Equipamento > Subconjuntos)"
            >
              <FolderTree size={14} />
              <span>Árvore</span>
            </button>
          </div>

          {/* Exportações */}
          <button
            type="button"
            onClick={() => exportAssetsToPdf(filteredAssets, 'Relatório de Ativos Patrimoniais')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
            title="Exportar listagem filtrada para PDF com checklist de vistoria"
          >
            <FileText size={15} />
            <span className="hidden sm:inline">PDF</span>
          </button>

          <button
            type="button"
            onClick={() => exportAssetsToCsv(filteredAssets)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
            title="Exportar dados para planilha CSV"
          >
            <FileSpreadsheet size={15} />
            <span className="hidden sm:inline">CSV</span>
          </button>

          {/* Novo Ativo */}
          <button
            type="button"
            onClick={onOpenNewAsset}
            className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-2 shadow-md shadow-amber-500/20 transition cursor-pointer"
          >
            <Plus size={16} />
            <span>Novo Ativo</span>
          </button>
        </div>
      </div>

      {/* 2. INDICADORES PRINCIPAIS (5 CARDS INTERATIVOS DE FILTRO) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        
        {/* TOTAL DE ATIVOS */}
        <button
          type="button"
          onClick={() => setFilterStatus('ALL')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            filterStatus === 'ALL'
              ? 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-500 dark:border-amber-500 ring-2 ring-slate-400/50 dark:ring-amber-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Total de Ativos
            </span>
            <Box size={16} className={filterStatus === 'ALL' ? 'text-amber-500 dark:text-amber-400' : 'text-slate-400'} />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{stats.total}</div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            {stats.totalValue > 0
              ? `Patrimônio: R$ ${(stats.totalValue / 1000).toFixed(0)}k`
              : 'Clique para ver todos'}
          </div>
        </button>

        {/* ATIVOS EM OPERAÇÃO */}
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'ATIVO' ? 'ALL' : 'ATIVO')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            filterStatus === 'ATIVO'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Em Operação
            </span>
            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300">
            {stats.active}
          </div>
          <div className="text-[10px] text-emerald-800/80 dark:text-emerald-400/80 mt-1 font-medium">
            {stats.total > 0 ? `${Math.round((stats.active / stats.total) * 100)}% do parque` : '0%'}
          </div>
        </button>

        {/* EM MANUTENÇÃO */}
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'EM_MANUTENCAO' ? 'ALL' : 'EM_MANUTENCAO')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            filterStatus === 'EM_MANUTENCAO'
              ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 dark:border-amber-500 ring-2 ring-amber-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Em Manutenção
            </span>
            <Wrench size={16} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-300">
            {stats.inMaintenance}
          </div>
          <div className="text-[10px] text-amber-800/80 dark:text-amber-400/80 mt-1 font-medium">
            Intervenções ativas de O.S
          </div>
        </button>

        {/* PARADOS */}
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'PARADO' ? 'ALL' : 'PARADO')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs ${
            filterStatus === 'PARADO'
              ? 'bg-slate-100/90 dark:bg-slate-800/60 border-slate-500 dark:border-slate-400 ring-2 ring-slate-400/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Parados / Reserva
            </span>
            <PauseCircle size={16} className="text-slate-600 dark:text-slate-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-slate-200">
            {stats.stopped}
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 font-medium">
            Sobressalentes e ociosos
          </div>
        </button>

        {/* INATIVOS / BAIXADOS */}
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'INATIVO' ? 'ALL' : 'INATIVO')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer relative overflow-hidden shadow-xs col-span-2 sm:col-span-1 ${
            filterStatus === 'INATIVO'
              ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-500 dark:border-rose-500 ring-2 ring-rose-500/50 shadow-sm'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              Inativos / Baixados
            </span>
            <XCircle size={16} className="text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-700 dark:text-rose-300">
            {stats.inactive}
          </div>
          <div className="text-[10px] text-rose-800/80 dark:text-rose-400/80 mt-1 font-medium">
            Inservíveis ou descartados
          </div>
        </button>
      </div>

      {/* 3. BARRA DE PESQUISA INTELIGENTE E FILTROS */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          
          {/* Input de Busca Global */}
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Pesquisar por Código/TAG, Nome, Marca, Modelo, Série, Local ou Responsável..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Botão de Filtros Avançados */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition cursor-pointer ${
              showAdvancedFilters || hasActiveFilters
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
            }`}
          >
            <Filter size={15} />
            <span>Filtros {hasActiveFilters ? '(Ativos)' : ''}</span>
            <ChevronDown
              size={14}
              className={`transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Limpar Filtros */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Limpar</span>
            </button>
          )}
        </div>

        {/* Painel Expansível de Filtros Avançados */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Status do Ativo
              </label>
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="ALL">Todos os Status</option>
                <option value="ATIVO">Em Operação / Ativo</option>
                <option value="EM_MANUTENCAO">Em Manutenção</option>
                <option value="PARADO">Parado / Sobressalente</option>
                <option value="INATIVO">Inativo / Baixado</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Categoria Técnica
              </label>
              <select
                value={filterCategory}
                onChange={e => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="ALL">Todas as Categorias</option>
                {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => (
                  <option key={catKey} value={catKey}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Macro-Área / Setor
              </label>
              <select
                value={filterMacroArea}
                onChange={e => setFilterMacroArea(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="ALL">Todas as Macro-Áreas</option>
                {Object.entries(MACRO_AREAS_INFO).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Marca / Fabricante
              </label>
              <select
                value={filterBrand}
                onChange={e => setFilterBrand(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-750 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="ALL">Todas as Marcas</option>
                {existingBrands.map(brand => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 4. CONTEÚDO PRINCIPAL: ALTERNÂNCIA CARDS VS LISTA VS ÁRVORE */}
      {filteredAssets.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs py-16 text-center space-y-3">
          <Box size={40} className="mx-auto text-slate-400 dark:text-slate-600" />
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Nenhum ativo patrimonial encontrado
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Nenhum registro corresponde aos filtros e termos de busca aplicados.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition cursor-pointer"
            >
              Limpar Todos os Filtros
            </button>
          )}
        </div>
      ) : viewMode === 'TREE' ? (
        /* ========================================================
         * MODO 0: ÁRVORE HIERÁRQUICA PAI-FILHO (PADRÃO SMRP / FRACTTAL)
         * ======================================================== */
        <AssetHierarchyTreeView
          assets={filteredAssets}
          onSelectAsset={onSelectAsset}
          onOpenNovaOs={onOpenNovaOs}
          onOpenQrCode={asset => {
            if (onOpenQrCode) onOpenQrCode(asset);
            else setQrModalAsset(asset);
          }}
        />
      ) : viewMode === 'CARDS' ? (
        
        /* ========================================================
         * MODO 1: CARDS MODERNOS (GRID VISUAL INDUSTRIAL)
         * ======================================================== */
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              Exibindo <span className="text-amber-500 font-black">{filteredAssets.length}</span> ativos em formato de Cards
            </span>
            <span>Clique no card ou em "Ver Ativo" para acessar o Cockpit 360º</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {paginatedAssets.map(asset => {
              const activeOs =
                (asset.tag && activeOsMap.get(asset.tag.toLowerCase().trim())) ||
                (asset.id && activeOsMap.get(asset.id.toLowerCase().trim()));

              return (
                <div
                  key={asset.id || asset.tag}
                  onClick={() => onSelectAsset(asset)}
                  className={`group relative bg-white dark:bg-slate-900/95 rounded-2xl border p-5 transition-all duration-200 hover:shadow-xl cursor-pointer flex flex-col justify-between ${
                    activeOs
                      ? 'border-amber-500/50 hover:border-amber-500 bg-amber-500/[0.02]'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-amber-500/40 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="space-y-3.5">
                    
                    {/* Topo do Card: TAG Pill + Categoria + Status Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 group-hover:border-amber-500/50 group-hover:text-amber-500 transition">
                          {asset.tag}
                        </span>
                        <button
                          type="button"
                          onClick={e => handleCopyTag(e, asset.tag)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Copiar TAG"
                        >
                          {copiedTag === asset.tag ? (
                            <Check size={13} className="text-emerald-500" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {activeOs && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 animate-pulse" title={`Ordem de Serviço #${activeOs.numeroOs} aberta`}>
                            <Wrench size={10} />
                            <span>O.S #{activeOs.numeroOs}</span>
                          </span>
                        )}
                        {renderStatusBadge(asset)}
                      </div>
                    </div>

                    {/* Denominação / Nome Principal */}
                    <div>
                      <h3 className="font-black text-base text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors leading-snug line-clamp-2">
                        {asset.description}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {asset.manufacturer || 'Fabricante N/A'}
                        </span>
                        {asset.model && (
                          <>
                            <span>•</span>
                            <span className="truncate">{asset.model}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Especificações Rápidas (Chips) */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                        {CATEGORY_LABELS[asset.category] || asset.category}
                      </span>
                      {(asset.voltage || asset.power) && (
                        <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-black flex items-center gap-1 border border-amber-500/25">
                          <Zap size={11} className="text-amber-500" />
                          {[asset.voltage && asset.voltage !== 'N/A' ? asset.voltage : null, asset.power].filter(Boolean).join(' • ')}
                        </span>
                      )}
                      {asset.serialNumber && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px]">
                          S/N: {asset.serialNumber}
                        </span>
                      )}
                    </div>

                    {/* Localização e Responsável */}
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                          <Building2 size={11} />
                          Localização
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {asset.room}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                          <User size={11} />
                          Custodiante
                        </span>
                        <span className="truncate max-w-[180px] font-medium text-slate-700 dark:text-slate-300">
                          {asset.responsavel || 'Gerência Industrial'}
                        </span>
                      </div>
                    </div>

                    {/* Snippet de Manutenção / Alerta de O.S */}
                    {activeOs ? (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Wrench size={14} className="text-amber-500 shrink-0" />
                          <span className="font-bold">O.S #{activeOs.numeroOs} Aberta</span>
                        </div>
                        <span className="text-[10px] font-semibold bg-amber-500/20 px-2 py-0.5 rounded-md">
                          Prioridade {activeOs.prioridade || 'Normal'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
                        <span>Última Manut.: {asset.lastMaintenanceDate || 'Sem O.S'}</span>
                        {(asset.custoTotalManutencaoAcumulado || 0) > 0 && (
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            Custo: R$ {(asset.custoTotalManutencaoAcumulado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </span>
                        )}
                      </div>
                    )}

                  </div>

                  {/* Barra de Ações do Card */}
                  <div
                    className="pt-3 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2"
                    onClick={e => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectAsset(asset)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 dark:hover:bg-amber-500 dark:hover:text-slate-950 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>Ver Ativo</span>
                    </button>

                    {onOpenNovaOs && (
                      <button
                        type="button"
                        onClick={() => onOpenNovaOs(asset.tag)}
                        className="py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-400 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Abrir Ordem de Serviço Imediata"
                      >
                        <Wrench size={14} />
                        <span>+ O.S</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={e => handleOpenQr(e, asset)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer"
                      title="Ver QR Code e Plaqueta de Identificação"
                    >
                      <QrCode size={15} />
                    </button>
                  </div>

                </div>
              );
            })}
          </div>

          {/* Rodapé Oficial de Paginação (Até 12 registros por página) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Mostrando {filteredAssets.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredAssets.length)} de {filteredAssets.length} registros
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold px-2">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <span>Próxima</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      ) : (

        /* ========================================================
         * MODO 2: LISTA / TABELA DE ALTA DENSIDADE (COMPLETA)
         * ======================================================== */
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                Ativos Cadastrados (Modo Tabela)
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                {filteredAssets.length} de {assets.length}
              </span>
            </div>

            <span className="text-slate-400 text-[11px] hidden sm:inline">
              Clique na linha para abrir o Cockpit 360º
            </span>
          </div>

          <div className="capri-table-container capri-table-scroll overflow-x-auto max-h-[640px]">
            <table className="w-full text-center text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-300 dark:border-slate-700 uppercase text-[10px] tracking-wider shadow-sm select-none">
                <tr className="divide-x divide-slate-200 dark:divide-slate-700/60">
                  <th className="p-3.5 text-center">Código / TAG</th>
                  <th className="p-3.5 text-center">Denominação do Ativo</th>
                  <th className="p-3.5 text-center">Categoria</th>
                  <th className="p-3.5 text-center">Marca / Modelo</th>
                  <th className="p-3.5 text-center">Local / Setor</th>
                  <th className="p-3.5 text-center">Custodiante</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-center">Última Manutenção</th>
                  <th className="p-3.5 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-medium">
                {paginatedAssets.map(asset => {
                  const activeOs =
                    activeOsMap.get(asset.tag.toLowerCase().trim()) ||
                    (asset.id ? activeOsMap.get(asset.id.toLowerCase().trim()) : undefined) ||
                    (asset.serialNumber ? activeOsMap.get(asset.serialNumber.toLowerCase().trim()) : undefined);

                  return (
                    <tr
                      key={asset.id || asset.tag}
                      onClick={() => onSelectAsset(asset)}
                      className="divide-x divide-slate-200 dark:divide-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                    >
                      {/* Código TAG */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-mono font-black text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 group-hover:border-amber-500/50 group-hover:text-amber-500 transition">
                            {asset.tag}
                          </span>
                          {activeOs && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1 animate-pulse shrink-0"
                              title={`Ordem de Serviço #${activeOs.numeroOs} em andamento`}
                            >
                              <Wrench size={10} />
                              <span>O.S</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Denominação */}
                      <td className="p-3.5 text-center">
                        <div className="font-bold text-slate-900 dark:text-white group-hover:text-amber-500 transition leading-snug">
                          {asset.description}
                        </div>
                        {asset.serialNumber && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            S/N: {asset.serialNumber}
                          </div>
                        )}
                      </td>

                      {/* Categoria e Elétrica */}
                      <td className="p-3.5 text-center">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 inline-block">
                            {CATEGORY_LABELS[asset.category] || asset.category}
                          </span>
                          {(asset.voltage || asset.power) && (
                            <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center justify-center gap-0.5">
                              <Zap size={10} />
                              <span>{[asset.voltage && asset.voltage !== 'N/A' ? asset.voltage : null, asset.power].filter(Boolean).join(' • ')}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Marca / Modelo */}
                      <td className="p-3.5 text-center text-slate-700 dark:text-slate-300">
                        {asset.manufacturer ? (
                          <div className="flex flex-col items-center justify-center">
                            <strong className="text-slate-900 dark:text-white">{asset.manufacturer}</strong>
                            {asset.model && <span className="text-slate-400 block text-[11px]">{asset.model}</span>}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Localização / Setor */}
                      <td className="p-3.5 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[180px]">
                            {asset.room}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                            {getMacroAreaLabel(asset.macroArea)}
                          </div>
                        </div>
                      </td>

                      {/* Responsável / Custodiante */}
                      <td className="p-3.5 text-center text-slate-700 dark:text-slate-300">
                        <div className="truncate max-w-[140px] mx-auto">
                          {asset.responsavel || '—'}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center">
                          {renderStatusBadge(asset)}
                        </div>
                      </td>

                      {/* Última Manutenção */}
                      <td className="p-3.5 text-center text-slate-600 dark:text-slate-400 text-[11px]">
                        <div>{asset.lastMaintenanceDate || 'Sem registro'}</div>
                        {(asset.custoTotalManutencaoAcumulado || 0) > 0 && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block mt-0.5">
                            R$ {(asset.custoTotalManutencaoAcumulado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </td>

                      {/* Ações Padronizadas (Ver detalhes) */}
                      <td className="p-3.5 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onSelectAsset(asset)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg transition-colors cursor-pointer"
                          title="Ver detalhes e Cockpit 360º"
                        >
                          <Eye size={13} />
                          <span>Ver detalhes</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Rodapé Oficial de Paginação (Até 12 registros por página) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Mostrando {filteredAssets.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredAssets.length)} de {filteredAssets.length} registros
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>
              <span className="font-semibold px-2">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 font-medium"
              >
                <span>Próxima</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE QR CODE E PLAQUETA PATRIMONIAL */}
      <EtiquetaQrModal
        asset={qrModalAsset}
        isOpen={!!qrModalAsset}
        onClose={() => setQrModalAsset(null)}
      />

      {/* MODAL HOMOLOGADO DE CONFIRMAÇÃO DE INATIVAÇÃO DE ATIVO */}
      {assetParaInativar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Confirmar Inativação do Ativo
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Módulo de Registro e Inventário Patrimonial
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Código TAG:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{assetParaInativar.tag}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Denominação:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right max-w-[280px] truncate">{assetParaInativar.description}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Setor / Local:</span>
                <span className="text-slate-700 dark:text-slate-300">{assetParaInativar.room}</span>
              </div>
            </div>

            {/* Aviso de O.S em andamento se houver */}
            {(() => {
              const activeOs =
                activeOsMap.get(assetParaInativar.tag.toLowerCase().trim()) ||
                (assetParaInativar.id ? activeOsMap.get(assetParaInativar.id.toLowerCase().trim()) : undefined) ||
                (assetParaInativar.serialNumber ? activeOsMap.get(assetParaInativar.serialNumber.toLowerCase().trim()) : undefined);

              if (activeOs) {
                return (
                  <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
                    <Wrench size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <strong className="block font-bold">Atenção: Ordem de Serviço Aberta</strong>
                      Este ativo possui a O.S <strong>#{activeOs.numeroOs}</strong> vinculada em status {activeOs.status}. Recomenda-se concluir ou cancelar a O.S antes de inativar o registro.
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              O ativo será marcado como inativo e transferido para a aba de <strong>Descomissionamento e Baixas</strong>, preservando seu histórico patrimonial e rastreabilidade técnica.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAssetParaInativar(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteAsset) {
                    onDeleteAsset(assetParaInativar.tag);
                  }
                  setAssetParaInativar(null);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition shadow-sm cursor-pointer"
              >
                Confirmar Inativação
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

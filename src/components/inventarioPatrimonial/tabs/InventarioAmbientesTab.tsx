// src/components/inventarioPatrimonial/tabs/InventarioAmbientesTab.tsx
// Mapeamento de Setores e Localizações da Planta Industrial - Totalmente Dinâmico e Reativo

import React, { useState, useMemo } from 'react';
import {
  Building2,
  Layers,
  ChevronRight,
  Plus,
  Zap,
  Search,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  Wrench,
  Eye,
  MapPin,
  Box,
  LayoutGrid,
  List,
  User,
  Power,
  RotateCcw,
  Settings,
  FolderPlus,
  Tag,
  Trash2
} from 'lucide-react';
import { AssetRecord, MacroArea, AssetCategory, SetorPatrimonial } from '../types';
import { MACRO_AREAS_INFO, DEFAULT_SETORES_PATRIMONIAIS, getSectorIcon } from '../mockData';
import { getMacroAreaLabel } from '../utils';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OrdemServico } from '../../ordensServico/types';
import { EtiquetaQrModal } from '../components/EtiquetaQrModal';
import { GerenciarSetoresModal } from '../components/GerenciarSetoresModal';

interface InventarioAmbientesTabProps {
  assets: AssetRecord[];
  setores?: SetorPatrimonial[];
  onSaveSetor?: (setor: SetorPatrimonial) => Promise<void>;
  onDeleteSetor?: (setorId: string) => Promise<void>;
  onOpenNewModalWithRoom?: (macro: MacroArea, roomName: string, category?: AssetCategory, parentEquipmentTag?: string) => void;
  onEditAsset?: (asset: AssetRecord) => void;
  onViewFicha: (asset: AssetRecord) => void;
  onViewHistoricoManutencao?: (asset: AssetRecord) => void;
  onOpenNovaOs?: (ativoTag: string) => void;
  onOpenQrCode?: (asset: AssetRecord) => void;
}

export const InventarioAmbientesTab: React.FC<InventarioAmbientesTabProps> = ({
  assets,
  setores = DEFAULT_SETORES_PATRIMONIAIS,
  onSaveSetor,
  onDeleteSetor,
  onOpenNewModalWithRoom,
  onEditAsset,
  onViewFicha,
  onViewHistoricoManutencao,
  onOpenNovaOs,
  onOpenQrCode
}) => {
  // Lista de setores garantida (customizados do Firestore ou default)
  const effectiveSetores = useMemo(() => {
    return setores || [];
  }, [setores]);

  // Encontra o primeiro setor que tenha ativos ou o primeiro da lista
  const defaultSectorId = useMemo(() => {
    const found = effectiveSetores.find(s =>
      assets.some(a => a.macroArea === s.id || a.macroArea === s.codigo || a.setor === s.nome)
    );
    return found ? found.id : (effectiveSetores[0]?.id || 'REBENEFICIO');
  }, [assets, effectiveSetores]);

  const [selectedSectorId, setSelectedSectorId] = useState<string>(defaultSectorId);
  const [selectedRoom, setSelectedRoom] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [viewMode, setViewMode] = useState<'CARDS' | 'LISTA'>('CARDS');
  const [qrModalAsset, setQrModalAsset] = useState<AssetRecord | null>(null);

  // Estados do Modal de Gestão de Setores
  const [isGerenciarModalOpen, setIsGerenciarModalOpen] = useState(false);
  const [gerenciarModalSectorId, setGerenciarModalSectorId] = useState<string | undefined>(undefined);
  const [gerenciarModalMode, setGerenciarModalMode] = useState<'EDIT' | 'MANAGE' | 'CREATE'>('MANAGE');
  const [isQuickAddingRoom, setIsQuickAddingRoom] = useState(false);
  const [quickRoomInput, setQuickRoomInput] = useState('');

  // Vínculo em tempo real com Ordens de Serviço ativas
  const { data: ordensServico } = useFirestoreCollection<OrdemServico>('ordens_servico');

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

  // Setor ativo selecionado
  const activeSector = useMemo(() => {
    return effectiveSetores.find(s => s.id === selectedSectorId) || effectiveSetores[0] || null;
  }, [effectiveSetores, selectedSectorId]);

  // Estatísticas e salas de cada setor dinamicamente
  const sectorAnalysis = useMemo(() => {
    const analysis: Record<string, {
      total: number;
      active: number;
      maintenance: number;
      totalCv: number;
      distinctRooms: string[];
    }> = {};

    effectiveSetores.forEach(setor => {
      const sectorAssets = assets.filter(
        a => a.macroArea === setor.id || a.macroArea === setor.codigo || a.setor === setor.nome
      );

      let active = 0;
      let maintenance = 0;
      let totalCv = 0;
      const roomsSet = new Set<string>(setor.ambientes || []);

      sectorAssets.forEach(a => {
        const hasOs =
          (a.tag && activeOsMap.has(a.tag.toLowerCase().trim())) ||
          (a.id && activeOsMap.has(a.id.toLowerCase().trim()));

        if (a.status === 'EM_MANUTENCAO' || hasOs) {
          maintenance++;
        } else if (a.status === 'ATIVO') {
          active++;
        }

        if (a.room && a.room.trim()) {
          roomsSet.add(a.room.trim());
        }

        if (a.power) {
          const matchCV = a.power.match(/([0-9.,]+)\s*CV/i);
          if (matchCV) totalCv += parseFloat(matchCV[1].replace(',', '.'));
        }
      });

      analysis[setor.id] = {
        total: sectorAssets.length,
        active,
        maintenance,
        totalCv: Math.round(totalCv),
        distinctRooms: Array.from(roomsSet).filter(Boolean).sort()
      };
    });

    return analysis;
  }, [assets, effectiveSetores, activeOsMap]);

  // Lista de salas disponíveis para o setor selecionado
  const availableRoomsInSector = useMemo(() => {
    if (!activeSector) return [];
    return sectorAnalysis[activeSector.id]?.distinctRooms || activeSector.ambientes || [];
  }, [sectorAnalysis, activeSector]);

  // Ativos filtrados pelo setor, ambiente e termo de pesquisa
  const filteredAssets = useMemo(() => {
    if (!activeSector) return [];
    const term = searchTerm.toLowerCase().trim();

    return assets.filter(a => {
      // 1. Setor
      const belongsToSector =
        a.macroArea === activeSector.id ||
        a.macroArea === activeSector.codigo ||
        a.setor === activeSector.nome;

      if (!belongsToSector) return false;

      // 2. Ambiente/Sala
      if (selectedRoom !== 'ALL') {
        const roomName = (a.room || '').toLowerCase().trim();
        const targetRoom = selectedRoom.toLowerCase().trim();
        if (roomName !== targetRoom && !roomName.includes(targetRoom) && !targetRoom.includes(roomName)) {
          return false;
        }
      }

      // 3. Busca textual
      if (term) {
        const matchTag = a.tag?.toLowerCase().includes(term);
        const matchDesc = a.description?.toLowerCase().includes(term);
        const matchManuf = a.manufacturer?.toLowerCase().includes(term);
        const matchModel = a.model?.toLowerCase().includes(term);
        const matchRoom = a.room?.toLowerCase().includes(term);
        const matchResp = a.responsavel?.toLowerCase().includes(term);
        if (!matchTag && !matchDesc && !matchManuf && !matchModel && !matchRoom && !matchResp) {
          return false;
        }
      }

      return true;
    });
  }, [assets, activeSector, selectedRoom, searchTerm]);

  // Resumo do setor/sala atual selecionado
  const currentAreaStats = useMemo(() => {
    const sectorInfo = activeSector ? sectorAnalysis[activeSector.id] : null;
    let total = filteredAssets.length;
    let active = 0;
    let maintenance = 0;
    let powerCv = 0;

    filteredAssets.forEach(a => {
      const hasOs =
        (a.tag && activeOsMap.has(a.tag.toLowerCase().trim())) ||
        (a.id && activeOsMap.has(a.id.toLowerCase().trim()));

      if (a.status === 'EM_MANUTENCAO' || hasOs) maintenance++;
      else if (a.status === 'ATIVO') active++;

      if (a.power) {
        const matchCV = a.power.match(/([0-9.,]+)\s*CV/i);
        if (matchCV) powerCv += parseFloat(matchCV[1].replace(',', '.'));
      }
    });

    return {
      total,
      active,
      maintenance,
      powerCv: Math.round(powerCv),
      sectorTotal: sectorInfo?.total || 0
    };
  }, [filteredAssets, activeSector, sectorAnalysis, activeOsMap]);

  const handleSelectSector = (sectorId: string) => {
    setSelectedSectorId(sectorId);
    setSelectedRoom('ALL');
    setSearchTerm('');
  };

  // Adição rápida de sala no setor atual
  const handleQuickAddRoom = async () => {
    const trimmed = quickRoomInput.trim();
    if (!trimmed || !activeSector || !onSaveSetor) return;

    const currentRooms = activeSector.ambientes || [];
    if (currentRooms.includes(trimmed)) {
      setSelectedRoom(trimmed);
      setQuickRoomInput('');
      setIsQuickAddingRoom(false);
      return;
    }

    const updatedSetor: SetorPatrimonial = {
      ...activeSector,
      ambientes: [...currentRooms, trimmed],
      atualizadoEm: new Date().toISOString()
    };

    await onSaveSetor(updatedSetor);
    setSelectedRoom(trimmed);
    setQuickRoomInput('');
    setIsQuickAddingRoom(false);
  };

  // Ações de Gestão de Setor
  const handleEditActiveSector = () => {
    if (!activeSector) return;
    setGerenciarModalSectorId(activeSector.id);
    setGerenciarModalMode('EDIT');
    setIsGerenciarModalOpen(true);
  };

  const handleOpenCreateSector = () => {
    setGerenciarModalSectorId(undefined);
    setGerenciarModalMode('CREATE');
    setIsGerenciarModalOpen(true);
  };

  const handleOpenManageSectors = () => {
    setGerenciarModalSectorId(activeSector?.id);
    setGerenciarModalMode('MANAGE');
    setIsGerenciarModalOpen(true);
  };

  const handleDeleteActiveSector = async () => {
    if (!activeSector || !onDeleteSetor) return;
    const assetsInSetor = assets.filter(
      a => a.macroArea === activeSector.id || a.macroArea === activeSector.codigo || a.setor === activeSector.nome
    );
    if (assetsInSetor.length > 0) {
      const proceed = confirm(
        `Atenção: Existem ${assetsInSetor.length} ativo(s) alocados no setor "${activeSector.nome}".\n\nDeseja realmente excluir este setor da planta industrial?`
      );
      if (!proceed) return;
    } else {
      if (!confirm(`Deseja realmente excluir o setor "${activeSector.nome}"?`)) return;
    }

    try {
      await onDeleteSetor(activeSector.id);
      const remaining = effectiveSetores.filter(s => s.id !== activeSector.id);
      if (remaining.length > 0) {
        setSelectedSectorId(remaining[0].id);
      }
    } catch (err) {
      console.error('Erro ao excluir setor:', err);
      alert('Ocorreu um erro ao excluir o setor.');
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 1. BARRA SUPERIOR: SUBTÍTULO LIMPO, GERENCIAMENTO E AÇÕES */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium max-w-xl">
            Navegue pelos setores da fábrica, consulte cadastros de equipamentos por linha e localize rapidamente qualquer ativo.
          </p>
        </div>

        {/* Botões de Ação: Novo Setor + Gerenciar Setores + Alternador Cards/Lista + Adicionar Ativo */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          
          {/* Botão de Criação Rápida de Novo Setor */}
          <button
            type="button"
            onClick={handleOpenCreateSector}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Cadastrar um novo setor na fábrica"
          >
            <FolderPlus size={15} />
            <span>+ Novo Setor</span>
          </button>

          {/* Botão de Gerenciamento de Setores e Ambientes */}
          <button
            type="button"
            onClick={handleOpenManageSectors}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/30 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            title="Cadastrar, editar ou excluir setores e salas"
          >
            <Settings size={15} className="text-amber-500" />
            <span>Gerenciar Setores</span>
          </button>

          {/* Alternador de visualização */}
          <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center">
            <button
              type="button"
              onClick={() => setViewMode('CARDS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'CARDS'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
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
            >
              <List size={14} />
              <span>Lista</span>
            </button>
          </div>

          {onOpenNewModalWithRoom && (
            <button
              type="button"
              onClick={() => onOpenNewModalWithRoom(
                activeSector?.id as MacroArea,
                selectedRoom === 'ALL' ? '' : selectedRoom
              )}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Plus size={16} />
              <span>+ Adicionar Ativo</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. LAYOUT EM 2 COLUNAS: ÁRVORE DE SETORES (ESQUERDA) + PAINEL DE ATIVOS (DIREITA) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* COLUNA ESQUERDA: SETORES DA PLANTA (4 COLUNAS) */}
        <div className="lg:col-span-4 space-y-4">
          
          {/* Busca rápida */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Filtrar por nome, TAG ou ambiente..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-8 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-xs font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Lista de Setores */}
          <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 shadow-xs">
            <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
              <span>Setores da Empresa ({effectiveSetores.length})</span>
              <button
                type="button"
                onClick={() => setIsGerenciarModalOpen(true)}
                className="text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 font-bold lowercase"
              >
                <Plus size={12} /> novo
              </button>
            </div>

            <div className="space-y-1.5 max-h-[580px] overflow-y-auto pr-1">
              {effectiveSetores.map(setor => {
                const isSelected = selectedSectorId === setor.id;
                const stats = sectorAnalysis[setor.id] || { total: 0, active: 0, maintenance: 0, totalCv: 0 };

                return (
                  <button
                    key={setor.id}
                    type="button"
                    onClick={() => handleSelectSector(setor.id)}
                    className={`w-full text-left p-3 rounded-xl transition-all duration-150 flex items-center justify-between cursor-pointer border ${
                      isSelected
                        ? 'bg-amber-500/15 dark:bg-amber-500/20 text-slate-900 dark:text-white border-amber-500 shadow-xs ring-1 ring-amber-500/40'
                        : 'bg-white/90 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-1.5 rounded-lg shrink-0 flex items-center justify-center transition ${
                          isSelected
                            ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}>
                          {getSectorIcon(setor, 15)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${stats.maintenance > 0 ? 'bg-amber-500 animate-pulse' : stats.total > 0 ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}></span>
                            <span className={`text-xs font-bold truncate block ${isSelected ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-slate-900 dark:text-slate-100'}`}>
                              {setor.nome}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                            <span>{stats.total} {stats.total === 1 ? 'ativo' : 'ativos'}</span>
                            {stats.maintenance > 0 && (
                              <span className="text-amber-500 dark:text-amber-400 font-bold">• {stats.maintenance} em O.S</span>
                            )}
                            {stats.totalCv > 0 && (
                              <span>• {stats.totalCv} CV</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                          : stats.total > 0
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          : 'bg-transparent text-slate-400'
                      }`}>
                        {stats.total}
                      </span>
                      <ChevronRight size={14} className={isSelected ? 'text-amber-500' : 'text-slate-400'} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: DETALHE DO SETOR + AMBIENTES + GRID DE ATIVOS (8 COLUNAS) */}
        <div className="lg:col-span-8 space-y-5">
          
          {/* Header do Setor Ativo & Indicadores Rápidos */}
          {activeSector && (
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0 shadow-xs">
                    {getSectorIcon(activeSector, 24)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-black bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950">
                        {activeSector.codigo || 'SET'}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {activeSector.unidade || 'Matriz Capricornio'}
                      </span>
                    </div>
                    <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
                      {activeSector.nome}
                    </h4>
                    {activeSector.descricao && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {activeSector.descricao}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onOpenNewModalWithRoom && (
                    <button
                      type="button"
                      onClick={() => onOpenNewModalWithRoom(
                        activeSector?.id as MacroArea,
                        selectedRoom === 'ALL' ? '' : selectedRoom
                      )}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                      title={`Cadastrar novo ativo físico no setor ${activeSector.nome}`}
                    >
                      <Plus size={14} />
                      <span>+ Ativo neste Setor</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleEditActiveSector}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    title="Editar configurações, nome e salas deste setor"
                  >
                    <Settings size={13} className="text-amber-500" />
                    <span>Editar Setor</span>
                  </button>

                  {onDeleteSetor && (
                    <button
                      type="button"
                      onClick={handleDeleteActiveSector}
                      className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      title="Excluir este setor da estrutura da fábrica"
                    >
                      <Trash2 size={13} />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 4 KPIs do Setor Selecionado */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Total de Ativos</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white block mt-0.5">
                    {currentAreaStats.total}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {selectedRoom === 'ALL' ? 'no setor inteiro' : 'na sala selecionada'}
                  </span>
                </div>

                <div className="bg-emerald-50/60 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-200/60 dark:border-emerald-900/30">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block">Operando</span>
                  <span className="text-xl font-black text-emerald-700 dark:text-emerald-400 block mt-0.5">
                    {currentAreaStats.active}
                  </span>
                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-500">
                    100% disponíveis
                  </span>
                </div>

                <div className="bg-amber-50/60 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-200/60 dark:border-amber-900/30">
                  <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400 block">Em O.S Aberta</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xl font-black text-amber-700 dark:text-amber-400">
                      {currentAreaStats.maintenance}
                    </span>
                    {currentAreaStats.maintenance > 0 && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                    )}
                  </div>
                  <span className="text-[10px] text-amber-600/80 dark:text-amber-500">
                    sob manutenção
                  </span>
                </div>

                <div className="bg-blue-50/60 dark:bg-blue-950/20 p-3 rounded-xl border border-blue-200/60 dark:border-blue-900/30">
                  <span className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-400 block">Potência Instalada</span>
                  <span className="text-xl font-black text-blue-700 dark:text-blue-400 block mt-0.5">
                    {currentAreaStats.powerCv} <span className="text-xs font-bold">CV</span>
                  </span>
                  <span className="text-[10px] text-blue-600/80 dark:text-blue-500">
                    ~{Math.round(currentAreaStats.powerCv * 0.7355)} kW total
                  </span>
                </div>
              </div>

              {/* Pílulas de Ambientes Físicos / Salas */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin size={14} className="text-amber-500" />
                    Filtrar por Sala / Ambiente Físico ({availableRoomsInSector.length}):
                  </span>
                  
                  {/* Botão de Adicionar Sala Rápida */}
                  {!isQuickAddingRoom ? (
                    <button
                      type="button"
                      onClick={() => setIsQuickAddingRoom(true)}
                      className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Nova Sala neste Setor
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Nome da sala..."
                        value={quickRoomInput}
                        onChange={e => setQuickRoomInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleQuickAddRoom()}
                        className="px-2 py-0.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddRoom}
                        className="px-2 py-0.5 bg-amber-500 text-slate-950 rounded text-xs font-bold"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsQuickAddingRoom(false)}
                        className="text-xs text-slate-400 hover:text-slate-600"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRoom('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      selectedRoom === 'ALL'
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm font-black'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                    }`}
                  >
                    Todas as Áreas do Setor ({currentAreaStats.sectorTotal})
                  </button>

                  {availableRoomsInSector.map(roomName => {
                    const isRoomSelected = selectedRoom === roomName;
                    const countInRoom = assets.filter(
                      a => (a.macroArea === activeSector.id || a.macroArea === activeSector.codigo || a.setor === activeSector.nome) &&
                           a.room === roomName
                    ).length;

                    return (
                      <button
                        key={roomName}
                        type="button"
                        onClick={() => setSelectedRoom(roomName)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                          isRoomSelected
                            ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm font-black'
                            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                        }`}
                      >
                        <span>{roomName}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                          isRoomSelected
                            ? 'bg-slate-950 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                        }`}>
                          {countInRoom}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* LISTAGEM DOS ATIVOS DO SETOR (CARDS OU TABELA) */}
          {filteredAssets.length === 0 ? (
            <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
              <Box size={44} className="mx-auto text-slate-300 dark:text-slate-700" />
              <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                Nenhum ativo encontrado neste ambiente
              </h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {searchTerm
                  ? `Nenhum equipamento coincide com o termo "${searchTerm}". Tente limpar a busca.`
                  : `O ambiente "${selectedRoom === 'ALL' ? activeSector?.nome : selectedRoom}" ainda não possui ativos catalogados.`}
              </p>
              {onOpenNewModalWithRoom && activeSector && (
                <button
                  type="button"
                  onClick={() => onOpenNewModalWithRoom(
                    activeSector.id as MacroArea,
                    selectedRoom === 'ALL' ? '' : selectedRoom
                  )}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Plus size={16} /> Cadastrar Ativo nesta Área
                </button>
              )}
            </div>
          ) : viewMode === 'CARDS' ? (
            /* VISUALIZAÇÃO EM CARDS */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAssets.map(asset => {
                const hasActiveOs =
                  (asset.tag && activeOsMap.has(asset.tag.toLowerCase().trim())) ||
                  (asset.id && activeOsMap.has(asset.id.toLowerCase().trim()));
                const activeOs =
                  (asset.tag && activeOsMap.get(asset.tag.toLowerCase().trim())) ||
                  (asset.id && activeOsMap.get(asset.id.toLowerCase().trim()));

                return (
                  <div
                    key={asset.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-amber-500/40 transition-all space-y-3 flex flex-col justify-between"
                  >
                    {/* Linha 1: TAG + Status Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-black font-mono tracking-wider bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow-2xs">
                          {asset.tag}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">
                          {asset.category.replace(/_/g, ' ')}
                        </span>
                      </div>

                      {/* Status Operacional */}
                      {hasActiveOs ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                          <AlertTriangle size={10} /> Em Manutenção
                        </span>
                      ) : asset.status === 'ATIVO' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 size={10} /> Operando
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {asset.status}
                        </span>
                      )}
                    </div>

                    {/* Linha 2: Descrição / Nome */}
                    <div>
                      <h5 className="text-sm font-black text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {asset.description}
                      </h5>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <span>{asset.manufacturer || 'Fabricante não informado'}</span>
                        {asset.model && <span>• {asset.model}</span>}
                      </div>
                    </div>

                    {/* Linha 3: Especificações Elétricas & Localização */}
                    <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-400 block text-[9px] uppercase font-bold">Localização</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {asset.room || 'Geral'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[9px] uppercase font-bold">Potência / Tensão</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {asset.power || '—'} • {asset.voltage || 'N/A'}
                        </span>
                      </div>
                    </div>

                    {/* Vínculo de Equipamento Pai (caso seja motor ou subativo) */}
                    {asset.parentEquipment && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
                        <span>🔗 Subativo acoplado a:</span>
                        <span className="font-mono font-black">{asset.parentEquipment}</span>
                      </div>
                    )}

                    {/* Subativos / Motores vinculados a este equipamento principal */}
                    {(() => {
                      const childAssets = assets.filter(
                        a => a.parentEquipment && a.parentEquipment.toLowerCase().trim() === asset.tag.toLowerCase().trim()
                      );
                      if (childAssets.length === 0) return null;
                      return (
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Zap size={11} className="text-amber-500" />
                            Motores & Subativos Acoplados ({childAssets.length}):
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {childAssets.map(sub => (
                              <span
                                key={sub.id}
                                className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 font-mono font-bold border border-amber-500/20"
                                title={`${sub.tag} - ${sub.description} (${sub.power || ''})`}
                              >
                                {sub.tag} {sub.power ? `(${sub.power})` : ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Alerta de O.S Ativa se houver */}
                    {hasActiveOs && activeOs && (
                      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between">
                        <span className="truncate font-semibold">
                          O.S #{activeOs.numeroOs || activeOs.id}: {activeOs.descricao || 'Intervenção'}
                        </span>
                        <span className="font-mono text-[10px] shrink-0">{activeOs.prioridade}</span>
                      </div>
                    )}

                    {/* Linha 4: Ações Rápidas */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewFicha(asset)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>Ver Ficha 360º</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {onOpenNewModalWithRoom && (
                          <button
                            type="button"
                            onClick={() => onOpenNewModalWithRoom(
                              asset.macroArea,
                              asset.room || '',
                              'MOTOR_MAQUINA',
                              asset.tag
                            )}
                            className="px-2 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="Cadastrar Motor / Subativo vinculado a esta máquina"
                          >
                            <Plus size={13} />
                            <span className="text-[10px] font-black hidden sm:inline">+ Motor</span>
                          </button>
                        )}
                        {onOpenNovaOs && (
                          <button
                            type="button"
                            onClick={() => onOpenNovaOs(asset.tag)}
                            className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                            title="Abrir Nova Ordem de Serviço"
                          >
                            <Wrench size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setQrModalAsset(asset)}
                          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-600 text-white dark:text-slate-950 text-xs font-bold transition shadow-xs cursor-pointer"
                          title="Gerar Plaqueta e QR Code"
                        >
                          <QrCode size={14} />
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            /* VISUALIZAÇÃO EM TABELA (LISTA) */
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">TAG</th>
                      <th className="py-3 px-4">Denominação / Equipamento</th>
                      <th className="py-3 px-4">Sala / Ambiente</th>
                      <th className="py-3 px-4">Fabricante / Modelo</th>
                      <th className="py-3 px-4">Potência</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredAssets.map(asset => {
                      const hasActiveOs =
                        (asset.tag && activeOsMap.has(asset.tag.toLowerCase().trim())) ||
                        (asset.id && activeOsMap.has(asset.id.toLowerCase().trim()));

                      return (
                        <tr
                          key={asset.id}
                          className="hover:bg-amber-50/30 dark:hover:bg-amber-500/5 transition"
                        >
                          <td className="py-3 px-4 font-mono font-black text-slate-900 dark:text-amber-400">
                            {asset.tag}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200 max-w-xs truncate">
                            {asset.description}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 truncate">
                            {asset.room || 'Geral'}
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400 truncate">
                            {asset.manufacturer || '—'} {asset.model ? `• ${asset.model}` : ''}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                            {asset.power || '—'}
                          </td>
                          <td className="py-3 px-4">
                            {hasActiveOs ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                Em O.S
                              </span>
                            ) : asset.status === 'ATIVO' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                                Operando
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-500">
                                {asset.status}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {onOpenNewModalWithRoom && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNewModalWithRoom(
                                    asset.macroArea,
                                    asset.room || '',
                                    'MOTOR_MAQUINA',
                                    asset.tag
                                  )}
                                  className="p-1 rounded-md text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 font-bold text-xs"
                                  title="Adicionar Motor / Subativo para esta máquina"
                                >
                                  <Plus size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onViewFicha(asset)}
                                className="p-1 rounded-md text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Ficha do Ativo"
                              >
                                <Eye size={14} />
                              </button>
                              {onOpenNovaOs && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNovaOs(asset.tag)}
                                  className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                  title="Nova O.S"
                                >
                                  <Wrench size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setQrModalAsset(asset)}
                                className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                title="QR Code"
                              >
                                <QrCode size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* MODAL DE GESTÃO DE SETORES E AMBIENTES */}
      {onSaveSetor && onDeleteSetor && (
        <GerenciarSetoresModal
          isOpen={isGerenciarModalOpen}
          onClose={() => setIsGerenciarModalOpen(false)}
          setores={effectiveSetores}
          assets={assets}
          onSaveSetor={onSaveSetor}
          onDeleteSetor={onDeleteSetor}
          initialSetorId={gerenciarModalSectorId}
          initialMode={gerenciarModalMode}
        />
      )}

      {/* MODAL DE QR CODE E PLAQUETA INDIVIDUAL */}
      <EtiquetaQrModal
        asset={qrModalAsset}
        isOpen={!!qrModalAsset}
        onClose={() => setQrModalAsset(null)}
      />

    </div>
  );
};

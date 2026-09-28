// src/components/inventarioPatrimonial/components/AssetHierarchyTreeView.tsx
// Árvore Hierárquica de Ativos (Pai-Filho) - Estrutura Padrão SMRP / ISO 55000 / Fracttal One

import React, { useState, useMemo } from 'react';
import {
  ChevronRight,
  ChevronDown,
  FolderTree,
  Building2,
  Layers,
  MapPin,
  Wrench,
  QrCode,
  Eye,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  PauseCircle,
  Box,
  Cpu,
  Search,
  Maximize2,
  Minimize2,
  Zap,
  Info
} from 'lucide-react';
import { AssetRecord, AssetStatus } from '../types';

interface AssetHierarchyTreeViewProps {
  assets: AssetRecord[];
  onSelectAsset: (asset: AssetRecord) => void;
  onOpenNovaOs?: (ativoTag: string) => void;
  onOpenQrCode?: (asset: AssetRecord) => void;
}

interface TreeNodeAsset {
  asset: AssetRecord;
  children: TreeNodeAsset[];
}

interface TreeNodeRoom {
  roomName: string;
  parentAssets: TreeNodeAsset[];
}

interface TreeNodeSector {
  sectorName: string;
  rooms: TreeNodeRoom[];
  totalAssetsCount: number;
}

interface TreeNodeUnit {
  unitName: string;
  sectors: TreeNodeSector[];
  totalAssetsCount: number;
}

export const AssetHierarchyTreeView: React.FC<AssetHierarchyTreeViewProps> = ({
  assets,
  onSelectAsset,
  onOpenNovaOs,
  onOpenQrCode
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

  // Construção da Árvore Hierárquica Multi-Nível
  const hierarchyTree = useMemo(() => {
    // 1. Filtragem por busca
    const term = searchTerm.trim().toLowerCase();
    const filteredAssets = term.length > 0
      ? assets.filter(a => 
          (a.tag || '').toLowerCase().includes(term) ||
          (a.description || '').toLowerCase().includes(term) ||
          (a.manufacturer || '').toLowerCase().includes(term) ||
          (a.room || '').toLowerCase().includes(term) ||
          (a.setor || '').toLowerCase().includes(term) ||
          (a.parentEquipment || '').toLowerCase().includes(term)
        )
      : assets;

    // Mapa de filhos por tag/id de equipamento pai
    const childrenMap = new Map<string, AssetRecord[]>();
    const parentAssetsList: AssetRecord[] = [];
    const allTags = new Set(assets.map(a => (a.tag || '').trim().toUpperCase()));

    filteredAssets.forEach(a => {
      const parentTag = (a.parentEquipment || '').trim().toUpperCase();
      if (parentTag && allTags.has(parentTag)) {
        if (!childrenMap.has(parentTag)) {
          childrenMap.set(parentTag, []);
        }
        childrenMap.get(parentTag)!.push(a);
      } else {
        parentAssetsList.push(a);
      }
    });

    // Função recursiva para montar nó do ativo e seus filhos
    const buildAssetNode = (asset: AssetRecord): TreeNodeAsset => {
      const tagUpper = (asset.tag || '').trim().toUpperCase();
      const directChildren = childrenMap.get(tagUpper) || [];
      return {
        asset,
        children: directChildren.map(child => buildAssetNode(child))
      };
    };

    // Agrupamento: Unidade -> Setor -> Sala -> Ativos Pais
    const unitsMap = new Map<string, Map<string, Map<string, TreeNodeAsset[]>>>();

    parentAssetsList.forEach(asset => {
      const unit = asset.unidade || 'Unidade Principal (Matriz)';
      const sector = asset.setor || asset.macroArea || 'Setor Operacional Geral';
      const room = asset.room || 'Ambiente Geral';

      if (!unitsMap.has(unit)) unitsMap.set(unit, new Map());
      const sectorsMap = unitsMap.get(unit)!;

      if (!sectorsMap.has(sector)) sectorsMap.set(sector, new Map());
      const roomsMap = sectorsMap.get(sector)!;

      if (!roomsMap.has(room)) roomsMap.set(room, []);
      roomsMap.get(room)!.push(buildAssetNode(asset));
    });

    // Converte para estrutura final tipada
    const tree: TreeNodeUnit[] = [];

    unitsMap.forEach((sectorsMap, unitName) => {
      const sectors: TreeNodeSector[] = [];
      let unitTotal = 0;

      sectorsMap.forEach((roomsMap, sectorName) => {
        const rooms: TreeNodeRoom[] = [];
        let sectorTotal = 0;

        roomsMap.forEach((parentAssets, roomName) => {
          rooms.push({ roomName, parentAssets });
          // Conta nós recursivos
          const countTree = (nodes: TreeNodeAsset[]): number => {
            return nodes.reduce((acc, n) => acc + 1 + countTree(n.children), 0);
          };
          sectorTotal += countTree(parentAssets);
        });

        sectors.push({ sectorName, rooms, totalAssetsCount: sectorTotal });
        unitTotal += sectorTotal;
      });

      tree.push({ unitName, sectors, totalAssetsCount: unitTotal });
    });

    return tree;
  }, [assets, searchTerm]);

  // Contadores globais da árvore
  const treeStats = useMemo(() => {
    let paisCount = 0;
    let filhosCount = 0;
    assets.forEach(a => {
      if (a.parentEquipment) {
        filhosCount++;
      } else {
        paisCount++;
      }
    });
    return {
      total: assets.length,
      paisCount,
      filhosCount
    };
  }, [assets]);

  const toggleNode = (nodeId: string) => {
    setExpandedNodes(prev => ({
      ...prev,
      [nodeId]: !prev[nodeId]
    }));
  };

  const handleExpandAll = () => {
    const all: Record<string, boolean> = {};
    hierarchyTree.forEach(u => {
      all[`unit-${u.unitName}`] = true;
      u.sectors.forEach(s => {
        all[`sec-${u.unitName}-${s.sectorName}`] = true;
        s.rooms.forEach(r => {
          all[`room-${s.sectorName}-${r.roomName}`] = true;
          const expandAsset = (node: TreeNodeAsset) => {
            all[`asset-${node.asset.id || node.asset.tag}`] = true;
            node.children.forEach(expandAsset);
          };
          r.parentAssets.forEach(expandAsset);
        });
      });
    });
    setExpandedNodes(all);
  };

  const handleCollapseAll = () => {
    setExpandedNodes({});
  };

  // Helper de cores por status
  const getStatusBadge = (status: AssetStatus) => {
    switch (status) {
      case 'ATIVO':
        return {
          bg: 'bg-emerald-500/10 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          dot: 'bg-emerald-500',
          label: 'Operacional'
        };
      case 'EM_MANUTENCAO':
        return {
          bg: 'bg-amber-500/10 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-500/20',
          dot: 'bg-amber-500 animate-pulse',
          label: 'Em Manutenção'
        };
      case 'PARADO':
        return {
          bg: 'bg-rose-500/10 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-500/20',
          dot: 'bg-rose-500 animate-ping',
          label: 'Parado / Quebrado'
        };
      case 'SOBRESSALENTE':
        return {
          bg: 'bg-blue-500/10 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dot: 'bg-blue-500',
          label: 'Sobressalente'
        };
      default:
        return {
          bg: 'bg-slate-500/10 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-500/20',
          dot: 'bg-slate-400',
          label: status
        };
    }
  };

  // Renderização recursiva de nó de ativo
  const renderAssetNode = (node: TreeNodeAsset, depth: number = 0) => {
    const { asset, children } = node;
    const nodeId = `asset-${asset.id || asset.tag}`;
    const isExpanded = expandedNodes[nodeId] ?? (searchTerm.trim().length > 0 || depth === 0);
    const hasChildren = children.length > 0;
    const badge = getStatusBadge(asset.status);

    return (
      <div key={asset.id || asset.tag} className="space-y-1">
        <div 
          className={`flex items-center justify-between p-2 sm:p-2.5 rounded-xl border transition-all group ${
            depth > 0 
              ? 'bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 border-slate-200/60 dark:border-slate-800/80 ml-4 sm:ml-6'
              : 'bg-white dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800/80 border-slate-200/80 dark:border-slate-800'
          }`}
        >
          {/* Lado Esquerdo: Expansão + Ícone + TAG + Nome */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(nodeId)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>
            ) : (
              <span className="w-5" />
            )}

            <div className={`p-1.5 rounded-lg shrink-0 ${
              depth === 0 ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
            }`}>
              {depth === 0 ? <Box size={14} /> : <Cpu size={13} />}
            </div>

            <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                {asset.tag}
              </span>

              <span 
                onClick={() => onSelectAsset(asset)}
                className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate cursor-pointer hover:text-rose-600 transition-colors"
                title={asset.description}
              >
                {asset.description}
              </span>

              {asset.manufacturer && (
                <span className="text-[11px] text-slate-400 hidden md:inline">
                  • {asset.manufacturer} {asset.model ? `(${asset.model})` : ''}
                </span>
              )}

              {asset.power && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.2 rounded">
                  <Zap size={10} />
                  {asset.power}
                </span>
              )}

              {/* Status Badge */}
              <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${badge.bg}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                <span>{badge.label}</span>
              </span>

              {hasChildren && (
                <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-1.5 py-0.2 rounded-full">
                  {children.length} {children.length === 1 ? 'subconjunto' : 'subconjuntos'}
                </span>
              )}
            </div>
          </div>

          {/* Lado Direito: Ações Rápidas */}
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              type="button"
              onClick={() => onSelectAsset(asset)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
              title="Abrir Ficha 360º do Ativo"
            >
              <Eye size={13} />
              <span className="hidden sm:inline">Ficha</span>
            </button>

            {onOpenNovaOs && (
              <button
                type="button"
                onClick={() => onOpenNovaOs(asset.tag)}
                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1"
                title="Abrir Nova Ordem de Serviço para este Ativo"
              >
                <Wrench size={13} />
                <span className="hidden sm:inline">O.S</span>
              </button>
            )}

            {onOpenQrCode && (
              <button
                type="button"
                onClick={() => onOpenQrCode(asset)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
                title="Ver QR Code / Plaqueta"
              >
                <QrCode size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Filhos Recursivos */}
        {hasChildren && isExpanded && (
          <div className="space-y-1 pt-1 border-l-2 border-indigo-200 dark:border-indigo-900/60 ml-4 sm:ml-5 pl-2">
            {children.map(child => renderAssetNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra de Controle Superior da Árvore */}
      <div className="p-4 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Busca Instantânea na Árvore */}
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por TAG, nome, setor ou sala..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-rose-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              ×
            </button>
          )}
        </div>

        {/* Métricas e Ações de Expansão */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/50">
            <span>Ativos: <strong className="text-slate-800 dark:text-slate-200">{treeStats.total}</strong></span>
            <span>•</span>
            <span>Pais: <strong className="text-indigo-600 dark:text-indigo-400">{treeStats.paisCount}</strong></span>
            <span>•</span>
            <span>Subconjuntos: <strong className="text-amber-600 dark:text-amber-400">{treeStats.filhosCount}</strong></span>
          </div>

          <button
            type="button"
            onClick={handleExpandAll}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Expandir todos os nós da árvore"
          >
            <Maximize2 size={13} />
            <span>Expandir Tudo</span>
          </button>

          <button
            type="button"
            onClick={handleCollapseAll}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Recolher todos os nós"
          >
            <Minimize2 size={13} />
            <span>Recolher</span>
          </button>
        </div>
      </div>

      {/* Árvore Hierárquica Renderizada */}
      <div className="space-y-4">
        {hierarchyTree.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
            <FolderTree size={36} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            Nenhum ativo localizado com os termos informados.
          </div>
        ) : (
          hierarchyTree.map(unit => {
            const unitNodeId = `unit-${unit.unitName}`;
            const isUnitExpanded = expandedNodes[unitNodeId] ?? true;

            return (
              <div 
                key={unit.unitName}
                className="p-4 sm:p-5 rounded-3xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4"
              >
                {/* Nível 1: Unidade / Planta */}
                <div 
                  onClick={() => toggleNode(unitNodeId)}
                  className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 cursor-pointer select-none group"
                >
                  <div className="flex items-center gap-2.5">
                    <button type="button" className="text-slate-400 group-hover:text-slate-600 transition-colors">
                      {isUnitExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </button>
                    <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      <Building2 size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                        {unit.unitName}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {unit.sectors.length} {unit.sectors.length === 1 ? 'setor fabril' : 'setores fabris'} • {unit.totalAssetsCount} ativos registrados
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
                    {unit.totalAssetsCount} ativos
                  </span>
                </div>

                {/* Nível 2: Setores da Unidade */}
                {isUnitExpanded && (
                  <div className="space-y-4 pt-1 pl-2 sm:pl-4">
                    {unit.sectors.map(sector => {
                      const secNodeId = `sec-${unit.unitName}-${sector.sectorName}`;
                      const isSecExpanded = expandedNodes[secNodeId] ?? true;

                      return (
                        <div 
                          key={sector.sectorName}
                          className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 space-y-3"
                        >
                          {/* Cabeçalho do Setor */}
                          <div 
                            onClick={() => toggleNode(secNodeId)}
                            className="flex items-center justify-between cursor-pointer select-none group"
                          >
                            <div className="flex items-center gap-2">
                              <button type="button" className="text-slate-400 group-hover:text-slate-600 transition-colors">
                                {isSecExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </button>
                              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                <Layers size={15} />
                              </div>
                              <h4 className="text-xs font-black uppercase tracking-wide text-slate-800 dark:text-slate-200">
                                {sector.sectorName}
                              </h4>
                            </div>

                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                              {sector.totalAssetsCount} ativos ({sector.rooms.length} {sector.rooms.length === 1 ? 'ambiente' : 'ambientes'})
                            </span>
                          </div>

                          {/* Nível 3: Ambientes / Salas do Setor */}
                          {isSecExpanded && (
                            <div className="space-y-3 pt-1 pl-2 sm:pl-4">
                              {sector.rooms.map(room => {
                                const roomNodeId = `room-${sector.sectorName}-${room.roomName}`;
                                const isRoomExpanded = expandedNodes[roomNodeId] ?? true;

                                return (
                                  <div key={room.roomName} className="space-y-2">
                                    <div 
                                      onClick={() => toggleNode(roomNodeId)}
                                      className="flex items-center justify-between text-xs cursor-pointer select-none py-1 group"
                                    >
                                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-bold">
                                        <button type="button" className="text-slate-400 group-hover:text-slate-600 transition-colors">
                                          {isRoomExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                        </button>
                                        <MapPin size={13} className="text-rose-500" />
                                        <span>{room.roomName}</span>
                                      </div>
                                      <span className="text-[10px] text-slate-400">
                                        {room.parentAssets.length} equipamentos principais
                                      </span>
                                    </div>

                                    {/* Nível 4 & 5: Ativos Pais e Subconjuntos */}
                                    {isRoomExpanded && (
                                      <div className="space-y-2 pl-2 sm:pl-4">
                                        {room.parentAssets.map(node => renderAssetNode(node, 0))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

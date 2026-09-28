// src/components/inventarioPatrimonial/tabs/InventarioAuditoriaTab.tsx
// Centro de Auditoria, Rastreabilidade e Movimentações Patrimoniais

import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Truck,
  CheckCircle2,
  Calendar,
  User,
  History,
  Plus,
  Search,
  Building2,
  Tag,
  ArrowRight,
  Filter,
  FileCheck,
  ClipboardList,
  Sparkles,
  X
} from 'lucide-react';
import { AssetRecord, AssetMovement } from '../types';
import { getMacroAreaLabel } from '../utils';

interface InventarioAuditoriaTabProps {
  assets: AssetRecord[];
  onSelectAsset?: (asset: AssetRecord) => void;
  onOpenTransferir?: (asset: AssetRecord) => void;
}

interface PhysicalAuditRecord {
  id: string;
  data: string;
  ativoTag: string;
  ativoDescricao: string;
  setor: string;
  ambiente: string;
  auditor: string;
  statusConformidade: 'CONFORME' | 'DIVERGENTE' | 'NECESSITA_MANUTENCAO';
  observacoes: string;
}

export const InventarioAuditoriaTab: React.FC<InventarioAuditoriaTabProps> = ({
  assets,
  onSelectAsset,
  onOpenTransferir
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'TRANSFERENCIA' | 'AUDITORIA'>('ALL');
  const [isVistoriaModalOpen, setIsVistoriaModalOpen] = useState(false);

  // Vistorias físicas registradas localmente (com fallback persistido)
  const [vistorias, setVistorias] = useState<PhysicalAuditRecord[]>(() => {
    try {
      const saved = localStorage.getItem('talos_patrimonial_vistorias_v1');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [];
  });

  // Salva vistorias no cache local
  const handleSaveVistoria = (newVistoria: PhysicalAuditRecord) => {
    const updated = [newVistoria, ...vistorias];
    setVistorias(updated);
    try {
      localStorage.setItem('talos_patrimonial_vistorias_v1', JSON.stringify(updated));
    } catch (_) {}
    setIsVistoriaModalOpen(false);
  };

  // Consolida todas as movimentações dos ativos
  const allMovements = useMemo(() => {
    const list: Array<{
      id: string;
      data: string;
      tipo: 'TRANSFERENCIA';
      asset: AssetRecord;
      movement: AssetMovement;
    }> = [];

    assets.forEach(asset => {
      (asset.movimentacoes || []).forEach(m => {
        list.push({
          id: m.id || `${asset.id}-${m.data}`,
          data: m.data,
          tipo: 'TRANSFERENCIA',
          asset,
          movement: m
        });
      });
    });

    return list.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [assets]);

  // Indicadores
  const stats = useMemo(() => {
    const totalMovements = allMovements.length;
    const totalAudits = vistorias.length;
    const assetsWithCustodian = assets.filter(a => a.responsavel && a.responsavel.trim()).length;
    const complianceRate = (assets.length > 0 && totalAudits > 0)
      ? Math.round((assetsWithCustodian / assets.length) * 100)
      : 0;

    return { totalMovements, totalAudits, assetsWithCustodian, complianceRate };
  }, [allMovements, vistorias, assets]);

  // Form State para Nova Vistoria
  const [newAuditAtivoTag, setNewAuditAtivoTag] = useState(assets[0]?.tag || '');
  const [newAuditAuditor, setNewAuditAuditor] = useState('Engenharia de Manutenção');
  const [newAuditStatus, setNewAuditStatus] = useState<'CONFORME' | 'DIVERGENTE' | 'NECESSITA_MANUTENCAO'>('CONFORME');
  const [newAuditObs, setNewAuditObs] = useState('');

  const handleCreateVistoriaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const assetFound = assets.find(a => a.tag === newAuditAtivoTag) || assets[0];
    if (!assetFound) return;

    const record: PhysicalAuditRecord = {
      id: `vist-${Date.now()}`,
      data: new Date().toISOString().split('T')[0],
      ativoTag: assetFound.tag,
      ativoDescricao: assetFound.description,
      setor: assetFound.macroArea,
      ambiente: assetFound.room,
      auditor: newAuditAuditor.trim() || 'Auditoria Patrimonial',
      statusConformidade: newAuditStatus,
      observacoes: newAuditObs.trim() || 'Vistoria física concluída com sucesso.'
    };

    handleSaveVistoria(record);
    setNewAuditObs('');
  };

  return (
    <div className="space-y-6">
      
      {/* 1. CABEÇALHO */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium max-w-xl">
            Acompanhe transferências de setor, troca de centro de custo e realize vistorias periódicas de conformidade patrimonial.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsVistoriaModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all flex items-center gap-2 shadow-md shadow-emerald-950/20 cursor-pointer"
        >
          <Plus size={16} />
          <span>Registrar Vistoria Física</span>
        </button>
      </div>

      {/* 2. INDICADORES DE CONFORMIDADE */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Transferências Registradas</span>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{stats.totalMovements}</div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Mudanças de setor e sala</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block mb-1">Vistorias Realizadas</span>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.totalAudits}</div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Auditorias físicas em campo</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400 block mb-1">Custódia Definida</span>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400">{stats.assetsWithCustodian} de {assets.length}</div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Ativos com responsável formal</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block mb-1">Conformidade Cadastral</span>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{stats.complianceRate}%</div>
          <span className="text-[10px] text-slate-400 block mt-0.5">Parque catalogado e auditável</span>
        </div>
      </div>

      {/* 3. LISTAGEM DO HISTÓRICO DE AUDITORIAS E VISTORIAS */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        
        {/* Header da Tabela */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <ClipboardList size={16} className="text-amber-500" />
            <span className="font-bold text-slate-900 dark:text-white">
              Registro Histórico de Auditorias & Vistorias em Campo
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                filterType === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Todos ({vistorias.length + allMovements.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('AUDITORIA')}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                filterType === 'AUDITORIA'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Vistorias ({vistorias.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('TRANSFERENCIA')}
              className={`px-2.5 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                filterType === 'TRANSFERENCIA'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Transferências ({allMovements.length})
            </button>
          </div>
        </div>

        {/* Lista de Registros */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          
          {/* Seção de Vistorias Físicas */}
          {(filterType === 'ALL' || filterType === 'AUDITORIA') && vistorias.map(vistoria => (
            <div key={vistoria.id} className="p-4 sm:p-5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Vistoria Física
                  </span>
                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                    {vistoria.ativoTag}
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {vistoria.ativoDescricao}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span>📅 {vistoria.data}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    {vistoria.statusConformidade}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Localização Inspecionada</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{vistoria.ambiente} ({getMacroAreaLabel(vistoria.setor as any)})</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Auditor Responsável</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{vistoria.auditor}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Parecer da Auditoria</span>
                  <span className="text-slate-700 dark:text-slate-300">{vistoria.observacoes}</span>
                </div>
              </div>
            </div>
          ))}

          {/* Seção de Transferências de Setor/Custodiante */}
          {(filterType === 'ALL' || filterType === 'TRANSFERENCIA') && allMovements.map(item => (
            <div key={item.id} className="p-4 sm:p-5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    Transferência
                  </span>
                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                    {item.asset.tag}
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {item.asset.description}
                  </span>
                </div>

                <div className="text-xs text-slate-400">
                  <span>📅 {item.data}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex-1">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Origem</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{item.movement.origemSala || 'Setor Anterior'}</span>
                </div>
                <ArrowRight size={16} className="text-amber-500 shrink-0" />
                <div className="flex-1">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Destino</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{item.movement.destinoSala} ({item.movement.destinoSetor})</span>
                </div>
                <div className="flex-1">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Novo Responsável</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{item.movement.destinoResponsavel}</span>
                </div>
              </div>

              {item.movement.motivo && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold">Motivo da Movimentação: </span>
                  <span>{item.movement.motivo}</span>
                </div>
              )}
            </div>
          ))}

          {vistorias.length === 0 && allMovements.length === 0 && (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <ClipboardList size={36} className="mx-auto text-slate-400" />
              <p className="text-xs">Nenhum registro de auditoria ou movimentação cadastrado.</p>
            </div>
          )}

        </div>
      </div>

      {/* 4. MODAL: REGISTRAR NOVA VISTORIA FÍSICA */}
      {isVistoriaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-emerald-500" size={20} />
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  Registrar Vistoria de Campo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsVistoriaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateVistoriaSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Equipamento / Ativo Inspecionado *
                </label>
                <select
                  value={newAuditAtivoTag}
                  onChange={e => setNewAuditAtivoTag(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                >
                  {assets.map(a => (
                    <option key={a.id || a.tag} value={a.tag}>
                      {a.tag} — {a.description} ({a.room})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status de Conformidade *
                </label>
                <select
                  value={newAuditStatus}
                  onChange={e => setNewAuditStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                >
                  <option value="CONFORME">Conforme (Plaqueta intacta e ativo em operação regular)</option>
                  <option value="DIVERGENTE">Divergente (Local ou responsável diferente do cadastro)</option>
                  <option value="NECESSITA_MANUTENCAO">Necessita Manutenção (Apresenta defeito físico ou elétrico)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Auditor / Inspetor Responsável *
                </label>
                <input
                  type="text"
                  value={newAuditAuditor}
                  onChange={e => setNewAuditAuditor(e.target.value)}
                  placeholder="Nome do inspetor ou departamento"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações & Parecer Técnico
                </label>
                <textarea
                  rows={3}
                  value={newAuditObs}
                  onChange={e => setNewAuditObs(e.target.value)}
                  placeholder="Descreva o estado de conservação física, fixação de plaqueta, limpeza, etc..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsVistoriaModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm cursor-pointer"
                >
                  Salvar Vistoria
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};

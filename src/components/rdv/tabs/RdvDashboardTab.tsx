import React from 'react';
import { 
  Car, 
  Gauge, 
  Clock, 
  CheckCircle2, 
  Users, 
  Filter, 
  Calendar, 
  RotateCcw,
  TrendingUp,
  FileText
} from 'lucide-react';
import { 
  RdvRecord, 
  RdvFilterState, 
  RdvDashboardMetrics, 
  RdvPeriodFilter,
  RDV_PAYMENT_STATUS_LABELS 
} from '../types/rdv';
import { Collaborator } from '../../horasExtras/types';

interface RdvDashboardTabProps {
  metrics: RdvDashboardMetrics;
  filterState: RdvFilterState;
  onFilterChange: (updates: Partial<RdvFilterState>) => void;
  onResetFilters: () => void;
  collaborators: Collaborator[];
  availableVehicles: string[];
  filteredRecords: RdvRecord[];
  onOpenNewRdv: () => void;
}

export const RdvDashboardTab: React.FC<RdvDashboardTabProps> = ({
  metrics,
  filterState,
  onFilterChange,
  onResetFilters,
  collaborators,
  availableVehicles,
  filteredRecords,
  onOpenNewRdv
}) => {
  const periodButtons: Array<{ id: RdvPeriodFilter; label: string }> = [
    { id: 'today', label: 'Hoje' },
    { id: 'week', label: 'Esta Semana' },
    { id: 'month', label: 'Este Mês' },
    { id: 'custom', label: 'Personalizado' },
    { id: 'all', label: 'Todos' }
  ];

  // Helper para porcentagem visual da barra
  const maxCollaboratorKm = metrics.byCollaborator[0]?.totalKm || 1;
  const maxVehicleKm = metrics.byVehicle[0]?.totalKm || 1;
  const totalKm = metrics.totalDistanceKm || 1;

  return (
    <div className="space-y-6">
      
      {/* Barra de Filtros Reativos */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-semibold text-sm">
            <Filter size={17} className="text-teal-600 dark:text-teal-400" />
            <span>Filtros do Período e Indicadores</span>
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw size={13} />
            <span>Limpar Filtros</span>
          </button>
        </div>

        {/* Botões Rápidos de Período */}
        <div className="flex flex-wrap items-center gap-2">
          {periodButtons.map(btn => {
            const isSelected = filterState.period === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onFilterChange({ period: btn.id })}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/30 ring-2 ring-teal-500/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* Linha de Filtros Secundários e Período Personalizado */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          
          {/* Seletor de Período Personalizado (quando ativo) */}
          {filterState.period === 'custom' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data Inicial
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={filterState.startDate || ''}
                    onChange={(e) => onFilterChange({ startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data Final
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={filterState.endDate || ''}
                    onChange={(e) => onFilterChange({ endDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </>
          )}

          {/* Filtro por Colaborador */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Colaborador
            </label>
            <select
              value={filterState.collaboratorId || ''}
              onChange={(e) => onFilterChange({ collaboratorId: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Todos os Colaboradores</option>
              {collaborators.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.matricula ? `(${c.matricula})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro por Veículo */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Veículo
            </label>
            <select
              value={filterState.vehicle || ''}
              onChange={(e) => onFilterChange({ vehicle: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Todos os Veículos</option>
              {availableVehicles.map(v => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro por Status Financeiro */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Status Financeiro
            </label>
            <select
              value={filterState.paymentStatus || 'ALL'}
              onChange={(e) => onFilterChange({ paymentStatus: e.target.value as any })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="ALL">Todos os Status</option>
              <option value="PENDING_PAYMENT">{RDV_PAYMENT_STATUS_LABELS.PENDING_PAYMENT}</option>
              <option value="PAID">{RDV_PAYMENT_STATUS_LABELS.PAID}</option>
            </select>
          </div>

        </div>
      </div>

      {/* Cards Principais com Indicadores Reais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        
        {/* Card 1: Total Viagens */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total de Viagens</span>
            <div className="p-2 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Car size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {metrics.totalTrips}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">no período selecionado</p>
          </div>
        </div>

        {/* Card 2: Quilometragem Total */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Quilometragem Total</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Gauge size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-teal-600 dark:text-teal-400">
              {metrics.totalDistanceKm.toLocaleString('pt-BR')} <span className="text-sm font-semibold">km</span>
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">somatório rodado</p>
          </div>
        </div>

        {/* Card 3: Viagens Pendentes */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-amber-900/40 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 text-xs font-medium">
            <span>Pendentes de Pagamento</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {metrics.pendingCount}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {metrics.pendingDistanceKm.toLocaleString('pt-BR')} km a quitar
            </p>
          </div>
        </div>

        {/* Card 4: Viagens Pagas */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-900/40 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 text-xs font-medium">
            <span>Viagens Pagas</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {metrics.paidCount}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {metrics.paidDistanceKm.toLocaleString('pt-BR')} km quitados
            </p>
          </div>
        </div>

        {/* Card 5: Colaboradores Ativos */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Colaboradores com Viagens</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Users size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {metrics.distinctCollaborators}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">colaboradores distintos</p>
          </div>
        </div>

        {/* Card 6: Veículos Utilizados */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Veículos Utilizados</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Car size={16} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {metrics.distinctVehicles}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">veículos em rota</p>
          </div>
        </div>

      </div>

      {/* Gráficos e Rankings Objetivos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Ranking: Top Colaboradores por Quilometragem */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp size={16} className="text-teal-600 dark:text-teal-400" />
              <span>Top Colaboradores por Km</span>
            </h4>
            <span className="text-xs text-slate-400 font-medium">
              {metrics.byCollaborator.length} ativos
            </span>
          </div>

          {metrics.byCollaborator.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">
              Nenhuma viagem registrada no período.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {metrics.byCollaborator.slice(0, 5).map((item, index) => {
                const percent = Math.min(100, Math.round((item.totalKm / maxCollaboratorKm) * 100));
                return (
                  <div key={item.collaboratorId || index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                        {index + 1}. {item.collaboratorName}
                      </span>
                      <span className="font-semibold text-teal-600 dark:text-teal-400">
                        {item.totalKm.toLocaleString('pt-BR')} km <span className="text-slate-400 font-normal">({item.tripsCount} vg)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-teal-500 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Ranking: Top Veículos Mais Utilizados */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Car size={16} className="text-cyan-600 dark:text-cyan-400" />
              <span>Top Veículos Utilizados</span>
            </h4>
            <span className="text-xs text-slate-400 font-medium">
              {metrics.byVehicle.length} na frota
            </span>
          </div>

          {metrics.byVehicle.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">
              Nenhum veículo utilizado no período.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {metrics.byVehicle.slice(0, 5).map((item, index) => {
                const percent = Math.min(100, Math.round((item.totalKm / maxVehicleKm) * 100));
                return (
                  <div key={item.vehicle || index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                        {index + 1}. {item.vehicle}
                      </span>
                      <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                        {item.totalKm.toLocaleString('pt-BR')} km <span className="text-slate-400 font-normal">({item.tripsCount} vg)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-cyan-500 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Distribuição por Motivo da Viagem */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <FileText size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span>Distribuição por Motivo</span>
            </h4>
            <span className="text-xs text-slate-400 font-medium">
              {metrics.byReason.length} motivos
            </span>
          </div>

          {metrics.byReason.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-6 text-center">
              Nenhum motivo registrado no período.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {metrics.byReason.map((item, index) => {
                const percent = Math.min(100, Math.round((item.totalKm / totalKm) * 100));
                return (
                  <div key={item.reason || index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                        {item.reason}
                      </span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {item.totalKm.toLocaleString('pt-BR')} km <span className="text-slate-400 font-normal">({percent}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* Estado Vazio de Filtro ou Dica Rápida */}
      {filteredRecords.length === 0 && (
        <div className="p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
            <Car size={28} />
          </div>
          <h4 className="font-bold text-slate-800 dark:text-slate-200">
            Nenhum registro encontrado para este filtro
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Ajuste os filtros de período, colaborador ou veículo acima, ou realize o lançamento de uma nova viagem no botão abaixo.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenNewRdv}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all"
            >
              + Novo RDV
            </button>
          </div>
        </div>
      )}

    </div>
  );
};


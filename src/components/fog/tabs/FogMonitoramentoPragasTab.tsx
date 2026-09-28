import React, { useState } from 'react';
import { FogPestTrap } from '../types';
import { 
  Bug, 
  Plus, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Edit3, 
  Trash2,
  Activity,
  ShieldAlert,
  Sparkles,
  Layers
} from 'lucide-react';

interface FogMonitoramentoPragasTabProps {
  traps: FogPestTrap[];
  onAddTrap: (trap: Omit<FogPestTrap, 'id'>) => void;
  onUpdateTrap: (trap: FogPestTrap) => void;
  onDeleteTrap: (id: string) => void;
}

export const FogMonitoramentoPragasTab: React.FC<FogMonitoramentoPragasTabProps> = ({
  traps,
  onAddTrap,
  onUpdateTrap,
  onDeleteTrap,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrap, setEditingTrap] = useState<FogPestTrap | null>(null);

  const [formData, setFormData] = useState({
    codigo: 'ARM-F03',
    local: 'Galpão 02 - Pilha 05',
    tipo: 'FEROMÔNIO (Araecerus)' as const,
    pragaAlvo: 'Caruncho (Araecerus fasciculatus)',
    contagemInsetos: 2,
    limiteAlerta: 10,
    ultimaChecagem: new Date().toISOString().split('T')[0],
  });

  const openNewModal = () => {
    setEditingTrap(null);
    setFormData({
      codigo: `ARM-${Math.floor(10 + Math.random() * 90)}`,
      local: '',
      tipo: 'FEROMÔNIO (Araecerus)',
      pragaAlvo: 'Caruncho (Araecerus fasciculatus)',
      contagemInsetos: 0,
      limiteAlerta: 10,
      ultimaChecagem: new Date().toISOString().split('T')[0],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (t: FogPestTrap) => {
    setEditingTrap(t);
    setFormData({
      codigo: t.codigo,
      local: t.local,
      tipo: t.tipo as any,
      pragaAlvo: t.pragaAlvo,
      contagemInsetos: t.contagemInsetos,
      limiteAlerta: t.limiteAlerta,
      ultimaChecagem: t.ultimaChecagem,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const status = formData.contagemInsetos > formData.limiteAlerta 
      ? 'CRÍTICO' 
      : formData.contagemInsetos >= (formData.limiteAlerta * 0.7) 
        ? 'ALERTA' 
        : 'NORMAL';

    if (editingTrap) {
      onUpdateTrap({
        ...editingTrap,
        ...formData,
        status,
      });
    } else {
      onAddTrap({
        ...formData,
        status,
      });
    }

    setIsModalOpen(false);
  };

  const filteredTraps = traps.filter(t => 
    t.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.local.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.pragaAlvo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4 animate-reveal-down">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bug className="text-amber-500" size={18} />
            <span>Monitoramento de Pragas de Armazenamento (MIP Grãos)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de armadilhas de feromônio (*Araecerus fasciculatus*), armadilhas luminosas e placas adesivas.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar armadilha..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <button
            type="button"
            onClick={openNewModal}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <Plus size={15} />
            <span>Adicionar Ponto</span>
          </button>
        </div>
      </div>

      {/* Traps Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTraps.map(trap => {
          const isCritical = trap.status === 'CRÍTICO';
          const isAlert = trap.status === 'ALERTA';

          return (
            <div 
              key={trap.id}
              className={`p-4 rounded-xl border transition-all ${
                isCritical 
                  ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800' 
                  : isAlert
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              } shadow-xs`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    {trap.codigo}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {trap.tipo}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(trap)}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Excluir este ponto de armadilha?')) {
                        onDeleteTrap(trap.id);
                      }
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div className="mt-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {trap.local}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Praga Alvo: <strong>{trap.pragaAlvo}</strong>
                </p>
              </div>

              {/* Counter Box */}
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">Contagem Atual</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-xl font-extrabold font-mono ${
                      isCritical ? 'text-rose-600' : isAlert ? 'text-amber-600' : 'text-slate-900 dark:text-slate-100'
                    }`}>
                      {trap.contagemInsetos}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      / limite {trap.limiteAlerta}
                    </span>
                  </div>
                </div>

                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                  isCritical 
                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300' 
                    : isAlert
                      ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                }`}>
                  {trap.status}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Adicionar / Editar */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 animate-scale-up">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Bug className="text-amber-500" size={18} />
                <span>{editingTrap ? 'Editar Ponto de Armadilha' : 'Novo Ponto de Monitoramento'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Código do Ponto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.codigo}
                    onChange={(e) => setFormData(prev => ({ ...prev, codigo: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Armadilha
                  </label>
                  <select
                    value={formData.tipo}
                    onChange={(e) => setFormData(prev => ({ ...prev, tipo: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="FEROMÔNIO (Araecerus)">FEROMÔNIO (Araecerus)</option>
                    <option value="LUMINOSA UV">LUMINOSA UV</option>
                    <option value="ADESIVA">ADESIVA</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Localização Exata no Armazém *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Galpão 01 - Pilha 04 (Vão Central)"
                  value={formData.local}
                  onChange={(e) => setFormData(prev => ({ ...prev, local: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Praga Alvo
                </label>
                <input
                  type="text"
                  value={formData.pragaAlvo}
                  onChange={(e) => setFormData(prev => ({ ...prev, pragaAlvo: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Contagem Atual (Insetos)
                  </label>
                  <input
                    type="number"
                    value={formData.contagemInsetos}
                    onChange={(e) => setFormData(prev => ({ ...prev, contagemInsetos: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Limite Alerta
                  </label>
                  <input
                    type="number"
                    value={formData.limiteAlerta}
                    onChange={(e) => setFormData(prev => ({ ...prev, limiteAlerta: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shadow-xs transition-colors"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

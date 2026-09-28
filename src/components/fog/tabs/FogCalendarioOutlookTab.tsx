// src/components/fog/tabs/FogCalendarioOutlookTab.tsx
// Aba de Calendário da Termonebulização replicando o Microsoft Outlook

import React, { useState, useMemo } from 'react';
import { FogApplication, FogMethod } from '../types';
import { OutlookCalendarView, OutlookCalendarEvent, OutlookCalendarCategory } from '../../common/OutlookCalendar';
import { 
  Flame, 
  Printer, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ShieldAlert, 
  Plus, 
  FileText,
  Thermometer,
  Droplets,
  Edit3,
  Trash2,
  X
} from 'lucide-react';
import { INITIAL_FOG_SECTORS } from '../mockData';

interface FogCalendarioOutlookTabProps {
  applications: FogApplication[];
  onAddApplication: (app: Omit<FogApplication, 'id'>) => void;
  onUpdateApplication: (app: FogApplication) => void;
  onDeleteApplication: (id: string) => void;
  onSelectForPrint: (app: FogApplication) => void;
}

export const FogCalendarioOutlookTab: React.FC<FogCalendarioOutlookTabProps> = ({
  applications,
  onAddApplication,
  onUpdateApplication,
  onDeleteApplication,
  onSelectForPrint,
}) => {
  // Modal de Nova / Editar Aplicação
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<FogApplication | null>(null);

  const [formData, setFormData] = useState<{
    data: string;
    galpaoSetor: string;
    volumeM3: number;
    metodo: FogMethod;
    produtoQuimico: string;
    loteProduto: string;
    dosagem: string;
    volumeCaldaLitros: number;
    carreador: string;
    responsavelTecnico: string;
    aplicador: string;
    empresaExecutora: string;
    status: 'REALIZADO' | 'AGENDADO' | 'PENDENTE';
    tempoVedacaoHoras: number;
    tempoExaustaoHoras: number;
    horaInicio: string;
    horaTermino: string;
    horaReentrada: string;
    temperaturaC: number;
    umidadeRelativa: number;
    eficaciaAvaliada: number;
    observacoes: string;
    ordemServico: string;
  }>({
    data: new Date().toISOString().split('T')[0],
    galpaoSetor: INITIAL_FOG_SECTORS[0]?.nome || 'Armazém Geral',
    volumeM3: INITIAL_FOG_SECTORS[0]?.volumeM3 || 15000,
    metodo: 'TERMONEBULIZAÇÃO (FOG A QUENTE)',
    produtoQuimico: 'Deltametrina 2.5 CE + Pirimifós-Metil',
    loteProduto: 'DLT-2026-90',
    dosagem: '1.2 mL / 10 m³',
    volumeCaldaLitros: 35,
    carreador: 'Óleo Mineral Neutro Especial',
    responsavelTecnico: 'Eng. Agrônomo Rodrigo Silveira (CREA 48921-SP)',
    aplicador: 'Carlos Eduardo Santos (Certificado NR-31)',
    empresaExecutora: 'Talos — Manejo Integrado de Pragas',
    status: 'AGENDADO',
    tempoVedacaoHoras: 14,
    tempoExaustaoHoras: 3,
    horaInicio: '18:00',
    horaTermino: '20:30',
    horaReentrada: '11:30',
    temperaturaC: 22.5,
    umidadeRelativa: 58,
    eficaciaAvaliada: 98,
    observacoes: 'Aplicação de rotina com termonebulizador PulsFOG K-22.',
    ordemServico: `OS-FOG-2026-${Math.floor(100 + Math.random() * 900)}`,
  });

  // Categorias do Calendário Outlook com cores Microsoft
  const categories: OutlookCalendarCategory[] = [
    {
      id: 'REALIZADO',
      name: 'Realizado com Sucesso',
      color: 'emerald',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderClass: 'border-l-emerald-600 dark:border-l-emerald-400',
      textClass: 'text-emerald-950 dark:text-emerald-100',
      dotClass: 'bg-emerald-600'
    },
    {
      id: 'AGENDADO',
      name: 'Agendado / Programado',
      color: 'blue',
      bgClass: 'bg-blue-50 dark:bg-blue-950/40',
      borderClass: 'border-l-blue-600 dark:border-l-blue-400',
      textClass: 'text-blue-950 dark:text-blue-100',
      dotClass: 'bg-blue-600'
    },
    {
      id: 'PENDENTE',
      name: 'Pendente / Alerta',
      color: 'amber',
      bgClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderClass: 'border-l-amber-600 dark:border-l-amber-400',
      textClass: 'text-amber-950 dark:text-amber-100',
      dotClass: 'bg-amber-600'
    }
  ];

  // Mapeamento das Aplicações FOG para o formato de eventos do Outlook
  const events: OutlookCalendarEvent[] = useMemo(() => {
    return applications.map(app => {
      let statusVariant: 'success' | 'warning' | 'danger' | 'info' = 'info';
      if (app.status === 'REALIZADO') statusVariant = 'success';
      else if (app.status === 'AGENDADO') statusVariant = 'info';
      else if (app.status === 'PENDENTE') statusVariant = 'warning';

      return {
        id: app.id,
        title: `${app.galpaoSetor} - ${app.metodo.replace('TERMONEBULIZAÇÃO', 'FOG')}`,
        subtitle: `${app.produtoQuimico} • Calda: ${app.volumeCaldaLitros}L`,
        date: app.data,
        startTime: app.horaInicio || '18:00',
        endTime: app.horaTermino || '20:30',
        categoryId: app.status || 'AGENDADO',
        categoryLabel: app.status === 'REALIZADO' ? 'Aplicação Realizada' : (app.status === 'AGENDADO' ? 'Aplicação Agendada' : 'Aplicação Pendente'),
        location: app.galpaoSetor,
        responsible: app.responsavelTecnico || app.aplicador,
        statusBadge: {
          text: app.status,
          variant: statusVariant
        },
        details: [
          { label: 'Setor / Galpão', value: app.galpaoSetor },
          { label: 'Volume (m³)', value: `${app.volumeM3.toLocaleString('pt-BR')} m³` },
          { label: 'Produto Químico', value: app.produtoQuimico },
          { label: 'Lote / Dosagem', value: `${app.loteProduto} (${app.dosagem})` },
          { label: 'Volume de Calda', value: `${app.volumeCaldaLitros} Litros` },
          { label: 'Tempo de Vedação', value: `${app.tempoVedacaoHoras} horas` },
          { label: 'Reentrada Segura', value: app.horaReentrada ? `A partir de ${app.horaReentrada}` : '11:30' },
          { label: 'O.S Relacionada', value: app.ordemServico || 'Não informada' },
        ],
        rawItem: app
      };
    });
  }, [applications]);

  const handleOpenNew = () => {
    setEditingApp(null);
    setFormData({
      data: new Date().toISOString().split('T')[0],
      galpaoSetor: INITIAL_FOG_SECTORS[0]?.nome || 'Armazém Geral',
      volumeM3: INITIAL_FOG_SECTORS[0]?.volumeM3 || 15000,
      metodo: 'TERMONEBULIZAÇÃO (FOG A QUENTE)',
      produtoQuimico: 'Deltametrina 2.5 CE + Pirimifós-Metil',
      loteProduto: 'DLT-2026-90',
      dosagem: '1.2 mL / 10 m³',
      volumeCaldaLitros: 35,
      carreador: 'Óleo Mineral Neutro Especial',
      responsavelTecnico: 'Eng. Agrônomo Rodrigo Silveira (CREA 48921-SP)',
      aplicador: 'Carlos Eduardo Santos (Certificado NR-31)',
      empresaExecutora: 'Talos — Manejo Integrado de Pragas',
      status: 'AGENDADO',
      tempoVedacaoHoras: 14,
      tempoExaustaoHoras: 3,
      horaInicio: '18:00',
      horaTermino: '20:30',
      horaReentrada: '11:30',
      temperaturaC: 22.5,
      umidadeRelativa: 58,
      eficaciaAvaliada: 98,
      observacoes: 'Agendamento preventivo de termonebulização.',
      ordemServico: `OS-FOG-2026-${Math.floor(100 + Math.random() * 900)}`,
    });
    setIsModalOpen(true);
  };

  const handleEdit = (evt: OutlookCalendarEvent) => {
    const app = evt.rawItem as FogApplication;
    if (!app) return;
    setEditingApp(app);
    setFormData({
      data: app.data,
      galpaoSetor: app.galpaoSetor,
      volumeM3: app.volumeM3,
      metodo: app.metodo,
      produtoQuimico: app.produtoQuimico,
      loteProduto: app.loteProduto,
      dosagem: app.dosagem,
      volumeCaldaLitros: app.volumeCaldaLitros,
      carreador: app.carreador,
      responsavelTecnico: app.responsavelTecnico,
      aplicador: app.aplicador,
      empresaExecutora: app.empresaExecutora,
      status: app.status as any,
      tempoVedacaoHoras: app.tempoVedacaoHoras,
      tempoExaustaoHoras: app.tempoExaustaoHoras,
      horaInicio: app.horaInicio || '18:00',
      horaTermino: app.horaTermino || '20:30',
      horaReentrada: app.horaReentrada || '11:30',
      temperaturaC: app.temperaturaC || 22,
      umidadeRelativa: app.umidadeRelativa || 60,
      eficaciaAvaliada: app.eficaciaAvaliada || 95,
      observacoes: app.observacoes || '',
      ordemServico: app.ordemServico || '',
    });
    setIsModalOpen(true);
  };

  const handleDelete = (evt: OutlookCalendarEvent) => {
    if (window.confirm(`Deseja realmente excluir a aplicação "${evt.title}" de ${evt.date}?`)) {
      onDeleteApplication(evt.id);
    }
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const [ano, mes] = formData.data.split('-').map(Number);

    if (editingApp) {
      onUpdateApplication({
        ...editingApp,
        ...formData,
        ano,
        mes,
      });
    } else {
      onAddApplication({
        ...formData,
        ano,
        mes,
      });
    }

    setIsModalOpen(false);
    setEditingApp(null);
  };

  return (
    <div className="space-y-4">
      {/* Banner Explicativo */}
      <div className="bg-[#F8FAFC]/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-950/70 border border-orange-200 dark:border-orange-800 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
            <Flame size={22} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Calendário de Termonebulização & Desinfestação (FOG)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acompanhe histórico de aplicações realizadas e planeje os próximos ciclos com visão Mês, Ano e Dia.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-md text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
        >
          <Plus size={15} />
          <span>Agendar Nova Aplicação</span>
        </button>
      </div>

      {/* COMPONENTE CENTRAL DE CALENDÁRIO ESTILO OUTLOOK */}
      <OutlookCalendarView
        events={events}
        categories={categories}
        allowedModes={['month', 'year', 'day']}
        initialViewMode="month"
        onNewEvent={handleOpenNew}
        onEventEdit={handleEdit}
        onEventDelete={handleDelete}
        emptyMessage="Nenhuma aplicação de FOG cadastrada para este período."
      />

      {/* MODAL DE NOVO / EDITAR REGISTRO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Flame className="text-orange-500" size={18} />
                {editingApp ? 'Editar Agendamento de FOG' : 'Novo Agendamento de FOG'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition cursor-pointer text-slate-500"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Data da Aplicação *</label>
                  <input
                    type="date"
                    required
                    value={formData.data}
                    onChange={e => setFormData({ ...formData, data: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Hora de Início *</label>
                  <input
                    type="time"
                    required
                    value={formData.horaInicio}
                    onChange={e => setFormData({ ...formData, horaInicio: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Hora de Término *</label>
                  <input
                    type="time"
                    required
                    value={formData.horaTermino}
                    onChange={e => setFormData({ ...formData, horaTermino: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Galpão / Setor *</label>
                  <select
                    value={formData.galpaoSetor}
                    onChange={e => {
                      const sector = INITIAL_FOG_SECTORS.find(s => s.nome === e.target.value);
                      setFormData({
                        ...formData,
                        galpaoSetor: e.target.value,
                        volumeM3: sector ? sector.volumeM3 : formData.volumeM3
                      });
                    }}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  >
                    {INITIAL_FOG_SECTORS.map(s => (
                      <option key={s.id} value={s.nome}>{s.nome} ({s.volumeM3.toLocaleString()} m³)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status da Aplicação</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-bold"
                  >
                    <option value="AGENDADO">Agendado / Programado</option>
                    <option value="REALIZADO">Realizado com Sucesso</option>
                    <option value="PENDENTE">Pendente / Alerta</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Produto Químico</label>
                  <input
                    type="text"
                    value={formData.produtoQuimico}
                    onChange={e => setFormData({ ...formData, produtoQuimico: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Lote do Produto</label>
                  <input
                    type="text"
                    value={formData.loteProduto}
                    onChange={e => setFormData({ ...formData, loteProduto: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Calda (Litros)</label>
                  <input
                    type="number"
                    value={formData.volumeCaldaLitros}
                    onChange={e => setFormData({ ...formData, volumeCaldaLitros: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Responsável Técnico</label>
                  <input
                    type="text"
                    value={formData.responsavelTecnico}
                    onChange={e => setFormData({ ...formData, responsavelTecnico: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Aplicador Responsável</label>
                  <input
                    type="text"
                    value={formData.aplicador}
                    onChange={e => setFormData({ ...formData, aplicador: e.target.value })}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observações Técnicas</label>
                <textarea
                  rows={2}
                  value={formData.observacoes}
                  onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                  placeholder="Instruções de segurança, vedação de portas e janelas..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-md font-bold shadow-sm cursor-pointer"
                >
                  {editingApp ? 'Salvar Alterações' : 'Salvar no Calendário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FogCalendarioOutlookTab;

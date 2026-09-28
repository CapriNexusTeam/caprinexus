// src/components/logisticaArmazem/aiMonitor/components/ConfigResponsaveisModal.tsx
import React, { useState } from 'react';
import { 
  X, 
  Save, 
  Settings, 
  Link, 
  Clock, 
  Users, 
  UserCheck, 
  Phone, 
  Mail,
  ShieldCheck
} from 'lucide-react';
import { ConfigMonitorLogistica, EtapaPendencia, ResponsavelEtapa } from '../types';

interface ConfigResponsaveisModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ConfigMonitorLogistica;
  onSave: (newConfig: ConfigMonitorLogistica) => void;
}

export const ConfigResponsaveisModal: React.FC<ConfigResponsaveisModalProps> = ({
  isOpen,
  onClose,
  config,
  onSave
}) => {
  const [formData, setFormData] = useState<ConfigMonitorLogistica>(config);
  const [etapaAtiva, setEtapaAtiva] = useState<EtapaPendencia>('booking');

  React.useEffect(() => {
    setFormData(config);
  }, [config, isOpen]);

  if (!isOpen) return null;

  const handleUpdateResponsavel = (campo: keyof ResponsavelEtapa, valor: string) => {
    setFormData(prev => ({
      ...prev,
      responsaveis: {
        ...prev.responsaveis,
        [etapaAtiva]: {
          ...prev.responsaveis[etapaAtiva],
          [campo]: valor
        }
      }
    }));
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      ultimaAtualizacao: new Date().toISOString()
    });
    onClose();
  };

  const etapasLista: { id: EtapaPendencia; label: string }[] = [
    { id: 'booking', label: 'Booking' },
    { id: 'amostra', label: 'Amostras' },
    { id: 'marcacao', label: 'Marcação' },
    { id: 'si', label: 'SI (Instruções)' },
    { id: 'cafe_pronto', label: 'Café Pronto' },
    { id: 'fumigacao', label: 'Fumigação' },
    { id: 'estufagem', label: 'Estufagem' }
  ];

  const respAtual = formData.responsaveis[etapaAtiva] || formData.responsaveis.booking;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400">
              <Settings size={20} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                Configurações & Parâmetros do Logística AI Monitor
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastro de responsáveis por etapa, links de dados (Power BI) e horários de verificação
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSalvar} className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 custom-scroll">
          
          {/* Seção 1: Fonte de Dados e Horários */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
              <Link size={14} />
              Integração de Dados & Automação
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Link Público do Power BI (Dashboard Oficial):
                </label>
                <input
                  type="url"
                  value={formData.linkPowerBi}
                  onChange={(e) => setFormData({ ...formData, linkPowerBi: e.target.value })}
                  placeholder="https://app.powerbi.com/view?r=..."
                  className="w-full p-2.5 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1 flex items-center gap-1">
                  <Clock size={12} />
                  Horário de Verificação Automática Diária:
                </label>
                <input
                  type="time"
                  value={formData.horarioVerificacaoAutomatica}
                  onChange={(e) => setFormData({ ...formData, horarioVerificacaoAutomatica: e.target.value })}
                  className="w-full p-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1 flex items-center gap-1">
                  <Users size={12} />
                  Nome do Grupo de WhatsApp:
                </label>
                <input
                  type="text"
                  value={formData.grupoWhatsappNome}
                  onChange={(e) => setFormData({ ...formData, grupoWhatsappNome: e.target.value })}
                  placeholder="Logística & Exportação Capricornio"
                  className="w-full p-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Responsáveis por Etapa Operacional */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck size={14} className="text-teal-500" />
              Responsáveis Operacionais por Etapa
            </h4>

            {/* Abas das Etapas */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
              {etapasLista.map(et => (
                <button
                  key={et.id}
                  type="button"
                  onClick={() => setEtapaAtiva(et.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    etapaAtiva === et.id
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {et.label}
                </button>
              ))}
            </div>

            {/* Campos do Responsável Selecionado */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  Responsável por: <strong>{respAtual.tituloEtapa}</strong>
                </span>
                <span className="text-[10px] text-teal-600 dark:text-teal-400 font-mono font-bold">
                  ID: {etapaAtiva}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1">
                    Nome do Responsável:
                  </label>
                  <input
                    type="text"
                    value={respAtual.nome}
                    onChange={(e) => handleUpdateResponsavel('nome', e.target.value)}
                    className="w-full p-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1 flex items-center gap-1">
                    <Mail size={12} />
                    E-mail:
                  </label>
                  <input
                    type="email"
                    value={respAtual.email}
                    onChange={(e) => handleUpdateResponsavel('email', e.target.value)}
                    className="w-full p-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-600 dark:text-slate-400 block mb-1 flex items-center gap-1">
                    <Phone size={12} />
                    WhatsApp (+55...):
                  </label>
                  <input
                    type="text"
                    value={respAtual.whatsapp}
                    onChange={(e) => handleUpdateResponsavel('whatsapp', e.target.value)}
                    placeholder="+5514999999999"
                    className="w-full p-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Escalonamento (Supervisor & Gerente) */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
                  Hierarquia de Escalonamento (3º e 5º Dias):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] block">Supervisor (3º Dia):</span>
                    <input
                      type="text"
                      value={respAtual.supervisorNome || ''}
                      onChange={(e) => handleUpdateResponsavel('supervisorNome', e.target.value)}
                      placeholder="Nome do Supervisor"
                      className="w-full p-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 mt-1"
                    />
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">E-mail Supervisor (CC):</span>
                    <input
                      type="email"
                      value={respAtual.supervisorEmail || ''}
                      onChange={(e) => handleUpdateResponsavel('supervisorEmail', e.target.value)}
                      placeholder="supervisor@empresa.com"
                      className="w-full p-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 mt-1"
                    />
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Rodapé */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-md flex items-center gap-2 transition cursor-pointer"
            >
              <Save size={14} />
              <span>Salvar Configurações</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

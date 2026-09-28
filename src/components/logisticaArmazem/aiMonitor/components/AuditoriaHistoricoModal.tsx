// src/components/logisticaArmazem/aiMonitor/components/AuditoriaHistoricoModal.tsx
// Painel Administrativo e Trilha de Auditoria Corporativa de Cobranças e Resoluções

import React, { useState, useEffect } from 'react';
import { 
  X, 
  History, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Download, 
  Search, 
  Filter, 
  Mail, 
  MessageSquare, 
  Users, 
  ShieldCheck,
  Check
} from 'lucide-react';
import { AuditoriaCobrancaEvento, EtapaPendencia } from '../types';
import { NotificacaoCobrancaService } from '../services/notificacaoCobrancaService';

interface AuditoriaHistoricoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditoriaHistoricoModal: React.FC<AuditoriaHistoricoModalProps> = ({
  isOpen,
  onClose
}) => {
  const [eventos, setEventos] = useState<AuditoriaCobrancaEvento[]>([]);
  const [filtroTexto, setFiltroTexto] = useState<string>('');
  const [filtroCanal, setFiltroCanal] = useState<string>('TODOS');
  const [filtroResolucao, setFiltroResolucao] = useState<'TODOS' | 'PENDENTE' | 'RESOLVIDA'>('TODOS');

  useEffect(() => {
    if (isOpen) {
      carregarEventos();
    }
  }, [isOpen]);

  const carregarEventos = () => {
    setEventos(NotificacaoCobrancaService.getHistoricoAuditoria());
  };

  const handleMarcarResolvida = (eventoId: string) => {
    NotificacaoCobrancaService.marcarPendenciaResolvida(eventoId, 'Regularizado pelo operador de logística');
    carregarEventos();
  };

  const handleExportarCsv = () => {
    if (eventos.length === 0) {
      alert('Nenhum registro de auditoria para exportar.');
      return;
    }

    const headers = [
      'ID', 'Data/Hora', 'Contrato', 'Cliente', 'Etapa', 
      'Responsavel', 'Email', 'Canal', 'Escalonamento', 
      'Status Entrega', 'Status Resolucao', 'Tempo Resolucao (Horas)'
    ];

    const rows = eventos.map(e => [
      e.id,
      e.timestamp,
      e.contratoNumero,
      `"${(e.cliente || '').replace(/"/g, '""')}"`,
      e.etapa,
      `"${(e.responsavelNome || '').replace(/"/g, '""')}"`,
      e.responsavelEmail,
      e.canal,
      e.nivelEscalonamento,
      e.statusEntrega,
      e.statusResolucao,
      e.tempoAteResolucaoHoras || ''
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + 
      [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `auditoria_cobrancas_logistica_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  // Filtragem
  const eventosFiltrados = eventos.filter(e => {
    const matchTexto = 
      e.contratoNumero.toLowerCase().includes(filtroTexto.toLowerCase()) ||
      (e.cliente || '').toLowerCase().includes(filtroTexto.toLowerCase()) ||
      (e.responsavelNome || '').toLowerCase().includes(filtroTexto.toLowerCase()) ||
      e.descricaoPendencia.toLowerCase().includes(filtroTexto.toLowerCase());

    const matchCanal = filtroCanal === 'TODOS' || e.canal === filtroCanal;
    const matchResolucao = filtroResolucao === 'TODOS' || e.statusResolucao === filtroResolucao;

    return matchTexto && matchCanal && matchResolucao;
  });

  const totalEventos = eventos.length;
  const totalResolvidas = eventos.filter(e => e.statusResolucao === 'RESOLVIDA').length;
  const totalPendentes = totalEventos - totalResolvidas;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden text-slate-800 dark:text-slate-200">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Trilha de Auditoria de Cobranças & Resoluções
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registro imutável de quem foi cobrado, canal utilizado, pendências e tempo até resolução
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resumo Rápido de Auditoria */}
        <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 bg-slate-100/60 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-center py-2.5">
          <div>
            <span className="text-[11px] text-slate-500 uppercase font-semibold">Total de Cobranças</span>
            <p className="text-base font-extrabold text-slate-900 dark:text-white">{totalEventos}</p>
          </div>
          <div>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 uppercase font-semibold">Pendências em Aberto</span>
            <p className="text-base font-extrabold text-amber-600 dark:text-amber-400">{totalPendentes}</p>
          </div>
          <div>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold">Pendências Resolvidas</span>
            <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">{totalResolvidas}</p>
          </div>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[280px]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por contrato, cliente, responsável..."
                value={filtroTexto}
                onChange={(e) => setFiltroTexto(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
            <select
              value={filtroCanal}
              onChange={(e) => setFiltroCanal(e.target.value)}
              className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="TODOS">Todos os Canais</option>
              <option value="M365_GRAPH_EMAIL">E-mail (Microsoft Graph)</option>
              <option value="WHATSAPP_DIRETO">WhatsApp Direto</option>
              <option value="WHATSAPP_GRUPO">Grupo de WhatsApp</option>
            </select>
            <select
              value={filtroResolucao}
              onChange={(e) => setFiltroResolucao(e.target.value as any)}
              className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="TODOS">Todas as Resoluções</option>
              <option value="PENDENTE">Em Aberto</option>
              <option value="RESOLVIDA">Resolvidas</option>
            </select>
          </div>

          <button
            onClick={handleExportarCsv}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        </div>

        {/* Tabela de Eventos */}
        <div className="flex-1 overflow-y-auto p-4">
          {eventosFiltrados.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">Nenhum evento de cobrança registrado na trilha de auditoria até o momento.</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Disparos realizados via Microsoft Graph ou WhatsApp serão logados aqui automaticamente.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500">
                    <th className="p-3">Data / Hora</th>
                    <th className="p-3">Contrato / Cliente</th>
                    <th className="p-3">Etapa & Pendência</th>
                    <th className="p-3">Responsável</th>
                    <th className="p-3">Canal & Escalonamento</th>
                    <th className="p-3">Status Resolução</th>
                    <th className="p-3 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {eventosFiltrados.map((evento) => (
                    <tr key={evento.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(evento.timestamp).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-slate-900 dark:text-white">#{evento.contratoNumero}</span>
                        <p className="text-[11px] text-slate-500 truncate max-w-[160px]">{evento.cliente}</p>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {evento.etapa}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]" title={evento.descricaoPendencia}>
                          {evento.descricaoPendencia}
                        </p>
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{evento.responsavelNome}</span>
                        <p className="text-[10px] text-slate-400 truncate max-w-[140px]">{evento.responsavelEmail}</p>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 mb-1">
                          {evento.canal === 'M365_GRAPH_EMAIL' ? (
                            <span className="flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                              <Mail className="w-3 h-3" /> M365 Mail
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              <MessageSquare className="w-3 h-3" /> WhatsApp
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {evento.nivelEscalonamento.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="p-3">
                        {evento.statusResolucao === 'RESOLVIDA' ? (
                          <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Resolvida ({evento.tempoAteResolucaoHoras || 1}h)</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Em Aberto</span>
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        {evento.statusResolucao !== 'RESOLVIDA' && (
                          <button
                            onClick={() => handleMarcarResolvida(evento.id)}
                            className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                            title="Marcar pendência como resolvida"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Auditoria em conformidade com as regras corporativas TALOS / CAPRI NEXUS</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

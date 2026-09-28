import React, { useState } from 'react';
import {
  Tag,
  Printer,
  Plus,
  CheckCircle2,
  Clock,
  User,
  Truck,
  FileText,
  Layers,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { FieldCargoTicket, ServicePriceItem } from '../types';
import { formatDateBr, formatNumber } from '../utils';

interface MovimentacaoEtiquetaTabProps {
  tickets: FieldCargoTicket[];
  priceTable: ServicePriceItem[];
  onOpenNewTicketModal: () => void;
  onConvertTicketToRecord: (ticket: FieldCargoTicket) => void;
}

export const MovimentacaoEtiquetaTab: React.FC<MovimentacaoEtiquetaTabProps> = ({
  tickets,
  priceTable,
  onOpenNewTicketModal,
  onConvertTicketToRecord
}) => {
  const [printMode, setPrintMode] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              ETIQUETA • FICHA DE CAMPO (DOCA)
            </span>
            <span className="text-xs text-slate-500">Origem Física dos Dados F_060</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Tag className="text-amber-500" size={20} />
            Controle de Etiquetas & Apontamento no Ato da Operação
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Preenchida na doca/pátio no momento do carregamento ou descarregamento e assinada pelo conferente.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
          >
            <Printer size={15} />
            Imprimir Fichas em Branco (2 por Folha)
          </button>

          <button
            onClick={onOpenNewTicketModal}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={16} />
            Nova Etiqueta de Campo
          </button>
        </div>
      </div>

      {/* Grid of Tickets / Printable Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1 print:gap-8">
        {tickets.map(ticket => (
          <div
            key={ticket.id}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border-2 border-slate-300 dark:border-slate-700 shadow-sm print:border-black print:shadow-none space-y-4 relative"
          >
            {/* Header of Ticket */}
            <div className="flex items-start justify-between border-b-2 border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  Capricornio COFFEES • ARMAZÉM
                </div>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  ETIQUETA DE MOVIMENTAÇÃO DE CARGA
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  Formulário Controlado: F_060 (Ver.02)
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Nº Ficha</span>
                <span className="text-lg font-black font-mono text-amber-600 dark:text-amber-400">
                  #{ticket.ticketNumber}
                </span>
              </div>
            </div>

            {/* Main Fields Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Data da Operação</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{formatDateBr(ticket.date)}</span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Setor Operacional</span>
                <span className="font-bold text-slate-900 dark:text-white">{ticket.sector}</span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 col-span-2">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Serviço / Atividade</span>
                <span className="font-bold text-slate-900 dark:text-white block">
                  [{ticket.serviceCode}] {ticket.serviceName}
                </span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Quantidade Movimentada</span>
                <span className="font-black text-slate-900 dark:text-white font-mono text-sm">
                  {formatNumber(ticket.quantity)} {ticket.unit}
                </span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Nº de Movimentadores</span>
                <span className="font-black text-slate-900 dark:text-white font-mono text-sm">
                  {ticket.collaboratorsCount} colaboradores
                </span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Após 17h (Hora Extra)</span>
                <span className={`font-bold ${ticket.isAfter17h ? 'text-rose-600 dark:text-rose-400 font-black' : 'text-slate-700 dark:text-slate-300'}`}>
                  {ticket.isAfter17h ? 'SIM (+50%)' : 'NÃO (Padrão)'}
                </span>
              </div>

              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Placa / Motorista</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 truncate block">
                  {ticket.truckPlate || '—'} {ticket.driverName ? `(${ticket.driverName})` : ''}
                </span>
              </div>
            </div>

            {/* Notes */}
            {ticket.notes && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800/40 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                Obs: {ticket.notes}
              </div>
            )}

            {/* Signatures Area */}
            <div className="pt-4 border-t-2 border-dashed border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-4 text-center">
              <div>
                <div className="h-8 border-b border-slate-400 flex items-end justify-center pb-1">
                  <span className="text-[10px] font-mono text-slate-400 italic">
                    {ticket.responsibleName}
                  </span>
                </div>
                <span className="text-[9px] font-bold uppercase text-slate-400 block mt-1">
                  Responsável / Conferente
                </span>
              </div>

              <div>
                <div className="h-8 border-b border-slate-400 flex items-end justify-center pb-1">
                  <span className="text-[10px] font-mono text-emerald-600 font-bold">
                    ✓ {ticket.signatureStatus}
                  </span>
                </div>
                <span className="text-[9px] font-bold uppercase text-slate-400 block mt-1">
                  Líder da Equipe / Diaristas
                </span>
              </div>
            </div>

            {/* Conversion to REGISTROS Button */}
            <div className="pt-2 flex items-center justify-between print:hidden">
              <span className="text-[10px] text-slate-400">
                ID Sistema: {ticket.id}
              </span>
              <button
                onClick={() => onConvertTicketToRecord(ticket)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-500/30 transition-colors flex items-center gap-1.5"
              >
                <span>Lançar em REGISTROS</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

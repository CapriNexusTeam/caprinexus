import React, { useState, useMemo } from 'react';
import {
  Building2,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  FileText,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Download,
  Search
} from 'lucide-react';
import {
  ThirdPartyMovement,
  ClientMovementSummary
} from '../types';
import { REBENEFICIO_MACHINES } from '../mockData';

interface ExtratoClienteTabProps {
  movements: ThirdPartyMovement[];
}

export const ExtratoClienteTab: React.FC<ExtratoClienteTabProps> = ({ movements }) => {
  const [selectedClient, setSelectedClient] = useState<string>('Capal');

  // Available clients
  const clientsList = useMemo(() => {
    const set = new Set<string>();
    movements.forEach(m => {
      if (m.client) set.add(m.client);
    });
    return Array.from(set);
  }, [movements]);

  // Summaries per client
  const clientSummaries: ClientMovementSummary[] = useMemo(() => {
    return clientsList.map(clientName => {
      const clientMovs = movements.filter(m => m.client === clientName);
      let totalRecebido = 0;
      let totalRebeneficiado = 0;
      let totalPilhaSimples = 0;
      let totalEmbarcado = 0;
      let totalPL = 0;
      let totalSDP = 0;
      let totalCLASS = 0;
      let totalMESA = 0;
      let totalSEL = 0;
      let lotesIncompletosCount = 0;

      clientMovs.forEach(m => {
        if (m.entradaQtd) totalRecebido += m.entradaQtd;
        if (m.pilhaSimplesQtd) totalPilhaSimples += m.pilhaSimplesQtd;
        if (m.saidaEmbarqueQtd) totalEmbarcado += m.saidaEmbarqueQtd;
        if (m.service === 'Rebenefício') totalRebeneficiado += m.qtdSacas;
        if (m.pl) totalPL += m.pl;
        if (m.sdp) totalSDP += m.sdp;
        if (m.class) totalCLASS += m.class;
        if (m.mesa) totalMESA += m.mesa;
        if (m.sel) totalSEL += m.sel;
        if (m.incompleteWarning) lotesIncompletosCount++;
      });

      const saldoAtualSacas = totalRecebido - totalEmbarcado;

      return {
        client: clientName,
        totalRecebido,
        totalRebeneficiado,
        totalPilhaSimples,
        totalEmbarcado,
        saldoAtualSacas,
        totalPL,
        totalSDP,
        totalCLASS,
        totalMESA,
        totalSEL,
        totalLotes: clientMovs.length,
        lotesIncompletosCount
      };
    });
  }, [movements, clientsList]);

  // Active summary
  const currentSummary = useMemo(() => {
    return clientSummaries.find(s => s.client === selectedClient) || clientSummaries[0];
  }, [clientSummaries, selectedClient]);

  // Lotes do cliente selecionado
  const clientMovements = useMemo(() => {
    return movements.filter(m => m.client === selectedClient);
  }, [movements, selectedClient]);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              AUDITORIA & FATURAMENTO
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Building2 className="text-amber-500" size={20} />
            Extrato Consolidado por Cliente (Capal / Eisa)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Comprovante operacional de serviços prestados (armazenamento, rebenefício por máquina e embarques) para faturamento e auditoria externa.
          </p>
        </div>

        {/* Client Selector Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {clientsList.map(c => (
            <button
              key={c}
              onClick={() => setSelectedClient(c)}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                selectedClient === c
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {currentSummary && (
        <>
          {/* Main KPI Cards for Selected Client */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Total Recebido no Armazém
              </span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                {currentSummary.totalRecebido.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sacas</span>
              </p>
              <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-1">
                <ArrowDownLeft size={13} />
                <span>Entradas confirmadas</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Total Rebeneficiado
              </span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                {currentSummary.totalRebeneficiado.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sacas</span>
              </p>
              <div className="flex items-center gap-1 text-[11px] text-amber-600 font-semibold mt-1">
                <Layers size={13} />
                <span>Linha de 5 máquinas</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Total Embarcado / Expedido
              </span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                {currentSummary.totalEmbarcado.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sacas</span>
              </p>
              <div className="flex items-center gap-1 text-[11px] text-indigo-600 font-semibold mt-1">
                <ArrowUpRight size={13} />
                <span>Saídas de contêineres / caminhões</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-amber-300 dark:border-amber-700/60 shadow-2xs bg-amber-500/5">
              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                Saldo Atual em Estoque
              </span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
                {currentSummary.saldoAtualSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sacas</span>
              </p>
              <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-1">
                <span>Disponível para embarque</span>
              </div>
            </div>
          </div>

          {/* Machine breakdown for this client */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3 flex items-center gap-2">
              <Layers size={16} className="text-amber-500" />
              Volume Processado por Máquina de Rebenefício — Cliente: {selectedClient}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500">PL (Pré-Limpeza)</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentSummary.totalPL.toLocaleString('pt-BR')} scs
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500">SDP (Sep. Pedras)</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentSummary.totalSDP.toLocaleString('pt-BR')} scs
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500">CLASS (Classificador)</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentSummary.totalCLASS.toLocaleString('pt-BR')} scs
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500">MESA (Mesa Densim.)</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentSummary.totalMESA.toLocaleString('pt-BR')} scs
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500">SEL (Eletrônica)</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentSummary.totalSEL.toLocaleString('pt-BR')} scs
                </p>
              </div>
            </div>
          </div>

          {/* Lotes do Cliente */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Histórico Cronológico de Lotes — {selectedClient} ({clientMovements.length} eventos)
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="p-2.5">Data</th>
                    <th className="p-2.5">Guia / Lote</th>
                    <th className="p-2.5">Serviço</th>
                    <th className="p-2.5 text-right">Qtd. Sacas</th>
                    <th className="p-2.5 text-right">ENT</th>
                    <th className="p-2.5 text-right">PS</th>
                    <th className="p-2.5 text-right">SD</th>
                    <th className="p-2.5">Observações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {clientMovements.map(m => (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-2.5 font-mono">{m.date}</td>
                      <td className="p-2.5 font-mono font-bold text-amber-600 dark:text-amber-400">
                        {m.guiaLote}
                      </td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                          {m.service}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">{m.qtdSacas}</td>
                      <td className="p-2.5 text-right font-mono text-emerald-600 font-bold">
                        {m.entradaQtd || '-'}
                      </td>
                      <td className="p-2.5 text-right font-mono text-blue-600 font-bold">
                        {m.pilhaSimplesQtd || '-'}
                      </td>
                      <td className="p-2.5 text-right font-mono text-indigo-600 font-bold">
                        {m.saidaEmbarqueQtd || '-'}
                      </td>
                      <td className="p-2.5 text-slate-500 text-[11px] max-w-sm truncate">
                        {m.notes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

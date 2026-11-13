import React from 'react';
import { X, Printer, Download, FileText, CheckCircle, AlertTriangle } from 'lucide-react';
import { RDVReport, Expense, MileageRecord } from '../types/rdv';
import { exportExpensesToCSV, downloadRDVReportPDF } from '../services/exportService';
import { getExpenseDisplayValues } from '../services/expenseFormatter';

interface RDVPrintViewProps {
  isOpen: boolean;
  onClose: () => void;
  rdv: RDVReport;
  expenses: Expense[];
  mileage: MileageRecord[];
}

export const RDVPrintView: React.FC<RDVPrintViewProps> = ({
  isOpen,
  onClose,
  rdv,
  expenses,
  mileage
}) => {
  if (!isOpen) return null;

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = mileage.filter(m => m.rdvId === rdv.id);

  const totalExp = rdvExpenses.reduce((s, e) => s + e.totalAmount, 0);
  const totalMil = rdvMileage.reduce((s, m) => s + m.totalAmount, 0);
  const totalSpent = totalExp + totalMil;
  const advance = rdv.advanceAmount || 0;
  const balance = totalSpent - advance;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[96vh] animate-in zoom-in-95">
        {/* Actions Bar (hidden when printing) */}
        <div className="no-print px-6 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm font-bold">Visualização do Relatório para Impressão / PDF</h2>
            <p className="text-xs text-slate-300">Layout executivo formal para auditoria e arquivo contábil</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadRDVReportPDF(rdv, expenses, mileage)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Baixar PDF
            </button>
            <button
              onClick={() => exportExpensesToCSV(rdv, expenses, mileage)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" /> Exportar CSV
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir / Salvar PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer ml-2">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="flex-1 overflow-y-auto p-8 sm:p-12 bg-white text-slate-900 printable-document">
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-6 flex items-start justify-between">
            <div>
              <span className="text-xs font-bold tracking-widest uppercase text-blue-600 block">
                PRESTAÇÃO DE CONTAS CORPORATIVA
              </span>
              <h1 className="text-2xl font-black text-slate-900 mt-1">
                Relatório de Despesas de Viagem (RDV)
              </h1>
              <p className="text-sm text-slate-600 font-medium mt-0.5">{rdv.title}</p>
            </div>
            <div className="text-right">
              <span className="text-xl font-black text-slate-900 font-mono block">
                {rdv.code}
              </span>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded text-xs font-bold uppercase bg-slate-100 text-slate-800 border border-slate-200">
                Status: {rdv.status}
              </span>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block uppercase font-semibold text-[10px]">Colaborador</span>
              <span className="font-bold text-slate-900 text-sm">{rdv.employeeName}</span>
              <span className="text-slate-500 block">{rdv.employeeEmail}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase font-semibold text-[10px]">Centro de Custo / Dep.</span>
              <span className="font-bold text-slate-900">{rdv.costCenter || rdv.department}</span>
              <span className="text-slate-500 block">{rdv.department}</span>
            </div>
            <div>
              <span className="text-slate-500 block uppercase font-semibold text-[10px]">Destino</span>
              <span className="font-bold text-slate-900">{rdv.destination}</span>
              {rdv.project && <span className="text-slate-500 block">Proj: {rdv.project}</span>}
            </div>
            <div>
              <span className="text-slate-500 block uppercase font-semibold text-[10px]">Período da Viagem</span>
              <span className="font-bold text-slate-900">
                {rdv.departureDate} até {rdv.returnDate}
              </span>
            </div>
          </div>

          {/* Expenses Table */}
          <div className="mt-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Despesas Realizadas com Comprovante Fiscal ({rdvExpenses.length})
            </h3>
            <table className="w-full text-xs text-left border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="p-2 border-r border-slate-200">Data</th>
                  <th className="p-2 border-r border-slate-200">Categoria</th>
                  <th className="p-2 border-r border-slate-200">Estabelecimento / Razão Social</th>
                  <th className="p-2 border-r border-slate-200">CNPJ</th>
                  <th className="p-2 border-r border-slate-200">Nº Nota Fiscal</th>
                  <th className="p-2 border-r border-slate-200">Forma Pagto</th>
                  <th className="p-2 text-right">Valor (R$)</th>
                </tr>
              </thead>
              <tbody>
                {rdvExpenses.map((exp, idx) => (
                  <tr key={exp.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    <td className="p-2 border-r border-slate-200 font-mono">{exp.date}</td>
                    <td className="p-2 border-r border-slate-200 font-medium">{exp.category}</td>
                    <td className="p-2 border-r border-slate-200 font-semibold">{exp.establishment}</td>
                    <td className="p-2 border-r border-slate-200 font-mono text-[11px] text-slate-600">
                      {exp.cnpj || '-'}
                    </td>
                    <td className="p-2 border-r border-slate-200 font-mono">{exp.receiptNumber || '-'}</td>
                    <td className="p-2 border-r border-slate-200 text-slate-600">{exp.paymentMethod}</td>
                    <td className="p-2 text-right font-bold text-slate-900">
                      {(() => {
                        const display = getExpenseDisplayValues(exp);
                        return (
                          <div>
                            <div>{display.primary}</div>
                            {display.secondary && (
                              <div className="text-[10px] text-slate-500 font-normal">
                                {display.secondary} {display.rateInfo ? `(${display.rateInfo})` : ''}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mileage Table if applicable */}
          {rdvMileage.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                Deslocamentos / Quilometragem (Km Rodado)
              </h3>
              <table className="w-full text-xs text-left border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="p-2 border-r border-slate-200">Data</th>
                    <th className="p-2 border-r border-slate-200">Trecho Percorrido</th>
                    <th className="p-2 border-r border-slate-200">Motivo</th>
                    <th className="p-2 border-r border-slate-200 text-center">Distância</th>
                    <th className="p-2 border-r border-slate-200 text-right">Tarifa/Km</th>
                    <th className="p-2 text-right">Total (R$)</th>
                  </tr>
                </thead>
                <tbody>
                  {rdvMileage.map((m, idx) => (
                    <tr key={m.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="p-2 border-r border-slate-200 font-mono">{m.date}</td>
                      <td className="p-2 border-r border-slate-200 font-semibold">
                        {m.origin} ➔ {m.destination}
                      </td>
                      <td className="p-2 border-r border-slate-200 text-slate-600">{m.purpose}</td>
                      <td className="p-2 border-r border-slate-200 text-center font-bold">
                        {m.distanceKm} km
                      </td>
                      <td className="p-2 border-r border-slate-200 text-right">
                        R$ {m.ratePerKm.toFixed(2)}
                      </td>
                      <td className="p-2 text-right font-bold text-slate-900">
                        R$ {m.totalAmount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Financial Balance Summary Box */}
          <div className="mt-8 p-5 bg-slate-50 rounded-xl border-2 border-slate-300">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
              Conciliação Financeira Final do Relatório
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Total Despesas:</span>
                <span className="text-base font-bold text-slate-900">R$ {totalExp.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Total Km Rodado:</span>
                <span className="text-base font-bold text-slate-900">R$ {totalMil.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Adiantamento Concedido:</span>
                <span className="text-base font-bold text-slate-900">R$ {advance.toFixed(2)}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-300">
                <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-600">
                  {balance >= 0 ? 'Saldo a Reembolsar:' : 'Saldo a Devolver à Empresa:'}
                </span>
                <span
                  className={`text-lg font-black ${
                    balance >= 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  R$ {Math.abs(balance).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Signatures Area */}
          <div className="mt-14 pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
            <div>
              <div className="border-b border-slate-400 pb-1 mb-2">
                <span className="font-bold text-slate-900 block">{rdv.employeeName}</span>
              </div>
              <span>Colaborador Solicitante</span>
            </div>
            <div>
              <div className="border-b border-slate-400 pb-1 mb-2">
                <span className="font-bold text-slate-900 block">
                  {rdv.approvedBy || 'Gestão Imediata'}
                </span>
              </div>
              <span>Gestor / Aprovador</span>
            </div>
            <div>
              <div className="border-b border-slate-400 pb-1 mb-2">
                <span className="font-bold text-slate-900 block">Controladoria e Tesouraria</span>
              </div>
              <span>Auditoria Financeira</span>
            </div>
          </div>

          {/* Attached Receipts Gallery */}
          {rdvExpenses.some(e => e.receiptImageUrl) && (
            <div className="mt-12 pt-6 border-t border-slate-300">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-4">
                Anexos: Comprovantes Fiscais Digitalizados
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {rdvExpenses
                  .filter(e => e.receiptImageUrl)
                  .map(exp => (
                    <div
                      key={exp.id}
                      className="p-3 border border-slate-200 rounded-xl bg-slate-50 text-center"
                    >
                      <img
                        src={exp.receiptImageUrl}
                        alt={`Recibo ${exp.establishment}`}
                        className="max-h-48 mx-auto object-contain rounded border border-slate-200 shadow-xs mb-2"
                      />
                      <p className="text-[11px] font-bold text-slate-800 truncate">
                        {exp.establishment}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {exp.date} — {getExpenseDisplayValues(exp).primary}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

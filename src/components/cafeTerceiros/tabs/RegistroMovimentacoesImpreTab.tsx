import React, { useRef } from 'react';
import {
  Printer,
  FileSpreadsheet,
  Layers,
  Building2,
  Calendar,
  CheckSquare
} from 'lucide-react';
import { REBENEFICIO_MACHINES } from '../mockData';

export const RegistroMovimentacoesImpreTab: React.FC = () => {
  const printAreaRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  // Generate 25 blank lines for field clipboards
  const blankRows = Array.from({ length: 22 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Printer className="text-amber-500" size={18} />
            REGISTRO_DE_MOVIMENTAÇÕES_IMPRE — Versão para Impressão e Prancheta
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formulário em branco conforme modelo controlado F_057 para anotação manual na doca antes do lançamento no sistema.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-2 shadow-sm"
        >
          <Printer size={16} />
          <span>Imprimir Formulário</span>
        </button>
      </div>

      {/* Printable Sheet Canvas */}
      <div
        ref={printAreaRef}
        className="bg-white text-slate-950 p-6 sm:p-8 rounded-2xl border border-slate-300 shadow-lg max-w-5xl mx-auto font-sans print:p-0 print:border-none print:shadow-none"
      >
        {/* Document Header */}
        <div className="border-2 border-slate-900 p-4 rounded-lg mb-4">
          <div className="flex items-center justify-between border-b border-slate-300 pb-3 mb-3">
            <div>
              <div className="text-lg font-black tracking-tight uppercase">
                Capricornio COFFEES
              </div>
              <div className="text-xs font-bold text-slate-600">
                SISTEMA DE GESTÃO DA QUALIDADE • ARMAZÉM e REBENEFÍCIO
              </div>
            </div>

            <div className="text-right">
              <div className="inline-block px-3 py-1 bg-slate-900 text-white font-mono font-black text-xs rounded">
                CÓDIGO: F_057
              </div>
              <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                VER. 00 – 17/02/2026
              </div>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-base font-black uppercase tracking-wider text-slate-900">
              LIVRO DE CONTROLE DE MOVIMENTAÇÃO DE CAFÉ DE TERCEIROS (F_057)
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Recebimento, Rebenefício Máquina a Máquina, Pilha Simples e Embarque
            </p>
          </div>

          {/* Context Fill-in boxes */}
          <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-slate-200 text-xs">
            <div>
              <span className="font-bold text-slate-700">MÊS / ANO: </span>
              <span className="inline-block border-b border-slate-900 w-28"></span>
            </div>
            <div>
              <span className="font-bold text-slate-700">CLIENTE / PARCEIRO: </span>
              <span className="inline-block border-b border-slate-900 w-28"></span>
            </div>
            <div>
              <span className="font-bold text-slate-700">SETOR / DOCA: </span>
              <span className="inline-block border-b border-slate-900 w-28"></span>
            </div>
          </div>
        </div>

        {/* Machine Legend in Form */}
        <div className="bg-slate-100 border border-slate-300 p-2.5 rounded-lg mb-4 text-[11px]">
          <div className="font-bold text-slate-900 mb-1">
            LEGENDA DAS MÁQUINAS DE REBENEFÍCIO (COLUNAS J a N):
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono">
            {REBENEFICIO_MACHINES.map(m => (
              <div key={m.code} className="bg-white p-1 rounded border border-slate-200 text-center">
                <span className="font-bold text-slate-900">{m.code}:</span> {m.name}
              </div>
            ))}
          </div>
        </div>

        {/* Table Blank Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-900">
            <thead>
              <tr className="bg-slate-200 text-slate-900 border-b border-slate-900">
                <th className="border border-slate-900 p-1.5 w-6 text-center">#</th>
                <th className="border border-slate-900 p-1.5 w-16 text-center">DATA</th>
                <th className="border border-slate-900 p-1.5 w-20 text-center">CLIENTE</th>
                <th className="border border-slate-900 p-1.5 w-20 text-center">GUIA/LOTE</th>
                <th className="border border-slate-900 p-1.5 w-20 text-center">SERVIÇO</th>
                <th className="border border-slate-900 p-1.5 w-14 text-center">QTD SACAS</th>
                {/* ENT, PS, SD */}
                <th className="border border-slate-900 p-1.5 w-10 text-center bg-slate-100">ENT</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center bg-slate-100">PS</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center bg-slate-100">SD</th>
                {/* Machines */}
                <th className="border border-slate-900 p-1.5 w-10 text-center">PL</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center">SDP</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center">CLASS</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center">MESA</th>
                <th className="border border-slate-900 p-1.5 w-10 text-center">SEL</th>
                <th className="border border-slate-900 p-1.5 text-center">OBSERVAÇÕES / DOCA</th>
              </tr>
            </thead>
            <tbody>
              {blankRows.map(rowNum => (
                <tr key={rowNum} className="h-7 border-b border-slate-400">
                  <td className="border border-slate-400 text-center text-slate-500 font-mono text-[9px]">
                    {rowNum}
                  </td>
                  <td className="border border-slate-400 text-center font-mono">/&nbsp;&nbsp;&nbsp;&nbsp;/</td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400 text-center text-slate-400 font-mono text-[9px]">-</td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400 bg-slate-50 text-center text-slate-400 font-mono text-[9px]">-</td>
                  <td className="border border-slate-400 bg-slate-50 text-center text-slate-400 font-mono text-[9px]">-</td>
                  <td className="border border-slate-400 bg-slate-50 text-center text-slate-400 font-mono text-[9px]">-</td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                  <td className="border border-slate-400"></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signatures & Footer */}
        <div className="grid grid-cols-2 gap-8 mt-8 pt-4 text-xs">
          <div className="text-center">
            <div className="border-b border-slate-900 mb-1.5 mx-8"></div>
            <span className="font-bold">Conferente / Responsável do Apontamento</span>
            <div className="text-[10px] text-slate-500">Assinatura e Data</div>
          </div>
          <div className="text-center">
            <div className="border-b border-slate-900 mb-1.5 mx-8"></div>
            <span className="font-bold">Supervisor de Armazém e Qualidade</span>
            <div className="text-[10px] text-slate-500">Visto e Liberação</div>
          </div>
        </div>
      </div>
    </div>
  );
};

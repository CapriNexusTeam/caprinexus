import React, { useRef, useState } from 'react';
import {
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  Building2,
  CalendarCheck,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { FeriasRecord } from '../types';

interface AvisoFeriasTabProps {
  ferias: FeriasRecord[];
}

export const AvisoFeriasTab: React.FC<AvisoFeriasTabProps> = ({ ferias }) => {
  const [selectedColabId, setSelectedColabId] = useState<string>(
    ferias.find(f => f.inicioFerias)?.id || ferias[0]?.id || ''
  );

  const selectedColab = ferias.find(f => f.id === selectedColabId) || ferias[0];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-black bg-amber-500 text-slate-950 shadow-xs">
              AVISO DE FÉRIAS (CLT ART. 135)
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Comunicação Legal Prévia & Conformidade Trabalhista
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <FileText className="text-amber-500" size={20} />
            Aviso de Férias 2026 — Emissão de Documento Formal
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Geração do comunicado oficial de concessão de férias com antecedência mínima legal de 30 dias, status de aprovação de RH e campos para assinatura.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedColabId}
            onChange={e => setSelectedColabId(e.target.value)}
            className="p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-900 dark:text-white"
          >
            {ferias.map(f => (
              <option key={f.id} value={f.id}>
                {f.colaborador} ({f.setor})
              </option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors flex items-center gap-2 shadow-sm"
          >
            <Printer size={16} />
            <span>Imprimir Aviso</span>
          </button>
        </div>
      </div>

      {/* Formal Document Layout */}
      {selectedColab && (
        <div className="bg-white text-slate-950 p-8 rounded-2xl border border-slate-300 shadow-xl max-w-4xl mx-auto font-sans print:p-0 print:border-none print:shadow-none space-y-6">
          {/* Company & Document Header */}
          <div className="border-2 border-slate-900 p-4 rounded-xl text-center">
            <div className="text-xl font-black uppercase tracking-tight">
              Capricornio COFFEES
            </div>
            <div className="text-xs font-bold text-slate-600 uppercase">
              DEPARTAMENTO DE RECURSOS HUMANOS • ARMAZÉM GERAL
            </div>
            <div className="mt-3 pt-3 border-t border-slate-300">
              <h1 className="text-base font-black uppercase tracking-wider text-slate-900">
                COMUNICADO OFICIAL DE AVISO PRÉVIO DE FÉRIAS
              </h1>
              <div className="text-[11px] text-slate-600">
                Conforme Artigo 135 da Consolidação das Leis do Trabalho (CLT)
              </div>
            </div>
          </div>

          {/* Colaborador Context Data */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="font-bold text-slate-500 block">COLABORADOR:</span>
              <span className="text-sm font-black text-slate-900">{selectedColab.colaborador}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">SETOR / DEPARTAMENTO:</span>
              <span className="text-sm font-bold text-slate-900">{selectedColab.setor}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">DATA DE ADMISSÃO:</span>
              <span className="font-mono font-bold text-slate-900">{selectedColab.admissao}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">STATUS DA APROVAÇÃO:</span>
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 size={14} />
                {selectedColab.aprovadoAviso ? 'APROVADO PELO RH & GESTÃO' : 'PENDENTE DE APROVAÇÃO'}
              </span>
            </div>
          </div>

          {/* Formal Body Text */}
          <div className="text-xs leading-relaxed space-y-3 text-slate-800 text-justify">
            <p>
              Vimos por meio deste comunicar-lhe que, nos termos da legislação trabalhista vigente, ser-lhe-á concedido o gozo de suas férias regulamentares relativas ao período aquisitivo de trabalho, a serem usufruídas no cronograma abaixo estipulado:
            </p>

            <div className="bg-slate-100 p-4 rounded-xl border border-slate-300 font-mono text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="font-bold">DATA DE INÍCIO DO GOZO:</span>
                <span className="font-black text-slate-900">{selectedColab.inicioFerias || 'A DEFINIR'}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold">DURAÇÃO DAS FÉRIAS:</span>
                <span>{selectedColab.diasGozados} DIAS CORRIDOS {selectedColab.abonoPecuniario ? '(+ 10 DIAS DE ABONO PECUNIÁRIO)' : ''}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold">DATA PREVISTA DE RETORNO AO TRABALHO:</span>
                <span className="font-black text-blue-700">
                  {selectedColab.diasGozados === 20 ? selectedColab.retorno20Dias : selectedColab.retorno30Dias || 'A DEFINIR'}
                </span>
              </div>
            </div>

            <p>
              Solicitamos a gentileza de apresentar sua Carteira de Trabalho e Previdência Social (CTPS) física ou digital ao Departamento de Recursos Humanos com antecedência mínima de 48 horas do início das férias para as devidas anotações legais, bem como o comprovante de pagamento que será efetuado em até 2 (dois) dias antes do início do respectivo período.
            </p>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-12 text-xs">
            <div className="text-center">
              <div className="border-b border-slate-900 mb-1.5 mx-6"></div>
              <span className="font-bold">Capricornio Coffees — Armazém Geral</span>
              <div className="text-[10px] text-slate-500">Recursos Humanos / Gestor Imediato</div>
            </div>

            <div className="text-center">
              <div className="border-b border-slate-900 mb-1.5 mx-6"></div>
              <span className="font-bold">{selectedColab.colaborador}</span>
              <div className="text-[10px] text-slate-500">Ciente do Empregado — Data: ____/____/2026</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

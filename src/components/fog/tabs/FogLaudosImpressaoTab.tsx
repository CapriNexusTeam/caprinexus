import React, { useState } from 'react';
import { FogApplication, FOG_DOCUMENT_CODE, FOG_DOCUMENT_REV, FOG_DOCUMENT_TITLE } from '../types';
import { Printer, ShieldCheck, FileCheck, CheckCircle2 } from 'lucide-react';

interface FogLaudosImpressaoTabProps {
  applications: FogApplication[];
  selectedApp?: FogApplication | null;
}

export const FogLaudosImpressaoTab: React.FC<FogLaudosImpressaoTabProps> = ({
  applications,
  selectedApp: initialSelectedApp,
}) => {
  const safeApps = Array.isArray(applications) ? applications : [];
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedApp ? initialSelectedApp.id : (safeApps[0]?.id || '')
  );

  const selected = safeApps.find(a => a.id === selectedId) || safeApps[0];

  const handlePrint = () => {
    window.print();
  };

  if (!selected) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <p className="text-xs text-slate-500">Nenhuma aplicação registrada para emissão de laudo.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-reveal-down w-full">
      {/* Selector & Print Controls (Hidden on Print) */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileCheck className="text-amber-500" size={18} />
            <span>Laudo Técnico & Certificado de Termonebulização / Desinfestação</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Documento de rastreabilidade sanitária e conformidade para auditorias de clientes e SGQ.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 font-medium"
          >
            {applications.map(a => (
              <option key={a.id} value={a.id}>
                {a.data.split('-').reverse().join('/')} — {a.galpaoSetor} ({a.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer size={15} />
            <span>Imprimir Laudo Técnico</span>
          </button>
        </div>
      </div>

      {/* Printable Certificate Box (A4 Styled) */}
      <div className="bg-white text-slate-900 p-8 rounded-xl border-2 border-slate-800 shadow-md max-w-4xl mx-auto print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:max-w-none">

        {/* Header Documento Controlado */}
        <div className="border-2 border-slate-800 mb-6">
          <div className="grid grid-cols-12 divide-x-2 divide-slate-800 text-xs">
            <div className="col-span-3 p-3 flex flex-col items-center justify-center text-center bg-slate-50">
              <span className="font-black text-sm tracking-wider uppercase">CAPRI NEXUS</span>
              <span className="text-[10px] text-slate-500 font-semibold">Manejo Integrado de Pragas</span>
            </div>

            <div className="col-span-6 p-3 flex flex-col items-center justify-center text-center">
              <span className="font-black text-sm sm:text-base uppercase tracking-tight">
                CERTIFICADO DE EXECUÇÃO DE FOG E DESINFESTAÇÃO
              </span>
              <span className="text-[11px] font-bold text-slate-600">
                Laudo Técnico Sanitário de Armazenagem de Café
              </span>
            </div>

            <div className="col-span-3 p-2.5 flex flex-col justify-center text-[11px] font-mono space-y-0.5 bg-slate-50">
              <div><span className="font-bold">Código:</span> {FOG_DOCUMENT_CODE}</div>
              <div><span className="font-bold">Revisão:</span> {FOG_DOCUMENT_REV}</div>
              <div><span className="font-bold">Nº OS:</span> {selected.ordemServico || 'OS-FOG-2026'}</div>
              <div><span className="font-bold">Status:</span> {selected.status}</div>
            </div>
          </div>
        </div>

        {/* Certificate Body */}
        <div className="space-y-4 text-xs">
          {/* Identificação do Local */}
          <div className="border border-slate-300 rounded-lg p-4 bg-slate-50">
            <h4 className="font-black text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1 mb-3">
              1. Identificação do Setor Tratado
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-500 block text-[10px]">Local / Galpão:</span>
                <span className="font-bold text-slate-900">{selected.galpaoSetor}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Cubagem / Volume:</span>
                <span className="font-mono font-bold text-slate-900">{selected.volumeM3.toLocaleString('pt-BR')} m³</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Data de Realização:</span>
                <span className="font-mono font-bold text-slate-900">{selected.data.split('-').reverse().join('/')}</span>
              </div>
            </div>
          </div>

          {/* Dados Técnicos da Aplicação */}
          <div className="border border-slate-300 rounded-lg p-4">
            <h4 className="font-black text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1 mb-3">
              2. Parâmetros Químicos e Operacionais
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-500 block text-[10px]">Método:</span>
                <span className="font-bold text-slate-900">{selected.metodo}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Princípio Ativo / Produto:</span>
                <span className="font-bold text-slate-900">{selected.produtoQuimico}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Lote / Validade:</span>
                <span className="font-mono font-bold text-slate-900">{selected.loteProduto} {selected.validadeProduto ? `(${selected.validadeProduto})` : ''}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Dosagem Aplicada:</span>
                <span className="font-bold text-slate-900">{selected.dosagem}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Volume Total de Calda:</span>
                <span className="font-mono font-bold text-slate-900">{selected.volumeCaldaLitros} Litros</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Carreador:</span>
                <span className="font-bold text-slate-900">{selected.carreador}</span>
              </div>
            </div>
          </div>

          {/* Segurança e Reentrada */}
          <div className="border border-slate-300 rounded-lg p-4 bg-slate-50">
            <h4 className="font-black text-slate-900 uppercase text-[11px] border-b border-slate-200 pb-1 mb-3">
              3. Período de Vedação, Exaustão e Segurança
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-slate-500 block text-[10px]">Horário de Início:</span>
                <span className="font-mono font-bold text-slate-900">{selected.horaInicio || '18:00'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Tempo de Vedação:</span>
                <span className="font-mono font-bold text-slate-900">{selected.tempoVedacaoHoras} Horas</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Tempo de Exaustão:</span>
                <span className="font-mono font-bold text-slate-900">{selected.tempoExaustaoHoras} Horas</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Horário Seguro Reentrada:</span>
                <span className="font-mono font-bold text-emerald-700">{selected.horaReentrada || '10:00'}</span>
              </div>
            </div>

            {selected.observacoes && (
              <div className="mt-3 pt-2 border-t border-slate-200">
                <span className="text-slate-500 block text-[10px]">Observações Técnicas / Recomendações:</span>
                <p className="text-slate-800 font-medium italic mt-0.5">{selected.observacoes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Assinaturas */}
        <div className="grid grid-cols-2 gap-8 pt-8 mt-6 border-t-2 border-slate-800 text-xs">
          <div className="text-center">
            <div className="border-b border-slate-600 pb-1 mb-1 font-semibold">
              ________________________________________________________
            </div>
            <span className="font-bold text-slate-800 block">{selected.responsavelTecnico}</span>
            <span className="text-[10px] text-slate-500">Responsável Técnico / Engenheiro Agrônomo</span>
          </div>

          <div className="text-center">
            <div className="border-b border-slate-600 pb-1 mb-1 font-semibold">
              ________________________________________________________
            </div>
            <span className="font-bold text-slate-800 block">Coordenação de Qualidade & Armazém</span>
            <span className="text-[10px] text-slate-500">Aceite e Liberação de Acesso Operacional</span>
          </div>
        </div>

      </div>
    </div>
  );
};

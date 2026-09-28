import React, { useState, useEffect } from 'react';
import { NcAcRecord } from '../../../types/ncAcTypes';
import { 
  Printer, 
  Search, 
  ShieldCheck, 
  AlertTriangle, 
  Clock, 
  MinusCircle, 
  ExternalLink,
  ClipboardCheck,
  Calendar,
  CheckCircle2
} from 'lucide-react';

interface NcAcReportPrintTabProps {
  records: NcAcRecord[];
  selectedRecordId?: string | null;
}

const STAGE_NUMERIC_LABELS: Record<string, string> = {
  aberto_tratamento: '02 - EM TRATAMENTO / INVESTIGAÇÃO',
  analise_causa: '03 - EM ANÁLISE DE CAUSA',
  verificacao_eficacia_1: '04 - VERIFICAÇÃO DE EFICÁCIA 1',
  verificacao_eficacia_2: '05 - VERIFICAÇÃO DE EFICÁCIA 2',
  concluidas: '06 - CONCLUÍDA & EFICAZ',
  encerradas: '06 - CONCLUÍDA & ENCERRADA',
};

export const NcAcReportPrintTab: React.FC<NcAcReportPrintTabProps> = ({
  records,
  selectedRecordId,
}) => {
  // Default to first record or selectedRecordId or NC-2026-013 if found
  const [currentId, setCurrentId] = useState<string>(() => {
    if (selectedRecordId) return selectedRecordId;
    const found013 = records.find(r => r.numRegistro === 'NC-2026-013');
    return found013 ? found013.id : (records[0]?.id || '');
  });

  useEffect(() => {
    if (selectedRecordId) {
      setCurrentId(selectedRecordId);
    }
  }, [selectedRecordId]);

  const currentRecord = records.find(r => r.id === currentId) || records[0];

  const handlePrint = () => {
    window.print();
  };

  if (!currentRecord) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
        <p className="text-slate-500 font-bold">Nenhum registro selecionado para impressão.</p>
      </div>
    );
  }

  const stageLabel = STAGE_NUMERIC_LABELS[currentRecord.etapaStatus] || '01 - ABERTURA REALIZADA';

  return (
    <div className="space-y-6">
      {/* Control Toolbar - Hidden when printing */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3 flex-1">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider shrink-0">
            Buscar Nº Registro:
          </label>
          <div className="relative flex-1 max-w-xs">
            <select
              value={currentId}
              onChange={e => setCurrentId(e.target.value)}
              className="w-full pl-3 pr-8 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-teal-500 text-teal-900 dark:text-teal-200 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            >
              {records.map(r => (
                <option key={r.id} value={r.id}>
                  {r.numRegistro} - {r.atividade} ({r.departamento})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 active:bg-teal-950 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-teal-800/20 transition-all cursor-pointer"
          >
            <Printer size={16} />
            <span>Gerar Impressão</span>
          </button>
        </div>
      </div>

      {/* Official Printable Report Document Card */}
      <div 
        id="nc-ac-printable-document"
        className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl shadow-md border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 max-w-5xl mx-auto"
      >
        {/* Document Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-teal-900">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-900 text-white">
              <ClipboardCheck size={28} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-teal-950 uppercase">
                RELATÓRIO – NÃO CONFORMIDADE / AÇÃO CORRETIVA
              </h1>
              <p className="text-xs text-slate-600 font-bold uppercase tracking-wider mt-0.5">
                Sistema de Gestão da Qualidade (Ref. F.010)
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-600">
            <div className="font-semibold">Data do Relatório</div>
            <div className="font-bold text-slate-900">
              {new Date().toLocaleDateString('pt-BR')} {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {/* Top Status & Summary Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-5 items-start">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase">Buscar Nº Registro:</span>
              <span className="px-3 py-1 bg-teal-50 border border-teal-600 rounded-lg text-sm font-black text-teal-950">
                {currentRecord.numRegistro}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase">Status Atual:</span>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-900 text-white rounded-lg text-xs font-black tracking-wide">
                <ShieldCheck size={14} />
                <span>{stageLabel}</span>
              </div>
            </div>
          </div>

          {/* Right Summary Card (RESUMO DE STATUS) */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 text-xs space-y-2">
            <div className="font-black text-slate-800 uppercase tracking-wider text-center border-b border-slate-200 pb-1.5">
              RESUMO DE STATUS
            </div>
            
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-slate-600 font-semibold">
                <AlertTriangle size={13} className="text-orange-600" />
                Gravidade
              </span>
              <span className="font-bold text-slate-900">{currentRecord.gravidade}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-slate-600 font-semibold">
                <Clock size={13} className="text-blue-600" />
                Status Eficácia 1
              </span>
              <span className="font-bold text-slate-900">{currentRecord.eficacia1Status || 'Pendente'}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-slate-600 font-semibold">
                <MinusCircle size={13} className="text-slate-400" />
                Status Eficácia 2
              </span>
              <span className="font-bold text-slate-900">{currentRecord.eficacia2Status || '—'}</span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
              <span className="flex items-center gap-1 text-slate-600 font-semibold">
                <Clock size={13} className="text-rose-600" />
                Situação do Prazo
              </span>
              <span className={`font-black ${
                currentRecord.situacaoPrazo === 'Em Atraso' ? 'text-rose-600' : 'text-emerald-700'
              }`}>
                {currentRecord.situacaoPrazo}
              </span>
            </div>
          </div>
        </div>

        {/* Section 1: IDENTIFICAÇÃO */}
        <div className="border border-slate-200 rounded-xl mb-4 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950 flex items-center gap-2">
            <span>1. IDENTIFICAÇÃO</span>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-y-3 gap-x-4 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Nº Registro</span>
              <span className="font-bold text-slate-900">{currentRecord.numRegistro}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Tipo</span>
              <span className="font-bold text-slate-900">{currentRecord.tipo}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Data Abertura</span>
              <span className="font-bold text-slate-900">
                {currentRecord.dataAbertura ? new Date(currentRecord.dataAbertura + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Emitente</span>
              <span className="font-bold text-slate-900">{currentRecord.emitente}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Departamento Emitente</span>
              <span className="font-bold text-slate-900">{currentRecord.departamento}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Origem</span>
              <span className="font-bold text-slate-900">{currentRecord.origem}</span>
            </div>
            <div className="col-span-2">
              <span className="block text-[11px] text-slate-500 font-semibold">Atividade</span>
              <span className="font-bold text-slate-900">{currentRecord.atividade}</span>
            </div>
          </div>
        </div>

        {/* Section 2: DESCRIÇÃO DO DESVIO */}
        <div className="border border-slate-200 rounded-xl mb-4 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950">
            2. DESCRIÇÃO DO DESVIO
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-xs">
            <div className="sm:col-span-2">
              <span className="block text-[11px] text-slate-500 font-semibold">O quê (descrição do desvio)</span>
              <span className="font-bold text-slate-900">{currentRecord.descricaoDesvio}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Onde</span>
              <span className="font-bold text-slate-900">{currentRecord.onde}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Quando</span>
              <span className="font-bold text-slate-900">{currentRecord.quando || '-'}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Quantidade / Lote Afetado</span>
              <span className="font-bold text-slate-900">{currentRecord.quantidadeLoteAfetado || 'N/A'}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Ação Imediata / Contenção</span>
              <span className="font-bold text-slate-900">{currentRecord.acaoImediataContencao || '-'}</span>
            </div>
          </div>
        </div>

        {/* Section 3: INVESTIGAÇÃO & CAUSA */}
        <div className="border border-slate-200 rounded-xl mb-4 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950">
            3. INVESTIGAÇÃO & CAUSA
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Determinação da Causa</span>
              <span className="font-bold text-slate-900">{currentRecord.determinacaoCausa}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Causa Raiz</span>
              <span className="font-bold text-slate-900">{currentRecord.causaRaiz}</span>
            </div>
          </div>
        </div>

        {/* Section 4: PLANO DE AÇÃO CORRETIVA */}
        <div className="border border-slate-200 rounded-xl mb-4 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950">
            4. PLANO DE AÇÃO CORRETIVA
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-y-3 gap-x-4 text-xs">
            <div className="sm:col-span-3 md:col-span-1">
              <span className="block text-[11px] text-slate-500 font-semibold">Ação Proposta</span>
              <span className="font-bold text-slate-900">{currentRecord.acaoProposta}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Responsável</span>
              <span className="font-bold text-slate-900">{currentRecord.responsavel}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Prazo Acordado</span>
              <span className="font-bold text-slate-900">
                {currentRecord.prazoAcordado ? new Date(currentRecord.prazoAcordado + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Section 5: EVIDÊNCIAS */}
        <div className="border border-slate-200 rounded-xl mb-4 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950">
            5. EVIDÊNCIAS
          </div>
          <div className="p-4 text-xs">
            <span className="block text-[11px] text-slate-500 font-semibold mb-1">Link OneDrive (Pasta da NC / AC)</span>
            {currentRecord.linkOneDrive ? (
              <a 
                href={currentRecord.linkOneDrive} 
                target="_blank" 
                rel="noreferrer"
                className="text-teal-700 font-bold underline flex items-center gap-1"
              >
                <span>{currentRecord.linkOneDrive}</span>
                <ExternalLink size={12} />
              </a>
            ) : (
              <span className="text-slate-400">Nenhum link anexado</span>
            )}
          </div>
        </div>

        {/* Section 6: PRAZOS E EFICÁCIA */}
        <div className="border border-slate-200 rounded-xl mb-6 overflow-hidden">
          <div className="bg-teal-900/10 px-4 py-2 border-b border-slate-200 font-black text-xs uppercase tracking-wider text-teal-950">
            6. PRAZOS E EFICÁCIA
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-y-3 gap-x-4 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Data Limite Tratamento</span>
              <span className="font-bold text-slate-900">
                {currentRecord.dataLimiteTratamento ? new Date(currentRecord.dataLimiteTratamento + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Gravidade</span>
              <span className="font-bold text-slate-900">{currentRecord.gravidade}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Eficácia 1 - Data</span>
              <span className="font-bold text-slate-900">
                {currentRecord.eficacia1Data ? new Date(currentRecord.eficacia1Data + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Status Eficácia 1</span>
              <span className="font-bold text-slate-900">{currentRecord.eficacia1Status || 'Pendente'}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Eficácia 2 - Data</span>
              <span className="font-bold text-slate-900">
                {currentRecord.eficacia2Data ? new Date(currentRecord.eficacia2Data + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Status Eficácia 2</span>
              <span className="font-bold text-slate-900">{currentRecord.eficacia2Status || '—'}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Data de Encerramento</span>
              <span className="font-bold text-slate-900">
                {currentRecord.dataEncerramento ? new Date(currentRecord.dataEncerramento + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold">Situação do Prazo</span>
              <span className={`font-black ${
                currentRecord.situacaoPrazo === 'Em Atraso' ? 'text-rose-600' : 'text-emerald-700'
              }`}>
                {currentRecord.situacaoPrazo}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Relatório gerado automaticamente pelo sistema. Dados sujeitos a atualização.</span>
          <span className="font-bold">Página 1 de 1</span>
        </div>
      </div>
    </div>
  );
};

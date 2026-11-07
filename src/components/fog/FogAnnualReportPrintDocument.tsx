// src/components/fog/FogAnnualReportPrintDocument.tsx
// Documento Oficial para Impressão e PDF do Relatório Anual de Termonebulização e Dedetização
// Layout formal A4, fundo branco, tipografia nítida e rastreabilidade SGQ

import React from 'react';
import { FOG_DOCUMENT_CODE, FOG_DOCUMENT_REV, FogApplication } from './types';
import { normalizarTipoServico } from './fogHelpers';

export interface FogRelatorioEstatisticas {
  total: number;
  concluidas: number;
  agendadas: number;
  pendentes: number;
  canceladas: number;
  pendentesEFuturas: number;
  percentualConclusao: number;
  porServico: {
    armazemPortaria: { total: number; realizados: number };
    escritorio: { total: number; realizados: number };
    fogArmazem: { total: number; realizados: number };
  };
}

export interface FogMesDetalhado {
  mesNum: number;
  nomeMes: string;
  totalMes: number;
  concluidasMes: number;
  pendentesMes: number;
  agendadasMes: number;
  canceladasMes: number;
  aplicacoes: FogApplication[];
}

interface FogAnnualReportPrintDocumentProps {
  selectedYear: number;
  dataEmissaoFormatada: string;
  estatisticas: FogRelatorioEstatisticas;
  mesesDetalhados: FogMesDetalhado[];
  statusFilter?: string;
  isPrintOnly?: boolean;
}

export const FogAnnualReportPrintDocument: React.FC<FogAnnualReportPrintDocumentProps> = ({
  selectedYear,
  dataEmissaoFormatada,
  estatisticas,
  mesesDetalhados,
  statusFilter = 'TODOS',
  isPrintOnly = false
}) => {
  // Formata data ISO (YYYY-MM-DD) para padrão brasileiro com dia da semana
  const formatarData = (isoDate: string): { dataFmt: string; diaSemana: string } => {
    if (!isoDate) return { dataFmt: '—', diaSemana: '' };
    try {
      const parts = isoDate.split('-');
      if (parts.length !== 3) return { dataFmt: isoDate, diaSemana: '' };
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      const dateObj = new Date(y, m, d);

      const diasAbrev = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const diaSemana = diasAbrev[dateObj.getDay()] || '';
      const pad = (n: number) => n.toString().padStart(2, '0');
      return {
        dataFmt: `${pad(d)}/${pad(m + 1)}/${y}`,
        diaSemana
      };
    } catch {
      return { dataFmt: isoDate, diaSemana: '' };
    }
  };

  return (
    <div className={`fog-annual-report-document bg-white text-slate-900 font-sans p-6 sm:p-8 space-y-6 ${isPrintOnly ? 'print-document-root' : ''}`}>
      {/* 1. CABEÇALHO DO DOCUMENTO CONTROLADO */}
      <div className="border-2 border-slate-900 rounded-none overflow-hidden">
        <div className="grid grid-cols-12 divide-y-2 sm:divide-y-0 sm:divide-x-2 divide-slate-900 text-xs bg-white">
          {/* Identificação Institucional */}
          <div className="col-span-12 sm:col-span-3 p-3 flex flex-col items-center justify-center text-center bg-slate-50">
            <span className="font-black text-base tracking-wider uppercase text-black">
              CAPRINEXUS
            </span>
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
              Manejo Integrado de Pragas
            </span>
            <span className="text-[9px] text-slate-500 mt-0.5">
              Armazenagem e Operações
            </span>
          </div>

          {/* Título Oficial do Documento */}
          <div className="col-span-12 sm:col-span-6 p-3 flex flex-col items-center justify-center text-center">
            <span className="font-black text-sm sm:text-base uppercase tracking-tight text-black">
              RELATÓRIO ANUAL DE TERMONEBULIZAÇÃO E DEDETIZAÇÃO
            </span>
            <span className="text-[11px] font-bold text-slate-700 mt-0.5">
              Cronograma e Histórico Consolidado de Aplicações — Exercício {selectedYear}
            </span>
            {statusFilter !== 'TODOS' && (
              <span className="text-[9px] font-semibold text-amber-700 uppercase mt-0.5">
                Filtro Aplicado: {statusFilter === 'REALIZADO' ? 'Somente Concluídas' : statusFilter === 'PENDENTE_AGENDADO' ? 'Pendentes e Futuras' : 'Canceladas'}
              </span>
            )}
          </div>

          {/* Metadados e Código Documental */}
          <div className="col-span-12 sm:col-span-3 p-3 flex flex-col justify-center text-[10px] sm:text-[11px] font-mono space-y-0.5 bg-slate-50 text-slate-800">
            <div><span className="font-bold">Código:</span> {FOG_DOCUMENT_CODE}</div>
            <div><span className="font-bold">Revisão:</span> {FOG_DOCUMENT_REV}</div>
            <div><span className="font-bold">Exercício:</span> {selectedYear}</div>
            <div><span className="font-bold">Emissão:</span> {dataEmissaoFormatada}</div>
          </div>
        </div>
      </div>

      {/* 2. RESUMO EXECUTIVO E CUMPRIMENTO ANUAL */}
      <div className="p-4 border border-slate-400 bg-white space-y-3 report-section-avoid">
        <div className="flex items-center justify-between border-b border-slate-300 pb-2">
          <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider text-black flex items-center gap-2">
            <span>1. Resumo Executivo e Cumprimento Anual</span>
          </h4>
          <span className="text-[11px] font-mono font-bold text-slate-700">
            Taxa de Realização: <strong className="text-black">{estatisticas.percentualConclusao}%</strong>
          </span>
        </div>

        {/* Cards de Métricas Principais */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-2.5 border border-slate-300 bg-slate-50 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-600 block">Total Programado</span>
            <span className="text-xl sm:text-2xl font-black font-mono text-black">
              {estatisticas.total}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Serviços no ano</span>
          </div>

          <div className="p-2.5 border border-emerald-600 bg-emerald-50/60 text-center">
            <span className="text-[10px] uppercase font-bold text-emerald-900 block">
              Concluídas / Realizadas
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-emerald-900">
              {estatisticas.concluidas}
            </span>
            <span className="text-[10px] text-emerald-800 block mt-0.5">
              {estatisticas.percentualConclusao}% executado
            </span>
          </div>

          <div className="p-2.5 border border-blue-600 bg-blue-50/60 text-center">
            <span className="text-[10px] uppercase font-bold text-blue-900 block">
              Pendentes e Futuras
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-blue-900">
              {estatisticas.pendentesEFuturas}
            </span>
            <span className="text-[10px] text-blue-800 block mt-0.5">
              {estatisticas.agendadas} agendadas • {estatisticas.pendentes} pendentes
            </span>
          </div>

          <div className="p-2.5 border border-rose-600 bg-rose-50/60 text-center">
            <span className="text-[10px] uppercase font-bold text-rose-900 block">
              Canceladas
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-rose-900">
              {estatisticas.canceladas}
            </span>
            <span className="text-[10px] text-rose-800 block mt-0.5">Aplicações canceladas</span>
          </div>
        </div>

        {/* Resumo por Categoria de Serviço */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
          <div className="p-2 bg-white border border-slate-300 flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0"></div>
              <span className="font-bold text-[11px] truncate text-black">
                Armazém e Portaria:
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-black shrink-0">
              {estatisticas.porServico.armazemPortaria.realizados} de {estatisticas.porServico.armazemPortaria.total}
            </span>
          </div>

          <div className="p-2 bg-white border border-slate-300 flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-sky-600 shrink-0"></div>
              <span className="font-bold text-[11px] truncate text-black">
                Escritório Administrativo:
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-black shrink-0">
              {estatisticas.porServico.escritorio.realizados} de {estatisticas.porServico.escritorio.total}
            </span>
          </div>

          <div className="p-2 bg-white border border-slate-300 flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0"></div>
              <span className="font-bold text-[11px] truncate text-black">
                FOG — Termonebulização:
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-black shrink-0">
              {estatisticas.porServico.fogArmazem.realizados} de {estatisticas.porServico.fogArmazem.total}
            </span>
          </div>
        </div>
      </div>

      {/* 3. CRONOGRAMA DETALHADO MENSAL (JANEIRO A DEZEMBRO) */}
      <div className="space-y-4">
        <div className="border-b-2 border-slate-900 pb-1.5 flex items-center justify-between">
          <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider text-black">
            2. Cronograma Detalhado Mensal (Janeiro a Dezembro de {selectedYear})
          </h4>
          <span className="text-[10px] text-slate-600 font-bold uppercase">
            Padrão Rastreabilidade SGQ
          </span>
        </div>

        {/* LISTAGEM DOS 12 MESES COM PROTEÇÃO CONTRA CORTE DE PÁGINA */}
        <div className="space-y-4">
          {mesesDetalhados.map(mes => {
            const temAplicacoes = mes.aplicacoes.length > 0;

            return (
              <div
                key={mes.mesNum}
                className="border border-slate-400 overflow-hidden bg-white shadow-none report-month-block"
                style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
              >
                {/* Cabeçalho do Mês */}
                <div className="px-3 py-2 bg-slate-100 border-b border-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-black"></span>
                    <h5 className="font-black text-xs sm:text-sm uppercase tracking-wider text-black">
                      {mes.nomeMes} de {selectedYear}
                    </h5>
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-200 text-black font-bold border border-slate-300">
                      {mes.totalMes} {mes.totalMes === 1 ? 'serviço' : 'serviços'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-bold font-mono text-slate-700 flex-wrap">
                    {mes.concluidasMes > 0 && (
                      <span className="text-emerald-800 font-black">
                        ✓ {mes.concluidasMes} concluída(s)
                      </span>
                    )}
                    {mes.agendadasMes > 0 && (
                      <span className="text-blue-800 font-bold">
                        • {mes.agendadasMes} agendada(s)
                      </span>
                    )}
                    {mes.pendentesMes > 0 && (
                      <span className="text-amber-800 font-bold">
                        ⚠ {mes.pendentesMes} pendente(s)
                      </span>
                    )}
                    {mes.canceladasMes > 0 && (
                      <span className="text-rose-800 font-bold">
                        ✕ {mes.canceladasMes} cancelada(s)
                      </span>
                    )}
                    {mes.totalMes === 0 && (
                      <span className="text-slate-400 italic">Sem programação</span>
                    )}
                  </div>
                </div>

                {/* Conteúdo do Mês: Tabela de Aplicações */}
                {!temAplicacoes ? (
                  <div className="p-3 text-center text-xs text-slate-500 italic bg-white">
                    Nenhuma aplicação registrada ou agendada para {mes.nomeMes.toLowerCase()} de {selectedYear}.
                  </div>
                ) : (
                  <div className="overflow-x-visible">
                    <table className="w-full text-left border-collapse text-xs table-fixed">
                      <thead>
                        <tr className="bg-slate-100 text-[10px] font-black uppercase text-black border-b border-slate-400">
                          <th className="py-2 px-2.5 w-[15%]">Data / Horário</th>
                          <th className="py-2 px-2.5 w-[22%]">Serviço e Técnica</th>
                          <th className="py-2 px-2.5 w-[18%]">Setor / Local</th>
                          <th className="py-2 px-2.5 w-[18%]">Prestador / Responsável</th>
                          <th className="py-2 px-2.5 text-center w-[12%]">Status</th>
                          <th className="py-2 px-2.5 w-[15%]">Observações / Detalhes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300">
                        {mes.aplicacoes.map(app => {
                          const { dataFmt, diaSemana } = formatarData(app.data);
                          const normTipo = normalizarTipoServico(app);
                          const isRealizado = app.status === 'REALIZADO';
                          const isPendente = app.status === 'PENDENTE';
                          const isAgendado = app.status === 'AGENDADO';
                          const isCancelado = app.status === 'CANCELADO';

                          return (
                            <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                              {/* 1. DATA E HORÁRIO */}
                              <td className="py-2 px-2.5 align-top font-mono">
                                <div className="font-bold text-black whitespace-nowrap">
                                  {dataFmt} {diaSemana && <span className="text-[10px] text-slate-500 font-sans">({diaSemana})</span>}
                                </div>
                                {(app.horaInicio || app.horaTermino) && (
                                  <div className="text-[10px] text-slate-700 whitespace-nowrap mt-0.5">
                                    {app.horaInicio || ''}{app.horaTermino ? ` às ${app.horaTermino}` : ''}
                                  </div>
                                )}
                              </td>

                              {/* 2. SERVIÇO E TÉCNICA */}
                              <td className="py-2 px-2.5 align-top">
                                <div className="font-bold text-black break-words">
                                  {app.tipoServico || normTipo}
                                </div>
                                {app.metodo && (
                                  <div className="text-[10px] text-slate-600 uppercase tracking-tight mt-0.5 break-words">
                                    {app.metodo}
                                  </div>
                                )}
                              </td>

                              {/* 3. SETOR / LOCAL */}
                              <td className="py-2 px-2.5 align-top">
                                <div className="font-medium text-black break-words">
                                  {app.galpaoSetor || 'Armazém Geral'}
                                </div>
                                {app.volumeM3 ? (
                                  <div className="text-[10px] font-mono text-slate-600 mt-0.5">
                                    {app.volumeM3.toLocaleString('pt-BR')} m³
                                  </div>
                                ) : null}
                              </td>

                              {/* 4. PRESTADOR / RESPONSÁVEL */}
                              <td className="py-2 px-2.5 align-top">
                                <div className="text-black break-words">
                                  {app.empresaExecutora || app.responsavelTecnico || 'Empresa Especializada'}
                                </div>
                                {app.aplicador && app.aplicador !== app.empresaExecutora && (
                                  <div className="text-[10px] text-slate-600 break-words">
                                    Aplicador: {app.aplicador}
                                  </div>
                                )}
                              </td>

                              {/* 5. STATUS DA APLICAÇÃO */}
                              <td className="py-2 px-2.5 align-top text-center">
                                {isRealizado && (
                                  <span className="inline-block px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border border-emerald-800 text-emerald-900 bg-emerald-50 whitespace-nowrap">
                                    ✓ Concluída
                                  </span>
                                )}
                                {isAgendado && (
                                  <span className="inline-block px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border border-blue-800 text-blue-900 bg-blue-50 whitespace-nowrap">
                                    • Agendada
                                  </span>
                                )}
                                {isPendente && (
                                  <span className="inline-block px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border border-amber-800 text-amber-900 bg-amber-50 whitespace-nowrap">
                                    ⚠ Pendente
                                  </span>
                                )}
                                {isCancelado && (
                                  <span className="inline-block px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border border-rose-800 text-rose-900 bg-rose-50 whitespace-nowrap">
                                    ✕ Cancelada
                                  </span>
                                )}
                              </td>

                              {/* 6. OBSERVAÇÕES E PRODUTOS */}
                              <td className="py-2 px-2.5 align-top text-[10px] text-slate-700 break-words">
                                {app.produtoQuimico ? (
                                  <div>
                                    <span className="font-bold text-black">Produto:</span> {app.produtoQuimico}
                                    {app.loteProduto ? ` (Lote: ${app.loteProduto})` : ''}
                                  </div>
                                ) : null}
                                {app.observacoes ? (
                                  <div className="text-[10px] text-slate-600 italic mt-0.5">
                                    {app.observacoes}
                                  </div>
                                ) : null}
                                {!app.produtoQuimico && !app.observacoes && (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. TERMO DE HOMOLOGAÇÃO E ASSINATURAS (CONFORMIDADE SGQ) */}
      <div
        className="border-2 border-slate-900 p-4 bg-white space-y-4 report-signatures-block"
        style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
      >
        <h4 className="font-black text-xs uppercase tracking-wider text-black border-b border-slate-300 pb-1">
          3. Homologação Técnica e Validação de Conformidade Sanitária
        </h4>
        <p className="text-[10px] leading-relaxed text-slate-700">
          Atestamos que os serviços de controle de pragas, desinfestação, pulverização residual e termonebulização
          constantes neste relatório foram programados e executados em estrita conformidade com as normas sanitárias
          vigentes e com o Procedimento Operacional Padrão {FOG_DOCUMENT_CODE} ({FOG_DOCUMENT_REV}). Os produtos
          utilizados possuem registro ativo nos órgãos competentes (MAPA / ANVISA).
        </p>

        <div className="grid grid-cols-2 gap-8 pt-6">
          <div className="text-center">
            <div className="border-t border-black pt-2 mx-6">
              <span className="font-bold text-xs block text-black">
                Responsável Técnico / Operações
              </span>
              <span className="text-[10px] text-slate-600 block">
                Coordenação de Manutenção e Armazém
              </span>
            </div>
          </div>

          <div className="text-center">
            <div className="border-t border-black pt-2 mx-6">
              <span className="font-bold text-xs block text-black">
                Gestão da Qualidade e SGQ
              </span>
              <span className="text-[10px] text-slate-600 block">
                Caprinexus — Controle Sanitário
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. RODAPÉ INSTITUCIONAL */}
      <div className="text-center text-[10px] text-slate-600 font-mono pt-3 border-t border-slate-300">
        Documento emitido eletronicamente via Sistema Caprinexus • {dataEmissaoFormatada} • Relatório Anual {selectedYear}
      </div>
    </div>
  );
};


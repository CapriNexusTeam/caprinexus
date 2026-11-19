// src/components/nc_ac2/components/NcAc2DossieModal.tsx
// Dossiê Completo de Não Conformidade (Metodologia 8D / SGQ ISO 9001)
// Visual corporativo e preparado para impressão / PDF oficial

import React, { useState } from 'react';
import {
  X,
  Camera,
  Maximize2,
  ShieldCheck,
  Calendar,
  User,
  Building2,
  AlertTriangle,
  Wrench,
  GitFork,
  Target,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  ArrowRight,
  Box,
  Download,
  Loader2,
  Paperclip,
  ExternalLink
} from 'lucide-react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import {
  isValidEvidenceUrl,
  formatEvidenceUrl,
  formatLocalDateBr,
  formatNcAc2TipoLabel,
  getExigenciasCriticidade,
  obterIdentificacaoAnalisePorques,
  carregarNcAc2FotoFullData,
  obterNcAc2ThumbSrc,
  isCausaRaizConfirmada,
  formatNcAc2DisplayId
} from '../../../services/ncAc2Data';
import { getOrigemBadge } from '../tabs/NcAc2AnalisesTab';
import {
  downloadNcAc2DossiePdf,
  formatNcAc2DossieFileName
} from '../../../services/ncAc2PdfGenerator';

interface NcAc2DossieModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: NcAc2Record | null;
  onNavigateTab?: (tab: 'visao_geral' | 'analises' | 'plano_5w2h' | 'lista_mestre' | 'sugestoes' | 'log') => void;
}

export const NcAc2DossieModal: React.FC<NcAc2DossieModalProps> = ({
  isOpen,
  onClose,
  record,
  onNavigateTab
}) => {
  if (!isOpen || !record) return null;

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState<{
    url: string;
    nome?: string;
    descricao?: string;
    autor?: string;
    dataHora?: string;
  } | null>(null);

  const isOM =
    record.tipo === 'OM' ||
    String(record.id || '').toUpperCase().startsWith('OM') ||
    String(record.numRegistro || '').toUpperCase().startsWith('OM');

  const modalTitle = isOM ? 'Relatório de OM' : 'Relatório de NC';
  const modalSubtitle = isOM
    ? 'Relatório Oficial de Oportunidade de Melhoria (SGQ)'
    : 'Relatório Integrado SGQ (Abertura, 6M Ishikawa, 5W2H, Eficácia e Manutenção)';
  const docHeaderTitle = isOM
    ? 'Caprinexus • GESTÃO DE OPORTUNIDADES DE MELHORIA'
    : 'Caprinexus • SISTEMA DE GESTÃO DA QUALIDADE';
  const docSubtitle = isOM
    ? 'Relatório de Melhoria Contínua / Oportunidade de Melhoria'
    : 'Tratamento Sistemático de Não Conformidade';

  const handleDownloadPdf = async () => {
    if (!record || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      await downloadNcAc2DossiePdf(record);
    } catch (err) {
      console.error('Erro ao gerar PDF do Relatório:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const totalPlanos = record.planos5W2H?.length || 0;
  const concluidosPlanos = record.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

  return (
    <div id="ncac2-dossie-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn overflow-y-auto print:static print:p-0 print:bg-white print:overflow-visible">
      {/* CSS @media print para impressão limpa em formato paisagem (sem cortes ou tela em branco) */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 10mm;
          }
          html, body, #root {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
            height: auto !important;
            min-height: 100% !important;
          }
          body * {
            visibility: hidden !important;
          }
          #ncac2-dossie-modal-overlay,
          #ncac2-dossie-modal-overlay * {
            visibility: visible !important;
          }
          #ncac2-dossie-modal-overlay {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            min-width: 100% !important;
            height: auto !important;
            min-height: auto !important;
            background: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            z-index: 999999 !important;
            display: block !important;
          }
          #ncac2-dossie-card {
            position: static !important;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            background: #ffffff !important;
          }
          #ncac2-dossie-printable {
            position: static !important;
            overflow: visible !important;
            height: auto !important;
            max-height: none !important;
            padding: 0 !important;
            margin: 0 !important;
            color: #0f172a !important;
            background: #ffffff !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          section, .rounded-xl, tr, .avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>
      <div id="ncac2-dossie-card" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-[1240px] w-full sm:w-[94vw] my-6 overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:overflow-visible print:border-none print:shadow-none print:rounded-none print:my-0">

        {/* Barra Superior de Ações (Oculta na Impressão) */}
        <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/80 print:hidden shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{modalTitle}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded text-xs border border-emerald-500/20">
                  {formatNcAc2DisplayId(record.numRegistro, record.tipo)}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {modalSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center space-x-1.5 transition shadow-sm cursor-pointer"
              title="Baixar Relatório em PDF Oficial"
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isGeneratingPdf ? 'Gerando...' : 'Baixar PDF Oficial'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Conteúdo Imprimível do Dossiê */}
        <div id="ncac2-dossie-printable" className="p-6 sm:p-8 space-y-6 overflow-y-auto text-slate-800 dark:text-slate-200 print:text-black print:p-0 print:space-y-4 print:overflow-visible">

          {/* Cabeçalho Oficial do Relatório */}
          <div className="border-b-2 border-slate-300 dark:border-slate-700 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black tracking-widest text-emerald-600 dark:text-emerald-400 uppercase">
                  {docHeaderTitle}
                </span>

              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white mt-1">
                {record.titulo || `Ocorrência ${record.numRegistro}`}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {docSubtitle}
              </p>
            </div>

            <div className="text-right sm:shrink-0 space-y-1">
              <div className="font-mono font-black text-lg text-emerald-600 dark:text-emerald-400">
                {formatNcAc2DisplayId(record.numRegistro, record.tipo)}
              </div>
              <div className="flex items-center justify-end gap-1.5 text-xs">
                <span className="font-semibold text-slate-500">Status:</span>
                <span className="font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">
                  {record.status || 'ABERTA'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Abertura: {formatLocalDateBr(record.dataAbertura)}
              </div>
            </div>
          </div>

          {/* Dados Gerais de Identificação */}
          {(() => {
            const origemInfo = getOrigemBadge(record.origem);
            const empresaNome = record.empresaOrigem || record.origemEmpresa;
            return (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Tipo</span>
                  <span className="font-bold text-slate-900 dark:text-white">{formatNcAc2TipoLabel(record.tipo)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Origem da Ocorrência</span>
                  <span className={`inline-flex items-center gap-1 font-bold ${origemInfo.textColor}`}>
                    {origemInfo.label}
                  </span>
                  {empresaNome && (
                    <span className="block text-[11px] text-slate-600 dark:text-slate-300 font-semibold leading-relaxed break-words mt-0.5">
                      {empresaNome}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Setor / Departamento</span>
                  <span className="font-bold text-slate-900 dark:text-white">{record.departamento}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Gravidade</span>
                  <span className={`font-bold ${record.gravidade === 'Crítica' ? 'text-rose-600' :
                      record.gravidade === 'Alta' ? 'text-orange-600' :
                        record.gravidade === 'Média' ? 'text-amber-600' : 'text-emerald-600'
                    }`}>
                    {record.gravidade}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Emitente</span>
                  <span className="font-bold text-slate-900 dark:text-white">{record.emitente}</span>
                </div>
              </div>
            );
          })()}

          {/* Condição de Em Revisão (Item 15) */}
          {record.emRevisao && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 flex items-start gap-3 text-xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-amber-900 dark:text-amber-200">
                  Ocorrência em Revisão
                </h4>
                <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                  <strong>Responsável:</strong> {record.revisaoResponsavel || 'Não especificado'} {record.revisaoData ? `• ${new Date(record.revisaoData).toLocaleDateString('pt-BR')}` : ''}
                </p>
                {record.revisaoMotivo && (
                  <p className="text-amber-700 dark:text-amber-400 mt-1 italic">
                    Motivo: "{record.revisaoMotivo}"
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Detalhamento do Desvio e Ação Imediata */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="leading-none">Detalhamento do Desvio e Ação Imediata</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
                <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Descrição Clara da Ocorrência:
                </span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {record.descricaoDesvio}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Onde Ocorreu</span>
                  <span className="font-semibold">{record.onde || (record.localEspecifico ? `${record.departamento} - ${record.localEspecifico}` : record.departamento) || 'Não especificado'}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Quando Ocorreu</span>
                  <span className="font-semibold">{record.quando || record.dataAbertura}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Lote / Quantidade</span>
                  <span className="font-semibold">
                    {record.lote ? `Lote: ${record.lote}` : ''} {record.quantidade ? `(Qtd: ${record.quantidade})` : ''}
                    {!record.lote && !record.quantidade ? (record.quantidadeLoteAfetado || 'Não aplicável') : ''}
                  </span>
                </div>
              </div>

              {record.acaoImediataContencao && (
                <div className="p-3.5 rounded-xl bg-blue-500/5 border border-blue-500/20">
                  <span className="font-bold text-blue-700 dark:text-blue-300 block mb-1">
                    Ação Imediata de Contenção Adotada ({record.disposicao || 'Ação'}):
                  </span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {record.acaoImediataContencao}
                  </p>
                  {record.disposicaoDescricaoOutro && (
                    <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-1 italic">
                      Outro detalhe: {record.disposicaoDescricaoOutro}
                    </p>
                  )}
                </div>
              )}

              {record.impactoCusto && (
                <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                  <span className="font-bold text-emerald-700 dark:text-emerald-300 block mb-1">
                    {record.tipo === 'OM' ? 'Investimento Estimado / Retorno e Payback Previsto:' : 'Impacto Financeiro / Custo Potencial:'}
                  </span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-semibold">
                    {record.impactoCusto}
                  </p>
                </div>
              )}

              {/* Fotos e Evidências da Abertura */}
              {(() => {
                const fotos = (record.evidencias || []).filter(
                  ev => ev.thumbnailUrl || ev.dataUrl || (ev.tipoArquivo && ev.tipoArquivo.startsWith('image/')) || (ev.urlOuDescricao && /\.(jpe?g|png|webp)($|\?)/i.test(ev.urlOuDescricao))
                );
                if (fotos.length === 0) return null;
                return (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase inline-flex items-center gap-2">
                        <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Fotos e Evidências Fotográficas ({fotos.length})</span>
                      </span>
                      <span className="text-[10px] text-slate-400 italic print:hidden">Clique na miniatura para ampliar</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {fotos.map((foto, idx) => {
                        const displayUrl = obterNcAc2ThumbSrc(foto);
                        return (
                          <div
                            key={foto.id || idx}
                            onClick={async () => {
                              setSelectedPhotoPreview({
                                url: displayUrl,
                                nome: foto.nomeArquivo || 'Evidência ' + (idx + 1),
                                descricao: foto.descricao || foto.finalidade,
                                autor: foto.autor,
                                dataHora: foto.dataHora
                              });
                              if (!foto.dataUrl && (foto.storagePath?.startsWith('firestore:') || foto.urlOuDescricao?.startsWith('firestore:'))) {
                                try {
                                  const fullUrl = await carregarNcAc2FotoFullData(foto);
                                  if (fullUrl) {
                                    setSelectedPhotoPreview(prev => prev ? { ...prev, url: fullUrl } : null);
                                  }
                                } catch (_) { }
                              }
                            }}
                            className="group relative cursor-pointer rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-emerald-500 transition-all shadow-xs hover:shadow-md flex flex-col h-auto min-h-[220px]"
                          >
                            <div className="h-36 sm:h-40 w-full overflow-hidden bg-slate-900/10 dark:bg-slate-950 flex items-center justify-center relative">
                              <img
                                src={displayUrl}
                                alt={foto.descricao || foto.nomeArquivo || 'Foto da evidência'}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                loading="eager"
                                crossOrigin="anonymous"
                              />
                              <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white print:hidden">
                                <Maximize2 className="w-4 h-4 drop-shadow" />
                              </div>
                            </div>
                            <div className="p-2.5 pb-3 space-y-1 text-xs">
                              <p className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1" title={foto.nomeArquivo}>
                                {foto.nomeArquivo || 'Foto ' + (idx + 1)}
                              </p>
                              {foto.descricao && (
                                <p className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-2" title={foto.descricao}>
                                  {foto.descricao}
                                </p>
                              )}
                              <p className="text-slate-500 dark:text-slate-400 text-[10px] pt-1 block leading-tight font-medium">
                                {foto.autor || 'SGQ'} • {formatLocalDateBr(foto.dataHora)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {record.evidenciasAnexo && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <strong>Evidências / Anexos:</strong>
                  {isValidEvidenceUrl(record.evidenciasAnexo) ? (
                    <a
                      href={formatEvidenceUrl(record.evidenciasAnexo)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Ver evidências 🔗
                    </a>
                  ) : (
                    <span>{record.evidenciasAnexo}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Análise de Causa Raiz (Ishikawa 6M & 5 Porquês) */}
          {(() => {
            const cp = record.cincoPorques || record.ishikawa?.cincoPorques;
            const causaHomologada = isCausaRaizConfirmada(record);
            const causaRaizOficial = causaHomologada ? (cp?.causaRaizFinal || record.ishikawa?.causaRaizConclusiva) : '';

            return (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
                  <GitFork className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="leading-none">Análise de Causa Raiz (6M Ishikawa e Porquês)</span>
                </h3>

                {/* Resumo da Causa Raiz Homologada */}
                <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-purple-700 dark:text-purple-300 uppercase inline-flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>Causa Raiz Homologada (SGQ):</span>
                    </span>
                    {cp?.concluidoEm && (
                      <span className="text-[10px] text-slate-500 font-mono">
                        Concluído em: {cp.concluidoEm}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {causaRaizOficial ? `"${causaRaizOficial}"` : 'Em fase de investigação e análise pelos responsáveis.'}
                  </p>
                  {record.ishikawa?.categoriaPrincipal && (
                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 font-mono border border-purple-500/20">
                      Origem Metodológica: {record.ishikawa.categoriaPrincipal}
                    </span>
                  )}
                </div>

                {/* Árvore de Porquês */}
                {(() => {
                  const identificacaoPorques = obterIdentificacaoAnalisePorques(cp, record);
                  const respostasFiltradas = [
                    { num: 1, p: cp?.p1, r: cp?.r1 },
                    { num: 2, p: cp?.p2, r: cp?.r2 },
                    { num: 3, p: cp?.p3, r: cp?.r3 },
                    { num: 4, p: cp?.p4, r: cp?.r4 },
                    { num: 5, p: cp?.p5, r: cp?.r5 },
                  ].filter(it => (it.r || '').trim());

                  const limite = (cp?.metodoEscolhido === 3 || (record.nivel === 'INTERMEDIÁRIA' && !cp?.metodoEscolhido)) ? 3 : 5;
                  const itensVisiveis = respostasFiltradas.filter(it => it.num <= limite);

                  if (itensVisiveis.length > 0) {
                    return (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs space-y-3">
                        <div className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-1.5">
                          <div className="flex items-center gap-2 text-[11px] uppercase">
                            <Layers className="w-3.5 h-3.5 text-purple-600" />
                            <span>{identificacaoPorques}</span>
                          </div>
                          {cp?.concluidoEm && (
                            <span className="text-[10px] text-slate-500 font-mono">
                              Registrado em: {cp.concluidoEm}
                            </span>
                          )}
                        </div>

                        {cp?.causaInvestigada && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            <strong>Fator de Partida Investigado:</strong> {cp.causaInvestigada}
                          </div>
                        )}

                        <div className="space-y-1.5 pt-1">
                          {itensVisiveis.map(it => (
                            <div key={it.num} className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] space-y-0.5">
                              <div className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                <span className="w-4 h-4 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 flex items-center justify-center text-[9px] font-black">{it.num}</span>
                                <span>{it.p || `${it.num}º Por quê?`}</span>
                              </div>
                              <div className="pl-5 text-slate-700 dark:text-slate-300">
                                ↳ Resposta: <strong className="text-slate-900 dark:text-slate-100">{it.r || '-'}</strong>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 italic flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                      <span>Análise de Porquês não registrada</span>
                    </div>
                  );
                })()}

                {/* Grid 6M (Fatores Contribuintes) */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300 block text-[11px] uppercase">
                    Brainstorming de Fatores Contribuintes (Diagrama 6M):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    {[
                      { name: 'Método', items: record.ishikawa?.metodo },
                      { name: 'Máquina', items: record.ishikawa?.maquina },
                      { name: 'Mão de Obra', items: record.ishikawa?.maoDeObra },
                      { name: 'Material', items: record.ishikawa?.material },
                      { name: 'Medição', items: record.ishikawa?.medicao },
                      { name: 'Meio Ambiente', items: record.ishikawa?.meioAmbiente }
                    ].map(cat => (
                      <div key={cat.name} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="font-bold text-[10px] text-slate-500 block uppercase mb-1">
                          {cat.name}
                        </span>
                        {cat.items && cat.items.length > 0 ? (
                          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                            {cat.items.map((it, idx) => (
                              <li key={idx} className="line-clamp-2">{it}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Nenhum fator apontado</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Evidências da Investigação (Prova e Contraprova) */}
          {(() => {
            const evidInternas = record.evidenciasInternas || record.evidencias_internas || (record.evidencias || []).filter(e => e.tipoEvidencia === 'interna');
            const evidExternas = record.evidenciasExternas || record.evidencias_externas || (record.evidencias || []).filter(e => e.tipoEvidencia === 'externa');
            if (evidInternas.length === 0 && evidExternas.length === 0) return null;

            return (
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
                  <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="leading-none">Evidências da Investigação — Prova e Contraprova</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Evidências Internas */}
                  <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/20 dark:bg-emerald-950/20 space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-emerald-200/50 dark:border-emerald-800/40">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        Evidências Internas ({evidInternas.length})
                      </span>
                    </div>
                    {evidInternas.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhuma evidência interna anexada.</p>
                    ) : (
                      <div className="space-y-2">
                        {evidInternas.map((ev, idx) => {
                          const isPdf = ev.formato === 'pdf' || ev.tipoArquivo?.includes('pdf') || (ev.nomeArquivo && ev.nomeArquivo.toLowerCase().endsWith('.pdf'));
                          const thumbUrl = obterNcAc2ThumbSrc(ev);
                          return (
                            <div key={ev.id || idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                {isPdf ? (
                                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                ) : (
                                  <img src={thumbUrl} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700" />
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{ev.nomeArquivo || `Evidência ${idx + 1}`}</p>
                                  <p className="text-[10px] text-slate-400">{ev.autor || 'SGQ'} • {formatLocalDateBr(ev.dataHora)}</p>
                                </div>
                              </div>
                              {ev.urlOuDescricao && (
                                <a
                                  href={ev.urlOuDescricao}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 shrink-0"
                                  title="Abrir arquivo"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Evidências Externas */}
                  <div className="p-3.5 rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/20 dark:bg-sky-950/20 space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-sky-200/50 dark:border-sky-800/40">
                      <span className="text-xs font-bold text-sky-800 dark:text-sky-300 uppercase flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-sky-500"></span>
                        Evidências Externas ({evidExternas.length})
                      </span>
                    </div>
                    {evidExternas.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhuma evidência externa anexada.</p>
                    ) : (
                      <div className="space-y-2">
                        {evidExternas.map((ev, idx) => {
                          const isPdf = ev.formato === 'pdf' || ev.tipoArquivo?.includes('pdf') || (ev.nomeArquivo && ev.nomeArquivo.toLowerCase().endsWith('.pdf'));
                          const thumbUrl = obterNcAc2ThumbSrc(ev);
                          return (
                            <div key={ev.id || idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                {isPdf ? (
                                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                ) : (
                                  <img src={thumbUrl} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700" />
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{ev.nomeArquivo || `Evidência ${idx + 1}`}</p>
                                  <p className="text-[10px] text-slate-400">{ev.autor || 'Terceiro'} • {formatLocalDateBr(ev.dataHora)}</p>
                                </div>
                              </div>
                              {ev.urlOuDescricao && (
                                <a
                                  href={ev.urlOuDescricao}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/60 shrink-0"
                                  title="Abrir arquivo"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Vínculo com Manutenção (O.S.) e Equipamento */}
          {(record.osVinculadaNumero || record.equipamentoTag || record.envolveMaquina) && (
            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start sm:items-center space-x-2.5">
                <Wrench className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <div className="font-bold text-sky-900 dark:text-sky-200 flex items-center gap-2 flex-wrap">
                    {record.equipamentoTag && (
                      <span className="font-mono bg-sky-200/60 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200 px-2 py-0.5 rounded">
                        Máquina: {record.equipamentoTag} {record.equipamentoNome ? `• ${record.equipamentoNome}` : ''}
                      </span>
                    )}
                    {record.tipoFalhaMaquina && (
                      <span className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 px-1.5 py-0.5 rounded">
                        Falha {record.tipoFalhaMaquina}
                      </span>
                    )}
                    {record.osVinculadaNumero && (
                      <span>
                        Ordem de Serviço: <span className="font-mono font-black text-sky-700 dark:text-sky-300">{record.osVinculadaNumero}</span>
                      </span>
                    )}
                  </div>
                  {record.descricaoFalhaMaquina && (
                    <p className="text-[11px] text-sky-800 dark:text-sky-300 mt-1 italic">
                      {record.descricaoFalhaMaquina}
                    </p>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-sky-600 dark:text-sky-400 font-bold uppercase bg-sky-500/20 px-2 py-0.5 rounded self-start sm:self-center shrink-0">
                Manutenção Conectada
              </span>
            </div>
          )}

          {/* Plano de Ação 5W2H */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="leading-none">Plano de Ação 5W2H ({concluidosPlanos}/{totalPlanos} Concluídas)</span>
              </h3>
            </div>

            {record.planos5W2H && record.planos5W2H.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold text-[10px] uppercase">
                      <th className="py-2.5 px-3 min-w-[190px]">O quê (What)</th>
                      <th className="py-2.5 px-3 min-w-[170px]">Por quê (Why)</th>
                      <th className="py-2.5 px-3 min-w-[110px]">Quem (Who)</th>
                      <th className="py-2.5 px-3 min-w-[110px]">Onde (Where)</th>
                      <th className="py-2.5 px-3 min-w-[90px]">Prazo (When)</th>
                      <th className="py-2.5 px-3 min-w-[190px]">Evidência / Conclusão</th>
                      <th className="py-2.5 px-3 text-center min-w-[95px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {record.planos5W2H.map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                          {item.what}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                          <div>{item.why}</div>
                          {item.causaOrigemTexto && (
                            <div className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold mt-0.5">
                              Causa vinculada: {item.causaOrigemTexto}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200">
                          {item.who}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-[11px]">
                          {item.where || '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                          {item.whenDeadline ? item.whenDeadline.split('-').reverse().join('/') : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 text-[11px]">
                          {item.evidenciaConclusao ? (
                            isValidEvidenceUrl(item.evidenciaConclusao) ? (
                              <a href={formatEvidenceUrl(item.evidenciaConclusao)} target="_blank" rel="noopener noreferrer" className="text-emerald-600 font-bold hover:underline">
                                Ver Evidência 🔗
                              </a>
                            ) : (
                              <span>{item.evidenciaConclusao}</span>
                            )
                          ) : item.dispensaEvidencia ? (
                            <span className="text-amber-600 dark:text-amber-400 italic">Dispensada: {item.justificativaDispensa}</span>
                          ) : (
                            <span className="text-slate-400 italic">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' :
                              item.status === 'Em Andamento' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300' :
                                'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}>
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 text-center text-xs text-slate-400 italic">
                Nenhuma ação 5W2H registrada ainda para esta ocorrência.
              </div>
            )}
          </div>

          {/* Verificação de Eficácia e Aprovação Formal */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
              <span className="leading-none">Verificação de Eficácia e Aprovação Formal</span>
            </h3>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <span className="font-semibold text-slate-500 text-xs">Resultado da Eficácia:</span>
                  <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-bold text-xs uppercase align-middle ${record.dispensaEficacia ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300' :
                      record.eficacia?.status === 'Eficaz' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                        record.eficacia?.status === 'Ineficaz' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                          'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                    {record.dispensaEficacia ? 'Dispensado formalmente' : (record.eficacia?.status || 'Não informado')}
                  </span>
                </div>
                {(record.dispensadoPor || record.eficacia?.responsavel) && (
                  <div className="text-slate-400 text-[11px]">
                    {record.dispensaEficacia ? 'Dispensado por:' : 'Validado por:'} <strong>{record.dispensadoPor || record.eficacia?.responsavel}</strong>
                  </div>
                )}
              </div>

              {record.dispensaEficacia ? (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/60">
                  <span className="font-bold text-amber-900 dark:text-amber-200 block mb-1">
                    Justificativa da Dispensa Formal de Eficácia:
                  </span>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed whitespace-pre-wrap">
                    {record.justificativaDispensaEficacia || 'Justificativa não informada.'}
                  </p>
                  {record.dispensadoEm && (
                    <span className="text-[10px] text-amber-700 dark:text-amber-400 mt-1 block">
                      Homologado em: {formatLocalDateBr(record.dispensadoEm)}
                    </span>
                  )}
                </div>
              ) : record.eficacia?.parecer ? (
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Parecer Técnico da Verificação:
                  </span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {record.eficacia.parecer}
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 italic text-[11px]">
                  A verificação de eficácia será realizada após a conclusão e maturação das ações do plano 5W2H.
                </p>
              )}

              {/* Aprovação Formal de Liderança da Qualidade */}
              {(() => {
                const exigencias = getExigenciasCriticidade(record.gravidade || 'Média');
                const requerAprovacao = exigencias.requerAprovacaoFormal;
                const isNaoExigida = record.aprovacao?.status === 'NaoExigida' || (!record.aprovacao && !requerAprovacao);
                const isAprovado = record.aprovacao?.status === 'Aprovado';
                const isRejeitado = record.aprovacao?.status === 'Rejeitado';
                const isEncerrada = record.status === 'ENCERRADA' || record.workflowStage === 'encerrada';
                const temAditivo = Boolean(record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0);

                let statusBadgeText = 'Não Exigida (SGQ)';
                if (isAprovado) {
                  statusBadgeText = 'Aprovado Formalmente';
                } else if (isRejeitado) {
                  statusBadgeText = 'Rejeitado';
                } else if (isNaoExigida) {
                  statusBadgeText = 'Não Exigida (SGQ)';
                } else if (isEncerrada || temAditivo) {
                  statusBadgeText = 'Homologado no Encerramento';
                } else {
                  statusBadgeText = record.aprovacao?.status || 'Pendente de Aprovação';
                }

                return (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="inline-flex items-center gap-2">
                        <span className="font-bold text-slate-700 dark:text-slate-300 text-xs">
                          Aprovação Formal de Fechamento:
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-bold text-xs ${
                          isNaoExigida
                            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : (isAprovado || statusBadgeText === 'Homologado no Encerramento')
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : isRejeitado
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {statusBadgeText}
                        </span>
                      </div>
                      {(record.aprovacao?.dataAprovacao || (isEncerrada && record.dataEncerramento)) && (
                        <span className="text-[11px] text-slate-400 font-mono">
                          Data: {formatLocalDateBr(record.aprovacao?.dataAprovacao || record.dataEncerramento)}
                        </span>
                      )}
                    </div>
                    {isNaoExigida ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
                        Nota SGQ: Aprovação formal de liderança não exigida para criticidade {record.gravidade || 'Média'}.
                      </p>
                    ) : (
                      <>
                        {(record.aprovacao?.aprovador || record.encerradoPor) && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                            Aprovador responsável: <strong>{record.aprovacao?.aprovador || record.encerradoPor}</strong>
                          </p>
                        )}
                        {(record.aprovacao?.parecer || isEncerrada || temAditivo) && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
                            Parecer: "{record.aprovacao?.parecer || 'Aprovação e homologação formal registradas no encerramento da ocorrência.'}"
                          </p>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Seção 6: Encerramento e Trilha de Auditoria SGQ */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="leading-none">{isOM ? '6. Conclusão e Trilha de Auditoria SGQ' : '6. Encerramento e Trilha de Auditoria SGQ'}</span>
            </h3>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">{isOM ? 'Data da Conclusão' : 'Data do Encerramento'}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {record.dataEncerramento ? formatLocalDateBr(record.dataEncerramento) : (isOM ? 'Não concluída' : 'Não encerrada')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">{isOM ? 'Autoria da Conclusão' : 'Autoria do Encerramento'}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {record.encerradoPor || (record.status === 'ENCERRADA' && record.atualizadoPor ? record.atualizadoPor : (isOM ? 'Não concluída' : 'Não encerrada'))}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Status Geral</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                    record.status === 'ENCERRADA' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}>
                    {record.statusGeral || (record.status === 'ENCERRADA' ? 'Concluído' : 'Em Andamento')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Abrangência Avaliada</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {record.abrangenciaAvaliada ? 'Sim' : 'Não avaliada'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Seção 7: Aditivos e Retificações Auditadas Pós-Encerramento */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider inline-flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              <Clock className="w-4 h-4 text-purple-500 shrink-0" />
              <span className="leading-none">7. Aditivos e Retificações Auditadas (Histórico Pós-Encerramento)</span>
            </h3>
            {record.retificacoesPosEncerramento && record.retificacoesPosEncerramento.length > 0 ? (
              <div className="space-y-2">
                {record.retificacoesPosEncerramento.map((ret, idx) => (
                  <div key={ret.id || idx} className="p-3.5 rounded-xl border border-purple-200 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/20 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-500 font-semibold text-[11px]">
                      <span className="text-purple-700 dark:text-purple-300 font-bold">Aditivo #{idx + 1} • {ret.responsavel}</span>
                      <span className="font-mono">{formatLocalDateBr(ret.dataHora)}</span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200"><strong>Motivo do Aditivo:</strong> {ret.motivo}</p>
                    <p className="text-slate-600 dark:text-slate-400"><strong>Alteração Efetuada:</strong> {ret.descricaoAlteracao}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-xs text-slate-500 dark:text-slate-400 italic">
                Nenhum aditivo ou retificação pós-encerramento registrado para esta ocorrência.
              </div>
            )}
          </div>

          {/* Rodapé de Assinaturas (Visual Corporativo) */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-6 text-center text-xs">
            <div className="space-y-1">
              <div className="border-b border-slate-400 dark:border-slate-600 pb-8"></div>
              <span className="font-bold block text-slate-800 dark:text-slate-200">{record.emitente || 'Não informado'}</span>
              <span className="text-[10px] text-slate-400">Emitente da Ocorrência</span>
            </div>
            <div className="space-y-1">
              <div className="border-b border-slate-400 dark:border-slate-600 pb-8"></div>
              <span className="font-bold block text-slate-800 dark:text-slate-200">
                {record.responsavelEtapaAtual || record.responsavelInicial || record.disposicaoResponsavel || 'Não atribuído'}
              </span>
              <span className="text-[10px] text-slate-400">Responsável pela Condução</span>
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <div className="border-b border-slate-400 dark:border-slate-600 pb-8"></div>
              <span className="font-bold block text-slate-800 dark:text-slate-200">
                {record.dispensaEficacia
                  ? (record.dispensadoPor || 'Dispensado formalmente')
                  : (record.eficacia?.responsavel || 'Não atribuído')}
              </span>
              <span className="text-[10px] text-slate-400">
                {record.dispensaEficacia ? 'Dispensa Homologada' : 'Avaliador de Eficácia'}
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* Visualizador Lightbox de Foto */}
      {selectedPhotoPreview && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          onClick={() => setSelectedPhotoPreview(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] bg-slate-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col border border-slate-800"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 bg-slate-950/80 border-b border-slate-800 text-white">
              <div className="min-w-0 pr-4">
                <h3 className="font-bold text-sm sm:text-base truncate">
                  {selectedPhotoPreview.nome || 'Visualização da Foto'}
                </h3>
                {selectedPhotoPreview.descricao && (
                  <p className="text-xs text-slate-300 mt-0.5">
                    {selectedPhotoPreview.descricao}
                  </p>
                )}
                {(selectedPhotoPreview.autor || selectedPhotoPreview.dataHora) && (
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Registrado por {selectedPhotoPreview.autor || 'SGQ'} em {formatLocalDateBr(selectedPhotoPreview.dataHora)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isValidEvidenceUrl(selectedPhotoPreview.url) && (
                  <a
                    href={formatEvidenceUrl(selectedPhotoPreview.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                    title="Abrir imagem original em nova aba"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedPhotoPreview(null)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                  title="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-2 sm:p-4 overflow-auto flex items-center justify-center max-h-[calc(90vh-100px)] bg-black/50">
              <img
                src={selectedPhotoPreview.url}
                alt={selectedPhotoPreview.descricao || selectedPhotoPreview.nome || 'Foto ampliada'}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

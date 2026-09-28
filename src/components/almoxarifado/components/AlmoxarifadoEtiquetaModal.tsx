// src/components/almoxarifado/components/AlmoxarifadoEtiquetaModal.tsx
// Modal de Geração e Impressão de Etiquetas de Prateleira e Peças com QR Code

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Printer, 
  Download, 
  Copy, 
  Check, 
  QrCode, 
  Tag, 
  MapPin, 
  Boxes, 
  Layers, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Sliders,
  FileText
} from 'lucide-react';
import QRCode from 'qrcode';
import { AlmoxarifadoItem } from '../../../types/almoxarifadoTypes';

export type TipoLayoutEtiqueta = 'INDIVIDUAL_TERMICA' | 'FOLHA_A4_GRADE';

interface AlmoxarifadoEtiquetaModalProps {
  isOpen: boolean;
  onClose: () => void;
  itens: AlmoxarifadoItem[];
}

export const AlmoxarifadoEtiquetaModal: React.FC<AlmoxarifadoEtiquetaModalProps> = ({
  isOpen,
  onClose,
  itens
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [layout, setLayout] = useState<TipoLayoutEtiqueta>('INDIVIDUAL_TERMICA');
  const [qrCodeDataUrls, setQrCodeDataUrls] = useState<Record<string, string>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const printContainerRef = useRef<HTMLDivElement>(null);

  // Lista normalizada de itens
  const validItens = useMemo(() => {
    return (itens || []).filter(it => Boolean(it && it.codigo));
  }, [itens]);

  const currentItem = validItens[currentIndex] || validItens[0] || null;

  // Gerar QR Codes para os itens selecionados
  useEffect(() => {
    if (!isOpen || validItens.length === 0) return;

    let isMounted = true;
    setIsGeneratingQr(true);

    const generateQrs = async () => {
      const urls: Record<string, string> = {};
      for (const it of validItens) {
        try {
          // Conteúdo do QR Code: Código oficial da peça no Almoxarifado TALOS
          const dataText = `TALOS:ITEM:${it.codigo}`;
          const url = await QRCode.toDataURL(dataText, {
            width: 300,
            margin: 1,
            color: {
              dark: '#0f172a',
              light: '#ffffff'
            }
          });
          urls[it.id || it.codigo] = url;
        } catch (err) {
          console.warn(`Erro ao gerar QR code para ${it.codigo}:`, err);
        }
      }
      if (isMounted) {
        setQrCodeDataUrls(urls);
        setIsGeneratingQr(false);
      }
    };

    generateQrs();

    return () => {
      isMounted = false;
    };
  }, [isOpen, validItens]);

  // Resetar índice ao abrir ou alterar itens
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0);
    }
  }, [isOpen]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (_) {}
  };

  const handleDownloadSingleQr = (item: AlmoxarifadoItem) => {
    const key = item.id || item.codigo;
    const url = qrCodeDataUrls[key];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `etiqueta_qrcode_${item.codigo}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen || validItens.length === 0) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fade-in">
      
      {/* Estilos CSS Scoped para Impressão */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #almoxarifado-print-area, #almoxarifado-print-area * {
            visibility: visible !important;
          }
          #almoxarifado-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 10px !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          .no-print {
            display: none !important;
          }
          .page-break {
            page-break-after: always;
          }
        }
      `}</style>

      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        
        {/* Cabeçalho do Modal */}
        <div className="px-6 py-4.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-xs">
              <QrCode size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Etiquetas de Identificação Física
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
                  {validItens.length} {validItens.length === 1 ? 'Peça' : 'Peças'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Padrão com QR Code para prateleiras, gaveteiros, caixas e identificação unitária.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold uppercase tracking-wider shadow-md shadow-rose-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <Printer size={16} />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Fechar"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Barra de Controles de Layout e Navegação */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3 no-print">
          {/* Seletor de Layout */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setLayout('INDIVIDUAL_TERMICA')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                layout === 'INDIVIDUAL_TERMICA'
                  ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Tag size={14} />
              <span>Etiqueta Individual / Térmica</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('FOLHA_A4_GRADE')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                layout === 'FOLHA_A4_GRADE'
                  ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers size={14} />
              <span>Folha A4 em Grade</span>
            </button>
          </div>

          {/* Navegação entre itens quando no modo individual */}
          {layout === 'INDIVIDUAL_TERMICA' && validItens.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Item {currentIndex + 1} de {validItens.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
                  disabled={currentIndex === 0}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentIndex(prev => Math.min(validItens.length - 1, prev + 1))}
                  disabled={currentIndex === validItens.length - 1}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Corpo Visualizador com Área Imprimível */}
        <div className="flex-1 p-6 overflow-y-auto bg-slate-100/70 dark:bg-slate-950/60">
          <div id="almoxarifado-print-area" ref={printContainerRef}>
            
            {/* 1. MODO: ETIQUETA INDIVIDUAL / TÉRMICA */}
            {layout === 'INDIVIDUAL_TERMICA' && currentItem && (
              <div className="max-w-md mx-auto">
                <div className="bg-white border-2 border-slate-900 rounded-2xl p-5 shadow-xl text-slate-950 flex flex-col gap-3 relative select-none">
                  
                  {/* Topo da Etiqueta */}
                  <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Boxes size={18} className="text-slate-900" />
                      <span className="text-[11px] font-black tracking-widest uppercase">
                        TALOS ALMOXARIFADO
                      </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm bg-slate-900 text-white">
                      {currentItem.categoria || 'PEÇAS'}
                    </span>
                  </div>

                  {/* Corpo da Etiqueta: QR Code + Detalhes Principais */}
                  <div className="flex items-center gap-4 py-1">
                    {/* QR Code */}
                    <div className="w-28 h-28 shrink-0 bg-white border border-slate-300 rounded-xl p-1 flex items-center justify-center">
                      {qrCodeDataUrls[currentItem.id || currentItem.codigo] ? (
                        <img 
                          src={qrCodeDataUrls[currentItem.id || currentItem.codigo]} 
                          alt={`QR ${currentItem.codigo}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="animate-pulse text-xs text-slate-400">Gerando...</div>
                      )}
                    </div>

                    {/* Informações de Destaque */}
                    <div className="flex-1 flex flex-col min-w-0">
                      <div className="text-[11px] font-bold text-slate-500 uppercase">CÓDIGO INTERNO</div>
                      <div className="text-2xl font-black font-mono tracking-tight text-slate-950 truncate">
                        {currentItem.codigo}
                      </div>

                      <div className="mt-1 text-xs font-bold text-slate-800 line-clamp-2 leading-snug">
                        {currentItem.descricao}
                      </div>

                      <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono">
                          {currentItem.unidade || 'UN'}
                        </span>
                        <span>•</span>
                        <span>Mín: {currentItem.estoqueMinimo || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Rodapé da Etiqueta: Localização Física */}
                  <div className="border-t-2 border-dashed border-slate-300 pt-2 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <MapPin size={13} className="text-rose-600" />
                      <span>{currentItem.localizacao || 'Almoxarifado Geral'}</span>
                    </div>

                    {currentItem.caNumero && (
                      <span className="text-[10px] font-extrabold bg-slate-100 px-1.5 py-0.5 rounded">
                        CA: {currentItem.caNumero}
                      </span>
                    )}
                  </div>
                </div>

                {/* Botões Rápidos de Ação Individual */}
                <div className="mt-4 flex items-center justify-center gap-3 no-print">
                  <button
                    type="button"
                    onClick={() => handleCopyCode(currentItem.codigo)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs cursor-pointer"
                  >
                    {copiedCode === currentItem.codigo ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    <span>{copiedCode === currentItem.codigo ? 'Copiado!' : 'Copiar Código'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadSingleQr(currentItem)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Baixar QR Code</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. MODO: FOLHA A4 EM GRADE (MÚLTIPLAS ETIQUETAS) */}
            {layout === 'FOLHA_A4_GRADE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {validItens.map((it) => {
                  const qrUrl = qrCodeDataUrls[it.id || it.codigo];
                  return (
                    <div 
                      key={it.id || it.codigo}
                      className="bg-white border-2 border-slate-900 rounded-xl p-3 shadow-md text-slate-950 flex flex-col justify-between gap-2 select-none page-break-inside-avoid"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-1">
                        <span className="text-[9px] font-black tracking-wider uppercase">TALOS ALMOX.</span>
                        <span className="text-[8px] font-bold uppercase bg-slate-900 text-white px-1 rounded-xs">
                          {it.categoria || 'PEÇA'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="w-18 h-18 shrink-0 bg-white border border-slate-300 rounded p-0.5 flex items-center justify-center">
                          {qrUrl ? (
                            <img src={qrUrl} alt={it.codigo} className="w-full h-full object-contain" />
                          ) : (
                            <div className="text-[8px] text-slate-400">...</div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-base font-black font-mono text-slate-950 truncate">
                            {it.codigo}
                          </div>
                          <div className="text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight">
                            {it.descricao}
                          </div>
                          <div className="mt-1 text-[9px] font-semibold text-slate-600">
                            {it.unidade || 'UN'} | Mín: {it.estoqueMinimo || 0}
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-slate-300 pt-1 flex items-center justify-between text-[9px]">
                        <span className="truncate font-semibold text-slate-700">
                          📍 {it.localizacao || 'Almoxarifado'}
                        </span>
                        {it.caNumero && (
                          <span className="font-bold bg-slate-100 px-1 rounded-xs shrink-0">
                            CA: {it.caNumero}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </div>

        {/* Rodapé Informativo */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 no-print">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-amber-500" />
            <span>Dica: Para impressoras térmicas de rolo (Zebra/Argox), selecione o layout individual.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 font-semibold cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
};

export default AlmoxarifadoEtiquetaModal;

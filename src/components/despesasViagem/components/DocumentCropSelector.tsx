// src/components/despesasViagem/components/DocumentCropSelector.tsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Crop,
  Check,
  RotateCcw,
  X,
  RefreshCw,
  Sparkles,
  DollarSign,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  ArrowDown,
  ArrowUp,
  Info
} from 'lucide-react';
import {
  CropNormalizedRect,
  CropOcrResult,
  processCropRegionOcr
} from '../services/cropOcrService';
import { CurrencyService } from '../services/currencyService';

interface DocumentCropSelectorProps {
  imageSrc: string;
  hintCurrency?: string;
  hintCountry?: string;
  onConfirmAmount: (amount: number, formatted: string, currency: string) => void;
  onCancel: () => void;
}

export const DocumentCropSelector: React.FC<DocumentCropSelectorProps> = ({
  imageSrc,
  hintCurrency,
  hintCountry,
  onConfirmAmount,
  onCancel
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // Estados de seleção
  const [isSelecting, setIsSelecting] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentRect, setCurrentRect] = useState<CropNormalizedRect | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [fitMode, setFitMode] = useState<'fit' | 'natural'>('natural');

  // Estados de processamento
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [ocrResult, setOcrResult] = useState<CropOcrResult | null>(null);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    hintCurrency || (hintCountry === 'Japão' ? 'JPY' : 'BRL')
  );

  // Sincroniza moeda inicial se props mudarem
  useEffect(() => {
    if (hintCurrency) {
      setSelectedCurrency(hintCurrency);
    } else if (hintCountry === 'Japão') {
      setSelectedCurrency('JPY');
    }
  }, [hintCurrency, hintCountry]);

  // Rolagem rápida para facilitar a seleção em notas longas/verticais
  const scrollToBottom = () => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  const scrollToTop = () => {
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };

  // Reseta seleção ao trocar de imagem
  useEffect(() => {
    setCurrentRect(null);
    setOcrResult(null);
    setCustomAmount('');
    setErrorMessage(null);
  }, [imageSrc]);

  /**
   * Converte coordenadas de tela (clientX, clientY) para coordenadas normalizadas (0..1)
   * estritamente relativas à imagem renderizada
   */
  const getNormalizedPoint = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!imgRef.current) return null;
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));

    return {
      x: relX / rect.width,
      y: relY / rect.height
    };
  }, []);

  // Finaliza a seleção garantindo tamanho mínimo confortável e evitando caixas achatadas
  const finalizeSelection = () => {
    if (!isSelecting) return;
    setIsSelecting(false);

    if (!startPoint || !currentRect) {
      setStartPoint(null);
      return;
    }

    // Se o usuário apenas deu um toque/clique simples ou arrastou uma linha fina demais (ex: < 3% de altura):
    // Cria automaticamente uma caixa retangular confortável centralizada no ponto de toque/clique
    if (currentRect.width < 0.06 || currentRect.height < 0.03) {
      const boxW = 0.45;
      const boxH = 0.08;
      const centerX = Math.max(0, Math.min(1, startPoint.x));
      const centerY = Math.max(0, Math.min(1, startPoint.y));
      const newX = Math.max(0, Math.min(1 - boxW, centerX - boxW / 2));
      const newY = Math.max(0, Math.min(1 - boxH, centerY - boxH / 2));
      setCurrentRect({ x: newX, y: newY, width: boxW, height: boxH });
    } else {
      // Garante dimensões mínimas para captura de alta resolução do OCR
      const safeW = Math.max(0.08, currentRect.width);
      const safeH = Math.max(0.035, currentRect.height);
      const safeX = Math.min(1 - safeW, currentRect.x);
      const safeY = Math.min(1 - safeH, currentRect.y);
      setCurrentRect({ x: safeX, y: safeY, width: safeW, height: safeH });
    }

    setStartPoint(null);
  };

  // Handlers de Mouse
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isAnalyzing || ocrResult) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;

    setIsSelecting(true);
    setStartPoint(pt);
    setCurrentRect({ x: pt.x, y: pt.y, width: 0.01, height: 0.01 });
    setErrorMessage(null);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSelecting || !startPoint) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;

    const x = Math.min(startPoint.x, pt.x);
    const y = Math.min(startPoint.y, pt.y);
    const width = Math.max(0.01, Math.abs(pt.x - startPoint.x));
    const height = Math.max(0.01, Math.abs(pt.y - startPoint.y));

    setCurrentRect({ x, y, width, height });
  };

  const handleMouseUp = () => {
    finalizeSelection();
  };

  // Handlers de Touch (Mobile)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isAnalyzing || ocrResult || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const pt = getNormalizedPoint(touch.clientX, touch.clientY);
    if (!pt) return;

    setIsSelecting(true);
    setStartPoint(pt);
    setCurrentRect({ x: pt.x, y: pt.y, width: 0.01, height: 0.01 });
    setErrorMessage(null);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isSelecting || !startPoint || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const pt = getNormalizedPoint(touch.clientX, touch.clientY);
    if (!pt) return;

    const x = Math.min(startPoint.x, pt.x);
    const y = Math.min(startPoint.y, pt.y);
    const width = Math.max(0.01, Math.abs(pt.x - startPoint.x));
    const height = Math.max(0.01, Math.abs(pt.y - startPoint.y));

    setCurrentRect({ x, y, width, height });
  };

  const handleTouchEnd = () => {
    finalizeSelection();
  };

  // Demarcação direta e assistida da região onde quase todos os cupons/recibos colocam o Total
  const selectTotalRegionAutomatically = () => {
    setCurrentRect({
      x: 0.10,
      y: 0.68,
      width: 0.80,
      height: 0.22
    });
    setErrorMessage(null);
    scrollToBottom();
  };

  // Expande a seleção atual em 25% para abranger eventuais rótulos cortados
  const expandSelection = () => {
    if (!currentRect) return;
    const deltaW = currentRect.width * 0.25;
    const deltaH = currentRect.height * 0.35;
    const newW = Math.min(1.0, currentRect.width + deltaW);
    const newH = Math.min(1.0, currentRect.height + deltaH);
    const newX = Math.max(0, Math.min(1.0 - newW, currentRect.x - deltaW / 2));
    const newY = Math.max(0, Math.min(1.0 - newH, currentRect.y - deltaH / 2));
    setCurrentRect({ x: newX, y: newY, width: newW, height: newH });
  };

  // Alterna a moeda ativa e ajusta a formatação e correções de artefatos instantaneamente
  const handleCurrencySwitch = (newCur: string) => {
    setSelectedCurrency(newCur);
    if (!customAmount.trim()) return;

    if (newCur === 'JPY') {
      // Se estava formatado com centavos (ex: 14209,00), extrai apenas a parte inteira
      const integerPart = customAmount.includes(',') || (customAmount.includes('.') && customAmount.split('.')[1]?.length <= 2)
        ? customAmount.split(/[,\.]/)[0]
        : customAmount;
      const digitsOnly = integerPart.replace(/[^\d]/g, '');
      let fixedVal = digitsOnly;
      // Corrige artefatos comuns de Yen lido como 1 ou zero térmico lido como 9
      if (/^1[1-9]\d{3}$/.test(digitsOnly)) {
        const stripped = digitsOnly.slice(1);
        fixedVal = stripped.endsWith('9') ? stripped.slice(0, -1) + '0' : stripped;
      } else if (/^[1-9]\d{2,3}9$/.test(digitsOnly)) {
        fixedVal = digitsOnly.slice(0, -1) + '0';
      }
      setCustomAmount(fixedVal || digitsOnly);
    } else {
      // Se mudou para BRL/USD/EUR e era número inteiro, formata com casas decimais
      if (!customAmount.includes(',') && !customAmount.includes('.')) {
        const num = parseFloat(customAmount.replace(/[^\d]/g, ''));
        if (!isNaN(num) && num > 0) {
          setCustomAmount(num.toFixed(2).replace('.', ','));
        }
      }
    }
  };

  const handleExecuteOcr = async () => {
    if (!currentRect) {
      setErrorMessage('Por favor, selecione uma área da nota fiscal antes de prosseguir.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const res = await processCropRegionOcr(imageSrc, currentRect, {
        hintCurrency: selectedCurrency || hintCurrency,
        hintCountry,
        targetField: 'totalAmount'
      });

      setOcrResult(res);

      const activeCurrency = res.detectedCurrency || selectedCurrency || hintCurrency || (hintCountry === 'Japão' ? 'JPY' : 'BRL');
      setSelectedCurrency(activeCurrency);

      let valStr = '';
      if (res.identifiedAmount !== undefined && res.identifiedAmount > 0) {
        valStr = activeCurrency === 'JPY'
          ? Math.round(res.identifiedAmount).toString()
          : res.identifiedAmount.toFixed(2).replace('.', ',');
      }

      setCustomAmount(valStr);
      if (!valStr) {
        setErrorMessage('Não foi possível identificar o número automaticamente neste recorte. Digite o valor exibido na imagem para preencher o formulário.');
      }
    } catch (err: any) {
      setErrorMessage('Erro ao executar leitura da área selecionada: ' + (err?.message || 'Falha de comunicação.'));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirm = () => {
    const activeCurrency = selectedCurrency || ocrResult?.detectedCurrency || hintCurrency || (hintCountry === 'Japão' ? 'JPY' : 'BRL');
    let finalAmount = ocrResult?.identifiedAmount;

    if (customAmount.trim()) {
      const parsed = activeCurrency === 'JPY'
        ? parseInt(customAmount.replace(/[^\d]/g, ''), 10)
        : parseFloat(customAmount.replace(/\./g, '').replace(',', '.'));
      if (!isNaN(parsed) && parsed > 0) {
        finalAmount = parsed;
      }
    }

    if (finalAmount !== undefined && finalAmount > 0) {
      const symbol = CurrencyService.getCurrencyMeta(activeCurrency).symbol;
      const formatted = activeCurrency === 'JPY'
        ? `${symbol} ${Math.round(finalAmount).toLocaleString('pt-BR')}`
        : `${symbol} ${finalAmount.toFixed(2).replace('.', ',')}`;

      onConfirmAmount(finalAmount, formatted, activeCurrency);
    }
  };

  const handleResetSelection = () => {
    setCurrentRect(null);
    setOcrResult(null);
    setCustomAmount('');
    setErrorMessage(null);
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-950 text-slate-100 rounded-2xl overflow-hidden border border-rose-500/30 shadow-2xl animate-fade-in">
      {/* Barra Superior Informativa e de Controles */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/30">
            <Crop className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-white uppercase tracking-wider block">
              Seleção Manual de Área (OCR Assistido)
            </span>
            <span className="text-[11px] text-slate-400 block">
              Arraste sobre a região da nota que contém o <strong>Valor Total</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {/* Botão de Demarcação Automática do Rodapé (Região do Total) */}
          <button
            type="button"
            onClick={selectTotalRegionAutomatically}
            title="Posicionar retângulo diretamente na região do Total no rodapé da nota"
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs flex items-center gap-1.5 border border-rose-500/40 transition-colors cursor-pointer"
          >
            <Crop className="w-3.5 h-3.5 text-rose-400" />
            <span>Demarcar Área do Total</span>
          </button>

          {/* Botão para Expandir Área Selecionada */}
          {currentRect && (
            <button
              type="button"
              onClick={expandSelection}
              title="Expandir a caixa de seleção em 25% para abranger eventuais rótulos cortados"
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 font-semibold text-xs flex items-center gap-1 border border-teal-500/30 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3 text-teal-400" />
              <span className="hidden sm:inline">Ampliar Caixa</span>
            </button>
          )}

          {/* Botões de Rolagem Rápida para o Total / Topo da Nota */}
          <button
            type="button"
            onClick={scrollToBottom}
            title="Rolar direto para a região do Total no rodapé da nota"
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1 border border-amber-500/30 transition-colors cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Ir ao Rodapé</span>
          </button>
          <button
            type="button"
            onClick={scrollToTop}
            title="Rolar para o topo da nota"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>

          {/* Alternar entre Enquadramento Total (Fit) e Tamanho Real */}
          <button
            type="button"
            onClick={() => setFitMode(prev => prev === 'fit' ? 'natural' : 'fit')}
            title={fitMode === 'fit' ? 'Ver em largura natural com rolagem' : 'Enquadrar nota inteira na tela'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              fitMode === 'fit'
                ? 'bg-rose-950/70 text-rose-300 border border-rose-500 font-bold'
                : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            {fitMode === 'fit' ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setZoomLevel(prev => Math.min(prev + 0.25, 2.5))}
            title="Aumentar Zoom"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel(prev => Math.max(prev - 0.25, 0.75))}
            title="Diminuir Zoom"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCancel}
            title="Fechar seleção manual"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Área Central de Visualização com Canvas de Seleção Retangular */}
      <div
        ref={containerRef}
        className="relative flex-1 bg-slate-950 overflow-y-auto overflow-x-auto p-4 select-none flex flex-col items-center"
      >
        <div
          className="relative inline-block cursor-crosshair max-w-full my-auto"
          style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center', transition: 'transform 0.15s ease' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Documento para recorte"
            className={`${fitMode === 'fit' ? 'max-h-[58vh] w-auto object-contain' : 'w-auto max-w-full sm:max-w-[480px]'} rounded shadow-2xl pointer-events-none block`}
            draggable={false}
          />

          {/* Retângulo de Seleção Sobreposto */}
          {currentRect && (
            <div
              className="absolute border-2 border-rose-400 bg-rose-500/25 pointer-events-none z-10 transition-none shadow-[0_0_12px_rgba(244,63,94,0.5)] rounded-xs"
              style={{
                left: `${currentRect.x * 100}%`,
                top: `${currentRect.y * 100}%`,
                width: `${currentRect.width * 100}%`,
                height: `${currentRect.height * 100}%`
              }}
            >
              {/* Marcadores nos 4 cantos para precisão visual */}
              <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-white border border-rose-600 rounded-full shadow" />
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-white border border-rose-600 rounded-full shadow" />
              <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-white border border-rose-600 rounded-full shadow" />
              <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-white border border-rose-600 rounded-full shadow" />

              {/* Tag com dimensões aproximadas */}
              <div className="absolute -top-6 left-0 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                Área Selecionada
              </div>
            </div>
          )}

          {/* Overlay de carregamento do recorte */}
          {isAnalyzing && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-white z-30 p-4 rounded">
              <RefreshCw className="w-8 h-8 animate-spin text-rose-400 mb-2" />
              <span className="text-xs font-bold">Processando região selecionada...</span>
              <span className="text-[11px] text-slate-400 mt-0.5">Executando OCR com contraste adaptativo</span>
            </div>
          )}
        </div>
      </div>

      {/* Painel Inferior: Confirmação do Resultado ou Ações de Leitura */}
      <div className="bg-slate-900 border-t border-slate-800 p-3 sm:p-4 space-y-2.5">
        {errorMessage && (
          <div className="p-2.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {ocrResult ? (() => {
          const activeCur = selectedCurrency || ocrResult.detectedCurrency || hintCurrency || (hintCountry === 'Japão' ? 'JPY' : 'BRL');
          const curSymbol = CurrencyService.getCurrencyMeta(activeCur).symbol;
          const isJpActive = activeCur === 'JPY';

          return (
            /* Card de Confirmação e Ajuste do Valor Extraído */
            <div className="p-3 bg-slate-950/90 border border-emerald-500/40 rounded-xl space-y-3 animate-fade-in shadow-lg">
              <div className="flex items-start gap-3">
                {ocrResult.croppedImageDataUrl && (
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <img
                      src={ocrResult.croppedImageDataUrl}
                      alt="Recorte da área"
                      className="w-20 h-14 object-contain bg-slate-900 rounded-lg border border-slate-800"
                    />
                    <span className="text-[9px] text-slate-500">Recorte</span>
                  </div>
                )}
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      Valor Identificado da Região
                    </span>

                    {/* Seletor Rápido de Moeda (JPY, BRL, USD, EUR) */}
                    <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                      {[
                        { code: 'JPY', label: '¥ JPY' },
                        { code: 'BRL', label: 'R$ BRL' },
                        { code: 'USD', label: '$ USD' },
                        { code: 'EUR', label: '€ EUR' }
                      ].map(c => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => handleCurrencySwitch(c.code)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                            activeCur === c.code
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-amber-400">
                      {curSymbol}
                    </span>
                    <input
                      type="text"
                      value={customAmount}
                      onChange={e => setCustomAmount(e.target.value)}
                      placeholder={isJpActive ? 'Ex: 4200' : '0,00'}
                      autoFocus
                      className="text-lg font-black bg-slate-900 text-white border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-lg px-2.5 py-1 w-32 focus:outline-none"
                    />
                    {customAmount.trim() && (
                      <span className="text-xs text-slate-400 truncate">
                        ({curSymbol} {isJpActive ? Math.round(Number(customAmount.replace(/[^\d]/g, '') || 0)).toLocaleString('pt-BR') : customAmount})
                      </span>
                    )}
                  </div>

                  {/* Sugestões Rápidas de 1 Clique (ex: ¥ 4.200 se leu 14.209 no OCR) */}
                  {ocrResult.suggestedAlternatives && ocrResult.suggestedAlternatives.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[10px] text-slate-400 font-semibold">Sugestões:</span>
                      {ocrResult.suggestedAlternatives.slice(0, 4).map((altVal) => {
                        const altStr = isJpActive ? Math.round(altVal).toString() : altVal.toFixed(2).replace('.', ',');
                        const isSelected = customAmount === altStr;
                        return (
                          <button
                            key={altVal}
                            type="button"
                            onClick={() => setCustomAmount(altStr)}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500 text-slate-950 shadow-sm ring-1 ring-emerald-400'
                                : 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                            }`}
                          >
                            {curSymbol} {isJpActive ? Math.round(altVal).toLocaleString('pt-BR') : altStr}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {ocrResult.text && (
                    <span className="text-[10px] text-slate-400 truncate block" title={ocrResult.text}>
                      Texto lido: "{ocrResult.text.replace(/\s+/g, ' ')}"
                    </span>
                  )}
                </div>
              </div>

              {/* Ações: Botão Preencher Campo Valor sempre 100% visível e destacado */}
              <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleResetSelection}
                  className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Refazer</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={!customAmount.trim()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>Colocar no Campo Valor ({curSymbol} {customAmount || '0'})</span>
                </button>
              </div>
            </div>
          );
        })() : (
          /* Ações Primárias de Seleção */
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
              <Maximize2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>
                {currentRect
                  ? 'Área selecionada. Clique em "Ler Área Selecionada" para extrair.'
                  : 'Arraste um retângulo sobre o valor ou clique em "Demarcar Área do Total".'}
              </span>
              {!currentRect && (
                <button
                  type="button"
                  onClick={selectTotalRegionAutomatically}
                  className="ml-1 text-[11px] text-amber-300 underline font-semibold hover:text-amber-200 cursor-pointer"
                >
                  Demarcar Total agora
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {currentRect && (
                <button
                  type="button"
                  onClick={handleResetSelection}
                  disabled={isAnalyzing}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpar Seleção
                </button>
              )}
              <button
                type="button"
                onClick={onCancel}
                disabled={isAnalyzing}
                className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecuteOcr}
                disabled={!currentRect || isAnalyzing}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-rose-500/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crop className="w-3.5 h-3.5" />
                )}
                Ler Área Selecionada
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


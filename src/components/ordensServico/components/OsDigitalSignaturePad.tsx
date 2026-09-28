// src/components/ordensServico/components/OsDigitalSignaturePad.tsx
// Coletor de Assinatura Digital Touch / Mouse para Encerramento de O.S (Padrão SMRP / ISO 55000)

import React, { useRef, useState, useEffect } from 'react';
import { 
  PenTool, 
  RotateCcw, 
  Check, 
  UserCheck, 
  Calendar, 
  Lock,
  Trash2
} from 'lucide-react';

interface OsDigitalSignaturePadProps {
  label: string;
  roleLabel?: string;
  defaultSignerName?: string;
  savedSignature?: string; // Data URL base64
  savedDate?: string;
  onConfirmSignature: (signatureBase64: string, signerName: string) => void;
  onClearSavedSignature?: () => void;
  readOnly?: boolean;
}

export const OsDigitalSignaturePad: React.FC<OsDigitalSignaturePadProps> = ({
  label,
  roleLabel = 'Técnico Responsável',
  defaultSignerName = '',
  savedSignature,
  savedDate,
  onConfirmSignature,
  onClearSavedSignature,
  readOnly = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signerName, setSignerName] = useState(defaultSignerName);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [isSigned, setIsSigned] = useState(!!savedSignature);

  useEffect(() => {
    if (defaultSignerName && !signerName) {
      setSignerName(defaultSignerName);
    }
  }, [defaultSignerName]);

  useEffect(() => {
    setIsSigned(!!savedSignature);
  }, [savedSignature]);

  // Inicializa o canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isSigned) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Resolução nítida para telas de alta densidade
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    ctx.strokeStyle = '#0f172a'; // Cor escura para assinatura
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [isSigned]);

  // Obter coordenadas relativas ao canvas
  const getCoordinates = (e: MouseEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      };
    }
    return {
      x: (e as MouseEvent).clientX - rect.left,
      y: (e as MouseEvent).clientY - rect.top
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (readOnly || isSigned) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e.nativeEvent);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || readOnly || isSigned) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e.nativeEvent);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;

    const dataUrl = canvas.toDataURL('image/png');
    onConfirmSignature(dataUrl, signerName.trim() || defaultSignerName || 'Signatário');
    setIsSigned(true);
  };

  const handleReassinar = () => {
    if (readOnly) return;
    setIsSigned(false);
    setHasDrawn(false);
    if (onClearSavedSignature) {
      onClearSavedSignature();
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
      
      {/* Topo: Título & Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PenTool size={16} className="text-indigo-600 dark:text-indigo-400" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            {label}
          </h4>
        </div>

        {isSigned ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
            <UserCheck size={12} />
            <span>Assinado Digitalmente</span>
          </span>
        ) : (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            Pendente de Assinatura
          </span>
        )}
      </div>

      {/* Identificação do Signatário */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Nome do Signatário ({roleLabel})
          </label>
          <input
            type="text"
            disabled={readOnly || isSigned}
            value={signerName}
            onChange={e => setSignerName(e.target.value)}
            placeholder="Nome completo de quem assina..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-medium"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Carimbo de Data / Hora
          </label>
          <div className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs flex items-center gap-1.5 font-mono">
            <Calendar size={13} className="text-slate-400" />
            <span>{savedDate || new Date().toLocaleString('pt-BR')}</span>
          </div>
        </div>
      </div>

      {/* Área da Assinatura: Canvas ou Preview Salvo */}
      {isSigned && savedSignature ? (
        <div className="relative p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center space-y-2">
          <img 
            src={savedSignature} 
            alt="Assinatura Digital Registrada" 
            className="max-h-24 object-contain filter dark:invert"
          />
          <div className="w-48 border-t border-slate-300 dark:border-slate-600 text-center pt-1 text-[10px] text-slate-500">
            {signerName || defaultSignerName} • {roleLabel}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={handleReassinar}
              className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 pt-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Limpar e Assinar Novamente</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-850 overflow-hidden">
            <canvas
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              className="w-full h-28 cursor-crosshair touch-none"
            />
            
            {/* Linha visual de guia para assinatura */}
            <div className="absolute bottom-6 left-6 right-6 border-b border-slate-300 dark:border-slate-600 pointer-events-none" />
            <span className="absolute bottom-1 right-3 text-[9px] text-slate-400 pointer-events-none select-none">
              Assine com o dedo ou mouse na linha acima
            </span>
          </div>

          {/* Ações de Canvas: Limpar e Confirmar */}
          {!readOnly && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleClearCanvas}
                disabled={!hasDrawn}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Limpar Traço</span>
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={!hasDrawn}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={14} />
                <span>Validar Assinatura</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="text-[10px] text-slate-400 flex items-center gap-1">
        <Lock size={10} />
        <span>Registro de conformidade com validade jurídica interna vinculada à O.S.</span>
      </div>

    </div>
  );
};

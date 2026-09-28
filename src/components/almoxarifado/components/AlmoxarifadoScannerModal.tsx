// src/components/almoxarifado/components/AlmoxarifadoScannerModal.tsx
// Modal de Scanner por Câmera para Leitura Instantânea de QR Code e Código de Barras

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Camera, 
  RotateCw, 
  Flashlight, 
  Zap, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  Scan, 
  Keyboard, 
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-react';

interface AlmoxarifadoScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (scannedCode: string) => void;
  title?: string;
  subtitle?: string;
}

export const AlmoxarifadoScannerModal: React.FC<AlmoxarifadoScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
  title = 'Escanear Peça ou Prateleira',
  subtitle = 'Aponte a câmera para o QR Code ou Código de Barras do item'
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [hasTorch, setHasTorch] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [lastDetectedCode, setLastDetectedCode] = useState<string | null>(null);

  const animationFrameId = useRef<number | null>(null);
  const isComponentMounted = useRef(true);

  // Beep Sonoro com Web Audio API
  const playBeep = useCallback(() => {
    if (isMuted) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime); // C6 nota brilhante
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (_) {}
  }, [isMuted]);

  // Limpeza de stream
  const stopStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
  }, [stream]);

  // Inicializar câmera
  const startCamera = useCallback(async (deviceId?: string) => {
    stopStream();
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Seu navegador não possui suporte para acesso à câmera.');
      setHasCameraPermission(false);
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: deviceId 
          ? { deviceId: { exact: deviceId } }
          : { 
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            },
        audio: false
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!isComponentMounted.current) {
        newStream.getTracks().forEach(t => t.stop());
        return;
      }

      setStream(newStream);
      setHasCameraPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        await videoRef.current.play();
      }

      // Detectar capacidade de lanterna (Torch)
      const track = newStream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};
        setHasTorch(Boolean(capabilities.torch));
      }

      // Enumerar câmeras disponíveis
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      setAvailableDevices(videoDevices);
      if (!deviceId && videoDevices.length > 0) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }

    } catch (err: any) {
      console.warn('Erro ao acessar câmera:', err);
      setHasCameraPermission(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Permissão para câmera foi negada. Permita o acesso no navegador ou digite o código manualmente.');
      } else {
        setCameraError('Não foi possível iniciar a câmera. Verifique se outro aplicativo está usando-a.');
      }
    }
  }, [stopStream]);

  // Ligar / Desligar Lanterna
  const toggleTorch = async () => {
    if (!stream || !hasTorch) return;
    try {
      const track = stream.getVideoTracks()[0];
      if (track) {
        const nextState = !isTorchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextState }]
        });
        setIsTorchOn(nextState);
      }
    } catch (e) {
      console.warn('Falha ao acionar lanterna:', e);
    }
  };

  // Alternar entre câmeras
  const switchCamera = () => {
    if (availableDevices.length < 2) return;
    const currentIndex = availableDevices.findIndex(d => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % availableDevices.length;
    const nextDevice = availableDevices[nextIndex];
    setSelectedDeviceId(nextDevice.deviceId);
    startCamera(nextDevice.deviceId);
  };

  // Normalizador de Código lido
  const handleDecodedCode = useCallback((rawCode: string) => {
    if (!rawCode || isDetecting) return;
    let code = rawCode.trim();

    // Se tiver o padrão TALOS oficial: TALOS:ITEM:PEC-001 -> PEC-001
    if (code.startsWith('TALOS:ITEM:')) {
      code = code.replace('TALOS:ITEM:', '').trim();
    } else if (code.includes('/#/item/')) {
      // Se for uma URL de item
      const parts = code.split('/#/item/');
      if (parts[1]) code = parts[1].split('?')[0].trim();
    } else if (code.includes('/ativo/')) {
      // Se for uma URL de etiqueta de Ativo Patrimonial
      const parts = code.split('/ativo/');
      if (parts[1]) code = parts[1].split('?')[0].trim();
    } else if (code.includes('/#/ativo/')) {
      const parts = code.split('/#/ativo/');
      if (parts[1]) code = parts[1].split('?')[0].trim();
    }

    setIsDetecting(true);
    setLastDetectedCode(code);
    playBeep();

    if (navigator.vibrate) {
      try {
        navigator.vibrate([40, 60, 40]);
      } catch (_) {}
    }

    setTimeout(() => {
      onScan(code);
      onClose();
    }, 400);
  }, [isDetecting, playBeep, onScan, onClose]);

  // Loop de Detecção Contínua com BarcodeDetector (Suporte Nativo a QR Code e Códigos Industriais)
  useEffect(() => {
    if (!isOpen || !stream || !hasCameraPermission) return;

    let detector: any = null;
    if ('BarcodeDetector' in window) {
      try {
        detector = new (window as any).BarcodeDetector({
          formats: ['qr_code', 'ean_13', 'code_128', 'code_39', 'itf']
        });
      } catch (e) {
        console.warn('BarcodeDetector format init error:', e);
      }
    }

    let lastScanTime = 0;

    const scanFrame = async (timestamp: number) => {
      if (!isComponentMounted.current || isDetecting) return;

      // Throttle para 150ms para poupar bateria e processador
      if (timestamp - lastScanTime >= 150 && videoRef.current && detector) {
        lastScanTime = timestamp;
        if (videoRef.current.readyState >= 2) {
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes && barcodes.length > 0) {
              const detected = barcodes[0].rawValue;
              if (detected) {
                handleDecodedCode(detected);
                return;
              }
            }
          } catch (_) {}
        }
      }

      animationFrameId.current = requestAnimationFrame(scanFrame);
    };

    if (detector) {
      animationFrameId.current = requestAnimationFrame(scanFrame);
    }

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
        animationFrameId.current = null;
      }
    };
  }, [isOpen, stream, hasCameraPermission, isDetecting, handleDecodedCode]);

  // Ciclo de Vida do Modal
  useEffect(() => {
    isComponentMounted.current = true;
    if (isOpen) {
      setIsDetecting(false);
      setLastDetectedCode(null);
      startCamera();
    } else {
      stopStream();
    }

    return () => {
      isComponentMounted.current = false;
      stopStream();
    };
  }, [isOpen, startCamera, stopStream]);

  // Envio Manual do Código
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecodedCode(manualCode.trim());
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white my-auto max-h-[95vh]">
        
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shadow-xs">
              <Scan size={22} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                {title}
              </h3>
              <p className="text-xs text-slate-400">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Área Visual do Vídeo / Câmera */}
        <div className="relative aspect-[4/3] sm:aspect-video bg-black flex items-center justify-center overflow-hidden">
          
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          <canvas ref={canvasRef} className="hidden" />

          {/* Mira de Escaneamento e Retículo */}
          {hasCameraPermission && !cameraError && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
              <div className="relative w-64 h-64 border-2 border-rose-500/60 rounded-3xl shadow-[0_0_0_9999px_rgba(15,23,42,0.65)] flex items-center justify-center overflow-hidden">
                
                {/* Cantos Estilizados */}
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-rose-500 rounded-tl-xl" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-rose-500 rounded-tr-xl" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-rose-500 rounded-bl-xl" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-rose-500 rounded-br-xl" />

                {/* Laser de Varredura Animado */}
                <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-rose-400 to-transparent shadow-[0_0_12px_#f43f5e] animate-pulse" />

                {/* Confirmação Visual ao Detectar */}
                {lastDetectedCode && (
                  <div className="absolute inset-0 bg-emerald-500/30 backdrop-blur-xs flex flex-col items-center justify-center text-white p-3 text-center animate-fade-in">
                    <CheckCircle2 size={42} className="text-emerald-400 mb-1 animate-bounce" />
                    <span className="text-xs font-bold uppercase tracking-wider">Código Identificado</span>
                    <span className="text-sm font-black font-mono mt-0.5">{lastDetectedCode}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mensagem de Erro de Câmera */}
          {cameraError && (
            <div className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center bg-slate-950/90">
              <AlertTriangle size={36} className="text-amber-400 mb-2" />
              <div className="text-sm font-bold text-white mb-1">Câmera Indisponível</div>
              <p className="text-xs text-slate-400 max-w-xs mb-4">{cameraError}</p>
              <button
                type="button"
                onClick={() => startCamera()}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Tentar Novamente
              </button>
            </div>
          )}

          {/* Botões de Ação na Câmera (Flutuantes) */}
          {hasCameraPermission && (
            <div className="absolute top-3 right-3 flex items-center gap-2">
              {/* Botão de Lanterna (Se Suportado) */}
              {hasTorch && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`p-2.5 rounded-xl backdrop-blur-md transition-all cursor-pointer ${
                    isTorchOn 
                      ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30' 
                      : 'bg-black/50 text-white hover:bg-black/70'
                  }`}
                  title={isTorchOn ? 'Desligar Lanterna' : 'Ligar Lanterna'}
                >
                  <Flashlight size={18} />
                </button>
              )}

              {/* Botão Alternar Câmera */}
              {availableDevices.length > 1 && (
                <button
                  type="button"
                  onClick={switchCamera}
                  className="p-2.5 rounded-xl bg-black/50 backdrop-blur-md text-white hover:bg-black/70 transition-all cursor-pointer"
                  title="Trocar Câmera"
                >
                  <RotateCw size={18} />
                </button>
              )}

              {/* Botão de Som Beep */}
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="p-2.5 rounded-xl bg-black/50 backdrop-blur-md text-white hover:bg-black/70 transition-all cursor-pointer"
                title={isMuted ? 'Ativar Som' : 'Silenciar'}
              >
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            </div>
          )}
        </div>

        {/* Área Inferior: Entrada Manual / Leitor USB */}
        <div className="p-5 border-t border-slate-800 bg-slate-900/70">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Keyboard size={14} />
            <span>Digitação Rápida ou Leitor USB</span>
          </div>

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Ex: PEC-001, 789123456789..."
                className="w-full pl-3 pr-8 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 font-mono"
                autoFocus
              />
              {manualCode && (
                <button
                  type="button"
                  onClick={() => setManualCode('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Buscar
            </button>
          </form>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Sparkles size={12} className="text-rose-400" />
              <span>Compatível com QR Code e Código de Barras (EAN/128/39)</span>
            </span>

            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white underline cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};

export default AlmoxarifadoScannerModal;

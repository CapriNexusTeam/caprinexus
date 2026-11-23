// src/components/common/QrCodeScannerModal.tsx
// Modal de Leitura de QR Code Patrimonial por Câmera Mobile com Fallback Manual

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
  Volume2, 
  VolumeX,
  QrCode,
  ArrowRight
} from 'lucide-react';

export interface QrCodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (tagOrCode: string) => void;
  title?: string;
  subtitle?: string;
}

/**
 * Extrai a TAG ou Código Patrimonial a partir de qualquer formato de QR Code escaneado:
 * - URL com hash: https://.../#/ativo/TAG-001 -> TAG-001
 * - URL com hash patrimonio: https://.../#/patrimonio/MOT-01 -> MOT-01
 * - URL direta: https://.../ativo/TAG-001 -> TAG-001
 * - Prefixo TALOS: TALOS:ATIVO:TAG-001 -> TAG-001
 * - TAG direta: TAG-001 -> TAG-001
 */
export function extractTagFromQrCode(rawCode: string): string {
  if (!rawCode) return '';
  let code = rawCode.trim();

  // Remove prefixos conhecidos
  if (code.startsWith('TALOS:ATIVO:')) {
    code = code.replace('TALOS:ATIVO:', '').trim();
  } else if (code.startsWith('CAPRI:ATIVO:')) {
    code = code.replace('CAPRI:ATIVO:', '').trim();
  } else if (code.startsWith('TAG:')) {
    code = code.replace('TAG:', '').trim();
  }

  // Se for uma URL com rota de ativo ou patrimônio
  if (code.includes('/#/ativo/')) {
    const parts = code.split('/#/ativo/');
    if (parts[1]) code = parts[1].split('?')[0].split('/')[0].trim();
  } else if (code.includes('/#/patrimonio/')) {
    const parts = code.split('/#/patrimonio/');
    if (parts[1]) code = parts[1].split('?')[0].split('/')[0].trim();
  } else if (code.includes('/ativo/')) {
    const parts = code.split('/ativo/');
    if (parts[1]) code = parts[1].split('?')[0].split('/')[0].trim();
  } else if (code.includes('/patrimonio/')) {
    const parts = code.split('/patrimonio/');
    if (parts[1]) code = parts[1].split('?')[0].split('/')[0].trim();
  }

  // Remove barras e decodifica caracteres de URL (ex: %20 -> espaço)
  try {
    code = decodeURIComponent(code);
  } catch {}

  return code.replace(/^\/+|\/+$/g, '').trim();
}

export const QrCodeScannerModal: React.FC<QrCodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
  title = 'Escanear QR Code Patrimonial',
  subtitle = 'Aponte a câmera para o QR Code da plaqueta do ativo para abrir a O.S.'
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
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

  // Beep sonoro de confirmação com Web Audio API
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

  // Limpeza de stream de vídeo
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
        audio: false,
        video: deviceId 
          ? { deviceId: { exact: deviceId } }
          : {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
      };

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!isComponentMounted.current) {
        mediaStream.getTracks().forEach(track => track.stop());
        return;
      }

      setStream(mediaStream);
      setHasCameraPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play().catch(() => {});
      }

      // Verifica suporte a lanterna
      const track = mediaStream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};
        setHasTorch(Boolean(capabilities.torch));
      }

      // Lista dispositivos de vídeo disponíveis
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter(d => d.kind === 'videoinput');
        setAvailableDevices(videoInputs);
        if (!selectedDeviceId && videoInputs.length > 0) {
          const currentTrack = mediaStream.getVideoTracks()[0];
          const currentSettings = currentTrack ? currentTrack.getSettings() : {};
          setSelectedDeviceId(currentSettings.deviceId || videoInputs[0].deviceId);
        }
      } catch (_) {}

    } catch (err: any) {
      console.warn('Erro ao acessar câmera:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Permissão da câmera bloqueada. Habilite o acesso nas configurações do navegador ou digite a TAG manualmente.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('Nenhuma câmera foi encontrada no dispositivo. Utilize a digitação manual abaixo.');
      } else {
        setCameraError('Não foi possível iniciar a câmera. Utilize a digitação manual da TAG abaixo.');
      }
      setHasCameraPermission(false);
    }
  }, [stopStream, selectedDeviceId]);

  // Ligar e Desligar Lanterna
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

  // Alternar entre câmeras (traseira / frontal)
  const switchCamera = () => {
    if (availableDevices.length < 2) return;
    const currentIndex = availableDevices.findIndex(d => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % availableDevices.length;
    const nextDevice = availableDevices[nextIndex];
    setSelectedDeviceId(nextDevice.deviceId);
    startCamera(nextDevice.deviceId);
  };

  // Trata código decodificado
  const handleDecodedCode = useCallback((rawCode: string) => {
    if (!rawCode || isDetecting) return;
    const cleanTag = extractTagFromQrCode(rawCode);
    if (!cleanTag) return;

    setIsDetecting(true);
    setLastDetectedCode(cleanTag);
    playBeep();

    if (navigator.vibrate) {
      try {
        navigator.vibrate([40, 60, 40]);
      } catch (_) {}
    }

    setTimeout(() => {
      onScan(cleanTag);
      onClose();
    }, 350);
  }, [isDetecting, playBeep, onScan, onClose]);

  // Loop de detecção contínua com BarcodeDetector
  useEffect(() => {
    if (!isOpen || !stream || !hasCameraPermission) return;

    let detector: any = null;
    if ('BarcodeDetector' in window) {
      try {
        detector = new (window as any).BarcodeDetector({
          formats: ['qr_code', 'code_128', 'code_39']
        });
      } catch (e) {
        console.warn('BarcodeDetector init error:', e);
      }
    }

    let lastScanTime = 0;

    const scanFrame = async (timestamp: number) => {
      if (!isComponentMounted.current || isDetecting) return;

      // Throttle para 150ms para economizar bateria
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

      if (!isDetecting && isComponentMounted.current) {
        animationFrameId.current = requestAnimationFrame(scanFrame);
      }
    };

    animationFrameId.current = requestAnimationFrame(scanFrame);

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
        animationFrameId.current = null;
      }
    };
  }, [isOpen, stream, hasCameraPermission, isDetecting, handleDecodedCode]);

  // Ciclo de vida: Iniciar câmera ao abrir, encerrar ao fechar
  useEffect(() => {
    isComponentMounted.current = true;
    if (isOpen) {
      setIsDetecting(false);
      setLastDetectedCode(null);
      setManualCode('');
      startCamera();
    } else {
      stopStream();
    }

    return () => {
      isComponentMounted.current = false;
      stopStream();
    };
  }, [isOpen, startCamera, stopStream]);

  // Tecla Escape para fechar
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Envio manual de TAG
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = extractTagFromQrCode(manualCode);
    if (!cleanTag) return;
    playBeep();
    onScan(cleanTag);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
              <QrCode size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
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
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
            title="Fechar (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Viewport da Câmera */}
        <div className="relative aspect-video sm:aspect-square bg-black overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {/* Mira / Moldura do Scanner */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
            <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-blue-500/60 rounded-3xl overflow-hidden shadow-[0_0_0_9999px_rgba(15,23,42,0.65)]">
              {/* Linha laser de escaneamento */}
              <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_12px_#38bdf8] animate-[bounce_2.5s_infinite]" />

              {/* Cantos reforçados */}
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-blue-400 rounded-tl-xl" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-blue-400 rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-blue-400 rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-blue-400 rounded-br-xl" />
            </div>
          </div>

          {/* Feedback de Sucesso ao Detectar */}
          {lastDetectedCode && (
            <div className="absolute inset-0 bg-emerald-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4 animate-fade-in z-20">
              <CheckCircle2 size={48} className="text-emerald-400 mb-2 animate-bounce" />
              <span className="text-xs uppercase font-bold text-emerald-300">Ativo Reconhecido!</span>
              <span className="text-xl font-black font-mono text-white mt-1">
                {lastDetectedCode}
              </span>
              <span className="text-[11px] text-emerald-300/80 mt-2">
                Abrindo Ordem de Serviço...
              </span>
            </div>
          )}

          {/* Aviso se Câmera não estiver disponível ou com erro */}
          {cameraError && (
            <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-center p-6 z-10">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-3">
                <Camera size={24} />
              </div>
              <h4 className="text-sm font-bold text-white mb-1">Câmera Indisponível</h4>
              <p className="text-xs text-slate-400 max-w-xs mb-4">
                {cameraError}
              </p>
              <button
                type="button"
                onClick={() => startCamera()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              >
                <RotateCw size={14} />
                <span>Tentar Novamente</span>
              </button>
            </div>
          )}

          {/* Controles Flutuantes da Câmera (Lanterna, Trocar Câmera, Som) */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-auto z-10">
            <div className="flex items-center gap-2">
              {hasTorch && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`p-2.5 rounded-xl backdrop-blur-md border transition cursor-pointer ${
                    isTorchOn 
                      ? 'bg-amber-500 text-slate-950 border-amber-400' 
                      : 'bg-slate-900/80 text-white border-white/20 hover:bg-slate-800'
                  }`}
                  title={isTorchOn ? 'Desligar Lanterna' : 'Ligar Lanterna'}
                >
                  <Flashlight size={16} />
                </button>
              )}

              {availableDevices.length > 1 && (
                <button
                  type="button"
                  onClick={switchCamera}
                  className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white backdrop-blur-md border border-white/20 transition cursor-pointer"
                  title="Alternar Câmera"
                >
                  <RotateCw size={16} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white backdrop-blur-md border border-white/20 transition cursor-pointer"
              title={isMuted ? 'Ativar Som de Bip' : 'Silenciar'}
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>

        {/* Fallback de Digitação Manual da TAG ou Código */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-900/60">
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Ou digite a TAG do Ativo manualmente:
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Keyboard className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Ex: TAG-001, MOT-01 ou código do ativo"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none transition uppercase"
                  autoCapitalize="characters"
                />
              </div>
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
              >
                <span>Abrir O.S</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>,
    document.body
  );
};

export default QrCodeScannerModal;

// src/components/inventarioPatrimonial/components/EtiquetaQrModal.tsx
// Modal de Geração de QR Code e Plaqueta de Identificação Física Patrimonial

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  QrCode,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Building2,
  Tag,
  Zap,
  User,
  MapPin,
  Sparkles
} from 'lucide-react';
import { AssetRecord } from '../types';
import { getMacroAreaLabel } from '../utils';

interface EtiquetaQrModalProps {
  asset: AssetRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EtiquetaQrModal: React.FC<EtiquetaQrModalProps> = ({
  asset,
  isOpen,
  onClose
}) => {
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [localQrUrl, setLocalQrUrl] = useState<string>('');

  // URL pública direta para escaneamento
  const origin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.'))
      ? window.location.origin
      : 'https://capri-nexus.vercel.app';
  const publicUrl = asset ? `${origin}/#/ativo/${encodeURIComponent(asset.tag)}` : '';
  
  // URL da imagem do QR Code de fallback com alta resolução
  const qrFallbackUrl = asset ? `https://api.qrserver.com/v1/create-qr-code/?size=350x350&margin=10&data=${encodeURIComponent(publicUrl)}` : '';

  useEffect(() => {
    if (!asset || !publicUrl) return;
    let isMounted = true;
    QRCode.toDataURL(publicUrl, {
      width: 350,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then(url => {
        if (isMounted) setLocalQrUrl(url);
      })
      .catch(() => {
        if (isMounted) setLocalQrUrl(qrFallbackUrl);
      });
    return () => {
      isMounted = false;
    };
  }, [asset, publicUrl, qrFallbackUrl]);

  if (!isOpen || !asset) return null;

  const currentQrImage = localQrUrl || qrFallbackUrl;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error('Falha ao copiar URL', e);
    }
  };

  const handleDownloadQr = async () => {
    try {
      setIsDownloading(true);
      const targetUrl = currentQrImage;
      if (targetUrl.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = targetUrl;
        a.download = `qrcode_${asset.tag}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const res = await fetch(targetUrl);
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `qrcode_${asset.tag}.png`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (e) {
      console.error('Erro ao baixar QR code:', e);
      // Fallback: abrir em nova aba
      window.open(currentQrImage, '_blank');
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
              <QrCode size={22} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                Plaqueta de Identificação e QR Code
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  QR ATIVO
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ativo: <span className="font-mono font-bold text-slate-700 dark:text-slate-200">{asset.tag}</span> — {asset.description}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Conteúdo Principal */}
        <div className="p-6 space-y-6">
          
          {/* Link Rápido de Acesso */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 block mb-0.5">
                Link Direto da Ficha Digital (Acesso Aberto)
              </span>
              <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate block">
                {publicUrl}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check size={14} className="text-emerald-500" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copiar Link</span>
                  </>
                )}
              </button>
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                <ExternalLink size={14} />
                <span>Testar Ficha</span>
              </a>
            </div>
          </div>

          {/* PLAQUETA FÍSICA PATRIMONIAL (FORMATO INDUSTRIAL PARA IMPRESSÃO) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Visualização da Plaqueta Física Homologada
              </span>
              <span className="text-[11px] text-slate-400">
                Padrão 100mm × 55mm (Aço / Poliéster Metalizado)
              </span>
            </div>

            {/* Container da Plaqueta (Imprimível) */}
            <div
              id="printable-asset-plate"
              className="bg-white text-slate-950 p-5 rounded-2xl border-2 border-slate-900 shadow-lg relative select-none print:m-0 print:border-2 print:border-black print:shadow-none"
            >
              {/* Cabeçalho da Plaqueta */}
              <div className="flex items-start justify-between border-b-2 border-slate-950 pb-2 mb-3">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-600">
                    Capricornio COFFEES • INDÚSTRIA
                  </div>
                  <div className="text-xs font-black tracking-tight text-slate-950">
                    SISTEMA CAPRI NEXUS — CONTROLE PATRIMONIAL
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[9px] font-black px-2 py-0.5 bg-slate-950 text-white rounded">
                    QR CODE ATIVO
                  </span>
                </div>
              </div>

              {/* Corpo da Plaqueta */}
              <div className="grid grid-cols-3 gap-3 items-center">
                
                {/* Coluna Esquerda & Centro (Informações do Ativo) */}
                <div className="col-span-2 space-y-2">
                  <div className="bg-slate-100 p-2 rounded-lg border border-slate-300">
                    <span className="text-[8px] font-bold uppercase text-slate-500 block">CÓDIGO / IDENTIFICAÇÃO DO ATIVO (TAG)</span>
                    <span className="text-xl font-black font-mono tracking-wider text-slate-950 block">
                      {asset.tag}
                    </span>
                  </div>

                  <div>
                    <span className="text-[8px] font-bold uppercase text-slate-500 block">DENOMINAÇÃO DO EQUIPAMENTO</span>
                    <span className="text-xs font-black text-slate-900 leading-snug line-clamp-2">
                      {asset.description}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[9px]">
                    <div>
                      <span className="font-bold text-slate-500 block uppercase">Fabricante:</span>
                      <span className="font-semibold text-slate-900 truncate block">{asset.manufacturer || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500 block uppercase">Modelo:</span>
                      <span className="font-semibold text-slate-900 truncate block">{asset.model || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500 block uppercase">Nº de Série:</span>
                      <span className="font-mono font-semibold text-slate-900 truncate block">{asset.serialNumber || 'S/N'}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500 block uppercase">Tensão / Potência:</span>
                      <span className="font-semibold text-slate-900 truncate block">{asset.voltage || 'N/A'} {asset.power ? `• ${asset.power}` : ''}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-1.5 text-[9px] flex items-center justify-between text-slate-600">
                    <div>
                      <span className="font-bold">Local: </span>
                      <span>{asset.room}</span>
                    </div>
                    <div>
                      <span className="font-bold">Setor: </span>
                      <span>{getMacroAreaLabel(asset.macroArea)}</span>
                    </div>
                  </div>
                </div>

                {/* Coluna Direita (QR Code Oficial Escaneável) */}
                <div className="col-span-1 flex flex-col items-center justify-center p-2 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div className="bg-white p-1.5 rounded-lg border border-slate-300 shadow-sm mb-1.5">
                    <img
                      src={currentQrImage}
                      alt={`QR Code para ${asset.tag}`}
                      className="w-24 h-24 sm:w-28 sm:h-28 object-contain"
                      loading="eager"
                    />
                  </div>
                  <span className="text-[8px] font-mono font-black text-slate-800 uppercase block">
                    {asset.tag}
                  </span>
                  <span className="text-[7px] font-bold text-slate-500 leading-none mt-1">
                    📲 Aponte a câmera para abrir O.S
                  </span>
                </div>

              </div>

              {/* Rodapé de Validação */}
              <div className="mt-3 pt-2 border-t border-slate-300 flex items-center justify-between text-[8px] text-slate-500 font-mono">
                <span>CAPRI NEXUS ASSET MANAGEMENT</span>
                <span>CUSTÓDIA: {asset.responsavel || 'GERÊNCIA INDUSTRIAL'}</span>
                <span>VALIDADO</span>
              </div>
            </div>
          </div>

        </div>

        {/* Rodapé com Ações */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck size={16} className="text-emerald-500" />
            <span>Compatível com leitor de câmera de qualquer smartphone</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleDownloadQr}
              disabled={isDownloading}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-2"
            >
              <Download size={15} />
              <span>{isDownloading ? 'Baixando...' : 'Baixar QR (PNG)'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-600 dark:text-slate-950 text-white text-xs font-black transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Printer size={15} />
              <span>Imprimir Plaqueta</span>
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};

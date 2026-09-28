// src/components/pwa/PwaInstallPrompt.tsx - Banner e Modal de Instalação PWA oficial do TALOS

import React, { useState, useEffect } from 'react';
import { Download, X, Share, PlusSquare, Sparkles, CheckCircle2 } from 'lucide-react';
import { pwaService } from '../../services/pwaService';

export const PwaInstallPrompt: React.FC = () => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const checkStatus = () => {
      const shouldShow = pwaService.shouldShowInstallPrompt();
      setShowPrompt(shouldShow);
      setIsIOS(pwaService.isIOS());
    };

    checkStatus();
    const unsub = pwaService.subscribe(checkStatus);
    return () => unsub();
  }, []);

  if (!showPrompt) return null;

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    const outcome = await pwaService.promptInstall();
    if (outcome === 'accepted' || outcome === 'dismissed') {
      setShowPrompt(false);
    }
  };

  const handleDismiss = () => {
    pwaService.dismissPrompt();
    setShowPrompt(false);
    setShowIOSGuide(false);
  };

  return (
    <>
      {/* Banner de Instalação Flutuante Mobile & Desktop */}
      <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[90] animate-reveal-down pointer-events-auto">
        <div className="bg-slate-900/95 dark:bg-slate-900/98 backdrop-blur-xl border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl shadow-black/50 text-white flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <Download size={22} className="animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-black tracking-wide text-white flex items-center gap-1.5">
                  <span>Instalar Capri Nexus</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">App</span>
                </h4>
                <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                  Instale o Capri Nexus no seu dispositivo para acesso rápido e melhor experiência.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              title="Agora não"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              Agora não
            </button>

            <button
              type="button"
              onClick={handleInstallClick}
              className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
            >
              <Download size={14} />
              <span>Instalar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal Específico de Instruções para iPhone/iOS */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-sm w-full text-white shadow-2xl animate-reveal-down space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="text-amber-400" size={20} />
                <h3 className="text-base font-bold text-white">Instalar no iPhone / iPad</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              No Safari do iOS, siga estes 2 passos rápidos para instalar o Capri Nexus na sua tela inicial:
            </p>

            <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shrink-0 text-[11px]">
                  1
                </div>
                <div className="leading-snug">
                  Toque no botão <strong className="text-white flex items-center gap-1 inline-flex"><Share size={13} className="text-blue-400 inline" /> Compartilhar</strong> na barra inferior do Safari.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shrink-0 text-[11px]">
                  2
                </div>
                <div className="leading-snug">
                  Role para baixo e selecione <strong className="text-white flex items-center gap-1 inline-flex"><PlusSquare size={13} className="text-emerald-400 inline" /> Adicionar à Tela de Início</strong>.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

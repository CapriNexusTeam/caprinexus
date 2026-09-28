// src/components/pwa/CookieConsentBanner.tsx - Banner de privacidade e cookies essenciais

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Cookie, X } from 'lucide-react';

const COOKIE_CONSENT_KEY = 'talos_cookie_consent_v1';

export const CookieConsentBanner: React.FC = () => {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    try {
      const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!consent) {
        // Exibe após breve delay para não sobrepor telas iniciais
        const timer = setTimeout(() => setShowBanner(true), 2500);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);

  if (!showBanner) return null;

  const handleAccept = () => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
    } catch {}
    setShowBanner(false);
  };

  const handleDeclineOptional = () => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, 'essential_only');
    } catch {}
    setShowBanner(false);
  };

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[75] animate-reveal-down pointer-events-auto">
      <div className="bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md border border-slate-800 rounded-2xl p-4 shadow-xl text-slate-200 flex flex-col gap-2.5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-slate-800 text-amber-400 shrink-0">
            <ShieldCheck size={18} />
          </div>
          <div className="flex-1 text-xs text-slate-300 leading-snug">
            <p className="font-bold text-white mb-0.5">Privacidade E Sessão</p>
            O Capri Nexus utiliza armazenamento local e cookies estritamente essenciais para autenticação, sincronização em tempo real e preferências operacionais.
          </div>
          <button
            type="button"
            onClick={handleDeclineOptional}
            className="text-slate-500 hover:text-slate-300 p-1 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleDeclineOptional}
            className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            Apenas Essenciais
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

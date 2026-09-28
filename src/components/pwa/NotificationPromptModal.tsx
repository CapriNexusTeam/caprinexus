// src/components/pwa/NotificationPromptModal.tsx - Prompt amigável de notificações Web Push

import React, { useState, useEffect } from 'react';
import { Bell, X, ShieldCheck } from 'lucide-react';
import { pushNotificationService } from '../../services/pushNotificationService';

interface Props {
  userEmail?: string;
}

export const NotificationPromptModal: React.FC<Props> = ({ userEmail }) => {
  const [showModal, setShowModal] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    // Apresenta o prompt apenas após alguns segundos da primeira navegação e se suportado/necessário
    const timer = setTimeout(() => {
      if (pushNotificationService.shouldShowPrompt()) {
        setShowModal(true);
      }
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  if (!showModal) return null;

  const handleActivate = async () => {
    setIsRequesting(true);
    await pushNotificationService.requestPermission(userEmail);
    setIsRequesting(false);
    setShowModal(false);
  };

  const handleDismiss = () => {
    pushNotificationService.dismissPrompt();
    setShowModal(false);
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-6 md:right-auto md:max-w-sm z-[85] animate-reveal-down pointer-events-auto">
      <div className="bg-slate-900/95 dark:bg-slate-900/98 backdrop-blur-xl border border-indigo-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl shadow-black/50 text-white flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0">
              <Bell size={22} className="animate-bounce" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-black tracking-wide text-white flex items-center gap-1.5">
                <span>Ativar notificações</span>
              </h4>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                Permita notificações para receber atualizações importantes de manutenções e alertas da operação.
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
            disabled={isRequesting}
            className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            Agora não
          </button>

          <button
            type="button"
            onClick={handleActivate}
            disabled={isRequesting}
            className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <Bell size={14} />
            <span>{isRequesting ? 'Ativando...' : 'Ativar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

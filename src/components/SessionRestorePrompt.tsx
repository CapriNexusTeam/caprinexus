// src/components/SessionRestorePrompt.tsx
import React, { useState, useEffect } from 'react';
import { RotateCcw, X, ArrowRight, History, Layers } from 'lucide-react';
import { sessionRestoreService, SavedSession } from '../services/sessionRestoreService';
import { useNavigate } from 'react-router-dom';

interface SessionRestorePromptProps {
  onRestore?: () => void;
}

export const SessionRestorePrompt: React.FC<SessionRestorePromptProps> = ({ onRestore }) => {
  const [session, setSession] = useState<SavedSession | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = () => {
      const saved = sessionRestoreService.getSavedSession();
      setSession(saved);
    };

    checkSession();

    const handleUpdate = (e: any) => {
      setSession(e.detail || null);
    };

    window.addEventListener('talos_session_updated', handleUpdate);
    return () => {
      window.removeEventListener('talos_session_updated', handleUpdate);
    };
  }, []);

  if (!session || isDismissed || !session.view || session.view === 'welcome') {
    return null;
  }

  const handleRestore = () => {
    if (onRestore) {
      onRestore();
    }
    navigate(session.path || `/${session.view}`);
  };

  const handleDismiss = () => {
    setIsDismissed(true);
  };

  const handleForget = () => {
    sessionRestoreService.clearSession();
    setIsDismissed(true);
  };

  // Formata tempo decorrido amigável
  const timeDiffMinutes = Math.max(1, Math.round((Date.now() - session.timestamp) / 60000));
  const timeText = timeDiffMinutes < 60 
    ? `há ${timeDiffMinutes} min` 
    : `há ${Math.round(timeDiffMinutes / 60)}h`;

  return (
    <div 
      className="animate-in fade-in slide-in-from-top-4 duration-300 w-full max-w-xl mx-auto my-3"
      role="region"
      aria-label="Restauração de Sessão de Trabalho"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/90 dark:bg-slate-900/90 text-white p-4 border border-amber-500/40 shadow-xl shadow-black/40 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/30">
              <RotateCcw size={19} className="stroke-[2.5]" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                  Restaurar Abas
                </span>
                <span className="text-[11px] text-slate-400">
                  {timeText}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                Continuar em: <span className="text-amber-300 underline underline-offset-2">{session.title}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRestore}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer active:scale-95"
            >
              <span>Restaurar</span>
              <ArrowRight size={13} />
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Fechar lembrete"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

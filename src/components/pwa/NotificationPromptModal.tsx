// src/components/pwa/NotificationPromptModal.tsx - Prompt insistente e instantâneo de notificações

import React, { useState, useEffect, useRef } from 'react';
import { Bell, X, ShieldAlert, Lock, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { pushNotificationService } from '../../services/pushNotificationService';

interface Props {
  userEmail?: string;
}

export const NotificationPromptModal: React.FC<Props> = ({ userEmail }) => {
  const [showModal, setShowModal] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission>('default');
  const [insistenceCount, setInsistenceCount] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const checkStatus = () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const current = Notification.permission;
    setPermissionState(current);

    // Se já estiver permitido, encerra o modal definitivamente
    if (current === 'granted') {
      setShowModal(false);
      return;
    }

    // Se não estiver permitido, exibe o modal
    setShowModal(true);
  };

  useEffect(() => {
    // Apresenta o prompt logo após 1.5s do carregamento inicial
    const initialTimer = setTimeout(() => {
      checkStatus();
    }, 1500);

    return () => {
      clearTimeout(initialTimer);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const scheduleNextInsistence = (delayMs: number = 20000) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted') {
        setInsistenceCount(prev => prev + 1);
        checkStatus();
      }
    }, delayMs);
  };

  const handleActivate = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    if (Notification.permission === 'denied') {
      // Já está bloqueado nas configurações do navegador
      setPermissionState('denied');
      return;
    }

    setIsRequesting(true);
    try {
      const granted = await pushNotificationService.requestPermission(userEmail);
      if (granted) {
        setPermissionState('granted');
        setShowModal(false);
      } else {
        setPermissionState(Notification.permission);
        if (Notification.permission !== 'granted') {
          // Continua insistindo!
          setShowModal(false);
          scheduleNextInsistence(15000);
        }
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDismiss = () => {
    setShowModal(false);
    // Insiste novamente em 20 segundos se o usuário tentar ignorar
    scheduleNextInsistence(20000);
  };

  if (!showModal || permissionState === 'granted') return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-6 md:right-auto md:max-w-md z-[999] animate-reveal-down pointer-events-auto">
      <div className="bg-slate-900/98 dark:bg-slate-950/98 backdrop-blur-2xl border-2 border-amber-500/50 dark:border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl shadow-black/80 text-white flex flex-col gap-3.5 ring-4 ring-amber-500/10">
        
        {/* Header e Alerta */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
              <Bell size={24} className="animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {insistenceCount > 0 ? 'Ação Obrigatória' : 'Importante'}
                </span>
                <span className="text-xs text-slate-400 font-medium">CAPRI NEXUS</span>
              </div>
              <h4 className="text-sm sm:text-base font-black tracking-wide text-white mt-0.5">
                Ativar Notificações do Sistema
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
            title="Lembrar em breve"
          >
            <X size={18} />
          </button>
        </div>

        {/* Descrição e Status */}
        {permissionState === 'denied' ? (
          <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl flex items-start gap-2.5 text-xs text-red-200">
            <Lock size={16} className="text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-white">Notificações estão bloqueadas no seu navegador!</p>
              <p className="text-slate-300">
                Para liberar, clique no <strong>ícone de cadeado 🔒</strong> ou configurações ao lado do link no topo da página e altere <strong>Notificações</strong> para <strong>Permitir</strong>.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            As notificações são <strong>obrigatórias</strong> para você receber atualizações de O.S, chamados de manutenção e alertas da produção em tempo real.
          </p>
        )}

        {/* Botões de Ação */}
        <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isRequesting}
            className="px-3 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            Lembrar em 20s
          </button>

          {permissionState === 'denied' ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer font-sans"
            >
              <span>Recarregar Página</span>
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleActivate}
              disabled={isRequesting}
              className="px-5 py-2.5 text-xs sm:text-sm font-bold bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 rounded-xl shadow-lg shadow-amber-500/25 flex items-center gap-2 transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Bell size={16} />
              <span>{isRequesting ? 'Solicitando...' : 'Ativar Notificações Agora'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

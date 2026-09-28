import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { ActiveNotification, NotificationType } from '../../services/notificationService';

interface NotificationToastProps {
  notification: ActiveNotification;
  onDismiss: (id: string) => void;
}

interface TypeStyle {
  icon: React.ReactNode;
  iconColor: string;
  badgeBg: string;
  borderColor: string;
  accentBar: string;
}

const TYPE_STYLES: Record<NotificationType, TypeStyle> = {
  success: {
    icon: <CheckCircle2 size={18} strokeWidth={2.2} />,
    iconColor: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/20',
    borderColor: 'border-emerald-500/30',
    accentBar: 'bg-emerald-500',
  },
  error: {
    icon: <AlertTriangle size={18} strokeWidth={2.2} />,
    iconColor: 'text-rose-400',
    badgeBg: 'bg-rose-500/10 border-rose-500/20',
    borderColor: 'border-rose-500/30',
    accentBar: 'bg-rose-500',
  },
  warning: {
    icon: <AlertCircle size={18} strokeWidth={2.2} />,
    iconColor: 'text-amber-400',
    badgeBg: 'bg-amber-500/10 border-amber-500/20',
    borderColor: 'border-amber-500/30',
    accentBar: 'bg-amber-500',
  },
  info: {
    icon: <Info size={18} strokeWidth={2.2} />,
    iconColor: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/10 border-cyan-500/20',
    borderColor: 'border-cyan-500/30',
    accentBar: 'bg-cyan-500',
  },
};

export const NotificationToast: React.FC<NotificationToastProps> = ({ notification, onDismiss }) => {
  const [isClosing, setIsClosing] = useState(false);
  const style = TYPE_STYLES[notification.type] || TYPE_STYLES.info;

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onDismiss(notification.id);
    }, 180);
  };

  return (
    <div
      role="alert"
      className={`
        pointer-events-auto w-full sm:w-[380px] max-w-[calc(100vw-2rem)]
        bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-slate-100
        rounded-xl border ${style.borderColor} shadow-xl shadow-black/40
        overflow-hidden transition-all duration-200 ease-out select-none
        flex flex-col relative
        ${isClosing ? 'opacity-0 translate-x-4 scale-95' : 'opacity-100 translate-x-0 scale-100 animate-in slide-in-from-right-4 duration-200'}
      `}
    >
      <div className="flex items-start gap-3 p-3.5">
        {/* Ícone Discreto */}
        <div className={`p-1.5 rounded-lg border shrink-0 ${style.badgeBg} ${style.iconColor}`}>
          {style.icon}
        </div>

        {/* Conteúdo: Título e Mensagem Curta */}
        <div className="flex-1 min-w-0 pr-1">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-200 leading-tight">
            {notification.title}
          </h4>
          <p className="text-xs font-medium text-slate-300/90 mt-0.5 leading-snug break-words">
            {notification.message}
          </p>
        </div>

        {/* Botão de Fechar */}
        <button
          type="button"
          onClick={handleClose}
          className="shrink-0 p-1 -mr-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800/80 transition-colors cursor-pointer"
          aria-label="Fechar notificação"
        >
          <X size={14} />
        </button>
      </div>

      {/* Linha de Progresso Visual Sutil */}
      <div className="h-0.5 w-full bg-slate-800/50 overflow-hidden">
        <div
          className={`h-full ${style.accentBar} opacity-80`}
          style={{
            animation: `shrink ${notification.duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
};

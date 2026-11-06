import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { notificationService, notify, ActiveNotification, NotificationType, NotifyPayload } from '../services/notificationService';

interface NotificationContextType {
  notifications: ActiveNotification[];
  notify: typeof notificationService;
  dismiss: (id: string) => void;
  clear: () => void;
  // Compatibilidade reversa para chamadas legadas
  addNotification: (message: string, type?: NotificationType, title?: string, eventId?: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const MAX_SIMULTANEOUS_NOTIFICATIONS = 3;

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<ActiveNotification[]>([]);
  const timersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const dismiss = useCallback((id: string) => {
    // Cancela o timer automático pendente
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clear = useCallback(() => {
    timersRef.current.forEach(timer => clearTimeout(timer));
    timersRef.current.clear();
    setNotifications([]);
  }, []);

  // Subscrição única com o NotificationService singleton
  useEffect(() => {
    const unsubNotify = notificationService.onNotification((newNotif) => {
      setNotifications(prev => {
        // Bloqueia empilhamento caso já exista notificação equivalente visível na tela
        const isDuplicateVisible = prev.some(n => 
          (n.eventId && newNotif.eventId && n.eventId.toLowerCase() === newNotif.eventId.toLowerCase()) ||
          (n.type === newNotif.type && n.message.trim().replace(/[!.]+$/, '').toLowerCase() === newNotif.message.trim().replace(/[!.]+$/, '').toLowerCase())
        );
        if (isDuplicateVisible) {
          return prev;
        }

        // Se já atingiu o limite máximo de empilhamento, descarta a mais antiga
        const nextQueue = prev.length >= MAX_SIMULTANEOUS_NOTIFICATIONS 
          ? [...prev.slice(1), newNotif] 
          : [...prev, newNotif];
        return nextQueue;
      });

      // Configura remoção automática após o término da duração
      if (newNotif.duration > 0) {
        const timer = setTimeout(() => {
          dismiss(newNotif.id);
        }, newNotif.duration);
        timersRef.current.set(newNotif.id, timer);
      }
    });

    const unsubDismiss = notificationService.onDismiss((id) => {
      dismiss(id);
    });

    const unsubClear = notificationService.onClear(() => {
      clear();
    });

    return () => {
      unsubNotify();
      unsubDismiss();
      unsubClear();
      timersRef.current.forEach(timer => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, [dismiss, clear]);

  const addNotification = useCallback((message: string, type: NotificationType = 'info', title?: string, eventId?: string) => {
    notificationService.emit(type, { message, title, eventId });
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications, notify, dismiss, clear, addNotification }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotify = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotify deve ser utilizado dentro de um NotificationProvider');
  }
  return context;
};

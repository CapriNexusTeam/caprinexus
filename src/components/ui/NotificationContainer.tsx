import React from 'react';
import { useNotify } from '../../context/NotificationContext';
import { NotificationToast } from './NotificationToast';

export const NotificationContainer: React.FC = () => {
  const { notifications, dismiss } = useNotify();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[999999] flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] pointer-events-none"
    >
      {notifications.map((notification) => (
        <NotificationToast
          key={notification.id}
          notification={notification}
          onDismiss={dismiss}
        />
      ))}
    </div>
  );
};

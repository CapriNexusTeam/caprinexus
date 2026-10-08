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
      className="fixed top-4 inset-x-3 sm:inset-x-auto sm:right-5 sm:top-5 z-[999999] flex flex-col items-center sm:items-end gap-2.5 max-w-sm sm:max-w-md mx-auto sm:mx-0 pointer-events-none"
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

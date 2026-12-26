import { useCallback } from 'react';
import { App as AntdApp, message as staticMessage } from 'antd';
import { useNotificationsStore } from '../hooks/useNotificationsStore';
import { NotificationsContext } from './notificationsContext';

export function NotificationsProvider({ children }) {
  const { message } = AntdApp.useApp();
  const messageApi = message || staticMessage;

  const handleActionError = useCallback(
    (errorText) => {
      messageApi.error(errorText);
    },
    [messageApi],
  );

  const store = useNotificationsStore({ onActionError: handleActionError });

  return <NotificationsContext.Provider value={store}>{children}</NotificationsContext.Provider>;
}

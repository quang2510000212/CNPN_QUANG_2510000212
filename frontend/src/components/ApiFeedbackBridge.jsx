import { useEffect } from 'react';
import { App as AntdApp } from 'antd';
import { setForbiddenMutationHandler } from '../api/apiClient';

export function ApiFeedbackBridge() {
  const { message } = AntdApp.useApp();

  useEffect(() => {
    setForbiddenMutationHandler((apiError) => {
      message.error(apiError.message);
    });
    return () => {
      setForbiddenMutationHandler(null);
    };
  }, [message]);

  return null;
}

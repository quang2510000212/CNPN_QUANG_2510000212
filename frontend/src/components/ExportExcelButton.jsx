import { useRef, useState } from 'react';
import { App as AntdApp, Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';

export function ExportExcelButton({
  onExport,
  label = 'Xuất Excel',
  loadingLabel = 'Đang xuất...',
  errorMessage = 'Không xuất được file Excel.',
  disabled = false,
}) {
  const { message } = AntdApp.useApp();
  const [isExporting, setIsExporting] = useState(false);
  const isExportingRef = useRef(false);

  async function handleClick() {
    if (isExportingRef.current || disabled || !onExport) {
      return;
    }
    isExportingRef.current = true;
    setIsExporting(true);

    try {
      await onExport();
    } catch (error) {
      if (error?.name !== 'AbortError') {
        message.error(error?.message || errorMessage);
      }
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
    }
  }

  return (
    <Button
      icon={<DownloadOutlined />}
      loading={isExporting}
      disabled={disabled || isExporting}
      onClick={handleClick}
    >
      {isExporting ? loadingLabel : label}
    </Button>
  );
}

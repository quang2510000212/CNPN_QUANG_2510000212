import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadReport } from '../api/reportsApi';

const DEFAULT_EXPORT_ERROR_MESSAGE = 'Không xuất được báo cáo';

function normalizeExportError(error) {
  const details = Array.isArray(error?.errors)
    ? error.errors
        .map((item) => item?.message)
        .filter((text) => typeof text === 'string' && text.trim() !== '')
    : [];

  return {
    message: error?.message || DEFAULT_EXPORT_ERROR_MESSAGE,
    details,
  };
}

/** Quản lý trạng thái xuất báo cáo theo từng định dạng, chống bấm hai lần và hủy khi gỡ (FR-38). */
export function useReportExport(reportType) {
  const [exportingFormats, setExportingFormats] = useState({ pdf: false, xlsx: false });
  const [exportError, setExportError] = useState(null);
  const controllersRef = useRef(new Map());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const activeControllers = controllersRef.current;

    return () => {
      isMountedRef.current = false;
      for (const controller of activeControllers.values()) {
        controller.abort();
      }
      activeControllers.clear();
    };
  }, []);

  const clearExportError = useCallback(() => {
    setExportError(null);
  }, []);

  const exportReport = useCallback(
    async ({ format, from, to }) => {
      if (controllersRef.current.has(format)) {
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(format, controller);
      setExportingFormats((prev) => ({ ...prev, [format]: true }));
      setExportError(null);

      const params = from !== undefined && to !== undefined ? { format, from, to } : { format };

      try {
        await downloadReport(reportType, params, { signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted || error?.name === 'AbortError' || !isMountedRef.current) {
          return;
        }
        setExportError(normalizeExportError(error));
      } finally {
        if (controllersRef.current.get(format) === controller) {
          controllersRef.current.delete(format);
        }
        if (isMountedRef.current) {
          setExportingFormats((prev) => ({ ...prev, [format]: false }));
        }
      }
    },
    [reportType],
  );

  return {
    exportingFormats,
    exportError,
    exportReport,
    clearExportError,
  };
}

import { useCallback, useRef, useState } from 'react';
import { fetchOpenLoanItem } from '../api/loansApi';

function toScanErrorMessage(barcode, error) {
  if (error?.status === 404) {
    return `Không có lượt mượn đang mở cho mã vạch ${barcode}`;
  }
  const details = (error?.errors ?? []).map((entry) => entry?.message).filter(Boolean);
  const suffix = details.length > 0 ? ` (${details.join('; ')})` : '';
  return `${barcode}: ${error?.message}${suffix}`;
}

/** Danh sách trả sách: tra song song từng mã, giữ thứ tự quét và chống trùng (FR-28). */
export function useReturnList({ onWarning }) {
  // Mỗi phần tử { key, data }; data là null khi còn đang tra cứu.
  const [rows, setRows] = useState([]);
  const [forbiddenError, setForbiddenError] = useState(null);
  // Ref để chặn trùng ngay cả khi hai lần quét xảy ra trước lần render kế tiếp.
  const keysRef = useRef(new Set());

  const removeItem = useCallback((key) => {
    keysRef.current.delete(key);
    setRows((current) => current.filter((row) => row.key !== key));
  }, []);

  const scanBarcode = useCallback(
    async (barcode) => {
      const key = barcode.toLowerCase();
      if (keysRef.current.has(key)) {
        onWarning(`Mã ${barcode} đã có trong danh sách`);
        return;
      }
      keysRef.current.add(key);
      setRows((current) => [...current, { key, data: null }]);

      try {
        const data = await fetchOpenLoanItem(barcode);
        setRows((current) => current.map((row) => (row.key === key ? { key, data } : row)));
      } catch (error) {
        removeItem(key);
        if (error?.status === 403) {
          setForbiddenError(error);
        } else {
          onWarning(toScanErrorMessage(barcode, error));
        }
      }
    },
    [onWarning, removeItem],
  );

  const items = rows.filter((row) => row.data).map((row) => ({ key: row.key, ...row.data }));
  const pendingCount = rows.length - items.length;
  const totalEstimatedLateFee = items.reduce((sum, item) => sum + Number(item.estimatedLateFee), 0);

  return {
    items,
    pendingCount,
    totalEstimatedLateFee,
    forbiddenError,
    scanBarcode,
    removeItem,
  };
}

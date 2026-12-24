import { useCallback, useRef, useState } from 'react';
import { fetchOpenLoanItem, returnLoanItems } from '../api/loansApi';

const DEFAULT_CONDITION = 'GOOD';
const ITEM_FIELD_INDEX_PATTERN = /^items\[(\d+)\](?:\.|$)/;

function toScanErrorMessage(barcode, error) {
  if (error?.status === 404) {
    return `Không có lượt mượn đang mở cho mã vạch ${barcode}`;
  }
  const details = (error?.errors ?? []).map((entry) => entry?.message).filter(Boolean);
  const suffix = details.length > 0 ? ` (${details.join('; ')})` : '';
  return `${barcode}: ${error?.message}${suffix}`;
}

function extractRowErrors(error, submittedRows) {
  const errorsByKey = {};
  for (const entry of error?.errors ?? []) {
    if (!entry?.field || !entry?.message) {
      continue;
    }
    const match = ITEM_FIELD_INDEX_PATTERN.exec(entry.field);
    if (!match) {
      continue;
    }
    const targetRow = submittedRows[Number(match[1])];
    if (!targetRow) {
      continue;
    }
    errorsByKey[targetRow.key] = errorsByKey[targetRow.key]
      ? `${errorsByKey[targetRow.key]}; ${entry.message}`
      : entry.message;
  }
  return errorsByKey;
}

/** Danh sách trả sách: quét song song theo thứ tự, chọn tình trạng và xác nhận trả (FR-28, FR-29). */
export function useReturnList({ onWarning }) {
  // Mỗi phần tử { key, data, condition }; data là null khi còn đang tra cứu.
  const [rows, setRows] = useState([]);
  const [forbiddenError, setForbiddenError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [rowErrorsByKey, setRowErrorsByKey] = useState({});
  const [returnResult, setReturnResult] = useState(null);

  // Ref đồng bộ ngay lập tức để chống trùng, chặn gửi khi đang tra cứu và chặn bấm đúp.
  const keysRef = useRef(new Set());
  const pendingKeysRef = useRef(new Set());
  const rowsRef = useRef([]);
  const isSubmittingRef = useRef(false);

  const updateRows = useCallback((updater) => {
    const next = updater(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
  }, []);

  const clearRowError = useCallback((key) => {
    setRowErrorsByKey((current) => {
      if (!(key in current)) {
        return current;
      }
      const next = { ...current };
      delete next[key];
      return next;
    });
  }, []);

  const removeItem = useCallback(
    (key) => {
      if (isSubmittingRef.current) {
        return;
      }
      keysRef.current.delete(key);
      pendingKeysRef.current.delete(key);
      updateRows((current) => current.filter((row) => row.key !== key));
      setSubmitError(null);
      clearRowError(key);
    },
    [clearRowError, updateRows],
  );

  const changeCondition = useCallback(
    (key, condition) => {
      if (isSubmittingRef.current) {
        return;
      }
      updateRows((current) =>
        current.map((row) => (row.key === key ? { ...row, condition } : row)),
      );
      setSubmitError(null);
      clearRowError(key);
    },
    [clearRowError, updateRows],
  );

  const scanBarcode = useCallback(
    async (barcode) => {
      if (isSubmittingRef.current) {
        return;
      }
      const key = barcode.toLowerCase();
      if (keysRef.current.has(key)) {
        onWarning(`Mã ${barcode} đã có trong danh sách`);
        return;
      }
      keysRef.current.add(key);
      pendingKeysRef.current.add(key);
      setSubmitError(null);
      updateRows((current) => [...current, { key, data: null, condition: DEFAULT_CONDITION }]);

      try {
        const data = await fetchOpenLoanItem(barcode);
        pendingKeysRef.current.delete(key);
        updateRows((current) => current.map((row) => (row.key === key ? { ...row, data } : row)));
      } catch (error) {
        keysRef.current.delete(key);
        pendingKeysRef.current.delete(key);
        updateRows((current) => current.filter((row) => row.key !== key));
        if (error?.status === 403) {
          setForbiddenError(error);
        } else {
          onWarning(toScanErrorMessage(barcode, error));
        }
      }
    },
    [onWarning, updateRows],
  );

  const submitReturn = useCallback(async () => {
    if (isSubmittingRef.current || pendingKeysRef.current.size > 0) {
      return;
    }
    const submittedRows = rowsRef.current.filter((row) => row.data);
    if (submittedRows.length === 0) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setRowErrorsByKey({});

    try {
      const payload = submittedRows.map((row) => ({
        loanItemId: row.data.item.id,
        condition: row.condition,
      }));
      const result = await returnLoanItems(payload);
      setReturnResult(result);
    } catch (error) {
      // 403 khi ghi đã có thông báo chung từ ApiFeedbackBridge, không báo lần hai.
      if (error?.status !== 403) {
        setSubmitError(error);
        setRowErrorsByKey(extractRowErrors(error, submittedRows));
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  const reset = useCallback(() => {
    if (isSubmittingRef.current) {
      return;
    }
    keysRef.current.clear();
    pendingKeysRef.current.clear();
    rowsRef.current = [];
    setRows([]);
    setForbiddenError(null);
    setSubmitError(null);
    setRowErrorsByKey({});
    setReturnResult(null);
  }, []);

  const items = rows
    .filter((row) => row.data)
    .map((row) => ({ key: row.key, condition: row.condition, ...row.data }));
  const pendingCount = rows.length - items.length;
  const totalEstimatedLateFee = items.reduce((sum, item) => sum + Number(item.estimatedLateFee), 0);

  return {
    items,
    pendingCount,
    totalEstimatedLateFee,
    forbiddenError,
    isSubmitting,
    submitError,
    rowErrorsByKey,
    returnResult,
    scanBarcode,
    removeItem,
    changeCondition,
    submitReturn,
    reset,
  };
}

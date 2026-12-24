import { useCallback, useEffect, useRef, useState } from 'react';
import { createLoan } from '../api/loansApi';

const MAX_LOAN_ITEMS = 100;
const BARCODE_FIELD_PATTERN = /^barcodes\[(\d+)\]$/;

function parseSubmitErrors(error, submittedRows) {
  const rowErrorsById = new Map();
  const generalErrors = [];
  const entries = Array.isArray(error?.errors) ? error.errors : [];

  for (const entry of entries) {
    const entryMessage = entry?.message;
    if (!entryMessage) {
      continue;
    }

    const field = entry?.field;
    const match = typeof field === 'string' ? BARCODE_FIELD_PATTERN.exec(field) : null;
    if (match) {
      const targetRow = submittedRows[Number(match[1])];
      if (targetRow) {
        const current = rowErrorsById.get(targetRow.id) || [];
        current.push(entryMessage);
        rowErrorsById.set(targetRow.id, current);
        continue;
      }
    }

    generalErrors.push(entryMessage);
  }

  return { rowErrorsById, generalErrors };
}

/** Quản lý danh sách mã vạch mượn sách và gửi yêu cầu lập phiếu mượn (FR-26). */
export function useLoanDraft({ cardNumber = '', remainingQuota = 0, onWarning }) {
  const [items, setItems] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [createdLoan, setCreatedLoan] = useState(null);

  const itemsRef = useRef([]);
  const nextRowIdRef = useRef(0);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetDraft = useCallback(() => {
    itemsRef.current = [];
    isSubmittingRef.current = false;
    setItems([]);
    setIsSubmitting(false);
    setSubmitError(null);
    setCreatedLoan(null);
  }, []);

  const addBarcode = useCallback(
    (rawBarcode) => {
      if (isSubmittingRef.current) {
        return false;
      }

      const barcode = String(rawBarcode ?? '').trim();
      if (!barcode) {
        return false;
      }

      const key = barcode.toLowerCase();
      if (itemsRef.current.some((item) => item.key === key)) {
        onWarning?.(`Mã ${barcode} đã có trong danh sách`);
        return false;
      }

      const parsedQuota = Number(remainingQuota ?? 0);
      const safeQuota = Number.isFinite(parsedQuota) ? Math.max(0, parsedQuota) : 0;
      if (itemsRef.current.length >= safeQuota) {
        onWarning?.(`Vượt số cuốn còn được mượn (tối đa ${safeQuota} cuốn)`);
        return false;
      }

      if (itemsRef.current.length >= MAX_LOAN_ITEMS) {
        onWarning?.(`Mỗi phiếu mượn chỉ được tối đa ${MAX_LOAN_ITEMS} cuốn`);
        return false;
      }

      nextRowIdRef.current += 1;
      const nextRow = {
        id: `loan-row-${nextRowIdRef.current}`,
        key,
        barcode,
        errors: [],
      };
      itemsRef.current = [...itemsRef.current, nextRow];
      setItems(itemsRef.current);
      return true;
    },
    [onWarning, remainingQuota],
  );

  const removeBarcode = useCallback((rowId) => {
    if (isSubmittingRef.current) {
      return;
    }
    itemsRef.current = itemsRef.current.filter((item) => item.id !== rowId);
    setItems(itemsRef.current);
  }, []);

  const submitLoan = useCallback(async () => {
    const submittedCardNumber = String(cardNumber ?? '').trim();
    if (isSubmittingRef.current || !submittedCardNumber || itemsRef.current.length === 0) {
      return null;
    }

    const submittedRows = itemsRef.current.map((item) => ({ ...item, errors: [] }));
    itemsRef.current = submittedRows;
    isSubmittingRef.current = true;
    setItems(submittedRows);
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const loan = await createLoan({
        cardNumber: submittedCardNumber,
        barcodes: submittedRows.map((item) => item.barcode),
      });
      if (!isMountedRef.current) {
        return null;
      }
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setCreatedLoan(loan);
      return loan;
    } catch (error) {
      if (!isMountedRef.current) {
        return null;
      }
      isSubmittingRef.current = false;
      setIsSubmitting(false);

      if (error?.status === 403) {
        return null;
      }

      const { rowErrorsById, generalErrors } = parseSubmitErrors(error, submittedRows);
      const rowsWithErrors = itemsRef.current.map((item) => ({
        ...item,
        errors: rowErrorsById.get(item.id) || [],
      }));
      itemsRef.current = rowsWithErrors;
      setItems(rowsWithErrors);
      setSubmitError({
        message: error?.message || 'Đã xảy ra lỗi khi lập phiếu mượn. Vui lòng thử lại.',
        details: generalErrors,
      });
      return null;
    }
  }, [cardNumber]);

  return {
    items,
    isSubmitting,
    submitError,
    createdLoan,
    addBarcode,
    removeBarcode,
    submitLoan,
    resetDraft,
  };
}

import { useCallback } from 'react';
import { Alert, App as AntdApp, Button } from 'antd';
import { useReservationEligibility } from '../../hooks/useReservationEligibility';
import { ErrorState } from '../ErrorState';

/** Khối nút đặt trước sách đã hết trên SCR-04 (FR-30). */
export function ReserveBookAction({ bookId, enabled, onBookRefresh }) {
  const { message } = AntdApp.useApp();
  const {
    eligible,
    reasons,
    activeReservation,
    hasLoaded,
    isLoading,
    eligibilityError,
    isSubmitting,
    reserveError,
    reload,
    clearReserveError,
    reserveBook,
  } = useReservationEligibility(bookId, { enabled });

  const handleReserve = useCallback(() => {
    void reserveBook({
      onSuccess: () => {
        message.success('Đã đặt trước sách');
      },
      onReserveNotAllowed: () => {
        onBookRefresh?.();
      },
    });
  }, [message, onBookRefresh, reserveBook]);

  if (!enabled && !reserveError) {
    return null;
  }

  const reserveErrorAlert = reserveError ? (
    <Alert
      className="book-reserve-error"
      type="error"
      showIcon
      closable
      message={reserveError.message}
      description={
        reserveError.details.length > 0 ? (
          <ul className="book-reserve-error-list">
            {reserveError.details.map((detail, index) => (
              <li key={`${index}-${detail}`}>{detail}</li>
            ))}
          </ul>
        ) : null
      }
      onClose={clearReserveError}
    />
  ) : null;

  let actionContent = null;
  if (enabled) {
    if (eligibilityError) {
      actionContent = (
        <ErrorState
          title="Không kiểm tra được điều kiện đặt trước"
          description={
            eligibilityError.message ||
            'Đã xảy ra lỗi khi kiểm tra điều kiện đặt trước. Vui lòng thử lại.'
          }
          onRetry={reload}
        />
      );
    } else if (isLoading && !hasLoaded) {
      actionContent = (
        <div>
          <Button type="primary" loading disabled>
            Đặt trước
          </Button>
        </div>
      );
    } else if (activeReservation) {
      actionContent = (
        <div>
          <Button type="primary" disabled>
            Đã đặt trước
          </Button>
        </div>
      );
    } else if (!eligible) {
      const visibleReasons = reasons.filter(
        (reason) => typeof reason?.message === 'string' && reason.message.trim() !== '',
      );
      actionContent = (
        <>
          <div>
            <Button type="primary" disabled>
              Đặt trước
            </Button>
          </div>
          {visibleReasons.length > 0 ? (
            <ul className="book-reserve-reasons">
              {visibleReasons.map((reason, index) => (
                <li key={reason.code || `${index}-${reason.message}`}>{reason.message}</li>
              ))}
            </ul>
          ) : null}
        </>
      );
    } else {
      actionContent = (
        <div>
          <Button
            type="primary"
            loading={isSubmitting}
            disabled={isSubmitting || isLoading}
            onClick={handleReserve}
          >
            Đặt trước
          </Button>
        </div>
      );
    }
  }

  return (
    <div className="book-reserve-action">
      {actionContent}
      {reserveErrorAlert}
    </div>
  );
}

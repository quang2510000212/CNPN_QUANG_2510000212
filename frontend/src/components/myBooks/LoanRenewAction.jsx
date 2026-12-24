import { Button, Popconfirm } from 'antd';

function buildRenewAriaLabel(item) {
  const title = item.book?.title;
  const barcode = item.barcode;
  if (title && barcode) {
    return `Gia hạn ${title} (${barcode})`;
  }
  if (title) {
    return `Gia hạn ${title}`;
  }
  if (barcode) {
    return `Gia hạn (${barcode})`;
  }
  return 'Gia hạn';
}

export function LoanRenewAction({
  item,
  isRenewing = false,
  isBusy = false,
  layout = 'table',
  onRenew,
}) {
  const isRenewable = Boolean(item.renewable);
  const blockReasons = Array.isArray(item.renewBlockReasons)
    ? item.renewBlockReasons.filter((reason) => Boolean(reason?.message))
    : [];
  const ariaLabel = buildRenewAriaLabel(item);
  const bookTitle = item.book?.title;
  const isCardLayout = layout === 'card';
  const buttonSize = isCardLayout ? 'middle' : 'small';
  const actionClassName = isCardLayout
    ? 'my-books-renew-action my-books-renew-action--card'
    : 'my-books-renew-action my-books-renew-action--table';

  if (!isRenewable) {
    return (
      <div className={actionClassName}>
        <Button size={buttonSize} disabled aria-label={ariaLabel} block={isCardLayout}>
          Gia hạn
        </Button>
        {blockReasons.length > 0 ? (
          <ul className="my-books-renew-reasons">
            {blockReasons.map((reason, index) => (
              <li key={reason.code || `${index}-${reason.message}`}>{reason.message}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  return (
    <div className={actionClassName}>
      <Popconfirm
        title={bookTitle ? `Gia hạn sách "${bookTitle}"?` : 'Xác nhận gia hạn sách?'}
        description="Hạn trả mới sẽ được tính theo quy định hiện hành của thư viện."
        okText="Xác nhận"
        cancelText="Hủy"
        disabled={isBusy}
        onConfirm={() => {
          void onRenew(item);
        }}
      >
        <Button
          size={buttonSize}
          loading={isRenewing}
          disabled={isBusy}
          aria-label={ariaLabel}
          block={isCardLayout}
        >
          Gia hạn
        </Button>
      </Popconfirm>
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { Card, Input } from 'antd';

/** Bước 2 lập phiếu mượn: khung chứa ô mã vạch bản sao, tự nhận focus khi độc giả đủ điều kiện (FR-25, SCR-10). */
export function LoanBarcodeStep() {
  const barcodeInputRef = useRef(null);

  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  return (
    <Card title="Bước 2: Chọn sách mượn" className="loan-create-card">
      <div className="loan-create-field">
        <label htmlFor="loan-barcode-input" className="loan-create-label">
          Mã vạch bản sao
        </label>
        <Input
          id="loan-barcode-input"
          ref={barcodeInputRef}
          className="loan-create-input"
          placeholder="Nhập hoặc quét mã vạch bản sao..."
        />
      </div>
    </Card>
  );
}

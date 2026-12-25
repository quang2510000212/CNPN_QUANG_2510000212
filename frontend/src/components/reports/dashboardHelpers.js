export const MAX_CATEGORY_DISPLAY = 6;

const percentFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
});

export function formatCountVn(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return '0';
  }
  return numericValue.toLocaleString('vi-VN');
}

export function formatMonthVn(monthValue) {
  if (typeof monthValue !== 'string') {
    return '';
  }
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    return monthValue;
  }
  return `${match[2]}/${match[1]}`;
}

export function formatPercentVn(percent) {
  const rounded = Math.round(percent * 10) / 10;
  return `${percentFormatter.format(rounded)}%`;
}

export function isSummaryEmpty(summary) {
  if (!summary) {
    return true;
  }
  return (
    summary.totalBooks === 0 &&
    summary.totalCopies === 0 &&
    summary.borrowedCopies === 0 &&
    summary.overdueItems === 0 &&
    summary.activeReaders === 0 &&
    summary.unpaidFineAmount === 0
  );
}

export function isLoansByMonthEmpty(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return true;
  }
  return items.every((item) => item.count === 0);
}

export function isTopBooksEmpty(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return true;
  }
  return items.every((item) => item.loanCount === 0);
}

/**
 * Sắp xếp thể loại giảm dần theo lượt mượn; nếu nhiều hơn maxDisplay,
 * giữ lại (maxDisplay - 1) thể loại lớn nhất và gộp phần còn lại thành "Khác".
 */
export function buildCategoryShareItems(items, maxDisplay = MAX_CATEGORY_DISPLAY) {
  if (!Array.isArray(items) || items.length === 0) {
    return { items: [], totalLoans: 0 };
  }

  const positiveItems = items
    .filter((item) => item && item.loanCount > 0)
    .sort((left, right) => right.loanCount - left.loanCount);

  if (positiveItems.length === 0) {
    return { items: [], totalLoans: 0 };
  }

  const totalLoans = positiveItems.reduce((sum, item) => sum + item.loanCount, 0);

  const toDisplayItem = (item, index) => {
    const percent = (item.loanCount / totalLoans) * 100;
    return {
      key: String(item.categoryId ?? `${item.name}-${index}`),
      name: item.name || '—',
      loanCount: item.loanCount,
      percent,
      percentLabel: formatPercentVn(percent),
      isOther: false,
    };
  };

  if (positiveItems.length <= maxDisplay) {
    return {
      items: positiveItems.map(toDisplayItem),
      totalLoans,
    };
  }

  const primaryLimit = Math.max(1, maxDisplay - 1);
  const primaryItems = positiveItems.slice(0, primaryLimit).map(toDisplayItem);
  const mergedItems = positiveItems.slice(primaryLimit);
  const otherLoanCount = mergedItems.reduce((sum, item) => sum + item.loanCount, 0);
  const otherPercent = (otherLoanCount / totalLoans) * 100;

  return {
    items: [
      ...primaryItems,
      {
        key: 'other',
        name: 'Khác',
        loanCount: otherLoanCount,
        percent: otherPercent,
        percentLabel: formatPercentVn(otherPercent),
        isOther: true,
        mergedCount: mergedItems.length,
      },
    ],
    totalLoans,
  };
}

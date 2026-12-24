import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Col, Pagination, Row, Select, Typography } from 'antd';
import { CATALOG_KINDS } from '../api/catalogApi';
import { ApiErrorState } from '../components/ApiErrorState';
import { BookCard } from '../components/BookCard';
import { CatalogFilterBar } from '../components/catalog/CatalogFilterBar';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { useBooks } from '../hooks/useBooks';
import { useCatalogOptions } from '../hooks/useCatalogOptions';
import {
  buildCatalogSearchParams,
  CATALOG_PAGE_SIZE,
  CATALOG_SORT_OPTIONS,
  countActiveCatalogFilters,
  hasAnyCatalogFilter,
  isInvalidYearRange,
  parseCatalogSearchParams,
  toCatalogApiParams,
} from '../utils/catalogSearchParams';
import './CatalogPage.css';

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const filters = useMemo(() => parseCatalogSearchParams(searchParams), [searchParams]);
  const urlSignature = `${location.key}|${location.search}`;

  const [prevUrlSignature, setPrevUrlSignature] = useState(urlSignature);
  const [draft, setDraft] = useState(() => ({
    q: filters.q,
    yearFrom: filters.yearFrom,
    yearTo: filters.yearTo,
  }));

  if (prevUrlSignature !== urlSignature) {
    setPrevUrlSignature(urlSignature);
    setDraft({
      q: filters.q,
      yearFrom: filters.yearFrom,
      yearTo: filters.yearTo,
    });
  }

  const categoryOptions = useCatalogOptions(CATALOG_KINDS.CATEGORIES);
  const authorOptions = useCatalogOptions(CATALOG_KINDS.AUTHORS);
  const publisherOptions = useCatalogOptions(CATALOG_KINDS.PUBLISHERS);

  const isUrlYearRangeInvalid = isInvalidYearRange(filters.yearFrom, filters.yearTo);
  const isDraftYearRangeInvalid = isInvalidYearRange(draft.yearFrom, draft.yearTo);

  const apiParams = useMemo(() => toCatalogApiParams(filters), [filters]);
  const { items, totalItems, isLoading, error, reload } = useBooks(apiParams, {
    enabled: !isUrlYearRangeInvalid,
  });

  const activeFilterCount = countActiveCatalogFilters(filters);
  const hasActiveFilters =
    hasAnyCatalogFilter(filters) ||
    draft.q.trim() !== '' ||
    draft.yearFrom !== null ||
    draft.yearTo !== null;
  const currentLocationUrl = `${location.pathname}${location.search}`;

  function updateUrlFilters(nextFilters) {
    const nextParams = buildCatalogSearchParams(nextFilters);
    if (nextParams.toString() === searchParams.toString()) {
      return;
    }
    setSearchParams(nextParams);
  }

  function handleDraftChange(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleSubmit() {
    if (isDraftYearRangeInvalid) {
      return;
    }
    updateUrlFilters({
      ...filters,
      q: draft.q.trim(),
      yearFrom: draft.yearFrom,
      yearTo: draft.yearTo,
      page: 1,
    });
  }

  function handleFilterChange(patch) {
    if (isDraftYearRangeInvalid) {
      return;
    }
    updateUrlFilters({
      ...filters,
      q: draft.q.trim(),
      yearFrom: draft.yearFrom,
      yearTo: draft.yearTo,
      ...patch,
      page: 1,
    });
  }

  function handleSortChange(sort) {
    handleFilterChange({ sort });
  }

  function handlePageChange(nextPage) {
    updateUrlFilters({
      ...filters,
      page: nextPage,
    });
  }

  function handleReset() {
    setDraft({ q: '', yearFrom: null, yearTo: null });
    if (searchParams.toString() !== '') {
      setSearchParams(new URLSearchParams());
    }
  }

  let resultsContent;
  if (isUrlYearRangeInvalid) {
    resultsContent = null;
  } else if (error) {
    resultsContent = (
      <ApiErrorState error={error} title="Không tải được danh sách sách" onRetry={reload} />
    );
  } else if (isLoading) {
    resultsContent = <LoadingState label="Đang tải danh sách sách" />;
  } else if (items.length === 0) {
    resultsContent = (
      <>
        <EmptyState description="Không tìm thấy sách phù hợp" />
        {totalItems > 0 ? (
          <div className="catalog-pagination">
            <Pagination
              current={filters.page}
              pageSize={CATALOG_PAGE_SIZE}
              total={totalItems}
              showSizeChanger={false}
              onChange={handlePageChange}
            />
          </div>
        ) : null}
      </>
    );
  } else {
    resultsContent = (
      <>
        <Row gutter={[16, 16]}>
          {items.map((book) => (
            <Col key={book.id} xs={12} sm={12} md={8} lg={6}>
              <BookCard book={book} linkState={{ from: currentLocationUrl }} />
            </Col>
          ))}
        </Row>
        <div className="catalog-pagination">
          <Pagination
            current={filters.page}
            pageSize={CATALOG_PAGE_SIZE}
            total={totalItems}
            showSizeChanger={false}
            onChange={handlePageChange}
          />
        </div>
      </>
    );
  }

  return (
    <section aria-labelledby="catalog-page-title">
      <Typography.Title level={2} id="catalog-page-title">
        Tra cứu sách
      </Typography.Title>

      <CatalogFilterBar
        draft={draft}
        filters={filters}
        categoryOptions={categoryOptions}
        authorOptions={authorOptions}
        publisherOptions={publisherOptions}
        isYearRangeInvalid={isDraftYearRangeInvalid}
        hasActiveFilters={hasActiveFilters}
        activeFilterCount={activeFilterCount}
        onDraftChange={handleDraftChange}
        onFilterChange={handleFilterChange}
        onSubmit={handleSubmit}
        onReset={handleReset}
      />

      <div className="catalog-toolbar">
        <Typography.Text className="catalog-total">
          {!isUrlYearRangeInvalid && !isLoading && !error ? `Tổng ${totalItems} đầu sách` : ''}
        </Typography.Text>
        <div className="catalog-sort">
          <label className="catalog-sort-label" htmlFor="catalog-sort-select">
            Sắp xếp
          </label>
          <Select
            id="catalog-sort-select"
            aria-label="Sắp xếp"
            className="catalog-sort-select"
            value={filters.sort}
            options={CATALOG_SORT_OPTIONS}
            onChange={handleSortChange}
          />
        </div>
      </div>

      {resultsContent}
    </section>
  );
}

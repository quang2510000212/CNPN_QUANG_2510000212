import { useState } from 'react';
import { Alert, Button, Checkbox, Col, Grid, Input, InputNumber, Row, Select } from 'antd';
import { FilterOutlined, SearchOutlined } from '@ant-design/icons';
import './CatalogFilterBar.css';

function normalizeYearInput(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9999) {
    return null;
  }
  return parsed;
}

/** Thanh tìm kiếm và bộ lọc tra cứu sách; trên mobile xếp dọc và thu gọn được (SCR-03). */
export function CatalogFilterBar({
  draft,
  filters,
  categoryOptions,
  authorOptions,
  publisherOptions,
  isYearRangeInvalid,
  hasActiveFilters,
  activeFilterCount,
  onDraftChange,
  onFilterChange,
  onSubmit,
  onReset,
}) {
  const screens = Grid.useBreakpoint();
  const hasBreakpointInfo = Object.keys(screens).length > 0;
  const isDesktop = hasBreakpointInfo ? Boolean(screens.lg) : true;
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const isFilterPanelVisible = isDesktop || isMobileFiltersOpen || isYearRangeInvalid;
  const toggleLabel = activeFilterCount > 0 ? `Bộ lọc (${activeFilterCount})` : 'Bộ lọc';

  function handleFormSubmit(event) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className="catalog-filter-form" role="search" onSubmit={handleFormSubmit}>
      <div className="catalog-filter-top">
        <Input
          className="catalog-filter-keyword"
          allowClear
          placeholder="Tìm theo tên sách, tác giả hoặc ISBN..."
          aria-label="Từ khóa tìm kiếm"
          value={draft.q}
          onChange={(event) => onDraftChange({ q: event.target.value })}
        />
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
          Tìm kiếm
        </Button>
        {!isDesktop ? (
          <Button
            icon={<FilterOutlined />}
            aria-expanded={isFilterPanelVisible}
            aria-controls="catalog-filter-fields"
            onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          >
            {toggleLabel}
          </Button>
        ) : null}
      </div>

      {isFilterPanelVisible ? (
        <div id="catalog-filter-fields" className="catalog-filter-fields">
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <div className="catalog-filter-field">
                <label className="catalog-filter-label" htmlFor="catalog-filter-category">
                  Thể loại
                </label>
                <Select
                  id="catalog-filter-category"
                  aria-label="Thể loại"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Tất cả thể loại"
                  style={{ width: '100%' }}
                  loading={categoryOptions.isLoading}
                  options={categoryOptions.options}
                  value={filters.categoryId}
                  onChange={(value) => onFilterChange({ categoryId: value ?? null })}
                />
              </div>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <div className="catalog-filter-field">
                <label className="catalog-filter-label" htmlFor="catalog-filter-author">
                  Tác giả
                </label>
                <Select
                  id="catalog-filter-author"
                  aria-label="Tác giả"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Tất cả tác giả"
                  style={{ width: '100%' }}
                  loading={authorOptions.isLoading}
                  options={authorOptions.options}
                  value={filters.authorId}
                  onChange={(value) => onFilterChange({ authorId: value ?? null })}
                />
              </div>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <div className="catalog-filter-field">
                <label className="catalog-filter-label" htmlFor="catalog-filter-publisher">
                  Nhà xuất bản
                </label>
                <Select
                  id="catalog-filter-publisher"
                  aria-label="Nhà xuất bản"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Tất cả nhà xuất bản"
                  style={{ width: '100%' }}
                  loading={publisherOptions.isLoading}
                  options={publisherOptions.options}
                  value={filters.publisherId}
                  onChange={(value) => onFilterChange({ publisherId: value ?? null })}
                />
              </div>
            </Col>

            <Col xs={12} sm={6} md={4} lg={3}>
              <div className="catalog-filter-field">
                <label className="catalog-filter-label" htmlFor="catalog-filter-year-from">
                  Từ năm
                </label>
                <InputNumber
                  id="catalog-filter-year-from"
                  aria-label="Từ năm"
                  min={1}
                  max={9999}
                  precision={0}
                  changeOnWheel={false}
                  placeholder="Từ năm"
                  style={{ width: '100%' }}
                  status={isYearRangeInvalid ? 'error' : undefined}
                  value={draft.yearFrom}
                  onChange={(value) => onDraftChange({ yearFrom: normalizeYearInput(value) })}
                />
              </div>
            </Col>

            <Col xs={12} sm={6} md={4} lg={3}>
              <div className="catalog-filter-field">
                <label className="catalog-filter-label" htmlFor="catalog-filter-year-to">
                  Đến năm
                </label>
                <InputNumber
                  id="catalog-filter-year-to"
                  aria-label="Đến năm"
                  min={1}
                  max={9999}
                  precision={0}
                  changeOnWheel={false}
                  placeholder="Đến năm"
                  style={{ width: '100%' }}
                  status={isYearRangeInvalid ? 'error' : undefined}
                  value={draft.yearTo}
                  onChange={(value) => onDraftChange({ yearTo: normalizeYearInput(value) })}
                />
              </div>
            </Col>
          </Row>

          <div className="catalog-filter-actions">
            <Checkbox
              checked={filters.available}
              onChange={(event) => onFilterChange({ available: event.target.checked })}
            >
              Chỉ còn sách
            </Checkbox>
            <Button onClick={onReset} disabled={!hasActiveFilters}>
              Xóa bộ lọc
            </Button>
          </div>
        </div>
      ) : null}

      {isYearRangeInvalid ? (
        <Alert type="error" showIcon message="Từ năm không được lớn hơn đến năm" />
      ) : null}
    </form>
  );
}

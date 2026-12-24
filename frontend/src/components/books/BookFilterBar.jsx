import { useState } from 'react';
import { Button, Checkbox, Input, InputNumber, Select, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { INITIAL_BOOK_FILTERS } from '../../hooks/useBookManagement';

export function BookFilterBar({
  filters,
  categoryOptions,
  authorOptions,
  publisherOptions,
  onApplyFilters,
  onResetFilters,
}) {
  const [keyword, setKeyword] = useState(filters.q || '');
  const [yearFrom, setYearFrom] = useState(filters.yearFrom ?? null);
  const [yearTo, setYearTo] = useState(filters.yearTo ?? null);

  function buildDraftFilters(overrides = {}) {
    return {
      ...filters,
      q: keyword,
      yearFrom,
      yearTo,
      ...overrides,
    };
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    onApplyFilters(buildDraftFilters());
  }

  function handleSelectChange(field, value) {
    onApplyFilters(buildDraftFilters({ [field]: value }));
  }

  function handleAvailableChange(event) {
    onApplyFilters(buildDraftFilters({ availableOnly: event.target.checked }));
  }

  function handleReset() {
    setKeyword(INITIAL_BOOK_FILTERS.q);
    setYearFrom(INITIAL_BOOK_FILTERS.yearFrom);
    setYearTo(INITIAL_BOOK_FILTERS.yearTo);
    onResetFilters();
  }

  return (
    <form onSubmit={handleSearchSubmit}>
      <Space size="small" wrap style={{ width: '100%' }}>
        <Input
          allowClear
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="Tìm theo tên sách, tác giả, ISBN"
          aria-label="Từ khóa tìm kiếm sách"
          style={{ width: 240 }}
        />

        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Thể loại"
          aria-label="Lọc theo thể loại"
          value={filters.categoryId}
          options={categoryOptions.options}
          loading={categoryOptions.isLoading}
          onChange={(value) => handleSelectChange('categoryId', value)}
          style={{ width: 170 }}
        />

        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Tác giả"
          aria-label="Lọc theo tác giả"
          value={filters.authorId}
          options={authorOptions.options}
          loading={authorOptions.isLoading}
          onChange={(value) => handleSelectChange('authorId', value)}
          style={{ width: 170 }}
        />

        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Nhà xuất bản"
          aria-label="Lọc theo nhà xuất bản"
          value={filters.publisherId}
          options={publisherOptions.options}
          loading={publisherOptions.isLoading}
          onChange={(value) => handleSelectChange('publisherId', value)}
          style={{ width: 180 }}
        />

        <InputNumber
          value={yearFrom}
          onChange={setYearFrom}
          placeholder="Từ năm"
          aria-label="Từ năm"
          style={{ width: 110 }}
        />

        <InputNumber
          value={yearTo}
          onChange={setYearTo}
          placeholder="Đến năm"
          aria-label="Đến năm"
          style={{ width: 110 }}
        />

        <Checkbox checked={filters.availableOnly} onChange={handleAvailableChange}>
          Chỉ còn sách
        </Checkbox>

        <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
          Tìm kiếm
        </Button>

        <Button onClick={handleReset}>Đặt lại</Button>
      </Space>
    </form>
  );
}

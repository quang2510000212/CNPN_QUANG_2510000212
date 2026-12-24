import { CATALOG_KINDS } from '../../api/catalogApi';

export const MAX_CATALOG_NAME_LENGTH = 255;
export const MAX_CATALOG_DESCRIPTION_LENGTH = 1000;
export const DELETE_IN_USE_FALLBACK_MESSAGE = 'Không xóa được: đang được sách sử dụng';

export const CATALOG_TAB_CONFIGS = [
  {
    kind: CATALOG_KINDS.CATEGORIES,
    tabLabel: 'Thể loại',
    singularLower: 'thể loại',
    nameLabel: 'Tên thể loại',
    namePlaceholder: 'Nhập tên thể loại',
    descriptionPlaceholder: 'Nhập mô tả thể loại (không bắt buộc)',
    addButtonLabel: 'Thêm thể loại',
    createModalTitle: 'Thêm thể loại',
    editModalTitle: 'Sửa thể loại',
    loadingLabel: 'Đang tải danh sách thể loại',
    emptyDescription: 'Chưa có thể loại nào.',
    loadErrorTitle: 'Không thể tải danh sách thể loại',
    duplicateNameFallback: 'Tên thể loại đã tồn tại.',
  },
  {
    kind: CATALOG_KINDS.AUTHORS,
    tabLabel: 'Tác giả',
    singularLower: 'tác giả',
    nameLabel: 'Tên tác giả',
    namePlaceholder: 'Nhập tên tác giả',
    descriptionPlaceholder: 'Nhập mô tả tác giả (không bắt buộc)',
    addButtonLabel: 'Thêm tác giả',
    createModalTitle: 'Thêm tác giả',
    editModalTitle: 'Sửa tác giả',
    loadingLabel: 'Đang tải danh sách tác giả',
    emptyDescription: 'Chưa có tác giả nào.',
    loadErrorTitle: 'Không thể tải danh sách tác giả',
    duplicateNameFallback: 'Tên tác giả đã tồn tại.',
  },
  {
    kind: CATALOG_KINDS.PUBLISHERS,
    tabLabel: 'Nhà xuất bản',
    singularLower: 'nhà xuất bản',
    nameLabel: 'Tên nhà xuất bản',
    namePlaceholder: 'Nhập tên nhà xuất bản',
    descriptionPlaceholder: 'Nhập mô tả nhà xuất bản (không bắt buộc)',
    addButtonLabel: 'Thêm nhà xuất bản',
    createModalTitle: 'Thêm nhà xuất bản',
    editModalTitle: 'Sửa nhà xuất bản',
    loadingLabel: 'Đang tải danh sách nhà xuất bản',
    emptyDescription: 'Chưa có nhà xuất bản nào.',
    loadErrorTitle: 'Không thể tải danh sách nhà xuất bản',
    duplicateNameFallback: 'Tên nhà xuất bản đã tồn tại.',
  },
];

export function getCatalogKindConfig(kind) {
  return CATALOG_TAB_CONFIGS.find((config) => config.kind === kind) || CATALOG_TAB_CONFIGS[0];
}

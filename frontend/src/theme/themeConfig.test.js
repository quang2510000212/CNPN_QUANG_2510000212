import { describe, expect, it } from 'vitest';
import { theme } from 'antd';
import { appTheme } from './themeConfig';

function parseColorToRgb(color) {
  const normalized = String(color || '').trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(normalized);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(normalized);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }

  throw new Error(`Unsupported color format: ${color}`);
}

function getRelativeLuminance([red, green, blue]) {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const sRgb = channel / 255;
    return sRgb <= 0.03928 ? sRgb / 12.92 : ((sRgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(foreground, background) {
  const lum1 = getRelativeLuminance(parseColorToRgb(foreground));
  const lum2 = getRelativeLuminance(parseColorToRgb(background));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('themeConfig độ tương phản nhãn trạng thái', () => {
  // 04-thiet-ke-ui mục 1, WCAG AA: mọi nhãn trạng thái success, warning, error phải đạt tương phản chữ/nền tối thiểu 4,5:1.
  it('bảo đảm tương phản chữ/nền >= 4.5:1 cho các token success, warning, error từ antd theme', () => {
    const tokens = theme.getDesignToken(appTheme);

    const successContrast = getContrastRatio(tokens.colorSuccess, tokens.colorSuccessBg);
    const warningContrast = getContrastRatio(tokens.colorWarning, tokens.colorWarningBg);
    const errorContrast = getContrastRatio(tokens.colorError, tokens.colorErrorBg);

    expect(successContrast).toBeGreaterThanOrEqual(4.5);
    expect(warningContrast).toBeGreaterThanOrEqual(4.5);
    expect(errorContrast).toBeGreaterThanOrEqual(4.5);
  });
});

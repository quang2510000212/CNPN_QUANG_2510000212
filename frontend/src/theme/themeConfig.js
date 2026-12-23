export const DESIGN_TOKENS = {
  colors: {
    primary: '#0958D9',
    success: '#237804',
    successBg: '#F6FFED',
    successBorder: '#B7EB8F',
    warning: '#AD4E00',
    warningBg: '#FFFBE6',
    warningBorder: '#FFE58F',
    error: '#A8071A',
    errorBg: '#FFF1F0',
    errorBorder: '#FFA39E',
    text: '#1F1F1F',
    textSecondary: '#595959',
    surface: '#FFFFFF',
    background: '#F5F5F5',
    border: '#D9D9D9',
    borderInput: '#8C8C8C',
    sider: '#001529',
    siderSubmenu: '#000C17',
    siderDivider: 'rgba(255, 255, 255, 0.12)',
  },
  typography: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontWeightStrong: 600,
    h1: { fontSize: 30, lineHeight: 38 },
    h2: { fontSize: 24, lineHeight: 32 },
    h3: { fontSize: 20, lineHeight: 28 },
    bodyLg: { fontSize: 16, lineHeight: 24 },
    body: { fontSize: 14, lineHeight: 22 },
    caption: { fontSize: 12, lineHeight: 20 },
  },
  spacing: {
    xxs: 4,
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    control: 6,
    surface: 8,
  },
  layout: {
    siderWidth: 200,
    siderCollapsedWidth: 80,
    headerHeight: 64,
    contentPaddingDesktop: 24,
    contentPaddingMobile: 12,
    controlHeightDesktop: 32,
    touchTargetMobile: 44,
    mobileBreakpoint: 992,
  },
};

export const THEME_CSS_VARIABLES = {
  '--color-primary': DESIGN_TOKENS.colors.primary,
  '--color-text': DESIGN_TOKENS.colors.text,
  '--color-surface': DESIGN_TOKENS.colors.surface,
  '--color-background': DESIGN_TOKENS.colors.background,
  '--color-border': DESIGN_TOKENS.colors.border,
  '--color-sider-divider': DESIGN_TOKENS.colors.siderDivider,
  '--font-family': DESIGN_TOKENS.typography.fontFamily,
  '--font-size-body-lg': `${DESIGN_TOKENS.typography.bodyLg.fontSize}px`,
  '--font-weight-strong': String(DESIGN_TOKENS.typography.fontWeightStrong),
  '--space-xs': `${DESIGN_TOKENS.spacing.xs}px`,
  '--space-sm': `${DESIGN_TOKENS.spacing.sm}px`,
  '--space-md': `${DESIGN_TOKENS.spacing.md}px`,
  '--space-lg': `${DESIGN_TOKENS.spacing.lg}px`,
  '--radius-control': `${DESIGN_TOKENS.radius.control}px`,
  '--radius-surface': `${DESIGN_TOKENS.radius.surface}px`,
  '--layout-header-height': `${DESIGN_TOKENS.layout.headerHeight}px`,
  '--layout-content-padding-desktop': `${DESIGN_TOKENS.layout.contentPaddingDesktop}px`,
  '--layout-content-padding-mobile': `${DESIGN_TOKENS.layout.contentPaddingMobile}px`,
  '--layout-touch-target-mobile': `${DESIGN_TOKENS.layout.touchTargetMobile}px`,
};

export function applyThemeCssVariables(targetElement) {
  const rootElement =
    targetElement ?? (typeof document !== 'undefined' ? document.documentElement : null);
  if (!rootElement) {
    return;
  }
  for (const [variableName, value] of Object.entries(THEME_CSS_VARIABLES)) {
    rootElement.style.setProperty(variableName, value);
  }
}

export const appTheme = {
  token: {
    colorPrimary: DESIGN_TOKENS.colors.primary,
    colorSuccess: DESIGN_TOKENS.colors.success,
    colorSuccessBg: DESIGN_TOKENS.colors.successBg,
    colorSuccessBorder: DESIGN_TOKENS.colors.successBorder,
    colorWarning: DESIGN_TOKENS.colors.warning,
    colorWarningBg: DESIGN_TOKENS.colors.warningBg,
    colorWarningBorder: DESIGN_TOKENS.colors.warningBorder,
    colorError: DESIGN_TOKENS.colors.error,
    colorErrorBg: DESIGN_TOKENS.colors.errorBg,
    colorErrorBorder: DESIGN_TOKENS.colors.errorBorder,
    colorText: DESIGN_TOKENS.colors.text,
    colorTextBase: DESIGN_TOKENS.colors.text,
    colorTextSecondary: DESIGN_TOKENS.colors.textSecondary,
    colorTextDescription: DESIGN_TOKENS.colors.textSecondary,
    colorTextTertiary: DESIGN_TOKENS.colors.textSecondary,
    colorBgContainer: DESIGN_TOKENS.colors.surface,
    colorBgLayout: DESIGN_TOKENS.colors.background,
    colorBorder: DESIGN_TOKENS.colors.borderInput,
    colorBorderSecondary: DESIGN_TOKENS.colors.border,
    fontFamily: DESIGN_TOKENS.typography.fontFamily,
    fontWeightStrong: DESIGN_TOKENS.typography.fontWeightStrong,
    fontSize: DESIGN_TOKENS.typography.body.fontSize,
    fontSizeLG: DESIGN_TOKENS.typography.bodyLg.fontSize,
    fontSizeSM: DESIGN_TOKENS.typography.caption.fontSize,
    fontSizeHeading1: DESIGN_TOKENS.typography.h1.fontSize,
    fontSizeHeading2: DESIGN_TOKENS.typography.h2.fontSize,
    fontSizeHeading3: DESIGN_TOKENS.typography.h3.fontSize,
    lineHeight: DESIGN_TOKENS.typography.body.lineHeight / DESIGN_TOKENS.typography.body.fontSize,
    lineHeightLG:
      DESIGN_TOKENS.typography.bodyLg.lineHeight / DESIGN_TOKENS.typography.bodyLg.fontSize,
    lineHeightSM:
      DESIGN_TOKENS.typography.caption.lineHeight / DESIGN_TOKENS.typography.caption.fontSize,
    lineHeightHeading1:
      DESIGN_TOKENS.typography.h1.lineHeight / DESIGN_TOKENS.typography.h1.fontSize,
    lineHeightHeading2:
      DESIGN_TOKENS.typography.h2.lineHeight / DESIGN_TOKENS.typography.h2.fontSize,
    lineHeightHeading3:
      DESIGN_TOKENS.typography.h3.lineHeight / DESIGN_TOKENS.typography.h3.fontSize,
    borderRadius: DESIGN_TOKENS.radius.control,
    borderRadiusLG: DESIGN_TOKENS.radius.surface,
    controlHeight: DESIGN_TOKENS.layout.controlHeightDesktop,
    screenLG: DESIGN_TOKENS.layout.mobileBreakpoint,
    screenLGMin: DESIGN_TOKENS.layout.mobileBreakpoint,
    paddingXXS: DESIGN_TOKENS.spacing.xxs,
    paddingXS: DESIGN_TOKENS.spacing.xs,
    paddingSM: DESIGN_TOKENS.spacing.sm,
    padding: DESIGN_TOKENS.spacing.md,
    paddingLG: DESIGN_TOKENS.spacing.lg,
    paddingXL: DESIGN_TOKENS.spacing.xl,
    marginXXS: DESIGN_TOKENS.spacing.xxs,
    marginXS: DESIGN_TOKENS.spacing.xs,
    marginSM: DESIGN_TOKENS.spacing.sm,
    margin: DESIGN_TOKENS.spacing.md,
    marginLG: DESIGN_TOKENS.spacing.lg,
    marginXL: DESIGN_TOKENS.spacing.xl,
    marginXXL: DESIGN_TOKENS.spacing.xxl,
  },
  components: {
    Layout: {
      siderBg: DESIGN_TOKENS.colors.sider,
      headerBg: DESIGN_TOKENS.colors.surface,
      headerHeight: DESIGN_TOKENS.layout.headerHeight,
      headerPadding: `0 ${DESIGN_TOKENS.spacing.lg}px`,
      bodyBg: DESIGN_TOKENS.colors.background,
    },
    Menu: {
      darkItemBg: DESIGN_TOKENS.colors.sider,
      darkSubMenuItemBg: DESIGN_TOKENS.colors.siderSubmenu,
    },
    Card: {
      borderRadiusLG: DESIGN_TOKENS.radius.surface,
    },
    Modal: {
      borderRadiusLG: DESIGN_TOKENS.radius.surface,
    },
  },
};

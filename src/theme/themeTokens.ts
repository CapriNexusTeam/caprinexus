import { ThemeMode, ThemeTokens, ThemeSystemConfig } from './types';

export const THEME_TOKENS: Record<ThemeMode, ThemeTokens> = {
  'dark-modern': {
    backgroundImage: '/assets/system-background.webp',
    backgroundOverlay: 'rgba(2, 6, 23, 0.65)', 
    backgroundGradient: 'radial-gradient(ellipse at 50% 40%, rgba(15, 23, 42, 0.2) 0%, rgba(2, 6, 23, 0.75) 100%)',
    backgroundOpacity: 0.35, 
    backgroundBrightness: 1,
    backgroundContrast: 1,
    backgroundSaturation: 1,
    backgroundInvert: 0,
    backgroundHueRotate: '0deg',
    backgroundBlendMode: 'normal',
    pageBackground: '#020617', // slate-950
    surface: 'rgba(15, 23, 42, 0.75)',
    surfaceElevated: 'rgba(30, 41, 59, 0.80)',
    border: 'rgba(51, 65, 85, 0.65)',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    surfaceSubtle: 'rgba(30, 41, 59, 0.50)',
    surfaceGlass: 'rgba(15, 23, 42, 0.70)',
    borderSubtle: 'rgba(51, 65, 85, 0.40)',
    borderStrong: 'rgba(71, 85, 105, 0.85)',
    accentGlow: 'rgba(245, 158, 11, 0.15)',
  },
  'light-modern': {
    backgroundImage: '/assets/system-background.webp',
    backgroundOverlay: 'rgba(241, 245, 249, 0.75)', 
    backgroundGradient: 'radial-gradient(ellipse at 50% 40%, rgba(255, 255, 255, 0.7) 0%, rgba(241, 245, 249, 0.9) 100%)',
    backgroundOpacity: 0.35, 
    backgroundBrightness: 1,
    backgroundContrast: 1,
    backgroundSaturation: 1,
    backgroundInvert: 0,
    backgroundHueRotate: '0deg',
    backgroundBlendMode: 'normal',
    pageBackground: '#f1f5f9',
    surface: 'rgba(255, 255, 255, 0.85)',
    surfaceElevated: 'rgba(255, 255, 255, 0.95)',
    border: 'rgba(203, 213, 225, 0.90)',
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    surfaceSubtle: 'rgba(241, 245, 249, 0.80)',
    surfaceGlass: 'rgba(255, 255, 255, 0.80)',
    borderSubtle: 'rgba(226, 232, 240, 0.8)',
    borderStrong: 'rgba(148, 163, 184, 0.8)',
    accentGlow: 'rgba(245, 158, 11, 0.15)',
  }
};

export const themeConfig: ThemeSystemConfig = {
  tokens: THEME_TOKENS,
  version: '2.0.0-talos-global-theme',
};

/**
 * Returns CSS variable style map for applying dynamically to root or container
 */
export function getThemeCssVariables(theme: ThemeMode): Record<string, string> {
  const t = THEME_TOKENS[theme];
  return {
    '--theme-bg-image': `url('${t.backgroundImage}')`,
    '--theme-bg-overlay': t.backgroundOverlay,
    '--theme-bg-gradient': t.backgroundGradient,
    '--theme-bg-opacity': String(t.backgroundOpacity),
    '--theme-bg-brightness': String(t.backgroundBrightness),
    '--theme-bg-contrast': String(t.backgroundContrast),
    '--theme-bg-saturation': String(t.backgroundSaturation),
    '--theme-bg-invert': String(t.backgroundInvert || 0),
    '--theme-bg-hue-rotate': t.backgroundHueRotate || '0deg',
    '--theme-bg-blend-mode': t.backgroundBlendMode,
    '--theme-page-bg': t.pageBackground,
    '--theme-surface': t.surface,
    '--theme-surface-elevated': t.surfaceElevated,
    '--theme-surface-subtle': t.surfaceSubtle,
    '--theme-surface-glass': t.surfaceGlass,
    '--theme-border': t.border,
    '--theme-border-subtle': t.borderSubtle,
    '--theme-border-strong': t.borderStrong,
    '--theme-text-primary': t.textPrimary,
    '--theme-text-secondary': t.textSecondary,
    '--theme-accent-glow': t.accentGlow,
  };
}

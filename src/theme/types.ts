export type ThemeMode = 'dark-modern' | 'light-modern' | 'dark-solid' | 'light-solid' | 'retro';

export interface ThemeTokens {
  backgroundImage: string;
  backgroundOverlay: string;
  backgroundGradient: string;
  backgroundOpacity: number;
  backgroundBrightness: number;
  backgroundContrast: number;
  backgroundSaturation: number;
  backgroundInvert?: number;
  backgroundHueRotate?: string;
  backgroundBlendMode: string;
  pageBackground: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  // Complementary tokens for enterprise UI consistency
  surfaceSubtle: string;
  surfaceGlass: string;
  borderSubtle: string;
  borderStrong: string;
  accentGlow: string;
}

export interface ThemeSystemConfig {
  tokens: Record<ThemeMode, ThemeTokens>;
  version: string;
}

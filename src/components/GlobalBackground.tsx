import React from 'react';
import { THEME_TOKENS } from '../theme/themeTokens';
import { ThemeMode } from '../theme/types';

interface GlobalBackgroundProps {
  theme: string;
}

// Map the custom theme CSS variables if needed, but we'll apply them dynamically


export const GlobalBackground: React.FC<GlobalBackgroundProps> = ({ theme }) => {
  const currentMode = (THEME_TOKENS[theme as ThemeMode]) ? (theme as ThemeMode) : 'dark-modern';
  const tokens = THEME_TOKENS[currentMode];

  return (
    <div 
      className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden" 
      aria-hidden="true"
      style={{ backgroundColor: tokens.pageBackground }}
    >
      {/* 1. Base Isometric TALOS Architecture Image Layer */}
      <div 
        className="absolute inset-0 w-full h-full transition-all duration-700"
        style={{
          backgroundImage: tokens.backgroundImage ? `url('${tokens.backgroundImage}')` : 'none',
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          opacity: tokens.backgroundOpacity || 0,
          filter: `brightness(${tokens.backgroundBrightness}) contrast(${tokens.backgroundContrast}) saturate(${tokens.backgroundSaturation}) invert(${tokens.backgroundInvert || 0}) hue-rotate(${tokens.backgroundHueRotate || '0deg'})`,
        }}
      />

      {/* 2. Soft Ambient Radial Vignette / Gradient Overlay (reduced so we don't 'edit' the image heavily) */}
      <div 
        className="absolute inset-0 transition-colors duration-500"
        style={{
          background: tokens.backgroundGradient,
        }}
      />

      {/* 3. Theme-Specific Overlay (Only enough to ensure text readability on light/dark UI elements) */}
      <div 
        className="absolute inset-0 transition-colors duration-500"
        style={{
          backgroundColor: tokens.backgroundOverlay,
          mixBlendMode: currentMode === 'dark-modern' ? 'normal' : 'normal',
        }}
      />
    </div>
  );
};

export default GlobalBackground;

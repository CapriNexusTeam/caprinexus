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
      {/* Fundo limpo uniforme com gradiente sutil do tema (sem foto de fundo) */}
      <div 
        className="absolute inset-0 transition-colors duration-500"
        style={{
          background: tokens.backgroundGradient,
        }}
      />
    </div>
  );
};

export default GlobalBackground;

// src/hooks/useResponsiveDisplay.ts
// Hook centralizado para resolução determinística do modo de visualização (Auto / Desktop / Mobile)

import { useUI, TestViewMode } from '../context/UIContext';

export interface ResponsiveDisplayInfo {
  isMobile: boolean;
  isDesktop: boolean;
  effectiveMode: 'mobile' | 'desktop';
  testViewMode: TestViewMode;
  setTestViewMode: (mode: TestViewMode) => void;
}

export function useResponsiveDisplay(): ResponsiveDisplayInfo {
  const { isEffectiveMobile, isEffectiveDesktop, effectiveViewportMode, testViewMode, setTestViewMode } = useUI();
  return {
    isMobile: isEffectiveMobile,
    isDesktop: isEffectiveDesktop,
    effectiveMode: effectiveViewportMode,
    testViewMode,
    setTestViewMode
  };
}


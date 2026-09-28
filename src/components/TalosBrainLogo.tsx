import React from 'react';

interface TalosBrainLogoProps {
  className?: string;
  size?: number;
}

export const TalosBrainLogo: React.FC<TalosBrainLogoProps> = ({ 
  className = "w-8 h-8", 
  size 
}) => {
  const sizeStyles = size ? { width: `${size}px`, height: `${size}px` } : {};

  return (
    <img 
      src="/talos-logo.png" 
      alt="CAPRI NEXUS" 
      className={`object-contain shrink-0 select-none ${className}`}
      style={sizeStyles}
      loading="eager"
      decoding="async"
    />
  );
};

export default TalosBrainLogo;

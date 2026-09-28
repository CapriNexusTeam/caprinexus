import React from 'react';

interface ModuleContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const ModuleContainer: React.FC<ModuleContainerProps> = ({ children, className = '' }) => {
  return (
    <div className={`p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200 ${className}`}>
      {children}
    </div>
  );
};

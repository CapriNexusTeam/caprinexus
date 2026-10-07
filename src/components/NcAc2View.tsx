import React from 'react';
import { NcAc2ModuleView } from './nc_ac2/NcAc2ModuleView';

interface NcAc2ViewProps {
  currentUser?: {
    name?: string;
    email?: string;
    role?: string;
  };
  goBack?: () => void;
  canGoBack?: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const NcAc2View: React.FC<NcAc2ViewProps> = ({ currentUser }) => {
  return (
    <div className="w-full space-y-6">
      <NcAc2ModuleView currentUser={currentUser} />
    </div>
  );
};

export default NcAc2View;

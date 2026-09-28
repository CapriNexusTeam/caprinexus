import React from 'react';
import { NcAcModuleView } from './nc_ac/NcAcModuleView';

interface NcAcViewProps {
  goBack?: () => void;
  canGoBack?: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const NcAcView: React.FC<NcAcViewProps> = ({ addNotification }) => {
  return (
    <div className="w-full space-y-6">
      <NcAcModuleView addNotification={addNotification} />
    </div>
  );
};

export default NcAcView;

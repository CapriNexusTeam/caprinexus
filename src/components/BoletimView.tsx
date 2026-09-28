import React from 'react';
import { WarehouseModuleView } from './warehouse/WarehouseModuleView';

interface BoletimViewProps {
  boletins?: any[];
  goBack?: () => void;
  canGoBack?: boolean;
  logAction?: (action: string, details?: Record<string, any>) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

const BoletimView: React.FC<BoletimViewProps> = ({ addNotification }) => {
  return (
    <div className="w-full space-y-6">
      <WarehouseModuleView addNotification={addNotification} />
    </div>
  );
};

export default BoletimView;

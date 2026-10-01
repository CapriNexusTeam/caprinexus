// src/components/SessionRestorePrompt.tsx
// Pop-up modal de recuperação de informações desativado conforme solicitação do usuário

import React, { useEffect } from 'react';
import { sessionRestoreService } from '../services/sessionRestoreService';

export const SessionRestorePrompt: React.FC = () => {
  useEffect(() => {
    // Purga imediata de qualquer rascunho de dados não salvos legado ou pendente
    sessionRestoreService.clearUnsavedDraft();
    try {
      localStorage.removeItem('talos_unsaved_form_draft');
      localStorage.removeItem('talos_saved_session');
    } catch {}
  }, []);

  // Opção de restaurar removida em definitivo
  return null;
};


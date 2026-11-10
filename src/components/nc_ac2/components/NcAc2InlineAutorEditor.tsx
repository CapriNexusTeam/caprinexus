// src/components/nc_ac2/components/NcAc2InlineAutorEditor.tsx
// Componente de edição inline do campo "Aberto por:" exclusivo para Administradores
// Exibe texto estático puro para usuários comuns e controle interativo rápido para administradores

import React, { useState, useMemo } from 'react';
import { Check, X, Edit3, User, RefreshCw } from 'lucide-react';
import { AppUser } from '../../../types';

export interface NcAc2InlineAutorEditorProps {
  currentAutor: string;
  isAdmin: boolean;
  usuarios: AppUser[];
  onSave: (novoNome: string, novoUsuarioId?: string) => void | Promise<void>;
  labelPrefix?: string;
  className?: string;
  isDarkTheme?: boolean;
}

export const NcAc2InlineAutorEditor: React.FC<NcAc2InlineAutorEditorProps> = ({
  currentAutor,
  isAdmin,
  usuarios = [],
  onSave,
  labelPrefix,
  className = '',
  isDarkTheme = false
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [customName, setCustomName] = useState<string>('');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Lista de usuários ativos consolidados
  const usuariosValidos = useMemo(() => {
    return (usuarios || [])
      .filter(u => {
        const s = (u.status || '').toLowerCase();
        return s !== 'inativo' && s !== 'pending' && s !== 'aguardando_liberacao';
      })
      .sort((a, b) => {
        const nameA = a.name || a.displayName || a.username || '';
        const nameB = b.name || b.displayName || b.username || '';
        return nameA.localeCompare(nameB);
      });
  }, [usuarios]);

  // Se o usuário não for Administrador: modo estático de leitura puro (Requisito Oficial)
  if (!isAdmin) {
    return (
      <span className={`inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200 ${className}`}>
        {labelPrefix && <span className="text-slate-500 dark:text-slate-400 font-normal mr-0.5">{labelPrefix}</span>}
        <span>{currentAutor || 'Colaborador'}</span>
      </span>
    );
  }

  // Se o administrador NÃO estiver em modo de edição: texto interativo clicável com ícone
  if (!isEditing) {
    return (
      <span className={`inline-flex items-center gap-1.5 flex-wrap ${className}`}>
        {labelPrefix && <span className="text-slate-500 dark:text-slate-400 font-normal">{labelPrefix}</span>}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const autorLimpo = (currentAutor || '').trim().toLowerCase();
            const match = usuariosValidos.find(u => {
              const uName = (u.name || u.displayName || u.username || '').trim().toLowerCase();
              return uName === autorLimpo;
            });

            if (match) {
              setSelectedUserId(match.id);
              setCustomName(match.name || match.displayName || match.username || '');
              setIsCustomMode(false);
            } else {
              setSelectedUserId('__CUSTOM__');
              setCustomName(currentAutor || '');
              setIsCustomMode(true);
            }
            setIsEditing(true);
          }}
          className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-emerald-500/30 transition-all cursor-pointer group text-left"
          title="Clique para alterar o autor da ocorrência (Administrador)"
        >
          <span className="underline decoration-dotted decoration-slate-400 group-hover:decoration-emerald-500">
            {currentAutor || 'Colaborador'}
          </span>
          <Edit3 className="w-3 h-3 text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0" />
        </button>
      </span>
    );
  }

  // Modo de edição inline ativo (Apenas Administrador)
  const handleConfirm = async (e?: React.MouseEvent | React.KeyboardEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    let nomeFinal = '';
    let idFinal: string | undefined = undefined;

    if (isCustomMode) {
      nomeFinal = customName.trim();
    } else {
      const found = usuariosValidos.find(u => u.id === selectedUserId);
      if (found) {
        nomeFinal = (found.name || found.displayName || found.username || '').trim();
        idFinal = found.id;
      } else {
        nomeFinal = customName.trim();
      }
    }

    if (!nomeFinal) return;

    setIsSaving(true);
    try {
      await onSave(nomeFinal, idFinal);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsEditing(false);
    setIsCustomMode(false);
  };

  return (
    <span 
      onClick={(e) => e.stopPropagation()} 
      className={`inline-flex items-center gap-1.5 p-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-500 shadow-md z-20 flex-wrap ${className}`}
    >
      {labelPrefix && (
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
          {labelPrefix}
        </span>
      )}

      {isCustomMode ? (
        <input
          type="text"
          autoFocus
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleConfirm(e);
            if (e.key === 'Escape') handleCancel();
          }}
          placeholder="Nome do autor..."
          disabled={isSaving}
          className="px-2 py-1 text-xs font-semibold rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-emerald-500 min-w-[140px] max-w-[200px]"
        />
      ) : (
        <select
          autoFocus
          value={selectedUserId}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__CUSTOM__') {
              setIsCustomMode(true);
              setCustomName(currentAutor || '');
            } else {
              setSelectedUserId(val);
              const found = usuariosValidos.find(u => u.id === val);
              if (found) {
                setCustomName(found.name || found.displayName || found.username || '');
              }
            }
          }}
          disabled={isSaving}
          className="px-2 py-1 text-xs font-semibold rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-emerald-500 max-w-[210px]"
        >
          <option value="" disabled>Selecione o autor...</option>
          {usuariosValidos.map(u => {
            const label = u.name || u.displayName || u.username;
            return (
              <option key={u.id} value={u.id}>
                {label} {u.cargo ? `(${u.cargo})` : ''}
              </option>
            );
          })}
          <option value="__CUSTOM__">✏️ Outro (digitar manualmente)...</option>
        </select>
      )}

      {/* Alternar modo manual/select */}
      <button
        type="button"
        onClick={() => {
          setIsCustomMode(prev => !prev);
          if (!isCustomMode && !customName) {
            setCustomName(currentAutor || '');
          }
        }}
        className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
        title={isCustomMode ? "Selecionar da lista de usuários" : "Digitar nome manualmente"}
      >
        <RefreshCw className="w-3 h-3" />
      </button>

      {/* Botão Confirmar (Salvar) */}
      <button
        type="button"
        onClick={handleConfirm}
        disabled={isSaving}
        className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer disabled:opacity-50"
        title="Confirmar alteração (Salvar)"
      >
        <Check className="w-3.5 h-3.5" />
      </button>

      {/* Botão Cancelar */}
      <button
        type="button"
        onClick={handleCancel}
        disabled={isSaving}
        className="p-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 transition cursor-pointer"
        title="Cancelar"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </span>
  );
};

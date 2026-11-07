// src/components/nc_ac2/components/NcAc2EditarAutorModal.tsx
// Modal de Edição Administrativa do Autor ("Aberto por") de ocorrências NCE Melhorias
// Exclusivo para administradores. Preserva estritamente a data original de abertura e regras de SLA.

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserCheck,
  AlertTriangle,
  ShieldCheck,
  Check,
  ArrowRight,
  User,
  Clock,
  Search
} from 'lucide-react';
import { AppUser } from '../../../types';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { useData } from '../../../context/DataContext';
import { db } from '../../../services/firebaseConfig';
import { formatDateTimeBR } from '../../../services/businessTimeService';

export interface NcAc2EditarAutorModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: NcAc2Record;
  isAdmin: boolean;
  onConfirm: (novoUsuario: AppUser) => void;
}

export const NcAc2EditarAutorModal: React.FC<NcAc2EditarAutorModalProps> = ({
  isOpen,
  onClose,
  record,
  isAdmin,
  onConfirm
}) => {
  const { users } = useData();
  const [dbUsers, setDbUsers] = useState<AppUser[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [isConfirming, setIsConfirming] = useState(false);

  // Busca usuários diretamente do Firestore como garantia de sincronização
  useEffect(() => {
    if (!isOpen) {
      setIsConfirming(false);
      setSearchTerm('');
      setSelectedUserId('');
      return;
    }

    db.collection('users').get().then(snap => {
      const list: AppUser[] = [];
      snap.forEach(doc => {
        const d = doc.data() as any;
        list.push({
          id: doc.id,
          name: d.name || d.nome || d.displayName || d.username || 'Colaborador',
          displayName: d.displayName || d.name || d.nome || d.username || 'Colaborador',
          username: d.username || doc.id,
          email: d.email || '',
          role: d.role || 'requester',
          status: d.status || 'Ativo',
          cargo: d.cargo || ''
        } as AppUser);
      });
      setDbUsers(list);
    }).catch(err => {
      console.warn('[NcAc2EditarAutorModal] Falha ao listar usuários do Firestore:', err);
    });
  }, [isOpen]);

  // Consolidação de usuários ativos (source of truth oficial)
  const usuariosValidos = useMemo<AppUser[]>(() => {
    const map = new Map<string, AppUser>();

    // 1. Usuários do DataContext
    (users || []).forEach(u => {
      if (u && u.id) map.set(u.id, u);
    });

    // 2. Usuários do Firestore
    dbUsers.forEach(u => {
      if (u && u.id) map.set(u.id, u);
    });

    return Array.from(map.values())
      .filter(u => {
        const s = (u.status || '').toLowerCase();
        return s !== 'inativo' && s !== 'pending' && s !== 'aguardando_liberacao';
      })
      .sort((a, b) => {
        const nameA = a.name || a.displayName || a.username || '';
        const nameB = b.name || b.displayName || b.username || '';
        return nameA.localeCompare(nameB);
      });
  }, [users, dbUsers]);

  // Filtra por termo de busca
  const usuariosFiltrados = useMemo(() => {
    if (!searchTerm.trim()) return usuariosValidos;
    const term = searchTerm.toLowerCase().trim();
    return usuariosValidos.filter(u => {
      const name = (u.name || u.displayName || '').toLowerCase();
      const un = (u.username || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const cargo = (u.cargo || '').toLowerCase();
      return name.includes(term) || un.includes(term) || email.includes(term) || cargo.includes(term);
    });
  }, [usuariosValidos, searchTerm]);

  // Usuário selecionado
  const usuarioSelecionado = useMemo(() => {
    return usuariosValidos.find(u => u.id === selectedUserId);
  }, [usuariosValidos, selectedUserId]);

  const autorAtualNome = record.opened_by_name || record.emitente || 'Não informado';
  const dataAberturaOriginal = record.opened_at || record.criadoEm || record.dataAbertura || '';

  if (!isOpen) return null;

  // Verificação de segurança: Usuário não-admin não tem permissão
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl text-center">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Acesso Restrito</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
            Apenas administradores possuem permissão para alterar o autor da ocorrência.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  const handleConfirmarAcao = () => {
    if (!usuarioSelecionado) return;
    onConfirm(usuarioSelecionado);
    setIsConfirming(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget && !isConfirming) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col my-auto animate-reveal-down">
        {/* CABEÇALHO */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                Alterar Autor da Ocorrência
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {record.numRegistro} • Correção Administrativa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* CORPO DO MODAL */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* BANNER INFORMATIVO DE REGRAS DE SLA */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-start space-x-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">
                Governança e Rastreabilidade SGQ
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                A data original de abertura (<span className="font-mono font-medium">{formatDateTimeBR(dataAberturaOriginal)}</span>) e o prazo de SLA de 48h úteis <strong>permanecerão rigorosamente inalterados</strong>. O histórico registrará nominalmente a autoria anterior e a nova.
              </p>
            </div>
          </div>

          {/* DADOS ATUAIS vs NOVO AUTOR */}
          <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Autor Registrado Atualmente
            </span>
            <div className="flex items-center space-x-2">
              <User className="w-4 h-4 text-slate-400" />
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {autorAtualNome}
              </span>
            </div>
          </div>

          {!isConfirming ? (
            /* PASSO 1: SELEÇÃO DO NOVO AUTOR */
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Selecionar Novo Autor (Source of Truth) *
              </label>

              {/* Barra de Pesquisa */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Pesquisar por nome, login, cargo ou e-mail..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              {/* Lista Selecionável */}
              <div className="max-h-48 overflow-y-auto space-y-1 pr-1 border border-slate-200 dark:border-slate-800 rounded-xl p-1.5 bg-slate-50/50 dark:bg-slate-950/30">
                {usuariosFiltrados.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">Nenhum colaborador ativo encontrado.</p>
                ) : (
                  usuariosFiltrados.map(u => {
                    const isSelected = selectedUserId === u.id;
                    const nomeCompleto = u.name || u.displayName || u.username;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUserId(u.id)}
                        className={`w-full p-2 rounded-lg text-left transition flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold'
                            : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="truncate pr-2">
                          <div className="text-xs font-semibold truncate leading-tight">
                            {nomeCompleto}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate font-mono">
                            @{u.username} {u.cargo ? `• ${u.cargo}` : ''}
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* PASSO 2: DIÁLOGO DE CONFIRMAÇÃO OBRIGATÓRIA */
            <div className="space-y-4 animate-reveal-down">
              <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
                <div className="flex items-center space-x-2 text-amber-700 dark:text-amber-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>Confirma a alteração do autor deste registro?</span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>De:</span>
                    <strong className="text-slate-800 dark:text-slate-200 line-through">{autorAtualNome}</strong>
                  </div>
                  <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                    <span>Para:</span>
                    <span className="text-sm">
                      {usuarioSelecionado?.name || usuarioSelecionado?.displayName || usuarioSelecionado?.username}
                    </span>
                  </div>
                </div>

                <ul className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 list-disc list-inside">
                  <li>Data e hora original de abertura: <strong>Inalteradas</strong></li>
                  <li>Contagem e horas de SLA: <strong>Inalteradas</strong></li>
                  <li>Histórico nominal de alteração: <strong>Registrado com sucesso</strong></li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* RODAPÉ DE AÇÕES */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-2">
          {!isConfirming ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!selectedUserId}
                onClick={() => setIsConfirming(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
              >
                <span>Prosseguir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsConfirming(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmarAcao}
                className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center space-x-1.5 cursor-pointer transition active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>Confirmar Alteração</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};


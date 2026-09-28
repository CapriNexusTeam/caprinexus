import React, { useState } from 'react';
import {
  Lock,
  KeyRound,
  ShieldCheck,
  FileCheck,
  Copy,
  Check,
  AlertTriangle,
  HelpCircle
} from 'lucide-react';
import { PLANO_SENHA_DOC } from '../types';

export const PlanoSenhaTab: React.FC<Props> = () => {
  const [copied, setCopied] = useState(false);

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(PLANO_SENHA_DOC);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-amber-500" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            SENHA — Guia de Proteção e Governança da Planilha
          </h2>
          <span className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs px-2.5 py-0.5 rounded-full font-bold border border-amber-200 dark:border-amber-800">
            Documento de Segurança
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Instruções oficiais de proteção de células, preservação das fórmulas de tempo/alerta e governança de permissões na planilha mestre.
        </p>
      </div>

      {/* Senha Oficial Card */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-700/60 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
              Senha Padrão de Desbloqueio da Planilha
            </span>
            <div className="text-2xl font-mono font-black text-slate-900 dark:text-white mt-1 tracking-wider">
              {PLANO_SENHA_DOC}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Utilize esta chave para desbloquear intervalos protegidos, editar cabeçalhos ou auditar fórmulas ocultas.
            </p>
          </div>

          <button
            onClick={handleCopyPassword}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado!' : 'Copiar Senha'}
          </button>
        </div>
      </div>

      {/* 5-Step Protection Guide */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Procedimento Operacional Padrão: Proteção Manual em 5 Passos
          </h3>
        </div>

        <div className="space-y-3 text-xs">
          {/* Step 1 */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
              1
            </span>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white">
                Desproteger a Planilha Mestre
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                No Excel ou Google Planilhas, acesse a guia <strong>Revisão</strong> &gt; <strong>Desproteger Planilha</strong> e insira a senha oficial <code>{PLANO_SENHA_DOC}</code>.
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
              2
            </span>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white">
                Selecionar Intervalos Permitidos para Edição
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                Selecione as colunas de entrada de dados manuais (Data Início, Setor, Categoria, Pendência, Ação, Prioridade, Responsável, Prazo, Status, Observação).
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
              3
            </span>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white">
                Bloquear Colunas com Fórmulas de Automação
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                Mantenha a opção <strong>Bloqueada</strong> ativada nas colunas de <strong>ID Automático</strong>, <strong>Tempo de Conclusão</strong> e <strong>Alerta de Prazo</strong> para evitar que fórmulas sejam sobrescritas acidentalmente.
              </p>
            </div>
          </div>

          {/* Step 4 */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
              4
            </span>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white">
                Reaplicar Proteção com Senha
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                Clique em <strong>Proteger Planilha</strong>, marque as permissões de selecionar células desbloqueadas e confirme a senha <code>{PLANO_SENHA_DOC}</code>.
              </p>
            </div>
          </div>

          {/* Step 5 */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
              5
            </span>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white">
                Ocultar a Aba SENHA antes da Distribuição
              </h4>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                Clique com botão direito sobre a aba <strong>SENHA</strong> e selecione <strong>Ocultar</strong> antes de compartilhar a planilha na rede corporativa.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface Props {}

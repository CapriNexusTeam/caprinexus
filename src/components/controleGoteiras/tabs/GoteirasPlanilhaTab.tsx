// src/components/controleGoteiras/tabs/GoteirasPlanilhaTab.tsx
// Aba Centralizada de Gestão de Planilhas, Exportação e Relatório com Controle de Acesso por Senha

import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  UploadCloud, 
  Download, 
  Printer, 
  Lock, 
  Unlock, 
  Eye, 
  EyeOff, 
  ShieldAlert, 
  CheckCircle2, 
  HelpCircle,
  FileCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { GoteiraRecord } from '../types';
import { useNotify } from '../../../context/NotificationContext';

const PLANILHA_SECURITY_PASSWORD = '3Amcfrenadacg';

interface GoteirasPlanilhaTabProps {
  records: GoteiraRecord[];
  onOpenImportarModal: () => void;
  onOpenRelatorioModal?: () => void;
  onRegistrarLog?: (acao: 'IMPORTACAO' | 'EXPORTACAO', titulo: string, detalhes?: string) => void;
  isLoading?: boolean;
}

export const GoteirasPlanilhaTab: React.FC<GoteirasPlanilhaTabProps> = ({
  records,
  onOpenImportarModal,
  onOpenRelatorioModal,
  onRegistrarLog,
  isLoading
}) => {
  const { notify } = useNotify();

  // Estado de controle de acesso administrativo por senha
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState(false);

  // Desbloqueio
  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() === PLANILHA_SECURITY_PASSWORD) {
      setIsUnlocked(true);
      setPasswordError(false);
      setPasswordInput('');
      notify.success('Acesso autorizado à Gestão de Planilhas e Relatórios.');
    } else {
      setPasswordError(true);
      notify.error('Senha administrativa incorreta. Tente novamente.');
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setPasswordInput('');
    setPasswordError(false);
    notify.info('Área de planilhas bloqueada novamente com segurança.');
  };

  // Exportação oficial para Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      if (records.length === 0) {
        notify.warning('Nenhum registro de goteira disponível para exportação.');
        return;
      }

      const formatId = (id: string) => {
        const num = id.replace(/\D/g, '');
        return num ? `GOT-${num.padStart(3, '0')}` : id;
      };

      const dataToExport = records.map(r => ({
        'ID': formatId(r.id),
        'Local / Rua': r.localRua || '-',
        'Nº Terça': r.numeroTerca || '-',
        'Quadrado / Posição': r.quadradoPosicao || '-',
        'Status': r.status,
        'Prioridade': r.prioridade,
        'Data Verificação': r.dataVerificacao || '',
        'Data Solicitação': r.dataSolicitacao || '',
        'Data Manutenção': r.dataManutencao || '',
        'Técnicos Responsáveis': (r.tecnicos || []).join(', '),
        'Observações': r.observacoes || '',
        'Criado Por': r.criadoPor || 'Sistema'
      }));

      const ws = XLSX.utils.json_to_sheet(dataToExport);
      ws['!cols'] = [
        { wch: 10 }, // ID
        { wch: 22 }, // Local / Rua
        { wch: 12 }, // Nº Terça
        { wch: 20 }, // Quadrado / Posição
        { wch: 16 }, // Status
        { wch: 14 }, // Prioridade
        { wch: 18 }, // Data Verificação
        { wch: 18 }, // Data Solicitação
        { wch: 18 }, // Data Manutenção
        { wch: 30 }, // Técnicos
        { wch: 45 }, // Observações
        { wch: 20 }  // Criado Por
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Goteiras Telhado Industrial');

      const hoje = new Date().toISOString().split('T')[0];
      const filename = `goteiras_telhado_industrial_${hoje}.xlsx`;
      XLSX.writeFile(wb, filename);

      if (onRegistrarLog) {
        onRegistrarLog('EXPORTACAO', 'Exportação de Planilha Excel', `Exportados ${records.length} registros para ${filename}`);
      }

      notify.success(`Planilha gerada com sucesso! (${records.length} goteiras exportadas)`);
    } catch (err: any) {
      console.error('Erro ao exportar base para Excel:', err);
      notify.error(`Erro na exportação: ${err.message || 'Falha ao processar arquivo'}`);
    }
  };

  // Download do Modelo em Branco (.xlsx)
  const handleDownloadTemplate = () => {
    try {
      const templateData = [
        {
          'ID': 'GOT-001',
          'Local / Rua': 'Rua 01',
          'Nº Terça': 'Terça 03',
          'Quadrado / Posição': 'Q-01',
          'Status': 'Pendente',
          'Prioridade': 'Alta',
          'Data Verificação': '2026-09-30',
          'Data Solicitação': '2026-09-30',
          'Data Manutenção': '',
          'Técnicos': 'Carlos Silva, Marcos Rocha',
          'Observações': 'Fissura na calha principal sobre a pilha de sacarias'
        }
      ];

      const ws = XLSX.utils.json_to_sheet(templateData);
      ws['!cols'] = [
        { wch: 10 },
        { wch: 20 },
        { wch: 14 },
        { wch: 20 },
        { wch: 16 },
        { wch: 14 },
        { wch: 18 },
        { wch: 18 },
        { wch: 18 },
        { wch: 30 },
        { wch: 45 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Modelo Importação');
      XLSX.writeFile(wb, 'modelo_importacao_goteiras.xlsx');
      notify.info('Modelo de importação baixado com sucesso!');
    } catch (err: any) {
      console.error('Erro ao gerar modelo:', err);
      notify.error('Erro ao gerar modelo.');
    }
  };

  // TELA DE BLOQUEIO POR SENHA ADMINISTRATIVA
  if (!isUnlocked) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto shadow-inner">
            <Lock size={32} />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
              Acesso Administrativo Restrito
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              A aba <strong className="text-slate-700 dark:text-slate-300">Planilha</strong> centraliza as operações de importação de arquivos externos, extração de dados e emissão de relatórios gerenciais.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={e => {
                  setPasswordInput(e.target.value);
                  if (passwordError) setPasswordError(false);
                }}
                placeholder="Digite a senha de segurança..."
                autoFocus
                className={`w-full px-4 py-3 pr-11 bg-slate-50 dark:bg-slate-800/80 border ${
                  passwordError 
                    ? 'border-rose-400 focus:ring-rose-500' 
                    : 'border-slate-200 dark:border-slate-700 focus:ring-cyan-500'
                } rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 outline-none font-mono transition-all`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {passwordError && (
              <p className="text-xs font-semibold text-rose-500 flex items-center justify-center gap-1.5 animate-bounce">
                <ShieldAlert size={14} />
                <span>Senha inválida. Digite a senha administrativa correta.</span>
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-500 hover:to-cyan-600 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-cyan-600/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Unlock size={15} />
              <span>Desbloquear Acesso</span>
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-center gap-1">
            <Lock size={12} />
            <span>Módulo de Controle e Manutenção Industrial TALOS</span>
          </div>
        </div>
      </div>
    );
  }

  // TELA DESBLOQUEADA DA ABA PLANILHA
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Barra de Status e Bloqueio */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
            <FileSpreadsheet size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                Central de Planilhas e Relatórios
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300/40 dark:border-emerald-800/40 flex items-center gap-1">
                <CheckCircle2 size={11} />
                Autenticado
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Importação em lote de dados do telhado, extração analítica e geração de relatórios oficiais.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLock}
          className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          title="Bloquear aba novamente"
        >
          <Lock size={13} className="text-amber-500" />
          <span>Bloquear Aba</span>
        </button>
      </div>

      {/* Grid de Funções Centralizadas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* 1. Importar Planilha Excel */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-cyan-400/50 dark:hover:border-cyan-600/50 transition-all">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <UploadCloud size={22} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                Importar Planilha Oficial
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Carregue arquivos <strong className="text-slate-700 dark:text-slate-300">.xlsx</strong> da manutenção com substituição total ou agregação de novas avarias no telhado.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <HelpCircle size={12} />
                <span>Colunas Suportadas:</span>
              </div>
              <p>Rua / Local, Nº Terça, Quadrado, Status, Prioridade, Datas, Técnicos e Observações.</p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenImportarModal}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs uppercase tracking-wider shadow-sm shadow-cyan-600/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <UploadCloud size={15} />
              <span>Importar Arquivo (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold text-[11px] transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <FileCheck size={13} />
              <span>Baixar Modelo Padrão</span>
            </button>
          </div>
        </div>

        {/* 2. Exportar Base Completa */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-emerald-400/50 dark:hover:border-emerald-600/50 transition-all">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Download size={22} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                Exportar Base de Dados
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Baixe instantaneamente a base consolidada de goteiras em planilha Excel formatada para análises e auditorias.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/60 text-[11px] text-emerald-700 dark:text-emerald-300 space-y-1">
              <div className="font-bold flex items-center justify-between">
                <span>Registros Cadastrados:</span>
                <span className="font-mono text-xs">{records.length} goteiras</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                Inclui campos de status de manutenção, datas de reparo e histórico técnico completo.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleExportExcel}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider shadow-sm shadow-emerald-600/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Download size={15} />
              <span>Exportar Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* 3. Relatório Executivo */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-cyan-400/50 dark:hover:border-cyan-600/50 transition-all">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Printer size={22} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                Relatório Executivo
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Emissão gerencial formatada para disparo por e-mail, impressão física ou salvamento em PDF de alta resolução.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Conteúdo do Relatório:
              </div>
              <p>Métricas consolidadas, ranking por ruas críticas, status operacional e assinatura técnica.</p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onOpenRelatorioModal && onOpenRelatorioModal()}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-slate-800 to-slate-900 dark:from-slate-700 dark:to-slate-800 hover:from-slate-700 hover:to-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-sm active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 border border-slate-700"
            >
              <Printer size={15} />
              <span>Visualizar Relatório</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

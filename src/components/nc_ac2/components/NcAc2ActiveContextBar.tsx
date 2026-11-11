// src/components/nc_ac2/components/NcAc2ActiveContextBar.tsx
// Barra Central de Contexto Integrado "NC em Foco" & Régua de 5 Etapas SGQ
// Conecta todas as abas e funções em tempo real, eliminando silos e guiando o usuário

import React, { useState } from 'react';
import { 
  NcAc2Record, 
  NcAc2SubTab, 
  NcAc2Status 
} from '../../../types/ncAc2Types';
import { 
  ShieldAlert, 
  GitFork, 
  Target, 
  CheckCircle2, 
  Check, 
  Clock, 
  ChevronDown, 
  Wrench, 
  FileText, 
  Plus, 
  Sparkles,
  ArrowRight,
  ExternalLink,
  Layers,
  AlertTriangle,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  ShieldAlert as ShieldAlertIcon,
  Award,
  Lock
} from 'lucide-react';
import { 
  criarOsVinculadaNc, 
  isValidEvidenceUrl, 
  formatEvidenceUrl,
  getExigenciasCriticidade,
  validarEncerramentoNc,
  isCausaRaizConfirmada
} from '../../../services/ncAc2Data';
import { getOrigemBadge } from '../tabs/NcAc2AnalisesTab';

interface NcAc2ActiveContextBarProps {
  records: NcAc2Record[];
  activeRecord: NcAc2Record | null;
  activeTab?: NcAc2SubTab;
  onSelectRecord: (id: string, targetTab?: NcAc2SubTab) => void;
  onOpenNewModal: () => void;
  onNavigateTab: (tab: NcAc2SubTab) => void;
  onOpenDossieModal: (record: NcAc2Record) => void;
  onSaveRecord: (record: NcAc2Record) => void;
  currentUserName: string;
}

export const NcAc2ActiveContextBar: React.FC<NcAc2ActiveContextBarProps> = ({
  records,
  activeRecord,
  activeTab,
  onSelectRecord,
  onOpenNewModal,
  onNavigateTab,
  onOpenDossieModal,
  onSaveRecord,
  currentUserName
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isGerandoOs, setIsGerandoOs] = useState(false);
  const [osModalAberta, setOsModalAberta] = useState(false);
  const [isFichaAberturaModalOpen, setIsFichaAberturaModalOpen] = useState(false);
  const [equipamentoOs, setEquipamentoOs] = useState('');
  const [motivoOs, setMotivoOs] = useState('');
  const [feedbackOs, setFeedbackOs] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  // Se não houver nenhum registro cadastrado ainda
  if (records.length === 0 || !activeRecord) {
    return (
      <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900/80 to-slate-900/90 border border-emerald-500/20 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4 animate-fadeIn">
        <div className="flex items-center space-x-3.5">
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Pronto para iniciar os registros reais de Qualidade
            </h3>
            <p className="text-xs text-slate-400">
              A base foi limpa e padronizada. Abra a primeira Não Conformidade para ativar o fluxo integrado de 5 etapas.
            </p>
          </div>
        </div>

        {activeTab !== 'visao_geral' && (
          <button
            type="button"
            onClick={onOpenNewModal}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 flex items-center space-x-2 transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Abrir Primeira Não Conformidade</span>
          </button>
        )}
      </div>
    );
  }

  // Cálculos do Registro Ativo e Motor de Criticidade
  const exigencias = getExigenciasCriticidade(activeRecord.gravidade || 'Média');
  const validacao = validarEncerramentoNc(activeRecord);

  const totalPlanos = activeRecord.planos5W2H?.length || 0;
  const concluidosPlanos = activeRecord.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;
  const temCausaRaiz = isCausaRaizConfirmada(activeRecord);
  const temFmea = Boolean(activeRecord.fmea && activeRecord.fmea.length > 0);
  const temPlanos = totalPlanos > 0;
  const planosTodosConcluidos = temPlanos && concluidosPlanos === totalPlanos;
  const temAcoesBloqueandoEficacia = !planosTodosConcluidos;
  const eficaciaAvaliada = activeRecord.eficacia?.status === 'Eficaz';
  const isAprovado = activeRecord.aprovacao?.status === 'Aprovado';
  const isEncerrada = activeRecord.status === 'ENCERRADA' || activeRecord.workflowStage === 'encerrada';

  // 5 Etapas Oficiais do Fluxo da Ocorrência com Rastreamento de Pendências e Responsáveis
  const etapas = [
    {
      num: '1',
      id: 'abertura',
      label: '1. Abertura e Contenção',
      sublabel: activeRecord.dataAbertura ? `Aberto em ${activeRecord.dataAbertura.split('-').reverse().slice(0, 2).join('/')}` : 'Ficha Inicial',
      responsavel: activeRecord.emitente || 'Emissor',
      icon: Layers,
      tab: 'abertura' as any,
      status: 'concluido' as const,
      pendencia: null
    },
    {
      num: '2',
      id: 'analise',
      label: '2. Investigação e Causa',
      sublabel: temCausaRaiz 
        ? (activeRecord.cincoPorques?.causaRaizFinal ? 'Causa Raiz (5 Porquês)' : 'Causa Raiz (6M)') 
        : (exigencias.requerIshikawa ? 'Investigar Causa (Obrigatório)' : 'Análise Simplificada'),
      responsavel: activeRecord.cincoPorques?.responsavel || activeRecord.responsavelInicial || 'Qualidade',
      icon: GitFork,
      tab: 'analises' as NcAc2SubTab,
      status: temCausaRaiz ? ('concluido' as const) : (exigencias.requerIshikawa ? 'pendente' as const : 'ativo' as const),
      pendencia: !temCausaRaiz && exigencias.requerIshikawa ? 'Causa raiz pendente' : null
    },
    {
      num: '3',
      id: 'plano_de_acao',
      label: '3. Plano 5W2H e Execução',
      sublabel: temPlanos ? `${concluidosPlanos}/${totalPlanos} Concluídas` : (exigencias.requerPlano5W2H ? 'Plano Obrigatório' : 'Plano Simplificado'),
      responsavel: activeRecord.planos5W2H?.[0]?.who || activeRecord.responsavelInicial || 'Operação',
      icon: Target,
      tab: 'plano_5w2h' as NcAc2SubTab,
      status: planosTodosConcluidos ? ('concluido' as const) : temPlanos ? ('ativo' as const) : (exigencias.requerPlano5W2H ? 'pendente' as const : 'concluido' as const),
      pendencia: !temPlanos && exigencias.requerPlano5W2H ? 'Ações não criadas' : (temPlanos && !planosTodosConcluidos ? `${totalPlanos - concluidosPlanos} pendente(s)` : null)
    },
    {
      num: '4',
      id: 'eficacia',
      label: isEncerrada
        ? '4. Eficácia e Auditoria'
        : !temCausaRaiz 
        ? '4. Aguardando causa raiz' 
        : temAcoesBloqueandoEficacia 
        ? '4. Aguardando conclusão das ações' 
        : '4. Eficácia & Aprovação',
      sublabel: isEncerrada 
        ? 'Validado e Homologado' 
        : !temCausaRaiz
        ? 'Bloqueado (Causa raiz não homologada)'
        : temAcoesBloqueandoEficacia
        ? `Bloqueado (${totalPlanos === 0 ? 'Plano ainda não criado' : `${totalPlanos - concluidosPlanos} ação(ões) pendente(s)`})`
        : eficaciaAvaliada 
        ? (exigencias.requerAprovacaoFormal ? (isAprovado ? 'Aprovado' : 'Aguardando Aprovação') : 'Eficaz') 
        : 'Validar Eficácia',
      responsavel: activeRecord.eficacia?.responsavel || activeRecord.aprovacao?.aprovador || 'Gestor SGQ',
      icon: CheckCircle2,
      tab: 'plano_5w2h' as NcAc2SubTab,
      status: isEncerrada ? ('concluido' as const) : eficaciaAvaliada && (!exigencias.requerAprovacaoFormal || isAprovado) ? ('concluido' as const) : ('pendente' as const),
      pendencia: !temCausaRaiz
        ? 'Causa raiz pendente'
        : temAcoesBloqueandoEficacia 
        ? `${totalPlanos === 0 ? 'Plano de ação pendente' : `${totalPlanos - concluidosPlanos} ação(ões) 5W2H pendente(s)`}`
        : !eficaciaAvaliada 
        ? 'Eficácia pendente' 
        : (exigencias.requerAprovacaoFormal && !isAprovado ? 'Aprovação pendente' : null)
    },
    {
      num: '5',
      id: 'dossie',
      label: '5. Encerramento & Dossiê',
      sublabel: isEncerrada ? 'NC Encerrada' : (validacao.podeEncerrar ? 'Apta a Encerrar' : `${validacao.bloqueios.length} Pendência(s)`),
      responsavel: activeRecord.aprovacao?.aprovador || 'SGQ',
      icon: FileText,
      tab: 'dossie' as any,
      status: isEncerrada ? ('concluido' as const) : (validacao.podeEncerrar ? 'ativo' as const : 'pendente' as const),
      pendencia: !isEncerrada && validacao.bloqueios.length > 0 ? `${validacao.bloqueios.length} bloqueio(s)` : null
    }
  ];

  // Handler de Geração Rápida de O.S.
  const handleGerarOs = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGerandoOs(true);
    setFeedbackOs(null);
    try {
      const res = await criarOsVinculadaNc(
        activeRecord,
        currentUserName,
        equipamentoOs.trim() || activeRecord.onde || undefined
      );

      const updatedRecord: NcAc2Record = {
        ...activeRecord,
        osVinculadaId: res.id,
        osVinculadaNumero: res.numeroOSFormatado,
        atualizadoEm: new Date().toISOString(),
        atualizadoPor: currentUserName
      };

      onSaveRecord(updatedRecord);
      setFeedbackOs({
        tipo: 'sucesso',
        texto: `Ordem de Serviço ${res.numeroOSFormatado} gerada com sucesso na Manutenção!`
      });
      setTimeout(() => {
        setOsModalAberta(false);
        setFeedbackOs(null);
      }, 2000);
    } catch (err: any) {
      setFeedbackOs({
        tipo: 'erro',
        texto: err?.message || 'Erro ao gerar ordem de serviço'
      });
    } finally {
      setIsGerandoOs(false);
    }
  };

  return (
    <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden mb-6 transition-all duration-300">
      
      {/* Linha Superior: Cabeçalho da NC em Foco & Ações */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-emerald-500/5 via-transparent to-teal-500/5">
        
        {/* Identificação da NC Ativa */}
        <div className="flex items-center gap-3 w-full lg:w-auto">
          <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase font-black tracking-widest text-emerald-600 dark:text-emerald-400">
                OCORRÊNCIA EM TRATAMENTO
              </span>
              
              {/* Dropdown de Seleção Rápida entre todas as NCs */}
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="font-mono font-black text-xs sm:text-sm text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-2 py-0.5 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center gap-1 transition cursor-pointer"
                  title="Clique para alternar para outra NC cadastrada"
                >
                  <span>{activeRecord.numRegistro}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute left-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 py-2 max-h-64 overflow-y-auto animate-scaleIn">
                    <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                      Alternar Ocorrência em Foco
                    </div>
                    {records.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onSelectRecord(r.id);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex flex-col hover:bg-slate-50 dark:hover:bg-slate-800/80 transition ${
                          r.id === activeRecord.id ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono">
                          <span>{r.numRegistro}</span>
                          <span className="text-[10px] opacity-75">{r.departamento}</span>
                        </div>
                        <span className="text-[11px] truncate opacity-90">
                          {r.titulo || r.descricaoDesvio}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Badges de Setor, Gravidade e Status */}
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                {activeRecord.departamento}
              </span>

              {/* Badge de Origem com cor temática */}
              {(() => {
                const orig = getOrigemBadge(activeRecord.origem);
                return (
                  <span 
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${orig.bgColor} ${orig.textColor} ${orig.borderColor}`}
                    title={orig.desc}
                  >
                    Origem: {orig.label}
                  </span>
                );
              })()}

              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                activeRecord.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300' :
                activeRecord.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300' :
                activeRecord.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300' :
                'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
              }`}>
                {activeRecord.gravidade}
              </span>

              {/* Status Contextual */}
              {(() => {
                const st = (temCausaRaiz && !temPlanos && !isEncerrada) 
                  ? 'Aguardando Plano de Ação' 
                  : (activeRecord.status || 'ABERTA');
                return (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    st === 'Aguardando Plano de Ação' ? 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-200 border border-purple-300 font-extrabold animate-pulse' :
                    st === 'ABERTA' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300' :
                    st === 'EM ANÁLISE' || st === 'EM INVESTIGAÇÃO' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300' :
                    st === 'PLANO DE AÇÃO' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300' :
                    st === 'EM EXECUÇÃO' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300' :
                    st === 'AGUARDANDO EFICÁCIA' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300' :
                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                  }`}>
                    {st}
                  </span>
                );
              })()}

              {activeRecord.osVinculadaNumero && (
                <span className="text-[10px] font-bold font-mono bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 px-2 py-0.5 rounded-md flex items-center gap-1 border border-sky-300/30">
                  <Wrench className="w-3 h-3" />
                  <span>{activeRecord.osVinculadaNumero}</span>
                </span>
              )}

              {/* Badge de Ocorrência em Revisão (Item 15) */}
              {activeRecord.emRevisao && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/40 flex items-center gap-1" title={`Ocorrência em Revisão por ${activeRecord.revisaoResponsavel || 'Revisor'}`}>
                  <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span>Em Revisão • {activeRecord.revisaoResponsavel || 'Revisor'}</span>
                </span>
              )}
            </div>

            <h2 className={`text-sm sm:text-base font-extrabold truncate mt-1 ${
              activeRecord.tipo === 'OM'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-500 dark:text-amber-400'
            }`}>
              {activeRecord.titulo || activeRecord.descricaoDesvio}
            </h2>
          </div>
        </div>

        {(() => {
          const isOMRecord =
            activeRecord?.tipo === 'OM' ||
            String(activeRecord?.id || '').toUpperCase().startsWith('OM') ||
            String(activeRecord?.numRegistro || '').toUpperCase().startsWith('OM');
          return (
            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto shrink-0 justify-end">
          {/* Botão Discreto de O.S. (Manutenção) */}
          {activeRecord.osVinculadaNumero ? (
            <button
              type="button"
              onClick={() => {
                alert(`Esta Não Conformidade já possui a Ordem de Serviço ${activeRecord.osVinculadaNumero} ativa no Módulo de Manutenção.`);
              }}
              className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-medium flex items-center gap-1 transition cursor-pointer"
              title="Ordem de Serviço já gerada"
            >
              <Wrench className="w-3 h-3 text-sky-500" />
              <span>O.S. {activeRecord.osVinculadaNumero}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEquipamentoOs(activeRecord.onde || '');
                setMotivoOs(activeRecord.descricaoDesvio || '');
                setOsModalAberta(true);
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-medium flex items-center gap-1 transition cursor-pointer"
              title="Abrir Chamado / Ordem de Serviço na Manutenção"
            >
              <Wrench className="w-3 h-3 text-slate-500" />
              <span>Abrir O.S.</span>
            </button>
          )}

          {/* Botão Discreto de Relatório */}
          <button
            type="button"
            onClick={() => onOpenDossieModal(activeRecord)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-medium flex items-center gap-1 transition cursor-pointer"
            title={isOMRecord ? 'Visualizar Relatório de OM / Impressão' : 'Visualizar Relatório de NC / Impressão'}
          >
            <FileText className="w-3 h-3 text-slate-500" />
            <span>{isOMRecord ? 'Relatório de OM' : 'Relatório de NC'}</span>
          </button>

          {/* Botão Discreto de Nova NC */}
          {activeTab !== 'visao_geral' && (
            <button
              type="button"
              onClick={onOpenNewModal}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-medium flex items-center gap-1 transition cursor-pointer"
              title="Abrir Nova Ocorrência"
            >
              <Plus className="w-3 h-3 text-emerald-600" />
              <span>Nova NC</span>
            </button>
          )}
        </div>
          );
        })()}
      </div>

      {/* BANNER DA PRÓXIMA AÇÃO PRINCIPAL ÚNICA (Item 1 & Critério 1) */}
      {(() => {
        // Lógica da Próxima Ação Principal Única
        let proximaAcaoTitulo = 'Iniciar investigação';
        let proximaAcaoDesc = 'A Não Conformidade foi aberta. Inicie a análise e identificação de possíveis causas no Ishikawa 6M.';
        let proximaAcaoIcon = GitFork;
        let proximaAcaoHandler = () => onNavigateTab('analises');
        let proximaAcaoBadge = 'Etapa 2: Investigação';
        let corTema = 'indigo';

        const isOMRecord =
          activeRecord?.tipo === 'OM' ||
          String(activeRecord?.id || '').toUpperCase().startsWith('OM') ||
          String(activeRecord?.numRegistro || '').toUpperCase().startsWith('OM');

        if (isEncerrada) {
          proximaAcaoTitulo = isOMRecord ? 'Ver Relatório de OM' : 'Ver Relatório de NC';
          proximaAcaoDesc = isOMRecord
            ? 'Esta Oportunidade de Melhoria está formalmente concluída no SGQ. O relatório técnico está homologado.'
            : 'Esta Não Conformidade está formalmente encerrada no SGQ. O relatório técnico 8D está homologado.';
          proximaAcaoIcon = FileText;
          proximaAcaoHandler = () => onOpenDossieModal(activeRecord);
          proximaAcaoBadge = 'Encerrada';
          corTema = 'emerald';
        } else if (validacao.podeEncerrar) {
          proximaAcaoTitulo = 'Encerrar NC';
          proximaAcaoDesc = 'Todas as ações 5W2H foram cumpridas e a eficácia técnica foi comprovada. Conclua o encerramento formal.';
          proximaAcaoIcon = CheckCircle2;
          proximaAcaoHandler = () => onOpenDossieModal(activeRecord);
          proximaAcaoBadge = 'Etapa 5: Encerramento';
          corTema = 'emerald';
        } else if (planosTodosConcluidos && !eficaciaAvaliada) {
          proximaAcaoTitulo = 'Avaliar eficácia';
          proximaAcaoDesc = 'Todas as ações do Plano 5W2H foram concluídas. Avalie e registre a eficácia da solução implementada.';
          proximaAcaoIcon = CheckCircle2;
          proximaAcaoHandler = () => {
            onNavigateTab('plano_5w2h');
            setTimeout(() => {
              const el = document.getElementById('secao-encerramento');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 200);
          };
          proximaAcaoBadge = 'Etapa 4: Eficácia';
          corTema = 'teal';
        } else if (temPlanos && !planosTodosConcluidos) {
          proximaAcaoTitulo = 'Ver e concluir ações';
          proximaAcaoDesc = `Existem ${totalPlanos - concluidosPlanos} ação(ões) pendente(s) de execução no Plano 5W2H para mitigar a causa raiz.`;
          proximaAcaoIcon = Target;
          proximaAcaoHandler = () => onNavigateTab('plano_5w2h');
          proximaAcaoBadge = 'Etapa 3: Execução 5W2H';
          corTema = 'amber';
        } else if (temCausaRaiz && !temPlanos) {
          proximaAcaoTitulo = 'Criar plano 5W2H';
          proximaAcaoDesc = 'A causa raiz foi definida e homologada. Cadastre as ações preventivas e corretivas no Plano 5W2H para neutralizar o desvio.';
          proximaAcaoIcon = Plus;
          proximaAcaoHandler = () => onNavigateTab('plano_5w2h');
          proximaAcaoBadge = 'Etapa 3: Plano 5W2H';
          corTema = 'purple';
        } else if (!temCausaRaiz && activeRecord.status !== 'ABERTA') {
          proximaAcaoTitulo = 'Definir causa raiz';
          proximaAcaoDesc = 'A investigação está em andamento. Homologue a causa raiz primária no Ishikawa 6M ou 5 Porquês.';
          proximaAcaoIcon = Target;
          proximaAcaoHandler = () => onNavigateTab('analises');
          proximaAcaoBadge = 'Etapa 2: Causa Raiz';
          corTema = 'indigo';
        } else {
          // NC Aberta inicial
          proximaAcaoTitulo = 'Iniciar investigação';
          proximaAcaoDesc = 'Abertura concluída. Inicie a investigação das causas 6M para identificar a origem do desvio.';
          proximaAcaoIcon = GitFork;
          proximaAcaoHandler = () => onNavigateTab('analises');
          proximaAcaoBadge = 'Etapa 2: Investigação';
          corTema = 'indigo';
        }

        const ActionIcon = proximaAcaoIcon;

        return (
          <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-indigo-500/10 dark:from-emerald-950/30 dark:via-slate-900 dark:to-indigo-950/20 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    PRÓXIMA AÇÃO PRINCIPAL
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {proximaAcaoBadge}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  {proximaAcaoDesc}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={proximaAcaoHandler}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black shadow-md shadow-emerald-600/25 flex items-center space-x-2 transition cursor-pointer shrink-0 self-stretch sm:self-auto justify-center"
            >
              <ActionIcon className="w-4 h-4" />
              <span>{proximaAcaoTitulo}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        );
      })()}

      {/* Linha Inferior: Jornada Única em 5 Etapas (Navegação Operacional Principal - Itens 1, 2 e 3) */}
      <div className="p-3 sm:p-4 bg-slate-50/80 dark:bg-slate-950/40">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 sm:gap-3">
          {etapas.map((etapa) => {
            const Icon = etapa.icon;
            
            // Verificação de Bloqueio Objetivo (Item 3)
            let isBloqueado = false;
            let motivoBloqueio = '';

            if (etapa.id === 'plano_de_acao' && !temCausaRaiz && exigencias.requerIshikawa) {
              isBloqueado = true;
              motivoBloqueio = 'Investigação de causa pendente';
            } else if (etapa.id === 'eficacia' && !temCausaRaiz) {
              isBloqueado = true;
              motivoBloqueio = 'Aguardando causa raiz. Homologue a causa no Ishikawa 6M ou 5 Porquês antes da eficácia.';
            } else if (etapa.id === 'eficacia' && !temPlanos) {
              isBloqueado = true;
              motivoBloqueio = 'Plano de ação ainda não criado.';
            } else if (etapa.id === 'eficacia' && !planosTodosConcluidos) {
              isBloqueado = true;
              motivoBloqueio = `${totalPlanos - concluidosPlanos} ação(ões) pendente(s)`;
            } else if (etapa.id === 'dossie' && !isEncerrada && !validacao.podeEncerrar) {
              isBloqueado = true;
              motivoBloqueio = validacao.bloqueios[0] || 'Etapas anteriores pendentes';
            }

            const handleClick = () => {
              if (isBloqueado) {
                alert(`Etapa Bloqueada: ${motivoBloqueio}`);
                return;
              }

              if (etapa.id === 'abertura') {
                setIsFichaAberturaModalOpen(true);
              } else if (etapa.id === 'analise') {
                onNavigateTab('analises');
              } else if (etapa.id === 'plano_de_acao') {
                onNavigateTab('plano_5w2h');
              } else if (etapa.id === 'eficacia') {
                onNavigateTab('plano_5w2h');
                setTimeout(() => {
                  const el = document.getElementById('secao-encerramento');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 150);
              } else if (etapa.id === 'dossie') {
                onOpenDossieModal(activeRecord);
              }
            };

            return (
              <button
                key={etapa.id}
                type="button"
                onClick={handleClick}
                className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden group ${
                  isBloqueado
                    ? 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/60 opacity-60 cursor-not-allowed'
                    : etapa.status === 'concluido'
                    ? 'bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer'
                    : etapa.status === 'ativo'
                    ? 'bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20 ring-1 ring-blue-500/30 cursor-pointer'
                    : 'bg-white/40 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 opacity-80 hover:opacity-100 cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-mono font-bold transition ${
                    isBloqueado ? 'text-slate-400' : 'text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400'
                  }`}>
                    Etapa {etapa.num}
                  </span>
                  {isBloqueado ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  ) : etapa.status === 'concluido' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : etapa.status === 'ativo' ? (
                    <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 animate-spin" style={{ animationDuration: '4s' }} />
                  ) : (
                    <Icon className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>

                <div className={`text-xs font-bold truncate ${isBloqueado ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                  {etapa.label}
                </div>
                
                {/* Mensagem de Bloqueio ou Sublabel (Critério 2: informa exatamente o bloqueio) */}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {isBloqueado ? (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      🔒 {motivoBloqueio}
                    </span>
                  ) : (
                    etapa.sublabel
                  )}
                </div>

                <div className="mt-1.5 pt-1 border-t border-slate-200/50 dark:border-slate-800/50 flex items-center justify-between text-[9px] text-slate-400">
                  <span className="truncate">Resp: <strong>{etapa.responsavel}</strong></span>
                  {!isBloqueado && etapa.pendencia && (
                    <span className="text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/60 px-1 rounded">
                      ⚠️ {etapa.pendencia}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Banner de Orientação Inteligente da Linha do Tempo: Criticidade, Dados Carregados e Próxima Ação */}
        <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 px-2.5 py-1 rounded-lg text-[11px]">
              <ShieldAlertIcon className="w-3.5 h-3.5 text-emerald-500" />
              <span>Regra de Criticidade ({activeRecord.gravidade}):</span>
            </span>
            <span className="text-slate-600 dark:text-slate-400 text-[11px]">
              {exigencias.motivo}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isEncerrada ? (
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300/50">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Encerrada (Auditada e Homologada)</span>
              </span>
            ) : (
              <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${
                validacao.podeEncerrar 
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300/50' 
                  : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/50'
              }`}>
                {validacao.podeEncerrar ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Apta a Encerrar</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Próximo Passo: <strong>{validacao.proximaAcao}</strong></span>
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Modal Rápido: Gerar Ordem de Serviço na Manutenção */}
      {osModalAberta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden animate-scaleIn">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-sky-50 dark:bg-sky-950/40">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-sky-600 text-white shadow-sm">
                  <Wrench className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Abrir Ordem de Serviço (Manutenção)
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Vincular desvio da {activeRecord.numRegistro} diretamente à equipe mecânica/elétrica
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOsModalAberta(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1.5"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGerarOs} className="p-5 space-y-4 text-xs">
              {feedbackOs && (
                <div className={`p-3 rounded-xl flex items-center gap-2 ${
                  feedbackOs.tipo === 'sucesso' 
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                }`}>
                  {feedbackOs.tipo === 'sucesso' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{feedbackOs.texto}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Equipamento / Máquina / Local *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Moega 03, Elevador de Canecas 02, Balança..."
                  value={equipamentoOs}
                  onChange={e => setEquipamentoOs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição da Falha Mecânica / Elétrica
                </label>
                <textarea
                  rows={3}
                  value={motivoOs}
                  onChange={e => setMotivoOs(e.target.value)}
                  placeholder="Detalhes para o mecânico/eletricista..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-sky-500 outline-none resize-y"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1 text-[11px] text-slate-500">
                <div>Setor Responsável: <strong className="text-slate-700 dark:text-slate-300">{activeRecord.departamento}</strong></div>
                <div>Prioridade Automática: <strong className="text-slate-700 dark:text-slate-300">{activeRecord.gravidade}</strong></div>
                <div>Solicitante Registrado: <strong className="text-slate-700 dark:text-slate-300">{currentUserName}</strong></div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setOsModalAberta(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isGerandoOs}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center space-x-1.5 shadow-md shadow-sky-600/20 disabled:opacity-50 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{isGerandoOs ? 'Criando O.S...' : 'Confirmar e Abrir O.S.'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal / Ficha de Abertura da Ocorrência Ativa (Etapa 1 do Fluxo) */}
      {isFichaAberturaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full my-6 overflow-hidden animate-scaleIn flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-600/10 via-teal-600/5 to-transparent shrink-0">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      {activeRecord.numRegistro}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ficha de Abertura da Ocorrência
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Dados originais registrados na abertura (Etapa 1 do Fluxo SGQ)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFichaAberturaModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700 dark:text-slate-300">
              {/* Título e Gravidade */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Título do Desvio</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    activeRecord.gravidade === 'Crítica' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                    activeRecord.gravidade === 'Alta' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300' :
                    activeRecord.gravidade === 'Média' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  }`}>
                    Gravidade {activeRecord.gravidade}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  {activeRecord.titulo || activeRecord.descricaoDesvio}
                </h4>
              </div>

              {/* Informações Gerais */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Data Abertura</span>
                  <strong className="text-slate-800 dark:text-slate-200 font-mono">
                    {activeRecord.dataAbertura ? activeRecord.dataAbertura.split('-').reverse().join('/') : '-'}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Emitente</span>
                  <strong className="text-slate-800 dark:text-slate-200 truncate block">
                    {activeRecord.emitente}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Setor Responsável</span>
                  <strong className="text-slate-800 dark:text-slate-200 truncate block">
                    {activeRecord.departamento}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Local Específico</span>
                  <strong className="text-slate-800 dark:text-slate-200 truncate block">
                    {activeRecord.localEspecifico || activeRecord.onde || 'Não especificado'}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Origem da Falha</span>
                  <strong className="text-slate-800 dark:text-slate-200 truncate block">
                    {activeRecord.origem}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <span className="text-[10px] text-slate-400 block font-semibold">Status do Ciclo</span>
                  <strong className="text-slate-800 dark:text-slate-200 truncate block uppercase">
                    {activeRecord.status || 'ABERTA'}
                  </strong>
                </div>
              </div>

              {/* Descrição Detalhada */}
              <div className="space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">
                  Descrição Completa do Desvio:
                </span>
                <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeRecord.descricaoDesvio}
                </p>
              </div>

              {/* Ação Imediata de Contenção */}
              <div className="space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">
                  Ação Imediata de Contenção (Bloqueio):
                </span>
                <p className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 leading-relaxed">
                  {activeRecord.acaoImediataContencao || 'Nenhuma ação de contenção imediata registrada.'}
                </p>
              </div>

              {/* Dados de Máquina ou Lote (se houver) */}
              {(activeRecord.envolveMaquina || activeRecord.lote || activeRecord.quantidade) && (
                <div className="p-3.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/40 space-y-2">
                  <span className="font-bold text-sky-900 dark:text-sky-300 block">
                    Vínculos Específicos da Abertura:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {activeRecord.envolveMaquina && (
                      <div>
                        ⚙️ <strong>Equipamento:</strong> {activeRecord.equipamentoTag} {activeRecord.equipamentoNome ? `(${activeRecord.equipamentoNome})` : ''} - Falha {activeRecord.tipoFalhaMaquina || 'Geral'}
                      </div>
                    )}
                    {(activeRecord.lote || activeRecord.quantidade) && (
                      <div>
                        📦 <strong>Lote / Quantidade:</strong> {activeRecord.lote ? `Lote ${activeRecord.lote}` : ''} {activeRecord.quantidade ? `(Qtd: ${activeRecord.quantidade})` : ''}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Evidências / Anexos */}
              {activeRecord.evidenciasAnexo && isValidEvidenceUrl(activeRecord.evidenciasAnexo) && (
                <div>
                  <span className="font-bold text-slate-900 dark:text-white block mb-1">
                    Anexos / Evidências:
                  </span>
                  <a
                    href={formatEvidenceUrl(activeRecord.evidenciasAnexo)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-300/40"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Visualizar Link de Evidências da Abertura</span>
                  </a>
                </div>
              )}
            </div>

            {/* Rodapé com Ações de Continuidade do Fluxo */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsFichaAberturaModalOpen(false);
                  onOpenDossieModal(activeRecord);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{activeRecord?.tipo === 'OM' || String(activeRecord?.id || '').toUpperCase().startsWith('OM') ? 'Ver Relatório de OM' : 'Ver Relatório de NC'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFichaAberturaModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFichaAberturaModalOpen(false);
                    onNavigateTab('analises');
                  }}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <span>Avançar para Etapa 2: Análise 6M</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

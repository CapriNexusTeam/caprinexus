import React from 'react';
import { 
  NcAc2Record, 
  NcAc2SubTab 
} from '../../../types/ncAc2Types';
import { 
  Printer, 
  Download, 
  FileCheck, 
  AlertCircle, 
  GitBranch, 
  ShieldAlert, 
  ListTodo, 
  CheckCircle2, 
  ArrowLeft,
  Building2,
  Calendar,
  User,
  Tag
} from 'lucide-react';

interface NcAc2ReportPrintTabProps {
  activeRecord: NcAc2Record | null;
  records: NcAc2Record[];
  onSelectRecord: (record: NcAc2Record) => void;
  onSwitchTab: (tab: NcAc2SubTab) => void;
}

export const NcAc2ReportPrintTab: React.FC<NcAc2ReportPrintTabProps> = ({
  activeRecord,
  records,
  onSelectRecord,
  onSwitchTab
}) => {
  const handlePrint = () => {
    window.print();
  };

  if (!activeRecord) {
    return (
      <div className="bg-white/80 dark:bg-slate-900/80 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
          Nenhuma Não Conformidade selecionada
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Selecione uma ocorrência na Lista Mestra ou no Dashboard para visualizar e imprimir o Laudo Técnico Integrado.
        </p>
        <button
          onClick={() => onSwitchTab('master_list')}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-md transition"
        >
          Ir para a Lista Mestra
        </button>
      </div>
    );
  }

  const rec = activeRecord;

  return (
    <div className="space-y-6">
      {/* Action Bar (Hidden on Print) */}
      <div className="print:hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/80 dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onSwitchTab('master_list')}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Dossiê Corporativo Integrado de Qualidade
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pronto para impressão em formato laudo técnico e arquivamento auditável (ISO 9001 / SGQ).
            </p>
          </div>
        </div>

        {/* Change NC Selector & Print Button */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <select
            value={rec.id}
            onChange={(e) => {
              const selected = records.find(r => r.id === e.target.value);
              if (selected) onSelectRecord(selected);
            }}
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-rose-500"
          >
            {records.map(r => (
              <option key={r.id} value={r.id}>
                {r.numRegistro} - {r.descricaoDesvio.slice(0, 30)}...
              </option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 rounded-xl shadow-md shadow-rose-600/20 transition"
          >
            <Printer className="w-4 h-4" />
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {/* PRINTABLE DOSSIER CONTAINER */}
      <div 
        id="ncac2-printable-report"
        className="bg-white text-slate-900 p-8 sm:p-12 rounded-2xl border border-slate-200 shadow-xl max-w-[1200px] mx-auto print:m-0 print:p-0 print:border-none print:shadow-none print:w-full print:max-w-none"
      >
        {/* Document Header */}
        <div className="border-b-2 border-slate-900 pb-5 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-rose-600 text-white rounded-lg flex items-center justify-center font-black text-xl">
                CN
              </div>
              <div>
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  CAPRI_NEXUS
                </h1>
                <p className="text-xs text-slate-600 font-semibold uppercase">
                  Sistema de Gestão da Qualidade e Melhoria Contínua (SGQ)
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold rounded uppercase tracking-wider mb-1">
                Laudo Técnico Oficial
              </span>
              <div className="text-sm font-mono font-bold text-rose-600">
                {rec.numRegistro}
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Metadados do Registro */}
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-rose-600 mb-3 text-slate-800">
            1. Identificação Geral da Ocorrência
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50/50">
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Tipo de Registro:</span>
              <span className="font-bold text-slate-800">{rec.tipo}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Data de Abertura:</span>
              <span className="font-bold text-slate-800">{rec.dataAbertura}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Emitente:</span>
              <span className="font-bold text-slate-800">{rec.emitente}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Departamento:</span>
              <span className="font-bold text-slate-800">{rec.departamento}</span>
            </div>

            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Origem:</span>
              <span className="font-bold text-slate-800">{rec.origem} {rec.origemEmpresa ? `(${rec.origemEmpresa})` : ''}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Classificação de Gravidade:</span>
              <span className={`font-bold ${
                rec.gravidade === 'Crítica' ? 'text-red-600' :
                rec.gravidade === 'Alta' ? 'text-amber-600' : 'text-blue-600'
              }`}>
                {rec.gravidade}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Status Geral:</span>
              <span className="font-bold text-slate-800">{rec.statusGeral}</span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase">Etapa do Fluxo:</span>
              <span className="font-bold text-slate-800 capitalize">{rec.workflowStage.replace('_', ' ')}</span>
            </div>
          </div>
        </div>

        {/* Section 2: Detalhamento do Desvio e Contenção */}
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-rose-600 mb-3 text-slate-800">
            2. Descrição do Desvio e Ação Imediata de Contenção
          </h2>
          <div className="space-y-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50/50">
            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase mb-1">Descrição Detalhada do Desvio:</span>
              <p className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 whitespace-pre-wrap">
                {rec.descricaoDesvio}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <span className="block text-[11px] text-slate-500 font-semibold uppercase">Onde ocorreu (Local):</span>
                <span className="font-semibold text-slate-800">{rec.onde || 'Não especificado'}</span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 font-semibold uppercase">Quando ocorreu:</span>
                <span className="font-semibold text-slate-800">{rec.quando || 'Não especificado'}</span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 font-semibold uppercase">Qtd / Lote Afetado:</span>
                <span className="font-semibold text-slate-800">{rec.quantidadeLoteAfetado || 'Não aplicável'}</span>
              </div>
            </div>

            <div>
              <span className="block text-[11px] text-slate-500 font-semibold uppercase mb-1">Ação Imediata de Bloqueio / Contenção:</span>
              <p className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 whitespace-pre-wrap">
                {rec.acaoImediataContencao || 'Nenhuma contenção preliminar informada.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-200">
              <div>
                <span className="block text-[11px] text-slate-500 font-semibold uppercase">Disposição Técnica Adotada:</span>
                <span className="font-bold text-slate-800">{rec.disposicao || 'Pendente'} {rec.disposicaoOutros ? `(${rec.disposicaoOutros})` : ''}</span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 font-semibold uppercase">Responsável pela Disposição:</span>
                <span className="font-semibold text-slate-800">{rec.disposicaoResponsavel || 'Não assinado'} ({rec.disposicaoData || '-'})</span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Análise de Causa Raiz - Ishikawa 6Ms */}
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-purple-600 mb-3 text-slate-800">
            3. Análise de Causa Raiz — Diagrama de Ishikawa (6Ms)
          </h2>
          
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 mb-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs mb-3">
              {/* Método */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Método:</span>
                {rec.ishikawa?.metodo?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.metodo.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>

              {/* Máquina */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Máquina:</span>
                {rec.ishikawa?.maquina?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.maquina.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>

              {/* Mão de Obra */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Mão de Obra:</span>
                {rec.ishikawa?.maoDeObra?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.maoDeObra.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>

              {/* Material */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Material:</span>
                {rec.ishikawa?.material?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.material.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>

              {/* Medição */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Medição:</span>
                {rec.ishikawa?.medicao?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.medicao.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>

              {/* Meio Ambiente */}
              <div className="bg-white p-2.5 rounded border border-slate-200">
                <span className="font-bold text-purple-700 block mb-1">Meio Ambiente:</span>
                {rec.ishikawa?.meioAmbiente?.length ? (
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                    {rec.ishikawa.meioAmbiente.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                ) : <span className="text-slate-400 italic">Nenhuma causa apontada</span>}
              </div>
            </div>

            {/* Conclusão Causa Raiz */}
            <div className="bg-purple-50 border border-purple-200 rounded p-2.5 text-xs">
              <span className="font-bold text-purple-900 block mb-1 uppercase tracking-wider">
                Causa Raiz Conclusiva Identificada:
              </span>
              <p className="font-medium text-purple-950">
                {rec.ishikawa?.causaRaizConclusiva || 'Análise de causa raiz ainda em andamento.'}
              </p>
            </div>
          </div>
        </div>

        {/* Section 4: Análise de Risco FMEA */}
        {rec.fmea?.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-amber-600 mb-3 text-slate-800">
              4. Matriz de Análise de Risco — FMEA
            </h2>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold uppercase">
                    <th className="py-2 px-3">Modo de Falha</th>
                    <th className="py-2 px-3">Efeito Potencial</th>
                    <th className="py-2 px-3">Causa Potencial</th>
                    <th className="py-2 px-2 text-center">S</th>
                    <th className="py-2 px-2 text-center">O</th>
                    <th className="py-2 px-2 text-center">D</th>
                    <th className="py-2 px-2 text-center font-bold">RPN</th>
                    <th className="py-2 px-3">Ação Recomendada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {rec.fmea.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold">{f.modoFalha}</td>
                      <td className="py-2 px-3">{f.efeitoPotencial}</td>
                      <td className="py-2 px-3">{f.causaPotencial}</td>
                      <td className="py-2 px-2 text-center">{f.severidade}</td>
                      <td className="py-2 px-2 text-center">{f.ocorrencia}</td>
                      <td className="py-2 px-2 text-center">{f.deteccao}</td>
                      <td className={`py-2 px-2 text-center font-bold ${
                        f.rpn >= 150 ? 'text-red-600' : f.rpn >= 100 ? 'text-amber-600' : 'text-emerald-600'
                      }`}>
                        {f.rpn}
                      </td>
                      <td className="py-2 px-3">{f.acaoRecomendada || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Section 5: Plano de Ação 5W2H */}
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-blue-600 mb-3 text-slate-800">
            5. Plano de Ação Corretiva e Preventiva — 5W2H
          </h2>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold uppercase">
                  <th className="py-2 px-3">What (O Quê)</th>
                  <th className="py-2 px-3">Why (Por Quê)</th>
                  <th className="py-2 px-3">Where (Onde)</th>
                  <th className="py-2 px-3">Who (Quem)</th>
                  <th className="py-2 px-3">When (Prazo)</th>
                  <th className="py-2 px-3">How (Como)</th>
                  <th className="py-2 px-3 text-right">How Much (Custo)</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {rec.planos5W2H?.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-4 text-center text-slate-400">
                      Nenhuma ação 5W2H cadastrada para esta Não Conformidade.
                    </td>
                  </tr>
                ) : (
                  rec.planos5W2H.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold">{p.what}</td>
                      <td className="py-2 px-3 text-slate-600">{p.why}</td>
                      <td className="py-2 px-3 text-slate-600">{p.where}</td>
                      <td className="py-2 px-3 font-medium">{p.who}</td>
                      <td className="py-2 px-3 whitespace-nowrap">{p.whenDeadline}</td>
                      <td className="py-2 px-3 text-slate-600">{p.how}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {p.howMuch > 0 ? `R$ ${p.howMuch.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'R$ 0,00'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'Concluído' ? 'bg-emerald-100 text-emerald-800' :
                          p.status === 'Em Andamento' ? 'bg-blue-100 text-blue-800' :
                          p.status === 'Atrasado' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-800'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 6: Validação de Eficácia */}
        <div className="mb-8">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 p-2 border-l-4 border-indigo-600 mb-3 text-slate-800">
            6. Avaliação e Validação Formal de Eficácia
          </h2>
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-500 uppercase mr-2">Resultado da Eficácia:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${
                  rec.eficacia?.status === 'Eficaz' ? 'bg-emerald-100 text-emerald-800' :
                  rec.eficacia?.status === 'Ineficaz' ? 'bg-red-100 text-red-800' :
                  rec.eficacia?.status === 'Em Análise' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800'
                }`}>
                  {rec.eficacia?.status || 'Pendente de Validação'}
                </span>
              </div>
              <div className="text-slate-600">
                <span className="font-semibold">Data da Avaliação:</span> {rec.eficacia?.dataValidacao || '-'} | <span className="font-semibold">Avaliador:</span> {rec.eficacia?.responsavel || '-'}
              </div>
            </div>

            <div>
              <span className="block font-semibold text-slate-500 uppercase mb-1">Parecer Técnico da Validação:</span>
              <p className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800">
                {rec.eficacia?.parecer || 'Aguardando período probatório para verificação da reincidência do desvio.'}
              </p>
            </div>

            {rec.eficacia?.evidencias && (
              <div>
                <span className="block font-semibold text-slate-500 uppercase mb-1">Evidências Objetivas Coletadas:</span>
                <p className="bg-white p-2 rounded border border-slate-200 text-slate-700">
                  {rec.eficacia.evidencias}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Section 7: Formal Signatures Block */}
        <div className="pt-6 border-t-2 border-slate-300">
          <div className="grid grid-cols-3 gap-8 text-center text-xs">
            <div>
              <div className="border-b border-slate-400 pb-1 mb-1 font-semibold text-slate-800">
                {rec.emitente || 'Responsável Abertura'}
              </div>
              <div className="text-[10px] text-slate-500 uppercase">
                Emitente / Abertura da NC
              </div>
            </div>

            <div>
              <div className="border-b border-slate-400 pb-1 mb-1 font-semibold text-slate-800">
                {rec.disposicaoResponsavel || 'Gestor da Área'}
              </div>
              <div className="text-[10px] text-slate-500 uppercase">
                Responsável Técnico / Área
              </div>
            </div>

            <div>
              <div className="border-b border-slate-400 pb-1 mb-1 font-semibold text-slate-800">
                {rec.eficacia?.responsavel || 'Gestão da Qualidade'}
              </div>
              <div className="text-[10px] text-slate-500 uppercase">
                Garantia da Qualidade / SGQ
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

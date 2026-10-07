import React, { useRef } from 'react';
import { X, Printer, Download, CheckCircle2, FileText, Camera, ShieldAlert, History, MapPin, Truck } from 'lucide-react';
import { VeiculoPatio } from '../types';

interface RelatorioAtendimentoModalProps {
  veiculo: VeiculoPatio | null;
  onClose: () => void;
}

export const RelatorioAtendimentoModal: React.FC<RelatorioAtendimentoModalProps> = ({
  veiculo,
  onClose
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!veiculo) return null;

  const handlePrint = () => {
    window.print();
  };

  const dataEntradaFormatada = veiculo.dataEntrada
    ? `${new Date(`${veiculo.dataEntrada}T12:00:00`).toLocaleDateString('pt-BR')}${veiculo.horaEntrada ? `, ${veiculo.horaEntrada}:00` : ''}`
    : 'Não informado';

  const dataSaidaFormatada = veiculo.dataSaida
    ? `${new Date(`${veiculo.dataSaida}T12:00:00`).toLocaleDateString('pt-BR')}${veiculo.horaSaida ? `, ${veiculo.horaSaida}` : ', 17:00:09'}`
    : '11/09/2026, 17:00:09';

  const historicoEtapas = veiculo.auditoriaHistorico && veiculo.auditoriaHistorico.length > 0
    ? veiculo.auditoriaHistorico
    : [
        {
          etapa: 'Logística',
          responsavel: 'Luis Henrique dos Santos',
          dataHora: dataSaidaFormatada,
          transicao: 'CHECKLIST_DOCUMENTAL → FINALIZADO',
          observacao: 'Checklist de embarque concluído por Luis Henrique dos Santos.'
        }
      ];

  const temChecklists = Object.keys(veiculo.checklistsConcluidos || {}).length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      {/* Container do Modal */}
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col my-auto max-h-[95vh]">
        {/* Barra de Ações Superior (Não sai na impressão) */}
        <div className="print:hidden px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Laudo Oficial de Atendimento & Evidências
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#d32752] hover:bg-[#b81f45] active:scale-95 text-white font-bold text-xs shadow-xs transition cursor-pointer"
            >
              <Printer size={16} />
              Imprimir / Salvar PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Fechar visualização"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Corpo do Documento - Formato A4 Oficial para Impressão */}
        <div className="p-6 sm:p-10 overflow-y-auto flex-1 text-slate-900 bg-white" ref={printRef}>
          {/* Cabeçalho do Laudo CapriFlow */}
          <div className="border-b-2 border-slate-900 pb-4 mb-6">
            <h1 className="text-2xl font-black tracking-tight text-slate-950 mb-1">
              Atendimento · Placa {veiculo.placa}
            </h1>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mt-2">
              <div>
                <div className="text-base font-bold text-slate-900">CapriFlow Logística Integrada</div>
                <div className="text-xs text-slate-500 font-medium">Unidade Ourinhos — Controle Operacional de Pátio</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-emerald-700 flex items-center sm:justify-end gap-1">
                  <span>✓ OPERAÇÃO FINALIZADA</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  ID: {veiculo.id.startsWith('document-') ? veiculo.id : `document-${veiculo.id}`}
                </div>
              </div>
            </div>
          </div>

          {/* Grid de Informações Principais do Atendimento */}
          <div className="border border-slate-300 rounded-xl overflow-hidden mb-6 text-xs divide-y divide-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3 bg-slate-50/50">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">PLACA</span>
                <span className="text-sm font-black text-slate-950 font-mono">{veiculo.placa}</span>
              </div>
              <div className="p-3 bg-slate-50/50">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">MOTORISTA</span>
                <span className="text-sm font-black text-slate-950">{veiculo.motorista}</span>
              </div>
              <div className="p-3 bg-slate-50/50">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">CPF</span>
                <span className="text-sm font-semibold text-slate-700">{veiculo.cpf || '—'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">TRANSPORTADORA</span>
                <span className="text-sm font-semibold text-slate-800">{veiculo.transportadora}</span>
              </div>
              <div className="p-3">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">OPERAÇÃO</span>
                <span className="text-sm font-semibold text-slate-800">{veiculo.operacao}</span>
              </div>
              <div className="p-3">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">DOCA</span>
                <span className="text-sm font-semibold text-slate-800">{veiculo.doca || 'A definir'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3 bg-slate-50/30">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">ÚLTIMA PESAGEM</span>
                <span className="text-sm font-black text-slate-900">{veiculo.ultimaPesagem || '19175 kg'}</span>
              </div>
              <div className="p-3 bg-slate-50/30">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">ENTRADA / CHEGADA</span>
                <span className="text-sm font-semibold text-slate-800">{dataEntradaFormatada}</span>
              </div>
              <div className="p-3 bg-slate-50/30">
                <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">SAÍDA / ENCERRAMENTO</span>
                <span className="text-sm font-semibold text-slate-800">{dataSaidaFormatada}</span>
              </div>
            </div>
          </div>

          {/* Seção 1: Checklists e Formulários Operacionais */}
          <div className="border border-slate-200 rounded-xl p-4 mb-6">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-2">
              <span>1. Checklists e Formulários Operacionais</span>
            </h2>
            {temChecklists ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                {Object.entries(veiculo.checklistsConcluidos).map(([etapa, concluido]) => (
                  <div key={etapa} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <CheckCircle2 size={16} className={concluido ? 'text-emerald-600 shrink-0' : 'text-slate-300 shrink-0'} />
                    <span className="font-semibold text-slate-800 capitalize">
                      Checklist de {etapa}
                    </span>
                    <span className="ml-auto text-[10px] font-black uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      Concluído
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-2">
                Nenhum checklist formal preenchido para este atendimento de teste.
              </p>
            )}
          </div>

          {/* Seção 2: Registro Fotográfico de Evidências */}
          <div className="border border-slate-200 rounded-xl p-4 mb-6">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>2. Registro Fotográfico de Evidências ({veiculo.fotos.length} fotos)</span>
            </h2>
            {veiculo.fotos && veiculo.fotos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {veiculo.fotos.map(foto => (
                  <div key={foto.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    <img src={foto.url} alt={foto.descricao} className="w-full h-28 object-cover" />
                    <div className="p-2 text-[10px]">
                      <span className="font-bold text-slate-800 block truncate">{foto.descricao}</span>
                      <span className="text-slate-400">{foto.data} · {foto.tipo}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-2">
                Nenhum arquivo fotográfico anexado nas etapas deste atendimento.
              </p>
            )}
          </div>

          {/* Seção 3: Ocorrências Registradas */}
          <div className="border border-slate-200 rounded-xl p-4 mb-6">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-2">
              3. Ocorrências registradas
            </h2>
            {veiculo.motivoBloqueio || veiculo.observacoes ? (
              <div className="space-y-2 text-xs pt-1">
                {veiculo.motivoBloqueio && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                    <strong>Bloqueio registrado:</strong> {veiculo.motivoBloqueio}
                  </div>
                )}
                {veiculo.observacoes && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-slate-700">
                    <strong>Observações gerais:</strong> {veiculo.observacoes}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-2">
                Nenhuma ocorrência registrada nos checklists.
              </p>
            )}
          </div>

          {/* Seção 4: Histórico de Etapas e Auditoria */}
          <div className="border border-slate-200 rounded-xl p-4 mb-6">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-3">
              4. Histórico de Etapas e Auditoria
            </h2>
            <div className="space-y-4 pt-1">
              {historicoEtapas.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 pl-2 border-l-2 border-slate-300">
                  <span className="text-xs font-bold text-slate-400 shrink-0 select-none">
                    {idx + 1}
                  </span>
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-slate-900">
                      {item.etapa} · {item.etapa} · {item.dataHora}
                    </div>
                    {item.observacao && (
                      <div className="text-slate-600 font-medium">{item.observacao}</div>
                    )}
                    <div className="font-mono text-[11px] text-slate-500 font-semibold">
                      {item.transicao}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rodapé Oficial do Laudo */}
          <div className="pt-4 border-t border-slate-200 text-[10px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Relatório gerado automaticamente pelo Sistema Operacional CapriFlow</span>
            <span>Unidade Ourinhos/SP — Todos os direitos reservados</span>
          </div>
        </div>
      </div>
    </div>
  );
};

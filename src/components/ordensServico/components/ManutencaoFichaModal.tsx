// src/components/ordensServico/components/ManutencaoFichaModal.tsx - Visualização e Impressão da Ficha Oficial F_013 Rev.02
import React from 'react';
import { 
  X, 
  Printer, 
  FileText, 
  Wrench, 
  Calendar, 
  User, 
  DollarSign, 
  Clock, 
  CheckCircle2, 
  ShieldCheck,
  Package
} from 'lucide-react';
import { 
  OrdemServico, 
  OS_DOCUMENT_CODE, 
  OS_DOCUMENT_REV, 
  OS_DOCUMENT_TITLE 
} from '../types';

interface ManutencaoFichaModalProps {
  isOpen: boolean;
  order: OrdemServico | null;
  onClose: () => void;
}

export const ManutencaoFichaModal: React.FC<ManutencaoFichaModalProps> = ({
  isOpen,
  order,
  onClose
}) => {
  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  const isClosed = order.status === 'CONCLUIDA' || order.status === 'Concluído';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[95vh] print:max-h-none print:m-0 print:border-none print:shadow-none print:w-full">
        
        {/* Modal Top Bar (Oculto na impressão) */}
        <div className="relative bg-slate-900 dark:bg-slate-950 px-6 py-4 text-white border-b border-slate-800 flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <FileText size={20} className="text-amber-500" />
            <h2 className="text-sm font-bold text-white">
              Visualização da Ficha Oficial F_013 • {order.numeroOSFormatado || `OS-${String(order.numeroOs).padStart(2, '0')}`}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow transition flex items-center gap-1.5"
            >
              <Printer size={15} />
              Imprimir / Salvar PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        <div className="p-6 sm:p-10 overflow-y-auto flex-1 bg-white text-slate-900 print:p-4 print:overflow-visible">
          
          <div className="border-2 border-slate-900 p-6 sm:p-8 max-w-3xl mx-auto space-y-6 print:border-2 print:p-4 print:max-w-none">
            
            {/* Cabeçalho Oficial Capricornio */}
            <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
              <div>
                <div className="text-xs uppercase tracking-widest font-black text-amber-700">
                  Capricornio COFFEES
                </div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900 mt-0.5">
                  ORDEM DE SERVIÇO DE MANUTENÇÃO
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  {OS_DOCUMENT_TITLE} • Sistema de Gestão Industrial CAPRI NEXUS
                </p>
              </div>

              <div className="text-right">
                <div className="inline-block bg-slate-900 text-white px-4 py-2 text-xl font-mono font-black tracking-wider">
                  {order.numeroOSFormatado || `OS-${String(order.numeroOs).padStart(2, '0')}`}
                </div>
                <div className="text-[10px] font-bold text-slate-500 mt-1 uppercase">
                  Cód: {OS_DOCUMENT_CODE} | {OS_DOCUMENT_REV}
                </div>
              </div>
            </div>

            {/* Status Banner */}
            <div className="grid grid-cols-3 border border-slate-900 text-xs font-bold divide-x divide-slate-900 text-center bg-slate-50">
              <div className="p-2">
                <span className="text-slate-500 font-normal block text-[10px]">STATUS OPERACIONAL:</span>
                <span className={`text-sm ${isClosed ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {order.status.toUpperCase()}
                </span>
              </div>
              <div className="p-2">
                <span className="text-slate-500 font-normal block text-[10px]">TIPO DE MANUTENÇÃO:</span>
                <span className="text-sm text-slate-900">
                  {order.tipoManutencao.toUpperCase()}
                </span>
              </div>
              <div className="p-2">
                <span className="text-slate-500 font-normal block text-[10px]">PRIORIDADE:</span>
                <span className="text-sm text-slate-900">
                  {(order.prioridade || 'Média').toUpperCase()}
                </span>
              </div>
            </div>

            {/* Bloco 1: Solicitação e Abertura */}
            <div className="border border-slate-900">
              <div className="bg-slate-900 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>1. DADOS DA SOLICITAÇÃO (ABERTURA)</span>
                <span className="font-normal text-[11px]">Data: {order.dataAbertura}</span>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="font-bold text-slate-700 block text-[10px] uppercase">Solicitante:</span>
                    <span className="text-sm font-semibold text-slate-900">{order.solicitante}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700 block text-[10px] uppercase">Departamento / Setor:</span>
                    <span className="text-sm font-semibold text-slate-900">{order.departamento}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700 block text-[10px] uppercase">Equipamento / Máquina:</span>
                  <span className="text-sm font-bold text-slate-900">
                    {order.equipamento} {order.ativoTag ? `[TAG: ${order.ativoTag}]` : ''}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700 block text-[10px] uppercase">Descrição da Ocorrência / Sintoma:</span>
                  <p className="text-xs text-slate-800 mt-1 leading-relaxed bg-slate-50 p-2.5 border border-slate-200 rounded min-h-[48px]">
                    {order.descricaoOcorrencia || 'Sem descrição informada.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Bloco 2: Execução Técnica & Fechamento */}
            <div className="border border-slate-900">
              <div className="bg-slate-900 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>2. EXECUÇÃO TÉCNICA E APONTAMENTOS (MANUTENÇÃO)</span>
                <span className="font-normal text-[11px]">Data Fechamento: {order.dataFechamento || 'Em Aberto'}</span>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <span className="font-bold text-slate-700 block text-[10px] uppercase">Técnico Responsável:</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {order.tecnicoResponsavel || order.responsavel || 'Equipe de Manutenção'}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700 block text-[10px] uppercase">Downtime (Parada):</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {order.tempoParadaHoras ? `${order.tempoParadaHoras} horas` : '0h'}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700 block text-[10px] uppercase">Causa Raiz:</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {order.causaRaiz || 'Desgaste Natural'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700 block text-[10px] uppercase">Ações Realizadas / Solução Aplicada:</span>
                  <p className="text-xs text-slate-800 mt-1 leading-relaxed bg-slate-50 p-2.5 border border-slate-200 rounded min-h-[55px]">
                    {order.acoesRealizadas || order.solucaoAplicada || 'Aguardando encerramento técnico pela equipe de manutenção.'}
                  </p>
                </div>

                {/* Peças Utilizadas */}
                {order.pecasUtilizadas && order.pecasUtilizadas.length > 0 && (
                  <div className="pt-2 border-t border-slate-200">
                    <span className="font-bold text-slate-700 block text-[10px] uppercase mb-1">
                      Peças e Insumos Aplicados (Almoxarifado):
                    </span>
                    <table className="w-full text-left text-[11px] border border-slate-300">
                      <thead className="bg-slate-100 border-b border-slate-300">
                        <tr>
                          <th className="p-1.5 font-bold">Código</th>
                          <th className="p-1.5 font-bold">Descrição</th>
                          <th className="p-1.5 text-center font-bold">Qtd</th>
                          <th className="p-1.5 text-right font-bold">Unitário</th>
                          <th className="p-1.5 text-right font-bold">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {order.pecasUtilizadas.map((p, idx) => (
                          <tr key={idx}>
                            <td className="p-1.5 font-mono">{p.codigo}</td>
                            <td className="p-1.5">{p.descricao}</td>
                            <td className="p-1.5 text-center">{p.quantidade} {p.unidade}</td>
                            <td className="p-1.5 text-right">R$ {Number(p.custoUnitario || 0).toFixed(2)}</td>
                            <td className="p-1.5 text-right font-semibold">R$ {Number(p.valorTotal || 0).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Resumo de Custos */}
                <div className="pt-2 border-t border-slate-200 flex justify-end gap-6 text-xs">
                  <div>
                    <span className="text-slate-500">Peças: </span>
                    <span className="font-semibold">R$ {Number(order.custoPecas || 0).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Mão de Obra: </span>
                    <span className="font-semibold">R$ {Number(order.custoMaoDeObra || 0).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Terceiros: </span>
                    <span className="font-semibold">R$ {Number(order.custoTerceiros || 0).toFixed(2)}</span>
                  </div>
                  <div className="border-l border-slate-300 pl-4 font-bold text-sm text-slate-900">
                    Total: R$ {Number(order.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* Bloco 3: Assinaturas e Termo de Entrega */}
            <div className="border border-slate-900 p-4">
              <div className="text-[10px] font-bold uppercase text-slate-500 mb-6 text-center">
                3. TERMO DE VALIDAÇÃO, ENTREGA TÉCNICA E ACEITE OPERACIONAL
              </div>
              <div className="grid grid-cols-2 gap-12 pt-6">
                <div className="text-center border-t border-slate-900 pt-2">
                  <div className="font-bold text-xs">{order.solicitante}</div>
                  <div className="text-[10px] text-slate-500 uppercase">Assinatura do Solicitante / Gestor da Área</div>
                </div>
                <div className="text-center border-t border-slate-900 pt-2">
                  <div className="font-bold text-xs">{order.tecnicoResponsavel || order.responsavel || 'Equipe Técnica'}</div>
                  <div className="text-[10px] text-slate-500 uppercase">Assinatura do Técnico de Manutenção</div>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-950 p-4 px-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end shrink-0 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};

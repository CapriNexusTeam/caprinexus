import React, { useState, useMemo } from 'react';
import { ProductionEntry, WarehouseLogAcao } from '../../types';
import { GlpExchangeRecord } from '../glp/types';
import { 
  X, 
  Send, 
  FileText, 
  Download, 
  Copy, 
  Check, 
  Calendar, 
  Clock, 
  Users, 
  Flame, 
  TrendingUp, 
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  PackageCheck,
  Truck,
  Layers,
  Sparkles
} from 'lucide-react';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData } from '../../services/pdfExportService';
import { 
  calcularTaxasMediasGlp, 
  carregarEquipeDia, 
  calcularEquipeDiaResumo 
} from './utils/glpIntegrationUtils';
import * as XLSX from 'xlsx';

interface WarehouseFechamentoDiarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  onDateChange?: (date: string) => void;
  entries: ProductionEntry[];
  glpRecords?: GlpExchangeRecord[];
  onRegistrarLog?: (acao: WarehouseLogAcao, titulo: string, detalhes?: string) => Promise<void> | void;
}

export const WarehouseFechamentoDiarioModal: React.FC<WarehouseFechamentoDiarioModalProps> = ({
  isOpen,
  onClose,
  selectedDate,
  onDateChange,
  entries,
  glpRecords = [],
  onRegistrarLog
}) => {
  const [dataFechamento, setDataFechamento] = useState<string>(selectedDate);
  const [copied, setCopied] = useState(false);

  // Sincroniza data se mudar externamente
  React.useEffect(() => {
    setDataFechamento(selectedDate);
  }, [selectedDate]);

  // Navegar entre dias
  const handleMudarDia = (diasDelta: number) => {
    try {
      const [y, m, d] = dataFechamento.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      dt.setDate(dt.getDate() + diasDelta);
      const ano = dt.getFullYear();
      const mes = String(dt.getMonth() + 1).padStart(2, '0');
      const dia = String(dt.getDate()).padStart(2, '0');
      const novaData = `${ano}-${mes}-${dia}`;
      setDataFechamento(novaData);
      if (onDateChange) onDateChange(novaData);
    } catch {}
  };

  // Filtra apontamentos do dia selecionado
  const apontamentosDia = useMemo(() => {
    return entries.filter(e => e.data === dataFechamento);
  }, [entries, dataFechamento]);

  // Formatação de data em português
  const dataFmt = useMemo(() => {
    if (!dataFechamento) return { curta: '-', extenso: '-' };
    const [y, m, d] = dataFechamento.split('-');
    const diasSemana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const dt = new Date(Number(y), Number(m) - 1, Number(d));
    const diaNome = diasSemana[dt.getDay()] || '';
    return {
      curta: `${d}/${m}/${y}`,
      extenso: `${d}/${m}/${y} (${diaNome})`
    };
  }, [dataFechamento]);

  // Consolidação analítica dos dados do dia
  const resumo = useMemo(() => {
    let sacasRecebimento = 0;
    let sacasRebeneficio = 0;
    let sacasExpedicao = 0;
    let sacasEmbalagem = 0;
    let totalMinutosProducao = 0;
    let totalMinutosParada = 0;
    let hhTotalApontado = 0;
    let minutosEmpilhadeiraTotal = 0;
    let custoGlpTotal = 0;

    const paradasList: { motivo: string; tempo: string; atividade: string; detalhes?: string }[] = [];

    apontamentosDia.forEach(item => {
      const scs = Number(item.qtddSacas) || 0;
      if (item.setor === 'RECEBIMENTO') sacasRecebimento += scs;
      else if (item.setor === 'REBENEFÍCIO') sacasRebeneficio += scs;
      else if (item.setor === 'EXPEDIÇÃO') sacasExpedicao += scs;
      else if (item.setor === 'EMBALAGEM') sacasEmbalagem += scs;

      // Horas produção
      if (item.horasProducao && item.horasProducao.includes(':')) {
        const [h, m] = item.horasProducao.split(':').map(Number);
        const mins = (h || 0) * 60 + (m || 0);
        totalMinutosProducao += mins;
        const colab = Number(item.numColab) || 1;
        hhTotalApontado += (mins / 60) * colab;
      }

      // Horas parada
      if (item.horasSemProducao && item.horasSemProducao.includes(':') && item.horasSemProducao !== '00:00') {
        const [h, m] = item.horasSemProducao.split(':').map(Number);
        const mins = (h || 0) * 60 + (m || 0);
        totalMinutosParada += mins;
        if (item.motivoParada) {
          paradasList.push({
            motivo: item.motivoParada,
            tempo: item.horasSemProducao,
            atividade: item.atividade,
            detalhes: item.detalhes
          });
        }
      }

      // Empilhadeira & GLP
      if (item.empilhadeiraHoras && item.empilhadeiraHoras.includes(':')) {
        const [h, m] = item.empilhadeiraHoras.split(':').map(Number);
        minutosEmpilhadeiraTotal += (h || 0) * 60 + (m || 0);
      }
      if (item.custoGlpEstimado) {
        custoGlpTotal += Number(item.custoGlpEstimado) || 0;
      }
    });

    const formatarHorasMins = (totalMins: number) => {
      const h = Math.floor(totalMins / 60);
      const m = Math.round(totalMins % 60);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };

    // Equipe disponível cadastrada do dia
    const equipeConfig = carregarEquipeDia(dataFechamento);

    const totalSacasGeral = sacasRecebimento + sacasRebeneficio + sacasExpedicao + sacasEmbalagem;
    const produtividadeGeralHH = hhTotalApontado > 0 ? (totalSacasGeral / hhTotalApontado) : 0;

    return {
      totalApontamentos: apontamentosDia.length,
      sacasRecebimento,
      sacasRebeneficio,
      sacasExpedicao,
      sacasEmbalagem,
      totalSacasGeral,
      tempoProducaoFmt: formatarHorasMins(totalMinutosProducao),
      tempoParadaFmt: formatarHorasMins(totalMinutosParada),
      hhTotalApontado: Number(hhTotalApontado.toFixed(1)),
      colaboradoresPresentes: equipeConfig.colaboradoresDisponiveis || (apontamentosDia.length > 0 ? Math.max(...apontamentosDia.map(a => Number(a.numColab) || 1)) : 0),
      produtividadeGeralHH: Number(produtividadeGeralHH.toFixed(1)),
      horasEmpilhadeiraFmt: formatarHorasMins(minutosEmpilhadeiraTotal),
      custoGlpTotal: Number(custoGlpTotal.toFixed(2)),
      paradasList
    };
  }, [apontamentosDia, dataFechamento]);

  // Texto formatado para cópia do WhatsApp
  const mensagemWhatsApp = useMemo(() => {
    let msg = `📋 *CAPRI NEXUS — BOLETIM DE FECHAMENTO OPERACIONAL*\n`;
    msg += `📅 *Data:* ${dataFmt.extenso}\n`;
    msg += `🏢 *Unidade:* Armazém Geral & Rebenefício de Café\n\n`;

    msg += `📦 *VOLUMES POR SETOR:*\n`;
    msg += `• *Recebimento:* ${resumo.sacasRecebimento.toLocaleString('pt-BR')} scs\n`;
    msg += `• *Rebenefício:* ${resumo.sacasRebeneficio.toLocaleString('pt-BR')} scs\n`;
    msg += `• *Expedição:* ${resumo.sacasExpedicao.toLocaleString('pt-BR')} scs\n`;
    msg += `• *Embalagem:* ${resumo.sacasEmbalagem.toLocaleString('pt-BR')} scs\n`;
    msg += `_Total Movimentado no Dia: ${resumo.totalSacasGeral.toLocaleString('pt-BR')} scs_\n\n`;

    msg += `⏱️ *PRODUTIVIDADE & JORNADA:*\n`;
    msg += `• *Horas em Produção:* ${resumo.tempoProducaoFmt} h\n`;
    msg += `• *Horas de Parada:* ${resumo.tempoParadaFmt} h\n`;
    msg += `• *Equipe Presente:* ${resumo.colaboradoresPresentes} colaboradores\n`;
    msg += `• *Horas-Homem (H.H):* ${resumo.hhTotalApontado} H.H\n`;
    msg += `• *Produtividade Média:* ${resumo.produtividadeGeralHH} scs/H.H\n\n`;

    if (resumo.horasEmpilhadeiraFmt !== '00:00' || resumo.custoGlpTotal > 0) {
      msg += `🚜 *EQUIPAMENTOS & GLP:*\n`;
      msg += `• *Empilhadeiras:* ${resumo.horasEmpilhadeiraFmt} h apontadas\n`;
      if (resumo.custoGlpTotal > 0) {
        msg += `• *Custo Est. GLP:* R$ ${resumo.custoGlpTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
      }
      msg += `\n`;
    }

    msg += `⚠️ *PARADAS & OCORRÊNCIAS:*\n`;
    if (resumo.paradasList.length > 0) {
      resumo.paradasList.slice(0, 5).forEach(p => {
        msg += `• [${p.tempo}] *${p.motivo}* (${p.atividade})\n`;
      });
      if (resumo.paradasList.length > 5) {
        msg += `_... e mais ${resumo.paradasList.length - 5} parada(s)_\n`;
      }
    } else {
      msg += `• Nenhuma parada não programada registrada no período.\n`;
    }

    const agora = new Date();
    const horaAgora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
    msg += `\n---\n_Emitido via CAPRI NEXUS em ${dataFmt.curta} às ${horaAgora}_`;

    return msg;
  }, [dataFmt, resumo]);

  const handleCopiarWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(mensagemWhatsApp);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);

      if (onRegistrarLog) {
        onRegistrarLog('FECHAMENTO', `Resumo do dia ${dataFmt.curta} copiado para envio via WhatsApp`, `Total: ${resumo.totalSacasGeral} sacas movimentadas`);
      }
    } catch (err) {
      console.warn('Erro ao copiar para clipboard:', err);
    }
  };

  const handleBaixarPDF = () => {
    try {
      const data = prepareBoletimDiarioData(entries, dataFechamento);
      exportBoletimDiarioPDF(data);

      if (onRegistrarLog) {
        onRegistrarLog('EXPORTACAO', `Boletim Diário em PDF gerado para o dia ${dataFmt.curta}`, `Setores: ${data.sectorCards?.length || 0}`);
      }
    } catch (err) {
      console.error('Erro ao gerar PDF do Boletim:', err);
    }
  };

  const handleExportarExcel = () => {
    try {
      const rows = apontamentosDia.map((item, idx) => ({
        'Nº': idx + 1,
        'Data': item.data,
        'Setor': item.setor,
        'Atividade': item.atividade,
        'Sacas': Number(item.qtddSacas) || 0,
        'Nº Guia': item.numGuia || '-',
        'Horas Produção': item.horasProducao || '00:00',
        'Horas Parada': item.horasSemProducao || '00:00',
        'Motivo Parada': item.motivoParada || '-',
        'Nº Colaboradores': item.numColab || 1,
        'Empilhadeira': item.empilhadeiraNome || item.empilhadeiraTag || '-',
        'Horas Empilhadeira': item.empilhadeiraHoras || '-',
        'Custo GLP Est. (R$)': item.custoGlpEstimado ? Number(item.custoGlpEstimado) : 0,
        'Detalhes / Obs': item.detalhes || '-'
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);

      ws['!cols'] = [
        { wch: 6 },
        { wch: 12 },
        { wch: 16 },
        { wch: 28 },
        { wch: 12 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 20 },
        { wch: 14 },
        { wch: 22 },
        { wch: 16 },
        { wch: 16 },
        { wch: 35 },
      ];

      XLSX.utils.book_append_sheet(wb, ws, `Fechamento_${dataFechamento}`);
      XLSX.writeFile(wb, `CAPRI_NEXUS_Fechamento_${dataFechamento}.xlsx`);

      if (onRegistrarLog) {
        onRegistrarLog('EXPORTACAO', `Planilha Excel exportada para o fechamento de ${dataFmt.curta}`, `${rows.length} registros exportados`);
      }
    } catch (err) {
      console.error('Erro ao exportar Excel:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      style={{ zIndex: 999995 }}
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* CABEÇALHO DO MODAL */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <PackageCheck size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black uppercase tracking-tight">
                  Fechamento Diário Executivo
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  1 Clique
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Consolidação operacional do dia com compartilhamento instantâneo para WhatsApp, PDF e Excel.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title="Fechar Modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* BARRA DE NAVEGAÇÃO DE DATA */}
        <div className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleMudarDia(-1)}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title="Dia Anterior"
            >
              <ChevronLeft size={16} />
            </button>
            
            <div className="flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl">
              <Calendar size={15} className="text-emerald-600 dark:text-emerald-400" />
              <input 
                type="date"
                value={dataFechamento}
                onChange={(e) => {
                  setDataFechamento(e.target.value);
                  if (onDateChange) onDateChange(e.target.value);
                }}
                className="text-xs font-black bg-transparent text-slate-900 dark:text-white outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => handleMudarDia(1)}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title="Próximo Dia"
            >
              <ChevronRight size={16} />
            </button>

            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 ml-2 hidden sm:inline">
              {dataFmt.extenso}
            </span>
          </div>

          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
            <strong className="text-slate-900 dark:text-white font-mono">{apontamentosDia.length}</strong> apontamento(s) no dia
          </div>
        </div>

        {/* CONTEÚDO COM ROLAGEM */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* CARDS DE RESUMO OPERACIONAL DO DIA */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            
            {/* Recebimento */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Recebimento
              </span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {resumo.sacasRecebimento.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] font-bold text-slate-400">scs</span>
              </div>
            </div>

            {/* Rebenefício */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Rebenefício
              </span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
                  {resumo.sacasRebeneficio.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] font-bold text-slate-400">scs</span>
              </div>
            </div>

            {/* Expedição */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Expedição
              </span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
                  {resumo.sacasExpedicao.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] font-bold text-slate-400">scs</span>
              </div>
            </div>

            {/* Embalagem */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Embalagem
              </span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-black font-mono text-purple-600 dark:text-purple-400">
                  {resumo.sacasEmbalagem.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] font-bold text-slate-400">scs</span>
              </div>
            </div>

          </div>

          {/* RÉGUA DE TEMPO & PRODUTIVIDADE */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/70">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Tempo Produção
              </span>
              <span className="text-base font-black font-mono text-slate-800 dark:text-slate-100">
                {resumo.tempoProducaoFmt} h
              </span>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Tempo Parado
              </span>
              <span className={`text-base font-black font-mono ${resumo.tempoParadaFmt !== '00:00' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
                {resumo.tempoParadaFmt} h
              </span>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Equipe Presente
              </span>
              <span className="text-base font-black font-mono text-slate-800 dark:text-slate-100">
                {resumo.colaboradoresPresentes} colab. ({resumo.hhTotalApontado} H.H)
              </span>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Produtividade Média
              </span>
              <span className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                {resumo.produtividadeGeralHH} scs/H.H
              </span>
            </div>
          </div>

          {/* CAIXA DE PRÉ-VISUALIZAÇÃO DO WHATSAPP */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Send size={14} className="text-emerald-600" />
                <span>Prévia do Resumo Formatado (WhatsApp)</span>
              </label>

              <button
                type="button"
                onClick={handleCopiarWhatsApp}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 ${
                  copied 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copiado com Sucesso!' : 'Copiar para WhatsApp'}</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-950/10 dark:bg-emerald-950/30 border border-emerald-500/30 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed shadow-inner max-h-60 overflow-y-auto">
              {mensagemWhatsApp}
            </div>
          </div>

          {/* OCORRÊNCIAS / MOTIVOS DE PARADA */}
          {resumo.paradasList.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-amber-500" />
                <span>Paradas e Justificativas Registradas no Dia ({resumo.paradasList.length})</span>
              </h4>
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {resumo.paradasList.map((p, idx) => (
                  <div key={idx} className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{p.motivo}</span>
                        <span className="text-[10px] text-slate-500">({p.atividade})</span>
                      </div>
                      {p.detalhes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{p.detalhes}</p>
                      )}
                    </div>
                    <span className="font-mono font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md self-start sm:self-auto shrink-0">
                      {p.tempo}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* RODAPÉ COM AÇÕES */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {/* Botão Baixar Boletim em PDF */}
            <button
              type="button"
              onClick={handleBaixarPDF}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              title="Gerar Boletim Diário em PDF A4"
            >
              <FileText size={15} />
              <span>Baixar Boletim (PDF)</span>
            </button>

            {/* Botão Exportar Excel */}
            <button
              type="button"
              onClick={handleExportarExcel}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              title="Exportar Planilha Excel dos apontamentos do dia"
            >
              <Download size={15} />
              <span>Exportar Excel (.xlsx)</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopiarWhatsApp}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
            >
              <Send size={15} />
              <span>Copiar WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

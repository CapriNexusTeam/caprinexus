// src/components/almoxarifado/components/AlmoxarifadoPedidoCompraModal.tsx
// Central de Sugestão de Reposição e Geração de Pedido de Compra / Cotação (1-Click em PDF/Excel/WhatsApp)

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  ShoppingCart, 
  FileText, 
  Download, 
  Copy, 
  Check, 
  Share2, 
  Building2, 
  AlertTriangle, 
  DollarSign, 
  Package, 
  Sparkles,
  ExternalLink,
  Sliders,
  CheckSquare,
  Square
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { AlmoxarifadoItem } from '../../../types/almoxarifadoTypes';
import { useNotify } from '../../../context/NotificationContext';

interface AlmoxarifadoPedidoCompraModalProps {
  isOpen: boolean;
  onClose: () => void;
  itens: AlmoxarifadoItem[];
  itensPreSelecionados?: AlmoxarifadoItem[];
}

interface ItemPedidoState {
  item: AlmoxarifadoItem;
  quantidadeSugerida: number;
  selecionado: boolean;
}

export const AlmoxarifadoPedidoCompraModal: React.FC<AlmoxarifadoPedidoCompraModalProps> = ({
  isOpen,
  onClose,
  itens,
  itensPreSelecionados
}) => {
  const { notify } = useNotify();
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState<string>('TODOS');
  const [filtroNivel, setFiltroNivel] = useState<'TODOS' | 'ZERADO' | 'MINIMO' | 'BAIXO'>('TODOS');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Filtra itens com necessidade de reposição (zerados, no mínimo ou estoque baixo)
  // Se veio uma seleção específica da tabela de estoque, utiliza ela como base primária
  const itensCriticos = useMemo(() => {
    if (itensPreSelecionados && itensPreSelecionados.length > 0) {
      return itensPreSelecionados;
    }
    return (itens || []).filter(it => {
      const qtd = it.quantidade ?? it.estoqueAtual ?? 0;
      const min = it.estoqueMinimo || 0;
      return qtd <= 0 || qtd <= min || qtd <= (min * 1.25);
    });
  }, [itens, itensPreSelecionados]);

  // Fornecedores únicos presentes nos itens críticos
  const fornecedoresLista = useMemo(() => {
    const set = new Set<string>();
    itensCriticos.forEach(it => {
      const f = it.fornecedorPadrao || it.fornecedor || 'Fornecedor Não Definido';
      set.add(f);
    });
    return Array.from(set).sort();
  }, [itensCriticos]);

  // Estado das quantidades a comprar inicializado por item
  const [pedidoMap, setPedidoMap] = useState<Record<string, { qtd: number; selected: boolean }>>({});

  // Atualiza mapa quando abrir ou alterar lista de itens
  React.useEffect(() => {
    if (isOpen) {
      const initial: Record<string, { qtd: number; selected: boolean }> = {};
      itensCriticos.forEach(it => {
        const qtdAtual = it.quantidade ?? it.estoqueAtual ?? 0;
        const min = it.estoqueMinimo || 0;
        const max = it.estoqueMaximo || 0;
        // Sugestão padrão: se tem estoque máximo, completa até o máximo. Se não, mínimo * 2 ou pelo menos 5
        const sugerido = Math.max(1, (max > 0 ? max : (min * 2 || 10)) - qtdAtual);
        initial[it.id || it.codigo] = {
          qtd: sugerido,
          selected: true
        };
      });
      setPedidoMap(initial);
      setFornecedorSelecionado('TODOS');
      setCopiedWhatsApp(false);
    }
  }, [isOpen, itensCriticos]);

  const handleQtdChange = (idOrCode: string, novaQtd: number) => {
    setPedidoMap(prev => ({
      ...prev,
      [idOrCode]: {
        ...prev[idOrCode],
        qtd: Math.max(1, novaQtd)
      }
    }));
  };

  const handleToggleSelect = (idOrCode: string) => {
    setPedidoMap(prev => ({
      ...prev,
      [idOrCode]: {
        ...prev[idOrCode],
        selected: !prev[idOrCode]?.selected
      }
    }));
  };

  // Itens filtrados pelo fornecedor selecionado e nível de criticidade
  const itensParaExibicao = useMemo(() => {
    return itensCriticos.filter(it => {
      if (fornecedorSelecionado !== 'TODOS') {
        const f = it.fornecedorPadrao || it.fornecedor || 'Fornecedor Não Definido';
        if (f !== fornecedorSelecionado) return false;
      }

      const qtd = it.quantidade ?? it.estoqueAtual ?? 0;
      const min = it.estoqueMinimo || 0;
      if (filtroNivel === 'ZERADO') return qtd <= 0;
      if (filtroNivel === 'MINIMO') return qtd > 0 && qtd <= min;
      if (filtroNivel === 'BAIXO') return qtd > min && qtd <= (min * 1.25);
      return true;
    });
  }, [itensCriticos, fornecedorSelecionado, filtroNivel]);

  // Estatísticas calculadas em tempo real
  const stats = useMemo(() => {
    let totalItens = 0;
    let totalPecas = 0;
    let valorEstimadoTotal = 0;

    itensParaExibicao.forEach(it => {
      const key = it.id || it.codigo;
      const state = pedidoMap[key];
      if (state && state.selected) {
        totalItens++;
        totalPecas += state.qtd;
        const preco = Number(it.custoUnitario || it.custoMedio || it.precoMedio || 0);
        valorEstimadoTotal += (state.qtd * preco);
      }
    });

    return { totalItens, totalPecas, valorEstimadoTotal };
  }, [itensParaExibicao, pedidoMap]);

  // 1. Exportação Oficial de COTAÇÃO DE PREÇOS PARA FORNECEDORES (PDF Paisagem Limpo)
  const handleExportCotacaoFornecedorPDF = () => {
    try {
      setIsExportingPdf(true);
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const now = new Date();
      const dataStr = now.toLocaleDateString('pt-BR');
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      // Cabeçalho Oficial Corporativo
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 297, 24, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('CAPRICORNIO • SOLICITAÇÃO FORMAL DE COTAÇÃO DE PREÇOS / ORÇAMENTO', 14, 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text(`Sistema TALOS CMMS & Almoxarifado Industrial • Emitido em ${dataStr} às ${horaStr} • Documento Oficial de Aquisição`, 14, 17);

      // Caixa de Informações do Fornecedor e Instruções
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 28, 269, 18, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('EMPRESA FORNECEDORA:', 18, 34);
      doc.setFont('helvetica', 'normal');
      doc.text(fornecedorSelecionado === 'TODOS' ? 'Aos Cuidados do Departamento Comercial / Vendas' : fornecedorSelecionado, 60, 34);

      doc.setFont('helvetica', 'bold');
      doc.text('TOTAL DE ITENS COTADOS:', 18, 41);
      doc.setFont('helvetica', 'normal');
      doc.text(`${stats.totalItens} itens selecionados (${stats.totalPecas} unidades)`, 60, 41);

      doc.setFont('helvetica', 'bold');
      doc.text('INSTRUÇÃO AO FORNECEDOR:', 140, 34);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(225, 29, 72); // rose-600
      doc.text('Favor preencher Marca/Modelo, Prazo de Entrega, Preço Unitário e Condições de Pagamento.', 140, 40);

      // Linhas da Tabela
      const selectedItens = itensParaExibicao.filter(it => pedidoMap[it.id || it.codigo]?.selected);
      const rows = selectedItens.map((it, idx) => {
        const key = it.id || it.codigo;
        const qtdSugerida = pedidoMap[key]?.qtd || 1;
        return [
          (idx + 1).toString(),
          it.codigo || '-',
          it.descricao,
          it.categoria || 'Geral',
          it.unidade || 'UN',
          `${qtdSugerida} ${it.unidade || 'UN'}`,
          '', // Marca / Modelo Ofertado (em branco para o fornecedor preencher)
          '', // Prazo de Entrega em dias (em branco)
          '', // Preço Unitário R$ (em branco)
          ''  // Total R$ (em branco)
        ];
      });

      autoTable(doc, {
        startY: 50,
        head: [[
          'Item',
          'Código',
          'Descrição da Peça / Especificações Técnicas',
          'Aplicação / Categoria',
          'Unid.',
          'Qtd. Solicitada',
          'Marca / Modelo Ofertado',
          'Prazo (Dias)',
          'Preço Unit. (R$)',
          'Total Ofertado (R$)'
        ]],
        body: rows,
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10, fontStyle: 'bold' },
          1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
          2: { cellWidth: 70 },
          3: { cellWidth: 28 },
          4: { halign: 'center', cellWidth: 12 },
          5: { halign: 'center', cellWidth: 22, fontStyle: 'bold', textColor: [180, 83, 9] },
          6: { halign: 'center', cellWidth: 38 },
          7: { halign: 'center', cellWidth: 18 },
          8: { halign: 'right', cellWidth: 23 },
          9: { halign: 'right', cellWidth: 24 }
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        theme: 'grid'
      });

      // Bloco de Proposta Comercial a Preencher
      const finalY = (doc as any).lastAutoTable.finalY || 140;
      if (finalY + 36 < 195) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(14, finalY + 4, 269, 28, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text('DADOS DA PROPOSTA COMERCIAL (PREENCHIMENTO PELO FORNECEDOR):', 18, finalY + 9);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text('Razão Social / CNPJ: ____________________________________________________  Vendedor / Contato: ___________________________', 18, finalY + 15);
        doc.text('Condição de Pagamento: [  ] 28 DDL    [  ] 30 DDL    [  ] À Vista    [  ] Outra: ___________    Validade da Proposta: _____ dias', 18, finalY + 21);
        doc.text('Tipo de Frete: [  ] CIF (Incluso no valor)    [  ] FOB (Por conta do cliente)          Assinatura e Carimbo: ___________________________', 18, finalY + 27);
      }

      // Rodapé em todas as páginas
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `TALOS Enterprise • Solicitação de Cotação para Fornecedores • Página ${i} de ${pageCount}`,
          14,
          202
        );
      }

      const nomeArquivo = `cotacao_precos_${fornecedorSelecionado.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}_${now.toISOString().split('T')[0]}.pdf`;
      doc.save(nomeArquivo);
      notify.success({
        title: 'Cotação Gerada com Sucesso',
        message: `O arquivo PDF para envio aos fornecedores foi gerado como "${nomeArquivo}".`
      });
    } catch (err: any) {
      console.error('Erro ao gerar PDF de cotação:', err);
      notify.error({
        title: 'Erro na Exportação',
        message: err?.message || 'Falha ao gerar PDF de cotação para fornecedor.'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  // 2. Exportação de Pedido de Compra Interno (PDF Retrato com Custos e Saldos)
  const handleExportPDF = () => {
    try {
      setIsExportingPdf(true);
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const now = new Date();
      const dataStr = now.toLocaleDateString('pt-BR');
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      // Cabeçalho da Empresa
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 28, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('TALOS CMMS E EAM • CAPRICORNIO', 14, 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(226, 232, 240);
      doc.text(`SOLICITAÇÃO INTERNA DE COMPRA / REPOSIÇÃO • ${dataStr} às ${horaStr}`, 14, 19);

      // Caixa de Informações do Fornecedor e Pedido
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 34, 182, 20, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('FORNECEDOR DESTINO:', 18, 41);
      doc.setFont('helvetica', 'normal');
      doc.text(fornecedorSelecionado === 'TODOS' ? 'Todos os Fornecedores (Consolidado)' : fornecedorSelecionado, 65, 41);

      doc.setFont('helvetica', 'bold');
      doc.text('TOTAL DE ITENS:', 18, 48);
      doc.setFont('helvetica', 'normal');
      doc.text(`${stats.totalItens} itens selecionados (${stats.totalPecas} unidades no total)`, 65, 48);

      doc.setFont('helvetica', 'bold');
      doc.text('VALOR ESTIMADO:', 130, 48);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(225, 29, 72); // rose-600
      doc.text(`R$ ${stats.valorEstimadoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 165, 48);

      // Tabela de Itens
      const rows = itensParaExibicao
        .filter(it => pedidoMap[it.id || it.codigo]?.selected)
        .map(it => {
          const key = it.id || it.codigo;
          const qtdSugerida = pedidoMap[key]?.qtd || 1;
          const custoUnit = Number(it.custoUnitario || it.custoMedio || 0);
          const subtotal = qtdSugerida * custoUnit;
          const saldoAtual = it.quantidade ?? it.estoqueAtual ?? 0;

          return [
            it.codigo,
            it.descricao,
            it.categoria || 'Geral',
            it.localizacao || 'Almox.',
            `${saldoAtual} ${it.unidade || 'UN'}`,
            it.estoqueMinimo || 0,
            `${qtdSugerida} ${it.unidade || 'UN'}`,
            `R$ ${custoUnit.toFixed(2)}`,
            `R$ ${subtotal.toFixed(2)}`
          ];
        });

      autoTable(doc, {
        startY: 58,
        head: [['Código', 'Descrição da Peça', 'Categoria', 'Local', 'Saldo', 'Mín', 'Qtd Comprar', 'Preço Unit.', 'Total Prev.']],
        body: rows,
        headStyles: {
          fillColor: [225, 29, 72], // rose-600
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          0: { fontStyle: 'bold', halign: 'center', cellWidth: 20 },
          1: { cellWidth: 45 },
          2: { cellWidth: 22 },
          3: { cellWidth: 20 },
          4: { halign: 'center', cellWidth: 16 },
          5: { halign: 'center', cellWidth: 12 },
          6: { fontStyle: 'bold', halign: 'center', cellWidth: 18, textColor: [225, 29, 72] },
          7: { halign: 'right', cellWidth: 18 },
          8: { fontStyle: 'bold', halign: 'right', cellWidth: 20 }
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        theme: 'grid'
      });

      // Rodapé
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Documento gerado automaticamente pelo Sistema TALOS • Página ${i} de ${pageCount}`,
          14,
          290
        );
      }

      const nomeArquivo = `pedido_interno_${fornecedorSelecionado.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}_${now.toISOString().split('T')[0]}.pdf`;
      doc.save(nomeArquivo);
      notify.success({
        title: 'PDF Interno Gerado com Sucesso',
        message: `O pedido foi exportado como "${nomeArquivo}".`
      });
    } catch (err: any) {
      console.error('Erro ao gerar PDF interno:', err);
      notify.error({
        title: 'Erro na Exportação',
        message: err?.message || 'Falha ao gerar relatório PDF interno.'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  // 2. Exportação em Planilha Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const rows = itensParaExibicao
        .filter(it => pedidoMap[it.id || it.codigo]?.selected)
        .map(it => {
          const key = it.id || it.codigo;
          const qtdSugerida = pedidoMap[key]?.qtd || 1;
          const custoUnit = Number(it.custoUnitario || it.custoMedio || 0);
          const saldoAtual = it.quantidade ?? it.estoqueAtual ?? 0;
          return {
            'Código': it.codigo,
            'Descrição do Item': it.descricao,
            'Categoria': it.categoria,
            'Unidade': it.unidade || 'UN',
            'Localização': it.localizacao || '',
            'Fornecedor Padrão': it.fornecedorPadrao || it.fornecedor || 'Não Definido',
            'Saldo Atual': saldoAtual,
            'Estoque Mínimo': it.estoqueMinimo || 0,
            'Estoque Máximo': it.estoqueMaximo || '',
            'Qtd Sugerida Compra': qtdSugerida,
            'Custo Unitário Estimado (R$)': custoUnit,
            'Valor Total Previsto (R$)': qtdSugerida * custoUnit,
            'Certificado Aprovação (CA)': it.caNumero || ''
          };
        });

      if (rows.length === 0) {
        notify.warning({
          title: 'Nenhum Item Selecionado',
          message: 'Marque ao menos uma peça para exportar para o Excel.'
        });
        return;
      }

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Pedido de Compra');
      const nomeArquivo = `pedido_compra_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, nomeArquivo);

      notify.success({
        title: 'Excel Gerado',
        message: `Planilha exportada com sucesso como "${nomeArquivo}".`
      });
    } catch (err: any) {
      notify.error({
        title: 'Erro ao Gerar Excel',
        message: err?.message || 'Falha ao processar arquivo XLSX.'
      });
    }
  };

  // 3. Formatação e Cópia para WhatsApp
  const generateWhatsAppMessage = () => {
    const itensSelecionados = itensParaExibicao.filter(it => pedidoMap[it.id || it.codigo]?.selected);
    if (itensSelecionados.length === 0) return '';

    const dataHoje = new Date().toLocaleDateString('pt-BR');
    let msg = `*SOLICITAÇÃO DE COTAÇÃO / COMPRA - TALOS ALMOXARIFADO*\n`;
    msg += `*Fornecedor:* ${fornecedorSelecionado === 'TODOS' ? 'Geral' : fornecedorSelecionado}\n`;
    msg += `*Data:* ${dataHoje}\n`;
    msg += `--------------------------------------------------\n`;
    msg += `Olá, favor nos enviar cotação de preço e prazo de entrega para os itens abaixo:\n\n`;

    itensSelecionados.forEach(it => {
      const key = it.id || it.codigo;
      const qtd = pedidoMap[key]?.qtd || 1;
      const saldo = it.quantidade ?? it.estoqueAtual ?? 0;
      msg += `• *[${it.codigo}]* ${it.descricao}\n`;
      msg += `   ↳ *Quantidade:* ${qtd} ${it.unidade || 'UN'} (Estoque Atual: ${saldo} ${it.unidade || 'UN'})\n`;
    });

    msg += `\n--------------------------------------------------\n`;
    msg += `*Total de Itens:* ${itensSelecionados.length} itens solicitados\n`;
    msg += `*Empresa:* Capricornio • Talos CMMS/EAM`;

    return msg;
  };

  const handleCopyWhatsApp = async () => {
    const msg = generateWhatsAppMessage();
    if (!msg) {
      notify.warning({ title: 'Atenção', message: 'Selecione ao menos um item para copiar.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedWhatsApp(true);
      notify.success({
        title: 'Mensagem Copiada!',
        message: 'O texto formatado do pedido de cotação foi copiado para a área de transferência.'
      });
      setTimeout(() => setCopiedWhatsApp(false), 2500);
    } catch (_) {}
  };

  const handleOpenWhatsAppWeb = () => {
    const msg = generateWhatsAppMessage();
    if (!msg) return;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Cabeçalho */}
        <div className="px-6 py-4.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-xs">
              <ShoppingCart size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Central de Sugestão de Reposição & Pedido de Compra
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  {itensCriticos.length} Necessitam Reposição
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geração ágil de cotação e compra em PDF oficial, Planilha Excel ou mensagem para WhatsApp.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Barra de Filtro por Fornecedor, Nível de Estoque e Estatísticas de Compra */}
        <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3">
          {/* Seletor de Fornecedor e Filtro de Nível */}
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-slate-400 shrink-0" />
              <select
                value={fornecedorSelecionado}
                onChange={(e) => setFornecedorSelecionado(e.target.value)}
                className="py-1.5 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-rose-500 cursor-pointer"
              >
                <option value="TODOS">Todos os Fornecedores ({itensCriticos.length} itens)</option>
                {fornecedoresLista.map(f => {
                  const count = itensCriticos.filter(it => (it.fornecedorPadrao || it.fornecedor || 'Fornecedor Não Definido') === f).length;
                  return (
                    <option key={f} value={f}>
                      {f} ({count} {count === 1 ? 'item' : 'itens'})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Chips de Nível de Estoque */}
            <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-800 p-0.5 rounded-md text-[11px]">
              <button
                type="button"
                onClick={() => setFiltroNivel('TODOS')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                  filtroNivel === 'TODOS'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Todos Críticos
              </button>
              <button
                type="button"
                onClick={() => setFiltroNivel('ZERADO')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                  filtroNivel === 'ZERADO'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-600 dark:text-rose-400 hover:bg-rose-100/50'
                }`}
              >
                Zerados
              </button>
              <button
                type="button"
                onClick={() => setFiltroNivel('MINIMO')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                  filtroNivel === 'MINIMO'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-600 dark:text-amber-400 hover:bg-amber-100/50'
                }`}
              >
                No Mínimo
              </button>
              <button
                type="button"
                onClick={() => setFiltroNivel('BAIXO')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
                  filtroNivel === 'BAIXO'
                    ? 'bg-yellow-500 text-white shadow-xs'
                    : 'text-yellow-600 dark:text-yellow-400 hover:bg-yellow-100/50'
                }`}
              >
                Estoque Baixo
              </button>
            </div>
          </div>

          {/* Mini Cards de Estatísticas */}
          <div className="flex items-center gap-2 text-xs">
            <div className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Itens Marcados</span>
              <span className="text-sm font-black text-slate-900 dark:text-white">
                {stats.totalItens} de {itensParaExibicao.length}
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Unidades</span>
              <span className="text-sm font-black text-slate-900 dark:text-white">
                {stats.totalPecas} un.
              </span>
            </div>
          </div>
        </div>

        {/* Tabela de Itens e Ajuste de Quantidade */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {itensParaExibicao.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Package size={42} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="font-bold text-slate-700 dark:text-slate-300">Nenhum item com necessidade de reposição</p>
              <p className="text-xs text-slate-400 mt-0.5">Todos os itens cadastrados deste fornecedor estão com saldo acima do estoque mínimo.</p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={itensParaExibicao.every(it => pedidoMap[it.id || it.codigo]?.selected)}
                        onChange={() => {
                          const allSelected = itensParaExibicao.every(it => pedidoMap[it.id || it.codigo]?.selected);
                          setPedidoMap(prev => {
                            const next = { ...prev };
                            itensParaExibicao.forEach(it => {
                              const key = it.id || it.codigo;
                              next[key] = { ...next[key], selected: !allSelected };
                            });
                            return next;
                          });
                        }}
                        className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                        title="Marcar / Desmarcar Todos"
                      />
                    </th>
                    <th className="py-3 px-3 text-left">Código / Descrição</th>
                    <th className="py-3 px-3 text-left">Fornecedor</th>
                    <th className="py-3 px-3 text-center">Saldo Atual</th>
                    <th className="py-3 px-3 text-center">Mínimo</th>
                    <th className="py-3 px-3 text-center w-28">Qtd a Comprar</th>
                    <th className="py-3 px-3 text-right">Valor Unitário</th>
                    <th className="py-3 px-3 text-right">Subtotal Previsto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {itensParaExibicao.map(it => {
                    const key = it.id || it.codigo;
                    const state = pedidoMap[key] || { qtd: 1, selected: true };
                    const saldo = it.quantidade ?? it.estoqueAtual ?? 0;
                    const isZerado = saldo <= 0;
                    const custoUnit = Number(it.custoUnitario || it.custoMedio || 0);
                    const subtotal = state.qtd * custoUnit;

                    return (
                      <tr 
                        key={key} 
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                          !state.selected ? 'opacity-45 bg-slate-50/40 dark:bg-slate-900/30' : ''
                        }`}
                      >
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={state.selected}
                            onChange={() => handleToggleSelect(key)}
                            className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-mono font-bold text-rose-600 dark:text-rose-400 text-xs">
                            {it.codigo}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
                            {it.descricao}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {it.categoria} • Loc: {it.localizacao || 'Almox.'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">
                          {it.fornecedorPadrao || it.fornecedor || 'Não Definido'}
                        </td>

                        <td className="py-3 px-3 text-center font-bold">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                            isZerado 
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' 
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}>
                            {saldo} {it.unidade || 'UN'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center text-slate-500 font-mono">
                          {it.estoqueMinimo || 0} {it.unidade || 'UN'}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={state.qtd}
                              disabled={!state.selected}
                              onChange={(e) => handleQtdChange(key, Number(e.target.value))}
                              className="w-20 px-2 py-1 text-center font-bold text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-1 focus:ring-rose-500 disabled:opacity-50"
                            />
                            <span className="text-[10px] font-semibold text-slate-400">
                              {it.unidade || 'UN'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                          R$ {custoUnit.toFixed(2)}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          R$ {subtotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Barra Inferior de Ações de Exportação (1-Click) */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Sparkles size={15} className="text-amber-500" />
            <span>Baixe o PDF formal para enviar aos fornecedores ou a planilha com as peças cotadas.</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Copiar para WhatsApp */}
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              disabled={stats.totalItens === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              title="Copiar mensagem formatada para o WhatsApp"
            >
              {copiedWhatsApp ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedWhatsApp ? 'Copiado!' : 'Copiar WhatsApp'}</span>
            </button>

            {/* Exportar Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={stats.totalItens === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer"
              title="Baixar lista em planilha Excel (.xlsx)"
            >
              <Download size={14} />
              <span>Planilha Excel</span>
            </button>

            {/* Pedido Interno (PDF) */}
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={stats.totalItens === 0 || isExportingPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
              title="Relatório interno com custos estimados e saldo"
            >
              <FileText size={14} />
              <span>Pedido Interno (PDF)</span>
            </button>

            {/* Cotação Oficial para Fornecedor (PDF) - BOTÃO PRINCIPAL DESTAQUE */}
            <button
              type="button"
              onClick={handleExportCotacaoFornecedorPDF}
              disabled={stats.totalItens === 0 || isExportingPdf}
              className="flex items-center gap-2 px-5 py-2 rounded-md bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 active:from-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-amber-600/20 active:scale-95 transition-all cursor-pointer"
              title="Baixar PDF de Cotação pronto para enviar aos fornecedores"
            >
              <ShoppingCart size={15} />
              <span>{isExportingPdf ? 'Gerando PDF...' : 'Baixar Cotação p/ Fornecedores (PDF)'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};

export default AlmoxarifadoPedidoCompraModal;

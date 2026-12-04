// src/components/inventarioPatrimonial/tabs/InventarioEtiquetasTab.tsx
// Emissão e Impressão de Etiquetas Patrimoniais - Formato A4 Retrato (Vertical, até 5 por folha)
// Navegação e Seleção por Setor • Impressão Direta sem PDF • Suporte a Baixar PDF

import React, { useState, useMemo, useEffect } from 'react';
import {
  Printer,
  QrCode,
  CheckSquare,
  Square,
  Search,
  Building2,
  ExternalLink,
  FileDown,
  Layers,
  MapPin,
  Check,
  Filter,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import QRCode from 'qrcode';
import { AssetRecord, SetorPatrimonial } from '../types';
import { DEFAULT_SETORES_PATRIMONIAIS, getSectorIcon } from '../mockData';
import { getMacroAreaLabel } from '../utils';
import { gerarEtiquetasPdfHorizontal, EtiquetaPdfFormat } from '../services/etiquetasPdfService';

interface InventarioEtiquetasTabProps {
  assets: AssetRecord[];
  setores?: SetorPatrimonial[];
  onSelectAssetForFicha?: (asset: AssetRecord) => void;
}

export const InventarioEtiquetasTab: React.FC<InventarioEtiquetasTabProps> = ({
  assets,
  setores = DEFAULT_SETORES_PATRIMONIAIS,
  onSelectAssetForFicha
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSetorId, setSelectedSetorId] = useState<string>('ALL');
  const [pdfFormat, setPdfFormat] = useState<EtiquetaPdfFormat>('A4_PORTRAIT_5');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [qrBase64Map, setQrBase64Map] = useState<Record<string, string>>({});

  const effectiveSetores = useMemo(() => {
    return setores || [];
  }, [setores]);

  // Seleciona inicialmente até 5 ativos operacionais (1 folha A4 completa)
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>(() => {
    return assets.filter(a => a.status === 'ATIVO').slice(0, 5).map(a => a.id);
  });

  const origin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.'))
      ? window.location.origin
      : 'https://capri-nexus.vercel.app';

  // Pré-computa QR Codes locais offline para garantir impressão instantânea de alta fidelidade
  useEffect(() => {
    let isMounted = true;
    const generateQrCodes = async () => {
      const newMap: Record<string, string> = {};
      for (const asset of assets) {
        const publicUrl = `${origin}/#/ativo/${encodeURIComponent(asset.tag)}`;
        try {
          const url = await QRCode.toDataURL(publicUrl, {
            width: 320,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' }
          });
          newMap[asset.id] = url;
        } catch {
          newMap[asset.id] = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=4&data=${encodeURIComponent(publicUrl)}`;
        }
      }
      if (isMounted) {
        setQrBase64Map(newMap);
      }
    };
    generateQrCodes();
    return () => {
      isMounted = false;
    };
  }, [assets, origin]);

  // Função auxiliar para verificar se o ativo pertence ao setor
  const assetMatchesSetor = (a: AssetRecord, setorId: string): boolean => {
    if (setorId === 'ALL') return true;
    return a.macroArea === setorId || a.setor === setorId;
  };

  // Contagem de ativos por setor para os cards de navegação
  const setorStats = useMemo(() => {
    return effectiveSetores.map(s => {
      const sectorAssets = assets.filter(a => assetMatchesSetor(a, s.id));
      const selectedCount = sectorAssets.filter(a => selectedAssetIds.includes(a.id)).length;
      return {
        setor: s,
        total: sectorAssets.length,
        selectedCount,
        allSelected: sectorAssets.length > 0 && selectedCount === sectorAssets.length
      };
    });
  }, [effectiveSetores, assets, selectedAssetIds]);

  // Ativos filtrados pelo setor selecionado e busca textual
  const filteredAssets = useMemo(() => {
    return assets.filter(a => {
      const matchSearch =
        searchTerm === '' ||
        a.tag.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.manufacturer.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.serialNumber && a.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchSetor = assetMatchesSetor(a, selectedSetorId);

      return matchSearch && matchSetor;
    });
  }, [assets, searchTerm, selectedSetorId]);

  // Ações de Seleção de Ativos
  const handleToggleSelect = (id: string) => {
    setSelectedAssetIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredAssets.map(a => a.id);
    const areAllSelected = filteredIds.length > 0 && filteredIds.every(id => selectedAssetIds.includes(id));
    if (areAllSelected) {
      setSelectedAssetIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedAssetIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  // Selecionar ou desmarcar todos os equipamentos de um setor específico
  const handleToggleSectorSelection = (setorId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const sectorAssets = assets.filter(a => assetMatchesSetor(a, setorId));
    const sectorIds = sectorAssets.map(a => a.id);
    const allSelected = sectorIds.length > 0 && sectorIds.every(id => selectedAssetIds.includes(id));

    if (allSelected) {
      setSelectedAssetIds(prev => prev.filter(id => !sectorIds.includes(id)));
    } else {
      setSelectedAssetIds(prev => Array.from(new Set([...prev, ...sectorIds])));
    }
  };

  const handleClearSelection = () => {
    setSelectedAssetIds([]);
  };

  const selectedAssets = useMemo(() => {
    return assets.filter(a => selectedAssetIds.includes(a.id));
  }, [assets, selectedAssetIds]);

  // Divide os ativos selecionados em blocos de até 5 por página para A4 Retrato
  const printPages = useMemo(() => {
    const pages: AssetRecord[][] = [];
    for (let i = 0; i < selectedAssets.length; i += 5) {
      pages.push(selectedAssets.slice(i, i + 5));
    }
    return pages;
  }, [selectedAssets]);

  // Impressão Direta da Página via Iframe Isolado (garante A4 Retrato perfeito, sem interferência de CSS global)
  const handleImprimirDireto = () => {
    if (selectedAssets.length === 0) {
      alert('Selecione ao menos um equipamento para imprimir as etiquetas.');
      return;
    }

    const printWindow = document.createElement('iframe');
    printWindow.style.position = 'fixed';
    printWindow.style.right = '0';
    printWindow.style.bottom = '0';
    printWindow.style.width = '0';
    printWindow.style.height = '0';
    printWindow.style.border = '0';
    document.body.appendChild(printWindow);

    const doc = printWindow.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    let pagesHtml = '';
    for (let i = 0; i < selectedAssets.length; i += 5) {
      const pageAssets = selectedAssets.slice(i, i + 5);
      let labelsHtml = '';

      for (const asset of pageAssets) {
        const publicUrl = `${origin}/#/ativo/${encodeURIComponent(asset.tag)}`;
        const qrUrl = qrBase64Map[asset.id] || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=4&data=${encodeURIComponent(publicUrl)}`;
        const setorLabel = getMacroAreaLabel(asset.macroArea) || asset.setor || 'GERAL';
        const eletricaStr = [asset.voltage || '', asset.power || ''].filter(Boolean).join(' • ') || '—';

        labelsHtml += `
          <div class="label-card">
            <div class="label-header">
              <div>
                <div class="header-brand">Capricornio COFFEES • PLANTA INDUSTRIAL</div>
                <div class="header-sub">CADASTRO PATRIMONIAL E IDENTIFICAÇÃO TÉCNICA</div>
              </div>
              <div class="header-unit">${(asset.unidade || 'MATRIZ Capricornio').toUpperCase()}</div>
            </div>

            <div class="label-body">
              <div class="label-info">
                <div class="tag-row">
                  <div class="tag-box">
                    <span class="tag-label">TAG:</span>
                    <span class="tag-val">${asset.tag}</span>
                  </div>
                  <div class="status-box">STATUS: ${asset.status === 'ATIVO' ? 'OPERANDO' : asset.status}</div>
                </div>

                <div class="desc-box">
                  <span class="desc-label">DENOMINAÇÃO:</span>
                  <div class="desc-val">${asset.description}</div>
                </div>

                <table class="specs-table">
                  <tr>
                    <td><strong>FABRICANTE:</strong> <span>${asset.manufacturer || '—'}</span></td>
                    <td><strong>MODELO:</strong> <span>${asset.model || '—'}</span></td>
                    <td><strong>Nº SÉRIE:</strong> <span>${asset.serialNumber || 'S/N'}</span></td>
                    <td><strong>ELÉTRICA:</strong> <span>${eletricaStr}</span></td>
                  </tr>
                </table>
              </div>

              <div class="label-qr">
                <img src="${qrUrl}" width="64" height="64" />
                <div class="qr-title">FICHA E O.S MOBILE</div>
                <div class="qr-sub">Aponte a câmera para abrir O.S e Ficha</div>
              </div>
            </div>

            <div class="label-footer">
              <div>SETOR: ${setorLabel.toUpperCase()} &nbsp;|&nbsp; LOCAL: ${(asset.room || 'GERAL').toUpperCase()}</div>
              <div>CAPRI NEXUS • RASTREABILIDADE</div>
            </div>
          </div>
        `;
      }

      pagesHtml += `<div class="a4-page">${labelsHtml}</div>`;
    }

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Etiquetas CAPRI NEXUS - A4 Retrato</title>
        <meta charset="utf-8" />
        <style>
          @page {
            size: A4 portrait;
            margin: 8mm 12mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
          }
          body {
            background: #fff;
            color: #0f172a;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .a4-page {
            width: 182mm;
            min-height: 265mm;
            max-height: 270mm;
            display: flex;
            flex-direction: column;
            gap: 3.5mm;
            page-break-after: always;
            break-after: page;
            overflow: hidden;
            margin: 0 auto;
          }
          .a4-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .label-card {
            width: 182mm;
            height: 49mm;
            max-height: 49mm;
            border: 1.5px solid #0f172a;
            border-radius: 4px;
            background: #fff;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 2mm 2.5mm;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .label-header {
            background: #0f172a;
            color: #fff;
            padding: 2.5px 8px;
            border-radius: 3px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .header-brand {
            font-size: 8px;
            font-weight: 900;
            letter-spacing: 0.5px;
            color: #f1f5f9;
          }
          .header-sub {
            font-size: 6px;
            font-weight: 700;
            color: #94a3b8;
          }
          .header-unit {
            font-size: 7.5px;
            font-weight: 900;
            color: #fbbf24;
          }
          .label-body {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 3px 2px;
          }
          .label-info {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 3px;
          }
          .tag-row {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          .tag-box {
            background: #f1f5f9;
            border: 1px solid #64748b;
            border-radius: 3px;
            padding: 1px 6px;
            display: flex;
            align-items: baseline;
            gap: 4px;
          }
          .tag-label {
            font-size: 6.5px;
            font-weight: 900;
            color: #475569;
          }
          .tag-val {
            font-size: 13px;
            font-weight: 900;
            font-family: monospace;
            color: #020617;
            letter-spacing: 0.5px;
          }
          .status-box {
            font-size: 7.5px;
            font-weight: 700;
            color: #334155;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 3px;
            padding: 1px 6px;
          }
          .desc-box {
            display: flex;
            flex-direction: column;
          }
          .desc-label {
            font-size: 5.5px;
            font-weight: 900;
            color: #64748b;
          }
          .desc-val {
            font-size: 9px;
            font-weight: 900;
            color: #0f172a;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 130mm;
          }
          .specs-table {
            width: 100%;
            border-collapse: collapse;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 3px;
            font-size: 6.5px;
          }
          .specs-table td {
            padding: 2px 4px;
            border-right: 1px solid #e2e8f0;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 32mm;
          }
          .specs-table td:last-child {
            border-right: none;
          }
          .specs-table strong {
            font-size: 5.5px;
            color: #64748b;
            display: block;
          }
          .specs-table span {
            font-weight: 700;
            color: #0f172a;
          }
          .label-qr {
            width: 32mm;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            border-left: 1px solid #e2e8f0;
            padding-left: 6px;
            flex-shrink: 0;
          }
          .label-qr img {
            width: 64px;
            height: 64px;
            object-fit: contain;
            border: 1px solid #94a3b8;
            border-radius: 2px;
            padding: 1px;
            background: #fff;
          }
          .qr-title {
            font-size: 6px;
            font-weight: 900;
            color: #020617;
            margin-top: 1px;
          }
          .qr-sub {
            font-size: 5px;
            font-weight: 600;
            color: #475569;
            line-height: 1;
          }
          .label-footer {
            background: #f1f5f9;
            border-top: 1px solid #cbd5e1;
            border-radius: 0 0 3px 3px;
            padding: 2px 6px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 6.5px;
            font-weight: 700;
            color: #334155;
          }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      printWindow.contentWindow?.focus();
      printWindow.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(printWindow)) {
          document.body.removeChild(printWindow);
        }
      }, 2000);
    }, 400);
  };

  // Download do PDF com o mesmo layout A4 Retrato de até 5 etiquetas
  const handleGerarPdf = async () => {
    if (selectedAssets.length === 0) return;
    try {
      setIsGeneratingPdf(true);
      setProgress({ current: 0, total: selectedAssets.length });

      await gerarEtiquetasPdfHorizontal({
        assets: selectedAssets,
        format: pdfFormat,
        unidadePadrao: 'Matriz Capricornio',
        onProgress: (current, total) => {
          setProgress({ current, total });
        }
      });
    } catch (err) {
      console.error('Erro ao gerar PDF de etiquetas:', err);
      alert('Ocorreu um erro ao gerar o PDF das etiquetas.');
    } finally {
      setIsGeneratingPdf(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">

      {/* ESTILOS DE IMPRESSÃO A4 VERTICAL (RETRATO) - ATÉ 5 ETIQUETAS POR FOLHA */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 12mm;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            overflow: visible !important;
            height: auto !important;
          }
          /* Oculta toda a interface do sistema TALOS na impressão */
          body * {
            visibility: hidden !important;
          }
          /* Exibe exclusivamente o container das etiquetas A4 */
          #printable-a4-vertical-labels,
          #printable-a4-vertical-labels * {
            visibility: visible !important;
          }
          #printable-a4-vertical-labels {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 182mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            display: block !important;
            background: #ffffff !important;
          }
          .a4-print-page {
            width: 182mm !important;
            height: 265mm !important;
            max-height: 270mm !important;
            page-break-after: always !important;
            break-after: page !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: flex-start !important;
            gap: 3.5mm !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
          }
          .a4-print-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .a4-print-label {
            width: 182mm !important;
            height: 49mm !important;
            max-height: 49mm !important;
            box-sizing: border-box !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            border: 1.5px solid #0f172a !important;
            border-radius: 5px !important;
            background: #ffffff !important;
            color: #0f172a !important;
            padding: 2.5mm !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* 1. CABEÇALHO DO MÓDULO E CONTROLES DE IMPRESSÃO DIRETA */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium max-w-xl">
            Selecione por setor ou individualmente e envie direto para a impressora.
          </p>
        </div>

        {/* Ações de Impressão Direta e Baixar PDF */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          
          {/* Seletor de Formato para PDF */}
          <div className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPdfFormat('A4_PORTRAIT_5')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                pdfFormat === 'A4_PORTRAIT_5'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              A4 Retrato (5/folha)
            </button>
            <button
              type="button"
              onClick={() => setPdfFormat('THERMAL_100x60')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                pdfFormat === 'THERMAL_100x60'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              Térmica (100×60mm)
            </button>
          </div>

          {/* Botão Secundário: Baixar PDF */}
          <button
            type="button"
            onClick={handleGerarPdf}
            disabled={selectedAssets.length === 0 || isGeneratingPdf}
            className="px-3.5 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
            title="Baixar arquivo PDF com as etiquetas no formato vertical"
          >
            <FileDown size={15} />
            <span>
              {isGeneratingPdf
                ? progress
                  ? `PDF (${progress.current}/${progress.total})...`
                  : 'Gerando...'
                : 'Baixar PDF'}
            </span>
          </button>

          {/* Botão Principal: Imprimir Direto (window.print) */}
          <button
            type="button"
            onClick={handleImprimirDireto}
            disabled={selectedAssets.length === 0}
            className="px-5 py-2.5 text-xs font-black rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all flex items-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
            title="Enviar diretamente para a impressora padrão do computador"
          >
            <Printer size={16} />
            <span>Imprimir Etiquetas ({selectedAssets.length})</span>
          </button>

        </div>
      </div>

      {/* 2. NAVEGAÇÃO E SELEÇÃO INTELIGENTE POR SETOR (CONFORME SOLICITAÇÃO) */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-amber-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Setores Cadastrados na Empresa
            </h4>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">
              Clique para filtrar ou selecione todas as etiquetas do setor com um clique
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedSetorId('ALL')}
            className={`text-xs font-bold px-2.5 py-1 rounded-lg transition cursor-pointer ${
              selectedSetorId === 'ALL'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Ver Todos os Setores ({assets.length})
          </button>
        </div>

        {/* Grade de Setores com Ações de Seleção em Massa por Setor */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {setorStats.map(({ setor, total, selectedCount, allSelected }) => {
            const isFilterActive = selectedSetorId === setor.id;

            return (
              <div
                key={setor.id}
                onClick={() => setSelectedSetorId(isFilterActive ? 'ALL' : setor.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer relative group ${
                  isFilterActive
                    ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`p-1.5 rounded-lg shrink-0 flex items-center justify-center transition ${
                      isFilterActive
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {getSectorIcon(setor, 16)}
                    </div>
                    <div className="min-w-0">
                      <strong className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                        {setor.nome}
                      </strong>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        Código: {setor.codigo || 'SET'} • {total} {total === 1 ? 'ativo' : 'ativos'}
                      </span>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    selectedCount > 0
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}>
                    {selectedCount}/{total} sel.
                  </span>
                </div>

                {/* Botão Cirúrgico de Selecionar / Desmarcar Todos deste Setor */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    {isFilterActive ? '● Filtrando ativos' : 'Clique para filtrar'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleToggleSectorSelection(setor.id, e)}
                    className={`text-[11px] font-bold px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1 ${
                      allSelected
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-amber-500 hover:text-slate-950'
                    }`}
                  >
                    {allSelected ? (
                      <>
                        <XCircle size={12} />
                        <span>Desmarcar Setor</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={12} />
                        <span>Selecionar Setor</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3. BARRA DE BUSCA E CONTROLE DE SELEÇÃO */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              placeholder="Buscar por TAG, equipamento, fabricante, sala ou nº de série..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition cursor-pointer"
            >
              {filteredAssets.length > 0 && filteredAssets.every(a => selectedAssetIds.includes(a.id)) ? (
                <CheckSquare size={16} className="text-amber-500" />
              ) : (
                <Square size={16} className="text-slate-400" />
              )}
              <span>
                {filteredAssets.length > 0 && filteredAssets.every(a => selectedAssetIds.includes(a.id))
                  ? 'Desmarcar Visíveis'
                  : `Selecionar Visíveis (${filteredAssets.length})`}
              </span>
            </button>

            {selectedAssetIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="text-slate-400 hover:text-rose-500 font-semibold transition cursor-pointer"
              >
                Limpar Seleção ({selectedAssetIds.length})
              </button>
            )}

            <div className="bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/40 text-[11px] font-bold text-amber-900 dark:text-amber-300">
              {selectedAssets.length} selecionadas • {printPages.length} {printPages.length === 1 ? 'folha' : 'folhas'} A4 (até 5/folha)
            </div>
          </div>
        </div>

      </div>

      {/* 4. GRADE DE PRÉ-VISUALIZAÇÃO INTERATIVA EM TELA */}
      {filteredAssets.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-900/90 p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800">
          <QrCode className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={44} />
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Nenhum equipamento encontrado com estes filtros
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            Altere o setor selecionado ou ajuste o termo de busca para listar os ativos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAssets.map(asset => {
            const isSelected = selectedAssetIds.includes(asset.id);
            const publicUrl = `${origin}/#/ativo/${encodeURIComponent(asset.tag)}`;
            const qrUrl = qrBase64Map[asset.id] || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=4&data=${encodeURIComponent(publicUrl)}`;

            return (
              <div
                key={asset.id}
                onClick={() => handleToggleSelect(asset.id)}
                className={`bg-white text-slate-950 border-2 rounded-2xl p-4 shadow-sm relative select-none transition-all cursor-pointer ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/30 shadow-md'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                {/* Checkbox de Seleção no Canto Superior Direito */}
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 z-10">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isSelected ? 'bg-amber-500 text-slate-950 font-black' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {isSelected ? '✓ Selecionada' : 'Selecionar'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleSelect(asset.id);
                    }}
                    className="p-1 rounded-lg hover:bg-slate-100"
                  >
                    {isSelected ? (
                      <CheckSquare size={18} className="text-amber-500" />
                    ) : (
                      <Square size={18} className="text-slate-400" />
                    )}
                  </button>
                </div>

                {/* Cabeçalho da Plaqueta (Padrão Horizontal) */}
                <div className="flex items-center justify-between border-b-2 border-slate-950 pb-2 mb-2.5 pr-28">
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-slate-600">
                      Capricornio COFFEES • PLANTA INDUSTRIAL
                    </div>
                    <div className="text-xs font-black tracking-tight text-slate-950">
                      CADASTRO PATRIMONIAL E IDENTIFICAÇÃO TÉCNICA
                    </div>
                  </div>
                </div>

                {/* Bloco Central: Dados Técnicos (Esquerda) + QR Code (Direita) */}
                <div className="grid grid-cols-12 gap-3 items-center">
                  
                  {/* Dados Técnicos */}
                  <div className="col-span-8 space-y-2">
                    
                    {/* TAG Box */}
                    <div className="bg-slate-100 p-2 rounded-xl border border-slate-300 flex items-center justify-between">
                      <div>
                        <span className="text-[7px] font-bold uppercase text-slate-500 block">CÓDIGO PATRIMONIAL (TAG)</span>
                        <span className="text-lg font-black font-mono tracking-wider text-slate-950 block">
                          {asset.tag}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold font-mono px-2 py-0.5 rounded bg-white text-slate-800 border border-slate-300">
                        {asset.status === 'ATIVO' ? 'OPERANDO' : asset.status}
                      </span>
                    </div>

                    {/* Denominação */}
                    <div>
                      <span className="text-[7px] font-bold uppercase text-slate-400 block">Denominação</span>
                      <strong className="text-xs font-bold text-slate-950 leading-tight line-clamp-1 block">
                        {asset.description}
                      </strong>
                    </div>

                    {/* Especificações Rápidas em Grade */}
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                      <div>
                        <span className="text-[7px] font-bold uppercase text-slate-400 block">Fabricante / Modelo</span>
                        <span className="font-semibold text-slate-900 truncate block">
                          {asset.manufacturer || '—'} {asset.model ? `• ${asset.model}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-[7px] font-bold uppercase text-slate-400 block">Elétrica / Potência</span>
                        <span className="font-semibold text-slate-900 truncate block">
                          {asset.voltage || 'N/A'} {asset.power ? `• ${asset.power}` : ''}
                        </span>
                      </div>
                    </div>

                  </div>

                  {/* QR Code Lateral */}
                  <div className="col-span-4 flex flex-col items-center justify-center text-center p-1.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="bg-white p-1 rounded-lg border border-slate-300 shadow-2xs mb-1">
                      <img
                        src={qrUrl}
                        alt={`QR Code ${asset.tag}`}
                        className="w-20 h-20 object-contain"
                        loading="lazy"
                      />
                    </div>
                    <span className="text-[8px] font-black text-slate-950 leading-tight block">
                      FICHA E O.S MOBILE
                    </span>
                    <span className="text-[7px] font-semibold text-slate-600 leading-tight">
                      Aponte a câmera para abrir O.S e Ficha
                    </span>
                  </div>

                </div>

                {/* Rodapé da Plaqueta: Setor, Sala e Teste de URL */}
                <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px]">
                  <div className="text-slate-600 truncate pr-2">
                    <span className="font-bold text-slate-800">Setor: </span>
                    <span>{getMacroAreaLabel(asset.macroArea) || asset.setor || 'Geral'}</span>
                    <span className="mx-1">•</span>
                    <span className="font-bold text-slate-800">Local: </span>
                    <span>{asset.room || 'Geral'}</span>
                  </div>

                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 shrink-0"
                  >
                    <ExternalLink size={11} />
                    <span>Testar Link</span>
                  </a>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* 5. ÁREA DE IMPRESSÃO EXCLUSIVA A4 VERTICAL (RETRATO) COM ATÉ 5 POR PÁGINA */}
      {/* Esta área fica invisível na tela e se torna a única visível no window.print() */}
      <div id="printable-a4-vertical-labels" className="hidden print:block">
        {printPages.map((pageAssets, pageIdx) => (
          <div key={`page-${pageIdx}`} className="a4-print-page">
            {pageAssets.map((asset) => {
              const publicUrl = `${origin}/#/ativo/${encodeURIComponent(asset.tag)}`;
              const qrUrl = qrBase64Map[asset.id] || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=4&data=${encodeURIComponent(publicUrl)}`;
              const setorLabel = getMacroAreaLabel(asset.macroArea) || asset.setor || 'GERAL';

              return (
                <div key={asset.id} className="a4-print-label">
                  
                  {/* Faixa Superior Escura */}
                  <div className="bg-slate-900 text-white px-2.5 py-1 rounded-t flex items-center justify-between">
                    <div>
                      <div className="text-[8px] font-black uppercase tracking-wider text-slate-200">
                        Capricornio COFFEES • PLANTA INDUSTRIAL
                      </div>
                      <div className="text-[6.5px] font-bold text-slate-400">
                        CADASTRO PATRIMONIAL E IDENTIFICAÇÃO TÉCNICA
                      </div>
                    </div>
                    <div className="text-[7.5px] font-black text-amber-400 uppercase">
                      {asset.unidade || 'MATRIZ Capricornio'}
                    </div>
                  </div>

                  {/* Corpo da Plaqueta (190mm x ~36mm) */}
                  <div className="flex-1 px-2 py-1 flex items-center justify-between gap-3">
                    
                    {/* Dados Técnicos (Esquerda) */}
                    <div className="flex-1 space-y-1">
                      
                      {/* Linha TAG e Status */}
                      <div className="flex items-center gap-3">
                        <div className="bg-slate-100 border border-slate-400 rounded px-2 py-0.5 flex items-baseline gap-2">
                          <span className="text-[6px] font-black text-slate-500 uppercase">TAG:</span>
                          <span className="text-base font-black font-mono tracking-wider text-slate-950">
                            {asset.tag}
                          </span>
                        </div>
                        <div className="text-[8px] font-bold text-slate-700 bg-slate-50 border border-slate-300 rounded px-2 py-0.5">
                          STATUS: {asset.status === 'ATIVO' ? 'OPERANDO' : asset.status}
                        </div>
                      </div>

                      {/* Denominação */}
                      <div>
                        <span className="text-[5.5px] font-black text-slate-400 uppercase block">Denominação:</span>
                        <div className="text-[9px] font-black text-slate-900 leading-tight line-clamp-1">
                          {asset.description}
                        </div>
                      </div>

                      {/* Grade de 4 Especificações */}
                      <div className="grid grid-cols-4 gap-1 text-[6.5px] bg-slate-50 p-1 rounded border border-slate-200">
                        <div>
                          <strong className="text-[5px] text-slate-400 uppercase block">Fabricante:</strong>
                          <span className="font-bold text-slate-900 truncate block">{asset.manufacturer || '—'}</span>
                        </div>
                        <div>
                          <strong className="text-[5px] text-slate-400 uppercase block">Modelo:</strong>
                          <span className="font-bold text-slate-900 truncate block">{asset.model || '—'}</span>
                        </div>
                        <div>
                          <strong className="text-[5px] text-slate-400 uppercase block">Nº Série:</strong>
                          <span className="font-mono font-bold text-slate-900 truncate block">{asset.serialNumber || 'S/N'}</span>
                        </div>
                        <div>
                          <strong className="text-[5px] text-slate-400 uppercase block">Elétrica:</strong>
                          <span className="font-bold text-slate-900 truncate block">
                            {asset.voltage || 'N/A'} {asset.power ? `• ${asset.power}` : ''}
                          </span>
                        </div>
                      </div>

                    </div>

                    {/* QR Code e Instrução (Direita) */}
                    <div className="w-28 flex flex-col items-center justify-center text-center shrink-0 border-l border-slate-200 pl-2">
                      <div className="bg-white p-0.5 border border-slate-400 rounded">
                        <img
                          src={qrUrl}
                          alt={`QR ${asset.tag}`}
                          className="w-16 h-16 object-contain"
                          style={{ width: '64px', height: '64px', minWidth: '64px', minHeight: '64px' }}
                        />
                      </div>
                      <div className="text-[6.5px] font-black text-slate-950 mt-0.5 uppercase">
                        FICHA E O.S MOBILE
                      </div>
                      <div className="text-[5.5px] font-bold text-slate-700 leading-tight">
                        Aponte a câmera para abrir O.S e Ficha
                      </div>
                    </div>

                  </div>

                  {/* Rodapé da Etiqueta */}
                  <div className="bg-slate-100 px-2 py-0.5 rounded-b border-t border-slate-300 flex items-center justify-between text-[6.5px] text-slate-700 font-bold">
                    <div>
                      SETOR: {setorLabel.toUpperCase()}  |  SALA / LOCAL: {(asset.room || 'GERAL').toUpperCase()}
                    </div>
                    <div className="text-[5.5px] text-slate-400 font-normal">
                      CAPRI NEXUS • RASTREABILIDADE
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        ))}
      </div>

    </div>
  );
};


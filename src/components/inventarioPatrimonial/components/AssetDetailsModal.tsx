import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Wrench,
  Package,
  Calendar,
  Layers,
  FileText,
  Clock,
  Printer,
  PlusCircle,
  ExternalLink,
  ShieldCheck,
  Building2,
  Zap,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  User,
  MapPin,
  Tag,
  Activity,
  Share2,
  FolderOpen,
  QrCode,
  Edit3,
  History,
  Box,
  Truck,
  FileCheck,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileSignature,
  RotateCcw
} from 'lucide-react';
import { AssetRecord, AssetStatus, AssetMovement, AssetDocument } from '../types';
import { getMacroAreaLabel } from '../utils';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OrdemServico } from '../../ordensServico/types';
import { AlmoxarifadoMovimentacao } from '../../../types/almoxarifadoTypes';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { TermoCautelaModal } from './TermoCautelaModal';

interface AssetDetailsModalProps {
  asset: AssetRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenNovaOs?: (ativoTag: string) => void;
  onOpenTransferir?: (asset: AssetRecord) => void;
  onEditAsset?: (asset: AssetRecord) => void;
  onUpdateAsset?: (asset: AssetRecord) => Promise<void>;
}

type DetailTab = 'visao_geral' | 'manutencoes' | 'pecas' | 'movimentacoes' | 'documentos' | 'historico' | 'plaqueta';

export const AssetDetailsModal: React.FC<AssetDetailsModalProps> = ({
  asset,
  isOpen,
  onClose,
  onOpenNovaOs,
  onOpenTransferir,
  onEditAsset,
  onUpdateAsset
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('visao_geral');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showAddDocModal, setShowAddDocModal] = useState(false);
  const [isTermoCautelaOpen, setIsTermoCautelaOpen] = useState(false);
  const [newDoc, setNewDoc] = useState<Partial<AssetDocument>>({
    tipo: 'NOTA_FISCAL',
    titulo: '',
    numeroDoc: '',
    dataEmissao: new Date().toISOString().split('T')[0],
    dataValidade: '',
    observacoes: ''
  });
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  // Consulta em tempo real de todas as Ordens de Serviço do sistema
  const { data: ordensServico } = useFirestoreCollection<OrdemServico>('ordens_servico');
  // Consulta em tempo real das movimentações do Almoxarifado para rastrear saídas e estornos
  const { data: movimentacoesAlmox } = useFirestoreCollection<AlmoxarifadoMovimentacao>('almoxarifado_movimentacoes');

  // Helper homologado: identifica se uma O.S está cancelada
  const isOsCancelada = (os: OrdemServico | { status?: string }) => {
    const st = (os.status || '').toUpperCase();
    return st === 'CANCELADA' || st === 'CANCELADO';
  };

  // Filtra Ordens de Serviço vinculadas a este ativo específico
  const assetOsList = useMemo(() => {
    if (!asset || !ordensServico) return [];
    const tagLower = (asset.tag || '').toLowerCase().trim();
    const idLower = (asset.id || '').toLowerCase().trim();
    const descLower = (asset.description || '').toLowerCase().trim();

    return ordensServico
      .filter(os => {
        if (os.ativoTag && os.ativoTag.toLowerCase().trim() === tagLower) return true;
        if (os.ativoId && os.ativoId.toLowerCase().trim() === idLower) return true;
        if (os.equipamentoTag && os.equipamentoTag.toLowerCase().trim() === tagLower) return true;
        if (os.equipamento && os.equipamento.toLowerCase().trim() === descLower) return true;
        return false;
      })
      .sort((a, b) => {
        const dateA = new Date(a.dataAbertura || 0).getTime();
        const dateB = new Date(b.dataAbertura || 0).getTime();
        return dateB - dateA;
      });
  }, [asset, ordensServico]);

  // Agrega todas as peças do Almoxarifado associadas a este ativo em suas O.S,
  // diferenciando rigorosamente aplicação efetiva, estorno no almoxarifado, cancelamento e reserva pendente
  const usedPartsList = useMemo(() => {
    type UsedPartRecord = {
      key: string;
      codigo: string;
      descricao: string;
      quantidadeOriginal: number;
      quantidadeEfetiva: number;
      unidade: string;
      custoUnitario: number;
      valorTotalOriginal: number;
      valorTotalEfetivo: number;
      osNumero: number;
      osStatus: string;
      osTipo?: string;
      data: string;
      statusConsumo: 'APLICADA' | 'ESTORNADA' | 'CANCELADA' | 'RESERVA_PENDENTE';
      motivoStatus: string;
    };

    const parts: UsedPartRecord[] = [];
    const todasMovs = (movimentacoesAlmox && movimentacoesAlmox.length > 0)
      ? movimentacoesAlmox
      : almoxarifadoService.getMovimentacoes('armazem');

    assetOsList.forEach(os => {
      if (os.pecasUtilizadas && Array.isArray(os.pecasUtilizadas)) {
        const osCancelada = isOsCancelada(os);
        const movsOs = todasMovs.filter(x => 
          (x.area || 'armazem') === 'armazem' && 
          String(x.numeroOs || '').trim() === String(os.numeroOs).trim()
        );

        os.pecasUtilizadas.forEach((m, idx) => {
          const qtdOriginal = m.quantidade || 1;
          const custoUnit = m.custoUnitario || 0;
          const valorTotalOrig = m.valorTotal || (qtdOriginal * custoUnit);

          let statusConsumo: 'APLICADA' | 'ESTORNADA' | 'CANCELADA' | 'RESERVA_PENDENTE' = 'APLICADA';
          let motivoStatus = 'Aplicação confirmada no equipamento';
          let qtdEfetiva = qtdOriginal;
          let valorEfetivo = valorTotalOrig;

          // Rastreia saídas e estornos no Almoxarifado para esta O.S e item
          const codigoMatch = (m.codigo || '').trim().toLowerCase();
          const itemIdMatch = (m.itemId || '').trim().toLowerCase();

          const movsItem = movsOs.filter(x => {
            const cItem = (x.codigo || x.codigoItem || '').trim().toLowerCase();
            const idItem = (x.itemId || '').trim().toLowerCase();
            return (codigoMatch && cItem === codigoMatch) || (itemIdMatch && idItem === itemIdMatch);
          });

          const saidasQtd = movsItem
            .filter(x => x.tipo === 'SAIDA')
            .reduce((acc, x) => acc + (x.quantidade || 0), 0);

          const estornosQtd = movsItem
            .filter(x => x.tipo === 'ENTRADA' && (
              x.subtipo === 'DEVOLUCAO_PARCIAL' ||
              Boolean(x.movimentoOrigemId) ||
              /\b(estorno|estornad[oa]|devolu[cç][aã]o|devolvid[oa])\b/i.test(`${x.motivo || ''} ${x.observacoes || ''} ${x.observacao || ''}`)
            ))
            .reduce((acc, x) => acc + (x.quantidade || 0), 0);

          if (osCancelada) {
            // Caso 1: O.S Cancelada
            if (estornosQtd > 0 || (saidasQtd > 0 && estornosQtd >= saidasQtd)) {
              statusConsumo = 'ESTORNADA';
              motivoStatus = 'O.S cancelada com estorno no Almoxarifado';
            } else {
              statusConsumo = 'CANCELADA';
              motivoStatus = 'O.S cancelada (sem consumo de estoque)';
            }
            qtdEfetiva = 0;
            valorEfetivo = 0;
          } else if (m.baixadaNoAlmoxarifado === false) {
            // Caso 2: Reserva Técnica Pendente (não baixada do estoque físico)
            statusConsumo = 'RESERVA_PENDENTE';
            motivoStatus = 'Reserva técnica pendente de baixa no Almoxarifado';
            qtdEfetiva = 0;
            valorEfetivo = 0;
          } else {
            // Caso 3: O.S Ativa / Concluída com baixa
            if (saidasQtd > 0 && estornosQtd >= saidasQtd) {
              // Integralmente estornada no Almoxarifado
              statusConsumo = 'ESTORNADA';
              motivoStatus = 'Item integralmente estornado no Almoxarifado';
              qtdEfetiva = 0;
              valorEfetivo = 0;
            } else if (saidasQtd > 0 && estornosQtd > 0 && estornosQtd < saidasQtd) {
              // Parcialmente estornada
              const saldoLiquido = Math.max(0, saidasQtd - estornosQtd);
              qtdEfetiva = Math.min(qtdOriginal, saldoLiquido);
              valorEfetivo = qtdEfetiva * custoUnit;
              statusConsumo = qtdEfetiva > 0 ? 'APLICADA' : 'ESTORNADA';
              motivoStatus = `Parcialmente estornada (${estornosQtd} un devolvidas ao estoque)`;
            } else {
              // Aplicação plena confirmada
              statusConsumo = 'APLICADA';
              motivoStatus = 'Aplicação confirmada no equipamento';
              qtdEfetiva = qtdOriginal;
              valorEfetivo = valorTotalOrig;
            }
          }

          parts.push({
            key: `${os.id || os.numeroOs}-${idx}`,
            codigo: m.codigo,
            descricao: m.descricao,
            quantidadeOriginal: qtdOriginal,
            quantidadeEfetiva: qtdEfetiva,
            unidade: m.unidade || 'UN',
            custoUnitario: custoUnit,
            valorTotalOriginal: valorTotalOrig,
            valorTotalEfetivo: valorEfetivo,
            osNumero: os.numeroOs,
            osStatus: os.status,
            osTipo: os.tipoManutencao,
            data: os.dataFechamento || os.dataAbertura || '-',
            statusConsumo,
            motivoStatus
          });
        });
      }
    });

    return parts;
  }, [assetOsList, movimentacoesAlmox]);

  // Cálculos consolidados em tempo real
  const totalOsCostFromList = useMemo(() => {
    return assetOsList
      .filter(os => !isOsCancelada(os))
      .reduce((acc, os) => acc + (os.custo || 0), 0);
  }, [assetOsList]);

  // Total gasto em peças considera exclusivamente o consumo líquido efetivo
  const totalPartsCost = useMemo(() => {
    return usedPartsList.reduce((acc, p) => acc + p.valorTotalEfetivo, 0);
  }, [usedPartsList]);

  // Quantidade de unidades de peças com consumo efetivo
  const totalPartsEffectiveCount = useMemo(() => {
    return usedPartsList.reduce((acc, p) => acc + p.quantidadeEfetiva, 0);
  }, [usedPartsList]);

  // Resumo discriminado e auditável de peças por situação (distingue linhas de unidades)
  const partsDetailedSummary = useMemo(() => {
    let linhasEfetivas = 0;
    let unidadesEfetivas = 0;
    let valorEfetivo = 0;

    let linhasEstornadas = 0;
    let unidadesEstornadas = 0;

    let linhasCanceladas = 0;
    let unidadesCanceladas = 0;

    let linhasPendentes = 0;
    let unidadesPendentes = 0;

    usedPartsList.forEach(p => {
      if (p.statusConsumo === 'APLICADA' && p.quantidadeEfetiva > 0) {
        linhasEfetivas++;
        unidadesEfetivas += p.quantidadeEfetiva;
        valorEfetivo += p.valorTotalEfetivo;
      } else if (p.statusConsumo === 'ESTORNADA') {
        linhasEstornadas++;
        unidadesEstornadas += p.quantidadeOriginal;
      } else if (p.statusConsumo === 'CANCELADA') {
        linhasCanceladas++;
        unidadesCanceladas += p.quantidadeOriginal;
      } else if (p.statusConsumo === 'RESERVA_PENDENTE') {
        linhasPendentes++;
        unidadesPendentes += p.quantidadeOriginal;
      }
    });

    const totalLinhasSemConsumo = linhasEstornadas + linhasCanceladas + linhasPendentes;
    const totalUnidadesSemConsumo = unidadesEstornadas + unidadesCanceladas + unidadesPendentes;

    return {
      linhasEfetivas,
      unidadesEfetivas,
      valorEfetivo,
      linhasEstornadas,
      unidadesEstornadas,
      linhasCanceladas,
      unidadesCanceladas,
      linhasPendentes,
      unidadesPendentes,
      totalLinhasSemConsumo,
      totalUnidadesSemConsumo,
      totalLinhasTabela: usedPartsList.length
    };
  }, [usedPartsList]);

  const totalDowntimeHours = useMemo(() => {
    return assetOsList
      .filter(os => !isOsCancelada(os))
      .reduce((acc, os) => acc + (os.tempoParadaHoras || 0), 0);
  }, [assetOsList]);

  const activeOsRunning = useMemo(() => {
    return assetOsList.find(
      os => !isOsCancelada(os) && os.status !== 'CONCLUIDA' && os.status !== 'Concluído'
    );
  }, [assetOsList]);

  // Custo Efetivo de Manutenção Consolidado:
  // Se existirem O.S vinculadas no sistema, calcula exatamente sobre as O.S válidas não-canceladas.
  // Caso não existam O.S mas haja valor acumulado gravado no ativo, utiliza o gravado.
  const effectiveMaintenanceCost = useMemo(() => {
    const hasOsRecords = assetOsList.length > 0;
    if (hasOsRecords) {
      return totalOsCostFromList;
    }
    return asset?.custoTotalManutencaoAcumulado || 0;
  }, [assetOsList, totalOsCostFromList, asset?.custoTotalManutencaoAcumulado]);

  const effectiveTotalOsCount = useMemo(() => {
    const validOs = assetOsList.filter(os => !isOsCancelada(os));
    if (assetOsList.length > 0) {
      return validOs.length;
    }
    return asset?.totalOsRealizadas || 0;
  }, [assetOsList, asset?.totalOsRealizadas]);

  // Helper homologado: identifica se uma O.S foi concluída
  const isOsConcluida = (os: OrdemServico | { status?: string }) => {
    const st = (os.status || '').toUpperCase().trim();
    return st === 'CONCLUIDA' || st === 'CONCLUIDO' || st === 'FINALIZADA' || st === 'ENCERRADA';
  };

  // Métricas de Confiabilidade do Ativo (Padrão SMRP / ISO 55000)
  const assetReliability = useMemo(() => {
    // 1. Filtrar corretivas e emergenciais descartando canceladas
    const corretivas = assetOsList.filter(os => {
      if (isOsCancelada(os)) return false;
      const tipo = (os.tipoManutencao || '').toUpperCase();
      return tipo.includes('CORRET') || tipo.includes('EMERG');
    });
    const falhas = corretivas.length;

    // 2. Separar reparos concluídos de ordens abertas
    const corretivasConcluidas = corretivas.filter(os => isOsConcluida(os));
    const abertas = corretivas.filter(os => !isOsConcluida(os)).length;

    // 3. Reparos concluídos elegíveis para MTTR (duração válida informada)
    // Duração zero explicitamente informada (tempoParadaHoras === 0) é válida.
    // Duração ausente (null/undefined) não é tratada como zero horas para não distorcer a média.
    const reparosElegiveisComDuracao = corretivasConcluidas.filter(os =>
      typeof os.tempoParadaHoras === 'number' && !isNaN(os.tempoParadaHoras)
    );
    const downtime = reparosElegiveisComDuracao.reduce((acc, os) => acc + (os.tempoParadaHoras || 0), 0);
    const numReparosConcluidos = reparosElegiveisComDuracao.length;

    const horasOperacao = 720; // Base nominal estimada de 720 h/mês por ativo operacional
    const mtbf = falhas > 0 ? Math.round((horasOperacao - downtime) / falhas) : 720;

    // MTTR calculado estritamente sobre reparos concluídos elegíveis
    const rawMttr = numReparosConcluidos > 0 ? (downtime / numReparosConcluidos) : 0;
    const mttr = numReparosConcluidos === 0
      ? (falhas === 0 ? 1.5 : 0)
      : (rawMttr > 0 && rawMttr < 0.1 ? Number(rawMttr.toFixed(2)) : Number(rawMttr.toFixed(1)));
    const disp = Number(((mtbf / (mtbf + (rawMttr || 0.1))) * 100).toFixed(1));

    return {
      mtbf,
      mttr,
      rawMttr,
      disp,
      falhas,
      abertas,
      reparosConcluidos: numReparosConcluidos,
      downtime: Math.round(downtime * 100) / 100
    };
  }, [assetOsList]);

  const tcoRatio = useMemo(() => {
    if (!asset?.acquisitionValue || asset.acquisitionValue <= 0) return null;
    return Math.round((effectiveMaintenanceCost / asset.acquisitionValue) * 100);
  }, [asset?.acquisitionValue, effectiveMaintenanceCost]);

  // Histórico Cronológico Consolidado (Timeline)
  const chronologicalTimeline = useMemo(() => {
    if (!asset) return [];

    type TimelineItem = {
      id: string;
      data: string;
      timestamp: number;
      tipo: 'AQUISICAO' | 'OS_CRIADA' | 'OS_CONCLUIDA' | 'OS_CANCELADA' | 'PECA' | 'TRANSFERENCIA' | 'DOCUMENTO' | 'CALIBRACAO';
      titulo: string;
      descricao: string;
      badge?: string;
      color: string;
    };

    const events: TimelineItem[] = [];

    // 1. Data de Aquisição / Instalação
    const aquisicaoData = asset.dataAquisicao || asset.installationDate;
    if (aquisicaoData) {
      events.push({
        id: 'evt-acq',
        data: aquisicaoData,
        timestamp: new Date(aquisicaoData).getTime() || 0,
        tipo: 'AQUISICAO',
        titulo: 'Aquisição e Entrada no Ativo',
        descricao: `Ativo cadastrado no patrimônio com valor ${asset.acquisitionValue ? `R$ ${asset.acquisitionValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'não informado'}. NF: ${asset.notaFiscal || 'N/D'}.`,
        badge: 'PATRIMÔNIO',
        color: 'emerald'
      });
    }

    // 2. Ordens de Serviço
    assetOsList.forEach(os => {
      const openDate = os.dataAbertura;
      if (openDate) {
        events.push({
          id: `evt-os-open-${os.numeroOs}`,
          data: openDate,
          timestamp: new Date(openDate).getTime() || 0,
          tipo: 'OS_CRIADA',
          titulo: `Abertura de O.S #${os.numeroOs} (${os.tipoManutencao || 'Manutenção'})`,
          descricao: `Sintoma: ${os.descricaoOcorrencia || os.descricao || 'Não especificado'}. Técnico: ${os.tecnicoResponsavel || 'Não atribuído'}. Prioridade: ${os.prioridade || 'Normal'}.`,
          badge: `O.S #${os.numeroOs}`,
          color: 'blue'
        });
      }

      if (isOsCancelada(os)) {
        const cancelDate = os.dataFechamento || openDate;

        // Inspeciona com precisão o status real das peças desta O.S específica (Ponto 2)
        const osParts = usedPartsList.filter(p => p.osNumero === os.numeroOs);
        let descricaoCancelamento = `Ordem de serviço cancelada (Efeito líquido: R$ 0,00).`;

        if (osParts.length === 0) {
          descricaoCancelamento = `Ordem de serviço cancelada sem requisição de peças sobressalentes (Efeito líquido: R$ 0,00).`;
        } else {
          const temEstorno = osParts.some(p => p.statusConsumo === 'ESTORNADA');
          const temCancelamentoSemBaixa = osParts.some(p => p.statusConsumo === 'CANCELADA');
          const temParcial = osParts.some(p => p.motivoStatus.includes('Parcialmente estornada'));

          if (temParcial) {
            descricaoCancelamento = `Ordem de serviço cancelada. Estorno parcial comprovado de peças sobressalentes no Almoxarifado (Efeito líquido: R$ 0,00).`;
          } else if (temEstorno && !temCancelamentoSemBaixa) {
            descricaoCancelamento = `Ordem de serviço cancelada. Custos revertidos e saída de peças sobressalentes comprovadamente estornada no Almoxarifado (Efeito líquido: R$ 0,00).`;
          } else if (temCancelamentoSemBaixa && !temEstorno) {
            descricaoCancelamento = `Ordem de serviço cancelada. Reserva liberada e peça não baixada, sem consumo de estoque no Almoxarifado (Efeito líquido: R$ 0,00).`;
          } else {
            descricaoCancelamento = `Ordem de serviço cancelada. Reversão de custos e regularização de peças no Almoxarifado (Efeito líquido: R$ 0,00).`;
          }
        }

        events.push({
          id: `evt-os-cancel-${os.numeroOs}`,
          data: cancelDate,
          timestamp: (new Date(cancelDate).getTime() || 0) + 1000,
          tipo: 'OS_CANCELADA',
          titulo: `Cancelamento de O.S #${os.numeroOs}`,
          descricao: descricaoCancelamento,
          badge: 'CANCELADA',
          color: 'rose'
        });
      } else if (os.status === 'CONCLUIDA' || os.status === 'Concluído') {
        const closeDate = os.dataFechamento || openDate;
        events.push({
          id: `evt-os-close-${os.numeroOs}`,
          data: closeDate,
          timestamp: new Date(closeDate).getTime() || 0,
          tipo: 'OS_CONCLUIDA',
          titulo: `Conclusão de O.S #${os.numeroOs}`,
          descricao: `Serviço concluído com sucesso. Custo efetivo: R$ ${(os.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Tempo de parada: ${os.tempoParadaHoras ? `${os.tempoParadaHoras}h` : '0h'}.`,
          badge: 'CONCLUÍDA',
          color: 'emerald'
        });
      }
    });

    // 3. Peças Utilizadas (inclui na timeline somente peças com aplicação efetiva confirmada)
    usedPartsList.forEach((p, idx) => {
      if (p.data && p.data !== '-' && p.statusConsumo === 'APLICADA' && p.quantidadeEfetiva > 0) {
        events.push({
          id: `evt-part-${idx}`,
          data: p.data,
          timestamp: new Date(p.data).getTime() || 0,
          tipo: 'PECA',
          titulo: `Peça Utilizada: ${p.quantidadeEfetiva}x ${p.descricao}`,
          descricao: `Item requisitado do Almoxarifado (Cód: ${p.codigo}). Custo total: R$ ${p.valorTotalEfetivo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} na O.S #${p.osNumero}.`,
          badge: 'ALMOXARIFADO',
          color: 'amber'
        });
      }
    });

    // 4. Movimentações
    if (asset.movimentacoes && Array.isArray(asset.movimentacoes)) {
      asset.movimentacoes.forEach(m => {
        events.push({
          id: `evt-mov-${m.id}`,
          data: m.data,
          timestamp: new Date(m.data).getTime() || 0,
          tipo: 'TRANSFERENCIA',
          titulo: `Movimentação de Localização / Custódia`,
          descricao: `Transferido para ${m.destinoSala || m.destinoSetor}. Responsável: ${m.destinoResponsavel}. Motivo: ${m.motivo || 'Reorganização operacional'}.`,
          badge: 'MOVIMENTAÇÃO',
          color: 'purple'
        });
      });
    }

    // 5. Documentos
    if (asset.documentos && Array.isArray(asset.documentos)) {
      asset.documentos.forEach(d => {
        events.push({
          id: `evt-doc-${d.id}`,
          data: d.dataEmissao || new Date().toISOString().split('T')[0],
          timestamp: new Date(d.dataEmissao || 0).getTime() || 0,
          tipo: 'DOCUMENTO',
          titulo: `Documento Vinculado: ${d.titulo}`,
          descricao: `Tipo: ${d.tipo}. Nº ${d.numeroDoc || 'N/A'}. ${d.observacoes ? `Obs: ${d.observacoes}` : ''}`,
          badge: d.tipo,
          color: 'slate'
        });
      });
    }

    // Ordenação cronológica decrescente (mais recente primeiro)
    return events.sort((a, b) => b.timestamp - a.timestamp);
  }, [asset, assetOsList, usedPartsList]);

  if (!isOpen || !asset) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoc.titulo || !onUpdateAsset) return;

    try {
      setIsSavingDoc(true);
      const documentEntry: AssetDocument = {
        id: `doc-${Date.now()}`,
        tipo: newDoc.tipo || 'OUTRO',
        titulo: newDoc.titulo,
        numeroDoc: newDoc.numeroDoc,
        dataEmissao: newDoc.dataEmissao || new Date().toISOString().split('T')[0],
        dataValidade: newDoc.dataValidade,
        observacoes: newDoc.observacoes
      };

      const currentDocs = asset.documentos || [];
      const updatedAsset: AssetRecord = {
        ...asset,
        documentos: [...currentDocs, documentEntry]
      };

      await onUpdateAsset(updatedAsset);
      setShowAddDocModal(false);
      setNewDoc({
        tipo: 'NOTA_FISCAL',
        titulo: '',
        numeroDoc: '',
        dataEmissao: new Date().toISOString().split('T')[0],
        dataValidade: '',
        observacoes: ''
      });
    } catch (err) {
      console.error('Erro ao salvar documento no ativo:', err);
    } finally {
      setIsSavingDoc(false);
    }
  };

  const renderStatusBadge = (status: AssetStatus) => {
    if (activeOsRunning) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
          EM MANUTENÇÃO (O.S #{activeOsRunning.numeroOs})
        </span>
      );
    }

    switch (status) {
      case 'ATIVO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            EM OPERAÇÃO / ATIVO
          </span>
        );
      case 'EM_MANUTENCAO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            EM MANUTENÇÃO
          </span>
        );
      case 'PARADO':
      case 'SOBRESSALENTE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/30">
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            PARADO / SOBRESSALENTE
          </span>
        );
      case 'DESATIVADO':
      case 'BAIXADO':
      case 'INATIVO':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            {status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  if (!isOpen || !asset) return null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-2xl max-w-6xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94vh] overflow-hidden">
        
        {/* TOP BAR / BANNER HEADER */}
        <div className="p-4 sm:p-6 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 text-white border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
              <Box size={24} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono text-sm font-black px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 tracking-wider">
                  {asset.tag}
                </span>
                {renderStatusBadge(asset.status)}
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {asset.category.replace(/_/g, ' ')}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                {asset.description}
              </h2>
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                <span className="flex items-center gap-1">
                  <Building2 size={13} className="text-slate-500" />
                  {asset.room} • {getMacroAreaLabel(asset.macroArea)}
                </span>
                {asset.responsavel && (
                  <span className="flex items-center gap-1">
                    <User size={13} className="text-slate-500" />
                    Responsável: <strong className="text-slate-200">{asset.responsavel}</strong>
                  </span>
                )}
                {asset.manufacturer && (
                  <span>
                    Marca: <strong className="text-slate-200">{asset.manufacturer}</strong> {asset.model && `(${asset.model})`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions Header */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenNovaOs && (
              <button
                type="button"
                onClick={() => {
                  onOpenNovaOs(asset.tag);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-950/30 transition cursor-pointer"
                title="Abrir Nova O.S Vinculada a este Ativo"
              >
                <PlusCircle size={15} />
                <span>+ NOVA O.S</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('plaqueta')}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'plaqueta'
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title="Ver Plaqueta de Identificação e QR Code Oficial"
            >
              <QrCode size={15} />
              <span>QR / Plaqueta</span>
            </button>

            {onOpenTransferir && (
              <button
                type="button"
                onClick={() => onOpenTransferir(asset)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                title="Registrar Mudança de Setor ou Responsável"
              >
                <Truck size={15} className="text-amber-400" />
                <span>Transferir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsTermoCautelaOpen(true)}
              className="px-3 py-2 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 hover:text-indigo-100 text-xs font-bold border border-indigo-700/60 flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="Gerar Termo de Cautela e Responsabilidade com Assinatura Digital e PDF"
            >
              <FileSignature size={15} className="text-indigo-400" />
              <span>Termo Cautela</span>
            </button>

            {onEditAsset && (
              <button
                type="button"
                onClick={() => onEditAsset(asset)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                title="Editar Informações Cadastrais"
              >
                <Edit3 size={15} className="text-blue-400" />
                <span>Editar</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
              title="Imprimir Ficha Completa do Ativo"
            >
              <Printer size={16} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 border border-slate-700 transition cursor-pointer"
              title="Fechar Detalhes"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* FINANCIAL & OPERATIONAL SUMMARY KPIS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4 p-4 sm:p-5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100">
          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-750 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Valor de Aquisição
            </span>
            <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {asset.acquisitionValue
                ? `R$ ${asset.acquisitionValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                : 'Não informado'}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {asset.dataAquisicao ? `Comprado em ${asset.dataAquisicao}` : 'Data não registrada'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-750 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Custo Manutenção (Total)
            </span>
            <div className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400">
              R$ {effectiveMaintenanceCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {effectiveTotalOsCount} O.S concluídas / ativas
            </span>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-750 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Peças Almoxarifado
            </span>
            <div className="text-base sm:text-lg font-black text-blue-600 dark:text-blue-400">
              R$ {totalPartsCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {totalPartsEffectiveCount} {totalPartsEffectiveCount === 1 ? 'item aplicado' : 'itens aplicados'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-750 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Tempo Parada (Downtime)
            </span>
            <div className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400">
              {totalDowntimeHours > 0
                ? `${totalDowntimeHours}h`
                : '0h'}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Acumulado em manutenções
            </span>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-750 shadow-xs col-span-2 sm:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Última Manutenção
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
              {asset.lastMaintenanceDate || (assetOsList[0]?.dataFechamento || assetOsList[0]?.dataAbertura) || 'Nenhuma'}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {asset.nextMaintenanceDate ? `Próxima: ${asset.nextMaintenanceDate}` : 'Sem preventiva agendada'}
            </span>
          </div>
        </div>

        {/* CONFIABILIDADE DO ATIVO (SMRP / ISO 55000) */}
        <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-900/40 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-amber-400 shrink-0" />
            <span className="font-bold text-slate-200">Confiabilidade Estimada (SMRP - Base Nominal 720h/mês):</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono">
            <div>
              <span className="text-slate-400 font-sans mr-1 text-[11px]" title="Tempo Médio Entre Falhas (Base Nominal: 720h/mês)">MTBF:</span>
              <strong className="text-amber-400">{assetReliability.mtbf}h</strong>
            </div>
            <div>
              <span className="text-slate-400 font-sans mr-1 text-[11px]" title={`Tempo Médio Para Reparo (${assetReliability.reparosConcluidos} reparos concluídos elegíveis)`}>MTTR:</span>
              <strong className="text-sky-400">{assetReliability.mttr.toString().replace('.', ',')}h</strong>
            </div>
            <div>
              <span className="text-slate-400 font-sans mr-1 text-[11px]" title="Disponibilidade Estimada sobre Base Nominal">Disp. Estimada:</span>
              <strong className="text-emerald-400">{assetReliability.disp}%</strong>
            </div>
            {tcoRatio !== null && (
              <div>
                <span className="text-slate-400 font-sans mr-1 text-[11px]">TCO (Manut./Compra):</span>
                <strong className={tcoRatio > 50 ? 'text-rose-400' : 'text-slate-200'}>
                  {tcoRatio}%
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* NAVIGATION SUBTABS */}
        <div className="px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('visao_geral')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'visao_geral'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FolderOpen size={15} />
            <span>Visão Geral</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manutencoes')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'manutencoes'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Wrench size={15} />
            <span>Manutenções e O.S ({assetOsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pecas')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'pecas'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Package size={15} />
            <span>Peças Utilizadas ({totalPartsEffectiveCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('movimentacoes')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'movimentacoes'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Truck size={15} />
            <span>Movimentações ({asset.movimentacoes?.length || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('documentos')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'documentos'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText size={15} />
            <span>Documentos ({asset.documentos?.length || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('historico')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'historico'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History size={15} />
            <span>Histórico ({chronologicalTimeline.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('plaqueta')}
            className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'plaqueta'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <QrCode size={15} />
            <span>Plaqueta Digital / QR</span>
          </button>
        </div>

        {/* TAB CONTENT CONTAINER */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* ABA 1: VISÃO GERAL */}
          {activeTab === 'visao_geral' && (
            <div className="space-y-6">
              {/* Grid de Informações Técnicas e Cadastrais */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                
                {/* Card: Dados Técnicos */}
                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-750 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700 pb-2">
                    <Zap size={15} className="text-amber-500" />
                    Especificações Técnicas
                  </h4>
                  <div className="grid grid-cols-2 gap-y-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Tensão Elétrica:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.voltage || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Potência:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.power || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">RPM (Rotação):</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.rpm || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Ano Fabricação:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.manufactureYear || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nº de Série:</span>
                      <strong className="text-slate-800 dark:text-slate-200 font-mono">{asset.serialNumber || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Equipamento Pai:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.parentEquipment || 'Nenhum'}</strong>
                    </div>
                  </div>
                </div>

                {/* Card: Localização e Custódia */}
                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-750 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700 pb-2">
                    <MapPin size={15} className="text-emerald-500" />
                    Localização e Custódia
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Macro-Área Operacional:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{getMacroAreaLabel(asset.macroArea)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sala / Ambiente Físico:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.room}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Setor / Departamento:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.setor || 'Operação Geral'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Responsável / Custodiante:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.responsavel || 'Não atribuído'}</strong>
                    </div>
                  </div>
                </div>

                {/* Card: Aquisição e Garantia */}
                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-750 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700 pb-2">
                    <DollarSign size={15} className="text-blue-500" />
                    Aquisição e Garantia
                  </h4>
                  <div className="grid grid-cols-2 gap-y-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Data de Compra:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.dataAquisicao || asset.installationDate || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Valor Aquisição:</span>
                      <strong className="text-slate-800 dark:text-slate-200">
                        {asset.acquisitionValue ? `R$ ${asset.acquisitionValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'N/A'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nota Fiscal (NF):</span>
                      <strong className="text-slate-800 dark:text-slate-200 font-mono">{asset.notaFiscal || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Fornecedor:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.fornecedor || asset.manufacturer || 'N/A'}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Vigência de Garantia:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{asset.warrantyExpiry || asset.dataFimGarantia || 'Não especificada'}</strong>
                    </div>
                  </div>
                </div>

              </div>

              {/* Conformidade e Calibração */}
              <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={24} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                      Conformidade e Calibração Periódica
                    </h5>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {asset.necessitaCalibracao
                        ? 'Este equipamento requer controle metrológico e calibração periódica certificada.'
                        : 'Equipamento não classificado para exigência de calibração metrológica.'}
                    </p>
                  </div>
                </div>
                {asset.necessitaCalibracao && (
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                    <div>
                      <span className="text-slate-400 block">Última Calibração:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{asset.dataUltimaCalibracao || 'Nenhum laudo'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Próxima Calibração:</span>
                      <span className="font-bold text-amber-600 dark:text-amber-400">{asset.dataProximaCalibracao || 'A definir'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Certificado:</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{asset.certificadoCalibracao || 'S/N'}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Observações e Descrição Completa */}
              {(asset.notes || asset.especificacoes) && (
                <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Ficha Descritiva e Observações de Engenharia
                  </h5>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {asset.especificacoes || asset.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ABA 2: MANUTENÇÕES & ORDENS DE SERVIÇO */}
          {activeTab === 'manutencoes' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Histórico Oficial de Ordens de Serviço
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Interligado em tempo real com a coleção oficial de O.S da fábrica.
                  </p>
                </div>
                {onOpenNovaOs && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNovaOs(asset.tag);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer self-start sm:self-auto"
                  >
                    <PlusCircle size={14} />
                    <span>+ Abrir Nova O.S para este Ativo</span>
                  </button>
                )}
              </div>

              {assetOsList.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-750">
                  <Wrench size={36} className="mx-auto text-slate-400 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nenhuma Ordem de Serviço registrada para este ativo
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    Quando este ativo sofrer intervenção preventiva ou corretiva, as O.S aparecerão automaticamente aqui.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-750 rounded-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="p-3">Nº O.S</th>
                          <th className="p-3">Tipo</th>
                          <th className="p-3">Abertura</th>
                          <th className="p-3">Sintoma / Descrição</th>
                          <th className="p-3">Técnico</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Downtime</th>
                          <th className="p-3 text-right">Custo Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                        {assetOsList.map(os => (
                          <tr key={os.id || os.numeroOs} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                              #{os.numeroOs}
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {os.tipoManutencao || 'Geral'}
                              </span>
                            </td>
                            <td className="p-3 text-slate-600 dark:text-slate-400">
                              {os.dataAbertura || '-'}
                            </td>
                            <td className="p-3 max-w-xs truncate text-slate-800 dark:text-slate-200" title={os.descricaoOcorrencia || os.descricao}>
                              {os.descricaoOcorrencia || os.descricao || 'Sem descrição'}
                            </td>
                            <td className="p-3 text-slate-600 dark:text-slate-400">
                              {os.tecnicoResponsavel || 'Não atribuído'}
                            </td>
                            <td className="p-3">
                              {isOsCancelada(os) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                  <X size={10} /> Cancelada
                                </span>
                              ) : os.status === 'CONCLUIDA' || os.status === 'Concluído' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <CheckCircle2 size={10} /> Concluída
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  <Clock size={10} /> {os.status}
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-right text-slate-600 dark:text-slate-400">
                              {isOsCancelada(os) ? '-' : (os.tempoParadaHoras ? `${os.tempoParadaHoras}h` : '-')}
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900 dark:text-white">
                              {isOsCancelada(os) ? (
                                <div>
                                  <span className="line-through text-slate-400 text-[11px] font-normal block">
                                    R$ {(os.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 block">
                                    R$ 0,00 (Cancelada)
                                  </span>
                                </div>
                              ) : (
                                `R$ ${(os.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 3: PEÇAS UTILIZADAS (ALMOXARIFADO) */}
          {activeTab === 'pecas' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Histórico de Consumo de Peças e Materiais
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Peças requisitadas no módulo de Almoxarifado aplicadas nas manutenções deste equipamento.
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold px-3 py-1 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded-lg border border-blue-200 dark:border-blue-800 inline-block">
                    Consumo Efetivo em Peças: <strong>R$ {totalPartsCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong> ({partsDetailedSummary.unidadesEfetivas} {partsDetailedSummary.unidadesEfetivas === 1 ? 'unidade' : 'unidades'} em {partsDetailedSummary.linhasEfetivas} {partsDetailedSummary.linhasEfetivas === 1 ? 'manutenção' : 'manutenções'})
                  </div>
                  {partsDetailedSummary.totalLinhasSemConsumo > 0 && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {partsDetailedSummary.totalLinhasSemConsumo} {partsDetailedSummary.totalLinhasSemConsumo === 1 ? 'registro sem consumo' : 'registros sem consumo'} deduzidos ({partsDetailedSummary.linhasEstornadas} {partsDetailedSummary.linhasEstornadas === 1 ? 'estorno' : 'estornos'} no Almoxarifado, {partsDetailedSummary.linhasCanceladas} {partsDetailedSummary.linhasCanceladas === 1 ? 'cancelamento' : 'cancelamentos'}) mantidos para auditoria
                    </span>
                  )}
                </div>
              </div>

              {usedPartsList.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-750">
                  <Package size={36} className="mx-auto text-slate-400 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nenhum componente ou sobressalente consumido até o momento
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    Itens baixados pelo Almoxarifado nas O.S deste ativo serão contabilizados automaticamente aqui.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-750 rounded-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="p-3">Código Almoxarifado</th>
                          <th className="p-3">Descrição da Peça</th>
                          <th className="p-3 text-center">Quantidade</th>
                          <th className="p-3 text-right">Custo Unitário</th>
                          <th className="p-3 text-right">Custo Efetivo</th>
                          <th className="p-3 text-center">O.S Vinculada</th>
                          <th className="p-3 text-center">Situação</th>
                          <th className="p-3">Data Aplicação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                        {usedPartsList.map(item => (
                          <tr key={item.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="p-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                              {item.codigo}
                            </td>
                            <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">
                              <div>{item.descricao}</div>
                              {item.motivoStatus && (
                                <span className="text-[10px] text-slate-400 block font-normal">
                                  {item.motivoStatus}
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              {item.statusConsumo === 'APLICADA' ? (
                                <>
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {item.quantidadeEfetiva}
                                  </span>{' '}
                                  <span className="text-[10px] text-slate-400">{item.unidade}</span>
                                </>
                              ) : (
                                <div>
                                  <span className="line-through text-slate-400 text-xs">
                                    {item.quantidadeOriginal} {item.unidade}
                                  </span>
                                  <span className="block text-[10px] font-bold text-slate-500">
                                    0 un efetiva
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-right text-slate-600 dark:text-slate-400">
                              R$ {item.custoUnitario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900 dark:text-white">
                              {item.statusConsumo === 'APLICADA' ? (
                                `R$ ${item.valorTotalEfetivo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                              ) : (
                                <div>
                                  <span className="line-through text-slate-400 text-[11px] font-normal block">
                                    R$ {item.valorTotalOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                  <span className="text-slate-500 text-xs block font-bold">
                                    R$ 0,00
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                #{item.osNumero}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              {item.statusConsumo === 'APLICADA' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <CheckCircle2 size={10} /> Confirmada
                                </span>
                              ) : item.statusConsumo === 'ESTORNADA' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" title={item.motivoStatus}>
                                  <RotateCcw size={10} /> Estornada
                                </span>
                              ) : item.statusConsumo === 'CANCELADA' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20" title={item.motivoStatus}>
                                  <X size={10} /> Cancelada
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20" title={item.motivoStatus}>
                                  <Clock size={10} /> Reserva
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-slate-600 dark:text-slate-400">
                              {item.data}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-50 dark:bg-slate-800/60 font-bold border-t border-slate-200 dark:border-slate-700">
                        <tr>
                          <td colSpan={2} className="p-3 text-slate-800 dark:text-slate-200">
                            Total Líquido Efetivo:
                          </td>
                          <td className="p-3 text-center text-slate-900 dark:text-white">
                            {partsDetailedSummary.unidadesEfetivas} {partsDetailedSummary.unidadesEfetivas === 1 ? 'unidade' : 'unidades'}
                          </td>
                          <td className="p-3"></td>
                          <td className="p-3 text-right text-blue-600 dark:text-blue-400">
                            R$ {totalPartsCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td colSpan={3} className="p-3 text-slate-500 dark:text-slate-400 font-normal text-[10px]">
                            {partsDetailedSummary.totalLinhasSemConsumo > 0 ? (
                              <span>
                                {partsDetailedSummary.totalLinhasSemConsumo} registros deduzidos ({partsDetailedSummary.unidadesEstornadas} un estornadas, {partsDetailedSummary.unidadesCanceladas} un canceladas sem baixa)
                              </span>
                            ) : (
                              'Aplicação confirmada'
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 4: MOVIMENTAÇÕES E TRANSFERÊNCIAS */}
          {activeTab === 'movimentacoes' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Histórico de Transferências e Mudanças Físicas
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Rastreie todas as trocas de ambiente, macro-área ou custodiante responsável.
                  </p>
                </div>
                {onOpenTransferir && (
                  <button
                    type="button"
                    onClick={() => onOpenTransferir(asset)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer self-start sm:self-auto"
                  >
                    <Truck size={14} />
                    <span>+ Registrar Nova Movimentação</span>
                  </button>
                )}
              </div>

              {(!asset.movimentacoes || asset.movimentacoes.length === 0) ? (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-750">
                  <Truck size={36} className="mx-auto text-slate-400 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nenhuma movimentação registrada
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    O ativo permanece em sua localização original ({asset.room}). Use o botão acima para registrar transferências.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {asset.movimentacoes.map((mov, idx) => (
                    <div
                      key={mov.id || idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-750 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                            {mov.data}
                          </span>
                          <span className="text-xs text-slate-400">
                            Registrado por: <strong>{mov.usuarioRegistro || 'Sistema'}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mt-2">
                          <span className="text-slate-500 font-normal">{mov.origemSala || 'Origem Inicial'}</span>
                          <ArrowRight size={14} className="text-amber-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">{mov.destinoSala}</span>
                          {mov.destinoSetor && (
                            <span className="text-xs font-normal text-slate-400">({mov.destinoSetor})</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>Motivo:</strong> {mov.motivo}
                        </p>
                      </div>

                      <div className="text-right sm:border-l sm:border-slate-200 dark:sm:border-slate-700 sm:pl-4 text-xs">
                        <span className="text-slate-400 block">Novo Responsável:</span>
                        <strong className="text-slate-800 dark:text-slate-200">{mov.destinoResponsavel}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 5: DOCUMENTOS */}
          {activeTab === 'documentos' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Documentação Técnica e Arquivos do Ativo
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Notas fiscais, manuais de instrução, certificados de calibração e termos de garantia.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setIsTermoCautelaOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                    title="Emitir Termo de Responsabilidade e Cautela de Ativo com Assinatura Touch"
                  >
                    <FileSignature size={14} />
                    <span>Emitir Termo de Cautela</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddDocModal(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <PlusCircle size={14} />
                    <span>+ Adicionar Documento</span>
                  </button>
                </div>
              </div>

              {(!asset.documentos || asset.documentos.length === 0) ? (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-750">
                  <FileText size={36} className="mx-auto text-slate-400 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nenhum documento anexado ao ativo
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                    Cadastre notas fiscais, manuais de operação e certificados de calibração para manter o prontuário completo.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {asset.documentos.map((doc, idx) => (
                    <div
                      key={doc.id || idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-750 flex items-start gap-3"
                    >
                      <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/20 shrink-0">
                        <FileCheck size={20} />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {doc.tipo}
                          </span>
                          {doc.dataEmissao && (
                            <span className="text-[10px] text-slate-400">Emissão: {doc.dataEmissao}</span>
                          )}
                        </div>
                        <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {doc.titulo}
                        </h5>
                        {doc.numeroDoc && (
                          <p className="text-[11px] font-mono text-slate-500">Nº: {doc.numeroDoc}</p>
                        )}
                        {doc.observacoes && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                            {doc.observacoes}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 6: HISTÓRICO CRONOLÓGICO */}
          {activeTab === 'historico' && (
            <div className="space-y-4">
              <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Linha do Tempo Completa do Ativo
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Consolidação cronológica automática de aquisição, manutenções, peças e movimentações.
                </p>
              </div>

              {chronologicalTimeline.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-750">
                  <History size={36} className="mx-auto text-slate-400 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nenhum evento registrado no ciclo de vida
                  </p>
                </div>
              ) : (
                <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {chronologicalTimeline.map((item, idx) => (
                    <div key={item.id || idx} className="relative group">
                      {/* Timeline Dot */}
                      <span className="absolute -left-6 top-1.5 w-3 h-3 rounded-full bg-amber-500 ring-4 ring-white dark:ring-slate-900 shadow-sm" />
                      
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-750 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {item.titulo}
                            </span>
                            {item.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-slate-400">
                            {item.data}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.descricao}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 7: PLAQUETA DIGITAL / QR CODE */}
          {activeTab === 'plaqueta' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Plaqueta Digital de Identificação Física
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Padrão oficial para impressão, plastificação e fixação metálica no equipamento.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 text-xs font-bold flex items-center gap-2 shadow-md hover:opacity-90 transition cursor-pointer"
                >
                  <Printer size={15} />
                  <span>Imprimir Plaqueta</span>
                </button>
              </div>

              {/* Printable Physical Plaque Layout */}
              <div className="max-w-md mx-auto bg-white text-slate-950 border-2 border-slate-900 rounded-2xl p-5 shadow-xl">
                {/* Header Plaque */}
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-3">
                  <div>
                    <div className="text-xs font-black tracking-wider uppercase text-slate-900">
                      CAPRI NEXUS • Capricornio
                    </div>
                    <div className="text-[10px] text-slate-600 font-bold">
                      SISTEMA DE GESTÃO PATRIMONIAL E MANUTENÇÃO
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black px-2 py-0.5 bg-slate-950 text-white rounded">
                      QR CODE ATIVO
                    </span>
                  </div>
                </div>

                {/* Big Code & QR Display */}
                <div className="bg-slate-100 p-3 rounded-xl border border-slate-300 flex items-center justify-between mb-3">
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">
                      CÓDIGO DE IDENTIFICAÇÃO / TAG
                    </span>
                    <span className="text-2xl font-black font-mono tracking-widest text-slate-950">
                      {asset.tag}
                    </span>
                    <span className="text-[10px] text-slate-600 block mt-0.5">
                      {asset.category.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex flex-col items-center bg-white p-1.5 rounded-lg border border-slate-300 shadow-xs">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=6&data=${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : 'https://talos-capricornio-app.web.app'}/#/ativo/${encodeURIComponent(asset.tag)}`)}`}
                      alt={`QR Code ${asset.tag}`}
                      className="w-20 h-20 object-contain"
                    />
                    <span className="text-[8px] font-mono font-bold text-slate-600 mt-1">
                      {asset.tag}
                    </span>
                  </div>
                </div>

                {/* Technical Specs List */}
                <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                  <div className="col-span-2 bg-slate-50 p-2 rounded border border-slate-200">
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Descrição do Bem</span>
                    <strong className="text-slate-900 leading-tight block">{asset.description}</strong>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Marca / Fabricante</span>
                    <span className="font-bold text-slate-900">{asset.manufacturer || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Modelo</span>
                    <span className="font-bold text-slate-900">{asset.model || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Nº de Série</span>
                    <span className="font-mono font-bold text-slate-900">{asset.serialNumber || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Localização / Sala</span>
                    <span className="font-bold text-slate-900">{asset.room}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Tensão / Potência</span>
                    <span className="font-bold text-slate-900">
                      {asset.voltage} {asset.power ? `• ${asset.power}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-500 block">Status Operacional</span>
                    <span className="font-bold text-slate-900">{asset.status}</span>
                  </div>
                </div>

                {/* Footer Warning */}
                <div className="text-center border-t border-slate-300 pt-2">
                  <span className="text-[8px] text-slate-500 uppercase tracking-wider font-semibold">
                    Propriedade industrial exclusiva • Não remover ou danificar esta identificação
                  </span>
                </div>
              </div>

              {/* Painel de Acesso Rápido da Ficha Digital & QR Code */}
              <div className="max-w-md mx-auto bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Ficha Digital do Ativo (Mobile-First)
                  </span>
                  <a
                    href={`${typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.startsWith('192.168.')) ? window.location.origin : 'https://capri-nexus.vercel.app'}/#/ativo/${encodeURIComponent(asset.tag)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <span>Testar Ficha</span>
                    <ExternalLink size={13} />
                  </a>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-700 dark:text-slate-300 truncate">
                  {`${typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.startsWith('192.168.')) ? window.location.origin : 'https://capri-nexus.vercel.app'}/#/ativo/${encodeURIComponent(asset.tag)}`}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.startsWith('192.168.')) ? window.location.origin : 'https://capri-nexus.vercel.app'}/#/ativo/${encodeURIComponent(asset.tag)}`);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-650 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    <span>{copiedLink ? 'Link Copiado!' : 'Copiar Link'}</span>
                  </button>

                  <a
                    href={`https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=15&data=${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : 'https://talos-capricornio-app.web.app'}/#/ativo/${encodeURIComponent(asset.tag)}`)}`}
                    download={`QRCode_${asset.tag}.png`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-650 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Baixar QR (PNG)</span>
                  </a>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* FOOTER ACTION BAR */}
        <div className="p-4 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>ID do Sistema: <strong className="font-mono text-slate-700 dark:text-slate-300">{asset.id}</strong></span>
            <span>•</span>
            <span>TAG Oficial: <strong className="font-mono text-amber-600 dark:text-amber-400">{asset.tag}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Fechar Painel
            </button>
          </div>
        </div>

      </div>

      {/* MODAL SECUNDÁRIO: ADICIONAR DOCUMENTO */}
      {showAddDocModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText size={16} className="text-blue-500" />
                Vincular Novo Documento ao Ativo
              </h3>
              <button
                type="button"
                onClick={() => setShowAddDocModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDocument} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Documento *
                </label>
                <select
                  value={newDoc.tipo}
                  onChange={e => setNewDoc({ ...newDoc, tipo: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                >
                  <option value="NOTA_FISCAL">Nota Fiscal (NF)</option>
                  <option value="MANUAL">Manual de Instruções / Fabricante</option>
                  <option value="CERTIFICADO">Certificado de Calibração</option>
                  <option value="GARANTIA">Termo de Garantia</option>
                  <option value="LAUDO">Laudo Técnico / Vistoria</option>
                  <option value="OUTRO">Outro Documento</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título do Documento *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: NF de Compra Pinhalense, Certificado RBC 2026..."
                  value={newDoc.titulo}
                  onChange={e => setNewDoc({ ...newDoc, titulo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Número do Documento
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: NF-e 45210"
                    value={newDoc.numeroDoc}
                    onChange={e => setNewDoc({ ...newDoc, numeroDoc: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Data de Emissão
                  </label>
                  <input
                    type="date"
                    value={newDoc.dataEmissao}
                    onChange={e => setNewDoc({ ...newDoc, dataEmissao: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Observações / Dados Adicionais
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalhes ou link do arquivo na rede..."
                  value={newDoc.observacoes}
                  onChange={e => setNewDoc({ ...newDoc, observacoes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddDocModal(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingDoc}
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Check size={14} />
                  <span>{isSavingDoc ? 'Salvando...' : 'Salvar Documento'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Termo de Cautela e Responsabilidade com Assinatura Digital */}
      <TermoCautelaModal
        isOpen={isTermoCautelaOpen}
        onClose={() => setIsTermoCautelaOpen(false)}
        asset={asset}
      />

    </div>,
    document.body
  );
};

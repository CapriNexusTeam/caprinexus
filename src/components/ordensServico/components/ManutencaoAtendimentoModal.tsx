// src/components/ordensServico/components/ManutencaoAtendimentoModal.tsx - Atendimento Técnico, Gestão de Peças com Baixa no Almoxarifado e Fechamento de O.S
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { OsStatusGiroflex } from '../../manutencao/OsStatusGiroflex';
import { 
  X, 
  Wrench, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  User, 
  Building2, 
  Package, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  Search,
  Check,
  Sparkles,
  Play,
  History,
  Send,
  MessageSquare,
  FileText,
  RotateCcw
} from 'lucide-react';
import { 
  OrdemServico, 
  OsMaterialItem, 
  OsStatus,
  OsLogEntry,
  OsChecklistItem,
  OsAssinaturaDigital
} from '../types';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { manutencaoService } from '../../../services/manutencaoService';
import { almoxarifadoService } from '../../../services/almoxarifadoService';
import { AlmoxarifadoItem } from '../../../types/almoxarifadoTypes';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { OsChecklistExecution } from './OsChecklistExecution';
import { OsDigitalSignaturePad } from './OsDigitalSignaturePad';

interface ManutencaoAtendimentoModalProps {
  isOpen: boolean;
  order: OrdemServico | null;
  onClose: () => void;
  onSuccess?: () => void;
  onOpenFicha?: (order: OrdemServico) => void;
}

const formatarDataBr = (val?: string) => {
  if (!val) return '—';
  if (val.includes('/')) return val;
  try {
    const parts = val.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
    }
  } catch {
    // fallback
  }
  return val;
};

const formatarDataHora = (val?: string) => {
  if (!val) return '';
  // Se for apenas data civil (ex: YYYY-MM-DD), formata diretamente sem recuo de fuso horário
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return formatarDataBr(val);
  }
  try {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const ano = d.getFullYear();
      const hora = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dia}/${mes}/${ano} às ${hora}:${min}`;
    }
  } catch {
    // fallback
  }
  return '';
};

const calcularTempoDecorrido = (dataInicio?: string, dataFim?: string): string => {
  if (!dataInicio) return '0 min';
  try {
    const inicio = new Date(dataInicio).getTime();
    const fim = dataFim ? new Date(dataFim).getTime() : Date.now();
    const diffMs = fim - inicio;
    if (diffMs <= 0) return 'Recém iniciada';
    const totalMin = Math.floor(diffMs / (1000 * 60));
    const horas = Math.floor(totalMin / 60);
    const min = totalMin % 60;
    if (horas === 0) return `${min} min`;
    return `${horas}h ${min}min`;
  } catch {
    return '—';
  }
};

const limparNomeEquipamento = (nome?: string) => {
  if (!nome) return 'Equipamento não especificado';
  return nome.replace(/^\[.*?\]\s*/, '').trim();
};

export const ManutencaoAtendimentoModal: React.FC<ManutencaoAtendimentoModalProps> = ({
  isOpen,
  order,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const isAdmin = String(user?.role || '').toLowerCase() === 'admin' || (user as any)?.isAdmin === true;
  const isAlreadyClosed = order?.status === 'CONCLUIDA' || order?.status === 'Concluído';
  const isAlreadyCancelled = order?.status === 'CANCELADA' || order?.status === 'Cancelado';
  const isReadOnly = isAlreadyClosed || isAlreadyCancelled;

  // Estados do Formulário Técnico
  const [status, setStatus] = useState<OsStatus>('EM_EXECUCAO');
  const [acoesRealizadas, setAcoesRealizadas] = useState('');
  const [erroAcoes, setErroAcoes] = useState(false);
  const [causaRaiz, setCausaRaiz] = useState('Desgaste Natural por Uso');
  const [tempoParadaHoras, setTempoParadaHoras] = useState<number>(0);
  
  // Custos: Almoxarifado + Outros Custos Formatados em Real (R$)
  const [custoOutros, setCustoOutros] = useState<number>(0);
  const [custoOutrosTexto, setCustoOutrosTexto] = useState<string>('');

  // Caixinha Habilitadora de Peças do Almoxarifado
  const [precisaPecasAlmox, setPrecisaPecasAlmox] = useState<boolean>(false);
  const [pecasUtilizadas, setPecasUtilizadas] = useState<OsMaterialItem[]>([]);

  // Checklist de Inspeção Parametrizado & Assinaturas Digitais
  const [checklistExecucao, setChecklistExecucao] = useState<OsChecklistItem[]>([]);
  const [assinaturaTecnico, setAssinaturaTecnico] = useState<OsAssinaturaDigital | undefined>(undefined);
  const [assinaturaSupervisor, setAssinaturaSupervisor] = useState<OsAssinaturaDigital | undefined>(undefined);

  // Pop-up Modal Dedicado de Seleção de Peças
  const [isSeletorPecasModalOpen, setIsSeletorPecasModalOpen] = useState(false);
  const [almoxarifadoItens, setAlmoxarifadoItens] = useState<AlmoxarifadoItem[]>([]);
  const [selectedItemAlmox, setSelectedItemAlmox] = useState<AlmoxarifadoItem | null>(null);
  const [searchPecaQuery, setSearchPecaQuery] = useState('');
  const [qtdPecaInput, setQtdPecaInput] = useState<string>(''); // Começa vazio conforme áudio!
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isModalConclusaoOpen, setIsModalConclusaoOpen] = useState(false);
  const [pecaParaRemoverConfirm, setPecaParaRemoverConfirm] = useState<{ index: number; item: OsMaterialItem } | null>(null);
  const [isConfirmCancelamentoOpen, setIsConfirmCancelamentoOpen] = useState(false);

  // Nome formatado do técnico logado
  const loggedUserName = useMemo(() => {
    if (user?.username) return user.username.replace(/\s*\(.*\)$/, '').trim();
    if (user?.email) return user.email;
    return 'Técnico de Manutenção';
  }, [user]);

  // Pop-up de Histórico e Auditoria de Logs da O.S (!)
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [novoApontamentoTexto, setNovoApontamentoTexto] = useState('');
  const [isSalvandoApontamento, setIsSalvandoApontamento] = useState(false);

  // Linha do tempo consolidada com dados de data/hora, usuário e ações
  const timelineLogs = useMemo(() => {
    if (!order) return [];

    const list: OsLogEntry[] = [];

    const explicitLogs = (order.historicoLogs && Array.isArray(order.historicoLogs)) ? order.historicoLogs : [];
    const hasExplicitAbertura = explicitLogs.some(l => l.tipo === 'abertura' || l.acao?.toLowerCase().includes('abertura'));
    const hasExplicitInicio = explicitLogs.some(l => l.tipo === 'inicio' || l.acao?.toLowerCase().includes('início') || l.acao?.toLowerCase().includes('inicio'));
    const hasExplicitConclusao = explicitLogs.some(l => l.tipo === 'conclusao' || l.acao?.toLowerCase().includes('conclusão') || l.acao?.toLowerCase().includes('fechamento'));
    const hasExplicitCancelamento = explicitLogs.some(l => l.tipo === 'cancelamento' || l.acao?.toLowerCase().includes('cancelamento'));

    // 1. Abertura (apenas se não houver no histórico gravado)
    if (!hasExplicitAbertura && (order.dataAbertura || order.criadoEm)) {
      list.push({
        id: 'log-abertura-auto',
        dataHora: order.criadoEm || order.dataAbertura,
        usuario: order.solicitante || order.abertoPor || 'Operação',
        acao: `Abertura da O.S #${order.numeroOs}`,
        detalhes: `Ordem cadastrada como "${order.tipoManutencao || 'Manutenção'}" para o equipamento "${limparNomeEquipamento(order.equipamento)}". Setor: ${order.departamento || order.setor || 'Armazém'}. Ocorrência: "${order.descricaoOcorrencia || 'Sem descrição informada'}".`,
        tipo: 'abertura'
      });
    }

    // 2. Início do Atendimento Técnico (apenas se não houver no histórico gravado)
    if (!hasExplicitInicio && order.dataInicioAtendimento) {
      list.push({
        id: 'log-inicio-auto',
        dataHora: order.dataInicioAtendimento,
        usuario: order.tecnicoResponsavel || order.responsavel || 'Técnico de Manutenção',
        acao: 'Início Técnico do Atendimento',
        detalhes: `Técnico iniciou os trabalhos operacionais no equipamento.`,
        tipo: 'inicio'
      });
    }

    // 3. Peças Utilizadas
    if (order.pecasUtilizadas && order.pecasUtilizadas.length > 0) {
      order.pecasUtilizadas.forEach((p, idx) => {
        list.push({
          id: `log-peca-auto-${idx}`,
          dataHora: order.atualizadoEm || order.dataFechamento || order.dataAbertura,
          usuario: order.tecnicoResponsavel || 'Almoxarifado',
          acao: `Aplicação de Peça: ${p.descricao}`,
          detalhes: `Código: ${p.codigo} • Quantidade: ${p.quantidade} ${p.unidade || 'UN'} • Custo: R$ ${(p.valorTotal || (p.quantidade * p.custoUnitario) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}${p.baixadaNoAlmoxarifado ? ' (Baixa confirmada no Almoxarifado)' : ''}`,
          tipo: 'peca'
        });
      });
    }

    // 4. Conclusão da Ordem (apenas se não houver no histórico gravado)
    const stUpper = (order.status || '').toUpperCase();
    if (!hasExplicitConclusao && (stUpper === 'CONCLUIDA' || stUpper === 'CONCLUÍDO' || order.dataFechamento)) {
      list.push({
        id: 'log-conclusao-auto',
        dataHora: order.dataFechamento || order.atualizadoEm || order.dataAbertura,
        usuario: order.tecnicoResponsavel || order.responsavel || 'Técnico de Manutenção',
        acao: 'Conclusão e Fechamento da O.S',
        detalhes: `Ações realizadas: "${order.acoesRealizadas || order.solucaoAplicada || 'Reparo concluído'}". Causa raiz: "${order.causaRaiz || 'Desgaste Natural por Uso'}". Custo total consolidado: R$ ${(order.custo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Downtime: ${order.tempoParadaHoras || 0}h.`,
        tipo: 'conclusao'
      });
    }

    // 5. Cancelamento (apenas se não houver no histórico gravado)
    if (!hasExplicitCancelamento && (stUpper === 'CANCELADA' || stUpper === 'CANCELADO')) {
      list.push({
        id: 'log-cancelamento-auto',
        dataHora: order.atualizadoEm || order.dataAbertura,
        usuario: order.responsavel || 'Administrador',
        acao: 'Cancelamento da O.S',
        detalhes: `Ordem de serviço cancelada com estorno de itens no almoxarifado.`,
        tipo: 'cancelamento'
      });
    }

    // 6. Logs explícitos gravados em order.historicoLogs
    explicitLogs.forEach(entry => {
      const jaExiste = list.some(item => item.id === entry.id || (item.acao === entry.acao && Math.abs(new Date(item.dataHora).getTime() - new Date(entry.dataHora).getTime()) < 3000));
      if (!jaExiste) {
        list.push(entry);
      }
    });

    // Ordenação do mais recente para o mais antigo
    return list.sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime());
  }, [order]);

  const handleAdicionarApontamento = async () => {
    if (!novoApontamentoTexto.trim() || !order) return;
    setIsSalvandoApontamento(true);
    try {
      await manutencaoService.adicionarLogOrdem(order.id, {
        usuario: loggedUserName,
        acao: 'Apontamento Técnico',
        detalhes: novoApontamentoTexto.trim(),
        tipo: 'apontamento'
      });
      setNovoApontamentoTexto('');
      notify.success('Apontamento adicionado ao histórico da O.S.', 'Log Registrado');
    } catch (err: any) {
      notify.error('Não foi possível salvar o apontamento: ' + err?.message, 'Erro ao Salvar');
    } finally {
      setIsSalvandoApontamento(false);
    }
  };

  // Carrega dados do Almoxarifado (Restrito exclusivamente ao Almoxarifado do Armazém conforme regra oficial)
  useEffect(() => {
    if (isOpen) {
      try {
        const itens = almoxarifadoService.getItens('armazem');
        setAlmoxarifadoItens(itens);
      } catch (err) {
        console.warn('Erro ao carregar itens do almoxarifado do armazém:', err);
      }
    }
  }, [isOpen]);

  // Carrega dados da O.S selecionada
  useEffect(() => {
    if (order) {
      setStatus(order.status || 'EM_EXECUCAO');
      setAcoesRealizadas(order.acoesRealizadas || order.solucaoAplicada || '');
      setErroAcoes(false);
      setCausaRaiz(order.causaRaiz || 'Desgaste Natural por Uso');

      // Se a máquina foi registrada como parada, calcula tempo decorrido
      if (order.maquinaParada) {
        if (order.tempoParadaHoras && order.tempoParadaHoras > 0) {
          setTempoParadaHoras(order.tempoParadaHoras);
        } else {
          let diffHours = 0.5;
          const refData = order.dataInicioAtendimento || order.dataAbertura;
          if (refData) {
            try {
              const d = new Date(refData);
              if (!isNaN(d.getTime())) {
                const ms = Date.now() - d.getTime();
                const h = ms / (1000 * 60 * 60);
                if (h > 0) diffHours = Math.max(0.1, Number(h.toFixed(1)));
              }
            } catch {
              diffHours = 0.5;
            }
          }
          setTempoParadaHoras(diffHours);
        }
      } else {
        setTempoParadaHoras(order.tempoParadaHoras || 0);
      }

      // Outros Custos Formatados em Moeda Brasileira (R$)
      const valorOutros = Number(order.custoOutros || (order.custoMaoDeObra ? order.custoMaoDeObra + (order.custoTerceiros || 0) : 0));
      setCustoOutros(valorOutros);
      setCustoOutrosTexto(valorOutros > 0 ? valorOutros.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');

      // Verificação das Peças
      if (order.pecasUtilizadas && order.pecasUtilizadas.length > 0) {
        setPrecisaPecasAlmox(true);
        setPecasUtilizadas([...order.pecasUtilizadas]);
      } else if (order.pecasRequisitadas && order.pecasRequisitadas.length > 0) {
        setPrecisaPecasAlmox(true);
        const itensAlmox = almoxarifadoService.getItens('armazem');
        const preenchidas: OsMaterialItem[] = order.pecasRequisitadas.map((req, idx) => {
          const itemAlmox = itensAlmox.find(i => i.id === req.itemId || (i.codigo === req.codigo && (i.area || 'armazem') === 'armazem'));
          const custoUnit = Number(itemAlmox?.custoUnitario || itemAlmox?.custoMedio || 0);
          return {
            id: `peca_req_${order.numeroOs || 'os'}_${idx}_${Date.now()}`,
            itemId: req.itemId || itemAlmox?.id || req.codigo,
            codigo: req.codigo,
            descricao: req.descricao,
            quantidade: req.quantidade,
            unidade: req.unidade || itemAlmox?.unidade || 'UN',
            custoUnitario: custoUnit,
            valorTotal: custoUnit * req.quantidade,
            baixadaNoAlmoxarifado: false
          };
        });
        setPecasUtilizadas(preenchidas);
      } else {
        setPrecisaPecasAlmox(false);
        setPecasUtilizadas([]);
      }

      // Checklist Técnico & Assinaturas
      if (order.checklistExecucao && order.checklistExecucao.length > 0) {
        setChecklistExecucao(order.checklistExecucao);
      } else {
        const itensPadrao: OsChecklistItem[] = [
          { id: 'chk-1', descricao: 'Inspeção visual de fixações mecânicas, carenagens e proteções NR-12', status: 'PENDENTE' },
          { id: 'chk-2', descricao: 'Verificação de vibração, temperatura e ruídos operacionais de mancais/motores', status: 'PENDENTE' },
          { id: 'chk-3', descricao: 'Checagem de estanqueidade contra vazamentos de óleo, água ou ar comprimido', status: 'PENDENTE' },
          { id: 'chk-4', descricao: 'Limpeza técnica dos componentes e reaperto de conexões elétricas/bornes', status: 'PENDENTE' }
        ];
        setChecklistExecucao(itensPadrao);
      }
      setAssinaturaTecnico(order.assinaturaTecnico);
      setAssinaturaSupervisor(order.assinaturaSupervisor);
    }
  }, [order, loggedUserName]);

  // Digitação com máscara monetária (R$ 15.000,00)
  const handleCustoOutrosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) {
      setCustoOutros(0);
      setCustoOutrosTexto('');
      return;
    }
    const centavos = parseInt(raw, 10) / 100;
    setCustoOutros(centavos);
    setCustoOutrosTexto(centavos.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };

  // Cálculo de Custos (Peças + Outros Custos Formatados)
  const custoPecasHistorico = useMemo(() => {
    if (!precisaPecasAlmox) return 0;
    return pecasUtilizadas.reduce((acc, p) => acc + (p.valorTotal || (p.quantidade * p.custoUnitario) || 0), 0);
  }, [pecasUtilizadas, precisaPecasAlmox]);

  const custoPecasTotal = useMemo(() => {
    // Para O.S cancelada, o custo líquido de peças consumidas é SEMPRE zero (integralmente estornadas)
    if (isAlreadyCancelled || status === 'CANCELADA') return 0;
    if (!precisaPecasAlmox) return 0;
    return pecasUtilizadas.reduce((acc, p) => acc + (p.valorTotal || (p.quantidade * p.custoUnitario) || 0), 0);
  }, [pecasUtilizadas, precisaPecasAlmox, isAlreadyCancelled, status]);

  const custoGeralTotal = useMemo(() => {
    // Para O.S cancelada, o custo consolidado é zero
    if (isAlreadyCancelled || status === 'CANCELADA') return 0;
    const pecas = precisaPecasAlmox ? Number(custoPecasTotal || 0) : 0;
    return pecas + Number(custoOutros || 0);
  }, [precisaPecasAlmox, custoPecasTotal, custoOutros, isAlreadyCancelled, status]);

  // Histórico de O.S para sugestões
  const { data: allOrders } = useFirestoreCollection<OrdemServico>('ordens_servico');

  const pecasSugeridas = useMemo(() => {
    if (!order || (!order.ativoTag && !order.equipamento)) return [];
    const freqMap = new Map<string, { codigo: string; descricao: string; count: number; itemId?: string }>();
    
    (allOrders || []).forEach(o => {
      if (o.id === order.id) return;
      const sameAsset = (order.ativoTag && o.ativoTag === order.ativoTag) || 
                        (order.equipamento && o.equipamento?.toLowerCase() === order.equipamento.toLowerCase());
      if (!sameAsset) return;
      
      o.pecasUtilizadas?.forEach(p => {
        const key = p.codigo;
        const cur = freqMap.get(key) || { codigo: p.codigo, descricao: p.descricao, count: 0, itemId: p.itemId };
        cur.count += 1;
        freqMap.set(key, cur);
      });
    });

    return Array.from(freqMap.values()).sort((a, b) => b.count - a.count).slice(0, 4);
  }, [order, allOrders]);

  // Filtragem de peças no catálogo do almoxarifado para o pop-up
  const filteredAlmoxItens = useMemo(() => {
    if (!searchPecaQuery.trim()) return almoxarifadoItens.slice(0, 15);
    const q = searchPecaQuery.toLowerCase();
    return almoxarifadoItens.filter(item => 
      item.codigo?.toLowerCase().includes(q) ||
      item.descricao?.toLowerCase().includes(q) ||
      item.categoria?.toLowerCase().includes(q) ||
      item.localizacao?.toLowerCase().includes(q)
    ).slice(0, 20);
  }, [almoxarifadoItens, searchPecaQuery]);

  // Peças da Lista Técnica (BOM) vinculadas ao equipamento da O.S
  const pecasRecomendadasBom = useMemo(() => {
    if (!order) return [];
    const tagAlvo = (order.ativoTag || '').toLowerCase().trim();
    const equipAlvo = (order.equipamento || '').toLowerCase().trim();
    if (!tagAlvo && !equipAlvo) return [];

    return almoxarifadoItens.filter(item => {
      if (!item.equipamentosCompativeis || item.equipamentosCompativeis.length === 0) return false;
      return item.equipamentosCompativeis.some(eq => {
        const eqLow = eq.toLowerCase().trim();
        return (tagAlvo && eqLow.includes(tagAlvo)) || (equipAlvo && (eqLow.includes(equipAlvo) || equipAlvo.includes(eqLow)));
      });
    });
  }, [order, almoxarifadoItens]);

  const handleAddPeca = () => {
    if (!selectedItemAlmox) {
      notify.warning('Pesquise e selecione um item do almoxarifado.', 'Selecione a Peça');
      return;
    }

    const qtdNum = Number(qtdPecaInput);
    if (!qtdPecaInput || isNaN(qtdNum) || qtdNum <= 0) {
      notify.warning('Informe uma quantidade válida maior que zero.', 'Quantidade Inválida');
      return;
    }

    const saldoEstoque = selectedItemAlmox.estoqueAtual ?? 0;
    if (qtdNum > saldoEstoque) {
      notify.error(
        `Estoque insuficiente! O almoxarifado possui apenas ${saldoEstoque} ${selectedItemAlmox.unidade || 'UN'} de "${selectedItemAlmox.descricao}". Você tentou requisitar ${qtdNum}.`,
        'Saldo Insuficiente'
      );
      return;
    }

    const custoUnit = Number(selectedItemAlmox.custoUnitario || selectedItemAlmox.custoMedio || 0);
    const valorTotal = Number((custoUnit * qtdNum).toFixed(2));

    const novaPeca: OsMaterialItem = {
      id: `peca_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      itemId: selectedItemAlmox.id,
      codigo: selectedItemAlmox.codigo,
      descricao: selectedItemAlmox.descricao,
      quantidade: qtdNum,
      unidade: selectedItemAlmox.unidade || 'UN',
      custoUnitario: custoUnit,
      valorTotal,
      baixadaNoAlmoxarifado: false
    };

    setPecasUtilizadas(prev => {
      // Só mescla se encontrar item pendente (não baixado ainda) do mesmo código
      const idxExistente = prev.findIndex(p => !p.baixadaNoAlmoxarifado && (p.codigo === novaPeca.codigo || (p.itemId && p.itemId === novaPeca.itemId)));
      if (idxExistente >= 0) {
        const itemExistente = prev[idxExistente];
        const novaQtdTotal = itemExistente.quantidade + qtdNum;
        if (novaQtdTotal > saldoEstoque) {
          notify.error(
            `A quantidade total somada (${novaQtdTotal} ${novaPeca.unidade}) excede o saldo em estoque (${saldoEstoque} ${novaPeca.unidade}).`,
            'Saldo Insuficiente'
          );
          return prev;
        }
        const copia = [...prev];
        copia[idxExistente] = {
          ...itemExistente,
          quantidade: novaQtdTotal,
          valorTotal: Number(((itemExistente.custoUnitario || 0) * novaQtdTotal).toFixed(2))
        };
        return copia;
      }
      return [...prev, novaPeca];
    });

    notify.success(`${novaPeca.descricao} (${qtdNum} ${novaPeca.unidade}) adicionada à O.S.`, 'Peça Adicionada');
    setSelectedItemAlmox(null);
    setSearchPecaQuery('');
    setQtdPecaInput('');
    setIsSeletorPecasModalOpen(false);
  };

  const handleUpdatePecaQtd = (index: number, newQtd: number) => {
    if (newQtd <= 0) return;
    const item = pecasUtilizadas[index];
    if (!item) return;

    const itemAlmox = almoxarifadoItens.find(ai => ai.codigo === item.codigo || ai.id === item.itemId);
    if (itemAlmox && newQtd > (itemAlmox.estoqueAtual ?? 0)) {
      notify.error(
        `Quantidade não pode exceder o saldo de estoque (${itemAlmox.estoqueAtual} ${itemAlmox.unidade}).`,
        'Saldo Insuficiente'
      );
      return;
    }

    setPecasUtilizadas(prev => {
      const copy = [...prev];
      copy[index] = {
        ...item,
        quantidade: newQtd,
        valorTotal: Number(((item.custoUnitario || 0) * newQtd).toFixed(2))
      };
      return copy;
    });
  };

  const handleRemovePeca = (index: number) => {
    const item = pecasUtilizadas[index];
    if (item?.baixadaNoAlmoxarifado) {
      setPecaParaRemoverConfirm({ index, item });
      return;
    }
    setPecasUtilizadas(prev => prev.filter((_, i) => i !== index));
  };

  const handleConfirmRemovePecaEfetivo = () => {
    if (!pecaParaRemoverConfirm) return;
    setPecasUtilizadas(prev => prev.filter((_, i) => i !== pecaParaRemoverConfirm.index));
    setPecaParaRemoverConfirm(null);
  };

  // Botão INICIAR O.S: Coloca a O.S em execução imediatamente e grava dataInicioAtendimento
  const handleIniciarOrdem = async () => {
    if (!order) return;

    setIsSubmitting(true);
    try {
      await manutencaoService.iniciarOrdem(order.numeroOs, loggedUserName);
      setStatus('EM_EXECUCAO');
      notify.success(`Atendimento da O.S #${order.numeroOs} iniciado por ${loggedUserName}. Status alterado para Em Execução.`, 'O.S Em Execução');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao iniciar o atendimento da O.S.', 'Erro ao Iniciar');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSalvarAndamento = async () => {
    if (!order) return;

    if (status === 'CANCELADA' && order.status !== 'CANCELADA' && order.status !== 'Cancelado') {
      if (!isAdmin) {
        notify.warning('Apenas administradores possuem permissão para cancelar Ordens de Serviço.', 'Acesso Restrito');
        return;
      }
      setIsConfirmCancelamentoOpen(true);
      return;
    }

    await executarSalvarAndamento();
  };

  const executarSalvarAndamento = async () => {
    if (!order || isSubmitting) return;
    setIsConfirmCancelamentoOpen(false);
    setIsSubmitting(true);

    try {
      const pecasSalvar = precisaPecasAlmox ? pecasUtilizadas : [];
      await manutencaoService.atualizarOrdem(order.numeroOs, {
        status,
        tecnicoResponsavel: loggedUserName,
        responsavel: loggedUserName,
        acoesRealizadas: acoesRealizadas.trim(),
        solucaoAplicada: acoesRealizadas.trim(),
        causaRaiz,
        tempoParadaHoras: Number(tempoParadaHoras) || 0,
        custoOutros: Number(custoOutros) || 0,
        custoPecas: precisaPecasAlmox ? custoPecasTotal : 0,
        custo: custoGeralTotal,
        pecasUtilizadas: pecasSalvar,
        checklistExecucao,
        assinaturaTecnico,
        assinaturaSupervisor
      }, loggedUserName);

      if (status === 'CANCELADA') {
        notify.success(`A O.S #${order.numeroOs} foi cancelada com sucesso e as peças devolvidas ao estoque.`, 'O.S Cancelada');
      } else {
        notify.success(`Os dados da O.S #${order.numeroOs} foram salvos com sucesso.`, 'O.S Atualizada');
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao atualizar a Ordem de Serviço.', 'Erro ao Salvar');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConcluirOrdem = () => {
    if (!order) return;

    if (!acoesRealizadas.trim()) {
      setErroAcoes(true);
      notify.warning('Descreva as ações realizadas para o encerramento técnico da O.S.', 'Apontamento Obrigatório');
      return;
    }
    setErroAcoes(false);

    setIsModalConclusaoOpen(true);
  };

  const handleEfetivarConclusao = async () => {
    if (!order) return;
    setIsModalConclusaoOpen(false);
    setIsSubmitting(true);

    try {
      const pecasSalvar = precisaPecasAlmox ? pecasUtilizadas : [];
      const concluida = await manutencaoService.concluirOrdem({
        numeroOsOrId: order.numeroOs,
        tecnicoResponsavel: loggedUserName,
        acoesRealizadas: acoesRealizadas.trim(),
        causaRaiz,
        tempoParadaHoras: Number(tempoParadaHoras) || 0,
        custoOutros: Number(custoOutros) || 0,
        pecasUtilizadas: pecasSalvar,
        checklistExecucao,
        assinaturaTecnico,
        assinaturaSupervisor
      });

      notify.success('Manutenção encerrada, peças baixadas no estoque e ativo patrimonial atualizado.', `O.S #${concluida.numeroOs} Concluída!`);

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      notify.error(err?.message || 'Falha ao encerrar a O.S.', 'Erro no Encerramento');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !order) return null;

  const isAberta = order.status === 'ABERTA' || order.status === 'Em Aberto';
  const teveParadaMaquina = Boolean(order.maquinaParada || (order.tempoParadaHoras && order.tempoParadaHoras > 0));

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header com 2 Linhas Perfeitamente Organizadas Conforme Solicitado */}
        <div className="relative bg-slate-900 dark:bg-slate-950 px-5 py-3 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-4">
            
            <div className="space-y-1.5 min-w-0 flex-1">
              {/* Linha 1: O.S #, Tipo, Dia/Hora de Abertura, Solicitante */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="p-1 bg-blue-600/20 text-blue-400 rounded-md border border-blue-500/30">
                    <Wrench size={13} />
                  </div>
                  <span className="text-[15px] font-black text-white font-mono tracking-wide">
                    {order.numeroOSFormatado || `OS-${String(order.numeroOs).padStart(2, '0')}`}
                  </span>
                </div>

                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-600/20 text-blue-300 border border-blue-500/30 shrink-0">
                  {order.tipoManutencao || 'Manutenção'}
                </span>

                <OsStatusGiroflex
                  status={status}
                  prioridade={order.prioridade}
                  maquinaParada={teveParadaMaquina}
                  dataAbertura={order.dataAbertura}
                  criadoEm={order.criadoEm}
                  dataLimite={(order as any).dataLimite}
                  prazo={(order as any).prazo}
                  dataPrevista={(order as any).dataPrevista}
                />

                {order.dataAbertura && (
                  <span className="text-[11px] text-slate-300 font-mono flex items-center gap-1 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700/60 shrink-0">
                    <Clock size={11} className="text-slate-400" />
                    Aberta em: <strong className="text-white">
                      {order.criadoEm && order.criadoEm.includes('T')
                        ? formatarDataHora(order.criadoEm)
                        : (formatarDataBr(order.dataAbertura) || formatarDataHora(order.dataAbertura))}
                    </strong>
                  </span>
                )}

                <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium shrink-0">
                  <User size={12} className="text-emerald-400" />
                  <span>Solicitante: <strong className="text-white font-bold">{order.solicitante || 'Operação'}</strong></span>
                </div>
              </div>

              {/* Linha 2: Setor e Equipamento */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {/* Setor */}
                <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-medium shrink-0">
                  <Building2 size={12} className="text-amber-400" />
                  <span>Setor: <strong className="text-white font-bold">{order.departamento || order.setor || 'Armazém'}</strong></span>
                </div>

                {/* Equipamento */}
                <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-200 text-[11px] font-medium max-w-xl truncate shrink-0" title={limparNomeEquipamento(order.equipamento)}>
                  <Wrench size={12} className="text-blue-400 shrink-0" />
                  <span className="truncate">Equipamento: <strong className="text-white font-bold">{limparNomeEquipamento(order.equipamento)}</strong></span>
                </div>
              </div>
            </div>

            {/* Ações do Topo: Botão de LOG / Auditoria (!) e Botão Fechar */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsLogModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 hover:text-amber-200 border border-amber-500/40 transition text-xs font-bold shadow-xs cursor-pointer group"
                title="Histórico e Auditoria de Acontecimentos da O.S (Data, Hora e Usuário)"
              >
                <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-xs font-black shadow-xs group-hover:scale-110 transition-transform">
                  !
                </span>
                <span className="hidden sm:inline">Histórico / Logs</span>
              </button>

              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer shrink-0"
                title="Fechar Janela"
              >
                <X size={18} />
              </button>
            </div>

          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 text-slate-800 dark:text-slate-200">
          
          {/* Card da Ocorrência Relatada (Redimensionável pelo Técnico) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] block">
                Ocorrência Relatada na Abertura ({formatarDataBr(order.dataAbertura)})
              </span>
              <span className="text-[11px] text-slate-400">
                Arraste no canto inferior para expandir o texto
              </span>
            </div>
            <textarea
              readOnly
              rows={2}
              value={order.descricaoOcorrencia || 'Sem descrição informada.'}
              className="w-full text-sm p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 italic leading-relaxed resize-y focus:outline-none focus:ring-1 focus:ring-blue-500/40 select-text"
              placeholder="Descrição informada na abertura..."
            />
          </div>

          {/* Seção 1: Status Atual e Contabilização do Tempo */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Status Operacional da O.S *
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'ABERTA', label: 'Em Aberto', color: 'amber' },
                  { value: 'EM_EXECUCAO', label: 'Em Execução', color: 'blue' },
                  { value: 'AGUARDANDO_MATERIAL', label: 'Aguardando Peça / Insumo', color: 'purple' },
                  { value: 'CONCLUIDA', label: 'Concluída', color: 'emerald' },
                  { value: 'CANCELADA', label: 'Cancelar', color: 'slate' },
                ].map((s) => {
                  const isSelected = status === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        if (s.value === 'CANCELADA' && !isAdmin) {
                          notify.warning('Apenas administradores possuem permissão para cancelar Ordens de Serviço.', 'Acesso Restrito');
                          return;
                        }
                        setStatus(s.value as OsStatus);
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shadow-xs flex items-center gap-1.5 ${
                        isSelected
                          ? s.color === 'amber'
                            ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md ring-2 ring-amber-500/25'
                            : s.color === 'blue'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-500/25'
                            : s.color === 'purple'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-md ring-2 ring-purple-500/25'
                            : s.color === 'emerald'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-500/25'
                            : 'bg-rose-700 text-white border-rose-700 shadow-md ring-2 ring-rose-700/25'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-slate-100 dark:hover:bg-slate-750'
                      } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contabilização do Tempo em Atendimento */}
            {order.dataInicioAtendimento && (
              <div className="flex items-center justify-between p-2.5 px-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 text-xs">
                <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 font-semibold">
                  <Clock size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Tempo em Atendimento: <strong className="text-slate-900 dark:text-white font-extrabold">{calcularTempoDecorrido(order.dataInicioAtendimento, order.dataFechamento)}</strong></span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  Iniciada em: {formatarDataHora(order.dataInicioAtendimento)}
                </span>
              </div>
            )}

            {/* Downtime Condicional (Apenas se a máquina parou) */}
            {teveParadaMaquina && (
              <div className="max-w-xs pt-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Clock size={14} className="text-rose-500" />
                  Downtime / Parada de Máquina (Horas)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={tempoParadaHoras}
                  onChange={e => setTempoParadaHoras(Number(e.target.value))}
                  disabled={isReadOnly}
                  className="w-full text-sm px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white disabled:opacity-60 font-bold"
                />
              </div>
            )}
          </div>

          {/* Seção 2: Apontamento Técnico */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Ações Realizadas / Solução Aplicada
              </label>
              <span className="text-[11px] text-slate-400">
                Obrigatório apenas na conclusão técnica da O.S
              </span>
            </div>
            <textarea
              value={acoesRealizadas}
              onChange={e => {
                setAcoesRealizadas(e.target.value);
                if (e.target.value.trim()) setErroAcoes(false);
              }}
              rows={4}
              disabled={isReadOnly}
              placeholder="Descreva o serviço executado, testes efetuados e soluções aplicadas (preenchido ao finalizar a O.S)..."
              className={`w-full text-sm p-3 bg-slate-50 dark:bg-slate-800 border rounded-xl focus:outline-none focus:ring-2 leading-relaxed resize-y ${
                erroAcoes
                  ? 'border-rose-500 ring-2 ring-rose-500/20 text-rose-950 dark:text-rose-100'
                  : 'border-slate-300 dark:border-slate-700 focus:ring-blue-500 dark:text-white'
              } disabled:opacity-60`}
            />
            {erroAcoes && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1 pt-0.5 animate-in fade-in">
                <AlertTriangle size={13} /> Por favor, descreva as ações realizadas antes de concluir a O.S oficialmente.
              </p>
            )}
          </div>

          {/* CHECKLIST TÉCNICO DE INSPEÇÃO PARAMETRIZADO */}
          <OsChecklistExecution
            items={checklistExecucao}
            onChange={setChecklistExecucao}
            readOnly={isReadOnly}
          />

          {/* Seção 3: Peças do Almoxarifado (Flag Simplificada Conforme Áudio) */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isReadOnly}
                  checked={precisaPecasAlmox}
                  onChange={e => {
                    const checked = e.target.checked;
                    if (!checked && pecasUtilizadas.length > 0) {
                      notify.warning('Atenção: A lista de peças foi preservada caso queira reativar a opção antes de concluir a O.S.', 'Peças Desativadas');
                    }
                    setPrecisaPecasAlmox(checked);
                  }}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
                <Package size={15} className="text-blue-600 dark:text-blue-400" />
                <span>Peças do Almoxarifado</span>
              </label>

              {precisaPecasAlmox && !isReadOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchPecaQuery('');
                    setSelectedItemAlmox(null);
                    setQtdPecaInput('');
                    setIsSeletorPecasModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                >
                  <Plus size={14} /> Selecionar Peça no Estoque
                </button>
              )}
            </div>

            {precisaPecasAlmox && (
              <div className="space-y-3 pt-1">
                {/* Banner de O.S Cancelada: Peças Estornadas com Efeito Líquido Zero */}
                {isAlreadyCancelled && pecasUtilizadas.length > 0 && (
                  <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs flex items-center justify-between flex-wrap gap-2">
                    <span className="flex items-center gap-1.5 font-semibold text-rose-800 dark:text-rose-300">
                      <RotateCcw size={14} className="text-rose-600 shrink-0" />
                      Peças estornadas ao Almoxarifado • Consumo líquido: 0 UN (R$ 0,00)
                    </span>
                    <span className="text-[11px] text-rose-700 dark:text-rose-400 font-mono">
                      Valores e quantidades preservados para fins de auditoria
                    </span>
                  </div>
                )}

                {/* Sugestões Rápidas do Histórico do Ativo */}
                {!isReadOnly && pecasSugeridas.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Sparkles size={12} className="text-amber-500" /> Usado neste Ativo:
                    </span>
                    {pecasSugeridas.map(s => {
                      const itemAlmox = almoxarifadoItens.find(ai => ai.codigo === s.codigo || ai.id === s.itemId);
                      return (
                        <button
                          key={s.codigo}
                          type="button"
                          onClick={() => {
                            if (itemAlmox) {
                              setSelectedItemAlmox(itemAlmox);
                              setQtdPecaInput('');
                              setIsSeletorPecasModalOpen(true);
                            }
                          }}
                          className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 text-[11px] font-medium hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors flex items-center gap-1 cursor-pointer"
                          title={`${s.descricao} (usado ${s.count}x em manutenções deste equipamento)`}
                        >
                          <span>{s.codigo}</span>
                          <span className="text-[9px] text-blue-500 dark:text-blue-400 opacity-80">({s.count}x)</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Tabela de Peças Aplicadas */}
                {pecasUtilizadas.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="p-2.5">Código</th>
                          <th className="p-2.5">Descrição</th>
                          <th className="p-2.5 text-center">Qtd</th>
                          <th className="p-2.5 text-right">Unitário</th>
                          <th className="p-2.5 text-right">Subtotal</th>
                          <th className="p-2.5 text-center">Baixa</th>
                          {!isReadOnly && <th className="p-2.5 text-center">Ação</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {pecasUtilizadas.map((p, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="p-2.5 font-mono font-medium text-blue-600 dark:text-blue-400">{p.codigo}</td>
                            <td className="p-2.5">{p.descricao}</td>
                            <td className="p-2.5 text-center">
                              {!isReadOnly ? (
                                <div className="flex items-center justify-center gap-1">
                                  <input
                                    type="number"
                                    min="0.1"
                                    step="0.1"
                                    value={p.quantidade}
                                    onChange={e => handleUpdatePecaQtd(idx, Number(e.target.value))}
                                    className="w-16 text-center text-xs py-1 px-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-bold focus:ring-1 focus:ring-blue-500"
                                  />
                                  <span className="text-[10px] text-slate-400">{p.unidade}</span>
                                </div>
                              ) : (
                                <span>
                                  {p.quantidade} {p.unidade}
                                  {isAlreadyCancelled && (
                                    <span className="text-[10px] text-slate-400 block font-normal">(Histórico)</span>
                                  )}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-right">R$ {Number(p.custoUnitario || 0).toFixed(2)}</td>
                            <td className="p-2.5 text-right font-semibold">
                              {isAlreadyCancelled ? (
                                <div>
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold block">R$ 0,00</span>
                                  <span className="text-[10px] text-slate-400 font-normal line-through">
                                    Histórico: R$ {Number(p.valorTotal || (p.quantidade * (p.custoUnitario || 0))).toFixed(2)}
                                  </span>
                                </div>
                              ) : (
                                <span>R$ {Number(p.valorTotal || 0).toFixed(2)}</span>
                              )}
                            </td>
                            <td className="p-2.5 text-center">
                              {isAlreadyCancelled ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400 font-semibold bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/50">
                                  <RotateCcw size={11} /> Estornada
                                </span>
                              ) : p.baixadaNoAlmoxarifado ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                  <Check size={12} /> Baixada
                                </span>
                              ) : (
                                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Pendente</span>
                              )}
                            </td>
                            {!isReadOnly && (
                              <td className="p-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePeca(idx)}
                                  className="text-slate-400 hover:text-rose-500 transition cursor-pointer"
                                  title="Remover peça"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3 text-center text-xs text-slate-400 bg-white/50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    Nenhuma peça adicionada. Clique em "Selecionar Peça no Estoque" para adicionar itens.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Seção 4: Custos (Peças + Outros Custos Formatados em Reais) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-900 text-white items-center">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Peças / Almoxarifado</span>
              <span className="text-base font-bold text-blue-400">
                R$ {custoPecasTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              {isAlreadyCancelled ? (
                <span className="text-[10px] text-slate-400 block pt-0.5">
                  Líquido zerado (Histórico estornado: R$ {custoPecasHistorico.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                </span>
              ) : !precisaPecasAlmox && (
                <span className="text-[9px] text-slate-500 block">(Sem peças requisitadas)</span>
              )}
            </div>

            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">
                Outros Custos (R$)
              </span>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs pointer-events-none">
                  R$
                </span>
                <input
                  type="text"
                  value={isAlreadyCancelled ? '0,00' : custoOutrosTexto}
                  onChange={handleCustoOutrosChange}
                  placeholder="0,00"
                  disabled={isReadOnly}
                  className="w-full text-xs pl-8 pr-2.5 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-bold focus:ring-1 focus:ring-blue-400 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="sm:border-l sm:border-slate-800 sm:pl-4">
              <span className="text-[10px] uppercase font-semibold text-emerald-400 block">Custo Total Consolidado</span>
              <span className="text-lg font-black text-emerald-400">
                R$ {custoGeralTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              {isAlreadyCancelled && (
                <span className="text-[10px] text-slate-400 block pt-0.5">
                  Ordem cancelada — custos estornados
                </span>
              )}
            </div>
          </div>

          {/* ASSINATURA DIGITAL DO TÉCNICO EXECUTANTE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <OsDigitalSignaturePad
              label="Assinatura do Técnico Executante"
              roleLabel="Técnico de Manutenção"
              defaultSignerName={loggedUserName}
              savedSignature={assinaturaTecnico?.assinaturaBase64}
              savedDate={assinaturaTecnico?.dataHora ? formatarDataHora(assinaturaTecnico.dataHora) : undefined}
              onConfirmSignature={(sig, name) => setAssinaturaTecnico({
                nomeSignatario: name,
                funcao: 'TECNICO',
                dataHora: new Date().toISOString(),
                assinaturaBase64: sig
              })}
              onClearSavedSignature={() => setAssinaturaTecnico(undefined)}
              readOnly={isReadOnly}
            />

            <OsDigitalSignaturePad
              label="Visto do Solicitante / Supervisor"
              roleLabel="Supervisor / Solicitante"
              defaultSignerName={order.solicitante || 'Supervisor de Operações'}
              savedSignature={assinaturaSupervisor?.assinaturaBase64}
              savedDate={assinaturaSupervisor?.dataHora ? formatarDataHora(assinaturaSupervisor.dataHora) : undefined}
              onConfirmSignature={(sig, name) => setAssinaturaSupervisor({
                nomeSignatario: name,
                funcao: 'SUPERVISOR',
                dataHora: new Date().toISOString(),
                assinaturaBase64: sig
              })}
              onClearSavedSignature={() => setAssinaturaSupervisor(undefined)}
              readOnly={isReadOnly}
            />
          </div>

        </div>

        {/* Footer com Ações */}
        <div className="bg-slate-50 dark:bg-slate-950 p-4 px-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            Fechar
          </button>

          <div className="flex items-center gap-3">
            {!isReadOnly && (
              <>
                {/* Se o operador selecionou CANCELADA, oferece ação direta de confirmação de cancelamento */}
                {status === 'CANCELADA' ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAdmin) {
                        notify.warning('Apenas administradores possuem permissão para cancelar Ordens de Serviço.', 'Acesso Restrito');
                        return;
                      }
                      setIsConfirmCancelamentoOpen(true);
                    }}
                    disabled={isSubmitting}
                    className="px-6 py-2.5 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-lg shadow-rose-600/25 transition flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <AlertTriangle size={16} /> Confirmar Cancelamento
                  </button>
                ) : status === 'CONCLUIDA' ? (
                  <button
                    type="button"
                    onClick={handleConcluirOrdem}
                    disabled={isSubmitting}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <ShieldCheck size={16} /> Concluir O.S Oficialmente
                  </button>
                ) : isAberta && status === 'ABERTA' ? (
                  <button
                    type="button"
                    onClick={handleIniciarOrdem}
                    disabled={isSubmitting}
                    className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <Play size={16} className="fill-white" /> Iniciar O.S
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSalvarAndamento}
                      disabled={isSubmitting}
                      className="px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
                    >
                      Salvar Andamento
                    </button>

                    <button
                      type="button"
                      onClick={handleConcluirOrdem}
                      disabled={isSubmitting}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      <ShieldCheck size={16} /> Concluir O.S Oficialmente
                    </button>
                  </>
                )}
              </>
            )}

            {isAlreadyClosed && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                <CheckCircle2 size={16} />
                Esta Ordem de Serviço já foi concluída e arquivada no Kardex.
              </span>
            )}

            {isAlreadyCancelled && (
              <span className="text-xs text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1.5">
                <AlertTriangle size={16} />
                Esta Ordem de Serviço foi cancelada e arquivada.
              </span>
            )}
          </div>
        </div>

      </div>

      {/* POP-UP MODAL DEDICADO DE SELEÇÃO DE PEÇAS NO ALMOXARIFADO */}
      {isSeletorPecasModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            
            {/* Header do Pop-up */}
            <div className="bg-slate-900 px-5 py-3.5 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-600/20 text-blue-400 rounded-lg border border-blue-500/30">
                  <Package size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Almoxarifado • Seleção de Peças e Materiais
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Consulte o saldo real do estoque e informe a quantidade necessária
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSeletorPecasModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
                title="Fechar catálogo"
              >
                <X size={18} />
              </button>
            </div>

            {/* Corpo do Pop-up */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-slate-800 dark:text-slate-200">
              
              {/* Barra de Pesquisa */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchPecaQuery}
                  onChange={e => {
                    setSearchPecaQuery(e.target.value);
                    if (selectedItemAlmox) setSelectedItemAlmox(null);
                  }}
                  placeholder="Pesquisar por código, descrição ou categoria da peça..."
                  className="w-full text-xs pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
                {searchPecaQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchPecaQuery('');
                      setSelectedItemAlmox(null);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Recomendações da Lista Técnica (BOM) do Equipamento */}
              {pecasRecomendadasBom.length > 0 && !searchPecaQuery && (
                <div className="p-3.5 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                      <span>⭐</span>
                      <span>Peças da Lista Técnica deste Equipamento (BOM)</span>
                    </span>
                    <span className="text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                      {pecasRecomendadasBom.length} compatíveis
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pecasRecomendadasBom.map(bomItem => (
                      <button
                        key={bomItem.id}
                        type="button"
                        onClick={() => {
                          setSelectedItemAlmox(bomItem);
                          setQtdPecaInput('1');
                        }}
                        className={`p-2.5 text-left bg-white dark:bg-slate-900 border rounded-xl hover:border-blue-500 flex items-center justify-between text-xs transition cursor-pointer shadow-xs ${
                          selectedItemAlmox?.id === bomItem.id ? 'border-blue-600 ring-2 ring-blue-500/20' : 'border-blue-100 dark:border-blue-900/40'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-mono font-bold text-blue-600 dark:text-blue-400 text-[11px]">
                            [{bomItem.codigo}]
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {bomItem.descricao}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                          {bomItem.estoqueAtual ?? 0} {bomItem.unidade}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Lista de Itens do Almoxarifado */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAlmoxItens.length > 0 ? (
                  filteredAlmoxItens.map(item => {
                    const isSelected = selectedItemAlmox?.id === item.id;
                    const semEstoque = (item.estoqueAtual ?? 0) <= 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedItemAlmox(item);
                          setQtdPecaInput(''); // Começa vazio conforme solicitado no áudio!
                        }}
                        className={`w-full text-left p-3 hover:bg-blue-50 dark:hover:bg-slate-800/80 transition flex items-center justify-between text-xs cursor-pointer ${
                          isSelected ? 'bg-blue-50/90 dark:bg-blue-950/60 border-l-4 border-blue-600' : ''
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                              [{item.codigo}]
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {item.descricao}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            {item.categoria} • Loc: {item.localizacao || 'Almoxarifado Central'}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] inline-block ${
                            !semEstoque
                              ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                          }`}>
                            {item.estoqueAtual ?? 0} {item.unidade || 'UN'}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono mt-0.5">
                            R$ {Number(item.custoUnitario || item.custoMedio || 0).toFixed(2)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Nenhuma peça encontrada para os termos informados.
                  </div>
                )}
              </div>

              {/* Bloco do Item Selecionado e Input de Quantidade */}
              {selectedItemAlmox && (() => {
                const estoqueMax = selectedItemAlmox.estoqueAtual ?? 0;
                const qtdDigitada = Number(qtdPecaInput);
                const isExcedido = qtdPecaInput !== '' && qtdDigitada > estoqueMax;
                const custoUnit = Number(selectedItemAlmox.custoUnitario || selectedItemAlmox.custoMedio || 0);
                const subtotal = !isNaN(qtdDigitada) && qtdDigitada > 0 ? (custoUnit * qtdDigitada) : 0;

                return (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Item Selecionado</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400">[{selectedItemAlmox.codigo}]</span>
                          <span className="font-bold text-slate-900 dark:text-white text-xs truncate">{selectedItemAlmox.descricao}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 block">Saldo em Estoque</span>
                        <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400">
                          {estoqueMax} {selectedItemAlmox.unidade || 'UN'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
                      <div className="sm:col-span-6">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Quantidade a Requisitar ({selectedItemAlmox.unidade || 'UN'}) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          max={estoqueMax}
                          value={qtdPecaInput}
                          onChange={e => setQtdPecaInput(e.target.value)}
                          placeholder="Digite a quantidade..."
                          className={`w-full text-xs px-3 py-2 bg-white dark:bg-slate-900 border rounded-xl font-bold focus:outline-none focus:ring-2 ${
                            isExcedido 
                              ? 'border-rose-500 text-rose-600 focus:ring-rose-500' 
                              : 'border-slate-300 dark:border-slate-700 dark:text-white focus:ring-blue-500'
                          }`}
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">Subtotal da Peça</span>
                        <div className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                          R$ {subtotal.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* Alerta de Estoque Insuficiente Solicitado no Áudio */}
                    {isExcedido && (
                      <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-bold animate-in fade-in">
                        <AlertTriangle size={15} className="shrink-0 text-rose-500" />
                        <span>
                          Quantidade indisponível no estoque! O saldo atual deste item é de apenas {estoqueMax} {selectedItemAlmox.unidade || 'UN'}.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

            </div>

            {/* Footer do Pop-up */}
            <div className="bg-slate-50 dark:bg-slate-950 p-3.5 px-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsSeletorPecasModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAddPeca}
                disabled={
                  !selectedItemAlmox || 
                  !qtdPecaInput || 
                  Number(qtdPecaInput) <= 0 || 
                  Number(qtdPecaInput) > (selectedItemAlmox.estoqueAtual ?? 0)
                }
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition flex items-center gap-1.5 shadow-md shadow-blue-600/20 active:scale-95 cursor-pointer"
              >
                <Plus size={15} /> Adicionar à O.S
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL POP-UP DE AUDITORIA & LOGS DA O.S (!)                               */}
      {/* Exibe todos os acontecimentos com Data, Hora, Usuário e Ação               */}
      {/* ========================================================================= */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-[1000000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Cabeçalho do Log */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <span className="text-lg font-black font-mono">!</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">
                      Auditoria e Histórico da O.S
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {order.numeroOSFormatado || `OS-${String(order.numeroOs).padStart(2, '0')}`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Rastreabilidade completa de data, hora, usuário e acontecimentos
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
                title="Fechar Auditoria"
              >
                <X size={18} />
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 text-slate-800 dark:text-slate-200">
              
              {/* Box para Adicionar Apontamento / Nota Técnica Rápida */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-amber-500" />
                    Registrar Novo Apontamento / Nota Técnica
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Autor: <strong className="text-slate-700 dark:text-slate-200">{loggedUserName}</strong>
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={novoApontamentoTexto}
                    onChange={e => setNovoApontamentoTexto(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAdicionarApontamento()}
                    placeholder="Descreva uma ocorrência, medição, teste ou nota do atendimento..."
                    className="flex-1 text-xs px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    disabled={!novoApontamentoTexto.trim() || isSalvandoApontamento}
                    onClick={handleAdicionarApontamento}
                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 shadow-xs cursor-pointer active:scale-95"
                  >
                    <Send size={13} />
                    <span>Gravar Log</span>
                  </button>
                </div>
              </div>

              {/* Linha do Tempo (Timeline) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <History size={14} className="text-blue-500" />
                    Acontecimentos Registrados ({timelineLogs.length})
                  </span>
                  <span className="text-[11px]">Mais recentes primeiro</span>
                </div>

                {timelineLogs.length > 0 ? (
                  <div className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-4">
                    {timelineLogs.map((entry, idx) => {
                      const dataFormatada = formatarDataHora(entry.dataHora) || formatarDataBr(entry.dataHora);
                      
                      const isAbertura = entry.tipo === 'abertura';
                      const isInicio = entry.tipo === 'inicio';
                      const isPeca = entry.tipo === 'peca';
                      const isConclusao = entry.tipo === 'conclusao';
                      const isCancelamento = entry.tipo === 'cancelamento';
                      const isApontamento = entry.tipo === 'apontamento';

                      return (
                        <div key={entry.id || idx} className="relative group">
                          
                          {/* Marcador na Linha do Tempo */}
                          <div className={`absolute -left-[31px] top-1.5 w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] shadow-xs ${
                            isConclusao ? 'bg-emerald-500 border-white text-white' :
                            isInicio ? 'bg-blue-600 border-white text-white' :
                            isAbertura ? 'bg-indigo-600 border-white text-white' :
                            isPeca ? 'bg-purple-600 border-white text-white' :
                            isCancelamento ? 'bg-rose-600 border-white text-white' :
                            'bg-amber-500 border-white text-slate-950'
                          }`}>
                            {isConclusao ? <Check size={12} /> :
                             isInicio ? <Play size={11} /> :
                             isPeca ? <Package size={11} /> :
                             isAbertura ? <FileText size={11} /> :
                             isCancelamento ? <AlertTriangle size={11} /> :
                             <MessageSquare size={11} />}
                          </div>

                          {/* Card do Acontecimento */}
                          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition space-y-1.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-slate-900 dark:text-white">
                                  {entry.acao}
                                </span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                  isConclusao ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' :
                                  isInicio ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300' :
                                  isAbertura ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300' :
                                  isPeca ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300' :
                                  isCancelamento ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300' :
                                  'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                }`}>
                                  {isConclusao ? 'Conclusão' :
                                   isInicio ? 'Início Técnico' :
                                   isAbertura ? 'Abertura' :
                                   isPeca ? 'Peça / Insumo' :
                                   isCancelamento ? 'Cancelamento' :
                                   'Nota Técnica'}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                <Clock size={12} className="text-slate-400" />
                                <span>{dataFormatada}</span>
                              </div>
                            </div>

                            {/* Usuário Responsável */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                              <User size={12} className="text-slate-400" />
                              <span>Usuário responsável: <strong className="text-slate-800 dark:text-slate-100 font-semibold">{entry.usuario}</strong></span>
                            </div>

                            {/* Detalhes do Acontecimento */}
                            {entry.detalhes && (
                              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                                {entry.detalhes}
                              </div>
                            )}
                          </div>

                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    Nenhum acontecimento registrado para esta O.S ainda.
                  </div>
                )}
              </div>

            </div>

            {/* Rodapé do Modal */}
            <div className="p-3.5 px-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                TALOS • Auditoria Contínua SGQ
              </span>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Fechar Histórico
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO DE CONFIRMAÇÃO DE ENCERRAMENTO DA O.S */}
      {isModalConclusaoOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Confirmar Encerramento da O.S #{order.numeroOs}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Encerramento técnico com baixa e atualização patrimonial
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Ativo / Equipamento:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{(order as any).tag ? `${(order as any).tag} - ` : ''}{order.equipamento}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Técnico Responsável:</span>
                <span className="font-bold text-slate-900 dark:text-white">{loggedUserName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Causa Raiz:</span>
                <span className="text-slate-700 dark:text-slate-300">{causaRaiz}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Downtime / Parada:</span>
                <span className="text-slate-700 dark:text-slate-300 font-mono">{tempoParadaHoras} horas</span>
              </div>
            </div>

            {/* Resumo das Peças aplicadas */}
            {precisaPecasAlmox && pecasUtilizadas.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <Package size={14} /> Peças a Baixar do Almoxarifado:
                  </span>
                  <span className="font-mono">R$ {custoPecasTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 text-[11px]">
                  {pecasUtilizadas.map((p, i) => (
                    <div key={i} className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                      <span className="truncate max-w-[260px] font-medium">{p.descricao}</span>
                      <span className="font-mono shrink-0 ml-2">{p.quantidade} {p.unidade}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs">
                Nenhuma peça do Almoxarifado será baixada nesta Ordem de Serviço.
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300">Custo Total Consolidado:</span>
              <span className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                R$ {custoGeralTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsModalConclusaoOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Voltar e Revisar
              </button>
              <button
                type="button"
                onClick={handleEfetivarConclusao}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 size={15} />
                Confirmar e Concluir O.S
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO: REMOÇÃO DE PEÇA BAIXADA COM ESTORNO */}
      {pecaParaRemoverConfirm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setPecaParaRemoverConfirm(null)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600">
                <RotateCcw size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Estorno de Peça do Almoxarifado
                </h3>
                <p className="text-xs text-slate-500">
                  Devolução automática ao estoque físico
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Peça:</span>
                <span className="font-bold text-slate-900 dark:text-white truncate max-w-[240px]">{pecaParaRemoverConfirm.item.descricao}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Quantidade a Estornar:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">+{pecaParaRemoverConfirm.item.quantidade} {pecaParaRemoverConfirm.item.unidade}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Esta peça já teve sua saída baixada no Almoxarifado. Ao removê-la e clicar em <strong>Salvar Andamento</strong>, o saldo no estoque físico será estornado automaticamente.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPecaParaRemoverConfirm(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRemovePecaEfetivo}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <RotateCcw size={14} /> Confirmar Estorno
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HOMOLOGADO: CANCELAMENTO DE O.S COM ESTORNO GERAL DE PEÇAS */}
      {isConfirmCancelamentoOpen && order && (
        <div 
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsConfirmCancelamentoOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Confirmar Cancelamento da O.S #{order.numeroOs}
                </h3>
                <p className="text-xs text-slate-500">
                  Estorno automático de peças no Almoxarifado
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/60">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Equipamento: </span>
              {limparNomeEquipamento(order.equipamento)}
            </div>

            {(() => {
              const pecasBaixadas = pecasUtilizadas.filter(p => p.baixadaNoAlmoxarifado && (Number(p.quantidade) || 0) > 0);
              return pecasBaixadas.length > 0 ? (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-1.5 text-xs">
                  <span className="font-bold text-rose-800 dark:text-rose-300 block">
                    Peças restantes a serem devolvidas ao estoque:
                  </span>
                  <ul className="list-disc list-inside text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5">
                    {pecasBaixadas.map((p, idx) => (
                      <li key={idx}>+{p.quantidade} {p.unidade || 'UN'} - {p.descricao}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 pt-1">
                    Impacto no estoque: o saldo físico será incrementado e o custo de peças atribuído à O.S será zerado.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                    Sem consumo ativo de peças:
                  </span>
                  <p className="text-[11px]">
                    Nenhuma peça sobressalente pendente de devolução. A O.S será cancelada sem movimentação de estoque.
                  </p>
                </div>
              );
            })()}

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              O cancelamento da Ordem de Serviço devolverá todas as peças baixadas de volta ao estoque do Almoxarifado com registro no histórico de movimentações.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsConfirmCancelamentoOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={executarSalvarAndamento}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <AlertTriangle size={14} /> Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}

    </div>,
    document.body
  );
};

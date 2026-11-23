// src/components/inventarioPatrimonial/pages/FichaDigitalAtivoPublicView.tsx
// Ficha Digital do Ativo - Página Mobile-First para Acesso por QR Code

import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Wrench,
  QrCode,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  User,
  Tag,
  ArrowRight,
  ShieldCheck,
  Package,
  History,
  ArrowLeft,
  ExternalLink,
  Box,
  Sparkles,
  PlusCircle,
  Zap,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Share2,
  FileCheck
} from 'lucide-react';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { AssetRecord } from '../types';
import { DEFAULT_ASSET_RECORDS } from '../mockData';
import { OrdemServico } from '../../ordensServico/types';
import { getMacroAreaLabel } from '../utils';
import { manutencaoService } from '../../../services/manutencaoService';
import { OsAberturaGlobalModal } from '../../ordensServico/components/OsAberturaGlobalModal';

export const FichaDigitalAtivoPublicView: React.FC = () => {
  const { tag, codigo } = useParams<{ tag?: string; codigo?: string }>();
  const activeIdentifier = (tag || codigo || '').trim();
  const navigate = useNavigate();
  const [showHistory, setShowHistory] = useState(false);
  const [showParts, setShowParts] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Consulta o acervo de ativos do Firestore
  const { data: assets, loading: assetsLoading } = useFirestoreCollection<AssetRecord>('inventario_patrimonial', {
    initialData: []
  });

  // Consulta as Ordens de Serviço do Firestore
  const { data: ordensServico, loading: osLoading } = useFirestoreCollection<OrdemServico>('ordens_servico');

  // Localiza o ativo correspondente pela TAG, Código de Tombamento ou ID (case-insensitive)
  const asset = useMemo(() => {
    const list = assets || [];
    if (!activeIdentifier) return null;
    const cleanId = activeIdentifier.toLowerCase();
    const found = list.find(
      a => (a.tag && a.tag.trim().toLowerCase() === cleanId) ||
           (a.id && a.id.trim().toLowerCase() === cleanId) ||
           ((a as any).codigo && String((a as any).codigo).trim().toLowerCase() === cleanId) ||
           ((a as any).codigoTombamento && String((a as any).codigoTombamento).trim().toLowerCase() === cleanId) ||
           ((a as any).numeroPatrimonio && String((a as any).numeroPatrimonio).trim().toLowerCase() === cleanId)
    );
    if (found) return found;
    return DEFAULT_ASSET_RECORDS.find(a => (a.tag && a.tag.trim().toLowerCase() === cleanId)) || null;
  }, [assets, activeIdentifier]);

  // Auto-abertura de O.S se a URL tiver parâmetro ?abrirOs=true
  useEffect(() => {
    if (asset?.tag && typeof window !== 'undefined') {
      try {
        const search = window.location.search || (window.location.hash.includes('?') ? '?' + window.location.hash.split('?')[1] : '');
        const params = new URLSearchParams(search);
        if (params.get('abrirOs') === 'true') {
          manutencaoService.openNovaOsModal(asset.tag);
        }
      } catch (_) {}
    }
  }, [asset]);

  // Filtra as O.S deste ativo
  const assetOrders = useMemo(() => {
    if (!asset || !ordensServico) return [];
    const tagLower = (asset.tag || '').trim().toLowerCase();
    const idLower = (asset.id || '').trim().toLowerCase();
    const descLower = (asset.description || '').trim().toLowerCase();

    return ordensServico
      .filter(os => {
        if (os.ativoTag && os.ativoTag.trim().toLowerCase() === tagLower) return true;
        if (os.ativoId && os.ativoId.trim().toLowerCase() === idLower) return true;
        if (os.equipamentoTag && os.equipamentoTag.trim().toLowerCase() === tagLower) return true;
        if (os.equipamento && os.equipamento.trim().toLowerCase() === descLower) return true;
        return false;
      })
      .sort((a, b) => {
        const dateA = new Date(a.dataAbertura || 0).getTime();
        const dateB = new Date(b.dataAbertura || 0).getTime();
        return dateB - dateA;
      });
  }, [asset, ordensServico]);

  // Identifica se há O.S aberta / em execução no momento
  const activeOrder = useMemo(() => {
    return assetOrders.find(
      os => os.status !== 'CONCLUIDA' && os.status !== 'CANCELADA' && os.status !== 'Concluído' && os.status !== 'Cancelado'
    );
  }, [assetOrders]);

  // Última O.S finalizada (apenas O.S válidas)
  const lastFinishedOrder = useMemo(() => {
    return assetOrders.find(
      os => os.status === 'CONCLUIDA' || os.status === 'Concluído'
    ) || assetOrders.find(os => (os.status || '').toUpperCase() !== 'CANCELADA' && (os.status || '').toUpperCase() !== 'CANCELADO');
  }, [assetOrders]);

  // Peças consumidas pelo equipamento (apenas O.S não-canceladas e itens com baixa confirmada)
  const usedParts = useMemo(() => {
    const parts: Array<{
      codigo: string;
      descricao: string;
      quantidade: number;
      unidade: string;
      osNumero: number;
      data: string;
    }> = [];

    assetOrders.forEach(os => {
      const st = (os.status || '').toUpperCase();
      if (st === 'CANCELADA' || st === 'CANCELADO') return;

      if (os.pecasUtilizadas && Array.isArray(os.pecasUtilizadas)) {
        os.pecasUtilizadas.forEach(p => {
          if (p.baixadaNoAlmoxarifado === false) return;
          parts.push({
            codigo: p.codigo,
            descricao: p.descricao,
            quantidade: p.quantidade || 1,
            unidade: p.unidade || 'UN',
            osNumero: os.numeroOs,
            data: os.dataFechamento || os.dataAbertura || '-'
          });
        });
      }
    });

    return parts;
  }, [assetOrders]);

  const handleOpenNovaOs = () => {
    if (asset?.tag) {
      manutencaoService.openNovaOsModal(asset.tag);
    } else if (tag) {
      manutencaoService.openNovaOsModal(tag);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleAcessarSistema = () => {
    try {
      sessionStorage.setItem('redirect_after_login', window.location.href);
    } catch (_) {}
    navigate('/inventario_patrimonial');
  };

  if (assetsLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full border-4 border-amber-500 border-t-transparent animate-spin mb-4" />
        <p className="text-sm text-slate-400 font-medium">Carregando Ficha Digital do Ativo...</p>
        <span className="text-xs text-slate-600 mt-1">Identificador: {activeIdentifier || 'N/A'}</span>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-500 mb-4">
          <AlertTriangle size={32} />
        </div>
        <h1 className="text-xl font-bold mb-2">Ativo Não Localizado</h1>
        <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
          Nenhum equipamento foi encontrado com o código patrimonial <strong className="text-amber-400 font-mono">"{activeIdentifier || 'N/A'}"</strong> no acervo de ativos.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleAcessarSistema}
            className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Ir para Central de Ativos</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenNovaOs()}
            className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer border border-slate-700"
          >
            <Wrench size={16} />
            <span>Abrir O.S Avulsa</span>
          </button>
        </div>
        {/* Modal Global de O.S disponível mesmo sem o ativo cadastrado */}
        <OsAberturaGlobalModal />
      </div>
    );
  }

  // Definição de status visual
  const isMaintenance = !!activeOrder || asset.status === 'EM_MANUTENCAO';
  const isStopped = asset.status === 'PARADO' || asset.status === 'SOBRESSALENTE';
  const isInactive = asset.status === 'INATIVO' || asset.status === 'DESATIVADO' || asset.status === 'BAIXADO';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      
      {/* TOP HEADER MOBILE-FIRST */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="px-2 h-8 rounded-lg bg-amber-500 flex items-center justify-center text-slate-950 font-black text-[11px] shadow-md tracking-wider">
            NEXUS
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-500">
              FICHA DIGITAL DO ATIVO
            </div>
            <div className="text-xs font-bold text-white truncate max-w-[200px]">
              {asset.description}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 text-xs transition cursor-pointer"
            title="Copiar Link da Ficha"
          >
            <Share2 size={16} />
          </button>
          <button
            type="button"
            onClick={handleAcessarSistema}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
            title="Acessar Sistema Completo"
          >
            <ExternalLink size={13} />
            <span className="hidden sm:inline">Sistema</span>
          </button>
        </div>
      </header>

      {copiedLink && (
        <div className="bg-emerald-500 text-slate-950 text-center text-xs font-bold py-1.5 animate-fade-in">
          ✓ Link copiado para a área de transferência!
        </div>
      )}

      {/* CONTAINER PRINCIPAL */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 space-y-4 pb-28">

        {/* 1. HERO CARD DA MÁQUINA */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 shadow-xl space-y-4 relative overflow-hidden">
          {/* Status Glow Background */}
          <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl opacity-20 pointer-events-none ${
            isMaintenance ? 'bg-amber-500' : isInactive ? 'bg-rose-500' : isStopped ? 'bg-slate-400' : 'bg-emerald-500'
          }`} />

          {/* TAG & Status Badge */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-base font-black px-3 py-1 rounded-xl bg-amber-500 text-slate-950 tracking-wider shadow-sm">
              {asset.tag}
            </span>

            {isMaintenance ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                EM MANUTENÇÃO
              </span>
            ) : isInactive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                INATIVO / BAIXADO
              </span>
            ) : isStopped ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-500/10 text-slate-400 border border-slate-500/30">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                PARADO / RESERVA
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                EM OPERAÇÃO
              </span>
            )}
          </div>

          {/* Nome do Equipamento */}
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-tight">
              {asset.description}
            </h1>
            <span className="text-xs text-slate-400 block mt-1">
              {asset.category?.replace(/_/g, ' ') || 'Equipamento Geral'}
            </span>
          </div>

          {/* Grid de Metadados Essenciais */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800 text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <Building2 size={12} /> Localização
              </span>
              <strong className="text-slate-200 block truncate">{asset.room}</strong>
              <span className="text-[10px] text-slate-400 block truncate">{getMacroAreaLabel(asset.macroArea)}</span>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <User size={12} /> Responsável
              </span>
              <strong className="text-slate-200 block truncate">{asset.responsavel || 'Não atribuído'}</strong>
              <span className="text-[10px] text-slate-400 block truncate">{asset.setor || 'Operação'}</span>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Marca & Modelo</span>
              <strong className="text-slate-200 block truncate">
                {asset.manufacturer || '—'} {asset.model ? `(${asset.model})` : ''}
              </strong>
            </div>

            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Nº de Série</span>
              <strong className="text-slate-200 font-mono block truncate">{asset.serialNumber || 'N/D'}</strong>
            </div>
          </div>
        </div>

        {/* 2. CARD DE DESTAQUE: ÚLTIMA O.S OU INTERVENÇÃO EM ANDAMENTO */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Wrench size={14} className={isMaintenance ? 'text-amber-400' : 'text-slate-400'} />
              {activeOrder ? 'INTERVENÇÃO EM ANDAMENTO' : 'ÚLTIMA ORDEM DE SERVIÇO'}
            </span>
            {activeOrder && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                PRIORITÁRIA
              </span>
            )}
          </div>

          {activeOrder ? (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-black text-amber-300">
                  O.S #{activeOrder.numeroOs}
                </span>
                <span className="text-xs text-slate-400 font-medium">{activeOrder.dataAbertura}</span>
              </div>
              <p className="text-xs text-slate-200 font-medium leading-relaxed">
                <strong>Ocorrência:</strong> {activeOrder.descricaoOcorrencia || activeOrder.descricao || 'Manutenção em andamento'}
              </p>
              <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                <span>Técnico: <strong>{activeOrder.tecnicoResponsavel || 'Equipe de Manutenção'}</strong></span>
                <span className="font-bold text-amber-400">{activeOrder.status}</span>
              </div>
            </div>
          ) : lastFinishedOrder ? (
            <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-750 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-white">
                  O.S #{lastFinishedOrder.numeroOs}
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  {lastFinishedOrder.dataFechamento || lastFinishedOrder.dataAbertura}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                <strong>Serviço:</strong> {lastFinishedOrder.descricaoOcorrencia || lastFinishedOrder.descricao || 'Manutenção regular realizada'}
              </p>
              <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-750">
                <span>Status: <strong className="text-emerald-400">{lastFinishedOrder.status}</strong></span>
                {lastFinishedOrder.custo ? (
                  <span>Custo: <strong className="text-slate-200">R$ {lastFinishedOrder.custo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="text-center py-4 text-xs text-slate-500">
              Nenhuma manutenção anterior registrada para este equipamento.
            </div>
          )}
        </div>

        {/* 3. BOTÕES EXPANSÍVEIS DE HISTÓRICO & PEÇAS */}
        <div className="space-y-2">
          {/* Histórico Completo de O.S */}
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-850 border border-slate-800 flex items-center justify-between text-xs font-bold text-slate-200 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <History size={16} className="text-blue-400" />
              Histórico de Manutenções ({assetOrders.length})
            </span>
            {showHistory ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showHistory && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3 animate-fade-in">
              {assetOrders.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-2">Sem manutenções registradas.</p>
              ) : (
                assetOrders.map(os => (
                  <div key={os.id || os.numeroOs} className="p-3 rounded-xl bg-slate-850 border border-slate-750 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-amber-400">O.S #{os.numeroOs}</span>
                      <span className="text-[11px] text-slate-400">{os.dataAbertura}</span>
                    </div>
                    <p className="text-slate-300 line-clamp-2">{os.descricaoOcorrencia || os.descricao}</p>
                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                      <span>Tipo: {os.tipoManutencao || 'Corretiva'}</span>
                      <span className="font-bold text-emerald-400">{os.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Peças Utilizadas do Almoxarifado */}
          <button
            type="button"
            onClick={() => setShowParts(!showParts)}
            className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-850 border border-slate-800 flex items-center justify-between text-xs font-bold text-slate-200 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Package size={16} className="text-amber-400" />
              Peças do Almoxarifado Aplicadas ({usedParts.length})
            </span>
            {showParts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showParts && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 animate-fade-in">
              {usedParts.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-2">Nenhuma peça cadastrada nas O.S deste ativo.</p>
              ) : (
                usedParts.map((p, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-850 border border-slate-750 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono text-[10px] text-blue-400 block">{p.codigo}</span>
                      <strong className="text-slate-200 block truncate max-w-[200px]">{p.descricao}</strong>
                      <span className="text-[10px] text-slate-500">O.S #{p.osNumero} • {p.data}</span>
                    </div>
                    <span className="font-bold text-slate-300 text-xs px-2 py-1 rounded bg-slate-800">
                      {p.quantidade} {p.unidade}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* 4. ESPECIFICAÇÕES TÉCNICAS RÁPIDAS */}
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Zap size={13} className="text-amber-500" /> Ficha Técnica Operacional
          </div>
          <div className="grid grid-cols-3 gap-2 text-slate-300">
            <div>
              <span className="text-[10px] text-slate-500 block">Tensão</span>
              <strong>{asset.voltage || 'N/A'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Potência</span>
              <strong>{asset.power || 'N/A'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">RPM</span>
              <strong>{asset.rpm || 'N/A'}</strong>
            </div>
          </div>
          {asset.notes && (
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 italic">
              "{asset.notes}"
            </p>
          )}
        </div>

      </main>

      {/* FIXED BOTTOM ACTION BAR (BOTÃO GIGANTE NO CELULAR) */}
      <footer className="fixed bottom-0 left-0 right-0 z-50 p-3 sm:p-4 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800 max-w-xl mx-auto">
        <button
          type="button"
          onClick={handleOpenNovaOs}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-950/40 active:scale-[0.98] transition cursor-pointer"
        >
          <PlusCircle size={22} className="shrink-0" />
          <span>ABRIR NOVA ORDEM DE SERVIÇO</span>
        </button>
      </footer>

      {/* MODAL GLOBAL DE O.S (DISPARADO PELO BOTÃO GIGANTE COM O ATIVO PRÉ-VINCULADO) */}
      <OsAberturaGlobalModal />

    </div>
  );
};

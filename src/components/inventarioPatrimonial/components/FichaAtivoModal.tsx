import React from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  QrCode,
  Tag,
  Building2,
  Zap,
  Calendar,
  Layers,
  Wrench,
  CheckCircle2,
  Clock,
  ShieldCheck,
  PlusCircle,
  Activity
} from 'lucide-react';
import { AssetRecord } from '../types';
import { getMacroAreaLabel } from '../utils';

interface FichaAtivoModalProps {
  asset: AssetRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onViewHistoricoManutencao?: (asset: AssetRecord) => void;
  onOpenNovaOs?: (ativoTag: string) => void;
}

export const FichaAtivoModal: React.FC<FichaAtivoModalProps> = ({
  asset,
  isOpen,
  onClose,
  onViewHistoricoManutencao,
  onOpenNovaOs
}) => {
  if (!isOpen || !asset) return null;

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 my-8 space-y-5">
        {/* Header with Close & Print */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 print:hidden">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              FICHA TÉCNICA DO ATIVO
            </span>
            <span className="text-xs text-slate-500">Central de Gestão Patrimonial</span>
          </div>

          <div className="flex items-center gap-2">
            {onOpenNovaOs && (
              <button
                type="button"
                onClick={() => {
                  onOpenNovaOs(asset.tag);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                title="Abrir Nova Ordem de Serviço"
              >
                <PlusCircle size={14} /> + Nova O.S
              </button>
            )}
            {onViewHistoricoManutencao && (
              <button
                type="button"
                onClick={() => {
                  onViewHistoricoManutencao(asset);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                title="Ver Histórico Completo de Manutenções"
              >
                <Wrench size={14} /> Histórico O.S
              </button>
            )}
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 text-xs font-bold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
            >
              <Printer size={14} /> Imprimir Ficha
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Printable Physical Identification Card */}
        <div className="bg-white text-slate-900 border-2 border-slate-900 rounded-2xl p-6 shadow-sm">
          {/* Official Form Header */}
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
            <div>
              <div className="text-xs font-black tracking-wider uppercase text-slate-600">
                Capricornio COFFEES • PLANTA INDUSTRIAL
              </div>
              <div className="text-base font-black text-slate-950">
                CADASTRO E IDENTIFICAÇÃO DE ATIVO PATRIMONIAL
              </div>
              <div className="text-[11px] text-slate-500">
                Mapeamento de Bens Fixos e Gestão de Manutenção
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-black px-2 py-1 bg-slate-900 text-white rounded">
                CAPRI NEXUS ATIVO
              </div>
              <div className="text-[10px] text-slate-600 font-mono mt-1">SISTEMA OFICIAL</div>
            </div>
          </div>

          {/* TAG Highlight with QR Code */}
          <div className="bg-slate-100 rounded-xl p-4 mb-4 border border-slate-300 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">CÓDIGO DE IDENTIFICAÇÃO (TAG)</div>
              <div className="text-2xl font-black font-mono tracking-wider text-slate-950 mt-0.5">
                {asset.tag}
              </div>
              <div className="text-xs font-bold text-amber-700 mt-1">
                Status: {asset.status}
              </div>
            </div>
            <div className="flex flex-col items-center bg-white p-2 rounded-lg border border-slate-300 shadow-xs">
              <QrCode size={52} className="text-slate-950" />
              <span className="text-[9px] font-mono font-bold text-slate-600 mt-0.5">{asset.tag}</span>
            </div>
          </div>

          {/* Detailed Specs Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="col-span-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Equipamento / Descrição</span>
              <span className="text-sm font-bold text-slate-950 leading-tight block mt-0.5">
                {asset.description}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Fabricante / Marca</span>
              <span className="font-bold text-slate-900">{asset.manufacturer || 'Não informado'}</span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Modelo</span>
              <span className="font-bold text-slate-900">{asset.model || 'Não informado'}</span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Nº de Série</span>
              <span className="font-mono font-bold text-slate-900">{asset.serialNumber || 'S/N'}</span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Tensão Elétrica / Potência</span>
              <span className="font-bold text-slate-900">
                {asset.voltage} {asset.power ? `• ${asset.power}` : ''} {asset.rpm ? `• ${asset.rpm} RPM` : ''}
              </span>
            </div>

            <div className="col-span-2">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Localização na Planta (Sala/Ambiente)</span>
              <span className="font-bold text-slate-900">
                {asset.room} — <span className="text-slate-600 font-normal">{getMacroAreaLabel(asset.macroArea)}</span>
              </span>
            </div>

            {asset.parentEquipment && (
              <div className="col-span-2 bg-blue-50 p-2 rounded-lg border border-blue-200">
                <span className="text-[10px] font-bold uppercase text-blue-700 block">
                  🔗 Aciona / Vinculado ao Equipamento Principal
                </span>
                <span className="font-bold text-blue-950 text-xs mt-0.5">
                  {asset.parentEquipment}
                </span>
              </div>
            )}

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Data de Instalação</span>
              <span className="font-medium text-slate-900">{asset.installationDate || 'Conforme projeto'}</span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Prazo de Garantia</span>
              <span className="font-medium text-slate-900">{asset.warrantyExpiry || 'Expirada / N/A'}</span>
            </div>

            {asset.notes && (
              <div className="col-span-2 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-slate-800">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">Observações Técnicas</span>
                <span className="text-xs text-slate-800">{asset.notes}</span>
              </div>
            )}
          </div>

          {/* Resumo Integrado de Manutenção & O.S */}
          <div className="mt-4 p-3.5 bg-slate-100/90 rounded-xl border border-slate-300">
            <div className="flex items-center justify-between border-b border-slate-300 pb-2 mb-2">
              <span className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <Wrench size={13} className="text-amber-600" />
                Histórico Integrado de Manutenção (O.S)
              </span>
              <span className="text-[10px] text-slate-500 font-semibold">
                TAG: {asset.tag}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[9px] font-bold uppercase text-slate-500 block">Total de O.S</span>
                <span className="text-base font-black text-slate-900">{asset.totalOsRealizadas || 0}</span>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[9px] font-bold uppercase text-slate-500 block">Custo Acumulado</span>
                <span className="text-sm font-black text-emerald-700 font-mono block">
                  R$ {Number(asset.custoTotalManutencaoAcumulado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[9px] font-bold uppercase text-slate-500 block">Última Manutenção</span>
                <span className="text-xs font-bold text-slate-800 block truncate">
                  {asset.lastMaintenanceDate || 'Sem registro'}
                </span>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-4 pt-3 border-t-2 border-slate-900 flex items-center justify-between text-[10px] text-slate-600">
            <span>Central de Gestão Patrimonial • CAPRI NEXUS Enterprise</span>
            <span>Identificação e Rastreabilidade de Campo</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

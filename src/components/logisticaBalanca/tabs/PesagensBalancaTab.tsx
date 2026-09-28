// src/components/logisticaBalanca/tabs/PesagensBalancaTab.tsx
import React, { useState } from 'react';
import { 
  Scale, 
  Truck, 
  Search, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Download, 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft,
  Calendar,
  Filter
} from 'lucide-react';

interface RegistroPesagem {
  id: string;
  ticketNumero: string;
  placaCavalo: string;
  placaCarreta: string;
  motorista: string;
  transportadora: string;
  tipoOperacao: 'EMBARQUE_EXPORTACAO' | 'RECEBIMENTO_CAFE' | 'TRANSFERENCIA';
  pesoBrutoKg: number;
  pesoTaraKg: number;
  pesoLiquidoKg: number;
  sacasEstimadas: number;
  dataHoraEntrada: string;
  dataHoraSaida?: string;
  status: 'CONCLUIDO' | 'AGUARDANDO_SEGUNDA_PESAGEM' | 'EM_ANALISE';
  contratoReferencia?: string;
}

const PESAGENS_INICIAIS: RegistroPesagem[] = [
  {
    id: 'pes-001',
    ticketNumero: 'TK-2026-9812',
    placaCavalo: 'BRA2E19',
    placaCarreta: 'CXA4820',
    motorista: 'Valdir Silveira',
    transportadora: 'TransGrãos Logística',
    tipoOperacao: 'EMBARQUE_EXPORTACAO',
    pesoBrutoKg: 46820,
    pesoTaraKg: 17220,
    pesoLiquidoKg: 29600,
    sacasEstimadas: 493,
    dataHoraEntrada: '2026-09-17 08:30',
    dataHoraSaida: '2026-09-17 09:45',
    status: 'CONCLUIDO',
    contratoReferencia: '25487'
  },
  {
    id: 'pes-002',
    ticketNumero: 'TK-2026-9813',
    placaCavalo: 'FDX9J12',
    placaCarreta: 'OPL8831',
    motorista: 'Marcos Antonio de Lima',
    transportadora: 'Rodoviário Santos Coffee',
    tipoOperacao: 'EMBARQUE_EXPORTACAO',
    pesoBrutoKg: 45400,
    pesoTaraKg: 16900,
    pesoLiquidoKg: 28500,
    sacasEstimadas: 475,
    dataHoraEntrada: '2026-09-17 10:15',
    dataHoraSaida: '2026-09-17 11:30',
    status: 'CONCLUIDO',
    contratoReferencia: '25501'
  },
  {
    id: 'pes-003',
    ticketNumero: 'TK-2026-9814',
    placaCavalo: 'QWP3A88',
    placaCarreta: 'MZX1944',
    motorista: 'Sebastião Ferreira',
    transportadora: 'Expresso Mogiana',
    tipoOperacao: 'RECEBIMENTO_CAFE',
    pesoBrutoKg: 48900,
    pesoTaraKg: 18100,
    pesoLiquidoKg: 30800,
    sacasEstimadas: 513,
    dataHoraEntrada: '2026-09-17 13:20',
    status: 'AGUARDANDO_SEGUNDA_PESAGEM'
  },
  {
    id: 'pes-004',
    ticketNumero: 'TK-2026-9815',
    placaCavalo: 'KLT7B55',
    placaCarreta: 'GTR9921',
    motorista: 'Claudio Roberto',
    transportadora: 'TransCafé Brasil',
    tipoOperacao: 'EMBARQUE_EXPORTACAO',
    pesoBrutoKg: 44200,
    pesoTaraKg: 16800,
    pesoLiquidoKg: 27400,
    sacasEstimadas: 456,
    dataHoraEntrada: '2026-09-17 14:10',
    dataHoraSaida: '2026-09-17 15:20',
    status: 'CONCLUIDO',
    contratoReferencia: '25510'
  }
];

export const PesagensBalancaTab: React.FC = () => {
  const [pesagens] = useState<RegistroPesagem[]>(PESAGENS_INICIAIS);
  const [busca, setBusca] = useState('');

  const filtrados = pesagens.filter(p => 
    p.ticketNumero.toLowerCase().includes(busca.toLowerCase()) ||
    p.placaCavalo.toLowerCase().includes(busca.toLowerCase()) ||
    p.motorista.toLowerCase().includes(busca.toLowerCase()) ||
    p.transportadora.toLowerCase().includes(busca.toLowerCase()) ||
    (p.contratoReferencia && p.contratoReferencia.includes(busca))
  );

  const pesoTotalLiquidoHoje = pesagens.reduce((acc, curr) => acc + (curr.pesoLiquidoKg || 0), 0);
  const totalSacasHoje = pesagens.reduce((acc, curr) => acc + (curr.sacasEstimadas || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Caminhões Pesados</span>
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{pesagens.length}</span>
            <span className="text-xs text-slate-500">veículos hoje</span>
          </div>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Peso Líquido Total</span>
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Scale className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {(pesoTotalLiquidoHoje / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} t
            </span>
            <span className="text-xs text-emerald-600 font-medium">({pesoTotalLiquidoHoje.toLocaleString('pt-BR')} kg)</span>
          </div>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sacas Embarcadas/Recebidas</span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {totalSacasHoje.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs text-slate-500">sacas de 60kg</span>
          </div>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Status da Plataforma</span>
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">Calibrada e Operante</span>
            <span className="text-[10px] text-slate-400">INMETRO 2026</span>
          </div>
        </div>
      </div>

      {/* Tabela de Pesagens */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-white">
              Tickets de Pesagem Rodoviária
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controle de pesagens brutas, taras e líquidos com amarração direta aos contratos de exportação.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar ticket, placa, contrato..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider font-semibold border-b border-slate-200/60 dark:border-slate-800/60">
              <tr>
                <th className="px-4 py-3.5">Ticket</th>
                <th className="px-4 py-3.5">Veículo / Placa</th>
                <th className="px-4 py-3.5">Motorista e Transportadora</th>
                <th className="px-4 py-3.5">Operação</th>
                <th className="px-4 py-3.5 text-right">Bruto (kg)</th>
                <th className="px-4 py-3.5 text-right">Tara (kg)</th>
                <th className="px-4 py-3.5 text-right">Líquido (kg)</th>
                <th className="px-4 py-3.5 text-center">Sacas</th>
                <th className="px-4 py-3.5 text-center">Contrato</th>
                <th className="px-4 py-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtrados.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3.5 font-bold font-mono text-indigo-600 dark:text-indigo-400">
                    {item.ticketNumero}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{item.placaCavalo}</div>
                    <div className="text-[10px] text-slate-400">{item.placaCarreta}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{item.motorista}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.transportadora}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      item.tipoOperacao === 'EMBARQUE_EXPORTACAO'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      {item.tipoOperacao === 'EMBARQUE_EXPORTACAO' ? 'Exportação' : 'Recebimento'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium">
                    {item.pesoBrutoKg.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-slate-500">
                    {item.pesoTaraKg.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                    {item.pesoLiquidoKg.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                    {item.sacasEstimadas}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {item.contratoReferencia ? (
                      <span className="font-mono font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md">
                        #{item.contratoReferencia}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      item.status === 'CONCLUIDO'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      {item.status === 'CONCLUIDO' ? 'Concluído' : 'Aguardando 2ª Pesagem'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

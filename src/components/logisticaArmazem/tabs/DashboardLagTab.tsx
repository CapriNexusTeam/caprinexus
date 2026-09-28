import React, { useState } from 'react';
import {
  ParametrosConfig,
  PrevisaoDiariaLAG,
  RuaArmazem,
  SemanaMovimentacaoMes
} from '../types';
import { calcularTotaisGlobais, calcularResumoSetores } from '../calculations';
import { SETOR_COLORS } from '../constants';
import {
  Boxes,
  Layers,
  Truck,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Zap,
  Info,
  Scale,
  Building2,
  Download,
  Printer
} from 'lucide-react';

interface DashboardLagTabProps {
  ruas: RuaArmazem[];
  config: ParametrosConfig;
  previsaoLag: PrevisaoDiariaLAG;
  semanasMes: SemanaMovimentacaoMes[];
  onUpdateConfig: (newConfig: ParametrosConfig) => void;
  onNavigateToTab: (tabId: string) => void;
}

export const DashboardLagTab: React.FC<DashboardLagTabProps> = ({
  ruas,
  config,
  previsaoLag,
  semanasMes,
  onUpdateConfig,
  onNavigateToTab
}) => {
  const totais = calcularTotaisGlobais(ruas, config);
  const resumoSetores = calcularResumoSetores(ruas, config);
  const [showEditLagModal, setShowEditLagModal] = useState(false);

  const totalDescargasMes = semanasMes.reduce((acc, sem) => acc + sem.totalDescargaSemana, 0);
  const totalCargasMes = semanasMes.reduce((acc, sem) => acc + sem.totalCargaSemana, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Barra de Ações Rápidas do Painel */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 text-white p-4 sm:p-6 rounded-2xl shadow-xl border border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-black text-xl">
            LAG
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                Logística do Armazém — Painel Executivo & LAG
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Capricornio Coffees
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 flex items-center gap-2 mt-0.5">
              <Calendar size={14} className="text-emerald-400" />
              Atualizado em: <span className="font-semibold text-slate-200">{previsaoLag.dataAtualizacao}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-400">Cenário Pallet:</span>
            <button
              onClick={() => onUpdateConfig({ ...config, cenarioPallet: config.cenarioPallet === '60kg' ? '30kg' : '60kg' })}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                config.cenarioPallet === '60kg'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              {config.cenarioPallet === '60kg' ? 'Saca 60kg (1.320 kg/pal)' : 'Saca 30kg (750 kg/pal)'}
            </button>
          </div>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-semibold text-slate-200 transition-colors"
          >
            <Printer size={14} />
            Imprimir Quadro
          </button>
        </div>
      </div>

      {/* QUADRO LAG OPERACIONAL OFICIAL (FIEL À IMAGEM DO ANEXO) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
          <div className="flex items-center gap-4">
            {/* Logo LAG Estilizado */}
            <div className="bg-gradient-to-br from-emerald-600 to-green-700 text-white px-5 py-3 rounded-2xl shadow-md border border-emerald-400/40 flex flex-col items-center justify-center font-black">
              <span className="text-2xl sm:text-3xl tracking-tighter leading-none font-sans italic">LAG</span>
              <span className="text-[8px] uppercase tracking-widest text-emerald-100 mt-0.5">Armazém</span>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider">
                Logística do Armazém atualizado nesta Data
              </h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Monitoramento Operacional Diário de Cargas, Descargas e Ocupação
              </p>
            </div>
          </div>

          <div className="text-right bg-slate-50 dark:bg-slate-800/60 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-bold uppercase text-slate-400 block">Horário de Fechamento</span>
            <span className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100">
              {previsaoLag.dataAtualizacao}
            </span>
          </div>
        </div>

        {/* 1. TABELA PRINCIPAL DE ARMAZENAGEM, DESCARGAS E CARGAS */}
        <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700">
          <table className="w-full text-center border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-300 dark:border-slate-700">
                <th className="p-3 text-left border-r border-slate-300 dark:border-slate-700 w-1/3">
                  Indicador Operacional
                </th>
                <th className="p-3 border-r border-slate-300 dark:border-slate-700 bg-amber-50/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-300">
                  Capacidade Nominal
                </th>
                <th className="p-3 border-r border-slate-300 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 uppercase">Ontem</div>
                  <div>{previsaoLag.dataOntem}</div>
                </th>
                <th className="p-3 border-r border-slate-300 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300">
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-bold">Hoje</div>
                  <div className="font-extrabold">{previsaoLag.dataHoje}</div>
                </th>
                <th className="p-3 border-r border-slate-300 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 uppercase">Amanhã</div>
                  <div>{previsaoLag.dataAmanha}</div>
                </th>
                <th className="p-3 font-extrabold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-700">
                  Em %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {/* Linha 1: Capacidade de Armazenagem */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="p-3 text-left font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700">
                  Capacidade de Armazenagem Total Sacas 60 Kgs
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-amber-50/30 dark:bg-amber-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.armazenagem.capacidadeTotalSacas.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.armazenagem.ontem.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.armazenagem.hoje.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.armazenagem.amanha.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800">
                  {previsaoLag.armazenagem.emPercent.toFixed(2).replace('.', ',')}%
                </td>
              </tr>

              {/* Linha 2: Capacidade de Descargas */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="p-3 text-left font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700">
                  Capacidade de Descargas Sacas/Dia de 60 Kgs de Segunda a Sexta-Feira
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-amber-50/30 dark:bg-amber-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.descargas.capacidadeDiariaSacas.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.descargas.ontem.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.descargas.hoje.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.descargas.amanha.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800">
                  {previsaoLag.descargas.emPercent.toFixed(2).replace('.', ',')}%
                </td>
              </tr>

              {/* Linha 3: Capacidade de Carga */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="p-3 text-left font-bold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700">
                  Capacidade de Carga Sacas/dia de 60 Kgs de Segunda a Sexta-Feira
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-amber-50/30 dark:bg-amber-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.cargas.capacidadeDiariaSacas.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-bold text-rose-600 dark:text-rose-400 border-r border-slate-200 dark:border-slate-700 bg-rose-50/40 dark:bg-rose-950/20">
                  {previsaoLag.cargas.ontem.toLocaleString('pt-BR')}
                  <span className="block text-[10px] font-normal text-rose-500">(Ultrapassou limite)</span>
                </td>
                <td className="p-3 font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/10 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.cargas.hoje.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">
                  {previsaoLag.cargas.amanha.toLocaleString('pt-BR')}
                </td>
                <td className="p-3 font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800">
                  {previsaoLag.cargas.emPercent.toFixed(2).replace('.', ',')}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 2. PREVISÃO DE SERVIÇOS EM MÁQUINAS */}
        <div className="mt-6 border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden">
          <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 text-xs sm:text-sm text-center border-b border-slate-300 dark:border-slate-700">
            Previsão de Serviços em Máquinas (Capacidade Nominal: {previsaoLag.servicosMaquina.capacidadeDiariaSacas.toLocaleString('pt-BR')} Sacas/Dia)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300 dark:divide-slate-700 text-xs sm:text-sm text-center">
            <div className="p-3 bg-white dark:bg-slate-900 flex items-center justify-around">
              <div>
                <span className="text-[11px] uppercase font-bold text-slate-400 block">Ontem (Volumes)</span>
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  {previsaoLag.servicosMaquina.ontemVolumes.toLocaleString('pt-BR')} sacas
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="text-[11px] uppercase font-bold text-slate-400 block">Lead Time Restante</span>
                <span className="text-base font-bold text-amber-600 dark:text-amber-400">
                  {previsaoLag.servicosMaquina.ontemDias} dias
                </span>
              </div>
            </div>

            <div className="p-3 bg-emerald-50/20 dark:bg-emerald-950/10 flex items-center justify-around">
              <div>
                <span className="text-[11px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Hoje (Volumes)</span>
                <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  {previsaoLag.servicosMaquina.hojeVolumes.toLocaleString('pt-BR')} sacas
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="text-[11px] uppercase font-bold text-slate-400 block">Lead Time Restante</span>
                <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                  {previsaoLag.servicosMaquina.hojeDias} dias
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. CALENDÁRIO / PREVISÃO DE MOVIMENTAÇÃO NO MÊS */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Calendar size={18} className="text-emerald-600" />
              Previsão de Movimentação no Mês (Programação Semanal de Cargas e Descargas)
            </h4>
            <div className="flex gap-4 text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-300">
                Total Descargas: <strong className="text-emerald-600 dark:text-emerald-400">{totalDescargasMes.toLocaleString('pt-BR')} sacas</strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                Total Cargas: <strong className="text-blue-600 dark:text-blue-400">{totalCargasMes.toLocaleString('pt-BR')} sacas</strong>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700">
            <table className="w-full text-center border-collapse text-xs">
              <thead>
                <tr className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold border-b border-slate-300 dark:border-slate-700">
                  <th className="p-2.5 text-left border-r border-slate-300 dark:border-slate-700 w-24">Operação</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Segunda</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Terça</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Quarta</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Quinta</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Sexta</th>
                  <th className="p-2.5 border-r border-slate-300 dark:border-slate-700">Sábado</th>
                  <th className="p-2.5 bg-slate-300 dark:bg-slate-700 font-extrabold w-28">Total Semana</th>
                </tr>
              </thead>
              <tbody>
                {semanasMes.map((semana, sIdx) => {
                  return (
                    <React.Fragment key={semana.numeroSemana}>
                      {/* Linha Cabeçalho das Datas */}
                      <tr className="bg-slate-100/80 dark:bg-slate-800/50 font-bold text-slate-600 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-700">
                        <td className="p-1.5 text-left pl-2 font-black text-slate-800 dark:text-slate-200 border-r border-slate-300 dark:border-slate-700 text-[11px]">
                          Semana {semana.numeroSemana}
                        </td>
                        {semana.dias.map((d, dIdx) => (
                          <td key={dIdx} className="p-1.5 text-center border-r border-slate-300 dark:border-slate-700 text-[11px]">
                            <span className="block text-[10px] text-slate-400">{d.diaSemana}</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200">{d.dataLabel}</span>
                          </td>
                        ))}
                        <td className="p-1.5 bg-slate-200/60 dark:bg-slate-800 font-extrabold text-slate-700 dark:text-slate-300">
                          Total
                        </td>
                      </tr>

                      {/* Linha Descarga */}
                      <tr className="hover:bg-teal-50/40 dark:hover:bg-teal-950/20 border-t border-slate-200 dark:border-slate-700">
                        <td className="p-2 text-left pl-3 font-semibold text-teal-700 dark:text-teal-400 border-r border-slate-300 dark:border-slate-700">
                          Descarga
                        </td>
                        {semana.dias.map((d, dIdx) => (
                          <td key={dIdx} className="p-2 border-r border-slate-200 dark:border-slate-700 font-medium text-slate-800 dark:text-slate-200">
                            {d.descarga > 0 ? d.descarga.toLocaleString('pt-BR') : '-'}
                          </td>
                        ))}
                        <td className="p-2 font-bold text-teal-800 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/30">
                          {semana.totalDescargaSemana.toLocaleString('pt-BR')}
                        </td>
                      </tr>

                      {/* Linha Carga */}
                      <tr className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 border-b border-slate-300 dark:border-slate-700">
                        <td className="p-2 text-left pl-3 font-semibold text-blue-700 dark:text-blue-400 border-r border-slate-300 dark:border-slate-700">
                          Carga
                        </td>
                        {semana.dias.map((d, dIdx) => (
                          <td key={dIdx} className={`p-2 border-r border-slate-200 dark:border-slate-700 font-medium ${
                            d.carga > 8000 ? 'text-rose-600 dark:text-rose-400 font-bold bg-rose-50/50 dark:bg-rose-950/30' : 'text-slate-800 dark:text-slate-200'
                          }`}>
                            {d.carga > 0 ? d.carga.toLocaleString('pt-BR') : '-'}
                          </td>
                        ))}
                        <td className="p-2 font-bold text-blue-800 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-950/30">
                          {semana.totalCargaSemana.toLocaleString('pt-BR')}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* KPIS CENTRAIS DE CAPACIDADE FÍSICA DO ARMAZÉM */}
      <div>
        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
          <Building2 size={20} className="text-amber-500" />
          Capacidade Global Estrutural do Armazém
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Capacidade Total */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-md border border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
              <span>Capacidade Total</span>
              <Scale size={16} className="text-emerald-400" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-white">
                {totais.capacidadeTotalTon.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400 ml-1">toneladas</span>
            </div>
            <div className="text-[11px] text-slate-400">
              ≈ <strong>{totais.capacidadeTotalSacas60kg.toLocaleString('pt-BR')}</strong> sacas 60kg
            </div>
          </div>

          {/* Capacidade em Bag */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <span>Capacidade em Big Bag</span>
              <Boxes size={16} className="text-amber-500" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {totais.capBagsTon.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400 ml-1">t</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {totais.capBagsQtd.toLocaleString('pt-BR')} bags (2.460 quad × 3)
            </div>
          </div>

          {/* Capacidade em Pallet */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <span>Capacidade em Pallet</span>
              <Layers size={16} className="text-blue-500" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {totais.capPalletTon.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400 ml-1">t</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {totais.capPalletsQtd} pallets ({config.cenarioPallet})
            </div>
          </div>

          {/* Peso Ocupado Real */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <span>Ocupado Real</span>
              <TrendingUp size={16} className="text-rose-500" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {totais.ocupadoTotalTon.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400 ml-1">t</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {totais.ocupadoTotalSacas60kg.toLocaleString('pt-BR')} sacas ocupadas
            </div>
          </div>

          {/* Capacidade Livre */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <span>Espaço Livre</span>
              <CheckCircle2 size={16} className="text-emerald-500" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                {totais.livreTotalTon.toLocaleString('pt-BR')}
              </span>
              <span className="text-xs font-bold text-slate-400 ml-1">t</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Disponível para slotting
            </div>
          </div>

          {/* Taxa de Ocupação Global */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <span>Taxa de Ocupação</span>
              <Zap size={16} className="text-indigo-500" />
            </div>
            <div className="my-2">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {totais.ocupacaoGlobalPercent.toFixed(1).replace('.', ',')}%
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  totais.ocupacaoGlobalPercent >= config.limiteCriticoPercent
                    ? 'bg-rose-500'
                    : totais.ocupacaoGlobalPercent >= config.limiteAtencaoPercent
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, totais.ocupacaoGlobalPercent)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* RESUMO OPERACIONAL POR SETOR + PONTOS DE ATENÇÃO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tabela de Setores */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Resumo Operacional por Setor
            </h4>
            <button
              onClick={() => onNavigateToTab('resumo_setores')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Ver Detalhes do Resumo →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="pb-2 font-bold">Setor</th>
                  <th className="pb-2 font-bold text-center">Tecnologia</th>
                  <th className="pb-2 font-bold text-right">Ruas</th>
                  <th className="pb-2 font-bold text-right">Cap. (t)</th>
                  <th className="pb-2 font-bold text-right">Ocupado (t)</th>
                  <th className="pb-2 font-bold text-right">Livre (t)</th>
                  <th className="pb-2 font-bold text-center">% Ocup.</th>
                  <th className="pb-2 font-bold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resumoSetores.map(setor => {
                  const cores = SETOR_COLORS[setor.setor];
                  return (
                    <tr key={setor.setor} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cores.hex }} />
                        {setor.setor}
                      </td>
                      <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                        {setor.tecnologiaPrincipal}
                      </td>
                      <td className="py-2.5 text-right font-medium text-slate-700 dark:text-slate-300">
                        {setor.totalRuas}
                      </td>
                      <td className="py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        {setor.capacidadeTon.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                        {setor.ocupadoTon.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {setor.livreTon.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2.5 text-center font-bold text-slate-800 dark:text-slate-200">
                        {setor.ocupacaoPercent}%
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            setor.statusGeral === 'Crítico'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : setor.statusGeral === 'Atenção'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : setor.statusGeral === 'Apoio'
                              ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {setor.statusGeral}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pontos de Atenção & Premissas de Engenharia */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Info size={18} className="text-blue-500" />
              Pontos de Atenção & Premissas
            </h4>

            <ul className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Ruas 76 e 77:</strong> Sem informação física de armazenagem no mapa original (espaço reservado para circulação técnica).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-blue-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Posições E01 a E09:</strong> Destinadas a apoio de embalagens (VVP, fitas, etiquetas) — não contam capacidade para café.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Scale size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Peso Padrão Big Bag:</strong> Calculado em 1.500 kg por bag (3 bags por quadrado = 4.500 kg/quadrado).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Zap size={15} className="text-indigo-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Simulação de Sacas:</strong> Alternância de cenário de pallet (60kg vs 30kg) recalcula o peso de 253 pallets instantaneamente.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => onNavigateToTab('simulador')}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap size={14} />
              Simular Recebimento de Carga Pré-Chegada
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

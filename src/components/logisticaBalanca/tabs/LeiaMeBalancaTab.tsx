// src/components/logisticaBalanca/tabs/LeiaMeBalancaTab.tsx
import React from 'react';
import { 
  BookOpen, 
  Scale, 
  Bot, 
  Send, 
  BarChart2, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  Layers,
  HelpCircle
} from 'lucide-react';

export const LeiaMeBalancaTab: React.FC = () => {
  return (
    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-6 sm:p-8 shadow-lg max-w-4xl mx-auto space-y-6 text-slate-800 dark:text-slate-200">
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
          <BookOpen className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Manual Operacional • Logística Balança & AI Monitor
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Diretrizes de uso, integração com o Power BI e procedimentos para disparos automáticos de cobrança.
          </p>
        </div>
      </div>

      <div className="space-y-4 text-sm leading-relaxed">
        <div className="p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/50">
          <h3 className="font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-2 mb-2">
            <Bot className="w-4 h-4" /> 1. Objetivo do Módulo
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            O módulo <strong>Logística Balança</strong> centraliza o monitoramento inteligente de embarques e a gestão de cobranças operacionais. Ele combina a visualização integrada do painel oficial do <strong>Power BI</strong> com um motor de IA e regras de cobrança automática por WhatsApp e E-mail.
          </p>
        </div>

        <div>
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> 2. As 7 Regras Homologadas de Pendências
          </h3>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pl-2">
            <li>• <strong>Booking:</strong> Status Booking igual a <em>Pendente</em> gera cobrança para o responsável por Booking.</li>
            <li>• <strong>Amostras:</strong> Status de Amostra diferente de <em>Aprovada</em> gera pendência operacional.</li>
            <li>• <strong>Marcação:</strong> Marcação de sacaria diferente de <em>Aprovado</em>.</li>
            <li>• <strong>SI (Instruções):</strong> Aguardando validação ou envio.</li>
            <li>• <strong>Café Pronto:</strong> Status no armazém igual a <em>Não</em> ou <em>Parcial</em>.</li>
            <li>• <strong>Fumigação:</strong> Pendência fitossanitária com empresa credenciada MAPA.</li>
            <li>• <strong>Estufagem:</strong> Data prevista vencida sem confirmação de ova/lacre.</li>
            <li>• <strong>Risco de Embarque (Crítico):</strong> Qualquer contrato com <strong>ETD inferior a 7 dias</strong> e pendência ativa é classificado como <strong>RISCO ALTO</strong>.</li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-amber-500" /> 3. Escalonamento Automático (SLA)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="font-bold text-blue-600 dark:text-blue-400 block mb-0.5">1º Dia: Operacional Direto</span>
              Cobrança via WhatsApp individual enviada ao executor direto da etapa.
            </div>
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-0.5">3º Dia: Supervisão</span>
              Notificação incluindo o supervisor da área no e-mail (CC).
            </div>
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="font-bold text-amber-600 dark:text-amber-400 block mb-0.5">5º Dia: Gerência de Logística</span>
              Escalonamento para o Gerente de Logística e Comex.
            </div>
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="font-bold text-rose-600 dark:text-rose-400 block mb-0.5">7º+ Dia: Alerta Crítico</span>
              Sinalização de alto risco operacional e boletim para a Diretoria.
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
            <Send className="w-4 h-4 text-emerald-500" /> 4. Disparos por WhatsApp e E-mail
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Utilize o botão <strong>Central Cobranças</strong> ou o botão de envio individual em cada linha da tabela para abrir o WhatsApp Web ou o cliente de e-mail com mensagens pré-formatadas prontas para envio.
          </p>
        </div>
      </div>
    </div>
  );
};

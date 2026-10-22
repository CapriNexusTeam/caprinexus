import React from 'react';
import {
  X,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Truck,
  Printer,
  FileCheck2,
  Clock,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

interface ManualPortariaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ManualPortariaModal: React.FC<ManualPortariaModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Topo do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <BookOpen size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  CapriFlow · Guia Rápido
                </span>
                <span className="text-[11px] text-slate-400 font-bold">2 Minutos de Leitura</span>
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                Manual Simples da Portaria
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleImprimir}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
              title="Imprimir Manual"
            >
              <Printer size={14} />
              Imprimir
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Conteúdo com Scroll */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
          {/* Banner de Boas-Vindas */}
          <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/50 flex items-start gap-3">
            <ShieldCheck size={22} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-teal-900 dark:text-teal-200">
                Missão da Portaria: Segurança e Agilidade
              </p>
              <p className="text-xs text-teal-800/80 dark:text-teal-300/80 mt-0.5">
                Todo caminhão que chega ao portão deve ser registrado em até <strong>2 minutos</strong> no sistema para que a Balança, Qualidade e Armazém já saibam o que está chegando.
              </p>
            </div>
          </div>

          {/* O Fluxo em 3 Passos */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              Fluxo Oficial em 3 Passos
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Passo 1 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-6 h-6 rounded-full bg-teal-600 text-white font-black text-xs flex items-center justify-center">
                    1
                  </span>
                  <Truck size={18} className="text-teal-500" />
                </div>
                <h5 className="font-black text-slate-900 dark:text-white text-sm">
                  Nova Entrada
                </h5>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Clique no botão verde <strong>"+ Nova Entrada no Pátio"</strong> e informe Placa, Motorista, Transportadora e Operação.
                </p>
              </div>

              {/* Passo 2 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-6 h-6 rounded-full bg-teal-600 text-white font-black text-xs flex items-center justify-center">
                    2
                  </span>
                  <Camera size={18} className="text-teal-500" />
                </div>
                <h5 className="font-black text-slate-900 dark:text-white text-sm">
                  Checklist & Fotos
                </h5>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Confira EPIs, estado do caminhão e lacre. Tire uma foto rápida da placa e da frente com o celular.
                </p>
              </div>

              {/* Passo 3 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-6 h-6 rounded-full bg-teal-600 text-white font-black text-xs flex items-center justify-center">
                    3
                  </span>
                  <FileCheck2 size={18} className="text-teal-500" />
                </div>
                <h5 className="font-black text-slate-900 dark:text-white text-sm">
                  Liberar p/ Balança
                </h5>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Clique em <strong>"Salvar Checklist"</strong> e oriente o motorista a seguir devagar até a Balança Rodoviária.
                </p>
              </div>
            </div>
          </div>

          {/* O que inspecionar */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
              O que inspecionar na Portaria?
            </h4>

            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              <div className="p-3.5 flex items-start gap-3 bg-white dark:bg-slate-900">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">1. EPIs do Motorista</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    O motorista está calçado com sapato fechado/bota e calça comprida? Se for descer no pátio, colete e capacete são obrigatórios.
                  </p>
                </div>
              </div>

              <div className="p-3.5 flex items-start gap-3 bg-white dark:bg-slate-900">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">2. Estado dos Pneus e Vazamentos</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pneus em condições seguras e sem vazamento visível de óleo ou combustível no chão da portaria.
                  </p>
                </div>
              </div>

              <div className="p-3.5 flex items-start gap-3 bg-white dark:bg-slate-900">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">3. Carroceria / Lona Limpa</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Lona sem rasgos aparentes e baú sem cheiro de produtos químicos, carnes ou combustíveis (protege o café).
                  </p>
                </div>
              </div>

              <div className="p-3.5 flex items-start gap-3 bg-white dark:bg-slate-900">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">4. Lacres de Entrada (Se houver)</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Se a nota indicar caminhão lacrado, confira se o número do lacre está intacto. Nunca rompa o lacre na portaria!
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Regras de Bloqueio */}
          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/50 flex items-start gap-3">
            <AlertTriangle size={20} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-rose-900 dark:text-rose-200 text-xs">
                O que fazer se um item for Reprovado (Bloqueante)?
              </p>
              <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1">
                Ao marcar <strong>NÃO</strong> em um item crítico (ex: vazamento de óleo grave ou falta de lacre que deveria existir), o sistema bloqueará a liberação.
                Mantenha o veículo estacionado no recuo da portaria e ligue imediatamente para o <strong>Encarregado do Pátio ou Logística</strong>.
              </p>
            </div>
          </div>

          {/* Dicas de Ouro */}
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/50">
            <p className="font-black text-amber-900 dark:text-amber-200 text-xs uppercase tracking-wider mb-2">
              💡 Dicas de Ouro da Portaria
            </p>
            <ul className="text-xs text-amber-800/90 dark:text-amber-300/90 space-y-1.5 list-disc pl-4">
              <li>Ao digitar a placa, o sistema já preenche automaticamente o motorista se ele já veio antes.</li>
              <li>No celular, use o botão da <strong>Câmera</strong> para bater a foto na hora sem precisar salvar no rolo da câmera.</li>
              <li>Após salvar, você não precisa fazer mais nada: a Balança e o Armazém recebem o caminhão na tela deles na mesma hora!</li>
            </ul>
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-400 font-bold">
            CapriFlow · Pátio & Logística homologado
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs shadow-xs transition cursor-pointer"
          >
            Entendido, fechar
          </button>
        </div>
      </div>
    </div>
  );
};

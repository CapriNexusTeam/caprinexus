import React, { useState, useMemo } from 'react';
import {
  ClipboardCheck,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  Truck,
  User,
  Clock,
  ChevronRight,
  FileText,
  Search,
  Filter,
  Layers,
  Scale,
  Warehouse,
  Sparkles
} from 'lucide-react';
import {
  PerfilAcessoChecklist,
  VeiculoPatio,
  RegistroChecklistAcesso,
  FotoEvidencia,
  RespostaChecklist
} from '../types';
import { CHECKLIST_CONFIGS_BY_ROLE } from '../constants';

interface ChecklistsAcessoTabProps {
  veiculos: VeiculoPatio[];
  checklistsSalvos: RegistroChecklistAcesso[];
  acessoAtivo: PerfilAcessoChecklist;
  onSelecionarAcesso: (acesso: PerfilAcessoChecklist) => void;
  onSalvarChecklist: (registro: RegistroChecklistAcesso) => void;
  veiculoPreSelecionado?: VeiculoPatio | null;
}

const ACESSOS_LISTA: Array<{
  id: PerfilAcessoChecklist;
  label: string;
  setor: string;
  icon: any;
}> = [
  { id: 'portaria', label: 'Portaria', setor: 'Entrada & Segurança Externa', icon: Truck },
  { id: 'balanca', label: 'Balança', setor: 'Pesagens & Tara Metrológica', icon: Scale },
  { id: 'armazem', label: 'Armazém LAG', setor: 'Docas, Contêiner & Estufagem', icon: Warehouse },
  { id: 'qualidade', label: 'Qualidade', setor: 'Amostras & Classificação QUALILAB', icon: Sparkles },
  { id: 'logistica', label: 'Logística', setor: 'Documentação & Embarcador', icon: FileText }
];

export const ChecklistsAcessoTab: React.FC<ChecklistsAcessoTabProps> = ({
  veiculos,
  checklistsSalvos,
  acessoAtivo,
  onSelecionarAcesso,
  onSalvarChecklist,
  veiculoPreSelecionado
}) => {
  const configAtual = CHECKLIST_CONFIGS_BY_ROLE[acessoAtivo];

  // Estado do formulário
  const [veiculoId, setVeiculoId] = useState<string>(veiculoPreSelecionado?.id || '');
  const [placaManual, setPlacaManual] = useState<string>(veiculoPreSelecionado?.placa || '');
  const [motoristaManual, setMotoristaManual] = useState<string>(veiculoPreSelecionado?.motorista || '');
  const [responsavel, setResponsavel] = useState<string>('Operador Local');
  const [respostas, setRespostas] = useState<Record<string, RespostaChecklist>>({});
  const [observacaoGeral, setObservacaoGeral] = useState<string>('');
  const [fotoUrl, setFotoUrl] = useState<string>('');
  const [fotoDescricao, setFotoDescricao] = useState<string>('');
  const [fotosLocais, setFotosLocais] = useState<FotoEvidencia[]>([]);
  const [filtroHistorico, setFiltroHistorico] = useState<string>('todos');

  // Ao selecionar um veículo da fila
  const handleSelecionarVeiculo = (id: string) => {
    setVeiculoId(id);
    const encontrado = veiculos.find(v => v.id === id);
    if (encontrado) {
      setPlacaManual(encontrado.placa);
      setMotoristaManual(encontrado.motorista);
    }
  };

  const handleToggleResposta = (itemId: string, aprovado: boolean) => {
    setRespostas(prev => ({
      ...prev,
      [itemId]: {
        aprovado,
        observacao: prev[itemId]?.observacao || ''
      }
    }));
  };

  const handleAdicionarFotoEvidencia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fotoUrl.trim()) return;

    const nova: FotoEvidencia = {
      id: `chk_foto_${Date.now()}`,
      tipo: 'inspecao',
      url: fotoUrl.trim(),
      descricao: fotoDescricao.trim() || `Evidência - ${configAtual.titulo}`,
      data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    setFotosLocais(prev => [...prev, nova]);
    setFotoUrl('');
    setFotoDescricao('');
  };

  // Verificação de itens bloqueantes reprovados
  const bloqueanteReprovado = useMemo(() => {
    return configAtual.itens.some(item => {
      if (item.bloqueante && respostas[item.id] && !respostas[item.id].aprovado) {
        return true;
      }
      return false;
    });
  }, [configAtual, respostas]);

  const todosRespondidos = useMemo(() => {
    return configAtual.itens.every(item => respostas[item.id] !== undefined);
  }, [configAtual, respostas]);

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!responsavel.trim() || !placaManual.trim()) return;

    const agora = new Date();
    const registro: RegistroChecklistAcesso = {
      id: `chk_${acessoAtivo}_${Date.now()}`,
      acesso: acessoAtivo,
      veiculoId: veiculoId || undefined,
      placa: placaManual.trim().toUpperCase(),
      motorista: motoristaManual.trim() || undefined,
      data: agora.toISOString().slice(0, 10),
      responsavel: responsavel.trim(),
      respostas,
      bloqueanteReprovado,
      concluido: todosRespondidos,
      observacaoGeral: observacaoGeral.trim() || undefined,
      fotos: fotosLocais,
      criadoEm: agora.toISOString()
    };

    onSalvarChecklist(registro);

    // Limpar campos
    setRespostas({});
    setObservacaoGeral('');
    setFotosLocais([]);
  };

  // Histórico filtrado para o acesso selecionado
  const historicoFiltrado = useMemo(() => {
    return checklistsSalvos
      .filter(c => c.acesso === acessoAtivo)
      .filter(c => {
        if (filtroHistorico === 'aprovados') return !c.bloqueanteReprovado;
        if (filtroHistorico === 'reprovados') return c.bloqueanteReprovado;
        return true;
      })
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }, [checklistsSalvos, acessoAtivo, filtroHistorico]);

  return (
    <div className="space-y-6">
      {/* Seletor de Acessos Operacionais Separados */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {ACESSOS_LISTA.map(acesso => {
          const isAtivo = acessoAtivo === acesso.id;
          const Icon = acesso.icon;
          const totalSalvos = checklistsSalvos.filter(c => c.acesso === acesso.id).length;

          return (
            <button
              key={acesso.id}
              type="button"
              onClick={() => onSelecionarAcesso(acesso.id)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                isAtivo
                  ? 'border-teal-500 bg-teal-600 text-white shadow-md ring-2 ring-teal-500/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon size={22} className={isAtivo ? 'text-white' : 'text-teal-600 dark:text-teal-400'} />
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  isAtivo ? 'bg-teal-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  {totalSalvos} salvos
                </span>
              </div>

              <h4 className={`mt-3 text-sm font-black tracking-tight ${isAtivo ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                {acesso.label}
              </h4>
              <p className={`text-[11px] mt-0.5 truncate ${isAtivo ? 'text-teal-100' : 'text-slate-400'}`}>
                {acesso.setor}
              </p>
            </button>
          );
        })}
      </div>

      {/* Cabeçalho do Checklist Ativo */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                Acesso Exclusivo · {configAtual.titulo}
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mt-1">
              {configAtual.subtitulo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {configAtual.descricao}
            </p>
          </div>

          {bloqueanteReprovado && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold animate-pulse">
              <AlertTriangle size={16} />
              Atenção: Item bloqueante reprovado impede a liberação!
            </div>
          )}
        </div>

        {/* Formulário de Preenchimento */}
        <form onSubmit={handleSalvar} className="mt-6 space-y-6">
          {/* Vínculo de Veículo e Responsável */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Vincular Veículo do Pátio
              </label>
              <select
                value={veiculoId}
                onChange={e => handleSelecionarVeiculo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="">Selecione da fila ou digite abaixo</option>
                {veiculos.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.placa} · {v.motorista} ({v.operacao})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Placa do Veículo *
              </label>
              <input
                type="text"
                required
                placeholder="ABC1D23"
                value={placaManual}
                onChange={e => setPlacaManual(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Responsável pelo Checklist *
              </label>
              <input
                type="text"
                required
                placeholder="Nome do conferente / operador"
                value={responsavel}
                onChange={e => setResponsavel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          {/* Itens do Checklist */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Itens Obrigatórios de Conferência
            </h3>

            {configAtual.itens.map((item, idx) => {
              const resposta = respostas[item.id];
              const isAprovado = resposta?.aprovado === true;
              const isReprovado = resposta?.aprovado === false;

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    isReprovado && item.bloqueante
                      ? 'border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                      : isAprovado
                      ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/20 dark:bg-emerald-950/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-black flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.texto}
                        </h4>
                        {item.bloqueante && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                            Bloqueante
                          </span>
                        )}
                      </div>
                      {item.orientacao && (
                        <p className="text-xs text-slate-400 mt-1 pl-7">
                          {item.orientacao}
                        </p>
                      )}
                    </div>

                    {/* Botões de Decisão Sim / Não */}
                    <div className="flex items-center gap-2 shrink-0 pl-7 md:pl-0">
                      <button
                        type="button"
                        onClick={() => handleToggleResposta(item.id, true)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          isAprovado
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <CheckCircle2 size={16} />
                        Sim / Conforme
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleResposta(item.id, false)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          isReprovado
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <XCircle size={16} />
                        Não / Não Conforme
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Registro de Fotos e Evidências deste Checklist */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Camera size={16} className="text-teal-600" />
                  Evidências Fotográficas do Setor
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">{configAtual.dicaFotos}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                placeholder="Cole a URL da foto (https://...)"
                value={fotoUrl}
                onChange={e => setFotoUrl(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <input
                type="text"
                placeholder="Legenda da foto"
                value={fotoDescricao}
                onChange={e => setFotoDescricao(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={handleAdicionarFotoEvidencia}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold shrink-0"
              >
                Anexar Foto
              </button>
            </div>

            {fotosLocais.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pt-2">
                {fotosLocais.map(f => (
                  <div key={f.id} className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 relative shrink-0">
                    <img src={f.url} alt={f.descricao} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Observações Gerais */}
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Observações e Tratativas do Setor
            </label>
            <textarea
              rows={2}
              placeholder="Descreva desvios encontrados, justificativas ou detalhes da inspeção..."
              value={observacaoGeral}
              onChange={e => setObservacaoGeral(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          {/* Botão de Salvar Checklist */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-400">
              {Object.keys(respostas).length} de {configAtual.itens.length} itens respondidos.
            </span>

            <button
              type="submit"
              disabled={!placaManual.trim() || !responsavel.trim()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black shadow-sm transition"
            >
              <CheckCircle2 size={16} />
              Gravar Checklist Localmente
            </button>
          </div>
        </form>
      </div>

      {/* Histórico de Checklists Salvos deste Acesso */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck size={18} className="text-teal-600" />
            Histórico Local de Checklists ({configAtual.titulo})
          </h3>

          <select
            value={filtroHistorico}
            onChange={e => setFiltroHistorico(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="todos">Todos</option>
            <option value="aprovados">Aprovados</option>
            <option value="reprovados">Com Itens Reprovados</option>
          </select>
        </div>

        <div className="mt-4 space-y-3">
          {historicoFiltrado.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Nenhum checklist registrado localmente para o acesso {configAtual.titulo}.
            </div>
          ) : (
            historicoFiltrado.map(reg => (
              <div
                key={reg.id}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                      {reg.placa}
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      reg.bloqueanteReprovado
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}>
                      {reg.bloqueanteReprovado ? 'Não Conforme / Bloqueado' : 'Conforme / Aprovado'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Responsável: {reg.responsavel} · Data: {new Date(`${reg.data}T12:00:00`).toLocaleDateString('pt-BR')} às {new Date(reg.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {reg.observacaoGeral && (
                    <p className="text-xs text-slate-400 mt-1 italic">
                      Obs: "{reg.observacaoGeral}"
                    </p>
                  )}
                </div>

                <div className="text-right text-xs text-slate-400 shrink-0">
                  <span>{reg.fotos.length} fotos anexadas</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

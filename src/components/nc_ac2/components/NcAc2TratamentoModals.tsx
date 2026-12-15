import React, { useState, useEffect } from 'react';
import {
  Camera,
  Loader2,
  Target,
  X,
  Trash2,
  Calendar,
  FileText,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useFullscreenToggle } from '../../../hooks/useFullscreenToggle';
import {
  NcAc2EvidenciaItem,
  NcAc2Reuniao,
  Plano5W2HPriority,
  Plano5W2HStatus
} from '../../../types/ncAc2Types';
import {
  carregarNcAc2FotoCompleta,
  obterNcAc2ThumbSrc,
  formatLocalDateBr
} from '../../../services/ncAc2Data';

export const NcAc2FotoZoomImage: React.FC<{
  foto: NcAc2EvidenciaItem;
  recordId?: string;
  isActualSize?: boolean;
}> = ({ foto, recordId, isActualSize = false }) => {
  const [src, setSrc] = useState<string>(() => obterNcAc2ThumbSrc(foto));
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    setHasError(false);
    setLoading(true);
    const initialThumb = obterNcAc2ThumbSrc(foto);
    if (initialThumb) setSrc(initialThumb);

    carregarNcAc2FotoCompleta(foto, recordId)
      .then(res => {
        if (!active) return;
        if (res.dataUrl) {
          setSrc(res.dataUrl);
          setHasError(false);
        } else if (initialThumb) {
          setSrc(initialThumb);
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [foto, recordId]);

  return (
    <>
      {src && !hasError ? (
        <img
          src={src}
          alt={foto.nomeArquivo || 'Evidência Fotográfica'}
          className={
            isActualSize
              ? 'max-w-none max-h-none w-auto h-auto'
              : 'w-full h-full object-contain'
          }
          onError={() => setHasError(true)}
        />
      ) : (
        <div className="text-slate-400 text-xs flex flex-col items-center gap-2 p-6 text-center">
          <Camera className="w-8 h-8 opacity-50" />
          <span>{hasError ? 'Não foi possível carregar esta imagem.' : 'Imagem indisponível ou em carregamento'}</span>
        </div>
      )}
      {loading && !src && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40">
          <Loader2 className="w-6 h-6 text-white animate-spin" />
        </div>
      )}
    </>
  );
};

export interface NcAc2Acao5W2HModalProps {
  isOpen: boolean;
  numRegistro: string;
  acaoEditandoId: string | null;
  acaoWhat: string;
  setAcaoWhat: (v: string) => void;
  acaoWhy: string;
  setAcaoWhy: (v: string) => void;
  acaoWho: string;
  setAcaoWho: (v: string) => void;
  acaoWhenDeadline: string;
  setAcaoWhenDeadline: (v: string) => void;
  acaoWhere: string;
  setAcaoWhere: (v: string) => void;
  acaoHowMuch: number | '';
  setAcaoHowMuch: (v: number | '') => void;
  acaoPriority: Plano5W2HPriority;
  setAcaoPriority: (v: Plano5W2HPriority) => void;
  acaoStatusTemp: Plano5W2HStatus;
  setAcaoStatusTemp: (v: Plano5W2HStatus) => void;
  acaoEvidenciaTemp: string;
  setAcaoEvidenciaTemp: (v: string) => void;
  acaoHow: string;
  setAcaoHow: (v: string) => void;
  onClose: () => void;
  onSave: () => void;
}

export const NcAc2Acao5W2HModal: React.FC<NcAc2Acao5W2HModalProps> = ({
  isOpen,
  numRegistro,
  acaoEditandoId,
  acaoWhat,
  setAcaoWhat,
  acaoWhy,
  setAcaoWhy,
  acaoWho,
  setAcaoWho,
  acaoWhenDeadline,
  setAcaoWhenDeadline,
  acaoWhere,
  setAcaoWhere,
  acaoHowMuch,
  setAcaoHowMuch,
  acaoPriority,
  setAcaoPriority,
  acaoStatusTemp,
  setAcaoStatusTemp,
  acaoEvidenciaTemp,
  setAcaoEvidenciaTemp,
  acaoHow,
  setAcaoHow,
  onClose,
  onSave
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-600" />
              {acaoEditandoId ? `Editar Ação 5W2H — ${numRegistro}` : `Nova Ação 5W2H — ${numRegistro}`}
            </h4>
            <p className="text-xs text-slate-500">
              {acaoEditandoId ? 'Altere os parâmetros da ação corretiva 5W2H.' : 'Cadastre a ação corretiva sem sair da ocorrência.'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">O que será feito? (O quê / What) *</label>
            <input
              type="text"
              value={acaoWhat}
              onChange={(e) => setAcaoWhat(e.target.value)}
              placeholder="Ex: Instalar proteção de acrílico e ajustar sensor"
              className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Por que será feito? (Por quê / Why)</label>
            <input
              type="text"
              value={acaoWhy}
              onChange={(e) => setAcaoWhy(e.target.value)}
              placeholder="Justificativa da ação"
              className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Quem fará? (Quem / Who) *</label>
              <input
                type="text"
                value={acaoWho}
                onChange={(e) => setAcaoWho(e.target.value)}
                placeholder="Nome do responsável"
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Prazo limite (Quando / When) *</label>
              <input
                type="date"
                value={acaoWhenDeadline}
                onChange={(e) => setAcaoWhenDeadline(e.target.value)}
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Onde será executado? (Onde / Where)</label>
              <input
                type="text"
                value={acaoWhere}
                onChange={(e) => setAcaoWhere(e.target.value)}
                placeholder="Local"
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Custo estimado em R$ (Quanto / How Much)</label>
              <input
                type="number"
                value={acaoHowMuch}
                onChange={(e) => setAcaoHowMuch(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="0"
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Prioridade</label>
              <select
                value={acaoPriority}
                onChange={(e) => setAcaoPriority(e.target.value as Plano5W2HPriority)}
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Baixa">Baixa</option>
                <option value="Média">Média</option>
                <option value="Alta">Alta</option>
                <option value="Crítica">Crítica</option>
              </select>
            </div>
            {acaoEditandoId && (
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300">Status da Ação</label>
                <select
                  value={acaoStatusTemp}
                  onChange={(e) => setAcaoStatusTemp(e.target.value as Plano5W2HStatus)}
                  className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="A Fazer">A Fazer</option>
                  <option value="Em Andamento">Em Andamento</option>
                  <option value="Concluído">Concluído</option>
                  <option value="Cancelado">Cancelado</option>
                </select>
              </div>
            )}
          </div>

          {acaoEditandoId && acaoStatusTemp === 'Concluído' && (
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Evidência de Conclusão</label>
              <input
                type="text"
                value={acaoEvidenciaTemp}
                onChange={(e) => setAcaoEvidenciaTemp(e.target.value)}
                placeholder="Descreva a evidência ou link da conclusão..."
                className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300">Como será feito? (Como / How)</label>
            <textarea
              value={acaoHow}
              onChange={(e) => setAcaoHow(e.target.value)}
              rows={2}
              placeholder="Instruções e método da ação"
              className="w-full p-2.5 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={onSave}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
          >
            {acaoEditandoId ? 'Salvar Alterações' : 'Salvar Ação'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const NcAc2DeleteAcaoModal: React.FC<{
  isOpen: boolean;
  numRegistro: string;
  acaoWhat: string;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ isOpen, numRegistro, acaoWhat, onClose, onConfirm }) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600">
            <Trash2 size={22} />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Excluir Ação 5W2H
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              {numRegistro}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400 block font-medium">Ação a ser excluída:</span>
          <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            "{acaoWhat}"
          </p>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Deseja realmente remover esta ação? O evento será registrado formalmente no histórico de auditoria da ocorrência.
        </p>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Trash2 size={14} /> Confirmar Exclusão
          </button>
        </div>
      </div>
    </div>
  );
};

export const NcAc2FotoZoomModal: React.FC<{
  fotoZoom: NcAc2EvidenciaItem | null;
  recordId: string;
  emitente?: string;
  onClose: () => void;
}> = ({ fotoZoom, recordId, emitente, onClose }) => {
  const { containerRef, isFullscreen, toggleFullscreen, isActualSize, toggleActualSize } = useFullscreenToggle(
    Boolean(fotoZoom),
    onClose
  );
  if (!fotoZoom) return null;
  return (
    <div
      className={`fixed inset-0 ${isFullscreen ? 'z-[9999] p-0' : 'z-50 p-4'} flex items-center justify-center bg-slate-950/80 backdrop-blur-sm animate-fade-in`}
      onClick={onClose}
    >
      <div
        ref={containerRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-[9999] bg-black/95 w-screen h-screen flex flex-col p-4 sm:p-6 space-y-3'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-5xl w-full h-[88vh] max-h-[92vh] p-4 sm:p-5 space-y-3 shadow-2xl flex flex-col'
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex items-center justify-between border-b pb-2.5 shrink-0 ${isFullscreen ? 'border-slate-800' : 'border-slate-200 dark:border-slate-800'}`}>
          <span className={`text-xs sm:text-sm font-bold truncate ${isFullscreen ? 'text-slate-100' : 'text-slate-800 dark:text-slate-200'}`}>
            {fotoZoom.nomeArquivo || 'Evidência Fotográfica'}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleActualSize}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                isActualSize
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : isFullscreen
                  ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={isActualSize ? 'Ajustar imagem à tela' : 'Ver em tamanho real (100%)'}
              aria-label={isActualSize ? 'Ajustar à tela' : 'Tamanho real'}
            >
              {isActualSize ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isActualSize ? 'Ajustar' : '100%'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className={`p-1.5 rounded-lg cursor-pointer transition ${isFullscreen ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`p-1 rounded-lg cursor-pointer transition ${isFullscreen ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              title="Fechar visualizador"
              aria-label="Fechar visualizador"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className={`flex-1 min-h-0 overflow-auto rounded-xl bg-slate-950 relative ${isActualSize ? 'grid place-items-center' : 'flex items-center justify-center'}`}>
          <NcAc2FotoZoomImage foto={fotoZoom} recordId={recordId} isActualSize={isActualSize} />
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 pt-1">
          {fotoZoom.descricao && (
            <p className="font-semibold text-slate-800 dark:text-slate-200">{fotoZoom.descricao}</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800 font-mono">
            <span>Registrado por: <strong className="text-slate-700 dark:text-slate-300">{fotoZoom.autor || emitente || '-'}</strong></span>
            <span>Data: <strong className="text-slate-700 dark:text-slate-300">{fotoZoom.dataHora ? formatLocalDateBr(fotoZoom.dataHora) : (fotoZoom as any).dataUpload ? formatLocalDateBr((fotoZoom as any).dataUpload) : '-'}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const NcAc2QuickMeetingModal: React.FC<{
  isOpen: boolean;
  numRegistro: string;
  quickTitulo: string;
  setQuickTitulo: (v: string) => void;
  quickData: string;
  setQuickData: (v: string) => void;
  quickHorario: string;
  setQuickHorario: (v: string) => void;
  quickLocal: string;
  setQuickLocal: (v: string) => void;
  quickPauta: string;
  setQuickPauta: (v: string) => void;
  reunioesDaOcorrencia: NcAc2Reuniao[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}> = ({
  isOpen,
  numRegistro,
  quickTitulo,
  setQuickTitulo,
  quickData,
  setQuickData,
  quickHorario,
  setQuickHorario,
  quickLocal,
  setQuickLocal,
  quickPauta,
  setQuickPauta,
  reunioesDaOcorrencia,
  onClose,
  onSubmit
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 animate-scaleIn">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Agendar Reunião — {numRegistro}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Título / Assunto *
            </label>
            <input
              type="text"
              required
              value={quickTitulo}
              onChange={(e) => setQuickTitulo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">Data *</label>
                <button
                  type="button"
                  onClick={() => setQuickData(new Date().toISOString().split('T')[0])}
                  className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Hoje
                </button>
              </div>
              <input
                type="date"
                required
                value={quickData}
                onChange={(e) => setQuickData(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
              />
              {reunioesDaOcorrencia.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-slate-500 font-medium">Mesma data:</span>
                  {Array.from(new Set(reunioesDaOcorrencia.map((r) => r.data).filter(Boolean))).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setQuickData(d)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${quickData === d
                        ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      title={`Usar data da reunião agendada (${formatLocalDateBr(d)})`}
                    >
                      {formatLocalDateBr(d)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Horário *</label>
              <input
                type="time"
                required
                value={quickHorario}
                onChange={(e) => setQuickHorario(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Local / Sala</label>
            <input
              type="text"
              value={quickLocal}
              onChange={(e) => setQuickLocal(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Pauta</label>
            <textarea
              rows={2}
              value={quickPauta}
              onChange={(e) => setQuickPauta(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md"
            >
              Salvar Reunião
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const NcAc2MeetingMinuteModal: React.FC<{
  meeting: NcAc2Reuniao | null;
  onClose: () => void;
}> = ({ meeting, onClose }) => {
  if (!meeting) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 animate-scaleIn">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Ata — {meeting.titulo}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="font-bold text-slate-900 dark:text-white block mb-1">Deliberações e Decisões:</span>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {meeting.decisoes || 'Nenhuma deliberação registrada formalmente.'}
            </p>
          </div>

          {meeting.pendencias && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/60">
              <span className="font-bold text-amber-800 dark:text-amber-300 block mb-1">Pendências:</span>
              <p className="text-amber-700 dark:text-amber-300">{meeting.pendencias}</p>
            </div>
          )}

          {meeting.proximosPassos && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900/60">
              <span className="font-bold text-blue-800 dark:text-blue-300 block mb-1">Próximos Passos:</span>
              <p className="text-blue-700 dark:text-blue-300">{meeting.proximosPassos}</p>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

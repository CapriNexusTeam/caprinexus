import React from 'react';
import {
  FileText,
  ExternalLink,
  Download,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useFullscreenToggle } from '../../../hooks/useFullscreenToggle';
import { FotoEvidencia } from '../types';

export const DocumentacaoPdfViewerModal: React.FC<{
  modalVisualizadorPdf: { url: string; nome: string; scanned: boolean } | null;
  onClose: () => void;
}> = ({ modalVisualizadorPdf, onClose }) => {
  if (!modalVisualizadorPdf) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs">
      <div className="bg-slate-900 text-white rounded-3xl max-w-4xl w-full max-h-[95vh] flex flex-col border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText size={18} className="text-pink-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate" title={modalVisualizadorPdf.nome}>
                {modalVisualizadorPdf.nome}
              </h3>
              <span className="text-[10px] text-slate-400">
                {modalVisualizadorPdf.scanned ? 'Documento Digitalizado (Imagem Escaneada)' : 'Documento Eletrônico (Texto Selecionável)'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={modalVisualizadorPdf.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 transition"
              title="Abrir em nova aba do navegador"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Nova Aba</span>
            </a>
            <a
              href={modalVisualizadorPdf.url}
              download={modalVisualizadorPdf.nome}
              className="px-2.5 py-1.5 rounded-xl bg-pink-900/60 hover:bg-pink-800 text-pink-200 text-xs font-bold flex items-center gap-1 transition"
              title="Baixar arquivo PDF"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Baixar</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Fechar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 p-2 sm:p-4 bg-slate-950/80 min-h-[350px] sm:min-h-[500px] flex flex-col items-center justify-center">
          <iframe
            src={modalVisualizadorPdf.url}
            title={modalVisualizadorPdf.nome}
            className="w-full h-[55vh] sm:h-[70vh] rounded-2xl border border-slate-800 bg-white"
          />
        </div>
      </div>
    </div>
  );
};

export const DocumentacaoDeletePhotoModal: React.FC<{
  fotoParaExcluir: { index: number } | null;
  totalFotos: number;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ fotoParaExcluir, totalFotos, onCancel, onConfirm }) => {
  if (!fotoParaExcluir) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 size={20} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Excluir Fotografia?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Tem certeza que deseja apagar a <strong>Foto {fotoParaExcluir.index + 1} de {totalFotos}</strong>? Esta ação removerá a imagem da documentação de embarque.
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 shadow-2xs transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-500 shadow-xs transition active:scale-95 cursor-pointer"
          >
            Sim, Apagar Foto
          </button>
        </div>
      </div>
    </div>
  );
};

export const DocumentacaoPhotoZoomModal: React.FC<{
  fotoAmpliadaModal: { foto: FotoEvidencia; index: number } | null;
  fotos: FotoEvidencia[];
  onClose: () => void;
  onChangeFoto: (next: { foto: FotoEvidencia; index: number }) => void;
  onDownload: (foto: FotoEvidencia, index: number) => void;
}> = ({ fotoAmpliadaModal, fotos, onClose, onChangeFoto, onDownload }) => {
  const { containerRef, isFullscreen, toggleFullscreen, isActualSize, toggleActualSize } = useFullscreenToggle(
    Boolean(fotoAmpliadaModal),
    onClose
  );
  if (!fotoAmpliadaModal) return null;
  return (
    <div
      className={`fixed inset-0 ${isFullscreen ? 'z-[9999] p-0' : 'z-50 p-2 sm:p-4'} flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in`}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-[9999] bg-black/95 w-screen h-screen flex flex-col overflow-hidden'
            : 'relative max-w-6xl w-full h-[90vh] max-h-[94vh] bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col'
        }
      >
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-xs font-bold shrink-0">
              Foto {fotoAmpliadaModal.index + 1} de {fotos.length}
            </span>
            <span className="text-xs text-slate-300 truncate">
              {fotoAmpliadaModal.foto.descricao || `Evidência Fotográfica ${fotoAmpliadaModal.index + 1}`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleActualSize}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isActualSize
                  ? 'bg-pink-600 hover:bg-pink-500 text-white border-pink-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
              }`}
              title={isActualSize ? 'Ajustar imagem à tela' : 'Ver em tamanho real (100%)'}
              aria-label={isActualSize ? 'Ajustar à tela' : 'Tamanho real'}
            >
              {isActualSize ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
              <span className="hidden sm:inline">{isActualSize ? 'Ajustar à tela' : 'Tamanho real'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span className="hidden sm:inline">{isFullscreen ? 'Sair' : 'Tela cheia'}</span>
            </button>
            <button
              type="button"
              onClick={() => onDownload(fotoAmpliadaModal.foto, fotoAmpliadaModal.index)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Baixar ou salvar foto no dispositivo"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Salvar / Baixar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Fechar visualizador"
              aria-label="Fechar visualizador"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className={`flex-1 min-h-0 overflow-auto p-2 sm:p-4 ${isActualSize ? 'grid place-items-center' : 'flex items-center justify-center'} bg-black/60 relative select-none`}>
          {fotos.length > 1 && (
            <button
              type="button"
              disabled={fotoAmpliadaModal.index === 0}
              onClick={e => {
                e.stopPropagation();
                const prevIdx = fotoAmpliadaModal.index - 1;
                if (prevIdx >= 0) {
                  onChangeFoto({ foto: fotos[prevIdx], index: prevIdx });
                }
              }}
              className="fixed left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-white/20 shadow-lg disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition z-10"
              title="Foto anterior"
              aria-label="Foto anterior"
            >
              <ChevronLeft size={20} />
            </button>
          )}

          <img
            src={fotoAmpliadaModal.foto.url}
            alt={fotoAmpliadaModal.foto.descricao || `Foto ${fotoAmpliadaModal.index + 1}`}
            className={
              isActualSize
                ? 'max-w-none max-h-none w-auto h-auto rounded-lg select-none'
                : 'w-full h-full object-contain rounded-2xl select-none'
            }
            onError={e => {
              const imgEl = e.currentTarget;
              imgEl.style.display = 'none';
              const fallbackEl = imgEl.nextElementSibling as HTMLElement | null;
              if (fallbackEl) fallbackEl.style.display = 'flex';
            }}
          />
          <div
            style={{ display: 'none' }}
            className="flex-col items-center justify-center text-slate-400 text-xs p-8 text-center gap-2"
          >
            <span>Não foi possível carregar esta imagem.</span>
          </div>

          {fotos.length > 1 && (
            <button
              type="button"
              disabled={fotoAmpliadaModal.index === fotos.length - 1}
              onClick={e => {
                e.stopPropagation();
                const nextIdx = fotoAmpliadaModal.index + 1;
                if (nextIdx < fotos.length) {
                  onChangeFoto({ foto: fotos[nextIdx], index: nextIdx });
                }
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-white/20 shadow-lg disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition z-10"
              title="Próxima foto"
              aria-label="Próxima foto"
            >
              <ChevronRight size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

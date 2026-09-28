// src/components/inventarioPatrimonial/components/TermoCautelaModal.tsx
// Modal de Emissão e Assinatura Digital do Termo de Cautela e Responsabilidade Patrimonial

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  FileSignature, 
  Download, 
  ShieldCheck, 
  Building2, 
  User, 
  Tag, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AssetRecord } from '../types';
import { OsDigitalSignaturePad } from '../../ordensServico/components/OsDigitalSignaturePad';

interface TermoCautelaModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: AssetRecord;
}

export const TermoCautelaModal: React.FC<TermoCautelaModalProps> = ({
  isOpen,
  onClose,
  asset
}) => {
  const [colaboradorNome, setColaboradorNome] = useState(asset.responsavel || '');
  const [colaboradorCpf, setColaboradorCpf] = useState('');
  const [colaboradorCargo, setColaboradorCargo] = useState('');
  const [colaboradorSetor, setColaboradorSetor] = useState(asset.room || '');
  const [estadoConservacao, setEstadoConservacao] = useState<'NOVO' | 'OTIMO' | 'BOM' | 'REGULAR'>('BOM');
  const [acessorios, setAcessorios] = useState('Fonte / Carregador, Cabo de Força');
  const [observacoes, setObservacoes] = useState('');
  const [assinaturaBase64, setAssinaturaBase64] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen) return null;

  const handleGerarPdf = () => {
    try {
      setIsExporting(true);
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const now = new Date();
      const dataStr = now.toLocaleDateString('pt-BR');
      const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      // Cabeçalho Oficial
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 25, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('CAPRICORNIO • GESTÃO PATRIMONIAL TALOS', 14, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(203, 213, 225);
      doc.text('TERMO DE RESPONSABILIDADE E CAUTELA DE BEM PATRIMONIAL', 14, 18);

      // Caixa 1: Dados do Ativo
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 30, 182, 32, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('IDENTIFICAÇÃO DO BEM PATRIMONIAL', 18, 36);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('TAG DO PATRIMÔNIO:', 18, 43);
      doc.setFont('helvetica', 'normal');
      doc.text(asset.tag || 'N/D', 55, 43);

      doc.setFont('helvetica', 'bold');
      doc.text('DESCRIÇÃO DO BEM:', 18, 49);
      doc.setFont('helvetica', 'normal');
      doc.text(asset.description || 'N/D', 55, 49);

      doc.setFont('helvetica', 'bold');
      doc.text('MARCA / MODELO:', 18, 55);
      doc.setFont('helvetica', 'normal');
      doc.text(`${asset.manufacturer || 'N/D'} ${asset.model ? `(${asset.model})` : ''}`, 55, 55);

      doc.setFont('helvetica', 'bold');
      doc.text('Nº DE SÉRIE:', 125, 43);
      doc.setFont('helvetica', 'normal');
      doc.text(asset.serialNumber || 'N/D', 150, 43);

      doc.setFont('helvetica', 'bold');
      doc.text('CATEGORIA:', 125, 49);
      doc.setFont('helvetica', 'normal');
      doc.text(asset.category || 'Geral', 150, 49);

      doc.setFont('helvetica', 'bold');
      doc.text('LOCALIZAÇÃO:', 125, 55);
      doc.setFont('helvetica', 'normal');
      doc.text(asset.room || 'N/D', 150, 55);

      // Caixa 2: Dados do Colaborador Responsável
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, 66, 182, 30, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('DADOS DO(A) COLABORADOR(A) RESPONSÁVEL', 18, 72);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('NOME COMPLETO:', 18, 79);
      doc.setFont('helvetica', 'normal');
      doc.text(colaboradorNome || 'Não informado', 55, 79);

      doc.setFont('helvetica', 'bold');
      doc.text('CARGO / FUNÇÃO:', 18, 85);
      doc.setFont('helvetica', 'normal');
      doc.text(colaboradorCargo || 'Não informado', 55, 85);

      doc.setFont('helvetica', 'bold');
      doc.text('CPF / MATRÍCULA:', 125, 79);
      doc.setFont('helvetica', 'normal');
      doc.text(colaboradorCpf || 'Não informado', 155, 79);

      doc.setFont('helvetica', 'bold');
      doc.text('SETOR DE ATUAÇÃO:', 125, 85);
      doc.setFont('helvetica', 'normal');
      doc.text(colaboradorSetor || 'Não informado', 155, 85);

      doc.setFont('helvetica', 'bold');
      doc.text('ESTADO NA ENTREGA:', 18, 91);
      doc.setFont('helvetica', 'normal');
      doc.text(`${estadoConservacao} • Acessórios: ${acessorios || 'Nenhum'}`, 55, 91);

      // Caixa 3: Cláusulas do Termo de Cautela e Guarda
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 100, 182, 85, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('CLÁUSULAS E CONDIÇÕES DE RESPONSABILIDADE E GUARDA', 18, 107);

      const clausulas = [
        '1. O(A) COLABORADOR(A) declara, para todos os fins, haver recebido nesta data o bem patrimonial acima discriminado em perfeito estado de funcionamento e conservação, obrigando-se a zelar pelo mesmo e a utilizá-lo estritamente no exercício de suas atividades profissionais em favor da Empresa.',
        '2. O bem destina-se a uso estritamente profissional, sendo vedada a sua cessão, locação, empréstimo a terceiros ou desvio de sua finalidade contratual sem autorização prévia por escrito da gerência responsável.',
        '3. O(A) colaborador(a) assume a guarda e responsabilidade integral sobre o bem, devendo comunicar imediatamente qualquer defeito técnico, quebra acidental, furto ou extravio para que sejam adotadas as providências de manutenção ou registro de ocorrência cabíveis.',
        '4. Em caso de dano decorrente de negligência, imprudência ou dolo comprovados, ou por extravio sob sua guarda, o colaborador poderá responder pela reposição ou conserto do bem, nos termos da legislação trabalhista e normas internas da empresa.',
        '5. O bem deverá ser imediatamente restituído nas mesmas condições em que foi recebido, ressalvado o desgaste natural pelo uso, por ocasião de rescisão contratual, mudança de função, férias regulamentares ou quando solicitado pela Empresa.'
      ];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);

      let textY = 115;
      clausulas.forEach(c => {
        const splitText = doc.splitTextToSize(c, 174);
        doc.text(splitText, 18, textY);
        textY += (splitText.length * 4) + 2.5;
      });

      // Caixa 4: Assinatura Digital
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 190, 182, 60, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('ASSINATURA DIGITAL E VALIDAÇÃO DE RECEBIMENTO', 18, 196);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(`Data de Emissão e Aceite: ${dataStr} às ${horaStr}`, 18, 203);

      if (assinaturaBase64) {
        try {
          doc.addImage(assinaturaBase64, 'PNG', 70, 207, 70, 25);
        } catch (e) {
          console.warn('Erro ao inserir imagem da assinatura:', e);
        }
      }

      doc.setDrawColor(148, 163, 184);
      doc.line(45, 238, 165, 238);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(colaboradorNome.toUpperCase() || 'COLABORADOR(A) RESPONSÁVEL', 105, 243, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(`CPF/Matrícula: ${colaboradorCpf || 'N/D'} • Setor: ${colaboradorSetor || 'N/D'}`, 105, 247, { align: 'center' });

      // Rodapé
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `TALOS Enterprise • Gestão de Ativos e Termos de Cautela • Registro Tag: ${asset.tag} • Documento Autenticado`,
        14,
        285
      );

      const nomeArquivo = `termo_cautela_${asset.tag.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}_${now.toISOString().split('T')[0]}.pdf`;
      doc.save(nomeArquivo);
      onClose();
    } catch (err: any) {
      console.error('Erro ao emitir termo em PDF:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden animate-scale-up">
        
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 to-slate-850 text-white border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <FileSignature size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Termo de Cautela e Responsabilidade</h3>
              <p className="text-xs text-slate-400">Ativo: <strong>{asset.tag}</strong> - {asset.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário com Scroll */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          
          {/* Seção 1: Dados do Colaborador */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase text-[11px] tracking-wider">
              <User size={14} className="text-amber-500" />
              <span>Colaborador(a) que Receberá o Ativo</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  value={colaboradorNome}
                  onChange={(e) => setColaboradorNome(e.target.value)}
                  placeholder="Nome do colaborador"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  CPF ou Matrícula
                </label>
                <input
                  type="text"
                  value={colaboradorCpf}
                  onChange={(e) => setColaboradorCpf(e.target.value)}
                  placeholder="000.000.000-00 ou MAT-001"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Cargo / Função
                </label>
                <input
                  type="text"
                  value={colaboradorCargo}
                  onChange={(e) => setColaboradorCargo(e.target.value)}
                  placeholder="Ex: Técnico de Manutenção, Conferente"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Setor / Lotação
                </label>
                <input
                  type="text"
                  value={colaboradorSetor}
                  onChange={(e) => setColaboradorSetor(e.target.value)}
                  placeholder="Ex: Armazém 01, Classificação"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Condições de Entrega e Acessórios */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase text-[11px] tracking-wider">
              <ShieldCheck size={14} className="text-amber-500" />
              <span>Condições de Entrega</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Estado de Conservação
                </label>
                <select
                  value={estadoConservacao}
                  onChange={(e) => setEstadoConservacao(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                >
                  <option value="NOVO">Novo / Lacrado</option>
                  <option value="OTIMO">Ótimo (Sem marcas)</option>
                  <option value="BOM">Bom (Marcas normais de uso)</option>
                  <option value="REGULAR">Regular (Com desgastes aparentes)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Acessórios Inclusos
                </label>
                <input
                  type="text"
                  value={acessorios}
                  onChange={(e) => setAcessorios(e.target.value)}
                  placeholder="Ex: Carregador, Cabo, Capa"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Seção 3: Assinatura Digital do Colaborador */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Assinatura Digital do(a) Colaborador(a) (Touch ou Mouse)
            </label>
            <OsDigitalSignaturePad
              label="Assinatura do Recebedor"
              roleLabel="Colaborador Responsável"
              defaultSignerName={colaboradorNome}
              onConfirmSignature={(sig, name) => {
                setAssinaturaBase64(sig);
                if (name) setColaboradorNome(name);
              }}
              onClearSavedSignature={() => setAssinaturaBase64('')}
            />
          </div>

        </div>

        {/* Rodapé */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            {assinaturaBase64 ? '✓ Assinatura digital coletada' : 'Aguardando assinatura para emissão'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleGerarPdf}
              disabled={!colaboradorNome || isExporting}
              className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 active:bg-amber-700 disabled:opacity-50 text-white transition-all cursor-pointer text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-950/20"
            >
              <Download size={14} />
              <span>{isExporting ? 'Gerando Termo...' : 'Baixar Termo em PDF'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
};

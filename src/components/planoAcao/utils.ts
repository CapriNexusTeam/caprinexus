import { ActionItem, ActionCalculatedStats, PrazoAlert } from './types';

/**
 * Calculates deadline metrics and alerts replicating the Excel formula:
 * If Concluído:
 *   - tempo = days from dataInicio to dataConcluida (or difference from prazo)
 *   - alert = 🎉 Concluído!
 * If Not Concluído (Em Andamento / Não Iniciado / Atrasado):
 *   - daysRemaining = difference between prazo and today (negative means overdue)
 *   - if daysRemaining < 0 => ⚠️ ATRASADO!
 *   - if daysRemaining <= 7 => 📅 Vence em breve (X dias)
 *   - otherwise => ⏳ No Prazo (X dias restantes)
 */
export function calculateActionStats(item: ActionItem, referenceDateStr?: string): ActionCalculatedStats {
  const today = referenceDateStr ? new Date(referenceDateStr) : new Date();
  today.setHours(0, 0, 0, 0);

  const startDate = item.dataInicio ? new Date(item.dataInicio + 'T00:00:00') : null;
  const deadlineDate = item.prazo ? new Date(item.prazo + 'T00:00:00') : null;
  const completedDate = item.dataConcluida ? new Date(item.dataConcluida + 'T00:00:00') : null;

  if (item.status === 'Concluído') {
    if (completedDate && startDate) {
      const diffTime = completedDate.getTime() - startDate.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      
      let performance = '';
      if (deadlineDate) {
        const diffDeadline = Math.round((deadlineDate.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDeadline > 0) {
          performance = ` (${diffDeadline}d antes do prazo)`;
        } else if (diffDeadline < 0) {
          performance = ` (${Math.abs(diffDeadline)}d após prazo)`;
        } else {
          performance = ` (no dia exato)`;
        }
      }

      return {
        tempoConclusaoDias: diffDays,
        tempoTexto: `${diffDays} dias${performance}`,
        alertaPrazo: 'concluido',
        alertaTexto: '🎉 Concluído!',
        isAtrasado: false
      };
    }
    return {
      tempoConclusaoDias: 0,
      tempoTexto: 'Concluído',
      alertaPrazo: 'concluido',
      alertaTexto: '🎉 Concluído!',
      isAtrasado: false
    };
  }

  if (!deadlineDate) {
    return {
      tempoConclusaoDias: null,
      tempoTexto: '-',
      alertaPrazo: 'no_prazo',
      alertaTexto: 'Sem prazo',
      isAtrasado: false
    };
  }

  const diffTime = deadlineDate.getTime() - today.getTime();
  const daysRemaining = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    const daysOverdue = Math.abs(daysRemaining);
    return {
      tempoConclusaoDias: daysRemaining,
      tempoTexto: `${daysOverdue} dias de atraso`,
      alertaPrazo: 'atrasado',
      alertaTexto: `⚠️ ATRASADO! (${daysOverdue}d)`,
      isAtrasado: true
    };
  } else if (daysRemaining <= 7) {
    return {
      tempoConclusaoDias: daysRemaining,
      tempoTexto: `${daysRemaining} dias restantes`,
      alertaPrazo: 'vence_breve',
      alertaTexto: daysRemaining === 0 ? '📅 Vence HOJE!' : `📅 Vence em ${daysRemaining} dias`,
      isAtrasado: false
    };
  } else {
    return {
      tempoConclusaoDias: daysRemaining,
      tempoTexto: `${daysRemaining} dias restantes`,
      alertaPrazo: 'no_prazo',
      alertaTexto: `⏳ No Prazo (${daysRemaining}d)`,
      isAtrasado: false
    };
  }
}

export function formatCurrencyBRL(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

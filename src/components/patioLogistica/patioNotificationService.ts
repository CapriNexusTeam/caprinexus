// src/components/patioLogistica/patioNotificationService.ts
// Motor inteligente de notificações setoriais em tempo real do CapriFlow

import { notificationEngine } from '../../services/notificationEngine';
import { VeiculoPatio, RegistroChecklistAcesso } from './types';

/**
 * Emite sinal sonoro suave e moderno via Web Audio API
 * Funciona offline sem depender de arquivos de áudio externos
 */
export function tocarSinalNotificacao(tipo: 'sucesso' | 'alerta' | 'bloqueio' = 'sucesso') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    if (tipo === 'bloqueio') {
      // Sinal de alerta duplo grave
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(180, now + 0.15);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      // Tom harmônico suave em dois tempos (Ding-Dong agradável)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(tipo === 'alerta' ? 659.25 : 523.25, now); // E5 ou C5
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.3);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(tipo === 'alerta' ? 880 : 783.99, now + 0.15); // A5 ou G5
      gain2.gain.setValueAtTime(0.25, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.55);
    }
  } catch (_) {
    // Silencia se o navegador bloquear autoplay de áudio
  }
}

/**
 * Disparado quando um caminhão tem nova entrada registrada
 */
export async function notificarNovaEntradaPatio(veiculo: VeiculoPatio) {
  try {
    tocarSinalNotificacao('sucesso');

    await notificationEngine.emitEvent({
      deduplicationKey: `patio:entrada:${veiculo.placa}:${veiculo.id}`,
      tipo: 'patio_nova_entrada',
      prioridade: 'IMPORTANTE',
      titulo: `🚚 Caminhão no Pátio: ${veiculo.placa}`,
      mensagem: `Motorista ${veiculo.motorista} (${veiculo.transportadora || 'N/A'}) deu entrada para ${veiculo.operacao}. Aguardando Balança.`,
      modulo: 'patio_logistica',
      moduloLabel: 'Pátio & Logística',
      entityType: 'patio',
      entityId: veiculo.id,
      destinatarios: ['balanca', 'logistica', 'admin'],
      targetView: 'patio_logistica',
      targetTab: 'checklists',
      acoes: [
        { label: 'Ver Balança', action: 'VIEW' }
      ]
    });
  } catch (err) {
    console.warn('[PatioNotification] Falha ao emitir notificação de entrada:', err);
  }
}

/**
 * Disparado quando qualquer setor conclui seu checklist operacional
 * Notifica automaticamente o próximo setor da cadeia logística
 */
export async function notificarConclusaoChecklist(
  registro: RegistroChecklistAcesso,
  veiculo?: VeiculoPatio | null
) {
  const placa = veiculo?.placa || registro.veiculoId || 'Geral';
  const motorista = veiculo?.motorista || 'Motorista';
  const operacao = veiculo?.operacao || 'Operação';

  try {
    // 1. Caso crítico: Reprovação por item bloqueante
    if (registro.bloqueanteReprovado) {
      tocarSinalNotificacao('bloqueio');

      await notificationEngine.emitEvent({
        deduplicationKey: `patio:bloqueio:${placa}:${Date.now()}`,
        tipo: 'patio_bloqueio',
        prioridade: 'CRÍTICA',
        titulo: `🚨 VEÍCULO BLOQUEADO: ${placa}`,
        mensagem: `Caminhão reprovado no Checklist de ${registro.acesso.toUpperCase()}. Motivo: irregularidade crítica bloqueante. Regularização necessária antes de prosseguir.`,
        modulo: 'patio_logistica',
        moduloLabel: 'Pátio & Logística',
        entityType: 'patio',
        entityId: registro.veiculoId || registro.id,
        destinatarios: ['logistica', 'admin', 'portaria', 'balanca', 'armazem'],
        targetView: 'patio_logistica',
        targetTab: 'patio',
        acoes: [
          { label: 'Ver Fila do Pátio', action: 'VIEW' }
        ]
      });
      return;
    }

    tocarSinalNotificacao('sucesso');

    // 2. Transições normais por setor
    switch (registro.acesso) {
      case 'portaria':
        // Portaria concluída ➔ Notifica BALANÇA
        await notificationEngine.emitEvent({
          deduplicationKey: `patio:portaria_ok:${placa}:${Date.now()}`,
          tipo: 'patio_portaria_liberada',
          prioridade: 'IMPORTANTE',
          titulo: `🚚 Liberado pela Portaria: ${placa}`,
          mensagem: `Caminhão ${placa} (${motorista}) inspecionado na Portaria. Encaminhado para a Balança Rodoviária para pesagem.`,
          modulo: 'patio_logistica',
          moduloLabel: 'Pátio & Logística',
          entityType: 'patio',
          entityId: registro.veiculoId || registro.id,
          destinatarios: ['balanca', 'logistica', 'admin'],
          targetView: 'patio_logistica',
          targetTab: 'checklists',
          acoes: [{ label: 'Pesar Caminhão', action: 'VIEW' }]
        });
        break;

      case 'balanca':
        // Balança concluída ➔ Notifica ARMAZÉM e QUALIDADE
        await notificationEngine.emitEvent({
          deduplicationKey: `patio:balanca_ok:${placa}:${Date.now()}`,
          tipo: 'patio_balanca_pesado',
          prioridade: 'IMPORTANTE',
          titulo: `⚖️ Balança Concluída: ${placa}`,
          mensagem: `Caminhão ${placa} (${operacao}) pesado na Balança Rodoviária. Liberado para Doca / Amostragem.`,
          modulo: 'patio_logistica',
          moduloLabel: 'Pátio & Logística',
          entityType: 'patio',
          entityId: registro.veiculoId || registro.id,
          destinatarios: ['armazem', 'qualidade', 'logistica', 'admin'],
          targetView: 'patio_logistica',
          targetTab: 'checklists',
          acoes: [{ label: 'Conferir Doca', action: 'VIEW' }]
        });
        break;

      case 'qualidade':
        // Qualidade concluída ➔ Notifica ARMAZÉM
        await notificationEngine.emitEvent({
          deduplicationKey: `patio:qualidade_ok:${placa}:${Date.now()}`,
          tipo: 'patio_qualidade_aprovada',
          prioridade: 'INFO',
          titulo: `✨ Qualidade Aprovada: ${placa}`,
          mensagem: `Laudo e amostragem de café concluídos para o caminhão ${placa}. Liberado para descarregamento físico na doca.`,
          modulo: 'patio_logistica',
          moduloLabel: 'Pátio & Logística',
          entityType: 'patio',
          entityId: registro.veiculoId || registro.id,
          destinatarios: ['armazem', 'logistica', 'admin'],
          targetView: 'patio_logistica',
          targetTab: 'patio'
        });
        break;

      case 'armazem':
        // Armazém concluído ➔ Notifica BALANÇA e LOGÍSTICA
        await notificationEngine.emitEvent({
          deduplicationKey: `patio:armazem_ok:${placa}:${Date.now()}`,
          tipo: 'patio_armazem_doca_ok',
          prioridade: 'IMPORTANTE',
          titulo: `📦 Armazém Concluído: ${placa}`,
          mensagem: `Operação de doca finalizada para ${placa}. Caminhão encaminhado para pesagem final na Balança e conferência de Documentação.`,
          modulo: 'patio_logistica',
          moduloLabel: 'Pátio & Logística',
          entityType: 'patio',
          entityId: registro.veiculoId || registro.id,
          destinatarios: ['balanca', 'logistica', 'admin'],
          targetView: 'patio_logistica',
          targetTab: 'documentacao',
          acoes: [{ label: 'Conferir Embarque', action: 'VIEW' }]
        });
        break;

      case 'logistica':
        // Logística final ➔ Notifica PORTARIA para saída
        await notificationEngine.emitEvent({
          deduplicationKey: `patio:logistica_liberada:${placa}:${Date.now()}`,
          tipo: 'patio_saida_liberada',
          prioridade: 'IMPORTANTE',
          titulo: `🟢 Saída Liberada: ${placa}`,
          mensagem: `Documentação e lacres do caminhão ${placa} 100% conferidos e aprovados pela Logística. Liberado para saída no portão.`,
          modulo: 'patio_logistica',
          moduloLabel: 'Pátio & Logística',
          entityType: 'patio',
          entityId: registro.veiculoId || registro.id,
          destinatarios: ['portaria', 'logistica', 'admin'],
          targetView: 'patio_logistica',
          targetTab: 'patio',
          acoes: [{ label: 'Confirmar Saída', action: 'VIEW' }]
        });
        break;
    }
  } catch (err) {
    console.warn('[PatioNotification] Falha ao emitir notificação de checklist:', err);
  }
}

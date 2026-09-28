// scripts/seed_os.mjs
// Script de importação em lote (batch) das Ordens de Serviço reais no Cloud Firestore (coleção 'ordens_servico')

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuração oficial do Firebase Firestore do projeto TALOS
const firebaseConfig = {
  apiKey: "AIzaSyAgOhrsEJ1RJUnMbbrjvv9SqDBRPBTPE_k",
  authDomain: "talos-capricornio-app.firebaseapp.com",
  projectId: "talos-capricornio-app",
  storageBucket: "talos-capricornio-app.firebasestorage.app",
  messagingSenderId: "184466357457",
  appId: "1:184466357457:web:916b4715485263bed119f0"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();

// Mapeamento de tipo de manutenção para o enum interno do TALOS CMMS
function mapTipoManutencao(tipo) {
  if (!tipo) return 'CORRETIVA';
  const t = tipo.toLowerCase();
  if (t.includes('melhoria') || t.includes('instal') || t.includes('projeto')) return 'MELHORIA';
  if (t.includes('prev')) return 'PREVENTIVA';
  if (t.includes('predit')) return 'PREDITIVA';
  return 'CORRETIVA';
}

// Converte DD/MM/AAAA para YYYY-MM-DD
function parseDataToIso(dataStr) {
  if (!dataStr) return new Date().toISOString().split('T')[0];
  const parts = dataStr.split('/');
  if (parts.length === 3) {
    const dia = parts[0].padStart(2, '0');
    const mes = parts[1].padStart(2, '0');
    const ano = parts[2];
    return `${ano}-${mes}-${dia}`;
  }
  return dataStr;
}

export async function importarOrdens(dataset) {
  console.log(`\n======================================================`);
  console.log(` INICIANDO SEED DE ${dataset.length} ORDENS DE SERVIÇO NO FIRESTORE`);
  console.log(`======================================================\n`);

  const BATCH_SIZE = 400; // Limite do Firestore é 500 operações por batch
  let totalSalvas = 0;

  for (let i = 0; i < dataset.length; i += BATCH_SIZE) {
    const chunk = dataset.slice(i, i + BATCH_SIZE);
    const batch = db.batch();

    for (const item of chunk) {
      const numRaw = String(item.numeroOS || '').replace(/\D/g, '');
      const numInt = parseInt(numRaw, 10) || 0;
      const docId = `OS-${String(numInt).padStart(2, '0')}`;
      const docRef = db.collection('ordens_servico').doc(docId);

      const statusOriginal = item.status === 'Concluido' ? 'Concluido' : 'Em Aberto';
      const statusCmms = item.status === 'Concluido' ? 'CONCLUIDA' : 'ABERTA';
      const dataAberturaIso = parseDataToIso(item.dataAbertura);
      const dataFechamentoIso = item.dataFechamento ? parseDataToIso(item.dataFechamento) : null;

      const payload = {
        // Campos obrigatórios conforme diretriz
        numeroOS: String(item.numeroOS || '').padStart(2, '0'),
        dataAbertura: item.dataAbertura || '',
        solicitante: item.solicitante || 'Não Informado',
        setor: item.setor || 'Geral',
        equipamento: item.equipamento || 'Geral',
        tipoManutencao: item.tipoManutencao || 'Corretiva',
        descricao: item.descricao || '',
        status: statusOriginal,
        acoesRealizadas: item.acoesRealizadas || null,
        custo: Number(item.custo) || 0,
        dataFechamento: item.dataFechamento || null,
        tecnico: item.tecnico || null,
        criadoEm: dataAberturaIso,

        // Campos de compatibilidade total com o ecossistema TALOS CMMS
        id: docId,
        numeroOs: numInt,
        numeroOSFormatado: docId,
        titulo: `${item.equipamento || 'Equipamento'} - ${item.tipoManutencao || 'Manutenção'}`,
        tipo: mapTipoManutencao(item.tipoManutencao),
        prioridade: 'MEDIA',
        abertoPor: item.solicitante || 'Não Informado',
        nomeEquipamento: item.equipamento || 'Geral',
        departamento: item.setor || 'Geral',
        tempoParadaHoras: 0,
        custoMaoDeObra: 0,
        custoPecas: 0,
        custoTerceiros: Number(item.custo) || 0,
        pecasUtilizadas: [],
        pecasRequisitadas: [],
        atualizadoEm: new Date().toISOString()
      };

      batch.set(docRef, payload, { merge: true });
    }

    await batch.commit();
    totalSalvas += chunk.length;
    console.log(`✓ Lote persistido com sucesso: ${totalSalvas}/${dataset.length} documentos.`);
  }

  // Atualiza ou registra o sequenciador oficial no banco
  const maxNumero = Math.max(...dataset.map(d => parseInt(String(d.numeroOS).replace(/\D/g, ''), 10) || 0));
  const proximaOS = Math.max(maxNumero + 1, 374);

  await db.collection('_configuracoes').doc('sequenciador_os').set({
    ultimoNumero: maxNumero,
    proximoNumero: proximaOS,
    atualizadoEm: new Date().toISOString()
  }, { merge: true });

  console.log(`\n✓ Sequenciador atualizado: Próxima OS configurada para o número ${proximaOS}.`);
  console.log(`=== IMPORTAÇÃO CONCLUÍDA: ${totalSalvas} ORDENS SALVAS NO FIRESTORE COM SUCESSO! ===\n`);
  return { totalSalvas, proximaOS };
}

// Verifica se há arquivo JSON local com os dados completos
async function main() {
  const jsonPath = path.join(__dirname, 'dados_os.json');
  if (fs.existsSync(jsonPath)) {
    console.log(`Lendo dataset a partir de: ${jsonPath}`);
    const rawData = fs.readFileSync(jsonPath, 'utf-8');
    const dataset = JSON.parse(rawData);
    await importarOrdens(dataset);
    process.exit(0);
  } else {
    console.log(`Arquivo ${jsonPath} não encontrado. Executando com dataset inicial.`);
    // Dataset inicial das primeiras 15 OS fornecidas pelo usuário
    const datasetInicial = [
      {"numeroOS": "01", "dataAbertura": "18/02/2026", "solicitante": "Gustavo", "setor": "Rebeneficio", "equipamento": "Esteira Transportadora 04", "tipoManutencao": "Instalação/Melhoria", "descricao": "Fazer um novo caminho para o café, Da esteira transportadora p/ ELE N 7 até a caixa de saida (ESCOLHA E RESIDUO)", "status": "Concluido", "acoesRealizadas": "realizado com sucesso", "custo": 0.0, "dataFechamento": "02/06/2026", "tecnico": "Gustavo"},
      {"numeroOS": "02", "dataAbertura": "18/02/2026", "solicitante": "Paulo César", "setor": "Rebeneficio", "equipamento": "Caixa/Silo", "tipoManutencao": "Instalação/Melhoria", "descricao": "Instalar visores de acrilicos nas caixas", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "03", "dataAbertura": "18/02/2026", "solicitante": "Paulo César", "setor": "Rebeneficio", "equipamento": "Elevador", "tipoManutencao": "Instalação/Melhoria", "descricao": "Suspender as botoeiras de emergência dos elevadores (17 ao todo)", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "04", "dataAbertura": "25/02/2026", "solicitante": "Wilian", "setor": "Rebeneficio", "equipamento": "Elevador", "tipoManutencao": "Instalação/Melhoria", "descricao": "Instalar encamento na cabeça do Elevador para a turbina, para sugar o pó do Elevador 23", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "05", "dataAbertura": "06/03/2026", "solicitante": "Otávio Sandrin", "setor": "Sala de Torra", "equipamento": "Câmera", "tipoManutencao": "Instalação/Melhoria", "descricao": "Instalação de câmera na sala de torra", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "06", "dataAbertura": "06/03/2026", "solicitante": "Wilian", "setor": "Recebimento", "equipamento": "Esteira", "tipoManutencao": "Instalação/Melhoria", "descricao": "Mudar o sistema de abertura de fluxo de entrada de café da moega para a esteira.", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "07", "dataAbertura": "20/03/2026", "solicitante": "Wilian", "setor": "Armazém", "equipamento": "Porta", "tipoManutencao": "Instalação/Melhoria", "descricao": "Desenvolver e instalar um sistema de abertura (retrátil ou corrediço) para as cortinas de grandes dimensões.", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "08", "dataAbertura": "23/03/2026", "solicitante": "Wilian", "setor": "Expedição", "equipamento": "Caixa/Silo", "tipoManutencao": "Instalação/Melhoria", "descricao": "Reposicionamento do imã da caixa final", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "09", "dataAbertura": "23/03/2026", "solicitante": "Wilian", "setor": "Rebeneficio", "equipamento": "Caixa Silo", "tipoManutencao": "Instalação/Melhoria", "descricao": "Reposicionamento do imã da caixa final", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "10", "dataAbertura": "26/03/2026", "solicitante": "Marcos", "setor": "Classificação", "equipamento": "Porta", "tipoManutencao": "Corretiva", "descricao": "Porta da classificação travando ao abrir possivelmente rolamento", "status": "Concluido", "acoesRealizadas": "Foi feito a lubrificação dos rodantes e o alinhamento", "custo": 0.0, "dataFechamento": "16/06/2026", "tecnico": "Gustavo"},
      {"numeroOS": "11", "dataAbertura": "30/03/2026", "solicitante": "Paulo César", "setor": "Rebeneficio", "equipamento": "Turbina Sugador Mesa Atrás", "tipoManutencao": "Corretiva", "descricao": "Turbina da mesa densimétrica 4 puxando grãos de café pra dentro do bag de pó.", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "12", "dataAbertura": "30/03/2026", "solicitante": "Marcos", "setor": "Sala de Prova", "equipamento": "Mesa", "tipoManutencao": "Corretiva", "descricao": "Limpeza parte de dentro do vidro da mesa de prova.", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null},
      {"numeroOS": "13", "dataAbertura": "31/03/2026", "solicitante": "Marcos", "setor": "Sala de Torra", "equipamento": "Teto", "tipoManutencao": "Corretiva", "descricao": "Parede apresenta umidade vinda do ladrão do ar condicionado, ao qual compromete a parede interna", "status": "Concluido", "acoesRealizadas": "dreno escoando água no meio da calçada.", "custo": 32.0, "dataFechamento": "10/06/2026", "tecnico": "Gustavo"},
      {"numeroOS": "14", "dataAbertura": "01/04/2026", "solicitante": "Wilian", "setor": "Capricornio (Prédio)", "equipamento": "Lampada", "tipoManutencao": "Corretiva", "descricao": "Troca das Luminaria Publica 150w Led Slim Smd Ip67 Rua do balanção 120T", "status": "Concluido", "acoesRealizadas": "Troca concluída", "custo": 0.0, "dataFechamento": "29/07/2026", "tecnico": "Gustavo"},
      {"numeroOS": "15", "dataAbertura": "04/04/2026", "solicitante": "Marcos", "setor": "Classificação", "equipamento": "Piso", "tipoManutencao": "Instalação/Melhoria", "descricao": "Pintura/Manutenção no chão", "status": "Em Aberto", "acoesRealizadas": "", "custo": 0.0, "dataFechamento": null, "tecnico": null}
    ];
    await importarOrdens(datasetInicial);
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Erro fatal ao executar seed de OS:', err);
  process.exit(1);
});

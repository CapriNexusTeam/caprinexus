import {
  ParametrosConfig,
  ResumoSetorCalculado,
  RuaArmazem,
  RuaCalculada,
  SetorArmazem,
  StatusOcupacao
} from './types';

export function calcularRua(rua: RuaArmazem, config: ParametrosConfig): RuaCalculada {
  let capacidadeKg = 0;
  let pesoOcupadoKg = 0;

  if (rua.tecnologia === 'Apoio') {
    capacidadeKg = 0;
    pesoOcupadoKg = 0;
  } else if (rua.tecnologia === 'Pallet') {
    const pesoPorPallet = config.cenarioPallet === '60kg' ? config.pesoPallet60kg : config.pesoPallet30kg;
    capacidadeKg = rua.capacidadeUnidades * pesoPorPallet;
    pesoOcupadoKg = Math.min(rua.unidadesOcupadas, rua.capacidadeUnidades) * pesoPorPallet;
  } else if (rua.tecnologia === 'Bag') {
    capacidadeKg = rua.capacidadeUnidades * config.pesoPorBagKg;
    pesoOcupadoKg = Math.min(rua.unidadesOcupadas, rua.capacidadeUnidades) * config.pesoPorBagKg;
  }

  const capacidadeTon = Number((capacidadeKg / 1000).toFixed(2));
  const pesoOcupadoTon = Number((pesoOcupadoKg / 1000).toFixed(2));
  const unidadesLivres = Math.max(0, rua.capacidadeUnidades - rua.unidadesOcupadas);

  let ocupacaoPercent = 0;
  if (rua.capacidadeUnidades > 0) {
    ocupacaoPercent = Number(((rua.unidadesOcupadas / rua.capacidadeUnidades) * 100).toFixed(1));
  }

  let status: StatusOcupacao = 'Vazio';
  if (rua.tecnologia === 'Apoio') {
    status = 'Apoio';
  } else if (ocupacaoPercent >= config.limiteCriticoPercent) {
    status = 'Crítico';
  } else if (ocupacaoPercent >= config.limiteAtencaoPercent) {
    status = 'Atenção';
  } else if (ocupacaoPercent > 0) {
    status = 'Normal';
  } else {
    status = 'Vazio';
  }

  return {
    ...rua,
    capacidadeKg,
    capacidadeTon,
    pesoOcupadoKg,
    pesoOcupadoTon,
    unidadesLivres,
    ocupacaoPercent,
    status
  };
}

export function calcularResumoSetores(ruas: RuaArmazem[], config: ParametrosConfig): ResumoSetorCalculado[] {
  const setores: SetorArmazem[] = [
    'Mercado Interno',
    'Exportação',
    'Embalagem',
    'Expedição',
    'Rebenefício',
    'Estoque',
    'Recebimento',
    'Pulmão',
    'Não Conformidade',
    'Café Certificado'
  ];

  return setores.map(setor => {
    const ruasDoSetor = ruas.filter(r => r.setor === setor).map(r => calcularRua(r, config));
    const totalRuas = ruasDoSetor.length;
    const totalQuadrados = ruasDoSetor.reduce((acc, r) => acc + r.quadrados, 0);
    const capacidadeUnidades = ruasDoSetor.reduce((acc, r) => acc + r.capacidadeUnidades, 0);
    const unidadesOcupadas = ruasDoSetor.reduce((acc, r) => acc + r.unidadesOcupadas, 0);
    const unidadesLivres = ruasDoSetor.reduce((acc, r) => acc + r.unidadesLivres, 0);
    const capacidadeTon = Number(ruasDoSetor.reduce((acc, r) => acc + r.capacidadeTon, 0).toFixed(2));
    const ocupadoTon = Number(ruasDoSetor.reduce((acc, r) => acc + r.pesoOcupadoTon, 0).toFixed(2));
    const livreTon = Number(Math.max(0, capacidadeTon - ocupadoTon).toFixed(2));

    let ocupacaoPercent = 0;
    if (capacidadeUnidades > 0) {
      ocupacaoPercent = Number(((unidadesOcupadas / capacidadeUnidades) * 100).toFixed(1));
    }

    let statusGeral: StatusOcupacao = 'Vazio';
    if (setor === 'Embalagem') {
      statusGeral = 'Apoio';
    } else if (ocupacaoPercent >= config.limiteCriticoPercent) {
      statusGeral = 'Crítico';
    } else if (ocupacaoPercent >= config.limiteAtencaoPercent) {
      statusGeral = 'Atenção';
    } else if (ocupacaoPercent > 0) {
      statusGeral = 'Normal';
    }

    const tecnologiaPrincipal = ruasDoSetor[0]?.tecnologia || 'Bag';

    return {
      setor,
      tecnologiaPrincipal,
      totalRuas,
      totalQuadrados: Number(totalQuadrados.toFixed(1)),
      capacidadeUnidades: Math.round(capacidadeUnidades),
      unidadesOcupadas: Math.round(unidadesOcupadas),
      unidadesLivres: Math.round(unidadesLivres),
      capacidadeTon,
      ocupadoTon,
      livreTon,
      ocupacaoPercent,
      statusGeral
    };
  });
}

export function calcularTotaisGlobais(ruas: RuaArmazem[], config: ParametrosConfig) {
  const calculadas = ruas.map(r => calcularRua(r, config));

  const totalRuas = calculadas.length;
  const totalQuadrados = calculadas.reduce((acc, r) => acc + r.quadrados, 0);

  // Capacidade em Bags
  const ruasBag = calculadas.filter(r => r.tecnologia === 'Bag');
  const capBagsQtd = ruasBag.reduce((acc, r) => acc + r.capacidadeUnidades, 0);
  const capBagsTon = Number((capBagsQtd * config.pesoPorBagKg / 1000).toFixed(2));
  const ocupBagsQtd = ruasBag.reduce((acc, r) => acc + r.unidadesOcupadas, 0);
  const ocupBagsTon = Number((ocupBagsQtd * config.pesoPorBagKg / 1000).toFixed(2));

  // Capacidade em Pallets
  const ruasPallet = calculadas.filter(r => r.tecnologia === 'Pallet');
  const capPalletsQtd = ruasPallet.reduce((acc, r) => acc + r.capacidadeUnidades, 0);
  const pesoPorPallet = config.cenarioPallet === '60kg' ? config.pesoPallet60kg : config.pesoPallet30kg;
  const capPalletTon = Number((capPalletsQtd * pesoPorPallet / 1000).toFixed(2));
  const ocupPalletsQtd = ruasPallet.reduce((acc, r) => acc + r.unidadesOcupadas, 0);
  const ocupPalletTon = Number((ocupPalletsQtd * pesoPorPallet / 1000).toFixed(2));

  // Total Geral
  const capacidadeTotalTon = Number((capBagsTon + capPalletTon).toFixed(2));
  const ocupadoTotalTon = Number((ocupBagsTon + ocupPalletTon).toFixed(2));
  const livreTotalTon = Number(Math.max(0, capacidadeTotalTon - ocupadoTotalTon).toFixed(2));

  const ocupacaoGlobalPercent = capacidadeTotalTon > 0 
    ? Number(((ocupadoTotalTon / capacidadeTotalTon) * 100).toFixed(2)) 
    : 0;

  // Equivalente em Sacas 60kg
  const capacidadeTotalSacas60kg = Math.round((capacidadeTotalTon * 1000) / 60);
  const ocupadoTotalSacas60kg = Math.round((ocupadoTotalTon * 1000) / 60);

  return {
    totalRuas,
    totalQuadrados: Number(totalQuadrados.toFixed(1)),
    capBagsQtd,
    capBagsTon,
    ocupBagsQtd,
    ocupBagsTon,
    capPalletsQtd,
    capPalletTon,
    ocupPalletsQtd,
    ocupPalletTon,
    capacidadeTotalTon,
    ocupadoTotalTon,
    livreTotalTon,
    ocupacaoGlobalPercent,
    capacidadeTotalSacas60kg,
    ocupadoTotalSacas60kg
  };
}

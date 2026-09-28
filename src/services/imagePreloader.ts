/**
 * TALOS Image Preloader Service
 * Preloads all heavy module background and banner images into browser cache
 * immediately upon application initialization for instant (0ms) tab switching.
 */

export const PRELOAD_IMAGES: string[] = [
  '/painel_gerencial_bg.jpg?v=1',
  '/boletim_producao_bg.jpg?v=1',
  '/nc_ac_bg.jpg?v=1',
  '/almoxarifado_bg.jpg?v=1',
  '/consumo_glp_bg.jpg?v=1',
  '/fog_desinfestacao_bg.jpg?v=1',
  '/horas_extras_bg.jpg?v=1',
  '/movimentacao_carga_bg.jpg?v=1',
  '/cafe_terceiros_bg.jpg?v=1',
  '/logistica_armazem_bg.jpg?v=1',
  '/ordens_servico_bg.jpg?v=1',
  '/inventario_patrimonial_bg.jpg?v=1',
  '/plano_acao_bg.jpg?v=1',
  '/log_sistema_bg.jpg?v=1',
  '/usuarios_bg.jpg?v=1',
  '/lixeira_bg.jpg?v=1',
  '/absenteismo_rh_bg.jpg?v=1',
  '/absenteismo_rh_bg.jpg?v=2',
  '/controle_goteiras_bg.jpg?v=1',
  '/nuvem_ideias_bg.jpg?v=1',
  '/avaliacao_desempenho_bg.jpg?v=1',
  '/logistica_balanca_bg.jpg?v=1',
  '/roasted_coffee_beans.jpg',
  '/sindicato_movimentadores_logo.png',
  '/TALOS.png',
  '/talos-global-bg.svg'
];

export function preloadAllModuleImages(): void {
  if (typeof window === 'undefined') return;

  // Use requestIdleCallback or setTimeout to not block initial render
  const runPreload = () => {
    PRELOAD_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  };

  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(runPreload);
  } else {
    setTimeout(runPreload, 100);
  }
}

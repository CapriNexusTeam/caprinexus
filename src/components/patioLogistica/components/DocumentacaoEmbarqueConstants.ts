export interface PerguntaChecklistContainer {
  id: string;
  grupo: 'Limpeza' | 'Estrutura' | 'Considerações finais';
  grupoEn: string;
  textoPt: string;
  textoEn: string;
}

export const PERGUNTAS_CONTAINER_OFICIAIS: PerguntaChecklistContainer[] = [
  // Grupo: Limpeza
  {
    id: 'check_clean_residues',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existem resíduos sólidos ou líquidos dentro do container?',
    textoEn: 'Are there any solid or liquid residues inside the container?'
  },
  {
    id: 'check_clean_odor',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existe cheiro no interior do container (tinta fresca e outros)?',
    textoEn: 'Is there a smell inside the container (fresh paint and others)?'
  },
  {
    id: 'check_clean_oil',
    grupo: 'Limpeza',
    grupoEn: 'Cleaning',
    textoPt: 'Existem manchas de óleo no interior do container?',
    textoEn: 'Are there any oil stains inside the container?'
  },

  // Grupo: Estrutura
  {
    id: 'check_structure_holes',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'Com a porta do container fechada, existem furos?',
    textoEn: 'With the container door closed, are there any holes?'
  },
  {
    id: 'check_structure_seals',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'As borrachas estão em bom estado de conservação, garantindo que não haja entrada de água?',
    textoEn: 'Are the rubbers in good condition, ensuring that water does not enter?'
  },
  {
    id: 'check_structure_rings',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'As argolas para prender o liner, estão bem soldadas e não oferecem riscos de se soltarem?',
    textoEn: 'Are the rings to hold the liner well welded and do not pose a risk of coming loose?'
  },
  {
    id: 'check_structure_vents',
    grupo: 'Estrutura',
    grupoEn: 'Structure',
    textoPt: 'Os suspiros do container estão livres de fita ou papel?',
    textoEn: 'Are the container sighs free of tape or paper?'
  },

  // Grupo: Considerações Finais
  {
    id: 'check_final_approved',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Após a inspeção, o container acima especificado, está apto para o carregamento?',
    textoEn: 'After inspection, is the above specified container suitable for loading?'
  },
  {
    id: 'check_final_lining',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Container com Kit Forração?',
    textoEn: 'Container with Lining Kit?'
  },
  {
    id: 'check_corrugated_lining',
    grupo: 'Considerações finais',
    grupoEn: 'Final considerations',
    textoPt: 'Kit Forração corrugado?',
    textoEn: 'Corrugated Paper Lining?'
  }
];

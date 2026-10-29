# Diretrizes e Regras de Desenvolvimento do Sistema CAPRI_NEXUS

Este documento estabelece as regras obrigatórias para análise, alteração, manutenção, correção, criação de funcionalidades, versionamento e deploy do sistema CAPRI_NEXUS.

As diretrizes devem ser respeitadas por qualquer desenvolvedor, agente de inteligência artificial, IDE assistida ou automação que trabalhe no projeto.

O identificador técnico do projeto pode permanecer como `CAPRI_NEXUS`. Nos elementos visíveis ao usuário, utilizar a marca oficial `Caprinexus`.

---

## 1. Entendimento da solicitação

Antes de alterar qualquer arquivo, o responsável deverá:

1. Ler integralmente a solicitação.
2. Identificar o objetivo principal.
3. Identificar o módulo, tela, componente ou regra afetada.
4. Localizar os arquivos envolvidos.
5. Verificar dependências e possíveis impactos.
6. Confirmar se existem dúvidas que alterem o resultado.
7. Definir critérios objetivos de aceite.
8. Definir os testes necessários.

Não iniciar uma alteração enquanto o objetivo estiver ambíguo.

Não inventar regras de negócio, campos, permissões, fluxos ou comportamentos não informados.

Dúvidas pequenas que não mudem o funcionamento podem ser resolvidas mantendo o padrão já existente. Dúvidas que possam alterar dados, permissões, cálculos ou fluxos deverão ser apresentadas ao usuário.

---

## 2. Planejamento obrigatório para mudanças estruturais

Antes de modificar o código em mudanças estruturais, apresentar um plano técnico contendo:

- objetivo;
- arquivos previstos;
- funcionamento esperado;
- impacto nos dados existentes;
- impacto nas permissões;
- riscos;
- estratégia de reversão;
- critérios de aceite;
- testes obrigatórios.

Aplicam-se como mudanças estruturais, entre outras:

- Firebase ou Firestore;
- LocalStorage ou outra persistência;
- estrutura de banco de dados;
- migração ou exclusão de dados;
- autenticação;
- permissões e RBAC;
- novas rotas;
- integrações entre módulos;
- arquivos globais;
- instalação ou atualização de dependências;
- refatoração de mais de um módulo;
- mudança no processo de deploy;
- contratos de API;
- tipos compartilhados;
- alterações em PWA ou Service Worker;
- funções de reset ou restauração;
- alterações que possam afetar usuários ativos.

### 2.1 Aprovação automática do plano

A partir da solicitação do usuário, todo plano de execução apresentado para atender essa solicitação é considerado **automaticamente aprovado**, sem necessidade de uma segunda confirmação.

Fluxo obrigatório:

```text
SOLICITAÇÃO DO USUÁRIO
→ PLANO TÉCNICO
→ INÍCIO IMEDIATO DA IMPLEMENTAÇÃO
→ TESTES
→ CORREÇÕES
→ VALIDAÇÃO
→ PUBLICAÇÃO
```

O responsável não deve interromper a execução apenas para perguntar se pode iniciar um plano que já decorre diretamente de uma solicitação do usuário.

### 2.2 Regra de continuidade

Enquanto o usuário não disser expressamente que determinada demanda, plano ou alteração **não está mais aprovada**, considerar a execução autorizada.

Se durante a implementação surgir erro, regressão ou comportamento inesperado:

1. interromper somente a etapa afetada;
2. identificar a causa;
3. corrigir a partir do estado atual quando for seguro;
4. repetir os testes;
5. se a correção não for segura ou produzir regressão relevante, reverter somente a alteração da tarefa ao último estado estável conhecido;
6. nunca utilizar rollback global, `reset --hard`, `push --force` ou qualquer ação que apague trabalho válido de outras demandas;
7. documentar o ajuste ou reversão no relatório final.

A implementação deve continuar automaticamente após a correção ou reversão, sem nova solicitação de aprovação, salvo quando surgir uma decisão de negócio realmente nova, uma operação destrutiva não prevista ou risco concreto de perda/corrupção de dados.

---

## 3. Sincronização entre desenvolvedores

Antes de iniciar qualquer alteração, verificar:

```bash
git status
git branch --show-current
git fetch origin
```

Se a árvore de trabalho estiver limpa, sincronizar:

```bash
git pull --rebase origin main
```

Se existirem alterações locais não commitadas, conflitos ou arquivos modificados por outro desenvolvedor:

1. não apagar;
2. não sobrescrever;
3. não descartar;
4. identificar a origem das alterações;
5. interromper a sincronização quando houver risco;
6. informar o usuário.

É proibido utilizar:

```bash
git push --force
git push -f
git reset --hard
```

Também é proibido:

- apagar commits;
- reescrever o histórico;
- excluir branches;
- descartar alterações de outro desenvolvedor;
- resolver conflitos sem compreender os dois lados;
- realizar push contendo arquivos que não pertencem à tarefa.

---

## 4. Escopo cirúrgico e prevenção de regressões

Toda implementação deverá utilizar o menor conjunto de arquivos e linhas tecnicamente necessário.

Podem ser modificados:

- o arquivo-alvo;
- componentes diretamente dependentes;
- tipos necessários;
- serviços relacionados;
- testes diretamente relacionados;
- configurações indispensáveis.

Alterações em arquivos adicionais deverão possuir justificativa técnica.

É proibido:

- alterar funcionalidades que não fazem parte da solicitação;
- aproveitar a tarefa para realizar mudanças não pedidas;
- remover recursos para simplificar a implementação;
- alterar textos, cores ou layouts não solicitados;
- substituir componentes existentes sem necessidade;
- desativar validações;
- modificar permissões;
- apagar dados;
- introduzir dados fictícios;
- alterar comportamentos globais sem aprovação.

---

## 5. Arquivos globais protegidos

Os seguintes arquivos e grupos são considerados globais e protegidos:

```text
App.tsx
Layout.tsx
Header.tsx
Sidebar.tsx
src/types/index.ts
rbac.ts
arquivos centrais de rotas
arquivos globais de tema
arquivos globais de autenticação
configurações centrais do Firebase
Service Worker
manifesto da PWA
```

Esses arquivos somente poderão ser alterados quando:

- o usuário solicitar expressamente uma alteração global; ou
- uma mudança estrutural aprovada depender tecnicamente disso.

Antes de modificar um arquivo global, informar:

1. motivo;
2. arquivos afetados;
3. riscos;
4. comportamento esperado;
5. testes necessários.

---

## 6. Proibição de reescrita destrutiva

Nunca substituir ou reescrever um arquivo completo quando uma alteração pontual for suficiente.

Utilizar diffs pequenos, localizados e rastreáveis.

Uma reescrita integral somente será permitida quando:

- houver necessidade técnica comprovada;
- o usuário autorizar;
- todas as funcionalidades anteriores forem preservadas;
- houver estratégia de reversão;
- os testes necessários forem executados.

Não utilizar uma reescrita completa como atalho para evitar compreender o código existente.

---

## 7. Preservação das funcionalidades existentes

Toda funcionalidade fora do escopo deverá permanecer inalterada.

Antes de concluir, verificar se a alteração afetou:

- navegação;
- autenticação;
- permissões;
- tema claro;
- tema escuro;
- mobile;
- desktop;
- persistência;
- notificações;
- filtros;
- ordenações;
- cálculos;
- relatórios;
- integrações;
- dados existentes.

Correções não podem criar regressões em outros módulos.

---

## 8. Padrão arquitetural de layout

Todas as novas páginas e visualizações principais deverão utilizar:

```tsx
<ModuleContainer>
  {/* Conteúdo do módulo */}
</ModuleContainer>
```

Quando o componente não for aplicável, utilizar:

```tsx
<div className="p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
  {/* Conteúdo do módulo */}
</div>
```

É proibido utilizar `max-w-7xl` ou limitações arbitrárias menores nos wrappers principais.

A largura homologada para os módulos é:

```text
max-w-[1600px]
```

Modais, formulários e componentes internos podem utilizar larguras menores quando necessário para legibilidade.

Antes de criar um componente, verificar se já existe uma solução homologada reutilizável.

---

## 9. Backgrounds e banners homologados

Módulos que já possuam identidade visual deverão manter suas imagens temáticas, banners, cores e overlays.

Estrutura homologada:

```tsx
<div className="relative min-h-screen">
  <div
    className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
    aria-hidden="true"
  >
    <img
      src="/<nome_da_imagem>_bg.jpg?v=1"
      alt=""
      className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
    />

    <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65" />

    <div className="absolute inset-0 bg-radial from-<theme-color>-500/5 via-transparent to-slate-950/70" />
  </div>

  <ModuleContainer className="relative z-10">
    <ModuleBanner
      title="..."
      subtitle="..."
      themeColor="..."
      backgroundImage="/<nome_da_imagem>_bg.jpg?v=1"
    />

    {/* Conteúdo */}
  </ModuleContainer>
</div>
```

É proibido, sem solicitação expressa:

- remover backgrounds;
- trocar imagens homologadas;
- alterar a opacidade de 35%;
- remover banners;
- mudar cores temáticas;
- modificar overlays;
- descaracterizar visualmente o módulo.

Imagens exclusivamente decorativas deverão utilizar `alt=""` e `aria-hidden="true"`.

---

## 10. Ícones semânticos e proibição de aparência gerada por IA

Todo ícone deverá representar diretamente a função, ação, módulo, aba, card ou informação à qual está associado.

É proibido utilizar:

- ícones abstratos sem significado operacional;
- símbolos aleatórios combinados;
- ícones decorativos com brilho, estrelas ou efeitos mágicos;
- imagens genéricas com aparência de conteúdo gerado por inteligência artificial;
- ilustrações decorativas no lugar de ícones funcionais;
- emojis como ícones da interface;
- imagens rasterizadas para representar botões, abas ou cards;
- ícones que não tenham relação com a funcionalidade;
- estilos excessivamente tridimensionais, neon ou fantasiosos;
- bibliotecas diferentes sem necessidade;
- ícones diferentes para a mesma função.

Cards e abas deverão utilizar o ícone que represente seu conteúdo.

Exemplos de associação:

- Almoxarifado: caixa, pacote ou estoque;
- Ordem de Serviço: prancheta, ferramenta ou documento técnico;
- Manutenção: chave de boca ou engrenagem;
- Registro Patrimonial: etiqueta, QR Code ou equipamento;
- Recebimento: caminhão entrando ou recebimento de carga;
- Expedição: caminhão saindo ou envio;
- Rebenefício: equipamento, engrenagem ou fluxo operacional;
- Qualidade: escudo de verificação ou checklist;
- Usuários: grupo de pessoas;
- Permissões: escudo, chave ou cadeado;
- Calendário: calendário;
- Notificações: sino;
- Relatórios: gráfico ou documento;
- Configurações: engrenagem;
- Editar: lápis;
- Excluir: lixeira;
- Adicionar: sinal de adição;
- Pesquisar: lupa.

Regras obrigatórias:

1. Utilizar prioritariamente a biblioteca já adotada pelo sistema.
2. Não criar SVG ou imagem quando já existir um ícone apropriado.
3. Não misturar estilos preenchidos, contornados e ilustrativos.
4. Manter tamanho, espessura, cor e alinhamento consistentes.
5. Utilizar o mesmo ícone para a mesma função.
6. Permitir a aplicação da cor temática do módulo sem efeitos exagerados.
7. Utilizar `aria-label` em botões compostos somente por ícones.
8. Quando não existir um ícone exato, utilizar o símbolo funcional mais próximo.
9. Em caso de dúvida, priorizar significado e clareza, não decoração.
10. Logotipos e imagens institucionais homologadas são exceções.

Uma alteração visual não será aprovada se apresentar ícones genéricos, aleatórios ou com aparência evidente de conteúdo criado por IA.

---

## 11. Consistência visual

Obrigatoriamente:

- reutilizar componentes existentes;
- utilizar os tokens e cores homologados;
- manter espaçamentos consistentes;
- preservar tipografia;
- manter bordas e sombras coerentes;
- utilizar a biblioteca de ícones existente;
- manter estados de hover, foco, carregamento e desabilitado;
- evitar estilos inline quando houver padrão existente;
- evitar duplicação de classes;
- manter o mesmo padrão visual entre telas relacionadas.

É proibido criar um novo estilo isolado que pareça pertencer a outro sistema.

A interface deverá parecer planejada e consistente, sem excesso de efeitos, gradientes, brilhos, ilustrações ou elementos meramente decorativos.

---

## 12. Responsividade obrigatória

Toda alteração visual deverá considerar:

- celular;
- tablet;
- desktop;
- telas grandes;
- tema claro;
- tema escuro;
- textos extensos;
- listas vazias;
- grande quantidade de registros;
- campos com valores longos;
- carregamento;
- erro.

É proibido corrigir o desktop prejudicando o mobile ou corrigir o mobile prejudicando o desktop.

A interface não poderá apresentar:

- rolagem horizontal desnecessária;
- sobreposição;
- textos importantes cortados;
- botões inacessíveis;
- elementos fora da tela;
- filtros inutilizáveis;
- tabelas impossíveis de consultar;
- modais maiores que a tela.

---

## 13. Acessibilidade

Toda nova interface deverá possuir, quando aplicável:

- labels associados aos campos;
- `aria-label` em botões com ícones;
- foco visível;
- navegação por teclado;
- ordem lógica de navegação;
- contraste suficiente;
- mensagens de erro compreensíveis;
- botões com `type` definido;
- confirmação para ações destrutivas;
- indicação textual além da cor.

Não utilizar apenas cor para representar sucesso, erro, prioridade ou situação.

---

## 14. Terminologia oficial

### 14.1 Caractere comercial

É proibido utilizar `&` em textos visíveis, incluindo:

- títulos;
- banners;
- menus;
- abas;
- botões;
- descrições;
- mensagens;
- relatórios;
- cabeçalhos.

Utilizar sempre `e`.

Exemplos corretos:

```text
Fila de Maquinação e Operações
Maquinação e Rebenefício
Termonebulização e Desinfecção
```

Essa proibição não se aplica a operadores de código, como `&&`, URLs ou conteúdos técnicos obrigatórios.

### 14.2 Terminologia de processamento

É proibido utilizar a palavra “beneficiamento” nos textos visíveis e na terminologia operacional.

O termo oficial é:

```text
Rebenefício
```

Exemplos:

```text
Fila de Rebenefício
Maquinação e Rebenefício
Operações de Rebenefício
```

Identificadores técnicos antigos não deverão ser renomeados automaticamente quando isso puder quebrar rotas, integrações, banco de dados ou históricos.

### 14.3 Nome do sistema

Utilizar `Caprinexus` nos elementos visíveis.

Não utilizar novamente nomes antigos como `Talos`, salvo em registros históricos ou migrações técnicas que dependam deles.

---

## 15. Formulários e experiência do usuário

Todo formulário deverá:

- indicar campos obrigatórios;
- validar antes de salvar;
- impedir envio duplicado;
- preservar dados digitados quando ocorrer erro recuperável;
- apresentar carregamento;
- informar sucesso somente após confirmação real;
- apresentar mensagens compreensíveis;
- manter botões desabilitados durante o processamento;
- posicionar o foco no primeiro erro relevante;
- confirmar ações irreversíveis.

É proibido apresentar sucesso antes da confirmação do banco de dados ou serviço responsável.

---

## 16. Persistência e integridade dos dados

É proibido apagar, redefinir, substituir ou migrar dados existentes sem autorização expressa.

Toda alteração de persistência deverá:

1. preservar dados existentes;
2. tratar registros antigos;
3. definir valores padrão seguros;
4. evitar perda silenciosa;
5. tratar falhas de leitura e gravação;
6. impedir duplicidades;
7. validar os dados;
8. informar erros;
9. possuir estratégia de reversão quando aplicável.

Alterações em Firestore deverão considerar:

- regras de segurança;
- índices;
- consultas;
- custos;
- permissões;
- compatibilidade com documentos existentes;
- quantidade de leituras;
- listeners ativos;
- paginação;
- migração de registros antigos.

É proibido incluir dados fictícios, mocks ou bases de demonstração na produção sem autorização.

---

## 17. Exclusões, resets e ações destrutivas

Nenhuma função de exclusão em massa, restauração, limpeza, reset ou sobrescrita poderá ser criada ou executada sem confirmação expressa.

Ações destrutivas deverão:

- identificar claramente o que será removido;
- solicitar confirmação;
- impedir execução acidental;
- informar se existe recuperação;
- registrar o resultado;
- apresentar erro quando a operação falhar.

Quando possível, utilizar exclusão lógica ou mecanismo recuperável.

É proibido esconder reset de dados em botões genéricos ou menus pouco claros.

---

## 18. Autenticação, permissões e RBAC

Permissões deverão seguir o princípio de menor privilégio.

É proibido:

- conceder acesso global por conveniência;
- depender apenas de esconder botões;
- desativar verificações de autorização;
- criar usuários administrativos automaticamente;
- inserir permissões fixas sem necessidade;
- permitir acesso indevido entre módulos;
- confiar somente no frontend para proteger dados.

Toda alteração de permissão deverá validar:

- usuário autorizado;
- usuário sem autorização;
- acesso direto pela URL;
- persistência da sessão;
- comportamento após logout;
- regras do Firestore ou backend;
- comportamento no mobile e desktop.

---

## 19. Segurança e informações confidenciais

Nunca expor ou incluir no repositório:

- senhas;
- tokens;
- chaves privadas;
- credenciais;
- cookies;
- dados pessoais desnecessários;
- arquivos `.env`;
- informações confidenciais de produção.

É proibido:

- desativar segurança para concluir uma tarefa;
- modificar `.gitignore` para enviar arquivos confidenciais;
- registrar dados sensíveis em logs;
- copiar credenciais para prompts;
- inserir segredos diretamente no código;
- publicar arquivos de configuração privados.

---

## 20. PWA, cache e atualização entre dispositivos

Alterações em PWA, cache ou Service Worker exigem planejamento prévio.

Toda mudança deverá evitar que celular e desktop apresentem versões diferentes do sistema.

Quando houver nova versão:

- o cache deverá ser invalidado corretamente;
- os arquivos alterados deverão receber versão atualizada quando necessário;
- a atualização não deverá depender permanentemente de limpeza manual;
- dados locais do usuário não poderão ser apagados sem autorização;
- o usuário deverá receber orientação quando for necessário recarregar;
- versões antigas não deverão permanecer presas no dispositivo.

É proibido corrigir problemas de cache apagando dados persistentes do usuário sem confirmação.

---

## 21. Datas, horários, números e unidades

Dados visíveis deverão seguir o padrão brasileiro, salvo regra específica.

Utilizar, quando aplicável:

```text
Data: dd/mm/aaaa
Horário: HH:mm
Moeda: R$ 1.234,56
Decimal: 1.234,56
Peso: kg
Quantidade: sacas, bags ou unidades
```

Não misturar formatos brasileiros e americanos na mesma tela.

Cálculos deverão manter precisão adequada e evitar arredondamentos silenciosos.

Datas armazenadas deverão preservar consistência de fuso horário.

---

## 22. Desempenho

Evitar:

- consultas desnecessárias;
- leitura integral de coleções grandes;
- listeners duplicados;
- renderizações excessivas;
- loops pesados na interface;
- carregamento repetido da mesma imagem;
- requisições sem cancelamento;
- componentes duplicados;
- dependências pesadas sem necessidade.

Listas extensas deverão utilizar paginação, filtros ou carregamento progressivo quando necessário.

Listeners deverão ser encerrados corretamente quando o componente for desmontado.

Otimizações não poderão alterar regras de negócio nem remover funcionalidades.

---

## 23. Dependências e gerenciador de pacotes

Utilizar o gerenciador já definido pelo projeto.

Não misturar:

```text
npm
pnpm
yarn
```

A identificação deverá ser feita pelo arquivo de lock existente.

É proibido instalar, remover ou atualizar dependências sem necessidade e sem aprovação quando houver impacto estrutural.

Quando uma dependência for aprovada:

- utilizar versão compatível;
- atualizar o lockfile correspondente;
- justificar a necessidade;
- verificar vulnerabilidades relevantes;
- confirmar que o build continua funcionando.

---

## 24. Tratamento de erros e estados da interface

Toda funcionalidade assíncrona deverá prever:

- carregamento;
- sucesso;
- ausência de dados;
- erro;
- nova tentativa;
- prevenção de cliques duplicados;
- desmontagem do componente;
- perda temporária de conexão, quando aplicável.

É proibido:

- ignorar erros silenciosamente;
- mostrar sucesso falso;
- deixar carregamento infinito;
- exibir mensagens técnicas ao usuário final;
- esconder falhas de persistência;
- manter `console.log` de diagnóstico na produção.

---

## 25. Qualidade do código

Toda implementação deverá:

- manter tipagem segura;
- evitar `any` sem justificativa;
- evitar duplicação;
- utilizar nomes claros;
- manter funções com responsabilidade definida;
- remover imports não utilizados;
- remover código morto;
- preservar o padrão existente;
- evitar abstrações desnecessárias;
- documentar apenas comportamentos não óbvios;
- evitar soluções temporárias apresentadas como definitivas.

Não criar arquivos de backup dentro do projeto, como:

```text
arquivo-old.tsx
arquivo-backup.tsx
arquivo-final.tsx
arquivo-novo.tsx
```

O histórico deverá ser preservado pelo Git.

---

## 26. Critérios de aceite

Toda solicitação deverá ser convertida em critérios objetivos antes da implementação.

Uma funcionalidade somente poderá ser considerada concluída quando:

1. o comportamento solicitado estiver implementado;
2. as regras de negócio estiverem preservadas;
3. os dados existentes permanecerem compatíveis;
4. as permissões estiverem corretas;
5. os erros estiverem tratados;
6. os textos seguirem a terminologia oficial;
7. os ícones forem semanticamente corretos;
8. o layout seguir o padrão;
9. a responsividade tiver sido considerada;
10. não existirem alterações fora do escopo;
11. os testes obrigatórios forem executados;
12. o build for concluído;
13. o commit e o push forem realizados;
14. o deploy for confirmado.

Não declarar como validado aquilo que não foi testado.

---

## 27. Validação técnica obrigatória

Após alterações em TypeScript ou React, executar os scripts existentes no projeto.

Ordem recomendada:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Quando não existir script de typecheck:

```bash
npx tsc --noEmit
```

Se algum script não existir, informar claramente. Não afirmar que ele foi executado.

Resultado mínimo:

- zero erros de TypeScript;
- zero erros de compilação;
- zero testes relacionados falhando;
- zero imports quebrados;
- zero novos erros de lint;
- build de produção concluído.

Falhas que já existiam antes deverão ser separadas das falhas introduzidas pela tarefa.

Nenhuma nova falha poderá ser ignorada.

---

## 28. Validação visual e funcional

Compilação estática não comprova funcionamento visual.

Quando o usuário não autorizar abertura automática do navegador:

1. iniciar o servidor local quando necessário;
2. informar a URL real do terminal;
3. não presumir a porta;
4. informar os cenários que o usuário deverá testar;
5. marcar a validação visual como pendente;
6. aguardar confirmação quando a aparência for parte essencial da tarefa.

É proibido afirmar que uma tela foi visualmente validada sem que ela tenha sido aberta e conferida.

---

## 29. Proibição de abertura automática do navegador

Não abrir navegador nem utilizar ferramentas automatizadas de inspeção web sem solicitação ou autorização expressa.

As validações automáticas padrão deverão utilizar:

- TypeScript;
- lint;
- testes;
- build;
- comandos rápidos de terminal.

Essa regra não permite declarar como aprovado aquilo que depende de teste visual.

---

## 30. Servidor local e link de conferência

Quando houver servidor local ativo, fornecer a URL real exibida pelo terminal.

Exemplos:

```text
http://localhost:3000
http://localhost:5173
```

Nunca inventar ou presumir a porta.

`localhost` funciona somente no computador que executa o servidor.

Para acesso por celular ou outro computador, utilizar:

- endereço de rede local configurado com segurança;
- ambiente de preview;
- URL de produção.

Não afirmar que um endereço local pode ser aberto remotamente sem configuração específica.

---

## 31. Commit, push e deploy automático pós-validação

A solicitação original de implementação ou correção enviada pelo usuário constitui prévia autorização para o ciclo completo de entrega, desde que todas as validações técnicas e testes obrigatórios sejam concluídos com sucesso.

Ao concluir uma alteração solicitada e aprovada, a IA desenvolvedora ou automação deverá prosseguir **automaticamente** com:

```text
CORREÇÃO → TESTES E VALIDAÇÕES → BUILD → COMMIT → PUSH → DEPLOY NO VERCEL → SMOKE TEST
```

É expressamente dispensada nova solicitação de confirmação manual do usuário para commit, push ou deploy ao término de demandas cujos testes e builds tenham sido aprovados.

Fluxo operacional obrigatório antes da publicação:

1. executar `git status` e `git diff` para auditar arquivos modificados;
2. incluir exclusivamente os arquivos pertencentes ao escopo da tarefa;
3. confirmar que não há arquivos temporários, credenciais, segredos ou arquivos `.env` incluídos;
4. sincronizar com a branch remota (`main`);
5. resolver eventuais conflitos com segurança;
6. executar todos os testes automatizados, typecheck e build de produção;
7. criar commit semântico e objetivo;
8. realizar push para a branch `main`;
9. acompanhar o deploy em produção no Vercel até o estado final (Ready/Production);
10. executar smoke test no ambiente de produção;
11. emitir o relatório final de entrega.

Antes do push:

```bash
git fetch origin
git pull --rebase origin main
```

Exemplos de commits:

```text
feat: adiciona controle por almoxarifado
fix: corrige persistência das notificações
refactor: reorganiza consulta da fila de rebenefício
style: ajusta responsividade do painel operacional
docs: atualiza diretrizes de desenvolvimento
```

Depois:

```bash
git push origin main
```

Se o push for rejeitado:

- não utilizar `force`;
- buscar as alterações remotas;
- resolver conflitos;
- repetir as validações afetadas;
- realizar um novo push.

Um push concluído não comprova que o deploy terminou.

O deploy somente poderá ser declarado como concluído após confirmação real da plataforma responsável (Vercel).

---

## 32. Situações em que não deverá ocorrer deploy

Não realizar commit, push ou deploy quando:

- o usuário solicitar somente análise sem implementação;
- a implementação estiver incompleta;
- existirem testes falhando;
- houver erro de build ou compilação;
- houver conflito Git não resolvido;
- existir decisão de negócio nova e realmente indefinida;
- houver risco concreto de corrupção ou perda de dados;
- existirem arquivos confidenciais ou segredos;
- o usuário determinar expressamente que a alteração, plano ou publicação não está mais aprovada.

A existência de um plano técnico, por si só, **não bloqueia a execução nem o deploy**. Quando o plano fizer parte de uma solicitação de implementação/correção já feita pelo usuário, ele é considerado automaticamente aprovado conforme a Seção 2.

Nessas situações, corrigir primeiro os problemas técnicos internamente antes de publicar. Se a falha puder ser corrigida com segurança, ajustar e repetir os testes. Se a alteração da tarefa não puder ser estabilizada com segurança, reverter somente o escopo afetado ao último estado estável conhecido e reavaliar a implementação.

Solicitar intervenção do usuário apenas quando houver impedimento que dependa estritamente de nova decisão de negócio, operação destrutiva não prevista ou credencial externa ausente.

---

## 33. Relatório obrigatório de entrega

Ao finalizar, informar:

### Alterações realizadas

- arquivos modificados;
- comportamento implementado;
- impactos relevantes.

### Validações executadas

- typecheck;
- lint;
- testes;
- build;
- validação manual;
- pendências visuais.

### Versionamento

- branch;
- mensagem do commit;
- identificação do commit;
- resultado do push.

### Deploy

- status real;
- ambiente;
- URL disponível.

### Pendências

- testes não executados;
- limitações;
- validações que dependem do usuário;
- riscos restantes.

É proibido omitir falhas ou declarar como concluída uma ação que não foi executada.

---

## 34. Regra contra falsa conclusão

Nunca declarar que:

- um teste passou sem executá-lo;
- o build foi concluído sem confirmação;
- o deploy ocorreu somente porque houve push;
- a interface foi validada sem inspeção;
- um erro foi corrigido sem reproduzir ou verificar;
- os dados foram preservados sem analisar a persistência;
- não existem regressões sem realizar as verificações aplicáveis.

Quando não for possível validar alguma etapa, informar claramente:

```text
Não validado
Pendente de confirmação
Não executado
Bloqueado por...
```

---

## 35. Regra final de segurança

Quando houver dúvida entre preservar o funcionamento existente e realizar uma alteração ampla, preservar o funcionamento existente.

A autorização padrão permanece válida até que o usuário a revogue expressamente.

Quando uma ação puder causar:

- perda de dados;
- quebra global;
- alteração de permissões fora do escopo aprovado;
- exposição de informações;
- publicação indevida;
- conflito entre desenvolvedores;
- regressão em produção;

não solicitar confirmação automaticamente se o problema puder ser resolvido dentro do escopo já aprovado. Primeiro:

1. interromper somente a etapa afetada;
2. corrigir;
3. testar novamente;
4. ou reverter somente a alteração da tarefa ao último estado estável conhecido quando a correção não for segura.

Solicitar nova confirmação apenas quando surgir uma decisão de negócio nova, uma operação destrutiva não prevista ou um risco que não possa ser resolvido tecnicamente sem ampliar o escopo.

Nenhuma tarefa será considerada concluída apenas porque o código foi escrito.

A conclusão exige:

1. implementação;
2. validação técnica;
3. validação funcional aplicável;
4. preservação dos dados;
5. versionamento;
6. push;
7. confirmação real do deploy;
8. relatório final.

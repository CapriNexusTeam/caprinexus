# Diretrizes e Regras de Desenvolvimento do Sistema CAPRI_NEXUS

Este documento estabelece as **regras obrigatórias e inegociáveis** para qualquer alteração, manutenção ou criação de funcionalidades no código do sistema CAPRI_NEXUS.

---

## 1. Escopo Cirúrgico e Prevenção de Quebras (Non-Regression)
- **Modificações Estritamente Localizadas:** Ao receber uma solicitação para alterar uma aba, tela, componente ou regra de negócio, **modifique única e exclusivamente o arquivo alvo em questão**.
- **Proibição de Efeitos Colaterais Globais:** É estritamente proibido alterar arquivos globais do sistema (`App.tsx`, `Layout.tsx`, `Header.tsx`, `Sidebar.tsx`, `src/types/index.ts`, `rbac.ts`) a menos que o usuário solicite explicitamente uma alteração global.
- **Proibição de Reescrita Destrutiva:** Nunca substitua ou reescreva arquivos completos quando apenas linhas específicas precisarem de ajuste. Utilize sempre substituições pontuais (*diffs* cirúrgicos).

---

## 2. Padrão Arquitetural de Layout e Proporções
- Todas as novas páginas, visualizações de módulos e containers principais **DEVEM OBRIGATORIAMENTE** utilizar o componente padrão `<ModuleContainer>` ou a seguinte estrutura de layout responsiva homologada:

```tsx
<div className="p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
  {/* Conteúdo do Módulo */}
</div>
```

- **Nunca utilize `max-w-7xl` ou restrições arbitrárias menores** para os wrappers de módulos principais. A proporção oficial do sistema é sempre `max-w-[1600px]`.

---

## 3. Padrão Visual e Backgrounds Homologados
- Todos os módulos operacionais e de gestão possuem suas imagens temáticas exclusivas homologadas com background em tela inteira fixo a **35% de opacidade** (`opacity-[0.35]`):

```tsx
<div className="relative min-h-screen">
  {/* Background Exclusivo do Módulo (35% Opacidade) */}
  <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
    <img 
      src="/<nome_da_imagem>_bg.jpg?v=1" 
      alt="Identificação Visual do Módulo" 
      className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
    />
    <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
    <div className="absolute inset-0 bg-radial from-<theme-color>-500/5 via-transparent to-slate-950/70"></div>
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

- **Proibição:** Não remova nem desconfigure as imagens de fundo ou os banners temáticos já aplicados aos módulos sem solicitação expressa do usuário.

---

## 4. Validação Obrigatória de Compilação (Zero Erros)
- Toda e qualquer edição de código TypeScript/React deve ser validada estaticamente para garantir **0 erros de tipo ou compilação** (`npx tsc --noEmit`).
- Caso algum ajuste introduza avisos ou erros de compilação, o problema deve ser corrigido imediatamente antes de dar a tarefa por finalizada.

---

## 5. Planejamento Prévio para Mudanças Estruturais
- Caso uma solicitação envolva persistência de dados (Firebase Firestore/LocalStorage), criação de novas rotas no roteador ou refatorações que toquem mais de um módulo, o assistente deve obrigatoriamente apresentar um plano prévio de execução e aguardar a aprovação do usuário antes de realizar alterações no código-fonte.

---

## 6. Deploy ao Final de Toda Atualização (Regra Oficial)
- **Deploy Obrigatório ao Final de Toda Atualização:** A cada atualização concluída e validada (zero erros com `npx tsc --noEmit`), execute a compilação de produção (`npm run build`), comite as alterações com mensagem semântica e realize o `git push origin main` para acionar o deploy em produção.
- **Link Local em Cada Entrega:** Forneça sempre o link do servidor local ativo (`http://localhost:3000`) para conferência imediata, além da confirmação do deploy realizado.

---

## 7. Proibição de Abertura Automática do Navegador
- **Não Abrir o Navegador Automaticamente:** É estritamente proibido abrir o navegador ou iniciar ferramentas automatizadas de inspeção web (`browser_subagent`) para validar alterações sem que o usuário peça explicitamente.
- **Validação Ágil e Sem Demora:** As validações do assistente devem ser feitas exclusivamente via compilação estática (`npx tsc --noEmit`) e comandos de terminal rápidos, entregando diretamente o link local (`http://localhost:3000`) para que o usuário teste no próprio navegador.

---

## 8. Padronização Textual e Terminologia Oficial
- **Proibição Absoluta do Caractere `&`:** É expressamente proibido o uso do caractere comercial `&` em títulos, banners, menus laterais, abas, botões e qualquer elemento de interface do sistema. Deve-se empregar invariavelmente a conjunção gramatical `e` por extenso (ex: *"Fila de Maquinação e Operações"*, *"Maquinação e Rebenefício"*).
- **Terminologia Oficial de Processamento:** É estritamente vedado o uso da palavra *"beneficiamento"*. O termo técnico, operacional e homologado em todo o ecossistema CAPRI_NEXUS é exclusivamente **Rebenefício** (ex: *"Fila de Rebenefício"*, *"Maquinação e Rebenefício"*, *"operacionais de rebenefício"*).



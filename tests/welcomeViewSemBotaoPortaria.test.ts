import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Verificação da Tela Inicial de Boas-Vindas sem o Botão da Portaria', () => {
  const welcomeFilePath = path.resolve(process.cwd(), 'src/components/WelcomeView.tsx');
  const appFilePath = path.resolve(process.cwd(), 'src/App.tsx');

  it('1. WelcomeView deve conter todos os elementos originais obrigatórios', () => {
    assert.strictEqual(fs.existsSync(welcomeFilePath), true, 'WelcomeView.tsx deve existir');
    const content = fs.readFileSync(welcomeFilePath, 'utf-8');

    // Título "Bem-vindo"
    assert.match(content, /Bem-vindo/, 'Deve conter o título Bem-vindo');

    // Ilustração do Cérebro com logotipo oficial e animação viva
    assert.match(content, /talos-brain-living/, 'Deve conter a classe talos-brain-living');
    assert.match(content, /talos-logo\.png/, 'Deve conter o talos-logo.png');

    // Selo com ShieldCheck
    assert.match(content, /ShieldCheck/, 'Deve importar e exibir o ShieldCheck');

    // Etapas da esteira de valor
    assert.match(content, /Registro de Dados/, 'Deve conter a etapa Registro de Dados');
    assert.match(content, /Organização/, 'Deve conter a etapa Organização');
    assert.match(content, /Análise/, 'Deve conter a etapa Análise');
    assert.match(content, /Tomada de Decisão/, 'Deve conter a etapa Tomada de Decisão');

    // Botão "Visitar Site Oficial"
    assert.match(content, /Visitar Site Oficial/, 'Deve conter o botão Visitar Site Oficial');

    // Background beans
    assert.match(content, /roasted_coffee_beans\.jpg/, 'Deve conter a imagem de fundo roasted_coffee_beans.jpg');

    // Identidade visual Capricornio Coffees
    assert.match(content, /Capricornio Coffees/, 'Deve conter a identidade Capricornio Coffees');
  });

  it('2. WelcomeView NÃO deve conter o botão "Acessar Checklist da Portaria"', () => {
    const content = fs.readFileSync(welcomeFilePath, 'utf-8');
    assert.doesNotMatch(content, /Acessar Checklist da Portaria/i, 'Não deve conter o botão Acessar Checklist da Portaria');
  });

  it('3. App.tsx deve rotear a rota /welcome para o componente WelcomeView', () => {
    const appContent = fs.readFileSync(appFilePath, 'utf-8');
    assert.match(appContent, /<Route path="\/welcome" element={<WelcomeView/, 'Rota /welcome deve renderizar WelcomeView');
    assert.match(appContent, /<Route path="\/" element={<Navigate to="\/welcome" replace \/>}/, 'Rota / deve redirecionar para /welcome');
  });
});

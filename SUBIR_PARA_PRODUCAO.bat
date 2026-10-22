@echo off
chcp 65001 >nul
title CAPRI NEXUS - Publicar Atualizações em Produção
cls

if exist "C:\Users\wjunior01\AppData\Local\CoreSheetTools\node" (
    set "PATH=C:\Users\wjunior01\AppData\Local\CoreSheetTools\node;%PATH%"
)

echo =========================================================================
echo               CAPRI NEXUS - PUBLICAR EM PRODUCAO (MAIN)
echo =========================================================================
echo.
echo [1/4] Verificando integridade e arquivos pendentes...
git add public/version.json >nul 2>&1
git commit -m "build: atualiza versao de producao para deploy" >nul 2>&1

echo [2/4] Validando codigo TypeScript e compilando producao (npm run build)...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERRO] A compilacao falhou. Verifique os erros acima antes de subir.
    echo.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [3/4] Enviando commits acumulados para o GitHub (origin main)...
git push origin main
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo =========================================================================
    echo [ERRO] Falha ao enviar para o GitHub.
    echo Verifique se voce esta conectado a internet e autenticado na sua conta.
    echo =========================================================================
    echo.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo =========================================================================
echo [SUCESSO] ATUALIZACOES ENVIADAS COM SUCESSO PARA ORIGIN/MAIN!
echo =========================================================================
echo.
echo O deploy de producao na Vercel foi disparado automaticamente.
echo Todas as novas funcionalidades de Checklist, Patio e Gestao estarao
echo ativas no sistema em aproximadamente 1 a 2 minutos.
echo.
echo Link Oficial: https://capri-nexus.vercel.app (ou dominio personalizado)
echo.
pause

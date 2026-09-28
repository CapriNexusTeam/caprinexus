@echo off
title CAPRI NEXUS - Backup Global OneDrive
color 0A
echo ============================================================
echo      CAPRI NEXUS - ROTINA DE BACKUP GLOBAL ONEDRIVE
echo ============================================================
echo.
echo Conectando aos Bancos de Dados (Turso SQL + Cloud Firestore)...
echo Extraindo todos os modulos: Armazem, Usuarios, NC/AC, O.S., Ativos...
echo.

node scripts/backup_diario.cjs

echo.
echo ============================================================
echo   Backup concluido com sucesso! Arquivos gerados em 'backups':
echo   - Planilha Excel Multi-Abas (.xlsx)
echo   - Dump Completo Estruturado (.json)
echo   Sincronizado automaticamente no OneDrive Corporativo da ECOM!
echo ============================================================
echo.
pause

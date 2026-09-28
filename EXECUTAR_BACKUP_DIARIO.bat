@echo off
title CAPRI NEXUS - Backup Diario OneDrive
color 0A
echo ============================================================
echo        CAPRI NEXUS - ROTINA DE BACKUP DIARIO ONEDRIVE
echo ============================================================
echo.
echo Conectando ao Banco de Dados Turso e gerando arquivos...
echo.

node scripts/backup_diario.cjs

echo.
echo ============================================================
echo   Backup concluido! Arquivos salvos na pasta 'backups':
echo   - Excel (.xlsx)
echo   - Backup Completo (.json)
echo   Sincronizado automaticamente no OneDrive da ECOM!
echo ============================================================
echo.
pause

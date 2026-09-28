import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { Lock } from 'lucide-react';
// FIX: Import the Spinner component.
import { Spinner } from './ui/Spinner';

const PasswordResetView: React.FC = () => {
    const { handlePasswordChange } = useAuth();
    const { addNotification } = useUI();
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        const formData = new FormData(e.currentTarget);
        const newPass = formData.get('newPassword') as string;
        const confirmPass = formData.get('confirmPassword') as string;

        if (newPass !== confirmPass) {
            addNotification("As senhas não coincidem.", 'error');
            setIsLoading(false);
            return;
        }
        if (newPass.length < 6) {
            addNotification("A senha deve ter pelo menos 6 caracteres.", 'error');
            setIsLoading(false);
            return;
        }

        try {
            await handlePasswordChange(newPass);
            addNotification("Senha atualizada com sucesso!", 'success');
        } catch (error) {
            console.error("Erro ao mudar senha:", error);
            addNotification("Erro ao atualizar senha. Tente novamente.", 'error');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
            <Card className="max-w-md w-full p-8 animate-fade-in shadow-xl">
                <div className="flex flex-col items-center text-center mb-6">
                    <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center mb-4">
                        <Lock size={32} />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Atualização de Segurança</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2">
                        Como este é seu primeiro acesso com uma senha provisória, você precisa definir uma nova senha segura.
                    </p>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Nova Senha</label>
                        <input type="password" name="newPassword" required minLength={6} placeholder="Mínimo 6 caracteres" className="w-full p-3 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Confirmar Senha</label>
                        <input type="password" name="confirmPassword" required minLength={6} placeholder="Repita a senha" className="w-full p-3 border rounded-lg bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" />
                    </div>
                    <Button type="submit" className="w-full py-3" disabled={isLoading}>
                        {isLoading ? <Spinner size={20} /> : 'Atualizar Senha'}
                    </Button>
                </form>
            </Card>
        </div>
    );
};

export default PasswordResetView;
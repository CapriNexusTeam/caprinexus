import React, { useState, useEffect } from 'react';
import { UserRole } from '../types';
import { Button, Spinner, Card } from './ui';
import { X, Eye, EyeOff, Wrench } from 'lucide-react';
import * as firebaseService from '../services/firebaseService';
import { useUI } from '../context/UIContext';
import RoleAvatar from './RoleAvatar';

interface ProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    userEmail: string;
    username?: string;
    userRole: UserRole;
}

const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, userEmail, username: initialUsername, userRole }) => {
    const { addNotification } = useUI();
    const [activeTab, setActiveTab] = useState<'general' | 'password'>('general');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    
    useEffect(() => {
        if(isOpen) {
            setUsername(initialUsername || '');
            setPassword('');
            setConfirmPassword('');
            setShowPassword(false);
        }
    }, [isOpen, initialUsername]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            if (activeTab === 'general') {
                const currentUsername = initialUsername;
                const isUsernameChanged = currentUsername !== username;

                await firebaseService.updateUserProfile(username);
                
                addNotification("Perfil atualizado com sucesso!", "success");
                onClose();
            } else {
                 if (password !== confirmPassword) {
                    addNotification("As senhas não coincidem.", "error");
                    setIsLoading(false);
                    return;
                }
                if (password.length < 6) {
                    addNotification("A senha deve ter no mínimo 6 caracteres.", "error");
                    setIsLoading(false);
                    return;
                }
                
                await firebaseService.updateUserProfile(username, password);
                
                addNotification("Senha alterada com sucesso! Você será desconectado.", "success");
                await firebaseService.logout();
            }
        } catch (error: any) {
            console.error("Erro ao atualizar perfil:", error);
            addNotification("Erro ao atualizar perfil: " + error.message, "error");
        } finally {
            setIsLoading(false);
        }
    };
    
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
             <Card className="w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl animate-scale-in overflow-hidden max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Configurações de Perfil</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={24}/></button>
                </div>
                
                <div className="flex border-b border-slate-200 dark:border-slate-800 shrink-0">
                    <button 
                        onClick={() => setActiveTab('general')}
                        className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'general' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Geral
                    </button>
                    <button 
                         onClick={() => setActiveTab('password')}
                        className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'password' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Segurança
                    </button>
                </div>

                <div className="overflow-y-auto p-6">
                    <form onSubmit={handleSave} className="space-y-6">
                        <div className="flex flex-col items-center">
                            <div className="mb-2">
                                <RoleAvatar role={userRole} email={userEmail} username={username} size="w-24 h-24" />
                            </div>
                            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{userEmail}</p>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nome de Exibição</label>
                                <input 
                                    type="text" 
                                    value={username} 
                                    onChange={e => setUsername(e.target.value)}
                                    className="w-full p-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700" 
                                    placeholder="Seu nome"
                                />
                            </div>

                            {activeTab === 'password' && (
                                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800 animate-fade-in">
                                    <div className="p-3 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-xs rounded-lg flex gap-2">
                                         <span className="font-bold">Aviso:</span> Ao alterar sua senha, você será desconectado e deverá fazer login novamente.
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nova Senha</label>
                                        <div className="relative">
                                            <input 
                                                type={showPassword ? "text" : "password"}
                                                value={password}
                                                onChange={e => setPassword(e.target.value)}
                                                className="w-full p-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700 pr-10"
                                                placeholder="Mínimo 6 caracteres"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                                            >
                                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Confirmar Senha</label>
                                        <div className="relative">
                                            <input 
                                                type={showPassword ? "text" : "password"}
                                                value={confirmPassword}
                                                onChange={e => setConfirmPassword(e.target.value)}
                                                className="w-full p-2 border rounded-lg dark:bg-slate-800 dark:border-slate-700 pr-10"
                                                placeholder="Repita a nova senha"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                                            >
                                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3 pt-4">
                            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancelar</Button>
                            <Button type="submit" disabled={isLoading} className="flex-1">
                                {isLoading ? <Spinner className="mr-2"/> : <Wrench size={16} className="mr-2" />}
                                Salvar Alterações
                            </Button>
                        </div>
                    </form>
                </div>
             </Card>
        </div>
    );
};

export default ProfileModal;

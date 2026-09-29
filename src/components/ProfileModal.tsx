import React, { useState, useEffect } from 'react';
import { UserRole, AppUser } from '../types';
import { Button, Spinner, Card } from './ui';
import { X, Eye, EyeOff, Wrench, Calendar, Sparkles, Check } from 'lucide-react';
import * as firebaseService from '../services/firebaseService';
import { db } from '../services/firebaseConfig';
import { useUI } from '../context/UIContext';
import RoleAvatar from './RoleAvatar';
import { COFFEE_AVATAR_STYLES, getUserCoffeeAvatar, setUserCoffeeAvatar } from './coffeeAvatars';

interface ProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    userEmail: string;
    username?: string;
    userRole: UserRole;
    user?: AppUser;
    onLogout?: () => void;
}

const ProfileModal: React.FC<ProfileModalProps> = ({ 
    isOpen, 
    onClose, 
    userEmail, 
    username: initialUsername, 
    userRole,
    user,
    onLogout
}) => {
    const { addNotification } = useUI();
    const [activeTab, setActiveTab] = useState<'general' | 'password'>('general');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    
    const userIdentifier = initialUsername || userEmail || 'usuario';
    const [selectedAvatarStyle, setSelectedAvatarStyle] = useState<string>(() => getUserCoffeeAvatar(userIdentifier));

    useEffect(() => {
        if (isOpen) {
            setUsername(initialUsername || '');
            setPassword('');
            setConfirmPassword('');
            setShowPassword(false);
            setSelectedAvatarStyle(getUserCoffeeAvatar(userIdentifier));
        }
    }, [isOpen, initialUsername, userIdentifier]);

    // Data de ativação / criação (dia, mês e ano)
    const activeSinceDate = React.useMemo(() => {
        if (user?.dataAdmissao) {
            try {
                const parts = user.dataAdmissao.split('-');
                if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
                return user.dataAdmissao;
            } catch {}
        }
        try {
            const saved = localStorage.getItem(`talos_active_since_${userIdentifier.toLowerCase()}`);
            if (saved) return saved;
        } catch {}
        return '28/09/2026';
    }, [user, userIdentifier]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            if (activeTab === 'general') {
                const cleanName = username.trim() || initialUsername || 'Usuário';

                // Salva o avatar de café selecionado
                setUserCoffeeAvatar(userIdentifier, selectedAvatarStyle);
                if (cleanName !== userIdentifier) {
                    setUserCoffeeAvatar(cleanName, selectedAvatarStyle);
                }

                // Atualiza perfil no Firebase / Local
                try {
                    await firebaseService.updateUserProfile(cleanName);
                } catch (err) {
                    console.warn('[ProfileModal] Atualização Auth padrão dispensada:', err);
                }

                // Atualiza em Firestore se existir documento de usuário
                try {
                    const cleanId = (user?.username || cleanName).toLowerCase();
                    const snap = await db.collection('users').where('username', '==', cleanId).limit(1).get();
                    if (!snap.empty) {
                        await snap.docs[0].ref.update({
                            username: cleanName,
                            avatarStyle: selectedAvatarStyle
                        });
                    }
                } catch (_) {}

                // Atualiza conta local caso exista no localStorage
                try {
                    const raw = localStorage.getItem('talos_user_accounts');
                    if (raw) {
                        const accounts = JSON.parse(raw);
                        const updated = accounts.map((acc: any) => {
                            if (acc.user?.username?.toLowerCase() === userIdentifier.toLowerCase()) {
                                return {
                                    ...acc,
                                    user: { ...acc.user, username: cleanName, avatarStyle: selectedAvatarStyle }
                                };
                            }
                            return acc;
                        });
                        localStorage.setItem('talos_user_accounts', JSON.stringify(updated));
                    }
                } catch (_) {}

                addNotification("Perfil e avatar de café atualizados com sucesso!", "success");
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
                
                const cleanName = username.trim() || initialUsername || 'Usuário';

                // Tenta atualizar no Firebase Auth e Firestore
                try {
                    await firebaseService.updateUserProfile(cleanName, password);
                } catch (err) {
                    console.warn('[ProfileModal] Atualização de senha Firebase Auth padrão:', err);
                }

                // Atualiza no catálogo local de contas para validação imediata
                try {
                    const raw = localStorage.getItem('talos_user_accounts');
                    if (raw) {
                        const accounts = JSON.parse(raw);
                        const updated = accounts.map((acc: any) => {
                            if (acc.user?.username?.toLowerCase() === userIdentifier.toLowerCase()) {
                                return { ...acc, passwordHash: password };
                            }
                            return acc;
                        });
                        localStorage.setItem('talos_user_accounts', JSON.stringify(updated));
                    }
                } catch (_) {}

                // Atualiza no Firestore se existir
                try {
                    const cleanId = (user?.username || cleanName).toLowerCase();
                    const snap = await db.collection('users').where('username', '==', cleanId).limit(1).get();
                    if (!snap.empty) {
                        await snap.docs[0].ref.update({
                            password: password,
                            senha: password
                        });
                    }
                } catch (_) {}

                addNotification("Senha alterada com sucesso! Você será desconectado para realizar novo login.", "success");
                
                setTimeout(async () => {
                    try {
                        await firebaseService.logout();
                    } catch (_) {}
                    if (onLogout) {
                        onLogout();
                    } else {
                        window.location.reload();
                    }
                }, 1200);
            }
        } catch (error: any) {
            console.error("Erro ao atualizar perfil:", error);
            addNotification("Erro ao atualizar perfil: " + (error?.message || 'Falha na gravação'), "error");
        } finally {
            setIsLoading(false);
        }
    };
    
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
             <Card className="w-full max-w-lg bg-white dark:bg-slate-900 shadow-2xl animate-scale-in overflow-hidden max-h-[92vh] flex flex-col border border-slate-200 dark:border-slate-800 rounded-2xl">
                {/* Header do Modal */}
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0 bg-slate-50/70 dark:bg-slate-800/40">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <span>Configurações de Perfil</span>
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Personalize sua identificação e estilo de café no sistema
                        </p>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                        title="Fechar"
                    >
                        <X size={20}/>
                    </button>
                </div>
                
                {/* Abas: Geral e Segurança */}
                <div className="flex border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/40 dark:bg-slate-900">
                    <button 
                        type="button"
                        onClick={() => setActiveTab('general')}
                        className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            activeTab === 'general' 
                                ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40' 
                                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                    >
                        Geral
                    </button>
                    <button 
                        type="button"
                        onClick={() => setActiveTab('password')}
                        className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                            activeTab === 'password' 
                                ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40' 
                                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                    >
                        Segurança
                    </button>
                </div>

                {/* Conteúdo do Formulário */}
                <div className="overflow-y-auto p-5 custom-scroll flex-1">
                    <form onSubmit={handleSave} className="space-y-5">
                        {/* Seção do Avatar e Identificação (Sem exibição de e-mail) */}
                        <div className="flex flex-col items-center text-center p-4 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                            <div className="mb-2">
                                <RoleAvatar 
                                    role={userRole} 
                                    username={username || initialUsername} 
                                    avatarStyleId={selectedAvatarStyle} 
                                    size="w-20 h-20" 
                                />
                            </div>
                            
                            <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                                {username || initialUsername || 'Usuário'}
                            </h3>

                            {/* Data de Ativação do Perfil (dia, mês e ano) */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                                <Calendar size={13} className="text-slate-400 shrink-0" />
                                <span>Ativo desde: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{activeSinceDate}</strong></span>
                            </div>
                        </div>

                        {activeTab === 'general' ? (
                            <div className="space-y-4">
                                {/* Nome de exibição */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                        Nome de Exibição
                                    </label>
                                    <input 
                                        type="text" 
                                        value={username} 
                                        onChange={e => setUsername(e.target.value)}
                                        className="w-full text-xs p-2.5 border rounded-xl bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none" 
                                        placeholder="Seu nome"
                                        required
                                    />
                                </div>

                                {/* Seletor de Estilos de Grão de Café */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                            <Sparkles size={14} className="text-amber-500" />
                                            <span>Estilo e Cor do Grão de Café</span>
                                        </label>
                                        <span className="text-[10px] text-slate-400">
                                            {COFFEE_AVATAR_STYLES.length} opções disponíveis
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto custom-scroll p-1 border border-slate-200/80 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
                                        {COFFEE_AVATAR_STYLES.map(style => {
                                            const isSelected = selectedAvatarStyle === style.id;
                                            return (
                                                <button
                                                    key={style.id}
                                                    type="button"
                                                    onClick={() => setSelectedAvatarStyle(style.id)}
                                                    className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/30 shadow-xs'
                                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                                                    }`}
                                                >
                                                    <RoleAvatar 
                                                        role={userRole} 
                                                        avatarStyleId={style.id} 
                                                        size="w-9 h-9" 
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-1">
                                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                                {style.name}
                                                            </span>
                                                            {isSelected && (
                                                                <Check size={13} className="text-amber-500 shrink-0 font-black" />
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400 truncate">
                                                            {style.tag}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Aba Segurança: Alteração de Senha */
                            <div className="space-y-4 pt-1">
                                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs rounded-xl border border-amber-300/80 dark:border-amber-800/60 leading-relaxed">
                                    <span className="font-bold">Aviso de Segurança:</span> Ao alterar sua senha, você será desconectado e deverá fazer login novamente com a nova credencial.
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nova Senha</label>
                                    <div className="relative">
                                        <input 
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={e => setPassword(e.target.value)}
                                            className="w-full text-xs p-2.5 border rounded-xl bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 pr-10 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                                            placeholder="Mínimo de 6 caracteres"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                                            title={showPassword ? "Ocultar senha" : "Ver senha"}
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Confirmar Nova Senha</label>
                                    <div className="relative">
                                        <input 
                                            type={showPassword ? "text" : "password"}
                                            value={confirmPassword}
                                            onChange={e => setConfirmPassword(e.target.value)}
                                            className="w-full text-xs p-2.5 border rounded-xl bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 pr-10 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                                            placeholder="Repita a nova senha"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                                            title={showPassword ? "Ocultar senha" : "Ver senha"}
                                        >
                                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Botões do Rodapé */}
                        <div className="flex gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <Button 
                                type="button" 
                                variant="secondary" 
                                onClick={onClose} 
                                className="flex-1 text-xs font-bold rounded-xl cursor-pointer"
                            >
                                Cancelar
                            </Button>
                            <Button 
                                type="submit" 
                                disabled={isLoading} 
                                className="flex-1 text-xs font-bold rounded-xl cursor-pointer"
                            >
                                {isLoading ? <Spinner className="mr-2"/> : <Wrench size={14} className="mr-2" />}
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

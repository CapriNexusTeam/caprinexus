import React, { useState, useEffect } from 'react';
import { UserRole, AppUser } from '../types';
import { Button, Spinner, Card } from './ui';
import { X, Eye, EyeOff, Wrench, Calendar, Check, Camera, Mail, Shield, Building2 } from 'lucide-react';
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
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
    
    const userIdentifier = initialUsername || userEmail || 'usuario';
    const [selectedAvatarStyle, setSelectedAvatarStyle] = useState<string>(() => getUserCoffeeAvatar(userIdentifier));

    useEffect(() => {
        if (isOpen) {
            setPassword('');
            setConfirmPassword('');
            setShowPassword(false);
            setIsPhotoModalOpen(false);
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

        const cleanName = initialUsername || user?.username || userEmail.split('@')[0] || 'Usuário';

        try {
            if (activeTab === 'general') {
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

    const displayUsername = initialUsername || user?.username || userEmail.split('@')[0] || 'Usuário';

    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-8 sm:pt-14 p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
             <Card className="w-full max-w-lg bg-white dark:bg-slate-900 shadow-2xl origin-top overflow-hidden max-h-[88vh] flex flex-col border border-slate-200 dark:border-slate-800 rounded-2xl transition-[height] duration-200">
                {/* Header do Modal */}
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0 bg-slate-50/70 dark:bg-slate-800/40">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <span>Configurações de Perfil</span>
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Personalize seu estilo de perfil e credenciais no sistema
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
                        {/* Seção do Avatar e Identificação */}
                        <div className="flex flex-col items-center text-center p-4 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                            <div className="relative mb-2">
                                <button
                                    type="button"
                                    onClick={() => setIsPhotoModalOpen(true)}
                                    className="relative group cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500/50 block transition-transform active:scale-95"
                                    title="Clique para alterar a foto de perfil"
                                >
                                    <RoleAvatar 
                                        role={userRole} 
                                        username={displayUsername} 
                                        avatarStyleId={selectedAvatarStyle} 
                                        size="w-20 h-20" 
                                    />
                                    {/* Overlay hover suave com ícone de câmera */}
                                    <div className="absolute inset-0 rounded-full bg-slate-950/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity text-white backdrop-blur-[0.5px]">
                                        <Camera size={18} className="drop-shadow-sm mb-0.5" />
                                        <span className="text-[9px] font-bold tracking-tight">Alterar</span>
                                    </div>
                                    {/* Badge inferior de câmera */}
                                    <div className="absolute bottom-0 right-0 p-1.5 rounded-full bg-indigo-600 text-white shadow-md border-2 border-white dark:border-slate-900 group-hover:scale-110 transition-transform">
                                        <Camera size={12} />
                                    </div>
                                </button>
                            </div>
                            
                            <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                                {displayUsername}
                            </h3>

                            {/* Botão sutil para abrir o seletor */}
                            <button
                                type="button"
                                onClick={() => setIsPhotoModalOpen(true)}
                                className="mt-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
                            >
                                Alterar foto
                            </button>

                            {/* Data de Ativação do Perfil (dia, mês e ano) */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-2">
                                <Calendar size={13} className="text-slate-400 shrink-0" />
                                <span>Ativo desde: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{activeSinceDate}</strong></span>
                            </div>
                        </div>

                        {activeTab === 'general' ? (
                            <div className="space-y-3">
                                <div className="p-3 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <Mail size={15} className="text-slate-400 shrink-0" />
                                        <span className="text-xs text-slate-500 dark:text-slate-400">E-mail:</span>
                                    </div>
                                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[220px]" title={userEmail}>
                                        {userEmail}
                                    </span>
                                </div>

                                <div className="p-3 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <Shield size={15} className="text-slate-400 shrink-0" />
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Nível de Acesso:</span>
                                    </div>
                                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                                        {userRole}
                                    </span>
                                </div>

                                {user?.cargo && (
                                    <div className="p-3 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <Shield size={15} className="text-slate-400 shrink-0" />
                                            <span className="text-xs text-slate-500 dark:text-slate-400">Cargo:</span>
                                        </div>
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                            {user.cargo}
                                        </span>
                                    </div>
                                )}

                                {user?.departamento && (
                                    <div className="p-3 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <Building2 size={15} className="text-slate-400 shrink-0" />
                                            <span className="text-xs text-slate-500 dark:text-slate-400">Departamento:</span>
                                        </div>
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                            {user.departamento}
                                        </span>
                                    </div>
                                )}

                                <div className="p-3 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Status da Conta:</span>
                                    </div>
                                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                        Ativa e Conectada
                                    </span>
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

             {/* Modal Pop-up para Escolha da Foto de Perfil */}
             {isPhotoModalOpen && (
                 <div 
                     className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
                     onClick={() => setIsPhotoModalOpen(false)}
                 >
                     <div 
                         className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-scale-up"
                         onClick={e => e.stopPropagation()}
                     >
                         <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                             <div>
                                 <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                     Escolha sua foto de perfil
                                 </h3>
                                 <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                     Clique em uma das fotos para aplicar ao seu perfil
                                 </p>
                             </div>
                             <button
                                 type="button"
                                 onClick={() => setIsPhotoModalOpen(false)}
                                 className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                 title="Fechar"
                             >
                                 <X size={18} />
                             </button>
                         </div>

                         {/* Apenas as fotos circulares com suas cores e efeitos, sem textos */}
                         <div className="grid grid-cols-4 gap-3 py-3 justify-items-center items-center">
                             {COFFEE_AVATAR_STYLES.map(style => {
                                 const isSelected = selectedAvatarStyle === style.id;
                                 return (
                                     <button
                                         key={style.id}
                                         type="button"
                                         onClick={() => {
                                             setSelectedAvatarStyle(style.id);
                                             setIsPhotoModalOpen(false);
                                         }}
                                         className={`group relative flex items-center justify-center p-2 rounded-2xl transition-all cursor-pointer ${
                                             isSelected 
                                                 ? 'bg-indigo-50/80 dark:bg-indigo-950/60 ring-2 ring-indigo-500 scale-105 shadow-md' 
                                                 : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:scale-105'
                                         }`}
                                         title="Selecionar esta foto"
                                     >
                                         <RoleAvatar 
                                             role={userRole} 
                                             avatarStyleId={style.id} 
                                             size="w-14 h-14 sm:w-16 sm:h-16" 
                                         />
                                         {isSelected && (
                                             <div className="absolute -top-1 -right-1 bg-indigo-600 text-white rounded-full p-1 shadow-md border-2 border-white dark:border-slate-900">
                                                 <Check size={12} className="stroke-[3]" />
                                             </div>
                                         )}
                                     </button>
                                 );
                             })}
                         </div>

                         <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                             <Button
                                 type="button"
                                 variant="secondary"
                                 onClick={() => setIsPhotoModalOpen(false)}
                                 className="text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
                             >
                                 Cancelar
                             </Button>
                         </div>
                     </div>
                 </div>
             )}
        </div>
    );
};

export default ProfileModal;

import React from 'react';
import { UserRole } from '../types';
import { Crown, DollarSign, Wrench, ClipboardCheck, HardHat } from 'lucide-react';

interface RoleAvatarProps {
  role: UserRole;
  email: string;
  username?: string;
  size?: string;
}

const RoleAvatar: React.FC<RoleAvatarProps> = ({ role, username, size = "w-9 h-9" }) => {
    // 1. Admin Role Priority
    if (role === 'admin') {
        return (
             <div className={`${size} rounded-full bg-slate-900 border-2 border-amber-400 flex items-center justify-center relative overflow-visible shrink-0`}>
                <img src="https://img.icons8.com/fluency/96/coffee-beans-.png" alt="Admin" className="w-2/3 h-2/3 object-contain" />
                <Crown size={14} className="absolute -top-3 text-amber-400 fill-amber-400 drop-shadow-md" />
             </div>
        );
    }

    // 2. System Username Priority
    if (username === 'TALOS' || username === 'CAPRI NEXUS' || username === 'NEXUS CAPRI') {
        return (
            <div className={`${size} rounded-full bg-slate-900 border-2 border-indigo-500 flex items-center justify-center relative overflow-visible shrink-0`}>
                <img src="https://img.icons8.com/fluency/96/artificial-intelligence.png" alt="CAPRI NEXUS" className="w-2/3 h-2/3 object-contain" />
            </div>
        );
    }

    // 3. Fallbacks based on Role
    if (role === 'control') {
        return (
            <div className={`${size} rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-700 shrink-0`}>
                <DollarSign size={18} />
            </div>
        );
    }

    if (role === 'manutencao') {
        return (
            <div className={`${size} rounded-full bg-blue-100 border border-blue-300 flex items-center justify-center text-blue-700 shrink-0`}>
                <Wrench size={18} />
            </div>
        );
    }

    if (role === 'qualidade') {
        return (
            <div className={`${size} rounded-full bg-teal-100 border border-teal-300 flex items-center justify-center text-teal-700 shrink-0`}>
                <ClipboardCheck size={18} />
            </div>
        );
    }

    // Requester (Default)
    return (
         <div className={`${size} rounded-full bg-orange-100 border border-orange-300 flex items-center justify-center relative shrink-0`}>
            <img src="https://img.icons8.com/fluency/96/coffee-beans-.png" alt="Requester" className="w-2/3 h-2/3 object-contain opacity-80" />
            <HardHat size={14} className="absolute -bottom-1 -right-1 text-orange-600 fill-orange-100" />
         </div>
    );
};

export default RoleAvatar;

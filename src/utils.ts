export const getSafeDate = (val: any): Date => {
    if (!val) return new Date();
    // Handle Firebase Timestamps from either v8 (compat) or v9
    if (typeof val.toDate === 'function') {
        return val.toDate();
    }
    // Handle JS Date objects
    if (val instanceof Date) {
        return val;
    }
    // If it's a date string like "YYYY-MM-DD", parse as local year, month, day to avoid UTC offset shifting back 1 day in Brazil (UTC-3)
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
        const [year, month, day] = val.trim().split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    // Handle ISO strings, numbers (milliseconds), etc.
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
        return d;
    }
    // Fallback for unexpected types
    return new Date();
};

export const getDisplayDate = (val: any): Date | null => {
    if (!val) return null;
    if (typeof val.toDate === 'function') return val.toDate();
    if (val instanceof Date) return val;
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
        const [year, month, day] = val.trim().split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
};

export const formatDate = (date: any, options?: Intl.DateTimeFormatOptions): string => {
    const d = getSafeDate(date);
    return d.toLocaleDateString('pt-BR', options);
};

export const formatDateTime = (date: any): string => {
    const d = getSafeDate(date);
    return d.toLocaleString('pt-BR');
};

export const formatTime = (date: any): string => {
    const d = getSafeDate(date);
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

export const dateToYyyyMmDd = (date: Date | any): string => {
    if (!date) return '';
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        return date.trim();
    }
    const d = getSafeDate(date);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const formatCurrency = (value?: number): string => {
    const currency = 'BRL';
    if (typeof value !== 'number' || isNaN(value)) return (0).toLocaleString('pt-BR', { style: 'currency', currency });
    return value.toLocaleString('pt-BR', { style: 'currency', currency });
};

export const formatTimeAgo = (date: Date | any): string => {
    const d = getSafeDate(date);
    const now = new Date();
    const seconds = Math.round((now.getTime() - d.getTime()) / 1000);

    if (seconds < 5) return 'agora';
    if (seconds < 60) return `há ${seconds} seg`;
    
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `há ${minutes} min`;

    const hours = Math.round(minutes / 60);
    if (hours < 24) return `há ${hours}h`;

    const days = Math.round(hours / 24);
    if (days < 7) return `há ${days}d`;

    const weeks = Math.round(days / 7);
    if (weeks < 4) return `há ${weeks} sem`;

    const months = Math.round(days / 30);
    if (months < 12) return `há ${months}m`;

    const years = Math.round(days / 365);
    return `há ${years}a`;
};

export const formatDuration = (ms?: number): string => {
    if (typeof ms !== 'number' || isNaN(ms) || ms < 0) return '0h 0m';
    const totalMinutes = Math.floor(ms / 60000);
    let hours = Math.floor(totalMinutes / 60);
    let minutes = Math.round(totalMinutes % 60);
    if (minutes >= 60) {
        hours += 1;
        minutes = 0;
    }
    return `${hours}h ${minutes}m`;
};

export const formatHoursDecimal = (hoursDecimal: number): string => {
    if (isNaN(hoursDecimal) || hoursDecimal < 0) return '0h 0m';
    const totalMinutes = hoursDecimal * 60;
    let hours = Math.floor(totalMinutes / 60);
    let minutes = Math.round(totalMinutes % 60);
    if (minutes >= 60) {
        hours += 1;
        minutes = 0;
    }
    return `${hours}h ${minutes}m`;
};

export const calculateHoursBetween = (startStr: string, endStr: string): number => {
    if (!startStr || !endStr) return 0;
    const cleanStart = startStr.length === 5 ? `${startStr}:00` : startStr;
    const cleanEnd = endStr.length === 5 ? `${endStr}:00` : endStr;
    const startTime = new Date(`1970-01-01T${cleanStart}`);
    const endTime = new Date(`1970-01-01T${cleanEnd}`);
    let diff = endTime.getTime() - startTime.getTime();
    if (isNaN(diff)) return 0;
    if (diff < 0) { // Handle overnight shifts (e.g. 22:00 to 06:00)
        diff += 24 * 60 * 60 * 1000;
    }
    return diff / (1000 * 60 * 60); // return in hours
};
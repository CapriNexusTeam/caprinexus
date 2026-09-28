// src/components/common/OutlookCalendar/types.ts
// Tipos de dados e configurações do Calendário Estilo Microsoft Outlook

export type OutlookCalendarViewMode = 'month' | 'week' | 'day' | 'year';

export interface OutlookCalendarCategory {
  id: string;
  name: string;
  color: string; // Tailwind color ou hex (ex: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'indigo')
  bgClass: string;
  borderClass: string;
  textClass: string;
  dotClass: string;
}

export interface OutlookCalendarEvent {
  id: string;
  title: string;
  subtitle?: string;
  date: string; // formato YYYY-MM-DD
  startTime?: string; // formato HH:mm (ex: '08:00')
  endTime?: string; // formato HH:mm (ex: '11:30')
  categoryId: string;
  categoryLabel?: string;
  location?: string;
  responsible?: string;
  statusBadge?: {
    text: string;
    variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  };
  details?: Array<{
    label: string;
    value: string | number;
  }>;
  rawItem?: any;
}

export interface OutlookCalendarViewProps {
  events: OutlookCalendarEvent[];
  categories: OutlookCalendarCategory[];
  title?: string;
  subtitle?: string;
  onNewEvent?: () => void;
  onEventClick?: (event: OutlookCalendarEvent) => void;
  onEventEdit?: (event: OutlookCalendarEvent) => void;
  onEventDelete?: (event: OutlookCalendarEvent) => void;
  customActionRenderer?: (event: OutlookCalendarEvent) => React.ReactNode;
  initialDate?: Date;
  initialViewMode?: OutlookCalendarViewMode;
  allowedModes?: OutlookCalendarViewMode[];
  emptyMessage?: string;
}

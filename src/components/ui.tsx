
import React, { useState, useEffect } from 'react';
import { X, CheckCircle, Info, AlertCircle } from 'lucide-react';

// --- Card Component ---
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}
export const Card: React.FC<CardProps> = ({ children, className = "", ...props }) => (
  <div className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs ${className}`} {...props}>
    {children}
  </div>
);

// --- Badge Component ---
interface BadgeProps {
  children: React.ReactNode;
  color: 'red' | 'yellow' | 'green' | 'blue' | 'gray' | 'orange' | 'purple' | 'indigo' | 'teal';
  className?: string;
  variant?: 'default' | 'outline';
}
export const Badge: React.FC<BadgeProps> = ({ children, color, className, variant = 'default' }) => {
  const colors = {
    red: 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30',
    yellow: 'bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-500/30',
    green: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
    blue: 'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30',
    gray: 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600',
    orange: 'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30',
    purple: 'bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30',
    indigo: 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
    teal: 'bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30',
  };

  const outlineColors = {
      red: 'text-red-600 border border-red-300',
      yellow: 'text-yellow-600 border border-yellow-300',
      green: 'text-emerald-600 border border-emerald-300',
      blue: 'text-blue-600 border border-blue-300',
      gray: 'text-slate-600 border border-slate-300',
      orange: 'text-orange-600 border border-orange-300',
      purple: 'text-purple-600 border border-purple-300',
      indigo: 'text-indigo-600 border border-indigo-300',
      teal: 'text-teal-600 border border-teal-300',
  }

  const colorClass = variant === 'outline' ? outlineColors[color] || outlineColors.gray : colors[color] || colors.gray;

  return (
    <span className={`px-2 py-0.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 ${colorClass} ${className}`}>
      {children}
    </span>
  );
};

// --- Button Component ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    children: React.ReactNode;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = 'primary', size = 'md', children, disabled, ...props }, ref) => {
        const baseClasses = "inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-200 ease-in-out focus:outline-none focus:ring-0 disabled:opacity-50 disabled:pointer-events-none";
        const variantClasses = {
            primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
            secondary: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700',
            ghost: 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300',
            danger: 'bg-red-600 text-white hover:bg-red-700'
        };
        const sizeClasses = {
            sm: 'px-3 py-1.5 text-sm',
            md: 'px-4 py-2 text-base',
            lg: 'px-6 py-3 text-lg'
        };
        return (
            <button 
                ref={ref} 
                className={`${baseClasses} ${variantClasses[variant as keyof typeof variantClasses]} ${sizeClasses[size]} ${className}`} 
                disabled={disabled}
                {...props}
            >
                {children}
            </button>
        );
    }
);
Button.displayName = 'Button';


// --- Input Component ---
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    className?: string;
}
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className = "", ...props }, ref) => (
        <input
            ref={ref}
            className={`flex h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
            {...props}
        />
    )
);
Input.displayName = "Input";

// --- Spinner Component ---
export const Spinner: React.FC<{className?: string}> = ({className}) => (
    <div className={`animate-spin rounded-full h-5 w-5 border-b-2 border-current ${className}`}></div>
);

// --- Notification / Toast Component ---
export { NotificationToast as Notification } from './ui/NotificationToast';
export { NotificationToast } from './ui/NotificationToast';
export { NotificationContainer } from './ui/NotificationContainer';


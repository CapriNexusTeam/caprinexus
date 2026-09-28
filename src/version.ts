// src/version.ts - Identificação e Versionamento Oficial do TALOS

declare const __TALOS_BUILD_ID__: string | undefined;
declare const __TALOS_BUILD_TIME__: string | undefined;

export const TALOS_VERSION = '2026.09.28';
export const TALOS_BUILD_ID: string = typeof __TALOS_BUILD_ID__ !== 'undefined' ? __TALOS_BUILD_ID__ : 'DEV-BUILD';
export const TALOS_BUILD_TIME: string = typeof __TALOS_BUILD_TIME__ !== 'undefined' ? __TALOS_BUILD_TIME__ : '2026-09-28T12:00:00-03:00';
export const TALOS_FIREBASE_PROJECT = 'talos-capricornio-app';
export const TALOS_PWA_CACHE_VERSION = `talos-pwa-${TALOS_BUILD_ID}`;
export const TALOS_ENVIRONMENT = typeof process !== 'undefined' && process.env?.NODE_ENV === 'production' ? 'production' : 'development';

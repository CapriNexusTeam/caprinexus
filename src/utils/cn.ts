/**
 * CapriNexus Utility: Classnames merger
 * Concatena condicionalmente classes Tailwind sem necessidade de estilos inline.
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

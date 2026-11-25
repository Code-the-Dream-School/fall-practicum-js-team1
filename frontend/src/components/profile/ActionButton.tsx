import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ActionTone =
  'approve' | 'pickup' | 'restore' | 'message' | 'neutral' | 'danger';

// one color for each kind of action, so a button says what it does before it is read
const getToneClass = (tone: ActionTone) => {
  if (tone === 'approve') {
    return 'text-[#1f6b41] ring-1 ring-[#2e7d4f]/50 hover:bg-[#2e7d4f]/15 dark:text-[#5fd48f] dark:ring-[#5fd48f]/40';
  }
  if (tone === 'pickup') {
    return 'text-[#0b6665] ring-1 ring-[#0e7c7b]/50 hover:bg-[#0e7c7b]/15 dark:text-[#4fd1c5] dark:ring-[#4fd1c5]/40';
  }
  if (tone === 'restore') {
    return 'text-[#4a6a14] ring-1 ring-[#587a1f]/50 hover:bg-[#587a1f]/15 dark:text-[#b5d95a] dark:ring-[#b5d95a]/40';
  }
  if (tone === 'message') {
    return 'bg-accent-blue/20 ring-1 ring-accent-blue/40 hover:bg-accent-blue/30';
  }
  if (tone === 'danger') {
    return 'text-destructive ring-1 ring-destructive/30 hover:bg-destructive/10';
  }
  return 'bg-card ring-1 ring-border hover:bg-muted';
};

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: ActionTone;
  icon?: LucideIcon;
};

export const ActionButton = ({
  tone = 'neutral',
  icon: Icon,
  className,
  children,
  ...props
}: ActionButtonProps) => {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        getToneClass(tone),
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
};

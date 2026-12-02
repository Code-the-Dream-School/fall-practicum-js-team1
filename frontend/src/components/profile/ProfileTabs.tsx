import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ProfileTabsProps = {
  tabs: { value: string; label: string; count: number; icon: LucideIcon }[];
  current: string;
  onChange: (value: string) => void;
};

export const ProfileTabs = ({ tabs, current, onChange }: ProfileTabsProps) => {
  return (
    <div
      role="tablist"
      className="grid grid-cols-2 gap-1 rounded-full bg-card p-1 shadow-sm ring-1 ring-border sm:inline-grid"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          id={`tab-${tab.value}`}
          type="button"
          role="tab"
          aria-selected={tab.value === current}
          aria-controls="profile-panel"
          onClick={() => onChange(tab.value)}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:px-5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            tab.value === current
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <tab.icon className="size-4 max-sm:hidden" aria-hidden="true" />
          {tab.label}
          <span
            className={cn(
              'rounded-full px-2 text-xs',
              tab.value === current ? 'bg-primary-foreground/20' : 'bg-muted',
            )}
          >
            {tab.count}
          </span>
        </button>
      ))}
    </div>
  );
};

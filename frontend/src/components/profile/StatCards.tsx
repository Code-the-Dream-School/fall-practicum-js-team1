import type { LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { tints } from '@/lib/itemForm';
import { cn } from '@/lib/utils';

type StatCardsProps = {
  stats: { label: string; value: number; icon: LucideIcon }[];
};

const STAT_COUNT = 4;

const accents = [
  tints.coral,
  tints.blue,
  tints.sage,
  { solid: 'bg-accent-sun' },
];

export const StatCards = ({ stats }: StatCardsProps) => {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-border shadow-sm ring-1 ring-border md:grid-cols-4">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className="flex items-center gap-3 bg-card px-4 py-4 sm:px-5"
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-2xl text-white',
              accents[index]?.solid,
            )}
          >
            <stat.icon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col-reverse">
            <dt className="text-sm leading-tight text-muted-foreground">
              {stat.label}
            </dt>
            <dd className="font-display text-3xl leading-tight font-bold">
              {stat.value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
};

export const StatCardsSkeleton = () => {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-hidden="true">
      {Array.from({ length: STAT_COUNT }, (_, index) => (
        <Skeleton key={index} className="h-20 rounded-2xl" />
      ))}
    </div>
  );
};

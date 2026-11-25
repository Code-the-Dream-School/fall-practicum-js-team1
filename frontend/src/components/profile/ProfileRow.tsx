import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ImageOff } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const SKELETON_COUNT = 3;
const thumbClasses =
  'size-20 shrink-0 overflow-hidden rounded-2xl ring-1 ring-border sm:size-24';

type ProfileRowProps = {
  // no link means the item can not be opened
  to?: string;
  photo: { url: string; altText: string } | null;
  title: string;
  chips: ReactNode;
  meta: ReactNode;
  actions?: ReactNode;
  details?: ReactNode;
  // greyed out, but the link and the buttons to restore it still work
  muted?: boolean;
  // outlines the row when the person needs to do something here
  attention?: boolean;
};

export const DetailsText = ({ children }: { children: ReactNode }) => (
  <div className="px-4 py-3 sm:px-5">{children}</div>
);

// one row for both lists, so My donations and My claims look the same
export const ProfileRow = ({
  to,
  photo,
  title,
  chips,
  meta,
  actions,
  details,
  muted = false,
  attention = false,
}: ProfileRowProps) => {
  const image = photo ? (
    <img src={photo.url} alt="" className="size-full object-cover" />
  ) : (
    <div className="flex size-full items-center justify-center bg-photo-placeholder">
      <ImageOff />
    </div>
  );

  return (
    <li
      className={cn(
        'relative overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-border transition-shadow hover:shadow-md',
        attention && 'ring-2 ring-accent-blue/60',
      )}
    >
      <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <div
          className={cn(
            'flex min-w-0 flex-1 basis-64 items-center gap-4',
            muted && 'opacity-50 grayscale',
          )}
        >
          {to ? (
            <Link
              to={to}
              tabIndex={-1}
              aria-hidden="true"
              className={thumbClasses}
            >
              {image}
            </Link>
          ) : (
            <div className={thumbClasses}>{image}</div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">{chips}</div>
            {to ? (
              <Link
                to={to}
                // the box stretches over the whole card, so a tap anywhere opens the item
                className="block truncate font-display text-lg font-semibold hover:underline after:absolute after:inset-0 after:rounded-3xl"
              >
                {title}
              </Link>
            ) : (
              <p className="truncate font-display text-lg font-semibold">
                {title}
              </p>
            )}
            <p className="text-sm text-muted-foreground">{meta}</p>
          </div>
        </div>

        {actions && (
          <div className="relative z-10 flex w-full flex-wrap justify-end gap-2 *:h-10 sm:w-auto sm:*:h-9">
            {actions}
          </div>
        )}
      </div>

      {details && (
        <div
          className={cn(
            'relative z-10 border-t border-border text-sm',
            attention ? 'bg-accent-blue/10' : 'bg-background',
          )}
        >
          {details}
        </div>
      )}
    </li>
  );
};

type RowGroupProps = {
  title: string;
  hint?: string;
  count: number;
  children: ReactNode;
};

// a heading with the number of rows under it, so a long list is easy to scan
export const RowGroup = ({ title, hint, count, children }: RowGroupProps) => (
  <section className="space-y-3">
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <h2 className="font-display text-xl font-semibold">
        {title}
        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 align-middle font-sans text-xs font-semibold">
          {count}
        </span>
      </h2>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
    <ul className="space-y-4">{children}</ul>
  </section>
);

export const ProfileRowsSkeleton = () => {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <Skeleton key={index} className="h-32 rounded-3xl" />
      ))}
    </div>
  );
};

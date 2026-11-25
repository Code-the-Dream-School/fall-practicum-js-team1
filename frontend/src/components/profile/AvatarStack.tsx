import { getInitials } from '@/lib/getInitials';

const MAX_VISIBLE = 3;

type AvatarStackProps = {
  names: string[];
};

// small overlapping circles, one for each person
export const AvatarStack = ({ names }: AvatarStackProps) => {
  const visible = names.slice(0, MAX_VISIBLE);
  const hiddenCount = names.length - visible.length;

  return (
    <div className="flex items-center" aria-hidden="true">
      {visible.map((name, index) => (
        <span
          key={`${name}-${index}`}
          className="-ml-1.5 flex size-7 items-center justify-center rounded-full bg-accent-blue/30 text-xs font-semibold ring-2 ring-background first:ml-0"
        >
          {getInitials(name)}
        </span>
      ))}
      {hiddenCount > 0 && (
        <span className="-ml-1.5 flex size-7 items-center justify-center rounded-full bg-card text-xs font-semibold ring-2 ring-background">
          +{hiddenCount}
        </span>
      )}
    </div>
  );
};

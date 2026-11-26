import type { LucideIcon } from 'lucide-react';
import { ClaimRow } from '@/components/profile/ClaimRow';
import { ProfileRowsSkeleton, RowGroup } from '@/components/profile/ProfileRow';
import { StatCards, StatCardsSkeleton } from '@/components/profile/StatCards';
import type { ProfileClaim } from '@/components/profile/types';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';

type ClaimsSectionProps = {
  stats: { label: string; value: number; icon: LucideIcon }[];
  claims: ProfileClaim[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onBrowse: () => void;
  onCancel: (claimId: string) => void;
};

export const ClaimsSection = ({
  stats,
  claims,
  isLoading,
  isError,
  onRetry,
  onBrowse,
  onCancel,
}: ClaimsSectionProps) => {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <StatCardsSkeleton />
        <ProfileRowsSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorMessage message="Could not load your claims" onRetry={onRetry} />
    );
  }

  const isActive = (claim: ProfileClaim) =>
    claim.status === 'pending' || claim.status === 'approved';

  const renderRows = (list: ProfileClaim[]) =>
    list.map((claim) => (
      <ClaimRow key={claim.id} claim={claim} onCancel={onCancel} />
    ));

  const groups = [
    {
      title: 'In progress',
      hint: 'Waiting for an answer, or ready to pick up.',
      rows: renderRows(claims.filter(isActive)),
    },
    {
      title: 'Past requests',
      rows: renderRows(claims.filter((claim) => !isActive(claim))),
    },
  ];

  return (
    <div className="space-y-8">
      <StatCards stats={stats} />

      {claims.length === 0 ? (
        <EmptyState
          title="You haven't requested anything yet"
          action={{ label: 'Browse items', onClick: onBrowse }}
        />
      ) : (
        groups
          .filter(({ rows }) => rows.length > 0)
          .map(({ title, hint, rows }) => (
            <RowGroup key={title} title={title} hint={hint} count={rows.length}>
              {rows}
            </RowGroup>
          ))
      )}
    </div>
  );
};

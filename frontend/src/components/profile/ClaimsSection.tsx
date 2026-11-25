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

  const inProgress = claims.filter((claim) => isActive(claim));
  const past = claims.filter((claim) => !isActive(claim));

  const renderRow = (claim: ProfileClaim) => (
    <ClaimRow key={claim.id} claim={claim} onCancel={onCancel} />
  );

  return (
    <div className="space-y-8">
      <StatCards stats={stats} />

      {claims.length === 0 ? (
        <EmptyState
          title="You haven't requested anything yet"
          action={{ label: 'Browse items', onClick: onBrowse }}
        />
      ) : (
        <>
          {inProgress.length > 0 && (
            <RowGroup
              title="In progress"
              hint="Waiting for an answer, or ready to pick up."
              count={inProgress.length}
            >
              {inProgress.map(renderRow)}
            </RowGroup>
          )}
          {past.length > 0 && (
            <RowGroup title="Past requests" count={past.length}>
              {past.map(renderRow)}
            </RowGroup>
          )}
        </>
      )}
    </div>
  );
};

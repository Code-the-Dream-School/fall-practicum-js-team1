import type { ComponentProps } from 'react';
import type { LucideIcon } from 'lucide-react';
import { DonationRow } from '@/components/profile/DonationRow';
import { ProfileRowsSkeleton, RowGroup } from '@/components/profile/ProfileRow';
import { StatCards, StatCardsSkeleton } from '@/components/profile/StatCards';
import type { DonationActions, ItemRequest } from '@/components/profile/types';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import type { ItemCard } from '@/components/ui/ItemCard';

type Item = ComponentProps<typeof ItemCard>['item'];

type DonationsSectionProps = {
  stats: { label: string; value: number; icon: LucideIcon }[];
  items: Item[];
  requests: Record<string, ItemRequest[]>;
  requestsLoading: boolean;
  requestsError: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onPostItem: () => void;
  actions: DonationActions;
};

export const DonationsSection = ({
  stats,
  items,
  requests,
  requestsLoading,
  requestsError,
  isLoading,
  isError,
  onRetry,
  onPostItem,
  actions,
}: DonationsSectionProps) => {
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
      <ErrorMessage message="Could not load your donations" onRetry={onRetry} />
    );
  }

  const isOpen = (item: Item) =>
    item.status === 'available' || item.status === 'reserved';

  const needsAnswer = (item: Item) => {
    const itemRequests = requests[item.id] ?? [];
    return (
      isOpen(item) &&
      itemRequests.some((request) => request.status === 'pending')
    );
  };

  const waiting = items.filter((item) => needsAnswer(item));
  const onHomePage = items.filter((item) => isOpen(item) && !needsAnswer(item));
  const finished = items.filter((item) => !isOpen(item));

  const renderRow = (item: Item) => (
    <DonationRow
      key={item.id}
      item={item}
      requests={requests[item.id] ?? []}
      requestsLoading={requestsLoading}
      requestsFailed={requestsError}
      actions={actions}
    />
  );

  return (
    <div className="space-y-8">
      <StatCards stats={stats} />

      {items.length === 0 ? (
        <EmptyState
          title="You haven't donated anything yet"
          action={{ label: 'Post an item', onClick: onPostItem }}
        />
      ) : (
        <>
          {waiting.length > 0 && (
            <RowGroup
              title="Waiting for your answer"
              hint="Someone asked for these."
              count={waiting.length}
            >
              {waiting.map(renderRow)}
            </RowGroup>
          )}
          {onHomePage.length > 0 && (
            <RowGroup title="On the Home page" count={onHomePage.length}>
              {onHomePage.map(renderRow)}
            </RowGroup>
          )}
          {finished.length > 0 && (
            <RowGroup
              title="Finished"
              hint="Picked up or withdrawn."
              count={finished.length}
            >
              {finished.map(renderRow)}
            </RowGroup>
          )}
        </>
      )}
    </div>
  );
};

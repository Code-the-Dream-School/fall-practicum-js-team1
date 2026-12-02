import type { ComponentProps } from 'react';
import { DonationRow } from '@/components/profile/DonationRow';
import { ProfileRowsSkeleton, RowGroup } from '@/components/profile/ProfileRow';
import { StatCards, StatCardsSkeleton } from '@/components/profile/StatCards';
import type { DonationActions, ItemRequest } from '@/components/profile/types';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import type { ItemCard } from '@/components/ui/ItemCard';

type Item = ComponentProps<typeof ItemCard>['item'];

type DonationsSectionProps = {
  stats: ComponentProps<typeof StatCards>['stats'];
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

  const needsAnswer = (item: Item) =>
    isOpen(item) &&
    (requests[item.id] ?? []).some((request) => request.status === 'pending');

  const renderRows = (list: Item[]) =>
    list.map((item) => (
      <DonationRow
        key={item.id}
        item={item}
        requests={requests[item.id] ?? []}
        requestsLoading={requestsLoading}
        requestsFailed={requestsError}
        actions={actions}
      />
    ));

  const groups = [
    {
      title: 'Waiting for your answer',
      hint: 'Someone asked for these.',
      rows: renderRows(items.filter(needsAnswer)),
    },
    {
      title: 'On the Home page',
      rows: renderRows(
        items.filter((item) => isOpen(item) && !needsAnswer(item)),
      ),
    },
    {
      title: 'Finished',
      hint: 'Picked up or withdrawn.',
      rows: renderRows(items.filter((item) => !isOpen(item))),
    },
  ];

  return (
    <div className="space-y-8">
      <StatCards stats={stats} />

      {items.length === 0 ? (
        <EmptyState
          title="You haven't donated anything yet"
          action={{ label: 'Post an item', onClick: onPostItem }}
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

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ItemResults } from '@/components/home/ItemResults';

const item = {
  id: 'item-1',
  title: 'Wooden crib',
  condition: 'good' as const,
  status: 'available' as const,
  childAgeMinMonths: 0,
  childAgeMaxMonths: 24,
  city: 'Oakland',
  coverPhoto: null,
};

const renderResults = (props: Partial<Parameters<typeof ItemResults>[0]>) =>
  render(
    <MemoryRouter>
      <ItemResults
        items={[item]}
        hasMore={false}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        onSeeMore={vi.fn()}
        onClearFilters={vi.fn()}
        {...props}
      />
    </MemoryRouter>,
  );

describe('ItemResults', () => {
  it('shows an error with a retry when the first load fails', async () => {
    const onRetry = vi.fn();
    renderResults({ items: [], isError: true, onRetry });

    expect(screen.getByText('Could not load items')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps the items on screen when a refresh fails', () => {
    renderResults({ isError: true });

    expect(screen.getByText('Wooden crib')).toBeInTheDocument();
    expect(
      screen.getByText('Could not refresh items. Showing previous results.'),
    ).toBeInTheDocument();
  });

  it('shows a retry for the next page and hides Load more', async () => {
    const onSeeMore = vi.fn();
    renderResults({
      hasMore: true,
      isError: true,
      isFetchNextPageError: true,
      onSeeMore,
    });

    expect(screen.getByText('Could not load more items')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Load more' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onSeeMore).toHaveBeenCalledTimes(1);
  });

  it('disables the button while the next page loads', () => {
    renderResults({ hasMore: true, isFetchingNextPage: true });

    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
  });

  it('shows the empty state with a way to clear the filters', async () => {
    const onClearFilters = vi.fn();
    renderResults({ items: [], onClearFilters });

    await userEvent.click(
      screen.getByRole('button', { name: 'Clear filters' }),
    );
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });
});

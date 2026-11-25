import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CircleCheck,
  Clock,
  MessageCircle,
  X,
} from 'lucide-react';
import { MessageThread } from '@/components/messages/MessageThread';
import { UnreadDot } from '@/components/messages/UnreadDot';
import { ActionButton } from '@/components/profile/ActionButton';
import { ConfirmButton } from '@/components/profile/ConfirmButton';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { StatusChip } from '@/components/ui/StatusChip';
import { getInitials } from '@/lib/getInitials';
import { cn } from '@/lib/utils';
import type { Decision, ItemRequest } from '@/components/profile/types';

// the next step for the owner, shown only while the request is open. The list already shows the status
const getNextStep = (status: ItemRequest['status']) => {
  if (status === 'pending') {
    return {
      text: 'Approve or decline',
      Icon: Clock,
      className: 'bg-accent-blue/15 ring-accent-blue/40',
    };
  }
  if (status === 'approved') {
    return {
      text: 'Arrange the pickup',
      Icon: CircleCheck,
      className: 'bg-accent-sage/15 ring-accent-sage/40',
    };
  }
  return null;
};

// approved first, then pending, then picked up, then the rest
const getOrder = (status: ItemRequest['status']) => {
  if (status === 'approved') {
    return 0;
  }
  if (status === 'pending') {
    return 1;
  }
  if (status === 'picked_up') {
    return 2;
  }
  return 3;
};

type RequestsDialogProps = {
  itemTitle: string;
  requests: ItemRequest[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecision: (claimId: string, decision: Decision) => void;
  onNoShow: (claimId: string) => void;
  // how many unread messages each request has, by claim id
  unreadByClaim: Record<string, number>;
};

const Avatar = ({ name, className }: { name: string; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-blue/25 text-sm font-semibold ring-1 ring-accent-blue/40',
      className,
    )}
  >
    {getInitials(name)}
  </span>
);

export const RequestsDialog = ({
  itemTitle,
  requests,
  open,
  onOpenChange,
  onDecision,
  onNoShow,
  unreadByClaim,
}: RequestsDialogProps) => {
  // on a wide screen the list and the conversation sit side by side, on a phone they take turns
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 768);

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const sortedRequests = [...requests].sort(
    (a, b) => getOrder(a.status) - getOrder(b.status),
  );
  // a phone starts on the list, a wide screen on the first request
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const firstRequest = sortedRequests[0];
  // looked up each time, so the status stays right after an approve or decline
  const selected =
    sortedRequests.find((request) => request.id === selectedId) ??
    (isDesktop ? firstRequest : undefined);

  const nextStep = selected ? getNextStep(selected.status) : null;

  const pendingCount = requests.filter(
    (request) => request.status === 'pending',
  ).length;
  const hasApproved = requests.some((request) => request.status === 'approved');

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setSelectedId(null);
    }
    onOpenChange(isOpen);
  };

  const isActive = (request: ItemRequest) =>
    request.status === 'pending' || request.status === 'approved';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        // the header has its own Close button
        showCloseButton={false}
        // focus the dialog itself, so the first button does not open with a focus ring
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="flex flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:h-[min(42rem,88vh)] sm:max-w-4xl max-sm:top-[calc(var(--vvt,0px)+0.5rem)] max-sm:h-[calc(var(--vvh,100dvh)-1rem)] max-sm:translate-y-0"
      >
        <DialogHeader
          className={cn(
            'flex-row items-center justify-between gap-3 border-b border-border px-5 py-4',
            selected && 'max-md:hidden',
          )}
        >
          <div className="min-w-0 space-y-0.5">
            <DialogTitle className="truncate font-display text-lg">
              Requests for {itemTitle}
            </DialogTitle>
            <DialogDescription>
              {requests.length} {requests.length === 1 ? 'request' : 'requests'}
              , {pendingCount} waiting for your answer.
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            className="size-10 shrink-0 rounded-full"
            onClick={() => handleOpenChange(false)}
          >
            <X />
          </Button>
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          <aside
            aria-label="Requests"
            className={cn(
              'min-h-0 w-full shrink-0 overflow-y-auto md:w-80 md:border-r md:border-border',
              selected ? 'hidden md:block' : 'block',
            )}
          >
            <ul className="p-2">
              {sortedRequests.map((request) => (
                <li key={request.id}>
                  <button
                    type="button"
                    aria-current={request.id === selected?.id}
                    onClick={() => setSelectedId(request.id)}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-accent-blue/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      request.id === selected?.id &&
                        'bg-accent-blue/15 ring-1 ring-accent-blue/40',
                    )}
                  >
                    <Avatar name={request.claimer.name} />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">
                          {request.claimer.name}
                        </span>
                        {(unreadByClaim[request.id] ?? 0) > 0 && <UnreadDot />}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {request.message || 'No message'}
                      </span>
                    </span>
                    <StatusChip kind="claim" status={request.status} />
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section
            aria-label="Conversation"
            className={cn(
              'min-h-0 min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5',
              selected ? 'flex' : 'hidden md:flex',
            )}
          >
            {selected ? (
              <>
                <div className="flex items-center gap-3 md:hidden">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Back to requests"
                    title="Back to requests"
                    className="size-11 shrink-0 rounded-full md:hidden"
                    onClick={() => setSelectedId(null)}
                  >
                    <ArrowLeft />
                  </Button>
                  <Avatar name={selected.claimer.name} className="size-11" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate font-display text-lg font-semibold">
                      {selected.claimer.name}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {itemTitle}
                    </p>
                  </div>
                  {!nextStep && (
                    <span className="md:hidden">
                      <StatusChip kind="claim" status={selected.status} />
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    className="size-10 shrink-0 rounded-full md:hidden"
                    onClick={() => handleOpenChange(false)}
                  >
                    <X />
                  </Button>
                </div>

                {nextStep && (
                  <div
                    className={cn(
                      'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-4 py-2.5 ring-1',
                      nextStep.className,
                    )}
                  >
                    <nextStep.Icon
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="flex-1 text-sm font-semibold">
                      {nextStep.text}
                    </p>

                    {selected.status === 'pending' && (
                      <div className="flex gap-2">
                        {!hasApproved && (
                          <ActionButton
                            tone="approve"
                            icon={Check}
                            onClick={() => onDecision(selected.id, 'approved')}
                          >
                            Approve
                          </ActionButton>
                        )}
                        <ActionButton
                          tone="danger"
                          icon={X}
                          onClick={() => onDecision(selected.id, 'declined')}
                        >
                          Decline
                        </ActionButton>
                      </div>
                    )}

                    {selected.status === 'approved' && (
                      <ConfirmButton
                        label="Mark as no-show"
                        title="Mark as a no-show?"
                        description={`${selected.claimer.name} did not come. The item goes back to available, so you can approve someone else.`}
                        confirmLabel="Mark as no-show"
                        tone="danger"
                        icon={Ban}
                        onConfirm={() => onNoShow(selected.id)}
                      />
                    )}
                  </div>
                )}

                <MessageThread
                  key={selected.id}
                  claimId={selected.id}
                  otherPersonName={selected.claimer.name}
                  isClosed={!isActive(selected)}
                  requestNote={{
                    body: selected.message,
                    createdAt: selected.createdAt,
                  }}
                />
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center rounded-2xl bg-accent-blue/20 text-accent-blue"
                >
                  <MessageCircle className="size-6" />
                </span>
                <p className="font-medium">Pick a request</p>
                <p className="text-sm text-muted-foreground">
                  Read the note, answer it and message the family here.
                </p>
              </div>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};

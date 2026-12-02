import type { ProfileClaim } from '@/components/profile/types';
import { useState } from 'react';
import { MapPin, MessageCircle } from 'lucide-react';
import { formatShortDate } from '@/lib/formatDate';
import { CancelClaimButton } from '@/components/profile/CancelClaimButton';
import { ProfileRow } from '@/components/profile/ProfileRow';
import { ActionButton } from '@/components/profile/ActionButton';
import { StatusChip } from '@/components/ui/StatusChip';
import { MessageDialog } from '@/components/messages/MessageDialog';
import { UnreadDot } from '@/components/messages/UnreadDot';
import { useUnreadMessages } from '@/components/messages/useUnreadMessages';

type ClaimRowProps = {
  claim: ProfileClaim;
  onCancel: (claimId: string) => void;
};

export const ClaimRow = ({ claim, onCancel }: ClaimRowProps) => {
  const { item, pickup } = claim;
  const ownerName = item.owner.name;
  const [messageOpen, setMessageOpen] = useState(false);
  const unreadCount = useUnreadMessages()[claim.id] ?? 0;

  // only a pending or approved request can still be cancelled or talked about
  const isActive = claim.status === 'pending' || claim.status === 'approved';

  return (
    <>
      <ProfileRow
        to={`/items/${item.id}`}
        photo={item.coverPhoto}
        title={item.title}
        chips={<StatusChip kind="claim" status={claim.status} />}
        meta={
          <>
            {ownerName && (
              <span className="block">
                <span className="font-medium text-foreground">{ownerName}</span>
              </span>
            )}
            <span className="block">
              Requested {formatShortDate(claim.createdAt)}
            </span>
          </>
        }
        actions={
          isActive ? (
            <>
              <ActionButton
                tone="message"
                icon={MessageCircle}
                className="relative"
                onClick={() => setMessageOpen(true)}
              >
                Message
                {unreadCount > 0 && (
                  <UnreadDot className="absolute -top-1 -right-1" />
                )}
              </ActionButton>
              <CancelClaimButton
                itemTitle={item.title}
                isApproved={claim.status === 'approved'}
                onConfirm={() => onCancel(claim.id)}
              />
            </>
          ) : (
            <ActionButton
              tone="message"
              icon={MessageCircle}
              className="relative"
              onClick={() => setMessageOpen(true)}
            >
              View messages
              {unreadCount > 0 && (
                <UnreadDot className="absolute -top-1 -right-1" />
              )}
            </ActionButton>
          )
        }
        // the street address is only here while the claim is approved
        details={
          claim.status === 'approved' &&
          pickup && (
            <div className="flex gap-3 px-4 py-4 sm:px-5">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-sage text-white"
              >
                <MapPin className="size-5" />
              </span>
              <div className="space-y-1">
                <h4 className="font-semibold">Pickup details</h4>
                <p>
                  {pickup.line1}
                  {pickup.line2 && `, ${pickup.line2}`}
                  <br />
                  {pickup.city}, {pickup.state} {pickup.postalCode}
                </p>
                {pickup.instructions && (
                  <p>
                    <span className="font-medium">Instructions: </span>
                    {pickup.instructions}
                  </p>
                )}
                {pickup.availability && (
                  <p>
                    <span className="font-medium">Availability: </span>
                    {pickup.availability}
                  </p>
                )}
              </div>
            </div>
          )
        }
      />
      <MessageDialog
        claimId={claim.id}
        itemTitle={item.title}
        otherPersonName={ownerName}
        backLabel="Back to my claims"
        isClosed={!isActive}
        open={messageOpen}
        onOpenChange={setMessageOpen}
      />
    </>
  );
};

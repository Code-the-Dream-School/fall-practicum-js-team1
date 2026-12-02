import { ArrowLeft } from 'lucide-react';
import { MessageThread } from '@/components/messages/MessageThread';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getInitials } from '@/lib/getInitials';

type MessageDialogProps = {
  claimId: string;
  itemTitle: string;
  otherPersonName: string;
  isClosed: boolean;
  // when set, a back arrow with this text closes the dialog
  backLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const MessageDialog = ({
  claimId,
  itemTitle,
  otherPersonName,
  isClosed,
  backLabel,
  open,
  onOpenChange,
}: MessageDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col rounded-3xl sm:h-[min(42rem,88vh)] sm:max-w-xl max-sm:top-[calc(var(--vvt,0px)+0.5rem)] max-sm:h-[calc(var(--vvh,100dvh)-1rem)] max-sm:translate-y-0 max-sm:overflow-hidden"
      >
        <DialogHeader>
          <div className="flex items-center gap-3">
            {backLabel && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={backLabel}
                title={backLabel}
                className="size-11 shrink-0 rounded-full sm:size-9"
                onClick={() => onOpenChange(false)}
              >
                <ArrowLeft />
              </Button>
            )}
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-blue/25 font-semibold ring-2 ring-accent-blue/40"
            >
              {getInitials(otherPersonName)}
            </span>
            <div className="min-w-0 leading-tight">
              <DialogTitle className="truncate font-display text-lg">
                {otherPersonName}
              </DialogTitle>
              <DialogDescription className="truncate">
                {`About ${itemTitle}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <MessageThread
          claimId={claimId}
          otherPersonName={otherPersonName}
          isClosed={isClosed}
        />
      </DialogContent>
    </Dialog>
  );
};

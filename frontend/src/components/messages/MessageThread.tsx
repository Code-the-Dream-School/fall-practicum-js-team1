import { useEffect, useRef } from 'react';
import { MessageCircle } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMessages, readMessage, sendMessage } from '@/api/client';
import { MessageBubble } from '@/components/messages/MessageBubble';
import { MessageInput } from '@/components/messages/MessageInput';
import { Button } from '@/components/ui/button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Skeleton } from '@/components/ui/skeleton';
import { useRestoreScroll } from '@/components/messages/useRestoreScroll';
import { useVisualViewport } from '@/components/messages/useVisualViewport';
import { useAuthStore } from '@/store/authStore';
import { POLL_INTERVAL_MS } from '@/components/messages/pollInterval';
import {
  messagesKey,
  useMessageSocket,
} from '@/components/messages/useMessageSocket';

const dayFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

const REQUEST_NOTE_ID = 'request-note';

const getDayKey = (isoDate: string) => new Date(isoDate).toDateString();

type MessageThreadProps = {
  claimId: string;
  otherPersonName: string;
  isClosed: boolean;
  // the note sent with the request, shown first so the whole story reads in one place
  requestNote?: { body: string; createdAt: string };
};

export const MessageThread = ({
  claimId,
  otherPersonName,
  isClosed,
  requestNote,
}: MessageThreadProps) => {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  useVisualViewport();
  useRestoreScroll();
  const queryKey = messagesKey(claimId);
  // a closed claim cannot get new messages, so it does not listen
  useMessageSocket(claimId, !isClosed);
  const bottomRef = useRef<HTMLDivElement>(null);

  const {
    data: messages = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => getMessages({ claimId }),
    // the socket tells us about new messages, this slow poll only covers a lost connection
    refetchInterval: isClosed ? false : POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  const { mutate: markRead } = useMutation({
    mutationFn: () => readMessage({ claimId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const hasUnread = messages.some(
    (message) => message.senderId !== user?.id && message.readAt === null,
  );
  useEffect(() => {
    if (hasUnread) {
      markRead();
    }
  }, [hasUnread, markRead]);

  const {
    mutate: send,
    isPending: isSending,
    isError: sendFailed,
    error: sendError,
    variables: sentBody,
  } = useMutation({
    mutationFn: (body: string) => sendMessage({ claimId, body }),
    // waiting for the new list keeps the message from blinking out for a moment
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  // the read receipt shows under your newest message only
  const newestMineId = [...messages]
    .reverse()
    .find((message) => message.senderId === user?.id)?.id;

  // the newest message is always in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, isSending]);

  // the request note is shown first, like a message from the person who asked
  const allMessages = [...messages];
  if (requestNote?.body) {
    allMessages.unshift({
      id: REQUEST_NOTE_ID,
      claimId,
      senderId: REQUEST_NOTE_ID,
      body: requestNote.body,
      readAt: null,
      createdAt: requestNote.createdAt,
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="h-[50vh] max-h-144 min-h-64 flex-1 overflow-y-auto rounded-2xl bg-background p-3 ring-1 ring-border scrollbar-none sm:p-4 [&::-webkit-scrollbar]:hidden max-sm:h-auto max-sm:max-h-none max-sm:min-h-0">
        {isLoading && (
          <div className="space-y-3">
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
            <Skeleton className="h-12 w-3/5 rounded-2xl" />
          </div>
        )}

        {isError && (
          <ErrorMessage
            message="Could not load the messages."
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && !isError && allMessages.length === 0 && !isSending && (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-center">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-accent-blue/20 text-accent-blue"
            >
              <MessageCircle className="size-6" />
            </span>
            <p className="font-medium">No messages yet</p>
            <p className="max-w-60 text-sm text-muted-foreground">
              {isClosed
                ? 'Nothing was said before this closed.'
                : `Say hello to ${otherPersonName} and agree on a pickup time.`}
            </p>
          </div>
        )}

        {allMessages.map((message, index) => {
          const previous = allMessages[index - 1];
          const isMine = message.senderId === user?.id;
          const startsDay =
            !previous ||
            getDayKey(previous.createdAt) !== getDayKey(message.createdAt);
          const isFirstInGroup =
            startsDay || previous.senderId !== message.senderId;

          let caption: string | undefined;
          if (message.id === REQUEST_NOTE_ID) {
            caption = 'Request note';
          }

          let receipt: string | undefined;
          if (message.id === newestMineId) {
            receipt = message.readAt ? 'Read' : 'Sent';
          }

          return (
            <div key={message.id}>
              {startsDay && (
                <div className="my-3 flex justify-center first:mt-0">
                  <span className="rounded-full bg-card px-3 py-1 text-xs text-muted-foreground ring-1 ring-border">
                    {dayFormat.format(new Date(message.createdAt))}
                  </span>
                </div>
              )}
              <MessageBubble
                message={message}
                isMine={isMine}
                isFirstInGroup={isFirstInGroup}
                caption={caption}
                receipt={receipt}
              />
            </div>
          );
        })}

        {isSending && sentBody !== undefined && (
          <div className="opacity-60">
            <MessageBubble
              message={{
                id: 'sending',
                claimId,
                senderId: user?.id ?? '',
                body: sentBody,
                readAt: null,
                createdAt: new Date().toISOString(),
              }}
              isMine={true}
            />
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {sendFailed && sentBody !== undefined && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive"
        >
          <span>Message not sent. {sendError?.message}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => send(sentBody)}
          >
            Retry
          </Button>
        </div>
      )}

      {isClosed ? (
        <p className="rounded-2xl bg-section p-3 text-center text-sm text-muted-foreground">
          This conversation is closed
        </p>
      ) : (
        <MessageInput onSend={send} disabled={isSending} />
      )}
    </div>
  );
};

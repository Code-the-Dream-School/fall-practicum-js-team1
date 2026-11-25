import type { Message } from '@/types';
import { cn } from '@/lib/utils';

const timeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

type MessageBubbleProps = {
  message: Message;
  isMine: boolean;
  // the first message of a run from one person shows the time
  isFirstInGroup?: boolean;
  // a small label above the first message, like "Request note"
  caption?: string;
  // "Read" or "Sent", shown under your newest message
  receipt?: string;
};

// left is them, right is you, so there is no need for names or avatars
export const MessageBubble = ({
  message,
  isMine,
  isFirstInGroup = true,
  caption,
  receipt,
}: MessageBubbleProps) => {
  return (
    <div
      className={cn(
        'flex flex-col',
        isMine ? 'items-end' : 'items-start',
        isFirstInGroup ? 'mt-3' : 'mt-1',
      )}
    >
      {isFirstInGroup && (
        <p className="mb-1 px-1 text-xs text-muted-foreground">
          {caption && (
            <span className="font-medium text-foreground">{caption} · </span>
          )}
          {timeFormat.format(new Date(message.createdAt))}
        </p>
      )}
      <p
        className={cn(
          'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap',
          isMine
            ? 'rounded-br-md bg-accent-blue/25 ring-1 ring-accent-blue/40'
            : 'rounded-bl-md bg-card ring-1 ring-border',
        )}
      >
        {message.body}
      </p>
      {receipt && (
        <p className="mt-1 px-1 text-xs text-muted-foreground">{receipt}</p>
      )}
    </div>
  );
};

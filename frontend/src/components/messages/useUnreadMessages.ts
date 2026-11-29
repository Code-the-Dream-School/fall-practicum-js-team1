import { useQuery } from '@tanstack/react-query';
import { getUnreadCounts } from '@/api/client';
import { unreadCountsKey } from '@/components/messages/useMessageSocket';

// one request gives the unread count of every claim, so every row on the page shares it
export const useUnreadMessages = (): Record<string, number> => {
  const { data = {} } = useQuery({
    queryKey: unreadCountsKey,
    queryFn: getUnreadCounts,
  });
  return data;
};

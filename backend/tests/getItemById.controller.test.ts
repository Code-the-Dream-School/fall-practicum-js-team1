import { describe, test, expect, jest, beforeEach } from '@jest/globals';
import type { ApiError } from '../src/utils/apiError.js';

const prismaMock = {
  item: { findUnique: jest.fn<(args: unknown) => Promise<unknown>>() },
};

jest.unstable_mockModule('../src/config/db.prisma.js', () => ({
  prisma: prismaMock,
}));

const { getItemById } = await import('../src/controllers/item.controller.js');

const ITEM_ID = '550e8400-e29b-41d4-a716-446655440000';
const OWNER_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const OTHER_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const run = async (viewerId: string | undefined) => {
  const json = jest.fn();
  const status = jest.fn<(code: number) => { json: typeof json }>(() => ({
    json,
  }));
  const req = {
    user: viewerId ? { id: viewerId, csrfToken: 'token' } : undefined,
    params: { id: ITEM_ID },
  };

  try {
    await getItemById(req as never, { status, json } as never);
  } catch (error) {
    return { error: error as ApiError, status };
  }

  return { error: undefined, status };
};

describe('getItemById with a withdrawn item', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    prismaMock.item.findUnique.mockResolvedValue({
      id: ITEM_ID,
      status: 'withdrawn',
      owner: { id: OWNER_ID, name: 'Owner' },
    });
  });

  test('a guest gets 404', async () => {
    const result = await run(undefined);

    expect(result.error?.status).toBe(404);
  });

  test('another user gets 404', async () => {
    const result = await run(OTHER_ID);

    expect(result.error?.status).toBe(404);
  });

  test('the owner gets the item', async () => {
    const result = await run(OWNER_ID);

    expect(result.error).toBeUndefined();
    expect(result.status).toHaveBeenCalledWith(200);
  });
});

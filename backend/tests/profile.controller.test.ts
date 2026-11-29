import { describe, test, expect, jest, beforeEach } from '@jest/globals';

// fake database, so these tests never touch a real one
const prismaMock = {
  claim: { findMany: jest.fn<(args: unknown) => Promise<unknown>>() },
};

jest.unstable_mockModule('../src/config/db.prisma.js', () => ({
  prisma: prismaMock,
}));

const { getMyRequests } =
  await import('../src/controllers/profile.controller.js');
const { ApiError } = await import('../src/utils/apiError.js');

const OWNER_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

const setup = (userId: string | undefined) => {
  const req = { user: userId ? { id: userId, csrfToken: 'token' } : undefined };
  const json = jest.fn();
  const status = jest.fn<(code: number) => { json: typeof json }>(() => ({
    json,
  }));
  return { req, res: { status, json }, status, json };
};

describe('getMyRequests', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('returns the requests on the signed-in user items', async () => {
    const requests = [
      {
        id: 'c1',
        itemId: 'i1',
        status: 'pending',
        message: 'Hello',
        createdAt: '2026-11-01T00:00:00.000Z',
        claimer: { id: 'u2', name: 'Sam Lee' },
      },
    ];
    prismaMock.claim.findMany.mockResolvedValue(requests);
    const { req, res, status, json } = setup(OWNER_ID);

    await getMyRequests(req as never, res as never);

    const query = prismaMock.claim.findMany.mock.calls[0]?.[0] as {
      where: { item: { ownerId: string } };
    };
    expect(query.where).toEqual({ item: { ownerId: OWNER_ID } });
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: requests });
  });

  test('returns 401 when nobody is signed in', async () => {
    const { req, res } = setup(undefined);

    await expect(getMyRequests(req as never, res as never)).rejects.toThrow(
      ApiError,
    );
  });
});

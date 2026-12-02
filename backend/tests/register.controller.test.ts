import { describe, test, expect, jest, beforeEach } from '@jest/globals';

process.env['JWT_SECRET'] = 'test-secret';

// fake database, so these tests never touch a real one
const prismaMock = {
  user: { create: jest.fn<(args: unknown) => Promise<unknown>>() },
};
const verifyMock = jest.fn<(token: unknown) => Promise<boolean>>();

jest.unstable_mockModule('../src/config/db.prisma.js', () => ({
  prisma: prismaMock,
}));
jest.unstable_mockModule('../src/utils/verifyRecaptcha.js', () => ({
  verifyRecaptcha: verifyMock,
}));

const { register } = await import('../src/controllers/user.controller.js');
const { ApiError } = await import('../src/utils/apiError.js');

const body = {
  name: 'Jane Smith',
  email: 'jane@example.com',
  password: 'Password123',
  recaptchaToken: 'box-token',
};

const setup = () => {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const cookie = jest.fn();

  return { req: { body }, res: { status, json, cookie }, status, json };
};

const errorFrom = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return undefined;
};

describe('register and the reCAPTCHA box', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  test('checks the token from the body and then creates the user', async () => {
    verifyMock.mockResolvedValue(true);
    prismaMock.user.create.mockResolvedValue({
      id: 'u1',
      name: 'Jane Smith',
      email: 'jane@example.com',
      role: 'user',
    });
    const { req, res, status } = setup();

    await register(req as never, res as never);

    expect(verifyMock).toHaveBeenCalledWith('box-token');
    expect(status).toHaveBeenCalledWith(201);
  });

  test('returns 400 and creates nobody when the box was not ticked', async () => {
    verifyMock.mockResolvedValue(false);
    const { req, res } = setup();

    const error = await errorFrom(() => register(req as never, res as never));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as InstanceType<typeof ApiError>).status).toBe(400);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  test('returns 503 and creates nobody when Google can not be reached', async () => {
    verifyMock.mockRejectedValue(new Error('network down'));
    const { req, res } = setup();

    const error = await errorFrom(() => register(req as never, res as never));

    expect((error as InstanceType<typeof ApiError>).status).toBe(503);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });
});

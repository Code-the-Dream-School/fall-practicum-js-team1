import process from 'node:process';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { verifyRecaptcha } from '../src/utils/verifyRecaptcha.js';

const originalEnv = { ...process.env };

const answer = (body: object, ok = true, status = 200) =>
  ({ ok, status, json: async () => body }) as Response;

let fetchMock: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  process.env['NODE_ENV'] = 'test';
  process.env['RECAPTCHA_SECRET'] = 'secret-key';
  delete process.env['RECAPTCHA_BYPASS'];
  fetchMock = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  fetchMock.mockRestore();
  process.env = { ...originalEnv };
});

describe('verifyRecaptcha', () => {
  test('is true when Google says the box was ticked, and sends the secret and the token', async () => {
    fetchMock.mockResolvedValue(answer({ success: true }));

    expect(await verifyRecaptcha('box-token')).toBe(true);

    const [url, options] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://www.google.com/recaptcha/api/siteverify');
    expect(String(options?.body)).toBe('secret=secret-key&response=box-token');
  });

  test('is false when Google says it was not ticked', async () => {
    fetchMock.mockResolvedValue(answer({ success: false }));

    expect(await verifyRecaptcha('box-token')).toBe(false);
  });

  test('is false for a missing token, without asking Google', async () => {
    expect(await verifyRecaptcha(undefined)).toBe(false);
    expect(await verifyRecaptcha('')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('throws when Google answers with an error status', async () => {
    fetchMock.mockResolvedValue(answer({}, false, 500));

    await expect(verifyRecaptcha('box-token')).rejects.toThrow('status 500');
  });

  test('throws when Google can not be reached', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(verifyRecaptcha('box-token')).rejects.toThrow('network down');
  });

  test('lets the private bypass value through without asking Google', async () => {
    process.env['RECAPTCHA_BYPASS'] = 'private-value';

    expect(await verifyRecaptcha('private-value')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('does not treat a wrong value as the bypass', async () => {
    process.env['RECAPTCHA_BYPASS'] = 'private-value';
    fetchMock.mockResolvedValue(answer({ success: false }));

    expect(await verifyRecaptcha('private-valuX')).toBe(false);
  });

  test('skips the check outside production when there is no secret', async () => {
    delete process.env['RECAPTCHA_SECRET'];

    expect(await verifyRecaptcha(undefined)).toBe(true);
  });

  test('refuses to run in production when there is no secret', async () => {
    delete process.env['RECAPTCHA_SECRET'];
    process.env['NODE_ENV'] = 'production';

    await expect(verifyRecaptcha('box-token')).rejects.toThrow(
      'RECAPTCHA_SECRET is not set',
    );
  });
});

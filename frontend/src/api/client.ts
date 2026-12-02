import { useAuthStore } from '@/store/authStore';
import { USE_MOCKS } from './config';
// The only file that talks to the api.
// Every function returns data on success and throws an Error on failure.
import axios from 'axios';

import { setupMock } from './mockService';
import type {
  Address,
  AuthData,
  Category,
  Claim,
  CreatedClaim,
  Item,
  ItemClaim,
  ItemFilters,
  ItemList,
  ItemShow,
  ItemUpdate,
  NewAddress,
  UpdateAddress,
  NewItem,
  PatchedClaim,
  ProfileStats,
  UploadSignature,
  Message,
  ReadMessage,
} from '@/types';

const apiOrigin = import.meta.env['VITE_API_BASE_URL'];
if (apiOrigin === undefined) {
  throw new Error('API url not defined');
}

const BASE_URL = `${apiOrigin.replace(/\/+$/, '')}/api`;

// Global axios defaults
axios.defaults.baseURL = BASE_URL;
axios.defaults.headers.post['Content-Type'] = 'application/json';
axios.defaults.withCredentials = true;

// The switch: true = the mock answers the calls.
if (USE_MOCKS) {
  console.warn('API client is in mock mode!');
  setupMock(axios);
}

export class ApiRequestError extends Error {
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

// Turns any failure into an ApiRequestError with a message.
const toError = (error: unknown): ApiRequestError => {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      const { status, data } = error.response;
      return new ApiRequestError(
        data?.message ?? 'Request failed (' + status + ')',
        status,
      );
    }

    return new ApiRequestError('Could not reach the server. Please try again.');
  }

  return new ApiRequestError('Something went wrong');
};

axios.interceptors.request.use((request) => {
  const token = useAuthStore.getState().csrfToken;
  const isApiRequest =
    request.baseURL === BASE_URL && /^\/(?!\/)/.test(request.url ?? '');

  if (isApiRequest && request.method?.toLowerCase() !== 'get' && token) {
    request.headers.set('X-CSRF-TOKEN', token);
  }

  return request;
});
const keepCsrfToken = (auth: AuthData): AuthData => {
  useAuthStore.getState().setCsrfToken(auth.csrfToken);
  return auth;
};

// User routes

export const registerUser = async (body: {
  name: string;
  email: string;
  password: string;
  recaptchaToken?: string;
}): Promise<AuthData> => {
  try {
    const resp = await axios.post('/users/register', body);
    return keepCsrfToken(resp.data.data);
  } catch (error) {
    throw toError(error);
  }
};

export const logonUser = async (body: {
  email: string;
  password: string;
}): Promise<AuthData> => {
  try {
    const resp = await axios.post('/users/logon', body);
    return keepCsrfToken(resp.data.data);
  } catch (error) {
    throw toError(error);
  }
};

export const logoffUser = async (): Promise<void> => {
  try {
    await axios.post('/users/logoff');
    useAuthStore.getState().setCsrfToken(null);
  } catch (error) {
    throw toError(error);
  }
};

export const getCurrentUser = async (): Promise<AuthData> => {
  try {
    const resp = await axios.get('/users/me');
    return keepCsrfToken(resp.data.data);
  } catch (error) {
    throw toError(error);
  }
};

// Categories and addresses

export const getCategories = async (): Promise<Category[]> => {
  try {
    const resp = await axios.get('/categories');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const getAddresses = async (): Promise<Address[]> => {
  try {
    const resp = await axios.get('/addresses');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const createAddress = async (body: NewAddress): Promise<Address> => {
  try {
    const resp = await axios.post('/addresses', body);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const updateAddress = async (
  id: string,
  body: UpdateAddress,
): Promise<Address> => {
  try {
    const resp = await axios.patch(
      `/addresses/${encodeURIComponent(id)}`,
      body,
    );
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const deleteAddress = async (id: string): Promise<void> => {
  try {
    await axios.delete(`/addresses/${encodeURIComponent(id)}`);
  } catch (error) {
    throw toError(error);
  }
};

// end Categories and addresses

// Items

export const getItems = async (
  filters: ItemFilters = {},
): Promise<ItemList> => {
  try {
    const params: ItemFilters = Object.fromEntries(
      Object.entries(filters).filter(
        ([, value]) => value !== '' && value !== undefined && value !== null,
      ),
    );

    const resp = await axios.get('/items', { params });
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const getItem = async (id: string): Promise<ItemShow> => {
  try {
    const resp = await axios.get('/items/' + id);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const createItem = async (body: NewItem): Promise<ItemShow> => {
  try {
    const resp = await axios.post('/items', body);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const updateItem = async (
  id: string,
  body: ItemUpdate,
): Promise<ItemShow> => {
  try {
    const resp = await axios.patch('/items/' + id, body);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

// end Items

// Upload routes

export const getUploadSignature = async (): Promise<UploadSignature> => {
  try {
    const response = await axios.post('/uploads/signature');
    return response.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const uploadPhoto = async (
  file: File,
  onProgress?: (percent: number | undefined) => void,
  signal?: AbortSignal,
): Promise<{ url: string; publicId: string }> => {
  const signature = await getUploadSignature();
  if (signal?.aborted) throw new ApiRequestError('Photo upload cancelled.');

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('folder', signature.folder);
  form.append('signature', signature.signature);

  // Send signed format restrictions unchanged when provided.
  if (
    'allowedFormats' in signature &&
    typeof signature.allowedFormats === 'string'
  ) {
    form.append('allowed_formats', signature.allowedFormats);
  }

  // Cloudinary must not inherit our API cookies, CSRF token, or JSON headers.
  const uploader = axios.create({
    baseURL: '',
    withCredentials: false,
  });

  uploader.defaults.headers.common = {
    Accept: 'application/json',
  };
  uploader.defaults.headers.post = {};

  if (USE_MOCKS) {
    setupMock(uploader);
  }

  const response = await uploader
    .post<{
      secure_url?: unknown;
      public_id?: unknown;
    }>(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/image/upload`,
      form,
      {
        ...(signal ? { signal } : {}),
        onUploadProgress: ({ loaded, total }) => {
          // Keep 100% for a confirmed successful Cloudinary response.
          onProgress?.(
            total
              ? Math.min(99, Math.round((loaded / total) * 100))
              : undefined,
          );
        },
      },
    )
    .catch((error: unknown) => {
      throw toError(error);
    });

  const { secure_url: url, public_id: publicId } = response.data;

  if (
    typeof url !== 'string' ||
    !url.startsWith('https://') ||
    typeof publicId !== 'string' ||
    !publicId.trim()
  ) {
    throw new ApiRequestError('The photo upload returned an invalid response.');
  }

  onProgress?.(100);
  return { url, publicId };
};

// end Upload routes

// Claim routes

type CreateClaimParams = {
  itemId: string;
  message?: string;
};

export async function createClaim({
  itemId,
  message,
}: CreateClaimParams): Promise<CreatedClaim> {
  interface ClaimPayload {
    [key: string]: string;
  }

  const payload: ClaimPayload = {};

  if (message !== undefined && message !== '') {
    payload['message'] = message;
  }

  try {
    const response = await axios.post(`/items/${itemId}/claims`, payload);
    return response.data.data;
  } catch (error) {
    throw toError(error);
  }
}

type ItemClaimParams = {
  itemId: string;
  status?: string;
};

export async function getItemClaims({
  itemId,
  status,
}: ItemClaimParams): Promise<ItemClaim[]> {
  interface GetItemClaimsPayload {
    params: {
      [key: string]: string;
    };
  }

  let payload: Partial<GetItemClaimsPayload> = {};

  if (status) {
    payload = { params: { status } };
  }

  try {
    const response = await axios.get(`/items/${itemId}/claims`, payload);
    return response.data.data;
  } catch (error) {
    throw toError(error);
  }
}

type UpdateClaimParams = {
  claimId: string;
  status: string;
};

export const updateClaim = async ({
  claimId,
  status,
}: UpdateClaimParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/claims/${claimId}`, { status });
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

type PatchClaimParams = {
  claimId: string;
};

export const cancelClaim = async ({
  claimId,
}: PatchClaimParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/claims/${claimId}/cancel`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const updateClaimNoShow = async ({
  claimId,
}: PatchClaimParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/claims/${claimId}/no-show`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

type PickedUpParams = {
  itemId: string;
};

export const updateClaimPickedUp = async ({
  itemId,
}: PickedUpParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/items/${itemId}/picked-up`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

type ItemIdParams = {
  itemId: string;
};

export const withdrawItem = async ({
  itemId,
}: ItemIdParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/items/${itemId}/withdraw`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const restoreItem = async ({
  itemId,
}: ItemIdParams): Promise<PatchedClaim> => {
  try {
    const resp = await axios.patch(`/items/${itemId}/restore`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

// end Claim

// Profile

export const getMyItems = async (): Promise<Item[]> => {
  try {
    const resp = await axios.get('/profile/items');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const getMyClaims = async (status?: string): Promise<Claim[]> => {
  try {
    const resp = await axios.get('/profile/claims', { params: { status } });
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const getMyRequests = async (): Promise<ItemClaim[]> => {
  try {
    const resp = await axios.get('/profile/requests');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

// A one-minute key for the websocket, for when the socket lives on another site than the page
export const getSocketToken = async (): Promise<string> => {
  try {
    const resp = await axios.get('/users/socket-token');
    return resp.data.data.token;
  } catch (error) {
    throw toError(error);
  }
};

export const getMyStats = async (): Promise<ProfileStats> => {
  try {
    const resp = await axios.get('/profile/stats');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

// end Profile

// Messages

export const sendMessage = async ({
  claimId,
  body,
}: {
  claimId: string;
  body: string;
}): Promise<Message> => {
  try {
    const resp = await axios.post(`/claims/${claimId}/messages`, { body });
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

type GetMessageParams = {
  claimId: string;
};

export const getMessages = async ({
  claimId,
}: GetMessageParams): Promise<Message[]> => {
  try {
    const resp = await axios.get(`/claims/${claimId}/messages`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const getUnreadCounts = async (): Promise<Record<string, number>> => {
  try {
    const resp = await axios.get('/claims/unread-counts');
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

export const readMessage = async ({
  claimId,
}: GetMessageParams): Promise<ReadMessage> => {
  try {
    const resp = await axios.patch(`/claims/${claimId}/messages/read`);
    return resp.data.data;
  } catch (error) {
    throw toError(error);
  }
};

// end Messages

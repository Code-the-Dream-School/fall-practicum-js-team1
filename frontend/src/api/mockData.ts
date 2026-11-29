import mockData from './mockData.json' with { type: 'json' };
import type {
  ItemUpdate,
  Message as MessageResponse,
  UpdateAddress,
} from '../types';

export const MOCK_PASSWORD = 'Password123';
const CSRF_TOKEN = 'mock-csrf-token';
const DEFAULT_LIMIT = 12;
const SESSION_KEY = 'mockUserId';

export type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
};

type Photo = {
  id: string;
  url: string;
  altText: string;
  position: number;
};

type Address = {
  id: string;
  userId: string;
  nickname: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
};

type Item = {
  id: string;
  ownerId: string;
  category: string;
  title: string;
  description: string;
  condition: string;
  status: string;
  childAgeMinMonths: number | null;
  childAgeMaxMonths: number | null;
  addressId: string;
  instructions: string;
  availability: string;
  createdAt: string;
  reservedAt: string | null;
  pickedUpAt: string | null;
  photos: Photo[];
};

type Claim = {
  id: string;
  itemId: string;
  claimerId: string;
  status: string;
  message: string;
  createdAt: string;
  decidedAt: string | null;
  pickedUpAt: string | null;
};

export type ItemFilters = {
  q?: string;
  category?: string;
  condition?: string;
  city?: string;
  ageMin?: number;
  ageMax?: number;
  page?: number;
  limit?: number;
};

export type NewItem = {
  title: string;
  description: string;
  category: string;
  condition: string;
  childAgeMinMonths?: number;
  childAgeMaxMonths?: number;
  addressId: string;
  instructions?: string;
  availability?: string;
  photos: { url: string; altText?: string }[];
};

export type NewAddress = {
  nickname?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
};

const users: User[] = [...mockData.users];
const addresses: Address[] = [...mockData.addresses];
const items: Item[] = [...mockData.items];
const claims: Claim[] = [...mockData.claims];
const messages: MessageResponse[] = [...mockData.messages];

export const getSignedInUser = (): User | undefined => {
  const id = sessionStorage.getItem(SESSION_KEY);
  return users.find((user) => user.id === id);
};

export const signIn = (user: User) => {
  sessionStorage.setItem(SESSION_KEY, user.id);
};

export const signOut = () => {
  sessionStorage.removeItem(SESSION_KEY);
};

export const findUserByEmail = (email: string): User | undefined => {
  return users.find((user) => user.email.toLowerCase() === email.toLowerCase());
};

export const addUser = (name: string, email: string): User => {
  const user: User = {
    id: crypto.randomUUID(),
    name,
    email,
    role: 'user',
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  return user;
};

export const getAuthData = (user: User) => {
  return { user, csrfToken: CSRF_TOKEN };
};

export const getCategories = () => {
  return mockData.categories.map((category) => ({
    id: category.id,
    key: category.key,
    name: category.name,
  }));
};

const getAddressOfItem = (item: Item): Address => {
  const address = addresses.find((a) => a.id === item.addressId);
  if (!address) {
    throw new Error('No address for item ' + item.id);
  }
  return address;
};

const getCategoryOfItem = (item: Item) => {
  const category = mockData.categories.find((c) => c.key === item.category);
  return { key: item.category, name: category ? category.name : item.category };
};

const getCoverPhoto = (item: Item) => {
  const firstPhoto = item.photos[0];
  if (!firstPhoto) {
    return null;
  }
  return { url: firstPhoto.url, altText: firstPhoto.altText };
};

const makeShortItem = (item: Item) => {
  const address = getAddressOfItem(item);
  return {
    id: item.id,
    title: item.title,
    condition: item.condition,
    childAgeMinMonths: item.childAgeMinMonths,
    childAgeMaxMonths: item.childAgeMaxMonths,
    city: address.city,
    state: address.state,
    status: item.status,
    category: getCategoryOfItem(item),
    coverPhoto: getCoverPhoto(item),
  };
};

const getOwnerOfItem = (item: Item) => {
  const owner = users.find((user) => user.id === item.ownerId);
  return { id: item.ownerId, name: owner ? owner.name : '' };
};

const makeFullItem = (item: Item) => {
  const address = getAddressOfItem(item);
  return {
    ...makeShortItem(item),
    description: item.description,
    owner: getOwnerOfItem(item),
    postalCode: address.postalCode,
    photos: item.photos,
    createdAt: item.createdAt,
  };
};

const itemMatches = (item: Item, filters: ItemFilters): boolean => {
  if (item.status === 'withdrawn') {
    return false;
  }

  const search = (filters.q || '').toLowerCase();
  const inTitle = item.title.toLowerCase().includes(search);
  const inDescription = item.description.toLowerCase().includes(search);
  if (search && !inTitle && !inDescription) {
    return false;
  }

  if (filters.category && item.category !== filters.category) {
    return false;
  }

  if (filters.condition && item.condition !== filters.condition) {
    return false;
  }

  const city = getAddressOfItem(item).city.toLowerCase();
  if (filters.city && !city.startsWith(filters.city.trim().toLowerCase())) {
    return false;
  }

  const itemMin = item.childAgeMinMonths ?? 0;
  const itemMax = item.childAgeMaxMonths ?? Infinity;
  const wantedMin = filters.ageMin ?? 0;
  const wantedMax = filters.ageMax ?? Infinity;
  return !(itemMin > wantedMax || itemMax < wantedMin);
};

export const getItems = (filters: ItemFilters = {}) => {
  const page = Number(filters.page) || 1;
  const limit = Number(filters.limit) || DEFAULT_LIMIT;

  const matches = items
    .filter((item) => itemMatches(item, filters))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const start = (page - 1) * limit;
  const pages = Math.ceil(matches.length / limit);

  return {
    items: matches.slice(start, start + limit).map(makeShortItem),
    pagination: {
      page,
      limit,
      total: matches.length,
      pages,
      hasNext: page < pages,
      hasPrev: page > 1,
    },
  };
};

// a withdrawn item is hidden from everyone but its owner
export const findItem = (id: string, viewer?: User) => {
  const item = items.find((i) => i.id === id);
  if (!item || (item.status === 'withdrawn' && item.ownerId !== viewer?.id)) {
    return undefined;
  }
  return makeFullItem(item);
};

export const addItem = (user: User, body: NewItem) => {
  const photos: Photo[] = body.photos.map((photo, index) => ({
    id: crypto.randomUUID(),
    url: photo.url,
    altText: photo.altText || '',
    position: index,
  }));

  const item: Item = {
    id: crypto.randomUUID(),
    ownerId: user.id,
    category: body.category,
    title: body.title,
    description: body.description,
    condition: body.condition,
    status: 'available',
    childAgeMinMonths: body.childAgeMinMonths ?? null,
    childAgeMaxMonths: body.childAgeMaxMonths ?? null,
    addressId: body.addressId,
    instructions: body.instructions || '',
    availability: body.availability || '',
    createdAt: new Date().toISOString(),
    reservedAt: null,
    pickedUpAt: null,
    photos,
  };
  items.push(item);
  return makeFullItem(item);
};

export const updateItem = (user: User, itemId: string, body: ItemUpdate) => {
  const item = items.find((i) => i.id === itemId);
  if (!item) {
    throw new MockApiError('Item not found', 404);
  }
  if (item.ownerId !== user.id) {
    throw new MockApiError('Only the owner can edit this item', 403);
  }

  const photos: Photo[] = body.photos.map((photo, index) => {
    if ('id' in photo) {
      const existing = item.photos.find((p) => p.id === photo.id);
      if (!existing) {
        throw new MockApiError('Photo not found on this item', 400);
      }
      return { ...existing, position: index };
    }

    return {
      id: crypto.randomUUID(),
      url: photo.url,
      altText: photo.altText || '',
      position: index,
    };
  });

  item.title = body.title;
  item.description = body.description;
  item.category = body.category;
  item.condition = body.condition;
  item.childAgeMinMonths = body.childAgeMinMonths;
  item.childAgeMaxMonths = body.childAgeMaxMonths;
  item.photos = photos;

  if (body.addressId) {
    const address = addresses.find(
      (a) => a.id === body.addressId && a.userId === user.id,
    );
    if (!address) {
      throw new MockApiError('Address not found', 404);
    }
    item.addressId = address.id;
  }

  return makeFullItem(item);
};

const makeAddress = (address: Address) => {
  return {
    id: address.id,
    nickname: address.nickname,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    isDefault: address.isDefault,
  };
};

export const getAddresses = (user: User) => {
  return addresses
    .filter((address) => address.userId === user.id)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
    .map(makeAddress);
};

export const addAddress = (user: User, body: NewAddress) => {
  const hasAddress = addresses.some((a) => a.userId === user.id);

  const address: Address = {
    id: crypto.randomUUID(),
    userId: user.id,
    nickname: body.nickname || '',
    line1: body.line1,
    line2: body.line2 || null,
    city: body.city,
    state: body.state,
    postalCode: body.postalCode,
    country: 'US',
    isDefault: !hasAddress,
  };
  addresses.push(address);
  return makeAddress(address);
};

const findAddressForUser = (user: User, addressId: string): Address => {
  const address = addresses.find(
    (a) => a.id === addressId && a.userId === user.id,
  );
  if (!address) {
    throw new MockApiError('Address not found', 404);
  }
  return address;
};

export const updateAddress = (
  user: User,
  addressId: string,
  body: UpdateAddress,
) => {
  const address = findAddressForUser(user, addressId);

  address.nickname = body.nickname ?? address.nickname;
  address.line1 = body.line1 ?? address.line1;
  if (body.line2 !== undefined) {
    address.line2 = body.line2 || null;
  }
  address.city = body.city ?? address.city;
  address.state = body.state ?? address.state;
  address.postalCode = body.postalCode ?? address.postalCode;

  if (body.isDefault) {
    const myAddresses = addresses.filter((a) => a.userId === user.id);
    myAddresses.forEach((a) => {
      a.isDefault = a.id === address.id;
    });
  }

  return makeAddress(address);
};

export const deleteAddress = (user: User, addressId: string) => {
  const address = findAddressForUser(user, addressId);

  if (items.some((item) => item.addressId === address.id)) {
    throw new MockApiError(
      'This address is used by one of your items. Remove the item first.',
      409,
    );
  }

  addresses.splice(addresses.indexOf(address), 1);

  // If the default was deleted, make the next address the default
  const myAddresses = addresses.filter((a) => a.userId === user.id);
  if (address.isDefault && myAddresses[0]) {
    myAddresses[0].isDefault = true;
  }
};

export const CLOUDINARY_UPLOAD_URL =
  'https://api.cloudinary.com/v1_1/mock-cloud/image/upload';

export const getUploadSignature = () => {
  return {
    cloudName: 'mock-cloud',
    apiKey: 'mock-api-key',
    timestamp: Math.floor(Date.now() / 1000),
    folder: 'hand-me-down/items',
    allowedFormats: 'jpg,png,webp',
    signature: 'mock-signature',
  };
};

export const getFakeUploadResult = () => {
  const id = crypto.randomUUID();
  return {
    secure_url: 'https://picsum.photos/seed/' + id + '/800/600',
    public_id: 'hand-me-down/items/' + id,
  };
};

export const getMyItems = (user: User) => {
  return items
    .filter((item) => item.ownerId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(makeShortItem);
};

export const getMyClaims = (user: User, status?: string) => {
  return claims
    .filter((claim) => claim.claimerId === user.id)
    .filter((claim) => !status || claim.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((claim) => {
      const item = items.find((i) => i.id === claim.itemId);
      if (!item) {
        throw new Error('No item for claim ' + claim.id);
      }
      const address = getAddressOfItem(item);

      let pickup = null;
      if (claim.status === 'approved') {
        pickup = {
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          instructions: item.instructions,
          availability: item.availability,
        };
      }

      return {
        id: claim.id,
        status: claim.status,
        createdAt: claim.createdAt,
        item: {
          id: item.id,
          title: item.title,
          status: item.status,
          owner: getOwnerOfItem(item),
          coverPhoto: getCoverPhoto(item),
        },
        pickup,
      };
    });
};

const countClaims = (list: Claim[], status: string): number => {
  return list.filter((claim) => claim.status === status).length;
};

export const getMyStats = (user: User) => {
  const myItems = items.filter((item) => item.ownerId === user.id);
  const claimsOnMyItems = claims.filter((claim) =>
    myItems.some((item) => item.id === claim.itemId),
  );
  const myClaims = claims.filter((claim) => claim.claimerId === user.id);

  return {
    donations: {
      posted: myItems.filter((item) => item.status !== 'withdrawn').length,
      waitingForYou: countClaims(claimsOnMyItems, 'pending'),
      approved: myItems.filter((item) => item.status === 'reserved').length,
      pickedUp: myItems.filter((item) => item.status === 'picked_up').length,
    },
    claims: {
      requested: myClaims.length,
      waitingForOwner: countClaims(myClaims, 'pending'),
      approved: countClaims(myClaims, 'approved'),
      pickedUp: countClaims(myClaims, 'picked_up'),
    },
  };
};

const CLAIMABLE_ITEM_STATUSES = ['available', 'reserved'];

const isUnavailable = (item: Item | undefined): boolean => {
  return !item || !CLAIMABLE_ITEM_STATUSES.includes(item.status);
};

export const createClaim = (user: User, itemId: string, message = '') => {
  const item = items.find((i) => i.id === itemId);

  if (!item || isUnavailable(item)) {
    throw new Error('This item is no longer available');
  }

  if (item.ownerId === user.id) {
    throw new Error('You cannot request your own item');
  }

  const alreadyRequested = claims.some(
    (claim) =>
      claim.itemId === itemId &&
      claim.claimerId === user.id &&
      (claim.status === 'pending' || claim.status === 'approved'),
  );

  if (alreadyRequested) {
    throw new Error('You already requested this item');
  }

  if (message.length > 500) {
    throw new Error('Message cannot exceed 500 characters');
  }

  const claim: Claim = {
    id: crypto.randomUUID(),
    itemId,
    claimerId: user.id,
    status: 'pending',
    message,
    createdAt: new Date().toISOString(),
    decidedAt: null,
    pickedUpAt: null,
  };

  claims.push(claim);

  return {
    id: claim.id,
    itemId: claim.itemId,
    status: claim.status,
  };
};

export const getMyRequests = (user: User) => {
  const myItemIds = items
    .filter((item) => item.ownerId === user.id)
    .map((item) => item.id);
  return myItemIds.flatMap((itemId) => getItemClaims(itemId));
};

export const getUnreadCounts = (user: User) => {
  const counts: Record<string, number> = {};
  messages.forEach((message) => {
    const claim = claims.find((c) => c.id === message.claimId);
    const item = items.find((i) => i.id === claim?.itemId);
    const isMine = claim?.claimerId === user.id || item?.ownerId === user.id;
    if (isMine && message.senderId !== user.id && message.readAt === null) {
      counts[message.claimId] = (counts[message.claimId] ?? 0) + 1;
    }
  });
  return counts;
};

export const getItemClaims = (itemId: string) => {
  return claims
    .filter((claim) => claim.itemId === itemId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((claim) => {
      const claimer = users.find((user) => user.id === claim.claimerId);
      return {
        id: claim.id,
        itemId: claim.itemId,
        status: claim.status,
        message: claim.message,
        claimer: { id: claim.claimerId, name: claimer ? claimer.name : '' },
        createdAt: claim.createdAt,
      };
    });
};

export const decideClaim = (
  claimId: string,
  status: 'approved' | 'declined',
) => {
  const claim = claims.find((c) => c.id === claimId);
  if (!claim || claim.status !== 'pending') {
    throw new Error('Only a pending request can be answered');
  }

  const item = items.find((i) => i.id === claim.itemId);
  if (!item) {
    throw new Error('No item for claim ' + claim.id);
  }

  if (status === 'approved') {
    const hasApproved = claims.some(
      (c) => c.itemId === item.id && c.status === 'approved',
    );
    if (hasApproved) {
      throw new Error('This item already has an approved request');
    }
    item.status = 'reserved';
    item.reservedAt = new Date().toISOString();
  }

  claim.status = status;
  claim.decidedAt = new Date().toISOString();
  return { id: claim.id, status: claim.status };
};

export const cancelClaim = (claimId: string) => {
  const claim = claims.find((c) => c.id === claimId);
  if (!claim || (claim.status !== 'pending' && claim.status !== 'approved')) {
    throw new Error('Only a pending or approved request can be cancelled');
  }

  if (claim.status === 'approved') {
    const item = items.find((i) => i.id === claim.itemId);
    if (item) {
      item.status = 'available';
      item.reservedAt = null;
    }
  }

  claim.status = 'cancelled';
  return { id: claim.id, status: claim.status };
};

export const markPickedUp = (itemId: string) => {
  const item = items.find((i) => i.id === itemId);
  if (!item || item.status !== 'reserved') {
    throw new Error('Only a reserved item can be marked as picked up');
  }

  const now = new Date().toISOString();
  claims
    .filter((claim) => claim.itemId === itemId)
    .forEach((claim) => {
      if (claim.status === 'approved') {
        claim.status = 'picked_up';
        claim.pickedUpAt = now;
      } else if (claim.status === 'pending') {
        claim.status = 'declined';
        claim.decidedAt = now;
      }
    });

  item.status = 'picked_up';
  item.pickedUpAt = now;
  return { id: item.id, status: item.status };
};

export const markNoShow = (claimId: string) => {
  const claim = claims.find((c) => c.id === claimId);
  if (!claim || claim.status !== 'approved') {
    throw new Error('Only an approved request can be marked as a no-show');
  }

  const item = items.find((i) => i.id === claim.itemId);
  if (item) {
    item.status = 'available';
    item.reservedAt = null;
  }

  claim.status = 'no_show';
  return { id: claim.id, status: claim.status };
};

export const restoreItem = (itemId: string) => {
  const item = items.find((i) => i.id === itemId);
  if (!item || item.status !== 'withdrawn') {
    throw new Error('Only a withdrawn item can be restored');
  }

  item.status = 'available';
  return { id: item.id, status: item.status };
};

export const withdrawItem = (itemId: string) => {
  const item = items.find((i) => i.id === itemId);
  if (!item || (item.status !== 'available' && item.status !== 'reserved')) {
    throw new Error('Only an available or reserved item can be withdrawn');
  }

  const now = new Date().toISOString();
  claims
    .filter((claim) => claim.itemId === itemId)
    .forEach((claim) => {
      if (claim.status === 'pending') {
        claim.status = 'declined';
        claim.decidedAt = now;
      } else if (claim.status === 'approved') {
        claim.status = 'cancelled';
      }
    });

  item.status = 'withdrawn';
  item.reservedAt = null;
  return { id: item.id, status: item.status };
};

const MESSAGE_MAX_LENGTH = 2000;

export class MockApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const findClaimForUser = (user: User, claimId: string): Claim => {
  const claim = claims.find((c) => c.id === claimId);
  if (!claim) {
    throw new MockApiError('Claim not found', 404);
  }
  const item = items.find((i) => i.id === claim.itemId);
  if (claim.claimerId !== user.id && item?.ownerId !== user.id) {
    throw new MockApiError('You are not part of this claim', 403);
  }
  return claim;
};

export const getClaimMessages = (user: User, claimId: string) => {
  findClaimForUser(user, claimId);
  return messages
    .filter((message) => message.claimId === claimId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

export const addClaimMessage = (
  user: User,
  claimId: string,
  rawBody: unknown,
) => {
  const claim = findClaimForUser(user, claimId);
  const body = typeof rawBody === 'string' ? rawBody.trim() : '';
  if (body.length < 1 || body.length > MESSAGE_MAX_LENGTH) {
    throw new MockApiError(
      'A message must be 1 to ' + MESSAGE_MAX_LENGTH + ' characters',
      400,
    );
  }
  if (claim.status !== 'pending' && claim.status !== 'approved') {
    throw new MockApiError('This conversation is closed', 409);
  }
  const message: MessageResponse = {
    id: crypto.randomUUID(),
    claimId,
    senderId: user.id,
    body,
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  messages.push(message);
  return message;
};

export const markClaimMessagesRead = (user: User, claimId: string) => {
  findClaimForUser(user, claimId);
  let updatedCount = 0;
  for (const message of messages) {
    if (
      message.claimId === claimId &&
      message.senderId !== user.id &&
      message.readAt === null
    ) {
      message.readAt = new Date().toISOString();
      updatedCount += 1;
    }
  }
  return { updatedCount };
};

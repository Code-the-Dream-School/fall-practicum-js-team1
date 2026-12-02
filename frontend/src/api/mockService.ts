// Answers the api calls with the fake data from mockData.ts while we are in mock mode.
import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import AxiosMockAdapter from 'axios-mock-adapter';
import {
  CLOUDINARY_UPLOAD_URL,
  MOCK_PASSWORD,
  MockApiError,
  addAddress,
  addClaimMessage,
  addItem,
  addUser,
  cancelClaim,
  decideClaim,
  findItem,
  findUserByEmail,
  getAddresses,
  getAuthData,
  getCategories,
  getClaimMessages,
  getFakeUploadResult,
  getItemClaims,
  getItems,
  getMyClaims,
  getMyItems,
  getMyRequests,
  getMyStats,
  getSignedInUser,
  getUnreadCounts,
  getUploadSignature,
  markClaimMessagesRead,
  markNoShow,
  markPickedUp,
  restoreItem,
  signIn,
  signOut,
  updateItem,
  withdrawItem,
  createClaim,
  deleteAddress,
  updateAddress,
} from './mockData';
import type { User } from './mockData';

const MOCK_DELAY_MS = 300;
const OK = 200;
const CREATED = 201;
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;
const CONFLICT = 409;

const success = (data: unknown) => {
  return { success: true, data };
};

const failure = (message: string) => {
  return { success: false, message };
};

// runs the handler for the signed in user, and answers 401 if nobody is signed in
const forSignedInUser = (
  handler: (user: User, config: AxiosRequestConfig) => [number, unknown],
) => {
  return (config: AxiosRequestConfig): [number, unknown] => {
    const user = getSignedInUser();
    if (!user) {
      return [UNAUTHORIZED, failure('Not signed in')];
    }
    return handler(user, config);
  };
};

// runs a claim action, and answers 409 with the message when the rules do not allow it
const answerAction = (run: () => unknown): [number, unknown] => {
  try {
    return [OK, success(run())];
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Request failed';
    return [CONFLICT, failure(message)];
  }
};

// runs a message action, and answers with the status of the error (400, 403, 404 or 409)
const answerMessage = (
  run: () => unknown,
  okStatus = OK,
): [number, unknown] => {
  try {
    return [okStatus, success(run())];
  } catch (error) {
    if (error instanceof MockApiError) {
      return [error.status, failure(error.message)];
    }
    throw error;
  }
};

export const setupMock = (axiosInstance: AxiosInstance) => {
  // the delay is so we can see the loading states
  const mock = new AxiosMockAdapter(axiosInstance, {
    delayResponse: MOCK_DELAY_MS,
  });

  // sign in and out

  mock.onPost('/users/register').reply((config) => {
    const body = JSON.parse(config.data);

    if (findUserByEmail(body.email)) {
      return [CONFLICT, failure('That email is already registered')];
    }

    const user = addUser(body.name, body.email);
    signIn(user);
    return [CREATED, success(getAuthData(user))];
  });

  mock.onPost('/users/logon').reply((config) => {
    const body = JSON.parse(config.data);
    const user = findUserByEmail(body.email);

    if (!user || body.password !== MOCK_PASSWORD) {
      return [UNAUTHORIZED, failure('Incorrect email or password')];
    }

    signIn(user);
    return [OK, success(getAuthData(user))];
  });

  mock.onPost('/users/logoff').reply(() => {
    signOut();
    return [OK, success({ message: 'Logged out successfully' })];
  });

  mock.onGet('/users/me').reply(
    forSignedInUser((user) => {
      return [OK, success(getAuthData(user))];
    }),
  );

  // home page and item details

  mock.onGet('/categories').reply(() => {
    return [OK, success(getCategories())];
  });

  mock.onGet('/items').reply((config) => {
    return [OK, success(getItems(config.params))];
  });

  // post an item

  mock.onGet('/addresses').reply(
    forSignedInUser((user) => {
      return [OK, success(getAddresses(user))];
    }),
  );

  mock.onPost('/addresses').reply(
    forSignedInUser((user, config) => {
      const body = JSON.parse(config.data);
      return [CREATED, success(addAddress(user, body))];
    }),
  );

  mock.onPatch(/\/addresses\/[^/]+$/).reply(
    forSignedInUser((user, config) => {
      const addressId = config.url?.split('/').pop() ?? '';
      const body = JSON.parse(config.data);
      return answerMessage(() =>
        updateAddress(user, decodeURIComponent(addressId), body),
      );
    }),
  );

  mock.onDelete(/\/addresses\/[^/]+$/).reply(
    forSignedInUser((user, config) => {
      const addressId = config.url?.split('/').pop() ?? '';
      return answerMessage(() => {
        deleteAddress(user, decodeURIComponent(addressId));
        return { message: 'Address deleted' };
      });
    }),
  );

  mock.onPost('/uploads/signature').reply(
    forSignedInUser(() => {
      return [OK, success(getUploadSignature())];
    }),
  );

  // the photo upload goes to cloudinary, not to our api
  mock.onPost(CLOUDINARY_UPLOAD_URL).reply(() => {
    return [OK, getFakeUploadResult()];
  });

  mock.onPost('/items').reply(
    forSignedInUser((user, config) => {
      const body = JSON.parse(config.data);
      return [CREATED, success(addItem(user, body))];
    }),
  );

  // profile

  mock.onGet('/profile/items').reply(
    forSignedInUser((user) => {
      return [OK, success(getMyItems(user))];
    }),
  );

  mock.onGet('/profile/claims').reply(
    forSignedInUser((user, config) => {
      return [OK, success(getMyClaims(user, config.params?.status))];
    }),
  );

  mock.onGet('/profile/requests').reply(
    forSignedInUser((user) => {
      return [OK, success(getMyRequests(user))];
    }),
  );

  mock.onGet('/profile/stats').reply(
    forSignedInUser((user) => {
      return [OK, success(getMyStats(user))];
    }),
  );

  // claims

  mock.onPost(/\/items\/[^/]+\/claims$/).reply(
    forSignedInUser((user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';

      const body = JSON.parse(config.data || '{}') as {
        message?: string;
      };

      try {
        const claim = createClaim(user, itemId, body.message ?? '');

        return [CREATED, success(claim)];
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Request failed';

        return [CONFLICT, failure(message)];
      }
    }),
  );

  mock.onGet(/\/items\/[^/]+\/claims$/).reply(
    forSignedInUser((_user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';
      return [OK, success(getItemClaims(itemId))];
    }),
  );

  mock.onPatch(/\/claims\/[^/]+\/cancel$/).reply(
    forSignedInUser((_user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      return answerAction(() => cancelClaim(claimId));
    }),
  );

  mock.onPatch(/\/claims\/[^/]+\/no-show$/).reply(
    forSignedInUser((_user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      return answerAction(() => markNoShow(claimId));
    }),
  );

  mock.onPatch(/\/claims\/[^/]+$/).reply(
    forSignedInUser((_user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      const body = JSON.parse(config.data);
      return answerAction(() => decideClaim(claimId, body.status));
    }),
  );

  mock.onPatch(/\/items\/[^/]+$/).reply(
    forSignedInUser((user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';
      const body = JSON.parse(config.data);
      return answerMessage(() => updateItem(user, itemId, body));
    }),
  );

  mock.onPatch(/\/items\/[^/]+\/picked-up$/).reply(
    forSignedInUser((_user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';
      return answerAction(() => markPickedUp(itemId));
    }),
  );

  mock.onPatch(/\/items\/[^/]+\/withdraw$/).reply(
    forSignedInUser((_user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';
      return answerAction(() => withdrawItem(itemId));
    }),
  );

  mock.onPatch(/\/items\/[^/]+\/restore$/).reply(
    forSignedInUser((_user, config) => {
      const itemId = (config.url || '').split('/')[2] ?? '';
      return answerAction(() => restoreItem(itemId));
    }),
  );

  // messages

  mock.onGet('/claims/unread-counts').reply(
    forSignedInUser((user) => {
      return [OK, success(getUnreadCounts(user))];
    }),
  );

  mock.onGet(/\/claims\/[^/]+\/messages$/).reply(
    forSignedInUser((user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      return answerMessage(() => getClaimMessages(user, claimId));
    }),
  );

  mock.onPost(/\/claims\/[^/]+\/messages$/).reply(
    forSignedInUser((user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      const body = JSON.parse(config.data);
      return answerMessage(
        () => addClaimMessage(user, claimId, body.body),
        CREATED,
      );
    }),
  );

  mock.onPatch(/\/claims\/[^/]+\/messages\/read$/).reply(
    forSignedInUser((user, config) => {
      const claimId = (config.url || '').split('/')[2] ?? '';
      return answerMessage(() => markClaimMessagesRead(user, claimId));
    }),
  );

  // one item

  mock.onGet().reply((config) => {
    const url = config.url || '';

    if (!url.startsWith('/items/')) {
      return [NOT_FOUND, failure('No mock for GET ' + url)];
    }

    const item = findItem(
      url.replace('/items/', ''),
      getSignedInUser() ?? undefined,
    );
    if (!item) {
      return [NOT_FOUND, failure('Item not found')];
    }
    return [OK, success(item)];
  });
};

# Hand Me Down API Documentation

This document describes every API endpoint of the Hand Me Down application. The backend and the frontend both build from it, so update this file first whenever an endpoint changes.

## Conventions

These rules apply to every endpoint, so they are written once here and not repeated below.

**Paths and format:** every path starts with `/api`, and requests and responses use JSON.

**Access levels:** Public means anyone. Signed in means a logged-in user. Item owner means the signed-in user who posted the item. Claimer means the signed-in user who made the claim.

**Response format**

Success:

```json
{ "success": true, "data": { "id": "550e8400-e29b-41d4-a716-446655440000" } }
```

Error:

```json
{ "success": false, "message": "Item not found" }
```

Everything the frontend needs is inside `data`. Nothing else sits next to it.

**Error codes**

| Code | Meaning                                                                      | Written on each endpoint?                                                              |
| ---- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 400  | Invalid input                                                                | Yes                                                                                    |
| 401  | Not signed in                                                                | No, it applies to every endpoint that needs a signed-in user                           |
| 403  | Signed in but not allowed. Also used when the CSRF token is missing or wrong | Only the "not allowed" case. The CSRF case applies to every endpoint that changes data |
| 404  | Not found                                                                    | Yes                                                                                    |
| 409  | Conflicts with the current state (for example, the item is already reserved) | Yes                                                                                    |
| 429  | Too many requests                                                            | Yes                                                                                    |
| 500  | Server error                                                                 | No, it applies to every endpoint                                                       |

To keep each endpoint short, the sections after this one only list the errors marked "Yes" in the last column.

**Rate limits (production only):** every route allows 1000 requests per 15 minutes from one address. Register and log in allow only 20 per 15 minutes. Photo upload signatures have their own limit (see Get Upload Signature). A request over the limit gets a 429. The limits are switched off outside production.

**Passwords and sessions:** passwords are stored hashed with bcrypt. A user whose account is deactivated is treated as signed out.

**IDs:** all ids are UUID strings, for example `550e8400-e29b-41d4-a716-446655440000`.

**Values** (they must match the database)

- Item condition: `new`, `like_new`, `good`, `used`
- Item status: `available`, `reserved`, `picked_up`, `withdrawn`
- Claim status: `pending`, `approved`, `declined`, `cancelled`, `no_show`, `picked_up`
- Ages are in months.

**Signing in and CSRF**

- Register and log in set a JWT in an httpOnly cookie (`SameSite=Strict`, `secure` in production, expires in 1 day). The browser sends it automatically on every request.
- Register, log in and `GET /api/users/me` return a `csrfToken` inside `data`. The frontend keeps it and sends it in the `X-CSRF-TOKEN` header on every POST, PATCH, PUT and DELETE request. If it is missing or does not match, the API returns 403.
- Register and log in are the only requests that change data without this header, because the token does not exist yet.
- Endpoints marked "CSRF header required" below follow this rule.

**Private pickup address:** the street address, pickup instructions and availability are never in a public response (the item list or the item details). A claimer receives them only inside their own claim in `GET /api/profile/claims`, and only while that claim is `approved`. Once the item is picked up, the address is no longer shared.

### Authentication Endpoints

#### Register User

`POST /api/users/register` | Access: Public

**Request body**

| Field          | Type   | Rules                                                                                   |
| -------------- | ------ | --------------------------------------------------------------------------------------- |
| name           | string | Required, 2 to 50 characters                                                            |
| email          | string | Required, valid email address (saved in lowercase)                                      |
| password       | string | Required, at least 8 characters, with 1 lowercase letter, 1 capital letter and 1 number |
| recaptchaToken | string | The token from the reCAPTCHA v2 box. Required when `RECAPTCHA_SECRET` is set            |

**Example request**

```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "password": "Password123"
}
```

**Success response (201 Created)**

The user is signed in right away. The password is never returned.

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Jane Smith",
      "email": "jane@example.com",
      "role": "user"
    },
    "csrfToken": "example-csrf-token"
  }
}
```

**Errors**

| Code | Meaning                                                              |
| ---- | -------------------------------------------------------------------- |
| 400  | Invalid name, email or password, or the reCAPTCHA box was not ticked |
| 409  | That email is already registered                                     |
| 503  | Google could not be reached to check the box                         |

#### Log In User

`POST /api/users/logon` | Access: Public

**Request body**

| Field    | Type   | Rules                         |
| -------- | ------ | ----------------------------- |
| email    | string | Required, valid email address |
| password | string | Required                      |

**Example request**

```json
{
  "email": "jane@example.com",
  "password": "Password123"
}
```

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Jane Smith",
      "email": "jane@example.com",
      "role": "user"
    },
    "csrfToken": "example-csrf-token"
  }
}
```

**Errors**

| Code | Meaning                                                                                  |
| ---- | ---------------------------------------------------------------------------------------- |
| 400  | Missing or invalid input                                                                 |
| 401  | Incorrect email or password (the same message for a wrong password and an unknown email) |

#### Log Out User

`POST /api/users/logoff` | Access: Signed in, CSRF header required

Clears the login cookie. This response has `message` next to `success` and no `data`.

**Success response (200 OK)**

```json
{
  "success": true,
  "message": "Logged out"
}
```

#### Get Current User

`GET /api/users/me` | Access: Signed in

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Jane Smith",
      "email": "jane@example.com",
      "role": "user"
    },
    "csrfToken": "example-csrf-token"
  }
}
```

### Categories Endpoints

#### Get Categories

`GET /api/categories` | Access: Public

Sorted by `sortOrder`. The `key` is the value used to filter items and to create an item. The `name` is the text shown to users.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "b7c1d3a2-5e4f-4a6b-9c8d-2e1f0a9b8c7d",
      "key": "strollers",
      "name": "Strollers"
    },
    {
      "id": "c8d9e0f1-a2b3-4c4d-8e5f-6a7b8c9d0e1f",
      "key": "clothing",
      "name": "Clothing"
    }
  ]
}
```

### Addresses Endpoints

#### Get Addresses

`GET /api/addresses` | Access: Signed in

Returns only the signed-in user's own addresses, with the default address first and the newest next. Each address is returned as it is saved, so it also has `userId`, `country`, `latitude`, `longitude`, `createdAt` and `updatedAt`.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "a3bb189e-8bf9-4888-9912-ace4e6543002",
      "nickname": "Home",
      "line1": "123 Main Street",
      "line2": "Apt 2",
      "city": "San Rafael",
      "state": "CA",
      "postalCode": "94901",
      "country": "US",
      "latitude": null,
      "longitude": null,
      "isDefault": true,
      "userId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "createdAt": "2026-10-20T15:04:05.000Z",
      "updatedAt": "2026-10-20T15:04:05.000Z"
    }
  ]
}
```

#### Create Address

`POST /api/addresses` | Access: Signed in, CSRF header required

The first address a user creates becomes their default. If `isDefault` is `true` on a new address, the old default is cleared. There is no `country` field to send. Every address is saved with the country `US`.

**Request body**

| Field      | Type    | Rules                        |
| ---------- | ------- | ---------------------------- |
| line1      | string  | Required                     |
| line2      | string  | Optional                     |
| city       | string  | Required                     |
| state      | string  | Required                     |
| postalCode | string  | Required                     |
| nickname   | string  | Optional, for example "Home" |
| isDefault  | boolean | Optional, default `false`    |

**Example request**

```json
{
  "nickname": "Home",
  "line1": "123 Main Street",
  "city": "San Rafael",
  "state": "CA",
  "postalCode": "94901",
  "isDefault": true
}
```

**Success response (201 Created)**

The new address, in the same shape as Get Addresses.

**Errors**

| Code | Meaning                           |
| ---- | --------------------------------- |
| 400  | Missing or invalid address fields |

### Items Endpoints

#### Get Items

`GET /api/items` | Access: Public

**Query parameters** (all optional)

| Parameter | Type   | Description                                                      |
| --------- | ------ | ---------------------------------------------------------------- |
| q         | string | Search text. Matches the title or the description, ignoring case |
| category  | string | Category key, for example `strollers` (exact match)              |
| condition | string | One of `new`, `like_new`, `good`, `used` (exact match)           |
| ageMin    | number | Minimum age in months                                            |
| ageMax    | number | Maximum age in months                                            |
| city      | string | City name, ignoring case                                         |
| page      | number | Page number, default 1                                           |
| limit     | number | Items per page, default 12, maximum 50                           |

An item matches the age filter when its age range overlaps `ageMin` to `ageMax`. An item with no minimum or no maximum counts as open on that side.

**Success response (200 OK)**

Newest first. Withdrawn items are never returned. Reserved and picked up items are returned with their status. Each item has no description, owner or address.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "title": "Baby Stroller",
        "condition": "good",
        "childAgeMinMonths": 0,
        "childAgeMaxMonths": 24,
        "city": "San Rafael",
        "state": "CA",
        "status": "available",
        "category": { "key": "strollers", "name": "Strollers" },
        "coverPhoto": {
          "url": "https://res.cloudinary.com/example/image/upload/hand-me-down/items/stroller.jpg",
          "altText": "Grey baby stroller"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 1,
      "pages": 1,
      "hasNext": false,
      "hasPrev": false
    }
  }
}
```

**Errors**

| Code | Meaning                  |
| ---- | ------------------------ |
| 400  | Invalid query parameters |

#### Get Item Details

`GET /api/items/:id` | Access: Public. A withdrawn item is only returned to its owner when signed in.

**Path parameters**

| Parameter | Type   | Description           |
| --------- | ------ | --------------------- |
| id        | string | ID (UUID) of the item |

**Success response (200 OK)**

Photos are ordered by `position`.

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "Baby Stroller",
    "description": "A gently used baby stroller.",
    "category": { "key": "strollers", "name": "Strollers" },
    "owner": {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Jane Smith"
    },
    "condition": "good",
    "childAgeMinMonths": 0,
    "childAgeMaxMonths": 24,
    "city": "San Rafael",
    "state": "CA",
    "postalCode": "94901",
    "status": "available",
    "photos": [
      {
        "id": "d4e5f6a7-b8c9-4d0e-a1b2-c3d4e5f6a7b8",
        "url": "https://res.cloudinary.com/example/image/upload/hand-me-down/items/stroller.jpg",
        "altText": "Grey baby stroller",
        "position": 0
      }
    ],
    "createdAt": "2026-10-20T15:04:05.000Z"
  }
}
```

**Errors**

| Code | Meaning                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------- |
| 404  | Item not found (not a valid id, no such item, or the item is withdrawn and you are not its owner) |

#### Create Item

`POST /api/items` | Access: Signed in, CSRF header required

The owner is always the signed-in user, never a value from the request body. The item's city, state and postal code are copied from the chosen address. The item, its photos and its pickup details are saved together, so a failure leaves nothing half saved.

**Request body**

| Field             | Type   | Rules                                                                                                                    |
| ----------------- | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| title             | string | Required, up to 80 characters                                                                                            |
| description       | string | Required, up to 1000 characters                                                                                          |
| category          | string | Required, the key of an existing category, for example `strollers`                                                       |
| condition         | string | Required, one of `new`, `like_new`, `good`, `used`                                                                       |
| childAgeMinMonths | number | Optional, whole number from 0 to 120, not greater than `childAgeMaxMonths`                                               |
| childAgeMaxMonths | number | Optional, whole number from 0 to 120                                                                                     |
| addressId         | string | Required, ID of one of the user's own addresses                                                                          |
| photos            | array  | Required, 1 to 6 objects of `url`, `publicId` and optional `altText`. Each `url` must start with our Cloudinary base URL |
| instructions      | string | Optional, up to 300 characters                                                                                           |
| availability      | string | Optional, up to 200 characters                                                                                           |

**Example request**

```json
{
  "title": "Baby Stroller",
  "description": "A gently used baby stroller.",
  "category": "strollers",
  "condition": "good",
  "childAgeMinMonths": 0,
  "childAgeMaxMonths": 24,
  "addressId": "a3bb189e-8bf9-4888-9912-ace4e6543002",
  "photos": [
    {
      "url": "https://res.cloudinary.com/example/image/upload/hand-me-down/items/stroller.jpg",
      "publicId": "hand-me-down/items/stroller",
      "altText": "Grey baby stroller"
    }
  ]
}
```

**Success response (201 Created)**

The new item with status `available`, in the same shape as Get Item Details. It does not include the street address.

**Errors**

| Code | Meaning                                                                                     |
| ---- | ------------------------------------------------------------------------------------------- |
| 400  | Missing or invalid item fields                                                              |
| 404  | Category or address not found (an address that belongs to another user counts as not found) |

#### Withdraw Item

`PATCH /api/items/:id/withdraw` | Access: Item owner, CSRF header required

The owner takes an item off the site. No request body.

**Path parameters**

| Parameter | Type   | Description           |
| --------- | ------ | --------------------- |
| id        | string | ID (UUID) of the item |

**What happens**

- The item must be `available` or `reserved`.
- In one transaction, the item becomes `withdrawn` (and its reserved time is cleared), every `pending` claim becomes `declined`, and an `approved` claim becomes `cancelled`.
- Withdrawn items are hidden from the item list, and only the owner can open them.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "withdrawn"
  }
}
```

**Errors**

| Code | Meaning                                   |
| ---- | ----------------------------------------- |
| 400  | Invalid item ID                           |
| 403  | The user is not the item owner            |
| 404  | Item not found                            |
| 409  | The item is not `available` or `reserved` |

#### Restore Item

`PATCH /api/items/:id/restore` | Access: Item owner, CSRF header required

Puts a withdrawn item back on the site. No request body. The claims that were declined or cancelled when the item was withdrawn stay that way.

**Path parameters**

| Parameter | Type   | Description           |
| --------- | ------ | --------------------- |
| id        | string | ID (UUID) of the item |

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "available"
  }
}
```

**Errors**

| Code | Meaning                        |
| ---- | ------------------------------ |
| 400  | Invalid item ID                |
| 403  | The user is not the item owner |
| 404  | Item not found                 |
| 409  | The item is not `withdrawn`    |

### Uploads Endpoints

#### Get Upload Signature

`POST /api/uploads/signature` | Access: Signed in, CSRF header required

The browser uploads photos straight to Cloudinary with a short-lived signature from this endpoint, so photos never pass through our server. The folder and the allowed image types are fixed on the server. The browser must send the same `folder` and `allowedFormats` it receives here, or Cloudinary rejects the upload. A user can ask for 30 signatures per 15 minutes. The response is never cached. After uploading, the frontend sends each photo's `url`, `publicId` and optional `altText` when it creates the item.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "cloudName": "example-cloud",
    "apiKey": "example-api-key",
    "timestamp": 1234567890,
    "folder": "hand-me-down/items",
    "allowedFormats": "jpg,png,webp",
    "signature": "example-signature"
  }
}
```

The Cloudinary API secret is never returned.

**Errors**

| Code | Meaning                                                         |
| ---- | --------------------------------------------------------------- |
| 429  | Too many signature requests (the endpoint is rate limited)      |
| 503  | Photo uploads are not set up on the server (no Cloudinary keys) |

### Claims Endpoints

#### Create Claim

`POST /api/items/:id/claims` | Access: Signed in, CSRF header required

A new claim starts as `pending`. Users can also claim a reserved item. Those claims stay pending and join the waiting list.

**Path parameters**

| Parameter | Type   | Description                         |
| --------- | ------ | ----------------------------------- |
| id        | string | ID (UUID) of the item being claimed |

**Request body**

| Field   | Type   | Rules                                   |
| ------- | ------ | --------------------------------------- |
| message | string | Optional, trimmed, up to 500 characters |

If there is no message, send an empty object (`{}`).

**Example request**

```json
{
  "message": "Hi, I am interested in this item. Is it still available?"
}
```

**Success response (201 Created)**

```json
{
  "success": true,
  "data": {
    "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
    "itemId": "550e8400-e29b-41d4-a716-446655440000",
    "status": "pending"
  }
}
```

**Errors**

| Code | Meaning                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------- |
| 400  | Invalid item ID or message                                                                                  |
| 403  | The user owns the item                                                                                      |
| 404  | Item not found                                                                                              |
| 409  | The item is `picked_up` or `withdrawn`, or the user already has an active (pending or approved) claim on it |

#### Get Item Claims

`GET /api/items/:id/claims` | Access: Item owner

Newest first. It never includes the pickup address.

**Path parameters**

| Parameter | Type   | Description           |
| --------- | ------ | --------------------- |
| id        | string | ID (UUID) of the item |

**Query parameters** (optional)

| Parameter | Type   | Description                                         |
| --------- | ------ | --------------------------------------------------- |
| status    | string | Only claims with this status, for example `pending` |

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
      "itemId": "550e8400-e29b-41d4-a716-446655440000",
      "status": "pending",
      "message": "Hi, I am interested in this item.",
      "claimer": {
        "id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        "name": "Sam Lee"
      },
      "createdAt": "2026-10-21T10:00:00.000Z"
    }
  ]
}
```

**Errors**

| Code | Meaning                        |
| ---- | ------------------------------ |
| 400  | Invalid item ID or status      |
| 403  | The user is not the item owner |
| 404  | Item not found                 |

#### Update Claim

`PATCH /api/claims/:id` | Access: Item owner, CSRF header required

The owner approves or declines a pending claim.

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**Request body**

| Field  | Type   | Rules                              |
| ------ | ------ | ---------------------------------- |
| status | string | Required, `approved` or `declined` |

**Example request**

```json
{
  "status": "approved"
}
```

**What happens**

- Only a `pending` claim can be updated.
- Approve: the claim becomes `approved` and the item becomes `reserved`, in one transaction. Other pending claims are not changed, so they stay as a waiting list.
- If the item already has an approved claim, the request returns 409 with a clear message. If two approvals arrive at the same time, only one succeeds and the other returns 409.
- Decline changes only that claim.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
    "status": "approved"
  }
}
```

**Errors**

| Code | Meaning                                                             |
| ---- | ------------------------------------------------------------------- |
| 400  | Invalid claim ID or status                                          |
| 403  | The user is not the item owner                                      |
| 404  | Claim not found                                                     |
| 409  | The claim is not pending, or the item already has an approved claim |

#### Cancel Claim

`PATCH /api/claims/:id/cancel` | Access: Claimer, CSRF header required

No request body.

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**What happens**

- Allowed only while the claim is `pending` or `approved`.
- Cancelling an approved claim also sets the item back to `available` (and clears its reserved time), in one transaction.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
    "status": "cancelled"
  }
}
```

**Errors**

| Code | Meaning                              |
| ---- | ------------------------------------ |
| 403  | The user is not the claimer          |
| 404  | Claim not found                      |
| 409  | The claim is not pending or approved |

#### Mark Claim as No-Show

`PATCH /api/claims/:id/no-show` | Access: Item owner, CSRF header required

No request body.

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**What happens**

- The claim must be `approved`.
- The claim becomes `no_show` and the item becomes `available`, in one transaction, so the owner can approve another pending claim.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
    "status": "no_show"
  }
}
```

**Errors**

| Code | Meaning                        |
| ---- | ------------------------------ |
| 403  | The user is not the item owner |
| 404  | Claim not found                |
| 409  | The claim is not approved      |

#### Mark Item as Picked Up

`PATCH /api/items/:id/picked-up` | Access: Item owner, CSRF header required

No request body.

**Path parameters**

| Parameter | Type   | Description           |
| --------- | ------ | --------------------- |
| id        | string | ID (UUID) of the item |

**What happens**

The item must be `reserved`. In one transaction, the approved claim becomes `picked_up`, the item becomes `picked_up`, and every remaining pending claim becomes `declined`.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "picked_up"
  }
}
```

**Errors**

| Code | Meaning                        |
| ---- | ------------------------------ |
| 403  | The user is not the item owner |
| 404  | Item not found                 |
| 409  | The item is not reserved       |

### Socket Token

`GET /api/users/socket-token` | Access: Signed in

A key that lasts one minute, for opening the websocket when the page and the server are on different sites and the browser does not send the login cookie. Send it as `auth: { token }` when connecting. The websocket accepts either the login cookie or this key.

**Success response (200 OK)**

```json
{ "success": true, "data": { "token": "eyJhbGciOi..." } }
```

### Profile Endpoints

#### Get My Items

`GET /api/profile/items` | Access: Signed in

The signed-in user's own items, newest first, in the same short shape as the items in Get Items. Withdrawn items are included, so the owner can restore them.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Baby Stroller",
      "condition": "good",
      "childAgeMinMonths": 0,
      "childAgeMaxMonths": 24,
      "city": "San Rafael",
      "state": "CA",
      "status": "withdrawn",
      "category": { "key": "strollers", "name": "Strollers" },
      "coverPhoto": {
        "url": "https://res.cloudinary.com/example/image/upload/hand-me-down/items/stroller.jpg",
        "altText": "Grey baby stroller"
      }
    }
  ]
}
```

#### Get My Requests

`GET /api/profile/requests` | Access: Signed in

Every request on every item the signed-in user owns, newest first. The profile page uses this one call instead of asking item by item.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "itemId": "550e8400-e29b-41d4-a716-446655440000",
      "status": "pending",
      "message": "We would love this stroller.",
      "createdAt": "2026-11-01T10:00:00.000Z",
      "claimer": {
        "id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
        "name": "Sam Lee"
      }
    }
  ]
}
```

#### Get My Claims

`GET /api/profile/claims` | Access: Signed in

The claims the signed-in user has made, newest first.

**Query parameters** (optional)

| Parameter | Type   | Description                                          |
| --------- | ------ | ---------------------------------------------------- |
| status    | string | Only claims with this status, for example `approved` |

**Success response (200 OK)**

`pickup` is `null` unless the claim is `approved`. This is the only place a claimer receives the street address, and it stops being shared once the item is picked up.

Each item has its `owner` (id and name), so the claimer can see who they are talking to without another request.

```json
{
  "success": true,
  "data": [
    {
      "id": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
      "status": "approved",
      "createdAt": "2026-10-21T10:00:00.000Z",
      "item": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "title": "Baby Stroller",
        "status": "reserved",
        "owner": {
          "id": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
          "name": "Jane Smith"
        },
        "coverPhoto": {
          "url": "https://res.cloudinary.com/example/image/upload/hand-me-down/items/stroller.jpg",
          "altText": "Grey baby stroller"
        }
      },
      "pickup": {
        "line1": "123 Main Street",
        "line2": "Apt 2",
        "city": "San Rafael",
        "state": "CA",
        "postalCode": "94901",
        "instructions": "Ring the bell twice",
        "availability": "Weekdays after 5pm"
      }
    }
  ]
}
```

**Errors**

| Code | Meaning        |
| ---- | -------------- |
| 400  | Invalid status |

#### Get Profile Statistics

`GET /api/profile/stats` | Access: Signed in

Every number is a whole number for the signed-in user. A user with no activity gets zeros.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "donations": {
      "posted": 5,
      "waitingForYou": 2,
      "approved": 1,
      "pickedUp": 2
    },
    "claims": {
      "requested": 3,
      "waitingForOwner": 1,
      "approved": 1,
      "pickedUp": 1
    }
  }
}
```

**Donations**

- `posted`: items you posted, not counting withdrawn items
- `waitingForYou`: your items that have at least one pending claim, waiting for your decision
- `approved`: your items that have an approved claim
- `pickedUp`: your items that have a picked up claim

**Claims**

- `requested`: claims you have made
- `waitingForOwner`: your claims that are pending, waiting for the owner
- `approved`: your claims that the owner approved
- `pickedUp`: your claims for items that were picked up

### Messages Endpoints

#### Send Message

`POST /api/claims/:id/messages` | Access: Item owner or claimer, CSRF header required

Only the item owner and the claimer of this claim can send a message, and only while the claim is `pending` or `approved`. Messages are encrypted before they are saved in the database and decrypted before they are sent back, so the API always returns plain text. After a message is saved, the other person's page is told over the websocket (see Realtime Messages).

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**Request body**

| Field | Type   | Rules                                   |
| ----- | ------ | --------------------------------------- |
| body  | string | Required, trimmed, 1 to 2000 characters |

**Example request**

```json
{
  "body": "Hello, is the stroller still available for pickup?"
}
```

**Success response (201 Created)**

`readAt` is `null` until the other person reads the message.

```json
{
  "success": true,
  "data": {
    "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
    "claimId": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
    "senderId": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    "body": "Hello, is the stroller still available for pickup?",
    "readAt": null,
    "createdAt": "2026-10-21T10:05:00.000Z"
  }
}
```

**Errors**

| Code | Meaning                                       |
| ---- | --------------------------------------------- |
| 400  | Invalid claim ID or message body              |
| 403  | The user is not the item owner or the claimer |
| 404  | Claim not found                               |
| 409  | The claim is not pending or approved          |

#### Get Messages

`GET /api/claims/:id/messages` | Access: Item owner or claimer

The messages of one claim, oldest first, so the thread reads from top to bottom.

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**Success response (200 OK)**

```json
{
  "success": true,
  "data": [
    {
      "id": "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b",
      "claimId": "9b2f3c1e-6d4a-4f7b-8c2d-1a5e7f9b3c4d",
      "senderId": "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      "body": "Hello, is the stroller still available for pickup?",
      "readAt": null,
      "createdAt": "2026-10-21T10:05:00.000Z"
    }
  ]
}
```

**Errors**

| Code | Meaning                                       |
| ---- | --------------------------------------------- |
| 400  | Invalid claim ID                              |
| 403  | The user is not the item owner or the claimer |
| 404  | Claim not found                               |

#### Get Unread Counts

`GET /api/claims/unread-counts` | Access: Signed in

How many unread messages the other person sent, for every claim the user is part of (as owner or claimer). Claims with no unread messages are left out. The profile page uses this one call instead of reading each conversation.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": {
    "7c9e6679-7425-40de-944b-e07fc1f90ae7": 2
  }
}
```

#### Mark Messages as Read

`PATCH /api/claims/:id/messages/read` | Access: Item owner or claimer, CSRF header required

Marks the unread messages that the other person sent on this claim as read. No request body.

**Path parameters**

| Parameter | Type   | Description            |
| --------- | ------ | ---------------------- |
| id        | string | ID (UUID) of the claim |

**Success response (200 OK)**

```json
{
  "success": true,
  "data": { "updatedCount": 2 }
}
```

**Errors**

| Code | Meaning                                       |
| ---- | --------------------------------------------- |
| 400  | Invalid claim ID                              |
| 403  | The user is not the item owner or the claimer |
| 404  | Claim not found                               |

### Realtime Messages (websocket)

The server uses Socket.IO on the same address and port as the API, so the page does not have to ask again and again for new messages.

**Connecting.** Connect to the server with `socket.io-client`. The socket accepts either the login cookie (same site) or the short-lived key from `GET /api/users/socket-token`, sent as `auth: { token }`. A connection with neither is refused with the error `Please sign in`.

**Events**

| Event              | Direction      | Data                                                                                   | What it does                                                                                                      |
| ------------------ | -------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `join-claim`       | Page to server | A claim ID, and an optional reply function that gets `{ ok: true }` or `{ ok: false }` | Joins the room of that claim. `ok` is `false` for an invalid ID, a missing claim, or a user who is not part of it |
| `messages-changed` | Server to page | The claim ID                                                                           | Sent when a message is sent in that claim, or when unread messages are marked as read                             |

Every connection also joins its own user room, so `messages-changed` reaches both the owner and the claimer even if they have not opened that claim. When the page gets the event, it reads the messages and the unread counts again.

### Health Check

`GET /api/health` | Access: Public

Tells the host and the team that the server and the database are running.

**Success response (200 OK)**

```json
{
  "success": true,
  "data": { "status": "ok", "uptime": 1234.56, "db": "ok" }
}
```

**Error response (503)**

The server is up, but the database did not answer.

```json
{
  "success": false,
  "data": { "status": "ok", "uptime": 1234.56, "db": "unavailable" }
}
```

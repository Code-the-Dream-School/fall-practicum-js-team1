import type { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/jwtMiddleware.js';
import { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/db.prisma.js';
import { ApiError } from '../utils/apiError.js';
import {
  createAddressSchema,
  updateAddressSchema,
} from '../validator/address.validator.js';

const addressTransaction = async <T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> => {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034'
    ) {
      throw new ApiError('Address operation conflict. Please try again.', 409);
    }

    throw error;
  }
};

export const getAddresses = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;
  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  console.log('Addresses found:', addresses.length);
  console.log('Addresses:', addresses);

  res.status(200).json({
    success: true,
    data: addresses,
  });
};

export const createAddress = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const result = createAddressSchema.safeParse(req.body);

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid address data',
      400,
    );
  }

  const { line1, line2, city, state, postalCode, nickname, isDefault } =
    result.data;

  const address = await addressTransaction(async (tx) => {
    const existingCount = await tx.address.count({
      where: { userId },
    });

    const shouldBeDefault = existingCount === 0 || isDefault === true;

    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    return tx.address.create({
      data: {
        userId,
        line1,
        line2: line2 || null,
        city,
        state,
        postalCode,
        nickname: nickname || null,
        isDefault: shouldBeDefault,
      },
    });
  });

  res.status(201).json({
    success: true,
    data: address,
  });
};

export const updateAddress = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const addressId = req.params.id;

  if (
    typeof addressId !== 'string' ||
    !z.string().uuid().safeParse(addressId).success
  ) {
    throw new ApiError('Address not found', 404);
  }

  const address = await addressTransaction(async (tx) => {
    const existingAddress = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!existingAddress) {
      throw new ApiError('Address not found', 404);
    }

    const result = updateAddressSchema.safeParse(req.body);

    if (!result.success) {
      throw new ApiError(
        result.error.issues[0]?.message ?? 'Invalid address data',
        400,
      );
    }

    const { line1, line2, city, state, postalCode, nickname, isDefault } =
      result.data;

    if (isDefault === true) {
      await tx.address.updateMany({
        where: {
          userId,
          isDefault: true,
          id: { not: existingAddress.id },
        },
        data: {
          isDefault: false,
        },
      });
    }

    return tx.address.update({
      where: {
        id: existingAddress.id,
        userId,
      },
      data: {
        ...(line1 !== undefined && { line1 }),
        ...(line2 !== undefined && { line2: line2 || null }),
        ...(city !== undefined && { city }),
        ...(state !== undefined && { state }),
        ...(postalCode !== undefined && { postalCode }),
        ...(nickname !== undefined && { nickname: nickname || null }),
        ...(isDefault !== undefined && { isDefault }),
      },
    });
  });

  res.status(200).json({
    success: true,
    data: address,
  });
};

export const deleteAddress = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const addressId = req.params.id;

  if (
    typeof addressId !== 'string' ||
    !z.string().uuid().safeParse(addressId).success
  ) {
    throw new ApiError('Address not found', 404);
  }

  try {
    await addressTransaction(async (tx) => {
      const existingAddress = await tx.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
      });

      if (!existingAddress) {
        throw new ApiError('Address not found', 404);
      }

      const itemCount = await tx.itemPickupDetail.count({
        where: {
          addressId: existingAddress.id,
        },
      });

      if (itemCount > 0) {
        throw new ApiError(
          'Cannot delete an address that is used by an item',
          409,
        );
      }

      await tx.address.delete({
        where: {
          id: existingAddress.id,
          userId,
        },
      });

      if (existingAddress.isDefault) {
        const oldestAddress = await tx.address.findFirst({
          where: { userId },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });

        if (oldestAddress) {
          await tx.address.update({
            where: {
              id: oldestAddress.id,
              userId,
            },
            data: {
              isDefault: true,
            },
          });
        }
      }
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      throw new ApiError(
        'Cannot delete an address that is used by an item',
        409,
      );
    }

    throw error;
  }

  res.status(200).json({
    success: true,
    message: 'Address deleted successfully',
  });
};

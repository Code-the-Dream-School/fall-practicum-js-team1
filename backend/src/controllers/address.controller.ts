import type { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/jwtMiddleware.js';
import { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../config/db.prisma.js';
import { ApiError } from '../utils/apiError.js';
import {
  createAddressSchema,
  updateAddressSchema,
  deleteAddressSchema,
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

  const address = await prisma.$transaction(async (tx) => {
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

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new ApiError('Invalid address data', 400);
  }

  const result = updateAddressSchema.safeParse({
    ...req.body,
    id: req.params.id,
    userId,
  });

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid address data',
      400,
    );
  }

  const {
    id: addressId,
    userId: validatedUserId,
    line1,
    line2,
    city,
    state,
    postalCode,
    nickname,
    isDefault,
  } = result.data;

  const address = await addressTransaction(async (tx) => {
    const existingAddress = await tx.address.findFirst({
      where: {
        id: addressId,
        userId: validatedUserId,
      },
    });

    if (!existingAddress) {
      throw new ApiError('Address not found', 404);
    }

    const changesLocation =
      line1 !== undefined ||
      line2 !== undefined ||
      city !== undefined ||
      state !== undefined ||
      postalCode !== undefined;

    if (changesLocation) {
      const reservedCount = await tx.itemPickupDetail.count({
        where: {
          addressId: existingAddress.id,
          item: { status: 'reserved' },
        },
      });

      if (reservedCount > 0) {
        throw new ApiError(
          'This address cannot be changed while an item using it is reserved',
          409,
        );
      }
    }

    if (isDefault === true) {
      await tx.address.updateMany({
        where: {
          userId: validatedUserId,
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
        userId: validatedUserId,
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

  const result = deleteAddressSchema.safeParse({
    id: req.params.id,
    userId,
  });

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid address data',
      400,
    );
  }

  const { id: addressId, userId: validatedUserId } = result.data;

  try {
    await addressTransaction(async (tx) => {
      const existingAddress = await tx.address.findFirst({
        where: {
          id: addressId,
          userId: validatedUserId,
        },
      });

      if (!existingAddress) {
        throw new ApiError('Address not found', 404);
      }

      const activeItemCount = await tx.itemPickupDetail.count({
        where: {
          addressId: existingAddress.id,
          item: { status: { in: ['available', 'reserved'] } },
        },
      });

      if (activeItemCount > 0) {
        throw new ApiError(
          'Cannot delete an address that is used by an active item',
          409,
        );
      }

      const oldestOtherAddress = await tx.address.findFirst({
        where: {
          userId: validatedUserId,
          id: { not: existingAddress.id },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });

      const finishedItemCount = await tx.itemPickupDetail.count({
        where: {
          addressId: existingAddress.id,
          item: { status: { in: ['withdrawn', 'picked_up'] } },
        },
      });

      if (finishedItemCount > 0) {
        if (!oldestOtherAddress) {
          throw new ApiError(
            'Add another address before deleting this one',
            409,
          );
        }

        await tx.itemPickupDetail.updateMany({
          where: {
            addressId: existingAddress.id,
            item: { status: { in: ['withdrawn', 'picked_up'] } },
          },
          data: {
            addressId: oldestOtherAddress.id,
          },
        });
      }

      await tx.address.delete({
        where: {
          id: existingAddress.id,
          userId: validatedUserId,
        },
      });

      if (existingAddress.isDefault && oldestOtherAddress) {
        await tx.address.update({
          where: {
            id: oldestOtherAddress.id,
            userId: validatedUserId,
          },
          data: {
            isDefault: true,
          },
        });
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

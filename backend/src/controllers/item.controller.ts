import type { Response, Request } from 'express';
import type { AuthenticatedRequest } from '../middleware/jwtMiddleware.js';
import { prisma } from '../config/db.prisma.js';
import { ApiError } from '../utils/apiError.js';
import { z } from 'zod';
import { v2 as cloudinary } from 'cloudinary';
import { Prisma } from '../generated/prisma/client.js';
import {
  createItemSchema,
  getItemSchema,
  editItemSchema,
} from '../validator/item.validator.js';
import {
  getItemWithCoverPhoto,
  ItemWithPhotos,
  ItemWithCoverPhoto,
} from '../utils/coverPhoto.js';
type ItemFilterParams = {
  NOT: [
    {
      status: 'withdrawn';
    },
  ];
  OR?: [
    {
      title: {
        contains: string;
        mode: 'insensitive';
      };
    },
    {
      description: {
        contains: string;
        mode: 'insensitive';
      };
    },
  ];
  category?: {
    key: string;
  };
  condition?: 'new' | 'like_new' | 'good' | 'used';
  childAgeMinMonths?: {
    lte: number;
  };
  childAgeMaxMonths?: {
    gte: number;
  };
  city?: {
    equals: string;
    mode: 'insensitive';
  };
};

export const getItems = async (req: Request, res: Response): Promise<void> => {
  const result = getItemSchema.safeParse(req.query);

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid search terms',
      400,
    );
  }

  const { q, category, condition, ageMin, ageMax, city, page, limit } =
    result.data;

  const whereClause: ItemFilterParams = {
    NOT: [{ status: 'withdrawn' }],
  };

  if (q) {
    whereClause['OR'] = [
      {
        title: {
          contains: q,
          mode: 'insensitive',
        },
      },
      {
        description: {
          contains: q,
          mode: 'insensitive',
        },
      },
    ];
  }

  if (category) {
    whereClause['category'] = { key: category };
  }

  if (condition) {
    whereClause['condition'] = condition;
  }

  if (ageMin !== undefined) {
    whereClause['childAgeMaxMonths'] = { gte: ageMin };
  }

  if (ageMax !== undefined) {
    whereClause['childAgeMinMonths'] = { lte: ageMax };
  }

  if (city) {
    whereClause['city'] = {
      equals: city,
      mode: 'insensitive',
    };
  }

  const itemsRaw = await prisma.item.findMany({
    where: whereClause,
    select: {
      id: true,
      title: true,
      condition: true,
      childAgeMinMonths: true,
      childAgeMaxMonths: true,
      city: true,
      state: true,
      status: true,
      category: {
        select: {
          key: true,
          name: true,
        },
      },
      photos: {
        select: {
          url: true,
          altText: true,
          position: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: limit,
    skip: (page - 1) * limit,
  });

  const items: ItemWithCoverPhoto[] = itemsRaw.map((item: ItemWithPhotos) => {
    return getItemWithCoverPhoto(item);
  });

  const totalItems = await prisma.item.count({
    where: whereClause,
  });
  const pageCount = Math.ceil(totalItems / limit);
  const pagination = {
    page,
    limit,
    total: totalItems,
    pages: pageCount,
    hasPrev: page > 1,
    hasNext: page < pageCount,
  };

  res.status(200).json({
    success: true,
    data: {
      items,
      pagination,
    },
  });
};

export const createItem = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const result = createItemSchema.safeParse(req.body);

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid item data',
      400,
    );
  }

  const {
    title,
    description,
    category: categoryKey,
    condition,
    childAgeMinMonths,
    childAgeMaxMonths,
    photos,
    addressId,
    instructions,
    availability,
  } = result.data;

  //Create everything inside one transaction
  const item = await prisma.$transaction(async (tx) => {
    //Find the category using its key
    const category = await tx.category.findUnique({
      where: { key: categoryKey },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError('Category not found', 404);
    }
    //Make sure this address belongs to the signed in user
    const address = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
      select: {
        city: true,
        state: true,
        postalCode: true,
      },
    });

    if (!address) {
      throw new ApiError('Address not found', 404);
    }
    //Create the item, photos, and pickup details together
    return tx.item.create({
      data: {
        ownerId: userId,
        categoryId: category.id,
        title,
        description,
        condition,
        childAgeMinMonths: childAgeMinMonths ?? null,
        childAgeMaxMonths: childAgeMaxMonths ?? null,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        status: 'available',

        photos: {
          create: photos.map((photo, index) => ({
            url: photo.url,
            publicId: photo.publicId,
            altText: photo.altText ?? null,
            position: index,
          })),
        },

        pickupDetail: {
          create: {
            addressId,
            instructions: instructions ?? null,
            availability: availability ?? null,
          },
        },
      },

      //Return public fields only
      select: {
        id: true,
        title: true,
        description: true,
        condition: true,
        childAgeMinMonths: true,
        childAgeMaxMonths: true,
        city: true,
        state: true,
        postalCode: true,
        status: true,
        createdAt: true,

        category: {
          select: {
            key: true,
            name: true,
          },
        },

        owner: {
          select: {
            id: true,
            name: true,
          },
        },

        photos: {
          select: {
            id: true,
            url: true,
            altText: true,
            position: true,
          },
          orderBy: {
            position: 'asc',
          },
        },
      },
    });
  });

  res.status(201).json({
    success: true,
    data: item,
  });
};

export const getItemById = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const itemId = req.params.id;
  const userId = req.user?.id;

  const result = z.uuid().safeParse(itemId);
  if (!result.success) {
    throw new ApiError('Item not found', 404);
  }

  const item = await prisma.item.findUnique({
    where: { id: result.data },
    select: {
      id: true,
      title: true,
      description: true,
      condition: true,
      childAgeMinMonths: true,
      childAgeMaxMonths: true,
      city: true,
      state: true,
      postalCode: true,
      status: true,
      createdAt: true,
      category: {
        select: {
          key: true,
          name: true,
        },
      },
      owner: {
        select: {
          id: true,
          name: true,
        },
      },
      photos: {
        orderBy: {
          position: 'asc',
        },
        select: {
          id: true,
          url: true,
          altText: true,
          position: true,
        },
      },
      pickupDetail: {
        select: {
          addressId: true,
        },
      },
    },
  });
  if (!item) {
    throw new ApiError('Item not found', 404);
  }
  if (item.status === 'withdrawn' && req.user?.id !== item.owner.id) {
    throw new ApiError('Item not found', 404);
  }

  const { pickupDetail, ...publicItem } = item;

  const responseData =
    userId === item.owner.id
      ? {
          ...publicItem,
          addressId: pickupDetail?.addressId ?? null,
        }
      : publicItem;

  res.status(200).json({
    success: true,
    data: responseData,
  });
};

export const editItem = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const userId = req.user?.id;
  const itemId = req.params.id;
  const idResult = z.string().uuid().safeParse(itemId);

  if (!idResult.success) {
    throw new ApiError('Item not found', 404);
  }

  if (!userId) {
    throw new ApiError('Not authenticated', 401);
  }

  const item = await prisma.item.findUnique({
    where: {
      id: idResult.data,
    },
    select: {
      id: true,
      ownerId: true,
      status: true,
      childAgeMinMonths: true,
      childAgeMaxMonths: true,
    },
  });

  if (!item) {
    throw new ApiError('Item not found', 404);
  }
  if (userId !== item.ownerId) {
    throw new ApiError('You are not the owner of this item', 403);
  }
  if (item.status !== 'available' && item.status !== 'reserved') {
    throw new ApiError(
      'This item can not be edited in its current status',
      409,
    );
  }

  const result = editItemSchema.safeParse(req.body);

  if (!result.success) {
    throw new ApiError(
      result.error.issues[0]?.message ?? 'Invalid item data',
      400,
    );
  }

  const {
    title,
    description,
    category: categoryKey,
    condition,
    childAgeMinMonths,
    childAgeMaxMonths,
    photos,
    addressId,
    instructions,
    availability,
  } = result.data;
  const removedPublicIds: string[] = [];

  const minMonths =
    childAgeMinMonths !== undefined
      ? childAgeMinMonths
      : item.childAgeMinMonths;
  const maxMonths =
    childAgeMaxMonths !== undefined
      ? childAgeMaxMonths
      : item.childAgeMaxMonths;

  if (minMonths !== null && maxMonths !== null && minMonths > maxMonths) {
    throw new ApiError(
      'Minimum child age cannot exceed maximum child age',
      400,
    );
  }

  const updatedItem = await prisma.$transaction(async (tx) => {
    const latest = await tx.item.findUnique({
      where: { id: item.id },
      select: { status: true },
    });

    if (latest?.status !== 'available' && latest?.status !== 'reserved') {
      throw new ApiError(
        'This item can not be edited in its current status',
        409,
      );
    }

    if (addressId !== undefined && latest.status === 'reserved') {
      throw new ApiError(
        'The pickup address can not be changed while the item is reserved',
        409,
      );
    }

    const existingPhotos = photos?.filter((photo) => 'id' in photo);

    const currentPhotos = await tx.itemPhoto.findMany({
      where: { itemId: item.id },
      select: { id: true, publicId: true },
    });

    const currentPhotoIds = new Set(currentPhotos.map((photo) => photo.id));

    const hasInvalidPhoto = existingPhotos?.some(
      (photo) => !currentPhotoIds.has(photo.id),
    );

    if (hasInvalidPhoto) {
      throw new ApiError('Photo does not belong to this item', 400);
    }

    const existingPhotoIds = existingPhotos?.map((photo) => photo.id) ?? [];

    const photosToDelete = currentPhotos.filter(
      (photo) => !existingPhotoIds.includes(photo.id),
    );

    if (photos !== undefined) {
      const newPhotoData = photos.flatMap((photo, position) => {
        if ('url' in photo) {
          return [
            {
              itemId: item.id,
              url: photo.url,
              publicId: photo.publicId,
              position,
              ...(photo.altText !== undefined && {
                altText: photo.altText,
              }),
            },
          ];
        }
        return [];
      });

      // 1. Temporarily move existing photos
      await tx.itemPhoto.updateMany({
        where: {
          itemId: item.id,
        },
        data: {
          position: {
            increment: 100,
          },
        },
      });

      // 2. Delete photos the user removed
      if (photosToDelete.length > 0) {
        removedPublicIds.push(...photosToDelete.map((photo) => photo.publicId));
        await tx.itemPhoto.deleteMany({
          where: {
            itemId: item.id,
            id: {
              in: photosToDelete.map((photo) => photo.id),
            },
          },
        });
      }
      // 3. Update positions of existing photos
      for (const [position, photo] of photos.entries()) {
        if ('id' in photo) {
          await tx.itemPhoto.updateMany({
            where: {
              id: photo.id,
              itemId: item.id,
            },
            data: {
              position,
            },
          });
        }
      }
      // 4. Create new photos once
      if (newPhotoData.length > 0) {
        await tx.itemPhoto.createMany({
          data: newPhotoData,
        });
      }
    }

    const updateData: Prisma.ItemUpdateInput = {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(condition !== undefined && { condition }),
      ...(childAgeMinMonths !== undefined && { childAgeMinMonths }),
      ...(childAgeMaxMonths !== undefined && { childAgeMaxMonths }),
    };

    // 5. Update address only if addressId was provided
    if (addressId !== undefined) {
      // Make sure this address belongs to the signed-in owner
      const address = await tx.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
        select: {
          city: true,
          state: true,
          postalCode: true,
        },
      });

      if (!address) {
        throw new ApiError('Address not found', 404);
      }

      // Update the item's city, state, and postal code
      updateData.city = address.city;
      updateData.state = address.state;
      updateData.postalCode = address.postalCode;

      // Update or create the pickup detail record
      await tx.itemPickupDetail.upsert({
        where: {
          itemId: item.id,
        },
        update: {
          addressId,
        },
        create: {
          itemId: item.id,
          addressId,
        },
      });
    }

    if (instructions !== undefined || availability !== undefined) {
      await tx.itemPickupDetail.update({
        where: { itemId: item.id },
        data: {
          ...(instructions !== undefined && { instructions }),
          ...(availability !== undefined && { availability }),
        },
      });
    }

    if (categoryKey !== undefined) {
      //Find the category using its key
      const category = await tx.category.findUnique({
        where: { key: categoryKey },
        select: { id: true },
      });

      if (!category) {
        throw new ApiError('Category not found', 404);
      }

      updateData.category = {
        connect: { id: category.id },
      };
    }

    return tx.item.update({
      where: { id: item.id },
      data: updateData,
      select: {
        id: true,
        title: true,
        description: true,
        condition: true,
        childAgeMinMonths: true,
        childAgeMaxMonths: true,
        city: true,
        state: true,
        postalCode: true,
        status: true,
        createdAt: true,
        category: {
          select: {
            key: true,
            name: true,
          },
        },
        owner: {
          select: {
            id: true,
            name: true,
          },
        },
        photos: {
          select: {
            id: true,
            url: true,
            altText: true,
            position: true,
          },
          orderBy: {
            position: 'asc',
          },
        },
      },
    });
  });

  if (
    removedPublicIds.length > 0 &&
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME ?? '',
      api_key: process.env.CLOUDINARY_API_KEY ?? '',
      api_secret: process.env.CLOUDINARY_API_SECRET ?? '',
    });

    await Promise.allSettled(
      removedPublicIds.map((publicId) => cloudinary.uploader.destroy(publicId)),
    );
  }
  res.status(200).json({
    success: true,
    data: updatedItem,
  });
};

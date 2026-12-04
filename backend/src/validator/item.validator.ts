import { z } from 'zod';

const photoSchema = z.object({
  url: z.url().refine(
    (url) => {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

      return (
        Boolean(cloudName) &&
        url.startsWith(`https://res.cloudinary.com/${cloudName}/`)
      );
    },
    {
      message: `Photo URL must belong to this project Cloudinary account`,
    },
  ),
  publicId: z.string().trim().min(1),
  altText: z.string().trim().max(200).optional(),
});

const existingPhotoSchema = z.object({
  id: z.uuid(),
});

const editPhotoSchema = z.union([
  existingPhotoSchema.strict(),
  photoSchema.strict(),
]);

export const itemObjectSchema = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(1000),
  category: z.string().trim().min(1),
  condition: z.enum(['new', 'like_new', 'good', 'used']),
  childAgeMinMonths: z.number().int().min(0).max(120).optional(),
  childAgeMaxMonths: z.number().int().min(0).max(120).optional(),
  photos: z.array(photoSchema).min(1).max(6),
  addressId: z.uuid(),
  instructions: z.string().trim().min(1).max(300).optional(),
  availability: z.string().trim().min(1).max(200).optional(),
});

const ageRangeRefinement = (data: {
  childAgeMinMonths?: number | null | undefined;
  childAgeMaxMonths?: number | null | undefined;
}) =>
  data.childAgeMinMonths == null ||
  data.childAgeMaxMonths == null ||
  data.childAgeMinMonths <= data.childAgeMaxMonths;

export const createItemSchema = itemObjectSchema.refine(ageRangeRefinement, {
  message: 'Minimum child age cannot exceed maximum child age',
  path: ['childAgeMaxMonths'],
});

export const getItemSchema = z
  .object({
    q: z.string().trim().optional(),
    category: z.string().trim().optional(),
    condition: z.enum(['', 'new', 'like_new', 'good', 'used']).optional(),
    ageMin: z.coerce.number().optional(),
    ageMax: z.coerce.number().optional(),
    city: z.string().trim().optional(),
    page: z.coerce.number().int().gt(0).default(1),
    limit: z.coerce.number().int().gt(0).lte(50).default(12),
  })
  .refine(
    (data) =>
      data.ageMin === undefined ||
      data.ageMax === undefined ||
      data.ageMin <= data.ageMax,
    {
      message: 'Minimum child age cannot exceed maximum child age',
      path: ['ageMax'],
    },
  );

export const editItemSchema = itemObjectSchema
  .partial()
  .extend({
    childAgeMinMonths: z.number().int().min(0).max(120).nullable().optional(),
    childAgeMaxMonths: z.number().int().min(0).max(120).nullable().optional(),
    photos: z
      .array(editPhotoSchema)
      .min(1)
      .max(6)
      .refine(
        (photos) => {
          const ids = photos.flatMap((photo) =>
            'id' in photo ? [photo.id] : [],
          );
          return new Set(ids).size === ids.length;
        },
        { message: 'Each photo can only be listed once' },
      )
      .optional(),
  })
  .refine(ageRangeRefinement, {
    message: 'Minimum child age cannot exceed maximum child age',
    path: ['childAgeMaxMonths'],
  });

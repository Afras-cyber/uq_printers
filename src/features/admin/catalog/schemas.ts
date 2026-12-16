import { z } from "zod";

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphen");

export const productSchema = z.object({
  id: z.uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).optional().default(""),
  categoryId: z.uuid(),
  kind: z.enum(["stationery", "school_book", "story_book", "past_paper"]),
  priceRupees: z.number().finite().min(0).max(10_000_000),
  compareAtRupees: z.number().finite().min(0).max(10_000_000).optional().nullable(),
  stockQty: z.number().int().min(0).max(99999).optional().nullable(),
  lowStockAt: z.number().int().min(0).max(99999).optional().nullable(),
  isPublished: z.boolean(),
  grade: z.string().trim().max(40).optional().nullable(),
  medium: z.string().trim().max(40).optional().nullable(),
  subject: z.string().trim().max(120).optional().nullable(),
  year: z.number().int().min(1950).max(2100).optional().nullable(),
}).refine(
  (value) => value.compareAtRupees == null || value.compareAtRupees * 100 > value.priceRupees * 100,
  { message: "Compare-at price must be greater than the selling price", path: ["compareAtRupees"] },
);

export const stockAdjustmentSchema = z.object({
  productId: z.uuid(),
  quantity: z.number().int().min(-99999).max(99999),
  reason: z.string().trim().min(3).max(200),
});

export const bulkPriceSchema = z.object({
  productIds: z.array(z.uuid()).min(1).max(500),
  percent: z.number().finite().min(-90).max(500),
});

export const categorySchema = z.object({
  id: z.uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(160),
  kind: z.enum(["stationery", "school_book", "story_book", "past_paper"]),
  parentId: z.uuid().optional().nullable(),
  sort: z.number().int().min(-10000).max(10000),
  isActive: z.boolean(),
});

export const galleryDesignSchema = z.object({
  id: z.uuid().optional(),
  slug: slugSchema,
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).optional().default(""),
  serviceSlug: z.string().trim().min(1).max(160),
  sizes: z.array(z.string().trim().min(1).max(80)).max(30),
  papers: z.array(z.string().trim().min(1).max(80)).max(30),
  finishes: z.array(z.string().trim().min(1).max(80)).max(30),
  languages: z.array(z.string().trim().min(1).max(80)).max(30),
  colours: z.array(z.string().trim().min(1).max(80)).max(30),
  occasions: z.array(z.string().trim().min(1).max(80)).max(30),
  pinned: z.boolean(),
  isPublished: z.boolean(),
});

export const productImportSchema = z.object({
  rows: z.array(z.object({
    slug: slugSchema,
    name: z.string().trim().min(2).max(160),
    kind: z.enum(["stationery", "school_book", "story_book", "past_paper"]),
    categorySlug: z.string().trim().min(1).max(160),
    priceCents: z.number().int().min(0).max(1_000_000_000),
    stockQty: z.number().int().min(0).max(99999).nullable(),
    isPublished: z.boolean(),
  })).min(1).max(1000),
});

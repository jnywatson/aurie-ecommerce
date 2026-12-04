import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { imageUpload, saveValidatedImage } from '../../middleware/upload';
import { logAdminAction } from '../../middleware/audit';
import { sanitizeText, slugify } from '../../utils/sanitize';

const router = Router();

// --- CATÉGORIES ---
const categorySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  imageUrl: z.string().max(400).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    });
    res.json({ categories });
  })
);

router.post(
  '/categories',
  validateBody(categorySchema),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug ? slugify(req.body.slug) : slugify(req.body.name);
    const category = await prisma.category.create({
      data: {
        name: sanitizeText(req.body.name),
        slug,
        description: req.body.description ? sanitizeText(req.body.description) : null,
        imageUrl: req.body.imageUrl ?? null,
        displayOrder: req.body.displayOrder,
        isActive: req.body.isActive,
      },
    });
    await logAdminAction(req, 'CREATE_CATEGORY', 'Category', category.id, { name: category.name });
    res.status(201).json({ category });
  })
);

router.put(
  '/categories/:id',
  validateBody(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = {};
    if (req.body.name !== undefined) data.name = sanitizeText(req.body.name);
    if (req.body.slug !== undefined) data.slug = slugify(req.body.slug);
    if (req.body.description !== undefined)
      data.description = req.body.description ? sanitizeText(req.body.description) : null;
    if (req.body.imageUrl !== undefined) data.imageUrl = req.body.imageUrl;
    if (req.body.displayOrder !== undefined) data.displayOrder = req.body.displayOrder;
    if (req.body.isActive !== undefined) data.isActive = req.body.isActive;

    const category = await prisma.category.update({
      where: { id: req.params.id },
      data,
    });
    await logAdminAction(req, 'UPDATE_CATEGORY', 'Category', category.id, data);
    res.json({ category });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const count = await prisma.product.count({ where: { categoryId: req.params.id } });
    if (count > 0) {
      throw new AppError(
        409,
        `Impossible de supprimer cette catégorie : ${count} produit(s) y sont associés.`,
        'CATEGORY_HAS_PRODUCTS'
      );
    }
    await prisma.category.delete({ where: { id: req.params.id } });
    await logAdminAction(req, 'DELETE_CATEGORY', 'Category', req.params.id);
    res.json({ success: true });
  })
);

// --- UPLOAD IMAGES PRODUITS ---
router.post(
  '/upload',
  imageUpload.array('images', 5),
  asyncHandler(async (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) {
      throw new AppError(400, 'Aucune image fournie.', 'NO_FILE');
    }
    const urls: string[] = [];
    for (const file of files) {
      urls.push(await saveValidatedImage(file));
    }
    await logAdminAction(req, 'UPLOAD_PRODUCT_IMAGES', 'Media', undefined, { count: urls.length, urls });
    res.status(201).json({ urls });
  })
);

// --- PRODUITS ---
const variantSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1).max(100),
  volumeMl: z.coerce.number().int().positive(),
  sku: z.string().min(2).max(60),
  priceFcfa: z.coerce.number().int().positive(),
  compareAtPriceFcfa: z.coerce.number().int().positive().optional().nullable(),
  stock: z.coerce.number().int().min(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});

const productSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(160).optional(),
  shortDescription: z.string().min(5).max(400),
  description: z.string().min(10).max(5000),
  benefits: z.array(z.string().max(200)).default([]),
  usageTips: z.string().max(2000).optional().nullable(),
  ingredients: z.string().max(1000).optional().nullable(),
  categoryId: z.string().uuid(),
  images: z.array(z.string().max(500)).default([]),
  priceFcfa: z.coerce.number().int().positive(),
  compareAtPriceFcfa: z.coerce.number().int().positive().optional().nullable(),
  volume: z.string().min(1).max(60),
  sku: z.string().min(2).max(60),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  seoTitle: z.string().max(160).optional().nullable(),
  seoDescription: z.string().max(320).optional().nullable(),
  variants: z.array(variantSchema).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const products = await prisma.product.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { sku: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: { orderBy: { volumeMl: 'asc' } },
        _count: { select: { orderItems: true, reviews: true } },
      },
    });
    res.json({ products });
  })
);

router.post(
  '/',
  validateBody(productSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const slug = data.slug ? slugify(data.slug) : slugify(data.name);

    const variants = data.variants ?? [];
    const preferredDefaultIndex = variants.findIndex(
      (variant: { isDefault: boolean; isActive: boolean }) => variant.isDefault && variant.isActive
    );
    const primaryVariantIndex = preferredDefaultIndex >= 0
      ? preferredDefaultIndex
      : variants.findIndex((variant: { isActive: boolean }) => variant.isActive);
    const totalStock = variants.length > 0
      ? variants.reduce((s: number, v: { stock: number }) => s + v.stock, 0)
      : data.stock;

    const product = await prisma.product.create({
      data: {
        name: sanitizeText(data.name),
        slug,
        shortDescription: sanitizeText(data.shortDescription),
        description: sanitizeText(data.description),
        benefits: data.benefits.map(sanitizeText),
        usageTips: data.usageTips ? sanitizeText(data.usageTips) : null,
        ingredients: data.ingredients ? sanitizeText(data.ingredients) : null,
        categoryId: data.categoryId,
        images: data.images,
        priceFcfa: data.priceFcfa,
        compareAtPriceFcfa: data.compareAtPriceFcfa ?? null,
        volume: sanitizeText(data.volume),
        sku: data.sku.trim().toUpperCase(),
        stock: totalStock,
        lowStockThreshold: data.lowStockThreshold,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isDemo: data.isDemo,
        seoTitle: data.seoTitle ? sanitizeText(data.seoTitle) : null,
        seoDescription: data.seoDescription ? sanitizeText(data.seoDescription) : null,
        ...(variants.length > 0
          ? {
              variants: {
                create: variants.map((v: z.infer<typeof variantSchema>, idx: number) => ({
                  label: sanitizeText(v.label),
                  volumeMl: v.volumeMl,
                  sku: v.sku.trim().toUpperCase(),
                  priceFcfa: idx === primaryVariantIndex ? data.priceFcfa : v.priceFcfa,
                  compareAtPriceFcfa: idx === primaryVariantIndex
                    ? data.compareAtPriceFcfa ?? null
                    : v.compareAtPriceFcfa ?? null,
                  stock: v.stock,
                  lowStockThreshold: v.lowStockThreshold,
                  isActive: v.isActive,
                  isDefault: idx === primaryVariantIndex,
                })),
              },
            }
          : {}),
      },
      include: { category: true, variants: true },
    });

    await logAdminAction(req, 'CREATE_PRODUCT', 'Product', product.id, {
      name: product.name,
      priceFcfa: product.priceFcfa,
    });
    res.status(201).json({ product });
  })
);

router.put(
  '/:id',
  validateBody(productSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { variants: true },
    });
    if (!existing) {
      throw new AppError(404, 'Produit introuvable.', 'PRODUCT_NOT_FOUND');
    }

    const d = req.body;
    const incomingVariants = Array.isArray(d.variants) ? d.variants : null;
    const preferredDefaultIndex = incomingVariants?.findIndex(
      (variant: { isDefault?: boolean; isActive?: boolean }) => variant.isDefault && variant.isActive !== false
    ) ?? -1;
    const fallbackDefaultIndex = preferredDefaultIndex >= 0
      ? preferredDefaultIndex
      : incomingVariants?.findIndex((variant: { isActive?: boolean }) => variant.isActive !== false) ?? -1;
    const primaryVariant = fallbackDefaultIndex >= 0 ? incomingVariants?.[fallbackDefaultIndex] : undefined;
    const canonicalPriceFcfa = d.priceFcfa ?? primaryVariant?.priceFcfa;
    const canonicalCompareAtPriceFcfa = d.compareAtPriceFcfa !== undefined
      ? d.compareAtPriceFcfa
      : primaryVariant?.compareAtPriceFcfa ?? null;
    const updated = await prisma.$transaction(async (tx) => {
      if (incomingVariants) {
        const primaryVariantIndex = fallbackDefaultIndex;
        const incomingIds = new Set(
          incomingVariants.filter((v: { id?: string }) => v.id).map((v: { id?: string }) => v.id!)
        );
        // Désactiver ou supprimer les variantes retirées
        for (const oldVar of existing.variants) {
          if (!incomingIds.has(oldVar.id)) {
            const usedInOrders = await tx.orderItem.count({ where: { variantId: oldVar.id } });
            if (usedInOrders > 0) {
              await tx.productVariant.update({
                where: { id: oldVar.id },
                data: { isActive: false },
              });
            } else {
              await tx.productVariant.delete({ where: { id: oldVar.id } });
            }
          }
        }
        // Upsert variantes
        for (const [idx, v] of incomingVariants.entries()) {
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                label: sanitizeText(v.label),
                volumeMl: v.volumeMl,
                sku: v.sku.trim().toUpperCase(),
                priceFcfa: idx === primaryVariantIndex ? canonicalPriceFcfa ?? v.priceFcfa : v.priceFcfa,
                compareAtPriceFcfa: idx === primaryVariantIndex
                  ? canonicalCompareAtPriceFcfa
                  : v.compareAtPriceFcfa ?? null,
                stock: v.stock,
                lowStockThreshold: v.lowStockThreshold,
                isActive: v.isActive,
                isDefault: idx === primaryVariantIndex,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: existing.id,
                label: sanitizeText(v.label),
                volumeMl: v.volumeMl,
                sku: v.sku.trim().toUpperCase(),
                priceFcfa: idx === primaryVariantIndex ? canonicalPriceFcfa ?? v.priceFcfa : v.priceFcfa,
                compareAtPriceFcfa: idx === primaryVariantIndex
                  ? canonicalCompareAtPriceFcfa
                  : v.compareAtPriceFcfa ?? null,
                stock: v.stock,
                lowStockThreshold: v.lowStockThreshold,
                isActive: v.isActive,
                isDefault: idx === primaryVariantIndex,
              },
            });
          }
        }
      }

      const freshVariants = await tx.productVariant.findMany({
        where: { productId: existing.id },
      });
      const syncedStock =
        freshVariants.length > 0
          ? freshVariants.reduce((sum, v) => sum + v.stock, 0)
          : d.stock !== undefined
            ? d.stock
            : existing.stock;

      return tx.product.update({
        where: { id: existing.id },
        data: {
          ...(d.name !== undefined ? { name: sanitizeText(d.name) } : {}),
          ...(d.slug !== undefined ? { slug: slugify(d.slug) } : {}),
          ...(d.shortDescription !== undefined
            ? { shortDescription: sanitizeText(d.shortDescription) }
            : {}),
          ...(d.description !== undefined ? { description: sanitizeText(d.description) } : {}),
          ...(d.benefits !== undefined ? { benefits: d.benefits.map(sanitizeText) } : {}),
          ...(d.usageTips !== undefined
            ? { usageTips: d.usageTips ? sanitizeText(d.usageTips) : null }
            : {}),
          ...(d.ingredients !== undefined
            ? { ingredients: d.ingredients ? sanitizeText(d.ingredients) : null }
            : {}),
          ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
          ...(d.images !== undefined ? { images: d.images } : {}),
          ...(canonicalPriceFcfa !== undefined ? { priceFcfa: canonicalPriceFcfa } : {}),
          ...(incomingVariants && primaryVariant
            ? { compareAtPriceFcfa: canonicalCompareAtPriceFcfa }
            : d.compareAtPriceFcfa !== undefined
              ? { compareAtPriceFcfa: d.compareAtPriceFcfa }
              : {}),
          ...(d.volume !== undefined ? { volume: sanitizeText(d.volume) } : {}),
          ...(d.sku !== undefined ? { sku: d.sku.trim().toUpperCase() } : {}),
          stock: syncedStock,
          ...(d.lowStockThreshold !== undefined ? { lowStockThreshold: d.lowStockThreshold } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
          ...(d.isDemo !== undefined ? { isDemo: d.isDemo } : {}),
          ...(d.seoTitle !== undefined
            ? { seoTitle: d.seoTitle ? sanitizeText(d.seoTitle) : null }
            : {}),
          ...(d.seoDescription !== undefined
            ? { seoDescription: d.seoDescription ? sanitizeText(d.seoDescription) : null }
            : {}),
        },
        include: { category: true, variants: { orderBy: { volumeMl: 'asc' } } },
      });
    });

    await logAdminAction(req, 'UPDATE_PRODUCT', 'Product', updated.id, { name: updated.name });
    res.json({ product: updated });
  })
);

router.patch(
  '/:id/toggle',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) {
      throw new AppError(404, 'Produit introuvable.', 'PRODUCT_NOT_FOUND');
    }
    const updated = await prisma.product.update({
      where: { id: product.id },
      data: { isActive: !product.isActive },
    });
    await logAdminAction(req, 'TOGGLE_PRODUCT_ACTIVE', 'Product', product.id, {
      isActive: updated.isActive,
    });
    res.json({ product: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const usedInOrders = await prisma.orderItem.count({ where: { productId: req.params.id } });
    if (usedInOrders > 0) {
      // Conservation de l'historique comptable : on désactive au lieu de détruire les lignes de facture
      const archived = await prisma.product.update({
        where: { id: req.params.id },
        data: { isActive: false, isFeatured: false },
      });
      await logAdminAction(req, 'ARCHIVE_PRODUCT', 'Product', req.params.id, {
        reason: 'Lié à des commandes existantes',
      });
      return res.json({
        archived: true,
        product: archived,
        message: 'Produit archivé (désactivé) car il figure dans des commandes existantes.',
      });
    }

    await prisma.product.delete({ where: { id: req.params.id } });
    await logAdminAction(req, 'DELETE_PRODUCT', 'Product', req.params.id);
    res.json({ deleted: true });
  })
);

export default router;

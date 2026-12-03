import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { logAdminAction } from '../../middleware/audit';
import { manualAdjustStock } from '../../services/stock.service';
import { sanitizeText } from '../../utils/sanitize';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [products, movements] = await Promise.all([
      prisma.product.findMany({
        orderBy: { name: 'asc' },
        include: {
          category: { select: { name: true } },
          variants: { orderBy: { volumeMl: 'asc' } },
        },
      }),
      prisma.stockMovement.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { name: true, sku: true } },
          variant: { select: { label: true, sku: true } },
          order: { select: { orderNumber: true } },
          performedBy: { select: { fullName: true, email: true } },
        },
      }),
    ]);

    const inventory: Array<{
      productId: string;
      variantId: string | null;
      productName: string;
      variantLabel: string;
      sku: string;
      categoryName: string;
      stock: number;
      reservedStock: number;
      availableStock: number;
      lowStockThreshold: number;
      isLowStock: boolean;
    }> = [];

    for (const p of products) {
      if (p.variants.length > 0) {
        for (const v of p.variants) {
          const available = Math.max(0, v.stock - v.reservedStock);
          inventory.push({
            productId: p.id,
            variantId: v.id,
            productName: p.name,
            variantLabel: v.label,
            sku: v.sku,
            categoryName: p.category.name,
            stock: v.stock,
            reservedStock: v.reservedStock,
            availableStock: available,
            lowStockThreshold: v.lowStockThreshold,
            isLowStock: available <= v.lowStockThreshold,
          });
        }
      } else {
        const available = Math.max(0, p.stock - p.reservedStock);
        inventory.push({
          productId: p.id,
          variantId: null,
          productName: p.name,
          variantLabel: p.volume,
          sku: p.sku,
          categoryName: p.category.name,
          stock: p.stock,
          reservedStock: p.reservedStock,
          availableStock: available,
          lowStockThreshold: p.lowStockThreshold,
          isLowStock: available <= p.lowStockThreshold,
        });
      }
    }

    res.json({
      inventory,
      lowStockAlerts: inventory.filter((i) => i.isLowStock),
      movements,
    });
  })
);

const adjustSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional().nullable(),
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.coerce.number().int().min(0).max(100000),
  reason: z.string().min(3, 'Motif requis').max(300),
});

router.post(
  '/adjust',
  validateBody(adjustSchema),
  asyncHandler(async (req, res) => {
    const result = await manualAdjustStock({
      productId: req.body.productId,
      variantId: req.body.variantId ?? null,
      type: req.body.type,
      quantity: req.body.quantity,
      reason: sanitizeText(req.body.reason),
      performedByUserId: req.user!.id,
    });

    await logAdminAction(req, 'STOCK_ADJUSTMENT', 'Product', req.body.productId, {
      variantId: req.body.variantId ?? null,
      type: req.body.type,
      quantity: req.body.quantity,
      reason: req.body.reason,
    });

    res.status(201).json(result);
  })
);

export default router;

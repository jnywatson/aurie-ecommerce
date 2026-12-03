import { NotificationType, Prisma, StockMovementType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { createAdminNotification } from './notification.service';

export interface StockOrderLine {
  productId: string;
  variantId?: string | null;
  quantity: number;
  productName?: string;
  variantLabel?: string;
}

type TxClient = Prisma.TransactionClient;

async function syncProductTotalsFromVariants(tx: TxClient, productId: string) {
  const variants = await tx.productVariant.findMany({
    where: { productId },
    select: { stock: true, reservedStock: true },
  });
  if (variants.length > 0) {
    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const totalReserved = variants.reduce((sum, v) => sum + v.reservedStock, 0);
    await tx.product.update({
      where: { id: productId },
      data: { stock: totalStock, reservedStock: totalReserved },
    });
  }
}

export async function reserveStockForOrder(
  tx: TxClient,
  orderId: string,
  items: StockOrderLine[],
  orderNumber: string
) {
  for (const item of items) {
    if (item.variantId) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        include: { product: { select: { name: true } } },
      });
      if (!variant) {
        throw new AppError(404, 'Format produit introuvable.', 'VARIANT_NOT_FOUND');
      }
      const available = variant.stock - variant.reservedStock;
      if (available < item.quantity) {
        throw new AppError(
          409,
          `Stock insuffisant pour ${variant.product.name} (${variant.label}). Disponible : ${Math.max(0, available)}.`,
          'INSUFFICIENT_STOCK'
        );
      }
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { reservedStock: { increment: item.quantity } },
      });
      await syncProductTotalsFromVariants(tx, variant.productId);
      await tx.stockMovement.create({
        data: {
          productId: variant.productId,
          variantId: variant.id,
          orderId,
          type: StockMovementType.RESERVATION,
          quantity: -item.quantity,
          previousStock: available,
          newStock: available - item.quantity,
          reason: `Réservation commande ${orderNumber}`,
        },
      });
    } else {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) {
        throw new AppError(404, 'Produit introuvable.', 'PRODUCT_NOT_FOUND');
      }
      const available = product.stock - product.reservedStock;
      if (available < item.quantity) {
        throw new AppError(
          409,
          `Stock insuffisant pour ${product.name}. Disponible : ${Math.max(0, available)}.`,
          'INSUFFICIENT_STOCK'
        );
      }
      await tx.product.update({
        where: { id: product.id },
        data: { reservedStock: { increment: item.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          productId: product.id,
          orderId,
          type: StockMovementType.RESERVATION,
          quantity: -item.quantity,
          previousStock: available,
          newStock: available - item.quantity,
          reason: `Réservation commande ${orderNumber}`,
        },
      });
    }
  }
}

export async function deductStockForOrder(
  tx: TxClient,
  orderId: string,
  items: StockOrderLine[],
  orderNumber: string,
  wasReserved: boolean,
  performedByUserId?: string
) {
  for (const item of items) {
    if (item.variantId) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        include: { product: { select: { name: true } } },
      });
      if (!variant) continue;

      if (!wasReserved && variant.stock - variant.reservedStock < item.quantity) {
        throw new AppError(
          409,
          `Stock insuffisant pour confirmer ${variant.product.name} (${variant.label}).`,
          'INSUFFICIENT_STOCK'
        );
      }

      const newStock = Math.max(0, variant.stock - item.quantity);
      const newReserved = wasReserved
        ? Math.max(0, variant.reservedStock - item.quantity)
        : variant.reservedStock;

      await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: newStock, reservedStock: newReserved },
      });
      await syncProductTotalsFromVariants(tx, variant.productId);

      await tx.stockMovement.create({
        data: {
          productId: variant.productId,
          variantId: variant.id,
          orderId,
          type: StockMovementType.OUT,
          quantity: -item.quantity,
          previousStock: variant.stock,
          newStock,
          reason: `Sortie stock commande confirmée ${orderNumber}`,
          performedByUserId,
        },
      });

      if (newStock <= variant.lowStockThreshold) {
        await createAdminNotification(
          {
            type: NotificationType.LOW_STOCK,
            title: 'Alerte stock faible',
            message: `${variant.product.name} (${variant.label}) n’a plus que ${newStock} unité(s) en stock.`,
            link: '/aurie/stock',
          },
          tx
        );
      }
    } else {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) continue;

      if (!wasReserved && product.stock - product.reservedStock < item.quantity) {
        throw new AppError(
          409,
          `Stock insuffisant pour confirmer ${product.name}.`,
          'INSUFFICIENT_STOCK'
        );
      }

      const newStock = Math.max(0, product.stock - item.quantity);
      const newReserved = wasReserved
        ? Math.max(0, product.reservedStock - item.quantity)
        : product.reservedStock;

      await tx.product.update({
        where: { id: product.id },
        data: { stock: newStock, reservedStock: newReserved },
      });

      await tx.stockMovement.create({
        data: {
          productId: product.id,
          orderId,
          type: StockMovementType.OUT,
          quantity: -item.quantity,
          previousStock: product.stock,
          newStock,
          reason: `Sortie stock commande confirmée ${orderNumber}`,
          performedByUserId,
        },
      });

      if (newStock <= product.lowStockThreshold) {
        await createAdminNotification(
          {
            type: NotificationType.LOW_STOCK,
            title: 'Alerte stock faible',
            message: `${product.name} n’a plus que ${newStock} unité(s) en stock.`,
            link: '/aurie/stock',
          },
          tx
        );
      }
    }
  }
}

export async function releaseStockForOrder(
  tx: TxClient,
  orderId: string,
  items: StockOrderLine[],
  orderNumber: string,
  currentStockStatus: 'RESERVED' | 'DEDUCTED',
  reason: string,
  performedByUserId?: string
) {
  for (const item of items) {
    if (item.variantId) {
      const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
      if (!variant) continue;

      if (currentStockStatus === 'RESERVED') {
        const prevAvailable = variant.stock - variant.reservedStock;
        const newReserved = Math.max(0, variant.reservedStock - item.quantity);
        await tx.productVariant.update({
          where: { id: variant.id },
          data: { reservedStock: newReserved },
        });
        await syncProductTotalsFromVariants(tx, variant.productId);
        await tx.stockMovement.create({
          data: {
            productId: variant.productId,
            variantId: variant.id,
            orderId,
            type: StockMovementType.RELEASE,
            quantity: item.quantity,
            previousStock: prevAvailable,
            newStock: variant.stock - newReserved,
            reason: `${reason} (${orderNumber})`,
            performedByUserId,
          },
        });
      } else {
        const newStock = variant.stock + item.quantity;
        await tx.productVariant.update({
          where: { id: variant.id },
          data: { stock: newStock },
        });
        await syncProductTotalsFromVariants(tx, variant.productId);
        await tx.stockMovement.create({
          data: {
            productId: variant.productId,
            variantId: variant.id,
            orderId,
            type: StockMovementType.RETURN,
            quantity: item.quantity,
            previousStock: variant.stock,
            newStock,
            reason: `${reason} (${orderNumber})`,
            performedByUserId,
          },
        });
      }
    } else {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) continue;

      if (currentStockStatus === 'RESERVED') {
        const prevAvailable = product.stock - product.reservedStock;
        const newReserved = Math.max(0, product.reservedStock - item.quantity);
        await tx.product.update({
          where: { id: product.id },
          data: { reservedStock: newReserved },
        });
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            orderId,
            type: StockMovementType.RELEASE,
            quantity: item.quantity,
            previousStock: prevAvailable,
            newStock: product.stock - newReserved,
            reason: `${reason} (${orderNumber})`,
            performedByUserId,
          },
        });
      } else {
        const newStock = product.stock + item.quantity;
        await tx.product.update({
          where: { id: product.id },
          data: { stock: newStock },
        });
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            orderId,
            type: StockMovementType.RETURN,
            quantity: item.quantity,
            previousStock: product.stock,
            newStock,
            reason: `${reason} (${orderNumber})`,
            performedByUserId,
          },
        });
      }
    }
  }
}

export async function manualAdjustStock(params: {
  productId: string;
  variantId?: string | null;
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  reason: string;
  performedByUserId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    if (params.variantId) {
      const variant = await tx.productVariant.findUnique({
        where: { id: params.variantId },
        include: { product: { select: { name: true } } },
      });
      if (!variant || variant.productId !== params.productId) {
        throw new AppError(404, 'Format produit introuvable.', 'VARIANT_NOT_FOUND');
      }

      let newStock: number;
      let delta: number;
      if (params.type === 'IN') {
        delta = Math.abs(params.quantity);
        newStock = variant.stock + delta;
      } else if (params.type === 'OUT') {
        delta = -Math.abs(params.quantity);
        newStock = variant.stock + delta;
      } else {
        newStock = params.quantity;
        delta = newStock - variant.stock;
      }

      if (newStock < variant.reservedStock) {
        throw new AppError(
          400,
          `Impossible de définir un stock (${newStock}) inférieur au stock réservé (${variant.reservedStock}).`,
          'INVALID_STOCK_LEVEL'
        );
      }

      const updated = await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: newStock },
      });
      await syncProductTotalsFromVariants(tx, variant.productId);

      const movement = await tx.stockMovement.create({
        data: {
          productId: variant.productId,
          variantId: variant.id,
          type: params.type,
          quantity: delta,
          previousStock: variant.stock,
          newStock,
          reason: params.reason,
          performedByUserId: params.performedByUserId,
        },
      });

      if (newStock <= variant.lowStockThreshold) {
        await createAdminNotification(
          {
            type: NotificationType.LOW_STOCK,
            title: 'Alerte stock faible',
            message: `${variant.product.name} (${variant.label}) : ${newStock} unité(s) restante(s).`,
            link: '/aurie/stock',
          },
          tx
        );
      }

      return { updated, movement };
    } else {
      const product = await tx.product.findUnique({ where: { id: params.productId } });
      if (!product) {
        throw new AppError(404, 'Produit introuvable.', 'PRODUCT_NOT_FOUND');
      }

      let newStock: number;
      let delta: number;
      if (params.type === 'IN') {
        delta = Math.abs(params.quantity);
        newStock = product.stock + delta;
      } else if (params.type === 'OUT') {
        delta = -Math.abs(params.quantity);
        newStock = product.stock + delta;
      } else {
        newStock = params.quantity;
        delta = newStock - product.stock;
      }

      if (newStock < product.reservedStock) {
        throw new AppError(
          400,
          `Impossible de définir un stock (${newStock}) inférieur au stock réservé (${product.reservedStock}).`,
          'INVALID_STOCK_LEVEL'
        );
      }

      const updated = await tx.product.update({
        where: { id: product.id },
        data: { stock: newStock },
      });

      const movement = await tx.stockMovement.create({
        data: {
          productId: product.id,
          type: params.type,
          quantity: delta,
          previousStock: product.stock,
          newStock,
          reason: params.reason,
          performedByUserId: params.performedByUserId,
        },
      });

      if (newStock <= product.lowStockThreshold) {
        await createAdminNotification(
          {
            type: NotificationType.LOW_STOCK,
            title: 'Alerte stock faible',
            message: `${product.name} : ${newStock} unité(s) restante(s).`,
            link: '/aurie/stock',
          },
          tx
        );
      }

      return { updated, movement };
    }
  });
}

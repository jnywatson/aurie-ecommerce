import { Router } from 'express';
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { logAdminAction } from '../../middleware/audit';
import { updateOrderStatus } from '../../services/order.service';
import { renderInvoiceHtml } from '../../services/invoice.service';
import { exportOrdersToCsv, exportOrdersToXlsx } from '../../services/export.service';

const router = Router();

function buildOrderFilter(query: Record<string, unknown>): Prisma.OrderWhereInput {
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const status = typeof query.status === 'string' && query.status in OrderStatus ? (query.status as OrderStatus) : undefined;
  const paymentStatus =
    typeof query.paymentStatus === 'string' && query.paymentStatus in PaymentStatus
      ? (query.paymentStatus as PaymentStatus)
      : undefined;
  const paymentMethod =
    typeof query.paymentMethod === 'string' && query.paymentMethod in PaymentMethod
      ? (query.paymentMethod as PaymentMethod)
      : undefined;

  return {
    ...(status ? { status } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: 'insensitive' } },
            { customerName: { contains: search, mode: 'insensitive' } },
            { customerPhone: { contains: search, mode: 'insensitive' } },
            { city: { contains: search, mode: 'insensitive' } },
            { district: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = buildOrderFilter(req.query as Record<string, unknown>);
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ orders });
  })
);

router.get(
  '/export/csv',
  asyncHandler(async (req, res) => {
    const where = buildOrderFilter(req.query as Record<string, unknown>);
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
    const csv = exportOrdersToCsv(orders);
    await logAdminAction(req, 'EXPORT_ORDERS_CSV', 'Order', undefined, { count: orders.length });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aurie-commandes.csv"');
    res.send(csv);
  })
);

router.get(
  '/export/xlsx',
  asyncHandler(async (req, res) => {
    const where = buildOrderFilter(req.query as Record<string, unknown>);
    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
    const buffer = exportOrdersToXlsx(orders);
    await logAdminAction(req, 'EXPORT_ORDERS_XLSX', 'Order', undefined, { count: orders.length });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="aurie-commandes.xlsx"');
    res.send(buffer);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        customer: true,
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: { fullName: true, email: true } } },
        },
        stockMovements: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) {
      throw new AppError(404, 'Commande introuvable.', 'ORDER_NOT_FOUND');
    }
    res.json({ order });
  })
);

const updateStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  note: z.string().max(400).optional(),
  adminNotes: z.string().max(1000).optional(),
});

router.patch(
  '/:id/status',
  validateBody(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const updated = await updateOrderStatus({
      orderId: req.params.id,
      status: req.body.status,
      paymentStatus: req.body.paymentStatus,
      note: req.body.note,
      adminNotes: req.body.adminNotes,
      changedByUserId: req.user!.id,
    });
    await logAdminAction(req, 'UPDATE_ORDER_STATUS', 'Order', updated.id, {
      orderNumber: updated.orderNumber,
      status: updated.status,
      paymentStatus: updated.paymentStatus,
    });
    res.json({ order: updated });
  })
);

router.get(
  '/:id/invoice',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    });
    if (!order) {
      throw new AppError(404, 'Commande introuvable.', 'ORDER_NOT_FOUND');
    }
    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    if (!settings) {
      throw new AppError(500, 'Paramètres boutique introuvables.', 'SETTINGS_MISSING');
    }
    const html = renderInvoiceHtml(order, settings);
    await logAdminAction(req, 'GENERATE_INVOICE', 'Order', order.id, {
      orderNumber: order.orderNumber,
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  })
);

export default router;

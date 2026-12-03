import { Router } from 'express';
import { OrderStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { logAdminAction } from '../../middleware/audit';
import { sanitizeText } from '../../utils/sanitize';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const customers = await prisma.customer.findMany({
      where: search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { defaultCity: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            orderNumber: true,
            totalFcfa: true,
            status: true,
            paymentStatus: true,
            createdAt: true,
          },
        },
      },
    });

    const enriched = customers.map((c) => {
      const validOrders = c.orders.filter((o) => o.status !== OrderStatus.CANCELLED);
      const totalSpentFcfa = validOrders.reduce((sum, o) => sum + o.totalFcfa, 0);
      return {
        ...c,
        ordersCount: c.orders.length,
        totalSpentFcfa,
        lastOrderAt: c.orders[0]?.createdAt ?? null,
      };
    });

    res.json({ customers: enriched });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          include: { items: true, payments: true },
        },
      },
    });
    if (!customer) {
      throw new AppError(404, 'Client introuvable.', 'CUSTOMER_NOT_FOUND');
    }
    const totalSpentFcfa = customer.orders
      .filter((o) => o.status !== OrderStatus.CANCELLED)
      .reduce((sum, o) => sum + o.totalFcfa, 0);
    res.json({ customer: { ...customer, totalSpentFcfa } });
  })
);

router.patch(
  '/:id/notes',
  validateBody(z.object({ notes: z.string().max(1000).nullable() })),
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.update({
      where: { id: req.params.id },
      data: { notes: req.body.notes ? sanitizeText(req.body.notes) : null },
    });
    await logAdminAction(req, 'UPDATE_CUSTOMER_NOTES', 'Customer', customer.id);
    res.json({ customer });
  })
);

export default router;

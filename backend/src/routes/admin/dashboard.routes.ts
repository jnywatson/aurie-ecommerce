import { Router } from 'express';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../middleware/errorHandler';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const [orders, customersCount, products, recentOrders, unreadNotifications] = await Promise.all([
      prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.customer.count(),
      prisma.product.findMany({
        include: { variants: true },
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { items: true },
      }),
      prisma.adminNotification.count({ where: { isRead: false } }),
    ]);

    const nonCancelled = orders.filter((o) => o.status !== OrderStatus.CANCELLED);
    const totalRevenueFcfa = nonCancelled.reduce((sum, o) => sum + o.totalFcfa, 0);
    const todayOrders = nonCancelled.filter((o) => new Date(o.createdAt) >= startOfToday);
    const monthOrders = nonCancelled.filter((o) => new Date(o.createdAt) >= startOfMonth);

    const todaySalesFcfa = todayOrders.reduce((sum, o) => sum + o.totalFcfa, 0);
    const monthSalesFcfa = monthOrders.reduce((sum, o) => sum + o.totalFcfa, 0);

    const pendingOrdersCount = orders.filter(
      (o) =>
        o.status === OrderStatus.NEW ||
        o.status === OrderStatus.CONFIRMED ||
        o.status === OrderStatus.PREPARING
    ).length;

    const averageOrderValueFcfa =
      nonCancelled.length > 0 ? Math.round(totalRevenueFcfa / nonCancelled.length) : 0;

    // Top produits vendus
    const productSalesMap = new Map<
      string,
      { productId: string; name: string; quantitySold: number; revenueFcfa: number; imageUrl: string | null }
    >();
    for (const order of nonCancelled) {
      for (const item of order.items) {
        const current = productSalesMap.get(item.productId) ?? {
          productId: item.productId,
          name: item.productName,
          quantitySold: 0,
          revenueFcfa: 0,
          imageUrl: item.imageUrl,
        };
        current.quantitySold += item.quantity;
        current.revenueFcfa += item.totalFcfa;
        productSalesMap.set(item.productId, current);
      }
    }
    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenueFcfa - a.revenueFcfa)
      .slice(0, 6);

    // Série temporelle sur 30 jours (chiffre d'affaires & nombre de commandes)
    const dailyMap = new Map<string, { date: string; label: string; revenueFcfa: number; ordersCount: number }>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(thirtyDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      dailyMap.set(key, { date: key, label, revenueFcfa: 0, ordersCount: 0 });
    }
    for (const order of nonCancelled) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenueFcfa += order.totalFcfa;
        bucket.ordersCount += 1;
      }
    }
    const salesChart = Array.from(dailyMap.values());

    // Répartition par statut
    const statusBreakdown = Object.values(OrderStatus).map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    }));

    // Alertes stock faible
    const lowStockItems: Array<{
      productId: string;
      variantId: string | null;
      name: string;
      label: string;
      stock: number;
      reservedStock: number;
      availableStock: number;
      threshold: number;
    }> = [];

    for (const p of products) {
      if (p.variants.length > 0) {
        for (const v of p.variants) {
          const available = Math.max(0, v.stock - v.reservedStock);
          if (available <= v.lowStockThreshold) {
            lowStockItems.push({
              productId: p.id,
              variantId: v.id,
              name: p.name,
              label: v.label,
              stock: v.stock,
              reservedStock: v.reservedStock,
              availableStock: available,
              threshold: v.lowStockThreshold,
            });
          }
        }
      } else {
        const available = Math.max(0, p.stock - p.reservedStock);
        if (available <= p.lowStockThreshold) {
          lowStockItems.push({
            productId: p.id,
            variantId: null,
            name: p.name,
            label: p.volume,
            stock: p.stock,
            reservedStock: p.reservedStock,
            availableStock: available,
            threshold: p.lowStockThreshold,
          });
        }
      }
    }

    res.json({
      kpis: {
        totalRevenueFcfa,
        todaySalesFcfa,
        todayOrdersCount: todayOrders.length,
        monthSalesFcfa,
        monthOrdersCount: monthOrders.length,
        totalOrdersCount: orders.length,
        pendingOrdersCount,
        customersCount,
        averageOrderValueFcfa,
        lowStockCount: lowStockItems.length,
        unreadNotifications,
      },
      topProducts,
      salesChart,
      statusBreakdown,
      lowStockItems,
      recentOrders,
    });
  })
);

export default router;

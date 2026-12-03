import { Router } from 'express';
import authRoutes from './auth.routes';
import storefrontRoutes from './storefront.routes';
import ordersRoutes from './orders.routes';
import paymentsRoutes from './payments.routes';
import adminRoutes from './admin';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'AURIE E-Commerce API',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/storefront', storefrontRoutes);
router.use('/orders', ordersRoutes);
router.use('/payments', paymentsRoutes);
router.use('/admin', adminRoutes);

export default router;

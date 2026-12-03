import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth';
import dashboardRoutes from './dashboard.routes';
import productsRoutes from './products.routes';
import ordersRoutes from './orders.routes';
import stockRoutes from './stock.routes';
import customersRoutes from './customers.routes';
import marketingRoutes from './marketing.routes';
import settingsRoutes from './settings.routes';

const router = Router();

router.use(authenticate, requireAdmin);

router.use('/dashboard', dashboardRoutes);
router.use('/products', productsRoutes);
router.use('/orders', ordersRoutes);
router.use('/stock', stockRoutes);
router.use('/customers', customersRoutes);
router.use('/marketing', marketingRoutes);
router.use('/settings', settingsRoutes);

export default router;

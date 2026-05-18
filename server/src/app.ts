import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';

// Routes
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import bookRoutes from './routes/book.routes';
import cartRoutes from './routes/cart.routes';
import orderRoutes from './routes/order.routes';
import voucherRoutes from './routes/voucher.routes';
import reviewRoutes from './routes/review.routes';
import walletRoutes from './routes/wallet.routes';
import userRoutes from './routes/user.routes';
import adminBookRoutes from './routes/admin/book.routes';
import adminCategoryRoutes from './routes/admin/category.routes';
import adminOrderRoutes from './routes/admin/order.routes';
import adminCustomerRoutes from './routes/admin/customer.routes';
import adminPromotionRoutes from './routes/admin/promotion.routes';
import adminReturnRoutes from './routes/admin/return.routes';
import adminLogRoutes from './routes/admin/log.routes';
import adminUserRoutes from './routes/admin/user.routes';
import adminInventoryRoutes from './routes/admin/inventory.routes';
import adminDashboardRoutes from './routes/admin/dashboard.routes';

dotenv.config();

const app = express();

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files (uploads)
app.use('/uploads', express.static('uploads'));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vouchers', voucherRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/user', userRoutes);

// Admin Routes
app.use('/api/admin/books', adminBookRoutes);
app.use('/api/admin/categories', adminCategoryRoutes);
app.use('/api/admin/orders', adminOrderRoutes);
app.use('/api/admin/customers', adminCustomerRoutes);
app.use('/api/admin/promotions', adminPromotionRoutes);
app.use('/api/admin/returns', adminReturnRoutes);
app.use('/api/admin/inventory', adminInventoryRoutes);
app.use('/api/admin/logs', adminLogRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('❌ Error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

export default app;

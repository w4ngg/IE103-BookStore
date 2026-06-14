import app from './app';
import { connectDB } from './config/db';
import { validateEnvironment } from './config/env';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT || 5001);

const startServer = async () => {
  validateEnvironment();
  await connectDB();

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📚 Bookstore API ready`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

/**
 * Script: Xóa toàn bộ sách test + reset dữ liệu liên quan
 * Chạy: npx ts-node src/scripts/reset-books.ts
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function resetBooks() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing required environment variable MONGODB_URI');
  }

  await mongoose.connect(uri);
  console.log('✅ Connected to MongoDB');

  const db = mongoose.connection.db!;

  // 1. Xóa toàn bộ sách
  const bookResult = await db.collection('books').deleteMany({});
  console.log(`📚 Đã xóa ${bookResult.deletedCount} sách`);

  // 2. Xóa reviews liên quan
  const reviewResult = await db.collection('reviews').deleteMany({});
  console.log(`⭐ Đã xóa ${reviewResult.deletedCount} đánh giá`);

  // 3. Xóa flash sale items (vì bookId không còn tồn tại)
  const flashResult = await db.collection('flashsales').deleteMany({});
  console.log(`⚡ Đã xóa ${flashResult.deletedCount} flash sales`);

  // 4. Xóa deal hot
  const dealResult = await db.collection('dealhots').deleteMany({});
  console.log(`🔥 Đã xóa ${dealResult.deletedCount} deal hots`);

  // 5. Drop index isbn cũ (nếu có conflict null)
  try {
    await db.collection('books').dropIndex('isbn_1');
    console.log('🗑️  Đã xóa index isbn_1 cũ');
  } catch { console.log('ℹ️  Index isbn_1 chưa tồn tại'); }

  console.log('\n🎉 Reset hoàn tất! Sẵn sàng import dữ liệu mới.');
  await mongoose.disconnect();
}

resetBooks().catch(console.error);

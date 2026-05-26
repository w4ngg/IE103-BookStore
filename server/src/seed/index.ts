import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';

import User from '../models/User';
import Category from '../models/Category';
import Book from '../models/Book';
import Voucher from '../models/Voucher';
import FlashSale from '../models/FlashSale';
import DealHotItem from '../models/DealHotItem';
import Wallet from '../models/Wallet';
import Review from '../models/Review';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const MONGODB_URI = process.env.MONGODB_URI;

const seedData = async () => {
  try {
    if (!MONGODB_URI) {
      throw new Error('Missing required environment variable MONGODB_URI');
    }

    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected. Clearing old data...');

    await Promise.all([
      User.deleteMany({}),
      Category.deleteMany({}),
      Book.deleteMany({}),
      Voucher.deleteMany({}),
      FlashSale.deleteMany({}),
      DealHotItem.deleteMany({}),
      Wallet.deleteMany({}),
      Review.deleteMany({}),
    ]);

    console.log('Old data cleared. Seeding new data...');

    // 1. Admins & Users
    const passwordHash = await bcrypt.hash('123456', 10);
    const usersData = [
      { phone: '0900000000', passwordHash, fullName: 'Super Admin', role: 'super_admin' },
      { phone: '0900000001', passwordHash, fullName: 'Admin 1', role: 'admin' },
      { phone: '0900000002', passwordHash, fullName: 'Admin 2', role: 'admin' },
      { phone: '0910000001', passwordHash, fullName: 'User Thân Thiết', role: 'user', membershipTier: 'than_thiet', membershipPoints: 50 },
      { phone: '0910000002', passwordHash, fullName: 'User Bạc', role: 'user', membershipTier: 'bac', membershipPoints: 200 },
      { phone: '0910000003', passwordHash, fullName: 'User Vàng', role: 'user', membershipTier: 'vang', membershipPoints: 1000 },
      { phone: '0910000004', passwordHash, fullName: 'User Kim Cương', role: 'user', membershipTier: 'kim_cuong', membershipPoints: 3000 },
    ];
    const users = await User.insertMany(usersData);
    
    // Create wallets for users
    const userDocs = users.filter(u => u.role === 'user');
    for (const user of userDocs) {
      let principalBalance = 0;
      let bonusBalance = 0;
      if (user.membershipTier === 'vang') {
        principalBalance = 500000;
      } else if (user.membershipTier === 'kim_cuong') {
        principalBalance = 1000000;
        bonusBalance = 200000;
      }
      await Wallet.create({ userId: user._id, principalBalance, bonusBalance });
    }

    // 2. Categories
    const categoriesData = [
      { name: 'Văn học VN', slug: 'van-hoc-vn', level: 0 },
      { name: 'Văn học nước ngoài', slug: 'van-hoc-nuoc-ngoai', level: 0 },
      { name: 'Kinh tế', slug: 'kinh-te', level: 0 },
      { name: 'Self-help', slug: 'self-help', level: 0 },
      { name: 'Thiếu nhi', slug: 'thieu-nhi', level: 0 },
      { name: 'Manga - Comic', slug: 'manga-comic', level: 0 }
    ];
    const rootCats = await Category.insertMany(categoriesData);

    // 3. Books
    const booksData = [];
    for (let i = 1; i <= 25; i++) {
      const cat = rootCats[i % rootCats.length];
      const listPrice = Math.floor(Math.random() * 10 + 5) * 10000; // 50k - 150k
      const discountPercent = Math.floor(Math.random() * 5) * 10; // 0, 10, 20, 30, 40
      booksData.push({
        title: `Sách mẫu ${i} - ${cat.name}`,
        slug: `sach-mau-${i}`,
        author: `Tác giả ${i % 5}`,
        categoryId: cat._id,
        listPrice,
        discountPercent,
        finalPrice: Math.round(listPrice * (1 - discountPercent / 100)),
        stockQuantity: 100,
        soldQuantity: Math.floor(Math.random() * 50),
        isActive: true,
        coverImageUrl: 'https://via.placeholder.com/200x300?text=Book+Cover',
        description: 'Đây là mô tả sách mẫu phục vụ cho việc test hệ thống.'
      });
    }
    const books = await Book.insertMany(booksData);

    // 4. Vouchers
    const now = new Date();
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const vouchersData = [
      { code: 'WELCOME10', type: 'product', discountType: 'percent', discountValue: 10, minOrderValue: 100000, validFrom: now, validTo: nextMonth, isPublic: true },
      { code: 'FREESHIP', type: 'shipping', discountType: 'fixed', discountValue: 30000, minOrderValue: 200000, validFrom: now, validTo: nextMonth, isPublic: true },
      { code: 'VIPBOOK2025', type: 'product', discountType: 'percent', discountValue: 20, minOrderValue: 300000, minMembershipTier: 'vang', validFrom: now, validTo: nextMonth, isPublic: false },
    ];
    await Voucher.insertMany(vouchersData);

    // 5. Flash Sale & Deal Hot
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    await FlashSale.create({
      title: 'Flash Sale Cuối Tuần',
      startTime: now,
      endTime: tomorrow,
      isActive: true,
      items: [
        { bookId: books[0]._id, salePrice: Math.floor(books[0].listPrice * 0.5), quantityLimit: 50, soldCount: 10, sortOrder: 1 },
        { bookId: books[1]._id, salePrice: Math.floor(books[1].listPrice * 0.5), quantityLimit: 50, soldCount: 5, sortOrder: 2 }
      ]
    });

    await DealHotItem.insertMany([
      { bookId: books[2]._id, displayOrder: 1 },
      { bookId: books[3]._id, displayOrder: 2 },
      { bookId: books[4]._id, displayOrder: 3 }
    ]);

    // 6. Reviews
    await Review.create({
      bookId: books[0]._id,
      userId: userDocs[0]._id,
      rating: 5,
      title: 'Sách rất hay',
      content: 'Nội dung sâu sắc, bìa đẹp.',
      isVerifiedPurchase: true
    });
    // Update book avgRating
    await Book.findByIdAndUpdate(books[0]._id, { avgRating: 5, reviewCount: 1 });

    console.log('✅ Mock data seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

seedData();

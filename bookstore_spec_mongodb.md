# 📚 Hệ thống Website Bán Sách — Tài liệu Đặc tả Tính năng Đầy đủ

> **Kiến trúc**: Monolith (khuyến nghị giai đoạn đầu). Frontend: Next.js 14+ (App Router). Backend: Node.js + Express.js. DB: MongoDB + Mongoose. Cache: Redis. Payment: VNPAY. Storage: S3-compatible (AWS S3 / MinIO). Auth: JWT + Refresh Token.

---

## 🔧 KHUYẾN NGHỊ TECH STACK CHI TIẾT

### Frontend
| Công nghệ | Phiên bản | Mục đích |
|---|---|---|
| **Next.js** | 14+ (App Router) | SSR/SSG, SEO tốt cho trang sản phẩm, routing |
| **TypeScript** | 5+ | Type-safe, giảm bug runtime |
| **Tailwind CSS** | 3+ | Styling nhanh, responsive |
| **Zustand** hoặc **Redux Toolkit** | — | State management (giỏ hàng, auth) |
| **React Query (TanStack Query)** | 5+ | Data fetching, caching, optimistic updates |
| **React Hook Form + Zod** | — | Form validation |
| **Swiper.js** | — | Carousel/slider sản phẩm |
| **Socket.io-client** | — | Real-time countdown flash sale, thông báo |

### Backend
| Công nghệ | Phiên bản | Mục đích |
|---|---|---|
| **Node.js** | 20 LTS | Runtime |
| **Express.js** | 4+ | HTTP framework |
| **TypeScript** | 5+ | Type-safe backend |
| **Mongoose** | 8+ | MongoDB ODM |
| **Redis (ioredis)** | — | Session, cache, rate limiting, flash sale countdown |
| **JWT (jsonwebtoken)** | — | Authentication |
| **bcryptjs** | — | Hash mật khẩu |
| **Multer + AWS SDK v3** | — | Upload ảnh lên S3 |
| **node-cron** | — | Scheduler (flash sale auto activate/deactivate) |
| **Socket.io** | — | Real-time events |
| **Joi hoặc Zod** | — | Request validation |
| **Helmet + cors + express-rate-limit** | — | Security middleware |
| **Winston + Morgan** | — | Logging |

### Database & Infra
| Công nghệ | Mục đích |
|---|---|
| **MongoDB Atlas** hoặc self-hosted | Database chính |
| **Redis Cloud** hoặc self-hosted | Cache, session store, rate limiter |
| **AWS S3 / MinIO / Cloudinary** | Lưu trữ ảnh sách, avatar |
| **VNPAY Sandbox** | Cổng thanh toán |
| **Docker + Docker Compose** | Containerize toàn bộ |
| **Nginx** | Reverse proxy, SSL |

### Cấu trúc thư mục khuyến nghị (Backend)

```
server/
├── src/
│   ├── config/          # db.ts, redis.ts, s3.ts, vnpay.ts
│   ├── models/          # Mongoose schemas (1 file/model)
│   ├── routes/          # Express routers
│   ├── controllers/     # Request handlers
│   ├── services/        # Business logic
│   ├── middlewares/      # auth, role, validate, upload
│   ├── utils/           # helpers, constants, enums
│   ├── jobs/            # Cron jobs (flash sale scheduler, switch from unsuccessful_delivery → delivering after 1 day)
│   ├── socket/          # Socket.io handlers
│   └── app.ts           # Express app setup
├── .env
├── docker-compose.yml
└── package.json
```

### Cấu trúc thư mục khuyến nghị (Frontend)

```
client/
├── src/
│   ├── app/             # Next.js App Router pages
│   │   ├── (public)/    # Layout cho trang công khai
│   │   ├── (auth)/      # Layout cho login/register
│   │   ├── account/     # User dashboard
│   │   └── admin/       # Admin dashboard
│   ├── components/      # Reusable components
│   │   ├── ui/          # Button, Input, Modal, Badge...
│   │   ├── product/     # ProductCard, ProductGallery...
│   │   ├── cart/        # CartItem, CartSummary...
│   │   └── layout/      # Header, Footer, Sidebar...
│   ├── hooks/           # Custom hooks
│   ├── lib/             # API client, utils
│   ├── stores/          # Zustand stores
│   └── types/           # TypeScript interfaces
├── public/
└── package.json
```

---

## MỤC LỤC

1. [Phân quyền & Vai trò](#1-phân-quyền--vai-trò)
2. [Database Schema (MongoDB + Mongoose)](#2-database-schema-mongodb--mongoose)
3. [Trang Công Khai (Public / Guest)](#3-trang-công-khai-public--guest)
4. [Tài khoản Người Dùng (User)](#4-tài-khoản-người-dùng-user)
5. [Giỏ Hàng & Thanh Toán](#5-giỏ-hàng--thanh-toán)
6. [Quản Lý & Tra Cứu Đơn Hàng (User / Guest)](#6-quản-lý--tra-cứu-đơn-hàng-user--guest)
7. [Admin — Kho Hàng](#7-admin--kho-hàng)
8. [Admin — Khuyến Mãi](#8-admin--khuyến-mãi)
9. [Admin — Đơn Hàng](#9-admin--đơn-hàng)
10. [Admin — Khách Hàng & Trả Hàng](#10-admin--khách-hàng--trả-hàng)
11. [Admin — Log & Báo Cáo](#11-admin--log--báo-cáo)
12. [Luồng Nghiệp Vụ Quan Trọng](#12-luồng-nghiệp-vụ-quan-trọng)
13. [Các Trang & Chi tiết UI Từng Trang](#13-các-trang--chi-tiết-ui-từng-trang)

---

## 1. Phân Quyền & Vai Trò

### 1.1 Bảng Vai Trò

| Role | Mô tả | Giới hạn |
|---|---|---|
| `guest` (invalid_user) | Chưa đăng nhập | Xem sách, thêm giỏ hàng, thanh toán COD lẫn VNPAY, khi muốn hoàn trả hoặc cancel thì admin sẽ liên lạc thủ công qua sdt, không dùng ví |
| `user` | Đã đăng nhập | Toàn bộ tính năng người dùng: voucher, ví, hội viên, lịch sử |
| `admin` | Quản trị viên cấp thường | Quản lý kho, đơn hàng, khuyến mãi, khách hàng. Không xem log tổng |
| `super_admin` | Quản trị viên cấp cao | Toàn bộ quyền admin + xem/tạo admin + xem admin log |

### 1.2 Quy tắc Phân Quyền Chi Tiết

- `super_admin` có thể tạo tài khoản `admin` mới, vô hiệu hóa/kích hoạt admin.
- Mỗi `admin` chỉ thấy các phần được phân quyền (có thể mở rộng sau).
- `guest` được tạo `guest_session` lưu trong cookie/localStorage để track giỏ hàng, lịch sử click.
- `guest` mua hàng bằng COD → Admin quản lý thủ công. Hủy đơn → Admin xử lý và liên lạc lại.
- `guest` dùng được public voucher, không có ví, không có điểm hội viên, theo dõi đơn hàng bằng module `Tra cứu đơn hàng`.
- `user` và `guest` đều thấy các mã voucher công khai  

---

## 2. Database Schema (MongoDB + Mongoose)

> **Quy ước chung:**
> - MongoDB tự tạo `_id` (ObjectId) cho mỗi document — không cần khai báo UUID.
> - Sử dụng `timestamps: true` trong schema options để tự động tạo `createdAt` và `updatedAt`.
> - Các trường enum sử dụng `enum` validator của Mongoose.
> - Quan hệ giữa các collection dùng `mongoose.Schema.Types.ObjectId` + `ref`.
> - Index được khai báo ở cuối mỗi schema.

---

### 2.1 User

```javascript
// models/User.js
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  phone: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    match: /^(0[3|5|7|8|9])\d{8}$/    // validate SĐT Việt Nam 
  },
  passwordHash: {
    type: String,
    required: true
  },
  fullName: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    sparse: true                        // cho phép null nhưng nếu có thì unique
  },
  avatarUrl: String,
  role: {
    type: String,
    enum: ['user', 'admin', 'super_admin'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  membershipPoints: {
    type: Number,
    default: 0
  },
  membershipTier: {
    type: String,
    enum: ['than_thiet', 'bac', 'vang', 'kim_cuong'],
    default: 'than_thiet'
  },
  
  preferences: {
    type: [String],                     // mảng slug thể loại yêu thích
    default: []
  },
  refreshToken: String                  // lưu refresh token hiện tại
}, {
  timestamps: true
});

// Indexes
userSchema.index({ phone: 1 }, { unique: true });
userSchema.index({ role: 1 });
userSchema.index({ membershipTier: 1 });

module.exports = mongoose.model('User', userSchema);
```

---

### 2.2 Guest Session

```javascript
// models/GuestSession.js
const mongoose = require('mongoose');

const guestSessionSchema = new mongoose.Schema({
  sessionToken: {
    type: String,
    required: true,
    unique: true
  },
  phone: String,                        // nhập khi checkout
  email: { type: String, default: null },
  fullName: String,
  address: String,
  clickHistory: [{
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'Book' },
    clickedAt: { type: Date, default: Date.now }
  }],
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }    // TTL index — MongoDB tự xóa khi hết hạn
  }
}, {
  timestamps: true
});

guestSessionSchema.index({ sessionToken: 1 }, { unique: true });

module.exports = mongoose.model('GuestSession', guestSessionSchema);
```

---

### 2.3 Address

```javascript
// models/Address.js
const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  label: String,                        // 'Nhà', 'Công ty',...
  recipientName: {
    type: String,
    required: true
  },
  phone: {
    type: String,
    required: true
  },
  province: {
    type: String,
    required: true
  },
  district: {
    type: String,
    required: true
  },
  ward: {
    type: String,
    required: true
  },
  streetAddress: {
    type: String,
    required: true
  },
  isDefault: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

addressSchema.index({ userId: 1 });

module.exports = mongoose.model('Address', addressSchema);
```

---

### 2.4 Category (Phân tầng thể loại)

```javascript
// models/Category.js
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null                       // null = root category
  },
  level: {
    type: Number,
    default: 0                          // 0=root, 1=sub, 2=sub-sub
  },
  imageUrl: String,
  sortOrder: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Ví dụ: Văn học > Văn học Việt Nam > Truyện ngắn
categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ parentId: 1 });
categorySchema.index({ level: 1, sortOrder: 1 });

module.exports = mongoose.model('Category', categorySchema);
```

---

### 2.5 Book (Sản phẩm)

```javascript
// models/Book.js
const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  author: String,
  translator: String,
  publisher: String,                    // nhà xuất bản
  publishingHouse: String,              // nhà phát hành
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  coverType: {
    type: String,
    enum: ['bi_mem', 'bi_cung', 'bi_gap']
  },
  pages: Number,
  dimensions: String,                   // 'H x W cm'
  weightGrams: Number,
  isbn: String,
  releaseDate: Date,
  description: String,
  coverImageUrl: String,
  images: {
    type: [String],                     // mảng URL ảnh
    default: []
  },
  costPrice: {
    type: Number,                       // giá vốn (chỉ admin thấy)
    default: 0
  },
  listPrice: {
    type: Number,                       // giá bán gốc A'
    required: true
  },
  discountPercent: {
    type: Number,                       // % giảm giá → A''
    default: 0,
    min: 0,
    max: 100
  },
  // finalPrice được tính qua pre-save hook
  finalPrice: {
    type: Number                        // A = A' * (1 - discount/100)
  },
  stockQuantity: {
    type: Number,
    default: 0,
    min: 0
  },
  soldQuantity: {
    type: Number,
    default: 0,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  // Denormalized rating để query nhanh
  avgRating: {
    type: Number,
    default: 0
  },
  reviewCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Auto tính finalPrice trước khi save
bookSchema.pre('save', function(next) {
  this.finalPrice = Math.round(this.listPrice * (1 - this.discountPercent / 100));
  next();
});

// Indexes
bookSchema.index({ slug: 1 }, { unique: true });
bookSchema.index({ categoryId: 1, isActive: 1});
bookSchema.index({ isActive: 1, isFeatured: 1 });
bookSchema.index({ soldQuantity: -1 });                // sách bán chạy
bookSchema.index({ releaseDate: -1 });                  // sách mới
bookSchema.index({ finalPrice: 1 });                    // sort theo giá
bookSchema.index({ title: 'text', author: 'text' });    // full-text search

module.exports = mongoose.model('Book', bookSchema);
```

---

### 2.6 Book Click History

```javascript
// models/BookClickHistory.js
const mongoose = require('mongoose');

const bookClickHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  sessionToken: {
    type: String,
    default: null
  },
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  clickedAt: {
    type: Date,
    default: Date.now
  }
});

bookClickHistorySchema.index({ userId: 1, clickedAt: -1 });
bookClickHistorySchema.index({ sessionToken: 1, clickedAt: -1 });
bookClickHistorySchema.index({ bookId: 1 });

module.exports = mongoose.model('BookClickHistory', bookClickHistorySchema);
```

---

### 2.7 Review

```javascript
// models/Review.js
const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  title: String,
  content: String,
  images: {
    type: [String],
    default: []
  },
  helpfulCount: {
    type: Number,
    default: 0
  },
  isVerifiedPurchase: {
    type: Boolean,
    default: false
  },
  isApproved: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

reviewSchema.index({ bookId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1 });
// Mỗi user chỉ review 1 lần cho 1 sách
reviewSchema.index({ bookId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
```

---

### 2.8 Flash Sale

```javascript
// models/FlashSale.js
const mongoose = require('mongoose');

const flashSaleItemSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  salePrice: {
    type: Number,
    required: true                      // giá trong flash sale
  },
  discountPercent: Number,
  quantityLimit: Number,                // giới hạn số lượng trong flash sale
  soldCount: {
    type: Number,
    default: 0
  },
  sortOrder: {
    type: Number,
    default: 0
  }
});

const flashSaleSchema = new mongoose.Schema({
  flashSaleId: {
    type: String
  },
  title: {
    type: String,
    required: true
  },
  startTime: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  items: [flashSaleItemSchema],         // embed trực tiếp — không cần collection riêng
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

flashSaleSchema.index({ startTime: 1, endTime: 1 });
flashSaleSchema.index({ isActive: 1 });
flashSaleSchema.index({ 'items.bookId': 1 });

module.exports = mongoose.model('FlashSale', flashSaleSchema);
```

---

### 2.9 Deal Hot

```javascript
// models/DealHotItem.js
const mongoose = require('mongoose');

const dealHotItemSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  displayOrder: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  addedAt: {
    type: Date,
    default: Date.now
  }
});

dealHotItemSchema.index({ isActive: 1, displayOrder: 1 });

module.exports = mongoose.model('DealHotItem', dealHotItemSchema);
```

---

### 2.10 Voucher

```javascript
// models/Voucher.js
const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  name: String,
  description: String,
  type: {
    type: String,
    enum: ['product', 'shipping'],      // giảm sản phẩm hoặc giảm ship
    required: true
  },
  discountType: {
    type: String,
    enum: ['percent', 'fixed'],         // % hoặc số tiền cố định
    required: true
  },
  discountValue: {
    type: Number,
    required: true                      // giá trị giảm
  },
  maxDiscountAmount: {
    type: Number,
    default: null                       // trần giảm tối đa (cho %)
  },
  minOrderValue: {
    type: Number,
    default: 0                          // đơn tối thiểu để dùng
  },
  minMembershipTier: {
    type: String,
    enum: ['than_thiet', 'bac', 'vang', 'kim_cuong'],
    default: 'than_thiet'
  },
  totalQuantity: {
    type: Number,
    default: null                       // null = không giới hạn
  },
  usedCount: {
    type: Number,
    default: 0
  },
  isPublic: {
    type: Boolean,
    default: true                       // false = voucher bí mật
  },
  isActive: {
    type: Boolean,
    default: true
  },
  validFrom: {
    type: Date,
    required: true
  },
  validTo: {
    type: Date,
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

voucherSchema.index({ code: 1 }, { unique: true });
voucherSchema.index({ isActive: 1, isPublic: 1 });
voucherSchema.index({ validFrom: 1, validTo: 1 });
voucherSchema.index({ type: 1 });

module.exports = mongoose.model('Voucher', voucherSchema);
```

---

### 2.11 Wallet & Wallet Transaction

```javascript
// models/Wallet.js
const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  principalBalance: {
    type: Number,
    default: 0                          // tiền gốc nạp vào
  },
  bonusBalance: {
    type: Number,
    default: 0                          // tiền thưởng cộng thêm
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual field — tổng số dư
walletSchema.virtual('totalBalance').get(function() {
  return this.principalBalance + this.bonusBalance;
});

walletSchema.index({ userId: 1 }, { unique: true });

module.exports = mongoose.model('Wallet', walletSchema);
```

```javascript
// models/WalletTransaction.js
const mongoose = require('mongoose');

const walletTransactionSchema = new mongoose.Schema({
  walletId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wallet',
    required: true
  },
  type: {
    type: String,
    enum: ['deposit', 'bonus', 'spend_bonus', 'spend_principal', 'refund', 'withdraw'],
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  referenceId: {
    type: String,
    default: null                       // order_id hoặc vnpay transaction id
  },
  description: String
}, {
  timestamps: true
});

walletTransactionSchema.index({ walletId: 1, createdAt: -1 });
walletTransactionSchema.index({ type: 1 });

module.exports = mongoose.model('WalletTransaction', walletTransactionSchema);
```

---

### 2.12 Deposit Promotion (Khuyến mãi nạp tiền)

```javascript
// models/DepositPromotion.js
const mongoose = require('mongoose');

const depositPromotionSchema = new mongoose.Schema({
  minDeposit: {
    type: Number,
    required: true
  },
  bonusPercent: {
    type: Number,
    required: true                      // % tiền thưởng khi nạp
  },
  validFrom: {
    type: Date,
    required: true
  },
  validTo: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

depositPromotionSchema.index({ isActive: 1, validFrom: 1, validTo: 1 });

module.exports = mongoose.model('DepositPromotion', depositPromotionSchema);
```

---

### 2.13 Order & Order Item

```javascript
// models/Order.js
const mongoose = require('mongoose');

// Sub-schema cho order items (embed trực tiếp trong order)
const orderItemSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  // Snapshot giá tại thời điểm đặt
  bookTitle: String,
  bookCoverUrl: String,
  listPrice: Number,
  discountPercent: Number,
  finalPrice: Number,
  costPrice: Number,
  flashSaleId: { type: ObjectId, ref: 'FlashSale', default: null }
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  lineTotal: Number                     // finalPrice * quantity
});

// Sub-schema cho lịch sử trạng thái (embed luôn)
const statusHistorySchema = new mongoose.Schema({
  fromStatus: String,
  toStatus: {
    type: String,
    required: true
  },
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null                       // null nếu tự động
  },
  note: String,
  changedAt: {
    type: Date,
    default: Date.now
  }
});

const orderSchema = new mongoose.Schema({
  orderCode: {
    type: String,
    required: true,
    unique: true                        // mã đơn hàng hiển thị (vd: DH20250101001)
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null                       // null nếu guest
  },
  sessionToken: {
    type: String,
    default: null                       // guest session
  },

  // Thông tin người nhận (snapshot tại thời điểm đặt)
  recipientName: { type: String, required: true },
  recipientPhone: { type: String, required: true },
  recipientEmail: { type: String, default: null },       // bắt buộc nếu guest + VNPAY (dùng để refund)
  recipientAddress: { type: String, required: true },

  // Giá trị đơn hàng
  subtotal: { type: Number, required: true },           // A' = tổng giá gốc các sp
  productDiscount: { type: Number, default: 0 },        // A'' = voucher giảm giá sản phẩm
  membershipDiscount: { type: Number, default: 0 },     // B = chiết khấu hội viên, B = X% * A
  shippingFee: { type: Number, default: 0 },             // C' = giá ship gốc
  shippingDiscount: { type: Number, default: 0 },        // C'' = voucher trợ giá ship
  totalAmount: { type: Number, required: true },         // A = A' - A'', C = C' - C'', Thành tiền = A - B + C

  // Voucher
  productVoucherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Voucher',
    default: null
  },
  shippingVoucherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Voucher',
    default: null
  },

  // Thanh toán
  paymentMethod: {
    type: String,
    enum: ['cod', 'vnpay', 'wallet'],
    required: true
  },
  walletBonusUsed:     { type: Number, default: 0 },
  walletPrincipalUsed: { type: Number, default: 0 },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded', 'failed'],
    default: 'pending'
  },

  // Trạng thái đơn
  status: {
    type: String,
    enum: [
      'pending',
      'prepare_to_deliver',
      'delivering',
      'successful_delivery',
      'unsuccessful_delivery',
      'canceled',
      'returned'
    ],
    default: 'pending'
  },

  // Tái giao hàng tracking
  deliveryAttempt: {
    type: Number,
    default: 0                          // đếm số lần giao (tối đa 3)
  },

  // Ghi chú
  customerNote: String,
  adminNote: String,

  // Hoàn tiền
  refundAmount: { type: Number, default: null },
  refundedAt: { type: Date, default: null },

  pointsEarned: {
    type: Number,
    default: 0                          // điểm hội viên được cộng
  },

  // Embedded sub-documents
  items: [orderItemSchema],
  statusHistory: [statusHistorySchema]
}, {
  timestamps: true
});

// Indexes
orderSchema.index({ orderCode: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ sessionToken: 1 });
orderSchema.index({ orderCode: 1, recipientPhone: 1 }); // tra cứu đơn hàng cho guest
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentMethod: 1 });
orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
```

> **Ghi chú thiết kế MongoDB:** `items` và `statusHistory` được **embed** trực tiếp trong Order document thay vì tách collection riêng. Lý do:
> - Luôn đọc cùng nhau (khi xem chi tiết đơn hàng)
> - Số lượng items/history mỗi đơn nhỏ (< 50), không lo vượt 16MB limit
> - Giảm số lượng queries và tránh `$lookup`

---

### 2.14 Return Request

```javascript
// models/ReturnRequest.js
const mongoose = require('mongoose');

const returnRequestSchema = new mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reasonType: {
    type: String,
    enum: ['defective', 'wrong_item', 'damaged_shipping', 'changed_mind', 'other'],
    required: true
  },
  reasonDetail: String,
  evidenceImages: {
    type: [String],                     // URL ảnh/video
    default: []
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending'
  },
  adminResponse: String,
  refundAmount: {
    type: Number,
    default: null                       // được tính sau khi duyệt
  },
  pickupFee: {
    type: Number,
    default: 0                          // phí lấy hàng
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

returnRequestSchema.index({ orderId: 1 });
returnRequestSchema.index({ status: 1 });
returnRequestSchema.index({ userId: 1 });

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
```

---

### 2.15 Admin Log

```javascript
// models/AdminLog.js
const mongoose = require('mongoose');

const adminLogSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  actionType: {
    type: String,
    required: true                      // 'CREATE_BOOK', 'UPDATE_PRICE', etc.
  },
  targetType: {
    type: String,
    required: true                      // 'book', 'order', 'voucher', etc.
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId
  },
  oldData: {
    type: mongoose.Schema.Types.Mixed,  // dữ liệu cũ (flexible JSON)
    default: null
  },
  newData: {
    type: mongoose.Schema.Types.Mixed,  // dữ liệu mới
    default: null
  },
  ipAddress: String
}, {
  timestamps: true
});

adminLogSchema.index({ adminId: 1, createdAt: -1 });
adminLogSchema.index({ actionType: 1 });
adminLogSchema.index({ targetType: 1, targetId: 1 });
adminLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AdminLog', adminLogSchema);
```

---

### 2.16 Cart

```javascript
// models/Cart.js
const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  quantity: {
    type: Number,
    default: 1,
    min: 1
  },
  addedAt: {
    type: Date,
    default: Date.now
  }
});

const cartSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  sessionToken: {
    type: String,
    default: null
  },
  items: [cartItemSchema]              // embed cart items trực tiếp
}, {
  timestamps: true
});

cartSchema.index({ userId: 1 });
cartSchema.index({ sessionToken: 1 });

module.exports = mongoose.model('Cart', cartSchema);
```

---

### 2.17 Tổng quan Collections & Quan hệ

```
┌─────────────────────────────────────────────────────────────────┐
│                     MONGODB COLLECTIONS                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  users ──────────┬──── addresses (1:N, ref)                     │
│                  ├──── wallets (1:1, ref)                       │
│                  │       └── wallettransactions (1:N, ref)      │
│                  ├──── reviews (1:N, ref)                       │
│                  ├──── orders (1:N, ref)                        │
│                  │       ├── items[] (embedded)                 │
│                  │       └── statusHistory[] (embedded)         │
│                  └──── adminlogs (1:N, ref)                     │
│                                                                 │
│  guestsessions ──── (standalone, TTL auto-delete)               │
│                                                                 │
│  categories ─────── self-ref parentId (tree structure)          │
│       └── books (1:N, ref)                                      │
│             ├── bookclickhistories (1:N, ref)                   │
│             └── reviews (1:N, ref)                              │
│                                                                 │
│  flashsales ─────── items[] (embedded, chứa bookId ref)         │
│  dealhotitems ───── bookId ref                                  │
│  vouchers ───────── (standalone)                                │
│  depositpromotions ─ (standalone)                               │
│  returnrequests ──── orderId ref, userId ref                    │
│  carts ──────────── items[] (embedded, chứa bookId ref)         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 2.18 Chiến lược Index tổng hợp

| Collection | Index | Mục đích |
|---|---|---|
| `users` | `{ phone: 1 }` unique | Đăng nhập |
| `books` | `{ title: 'text', author: 'text' }` | Full-text search |
| `books` | `{ categoryId: 1, isActive: 1 }` | Lọc theo danh mục |
| `books` | `{ soldQuantity: -1 }` | Sách bán chạy |
| `orders` | `{ userId: 1, createdAt: -1 }` | Lịch sử đơn hàng user |
| `orders` | `{ status: 1, createdAt: -1 }` | Admin filter đơn |
| `bookclickhistories` | `{ userId: 1, clickedAt: -1 }` | Gợi ý cá nhân |
| `adminlogs` | `{ adminId: 1, createdAt: -1 }` | Tra cứu log |
| `guestsessions` | `{ expiresAt: 1 }` TTL | Tự xóa session hết hạn |
| `carts` | `{ userId: 1, updatedAt: -1 }` | Truy vấn giỏ hàng của khách vãng lai |


---

## 3. Trang Công Khai (Public / Guest)

### 3.1 Trang Chủ (Homepage `/`)

**Sections theo thứ tự từ trên xuống:**

#### Header (Sticky)
- Logo
- Thanh tìm kiếm (autocomplete theo tên sách, tác giả)
- Icon giỏ hàng + số lượng items
- Nút đăng nhập / avatar user nếu đã login
- Menu danh mục ngang

#### Flash Sale Banner
- Hiển thị flash sale đang active hoặc sắp bắt đầu gần nhất
- Countdown timer (HH:MM:SS) real-time
- Grid sản phẩm flash sale (tối đa 10 sản phẩm)
- Giá gốc gạch ngang + giá sale + % giảm
- Progress bar số lượng còn lại / tổng
- Nút "Xem tất cả" → `/flash-sale`

#### Deal Hot Section
- Tiêu đề "Deal Hot 🔥"
- Horizontal scroll hoặc grid 4-6 sản phẩm
- Badge "Giảm X%" đỏ nổi bật
- Nút "Xem thêm" → `/deal-hot`

#### Sản phẩm Mới Ra Mắt
- Tiêu đề "Sách Mới"
- Lọc theo `releaseDate` trong vòng 30 ngày gần nhất
- Grid 4-8 sản phẩm
- Badge "Mới" xanh lá

#### Voucher Nổi Bật (Voucher công khai)
- Hiển thị tối đa 3-5 voucher `isPublic = true` còn hạn
- Card voucher: code, mô tả, điều kiện, thời hạn
- Nút "Sao chép mã" → copy vào clipboard

#### Gợi ý cho bạn
Thuật toán trộn (theo trọng số):
- 30% sách bán chạy nhất (sort by `soldQuantity DESC`)
- 30% sách theo sở thích (`preferences` của user nếu đã login)
- 20% sách tương tự theo lịch sử đơn hàng
- 20% sách tương tự trong giỏ hàng hiện tại
- Nếu `guest`: chỉ dùng best-seller + sách tương tự click history từ session

#### Sản phẩm Bạn Có Thể Đã Bỏ Lỡ
- Lấy 10-20 sản phẩm được click gần nhất từ `BookClickHistory`
- Nếu chưa đủ: bổ sung sản phẩm tương tự (cùng category) với các sản phẩm đã click
- Hiển thị horizontal scroll

#### Danh Mục Nổi Bật
- Grid icon + tên các danh mục cấp 1
- Click → `/category/:slug`

#### Footer
- Thông tin công ty, chính sách, liên hệ
- Links mạng xã hội

---

### 3.2 Trang Danh Mục (`/category/:slug`)

- Breadcrumb: Trang chủ > Danh mục cha > Danh mục hiện tại
- Sidebar:
  - Tree danh mục con (phân tầng đầy đủ)
  - Filter giá (range slider min-max)
  - Filter nhà xuất bản (checkbox)
  - Filter hình thức bìa (checkbox)
  - Filter đánh giá (1-5 sao)
  - Filter tác giả
- Grid sản phẩm (24 items/page)
- Sort: Liên quan | Bán chạy | Mới nhất | Giá thấp-cao | Giá cao-thấp | Đánh giá cao
- Pagination

---

### 3.3 Trang Tìm Kiếm (`/search?q=...`)

- Input search với autocomplete (debounce 300ms)
- Kết quả chia nhóm: Sách | Tác giả | Danh mục
- Sidebar filter (tương tự trang danh mục)
- Hiển thị "X kết quả cho '{từ khóa}'"
- Nếu 0 kết quả: gợi ý từ khóa liên quan + sách bestseller

---

### 3.4 Trang Chi Tiết Sản Phẩm (`/book/:slug`)

**Bố cục 2 cột (desktop) / 1 cột (mobile):**

#### Cột Trái — Gallery
- Ảnh chính lớn + thumbnail gallery (có zoom hover)
- Nút điều hướng prev/next
- Đánh dấu "Đang sale" / "Mới" / "Flash Sale" overlay

#### Cột Phải — Thông tin + Hành động

**Vùng 1 — Tổng quan sản phẩm:**
- Tên sách (H1)
- Rating tổng thể (sao + số lượt đánh giá)
- Tác giả (link → tìm kiếm theo tác giả)
- Nhà xuất bản
- Hình thức bìa
- Số đã bán
- Giá bán gốc (gạch ngang nếu đang giảm)
- Giá sau giảm (nổi bật, màu đỏ)
- Badge % giảm
- Nếu đang Flash Sale: countdown + giá sale + thanh tiến trình số lượng

**Vùng 2 — Khuyến mãi:**
- Danh sách voucher công khai áp dụng được cho sản phẩm này
- Nút "Chọn voucher" → modal chọn voucher
- Tổng tiết kiệm ước tính

**Vùng 3 — Vận chuyển:**
- Nhập địa chỉ để xem phí ship (hoặc lấy từ địa chỉ mặc định của user)
- Ước tính ngày giao hàng
- Ưu đãi phí ship nếu có voucher ship

**Vùng 4 — Hành động:**
- Chọn số lượng (spinner, max = stock)
- Nút "Thêm vào giỏ hàng" (outline)
- Nút "Mua ngay" (filled, màu chính)
- Hiển thị tồn kho: "Còn X sản phẩm"

#### Phần dưới — Thông tin chi tiết:

**Vùng 5 — Thông tin chi tiết sản phẩm:**
- Tab: Mô tả | Thông tin chi tiết | Chính sách đổi trả
- Mô tả: rich text
- Chi tiết: ISBN, số trang, kích thước, trọng lượng, ngày phát hành

**Vùng 6 — Đánh giá & Bình luận:**
- Tổng quan rating (5 thanh + tỷ lệ phần trăm)
- Filter reviews theo số sao
- Danh sách review: avatar, tên, ngày, rating, tiêu đề, nội dung, ảnh
- Nút "Hữu ích" trên mỗi review
- Phân trang reviews
- Form viết review (chỉ `user` đã mua sản phẩm)

**Vùng 7 — Sản phẩm Tương Tự:**
- Tiêu đề "Sách Tương Tự"
- Cùng danh mục + cùng tác giả → sort by soldQuantity
- Horizontal scroll, 10 sản phẩm

**Vùng 8 — Sản phẩm Bạn Có Thể Bỏ Lỡ:**
- Lấy từ click history (xem mục 3.1)

---

### 3.5 Trang Flash Sale (`/flash-sale`)

- Banner countdown cho flash sale đang chạy
- Nếu chưa bắt đầu: countdown đến khi bắt đầu
- Tabs: Đang diễn ra | Sắp diễn ra | Đã kết thúc
- Grid sản phẩm flash sale với giá, % giảm, progress bar số lượng
- Auto-refresh khi countdown = 0

---

### 3.6 Trang Deal Hot (`/deal-hot`)

- Grid toàn bộ sản phẩm trong deal hot
- Sort/filter như trang danh mục
- Badge % giảm nổi bật

---

### 3.7 Trang Đăng Ký (`/register`)

**Fields:**
- Số điện thoại (validate 10 số VN)
- Họ tên
- Mật khẩu (min 8 ký tự)
- Xác nhận mật khẩu
- Chọn sở thích thể loại sách (multi-select, bắt buộc chọn ít nhất 1, tối đa 5)
- Checkbox đồng ý điều khoản

**Validation:**
- SĐT chưa tồn tại trong hệ thống
- OTP verify qua SMS (hoặc giả lập)

---

### 3.8 Trang Đăng Nhập (`/login`)

- Input SĐT + mật khẩu
- Nút "Quên mật khẩu" → reset qua OTP
- Redirect về trang trước đó sau login
- Hiển thị thông báo nếu bị khóa tài khoản

---

## 4. Tài Khoản Người Dùng (User)

### 4.1 Dashboard Tài Khoản (`/account`)

- Thông tin cơ bản: avatar, tên, SĐT
- Hội viên: tier hiện tại (icon + màu), số điểm, progress đến tier tiếp theo
- Thống kê nhanh: tổng đơn, tổng tiêu, điểm tích lũy
- Shortcuts: Đơn hàng chờ xử lý, Đơn đang giao

---

### 4.2 Thông Tin Cá Nhân (`/account/profile`)

- Sửa họ tên, email, avatar
- Đổi mật khẩu (nhập mật khẩu cũ + mới + xác nhận)
- Cập nhật sở thích thể loại sách

---

### 4.3 Hội Viên (`/account/membership`)

- Hiển thị tier hiện tại với icon đặc trưng và màu sắc:
  - Thân thiết (0–999 điểm): Xám — 0% chiết khấu
  - Bạc (1.000–4.999 điểm): Bạc — 2% chiết khấu
  - Vàng (5.000–19.999 điểm): Vàng — 5% chiết khấu
  - Kim Cương (20.000+ điểm): Xanh/Kim cương — 10% chiết khấu
- Progress bar đến mốc tiếp theo
- Thông báo "Mua thêm Xđ để lên mốc Y và được giảm Z%"
- Lịch sử tích điểm (ngày, đơn hàng, điểm nhận)
- Quy đổi: 10.000đ = 1 điểm (chỉ tính từ đơn hàng thành công)
- Quyền lợi theo từng tier: voucher đặc biệt, ưu tiên giao hàng,...

---

### 4.4 Địa Chỉ Giao Hàng (`/account/addresses`)

- Danh sách địa chỉ đã lưu
- Thêm/sửa/xóa địa chỉ
- Đặt địa chỉ mặc định
- Form: Họ tên người nhận, SĐT, Tỉnh/TP, Quận/Huyện, Phường/Xã, Địa chỉ cụ thể

---

### 4.5 Ví Tiền (`/account/wallet`)

**Hiển thị:**
- Số dư tiền gốc (có thể rút)
- Số dư tiền thưởng (không rút được, dùng để mua hàng)
- Tổng số dư
- Lịch sử giao dịch (phân trang, filter theo loại)

**Nạp tiền:**
- Input số tiền (min 50.000đ, step 10.000đ)
- Hiển thị khuyến mãi nạp đang áp dụng: "Nạp X đ → nhận thêm Y%"
- Thanh toán qua VNPAY
- Sau khi VNPAY callback thành công: cộng `principalBalance` + `bonusBalance`

**Rút tiền:**
- Chỉ rút được `principalBalance`
- Nhập số tài khoản ngân hàng hoặc giả lập
- Admin xử lý yêu cầu rút

**Thanh toán ưu tiên:** `bonusBalance` được dùng trước `principalBalance` khi thanh toán bằng ví.

**Khi hoàn tiền:**
- Hoàn tiền vào cả `bonusBalance` lẫn `principalBalance` dựa trên số tiền thanh toán, đơn hàng cần lưu lại số tiền đã dùng của `bonusBalance` và `principalBalance`
---

## 5. Giỏ Hàng & Thanh Toán

### 5.1 Giỏ Hàng (`/cart`)

**Hiển thị mỗi item:**
- Ảnh thumbnail, tên sách, tác giả
- Giá đơn vị (hiển thị cả giá gốc nếu đang sale)
- Spinner số lượng (cập nhật real-time)
- Nút xóa item
- Trạng thái tồn kho (cảnh báo nếu qty > stock)
- Cảnh báo nếu sản phẩm hết hàng hoặc ngừng kinh doanh

**Tóm tắt đơn hàng (sidebar):**
- Tổng giá trị sản phẩm (A')
- Giảm giá sản phẩm (A'')
- Chiết khấu hội viên (B) — chỉ user đã login, B = X% * A
- Phí vận chuyển (C') — ước tính
- Giảm ship (C'')
- **A = A' - A'', C = C' - C'', Thành tiền = A - B + C**
- Nút "Tiến hành thanh toán"

**Voucher (user):**
- Hệ thống tự động chọn voucher lợi nhất (1 voucher product + 1 voucher ship)
- Thông báo: "Mua thêm Xđ để dùng được voucher Y"
- Ô nhập mã voucher đặc biệt (không hiển thị công khai)
- Voucher theo tier hội viên (`minMembership`)
- Voucher dành cho user sẽ tốt hơn khi chỉ áp dụng với guest để khuyến khích đăng ký đăng nhập
- Khi guest checkout, filter voucher theo `isPublic = true` AND `minMembershipTier = 'than_thiet'` (mức cơ bản, không yêu cầu login). Voucher có `minMembershipTier` cao hơn hoặc `isPublic = false` → chặn với message *"Đăng nhập để sử dụng voucher này"*.
- Thiết kế maxUsagePerUser(cho user/guest)
---

### 5.2 Trang Thanh Toán (`/checkout`)

**Bước 1 — Thông tin giao hàng:**
- Nếu `user`: chọn từ địa chỉ đã lưu hoặc nhập mới
- Nếu `guest`: form nhập tên, SĐT, địa chỉ đầy đủ
- Ghi chú đơn hàng (textarea)

**Bước 2 — Phương thức thanh toán:**
- COD (giao hàng thu tiền)
- VNPAY (redirect đến cổng thanh toán), nếu đang là guest thì bắt buộc phải thêm email để khi refund ta cần lấy email
- Ví (chỉ user đã login, kiểm tra số dư đủ không)
  - Hiển thị: "Ví của bạn: Xđ (Xđ thưởng + Xđ gốc)"
  - Cảnh báo nếu không đủ số dư

**Bước 3 — Xem lại & Xác nhận:**
- Danh sách sản phẩm
- Breakdown giá đầy đủ
- Voucher đang áp dụng
- Nút "Đặt hàng"

**Sau khi đặt hàng thành công:**
- Trang xác nhận: mã đơn hàng, thông tin đơn
- Xóa các item vừa mua khỏi giỏ hàng
- Trừ số lượng voucher sử dụng
- Nếu "Mua ngay" bị huỷ giữa chừng → item xuất hiện lại trong giỏ

---

## 6. Quản Lý & Tra Cứu Đơn Hàng (User / Guest)

> Chức năng duy nhất phục vụ cả **user đã đăng nhập** lẫn **guest**. Điểm khác biệt nằm ở **cách truy cập** và **khả năng hoàn tiền**.

### 6.0 Cách Truy Cập Đơn Hàng

| Vai trò | Entry point | Cách xác thực |
|---|---|---|
| **User** (đã login) | `/account/orders` — danh sách tất cả đơn | JWT token, hệ thống tự lấy `userId` |
| **Guest** (chưa login) | `/track-order` — form tra cứu | Nhập **Mã đơn hàng** + **Số điện thoại** |

**Luồng tra cứu cho Guest (`/track-order`):**
1. Hiển thị form gồm 2 field: `Mã đơn hàng` + `Số điện thoại`
2. Backend query: `Order.findOne({ orderCode, recipientPhone, userId: null })`
3. Tìm thấy → hiển thị chi tiết đơn (cùng layout với user)
4. Không tìm thấy → thông báo "Không tìm thấy đơn hàng. Vui lòng kiểm tra lại mã đơn và số điện thoại."
5. Rate limit: tối đa 5 lần tra cứu sai / IP / 15 phút (chống brute-force)

**Luồng cho User (`/account/orders`):**
1. Hiển thị danh sách tất cả đơn hàng (query theo `userId`)
2. Click vào đơn → chi tiết tại `/account/orders/:id`

---

### 6.1 Lịch Sử Đơn Hàng (`/account/orders`) — Chỉ User

- Tabs: Tất cả | Pending | Đang giao | Hoàn thành | Đã hủy | Trả hàng
- Mỗi đơn: mã đơn, ngày đặt, tổng tiền, trạng thái, danh sách sản phẩm tóm tắt
- Nút hành động theo trạng thái
- Guest **không** có trang này (vì không có tài khoản). Guest chỉ xem từng đơn qua form tra cứu.

---

### 6.2 Chi Tiết Đơn Hàng — User & Guest dùng chung

> **User** truy cập tại `/account/orders/:id`
> **Guest** truy cập qua kết quả tra cứu tại `/track-order`

**Thông tin đơn (hiển thị giống nhau):**
- Tracking timeline trạng thái (step indicator)
- Thông tin người nhận
- Danh sách sản phẩm với giá snapshot
- Breakdown thanh toán đầy đủ
- Phương thức thanh toán
- Ghi chú

**Hành động theo trạng thái (áp dụng cho cả User & Guest):**

| Trạng thái | Hành động khả dụng |
|---|---|
| `pending` | Hủy đơn (không mất phí) |
| `prepare_to_deliver` | Hủy đơn (không mất phí) |
| `delivering` | Hủy đơn (hoàn tiền = Thành tiền − C) |
| `successful_delivery` | Yêu cầu trả hàng (trong vòng 7 ngày) |
| `canceled` | — |
| `returned` | Xem trạng thái yêu cầu |

---

### 6.3 Hủy Đơn Hàng — Khác biệt User vs Guest

**Quy tắc chung:**
- Trước `delivering`: hoàn 100% (nếu đã thanh toán online)
- Sau khi `delivering`: hoàn `Thành tiền − C` (không hoàn phí ship vì đã chuẩn bị giao hàng)
- COD: không phát sinh giao dịch tiền

**Khác biệt hoàn tiền theo vai trò:**

| Vai trò | Phương thức TT | Cách hoàn tiền |
|---|---|---|
| **User** | Ví | Hoàn vào ví (bonus + principal) |
| **User** | VNPAY | Hoàn vào ví |
| **User** | COD | Không phát sinh |
| **Guest** | VNPAY | Hoàn qua VNPAY refund API → cần `recipientEmail` để thông báo |
| **Guest** | COD | Không phát sinh |

> Guest không có ví nên không thể hoàn vào ví. Với VNPAY, hệ thống dùng VNPAY refund API và gửi email xác nhận đến `recipientEmail`.

---

### 6.4 Yêu Cầu Trả Hàng — User & Guest dùng chung

**Form trả hàng:**
- Chọn sản phẩm muốn trả (nếu đơn nhiều sản phẩm)
- Lý do:
  - Lỗi sản phẩm / sai hàng / hư hỏng khi vận chuyển → Bắt buộc upload ảnh/video
  - Thay đổi ý kiến / không còn nhu cầu → Không cần ảnh, admin có thể từ chối
- Mô tả chi tiết
- Nút "Gửi yêu cầu"

**Sau khi gửi:**
- Hiển thị trạng thái: Chờ duyệt | Đã duyệt | Từ chối | Hoàn thành
- Thông tin hoàn tiền (nếu được duyệt):
  - Lỗi bên nhà sách: hoàn 100% Thành tiền
  - Lý do chủ quan: hoàn = Thành tiền − C + phí lấy hàng (admin quyết định)
- Hoàn tiền áp dụng cùng quy tắc mục 6.3 (User → ví, Guest VNPAY → refund API + email)

---

### 6.5 Tổng Hợp So Sánh User vs Guest

| Tính năng | User | Guest |
|---|---|---|
| Xem danh sách đơn hàng | ✅ `/account/orders` | ❌ |
| Tra cứu đơn bằng mã + SĐT | ❌ (không cần, đã có danh sách) | ✅ `/track-order` |
| Xem chi tiết đơn | ✅ | ✅ |
| Hủy đơn | ✅ | ✅ |
| Yêu cầu trả hàng | ✅ | ✅ |
| Hoàn tiền vào ví | ✅ | ❌ (không có ví) |
| Hoàn tiền qua VNPAY refund | ✅ (nếu TT bằng VNPAY) | ✅ (bắt buộc có email) |
| Chiết khấu hội viên | ✅ | ❌ |
| Cộng điểm hội viên | ✅ | ❌ |

---

## 7. Admin — Kho Hàng

### 7.1 Dashboard Kho (`/admin/inventory`)

- Tổng số đầu sách, sách hết hàng, sách sắp hết (<10 cuốn)
- Bảng danh sách sách: tên, SKU, tồn kho, giá bán, % giảm, trạng thái

---

### 7.2 Thêm / Sửa Sách (`/admin/books/new`, `/admin/books/:id/edit`)

**Form đầy đủ:**
- Tên sách, slug (auto-generate từ tên, có thể sửa)
- Tác giả, dịch giả
- Nhà xuất bản, nhà phát hành
- Danh mục (select có tìm kiếm, phân cấp)
- Hình thức bìa
- ISBN, số trang, kích thước, trọng lượng
- Ngày phát hành
- Mô tả (rich text editor)
- Upload ảnh bìa + thêm nhiều ảnh
- Giá vốn, giá bán gốc, % giảm giá (preview giá cuối)
- Số lượng tồn kho ban đầu
- Trạng thái (active/inactive)
- Preview trước khi lưu

---

### 7.3 Bulk Update (`/admin/inventory/bulk-update`)

**Module riêng:**
- Upload file Excel/CSV với template chuẩn
- Hoặc chỉnh sửa inline trên bảng (editable cells)
- Cập nhật hàng loạt: tồn kho, giá bán, % giảm giá
- Preview thay đổi trước khi apply
- Lịch sử bulk update (xem lại đã thay đổi gì)
- Rollback nếu cần

**Fields có thể bulk update:**
- `stockQuantity` (cộng thêm hoặc set tuyệt đối)
- `listPrice`
- `discountPercent`
- `isActive`

---

### 7.4 Quản Lý Danh Mục (`/admin/categories`)

- Tree view danh mục phân cấp
- Thêm/sửa/xóa danh mục
- Kéo thả để sắp xếp thứ tự
- Upload ảnh cho danh mục

---

## 8. Admin — Khuyến Mãi

### 8.1 Deal Hot (`/admin/promotions/deal-hot`)

- Danh sách sách đang trong Deal Hot (kéo thả để thay đổi thứ tự)
- Tìm kiếm và thêm sách vào Deal Hot
- Xóa sách khỏi Deal Hot
- Hiển thị giá hiện tại và % giảm của từng sách

---

### 8.2 Flash Sale (`/admin/promotions/flash-sales`)

**Danh sách Flash Sale:**
- Đang chạy | Sắp tới | Đã kết thúc
- Countdown cho flash sale đang chạy

**Tạo / Sửa Flash Sale:**
- Tên flash sale
- Thời gian bắt đầu + kết thúc (datetime picker)
- Thêm sản phẩm: tìm kiếm → nhập giá sale / % giảm / giới hạn số lượng, admin thấy được `costPrice` của sản phẩm
- Xem preview trước khi publish

**Tính năng tự động:**
- Scheduler: tự động activate flash sale khi đến giờ
- Tự động deactivate khi hết giờ hoặc hết hàng
- Gửi notification (có thể mở rộng sau)

---

### 8.3 Quản Lý Voucher (`/admin/promotions/vouchers`)

**Danh sách voucher:**
- Bảng: code, loại, giá trị, đã dùng/tổng, hạn sử dụng, trạng thái

**Tạo / Sửa Voucher:**
- Mã voucher (tự nhập hoặc auto-generate)
- Tên & mô tả voucher
- Loại: Giảm sản phẩm / Giảm ship
- Hình thức giảm: % hoặc số tiền cố định
- Giá trị giảm + Giảm tối đa (nếu %)
- Điều kiện: giá trị đơn tối thiểu
- Điều kiện hội viên: tất cả / bạc / vàng / kim cương
- Số lượng voucher (để trống = không giới hạn)
- Thời hạn (from–to)
- Hiển thị công khai hay bí mật (`isPublic`)
- Trạng thái active/inactive

---

## 9. Admin — Đơn Hàng

### 9.1 Dashboard Đơn Hàng (`/admin/orders`)

**Metrics top:**
- Số đơn hôm nay, doanh thu hôm nay
- Đơn pending (cần xử lý), đơn đang giao

**Bảng đơn hàng:**
- Filter theo trạng thái, ngày, phương thức thanh toán, loại khách (user/guest)
- Tìm kiếm theo mã đơn, SĐT, tên khách
- Mỗi row: mã đơn, khách hàng, tổng tiền, trạng thái, PT thanh toán, ngày đặt
- Click vào row → Chi tiết đơn hàng

---

### 9.2 Chi Tiết Đơn Hàng (Admin) (`/admin/orders/:id`)

- Toàn bộ thông tin đơn hàng
- Timeline trạng thái + lịch sử thay đổi
- Nút chuyển trạng thái (theo luồng hợp lệ):
  - `pending` → `prepare_to_deliver` (COD: sau khi gọi xác nhận) / tự động (VNPAY/Ví sau khi thanh toán)
  - `prepare_to_deliver` → `delivering` (hành động đã chuẩn bị sách thành công và chuẩn bị giao)
  - `delivering` → `successful_delivery` / `unsuccessful_delivery`
  - `unsuccessful_delivery` → `delivering` (tái giao, tối đa 2 lần với online  với cron jobs)
  - `unsuccessful_delivery` → `canceled` (nếu COD không liên lạc được, hoặc đã giao 3 lần)
- Nhập ghi chú admin
- Nút hoàn tiền thủ công (nếu cần)

**Luồng xử lý theo phương thức thanh toán:**

| PT Thanh Toán | Xử lý pending → prepare |
|---|---|
| COD | Admin gọi xác nhận SĐT → chuyển tay |
| VNPAY | Tự động khi VNPAY callback success |
| Ví | Tự động ngay sau khi trừ ví thành công (chỉ user đã đăng nhập mới dùng được ví)

**Xử lý giao không thành công:**

| PT Thanh Toán | Xử lý |
|---|---|
| COD | Admin cố gắng liên lạc. Thất bại → Canceled |
| VNPAY | Tái giao hôm sau, tối đa 2 lần. Sau 3 lần → Canceled + hoàn tiền về ví, Đối với guest thì sẽ gửi đến mail để refund | 
| Ví | Tái giao hôm sau, tối đa 2 lần. Sau 3 lần → Canceled + hoàn tiền về ví, hoàn tiền vào cả bonusBalance lẫn principleBalance dựa trên số tiền thanh, Đối với guest thì sẽ gửi đến mail để refund| 
---

### 9.3 Xử Lý Đơn Guest (`/admin/orders/guest`)

- Lọc đơn hàng không có `userId`
- Hiển thị thông tin guest: tên, SĐT, địa chỉ
- Yêu cầu hủy từ guest → hiển thị badge "Cần xử lý"
- Admin liên lạc và cập nhật trạng thái thủ công

---

## 10. Admin — Khách Hàng & Trả Hàng

### 10.1 Quản Lý Khách Đã Đăng Nhập (`/admin/customers/users`)

- Danh sách user: tên, SĐT, hội viên tier, tổng chi tiêu, số đơn, ngày đăng ký
- Chi tiết user: thông tin cá nhân, lịch sử đơn hàng, số dư ví, điểm hội viên
- Khóa/mở khóa tài khoản
- Reset mật khẩu (tạo mật khẩu tạm)
- Điều chỉnh điểm hội viên (có log lại)
- Nạp/trừ tiền ví (emergency, có log lại)

---

### 10.2 Quản Lý Khách Chưa Đăng Nhập (`/admin/customers/guests`)

- Danh sách guest sessions: session token, tên, SĐT, số đơn, ngày tạo
- Chi tiết: thông tin đặt hàng, lịch sử click (nếu có)
- Xem các đơn hàng của guest

---

### 10.3 Quản Lý Trả Hàng (`/admin/returns`)

- Danh sách yêu cầu trả hàng: mã đơn, khách hàng, lý do, ngày yêu cầu, trạng thái
- Filter theo loại lý do, trạng thái

**Chi tiết yêu cầu trả hàng:**
- Thông tin đơn gốc
- Lý do + hình ảnh/video minh chứng
- Nút duyệt / từ chối + nhập lý do
- Nếu duyệt: nhập số tiền hoàn, phí lấy hàng
- Confirm → tự động hoàn tiền về ví (user) hoặc ghi nhận (guest)
- Ghi chú admin
**Khi duyệt trả hàng cộng lại số lượng sản phẩm đó vào kho**
---

## 11. Admin — Log & Báo Cáo

### 11.1 Admin Log (`/admin/logs`) — Chỉ Super Admin

**Ghi lại tất cả hành động của admin:**
- Thêm/sửa/xóa sách, danh mục
- Thay đổi giá, tồn kho
- Tạo/sửa voucher, flash sale, deal hot
- Thay đổi trạng thái đơn hàng
- Duyệt/từ chối trả hàng
- Thay đổi thông tin khách hàng

**Giao diện:**
- Filter theo admin, hành động, module, khoảng thời gian
- Xem diff (oldData vs newData) dạng JSON diff
- Export CSV

---

### 11.2 Báo Cáo Doanh Thu (`/admin/reports`) — Phát triển sau

**Dashboard cơ bản:**
- Doanh thu theo ngày/tuần/tháng (line chart)
- Top 10 sách bán chạy
- Doanh thu theo danh mục (pie chart)
- Tỷ lệ hủy đơn, trả hàng

**Công thức lợi nhuận:**
```
Lợi nhuận 1 đơn = A - B - Tổng vốn - C''
  Trong đó:
  A = Giá trị đơn sau khi áp voucher
  B = Chiết khấu hội viên, B = X% * A
  Tổng vốn = Σ(costPrice × quantity)
  C'' = Phí trợ giá ship (sàn chịu)
```

---

## 12. Luồng Nghiệp Vụ Quan Trọng

### 12.1 Luồng Đặt Hàng Đầy Đủ

```
User/Guest thêm sản phẩm vào giỏ
↓
Vào trang checkout
↓
Nhập / chọn địa chỉ giao hàng
↓
Hệ thống tính phí ship (theo địa chỉ) (ở demo thì có thể cho fixed giá tiền)
↓
Hệ thống tự động áp voucher lợi nhất
  → 1 voucher product + 1 voucher ship
  → Kiểm tra: điều kiện đơn tối thiểu, tier hội viên, còn hạn, còn số lượng
↓
User có thể nhập thêm mã voucher bí mật
↓
Hiển thị breakdown giá cuối: A - B + C
  → Thông báo "Mua thêm Xđ để được voucher Y"
↓
Chọn PT thanh toán
↓
[Nếu VNPAY] → Redirect cổng thanh toán → Callback
[Nếu Ví] → Kiểm tra số dư → Trừ bonus trước, principal sau
[Nếu COD] → Lưu đơn pending
↓
Tạo order + items (snapshot giá) — embedded trong Order document
Trừ stockQuantity của từng sản phẩm
Trừ usedCount của voucher
Push statusHistory entry vào order
Cộng điểm hội viên (nếu user)
↓
Hiển thị trang xác nhận + mã đơn
```

### 12.2 Luồng Voucher Tự Động

```
Tập hợp tất cả voucher hợp lệ:
  - isActive = true
  - validFrom <= now <= validTo
  - usedCount < totalQuantity (nếu có giới hạn)
  - minOrderValue của product voucher <= subtotal (A', A' là listPrice của sản phẩm)
  - minOrderValue của shipping voucher <= subtotal(A, A là listPrice - giá trị được giảm từ product voucher)
  - minMembershipTier <= user_tier

Tách thành 2 nhóm: product vouchers và shipping vouchers

Với product_vouchers:
  → Tính số tiền thực tế giảm được (xét maxDiscountAmount)
  → Chọn voucher giảm được nhiều nhất

Với shipping_vouchers:
  → Tính số tiền ship giảm được
  → Chọn voucher giảm được nhiều nhất

Hiển thị kết quả + cho phép user override bằng mã bí mật
```

### 12.3 Luồng Tái Giao Hàng (Online Payment)

```
cron jobs hàng ngày vào 8AM
Giao lần 1 → Unsuccessful
↓ (hôm sau)
deliveryAttempt = 1 → Delivering
↓
Giao lần 2 → Unsuccessful
↓ (hôm sau)
deliveryAttempt = 2 → Delivering
↓
Giao lần 3 → Unsuccessful
↓
deliveryAttempt = 3 → Canceled
Hoàn tiền về ví: Thành tiền - C
```

### 12.4 Luồng Tích Điểm Hội Viên

```
Đơn hàng successful_delivery
↓
points_earned = floor(totalAmount / 10000)
Cộng vào user.membershipPoints
↓
Kiểm tra và cập nhật tier:
  0–99     → than_thiet
  100–499 → bac
  500–1999 → vang
  2000+     → kim_cuong
↓
Nếu lên tier mới → Gửi thông báo + có thể tặng voucher chào mừng tier
```

### 12.5 Luồng Ví Tiền

```
Nạp tiền qua VNPAY:
  principalBalance += deposit_amount
  bonusBalance     += deposit_amount × bonusPercent

Thanh toán bằng ví:
  Ưu tiên: trừ bonusBalance trước
  Sau đó:  trừ principalBalance

Hoàn tiền về ví:
  → Nếu khi thanh toán có dùng bonusBalance thì sẽ hoàn lượng đó vào bounusBalance trước
  → Phần còn lại hoàn vào principalBalance

Rút tiền:
  Chỉ rút principalBalance
  Admin xử lý thủ công → giảm principalBalance
```

---

## 13. Các Trang & Chi Tiết UI Từng Trang

### Sitemap Đầy Đủ

```
/ (Trang chủ)
├── /category/:slug (Danh mục)
├── /search (Tìm kiếm)
├── /book/:slug (Chi tiết sản phẩm)
├── /flash-sale (Flash Sale)
├── /deal-hot (Deal Hot)
├── /cart (Giỏ hàng)
├── /checkout (Thanh toán)
├── /order-success/:id (Xác nhận đơn)
├── /track-order (Tra cứu đơn hàng — guest nhập mã đơn + SĐT)
├── /register (Đăng ký)
├── /login (Đăng nhập)
├── /forgot-password (Quên mật khẩu)
└── /account (Dashboard tài khoản) [user only]
    ├── /account/profile
    ├── /account/membership
    ├── /account/addresses
    ├── /account/wallet
    │   └── /account/wallet/deposit
    ├── /account/orders
    │   └── /account/orders/:id
    └── /account/reviews

/admin (Dashboard tổng quan) [admin only]
├── /admin/inventory
│   ├── /admin/books/new
│   ├── /admin/books/:id/edit
│   ├── /admin/inventory/bulk-update
│   └── /admin/categories
├── /admin/promotions
│   ├── /admin/promotions/deal-hot
│   ├── /admin/promotions/flash-sales
│   │   ├── /admin/promotions/flash-sales/new
│   │   └── /admin/promotions/flash-sales/:id
│   └── /admin/promotions/vouchers
│       ├── /admin/promotions/vouchers/new
│       └── /admin/promotions/vouchers/:id
├── /admin/orders
│   ├── /admin/orders/:id
│   └── /admin/orders/guest
├── /admin/customers
│   ├── /admin/customers/users
│   │   └── /admin/customers/users/:id
│   └── /admin/customers/guests
├── /admin/returns
│   └── /admin/returns/:id
├── /admin/reports [phát triển sau]
└── /admin/logs [super_admin only]
    └── /admin/admins [super_admin only]
```

---

### Chi Tiết Component Chung
#### ProductCard Component
- Ảnh sản phẩm (lazy load)
- Badge: Sale% | Mới | Flash Sale (countdown nhỏ)
- Tên sách (2 dòng, ellipsis)
- Tác giả
- Rating (sao + số lượt)
- Giá gốc (gạch ngang) + Giá bán
- Nút "Thêm giỏ" (icon) + Nút "Mua ngay"
- Hover: hiển thị preview nhanh

#### Header Component
- Logo → về trang chủ
- Search bar (autocomplete, debounce 300ms, suggest theo tên + tác giả + danh mục)
- Cart icon + badge số lượng
- Nếu guest: Nút Đăng nhập | Đăng ký
- Nếu user: Avatar dropdown (Tài khoản, Đơn hàng, Ví tiền, Đăng xuất)
- Mega menu danh mục (hover)

#### Flash Sale Countdown
- Format: HH:MM:SS
- Cập nhật mỗi giây (setInterval)
- Khi = 0: reload để lấy flash sale tiếp theo
- Background đỏ/cam nổi bật

#### Voucher Card Component
- Dạng "ticket" với cut ở giữa
- Logo/màu theo loại (xanh = ship, đỏ = product)
- Code + Mô tả ngắn
- Điều kiện sử dụng
- Hạn sử dụng
- Nút "Lưu" / "Áp dụng"

---

## PHỤ LỤC — Dữ Liệu Giả Lập (Mock Data)

### Books (20+ mẫu đa danh mục)
- Văn học VN, Văn học nước ngoài, Self-help, Kinh tế, Thiếu nhi, Manga
- Mix: sách mới (≤30 ngày), sách đang sale, sách bestseller

### Users (5 mẫu)
- 1 guest session với cart + click history
- 1 user tier Thân thiết (mới đăng ký)
- 1 user tier Bạc
- 1 user tier Vàng (có ví có số dư)
- 1 user tier Kim Cương

### Transactions (10+ đơn hàng)
- Đủ các trạng thái: pending, delivering, completed, canceled, returned
- Mix COD + VNPAY + Ví
- Có đơn dùng voucher, có đơn không

### Flash Sales
- 1 đang chạy (kết thúc sau 2 tiếng)
- 1 sắp bắt đầu (sau 1 ngày)

### Vouchers
- 3 voucher công khai (2 product, 1 ship)
- 2 voucher bí mật (code: VIPBOOK2025, NEWUSER50)

### Admins
- 1 super_admin
- 2 admin thường

---

*Tài liệu này phục vụ cho việc phát triển hệ thống đầy đủ. Ưu tiên phát triển theo thứ tự: Public pages → User auth → Cart/Checkout → Admin inventory → Admin orders → Promotions → Reports.*

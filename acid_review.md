# 🔍 Review Tính ACID & Đề Xuất MongoDB Atlas Triggers

> **Dự án:** IE103 Bookstore — MERN Stack (MongoDB, Express, React/Next.js, Node.js)
> **Ngày review:** 22/05/2026
> **Phạm vi:** Toàn bộ server-side routes, models, và business logic

---

## Mục lục

1. [Tổng quan ACID trong MongoDB](#1-tổng-quan-acid-trong-mongodb)
2. [Bảng tổng hợp: Phân tích ACID theo tính năng](#2-bảng-tổng-hợp-phân-tích-acid-theo-tính-năng)
3. [Phân tích chi tiết từng tính năng](#3-phân-tích-chi-tiết-từng-tính-năng)
4. [Các vi phạm ACID cần xử lý ngay](#4-các-vi-phạm-acid-cần-xử-lý-ngay)
5. [Đề xuất MongoDB Atlas Triggers](#5-đề-xuất-mongodb-atlas-triggers)
6. [Tổng kết & Mức độ ưu tiên](#6-tổng-kết--mức-độ-ưu-tiên)

---

## 1. Tổng quan ACID trong MongoDB

| Thuộc tính | Ý nghĩa | MongoDB hỗ trợ |
|:--|:--|:--|
| **A - Atomicity** (Tính nguyên tử) | Tất cả hoặc không có gì được ghi | ✅ Đơn document: mặc định. Đa document: cần `session.withTransaction()` |
| **C - Consistency** (Tính nhất quán) | Dữ liệu luôn hợp lệ sau mỗi giao dịch | ⚠️ Phụ thuộc vào Schema Validation + Application logic |
| **I - Isolation** (Tính cô lập) | Các transaction không ảnh hưởng lẫn nhau | ✅ Snapshot isolation trong transaction |
| **D - Durability** (Tính bền vững) | Dữ liệu đã commit không bị mất | ✅ Mặc định với `writeConcern: { w: 'majority' }` |

> [!IMPORTANT]
> MongoDB **chỉ đảm bảo ACID tự động cho thao tác trên 1 document**. Khi cần thay đổi **nhiều document/collection cùng lúc**, bạn **bắt buộc** phải sử dụng **Multi-Document Transaction** (`session.withTransaction()`).

---

## 2. Bảng tổng hợp: Phân tích ACID theo tính năng

### Ghi chú ký hiệu
- ✅ = Đã có Transaction, tuân thủ ACID
- ⚠️ = Có vấn đề Race Condition / thiếu Transaction
- ❌ = Vi phạm ACID nghiêm trọng (Thiếu Transaction khi cần)

| # | Tính năng | File | Có Transaction? | Đánh giá ACID | Mức độ rủi ro |
|:--|:--|:--|:--|:--|:--|
| 1 | **Đặt hàng (Checkout)** | [order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/order.routes.ts) | ✅ `withTransaction` | ✅ Tốt | 🟢 Thấp |
| 2 | **Hủy đơn hàng** | [order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/order.routes.ts) | ✅ `withTransaction` | ✅ Tốt | 🟢 Thấp |
| 3 | **Nạp tiền ví** | [wallet.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/wallet.routes.ts) | ✅ `withTransaction` | ⚠️ Race condition voucher | 🟡 Trung bình |
| 4 | **Admin cập nhật trạng thái đơn** | [admin/order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/admin/order.routes.ts) | ✅ `withTransaction` | ✅ Tốt | 🟢 Thấp |
| 5 | **Admin duyệt phiếu nhập kho** | [admin/inventory.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/admin/inventory.routes.ts) | ✅ `withTransaction` | ✅ Tốt | 🟢 Thấp |
| 6 | **Admin xử lý trả hàng** | [admin/return.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/admin/return.routes.ts) | ✅ `withTransaction` | ✅ Tốt | 🟢 Thấp |
| 7 | **Tạo đánh giá (Review)** | [review.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/review.routes.ts) | ✅ `startTransaction` | ⚠️ Check trùng ngoài session | 🟡 Trung bình |
| 8 | **Đăng ký tài khoản** | [auth.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/auth.routes.ts) | ❌ Không | ⚠️ User + Wallet tạo không atomic | 🟡 Trung bình |
| 9 | **Gộp giỏ hàng Guest→User** | [auth.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/auth.routes.ts) | ❌ Không | ❌ Nhiều thao tác Cart không atomic | 🔴 Cao |
| 10 | **Yêu cầu trả hàng (User)** | [order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/order.routes.ts) | ❌ Không | ⚠️ Race condition tạo trùng | 🟡 Trung bình |
| 11 | **Thêm/cập nhật giỏ hàng** | [cart.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/cart.routes.ts) | ❌ Không | ⚠️ Read-modify-write không atomic | 🟡 Trung bình |
| 12 | **Admin cập nhật sách** | [admin/book.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/admin/book.routes.ts) | ❌ Không | ⚠️ `finalPrice` bypass khi bulk import | 🟡 Trung bình |
| 13 | **Thêm địa chỉ mặc định** | [user.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/user.routes.ts) | ❌ Không | ⚠️ `updateMany` + `create` không atomic | 🟡 Trung bình |

---

## 3. Phân tích chi tiết từng tính năng

### 3.1 ✅ Đặt hàng (Checkout) — ACID tốt

```mermaid
flowchart TD
  A["Validate input<br/>(ngoài transaction)"] --> B["START TRANSACTION"]
  B --> C["Bước 1: Trừ tiền ví"]
  C --> D["Bước 2: Tạo Order"]
  D --> E["Bước 3: Trừ tồn kho"]
  E --> F["Bước 4: Tăng usedCount voucher"]
  F --> G["Bước 5: Xóa giỏ hàng"]
  G --> H["COMMIT"]
  H --> I["✅ Thành công"]
  
  C -->|Lỗi| J["AUTO ROLLBACK"]
  D -->|Lỗi| J
  E -->|Lỗi| J
  F -->|Lỗi| J
  G -->|Lỗi| J
```

**Điểm tốt:**
- Sử dụng `session.withTransaction()` bọc toàn bộ 5 bước ghi dữ liệu
- Tất cả `.findByIdAndUpdate()`, `.create()`, `.save()` đều truyền `{ session }`
- Lỗi ở bất kỳ bước nào → tự động rollback toàn bộ

**Vấn đề nhỏ:** Trong bước trừ tiền ví, có 1 lệnh `Wallet.findOne()` bên trong transaction nhưng **không truyền `{ session }`**. Tuy rằng nó chỉ đọc `_id` (không đổi), nhưng theo best practice nên truyền `{ session }` để đảm bảo snapshot consistency.

---

### 3.2 ✅ Hủy đơn hàng — ACID tốt

**Điểm tốt:**
- Transaction bọc 3 bước: Hoàn tiền ví → Khôi phục tồn kho → Cập nhật trạng thái đơn
- Xử lý đúng cả trường hợp đơn COD (không hoàn tiền) và đơn ví (hoàn tiền)

---

### 3.3 ⚠️ Nạp tiền ví — Race Condition voucher

**Vấn đề phát hiện:**
```
Thời điểm 1: Request A đọc voucher → usedCount = 9, totalQuantity = 10 → HỢP LỆ
Thời điểm 2: Request B đọc voucher → usedCount = 9, totalQuantity = 10 → HỢP LỆ
Thời điểm 3: Request A vào transaction → $inc usedCount → usedCount = 10
Thời điểm 4: Request B vào transaction → $inc usedCount → usedCount = 11 ← VƯỢT QUÁ GIỚI HẠN!
```

> [!WARNING]
> Việc validate voucher (kiểm tra `usedCount < totalQuantity`) xảy ra **ngoài transaction**. Giữa lúc validate và lúc `$inc` trong transaction, một request khác có thể đã sử dụng voucher này → dẫn đến `usedCount` vượt quá `totalQuantity`.

**Cách khắc phục:** Sử dụng atomic update có điều kiện bên trong transaction:
```typescript
const result = await Voucher.findOneAndUpdate(
  { code: promoCode, usedCount: { $lt: totalQuantity } }, // Điều kiện
  { $inc: { usedCount: 1 } },
  { session, new: true }
);
if (!result) throw new Error('Voucher đã hết lượt');
```

---

### 3.4 ⚠️ Tạo Review — Race Condition tạo trùng

**Vấn đề phát hiện:**
- Bước kiểm tra `Review.findOne({ bookId, userId })` xảy ra **ngoài session**
- Hai request đồng thời có thể cùng vượt qua bước check và cùng tạo review
- **May mắn:** Schema đã có `unique index` trên `{ bookId, userId }` → request thứ 2 sẽ bị lỗi `E11000 duplicate key` và code đã xử lý bắt lỗi này. Vấn đề không nghiêm trọng nhưng nên cải thiện.

---

### 3.5 ❌ Đăng ký tài khoản — Thiếu Transaction

**Vấn đề phát hiện:**
```typescript
// Bước 1: Tạo User
const user = await User.create({ ... });

// Bước 2: Tạo Wallet (KHÔNG CÙNG TRANSACTION!)
await Wallet.create({ userId: user._id });

// Bước 3: Lưu refreshToken
await user.save();

// Bước 4: Merge guest cart (KHÔNG CÙNG TRANSACTION!)
```

> [!CAUTION]
> Nếu bước 2 (tạo Wallet) thất bại, User đã tồn tại trong DB nhưng **không có Wallet**. Khi user cố nạp tiền hoặc thanh toán bằng ví, hệ thống sẽ trả về lỗi "Ví chưa được tạo".

---

### 3.6 ❌ Gộp giỏ hàng Guest → User (Login) — Vi phạm ACID nghiêm trọng

**Vấn đề phát hiện:**

Khi user đăng nhập và có guest cart, code thực hiện chuỗi thao tác không atomic:
```typescript
// Bước 1: Tìm guest cart
const guestCart = await Cart.findOne({ sessionToken, userId: null });

// Bước 2: Tìm user cart
let userCart = await Cart.findOne({ userId: user._id });

// Bước 3a: Nếu user chưa có cart → chuyển guest cart cho user
// Bước 3b: Nếu user đã có cart → merge từng item + xóa guest cart
if (!userCart) {
  guestCart.userId = user._id; await guestCart.save();
} else {
  // merge items...
  await userCart.save();
  await Cart.deleteOne({ _id: guestCart._id }); // ← Có thể thất bại!
}
```

> [!CAUTION]
> - Nếu `userCart.save()` thành công nhưng `Cart.deleteOne()` thất bại → guest cart vẫn tồn tại → dữ liệu giỏ hàng bị nhân đôi
> - Nếu user đăng nhập 2 lần đồng thời → 2 request cùng merge guest cart → số lượng sản phẩm bị cộng gấp đôi

---

### 3.7 ⚠️ Yêu cầu trả hàng — Race Condition tạo trùng

**Vấn đề:**
```typescript
// Check + Create KHÔNG ATOMIC
const existing = await ReturnRequest.findOne({ orderId: order._id });
if (existing) return res.status(400);

const returnReq = await ReturnRequest.create({ orderId: order._id, ... });
```

> [!WARNING]
> Hai request trả hàng đồng thời cho cùng 1 đơn có thể cùng vượt qua check `findOne` và tạo ra 2 yêu cầu trả hàng cho cùng 1 đơn.

**Cách khắc phục:** Thêm unique index `{ orderId: 1 }` vào schema `ReturnRequest` và xử lý lỗi duplicate key.

---

### 3.8 ⚠️ Thêm địa chỉ mặc định — Thiếu Transaction

```typescript
// Bước 1: Bỏ mặc định tất cả địa chỉ cũ
if (isDefault) await Address.updateMany({ userId }, { isDefault: false });

// Bước 2: Tạo địa chỉ mới (KHÔNG CÙNG TRANSACTION!)
const address = await Address.create({ ...data, isDefault: true });
```

Nếu bước 2 thất bại → tất cả địa chỉ cũ đã bị bỏ mặc định → user không còn địa chỉ mặc định nào.

---

### 3.9 ⚠️ Admin Bulk Import sách — finalPrice không được tính

**Vấn đề:**
```typescript
// Trong admin/book.routes.ts → POST /bulk
const books = await Book.insertMany(formattedData);
```

> [!WARNING]
> `Model.insertMany()` **KHÔNG trigger** Mongoose `pre('save')` hook. Mặc dù code đã tự tính `finalPrice` trong `formattedData`, nhưng nếu ai đó thay đổi logic tính giá trong hook mà quên cập nhật ở đây → dữ liệu sẽ bất đồng bộ.

---

## 4. Các vi phạm ACID cần xử lý ngay

### 🔴 Ưu tiên cao

| # | Vấn đề | File | Giải pháp |
|:--|:--|:--|:--|
| 1 | Gộp giỏ hàng Guest→User không atomic | [auth.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/auth.routes.ts) | Bọc trong `session.withTransaction()` |
| 2 | Đăng ký User + Wallet không atomic | [auth.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/auth.routes.ts) | Bọc `User.create` + `Wallet.create` + `user.save()` trong transaction |

### 🟡 Ưu tiên trung bình

| # | Vấn đề | File | Giải pháp |
|:--|:--|:--|:--|
| 3 | Race condition voucher khi nạp ví | [wallet.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/wallet.routes.ts) | Dùng `findOneAndUpdate` có điều kiện `usedCount < totalQuantity` |
| 4 | Race condition tạo trùng return request | [order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/order.routes.ts) | Thêm unique index `{ orderId: 1 }` trên `ReturnRequest` |
| 5 | Địa chỉ mặc định không atomic | [user.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/user.routes.ts) | Bọc `updateMany` + `create` trong transaction |
| 6 | `Wallet.findOne` không truyền session trong checkout | [order.routes.ts](file:///d:/w4ngg/UIT/K%C3%AC%206/IE103/bookstore/server/src/routes/order.routes.ts) | Thêm `{ session }` vào `Wallet.findOne` bên trong transaction |

---

## 5. Đề xuất MongoDB Atlas Triggers

Dựa trên phân tích toàn bộ source code, dưới đây là các tính năng **NÊN** và **KHÔNG NÊN** bổ sung Atlas Triggers.

### 5.1 ✅ NÊN thêm Atlas Triggers

#### Trigger 1: Tự động cập nhật `membershipTier` khi `membershipPoints` thay đổi

> **Loại:** Database Trigger (After Update on `users` collection)
> **Lý do:** Hiện tại logic cập nhật tier được viết rải rác ở nhiều nơi (checkout, admin order status, admin return). Nếu một nơi quên cập nhật → tier bị sai.

```javascript
// Atlas Trigger: on UPDATE of 'users' collection
// Trigger Condition: membershipPoints changed
exports = async function(changeEvent) {
  const { fullDocument, updateDescription } = changeEvent;
  
  if (!updateDescription.updatedFields.membershipPoints) return;
  
  const points = fullDocument.membershipPoints;
  let newTier = 'than_thiet';
  if (points >= 2000) newTier = 'kim_cuong';
  else if (points >= 500) newTier = 'vang';
  else if (points >= 100) newTier = 'bac';
  
  if (fullDocument.membershipTier !== newTier) {
    const users = context.services.get("mongodb-atlas").db("bookstore").collection("users");
    await users.updateOne(
      { _id: fullDocument._id },
      { $set: { membershipTier: newTier } }
    );
  }
};
```

> [!TIP]
> **Lợi ích:** Loại bỏ hoàn toàn logic `getTierFromPoints()` khỏi tất cả routes. Bất kỳ thay đổi `membershipPoints` nào (dù từ application hay từ MongoDB Shell) đều tự động cập nhật tier.

---

#### Trigger 2: Tự động tính `finalPrice` khi sách được cập nhật

> **Loại:** Database Trigger (After Insert/Update on `books` collection)
> **Lý do:** Mongoose `pre('save')` hook bị bypass khi dùng `insertMany()`, `findByIdAndUpdate()`, hoặc sửa trực tiếp qua MongoDB Compass.

```javascript
// Atlas Trigger: on INSERT or UPDATE of 'books' collection
// Trigger Condition: listPrice or discountPercent changed
exports = async function(changeEvent) {
  const { fullDocument, updateDescription, operationType } = changeEvent;
  
  const fieldsChanged = updateDescription?.updatedFields || {};
  if (operationType === 'update' && 
      !fieldsChanged.listPrice && 
      !fieldsChanged.discountPercent) return;
  
  const expectedFinalPrice = Math.round(
    fullDocument.listPrice * (1 - (fullDocument.discountPercent || 0) / 100)
  );
  
  if (fullDocument.finalPrice !== expectedFinalPrice) {
    const books = context.services.get("mongodb-atlas").db("bookstore").collection("books");
    await books.updateOne(
      { _id: fullDocument._id },
      { $set: { finalPrice: expectedFinalPrice } }
    );
  }
};
```

> [!TIP]
> **Lợi ích:** Đảm bảo `finalPrice` **luôn chính xác** bất kể dữ liệu được thêm/sửa bằng cách nào: qua application, bulk import, MongoDB Shell, hay Compass.

---

#### Trigger 3: Audit Log cho thao tác nhạy cảm trên Wallet

> **Loại:** Database Trigger (After Update on `wallets` collection)
> **Lý do:** Ví tiền là tài sản của khách hàng. Cần ghi nhật ký ở tầng DB để phát hiện gian lận hoặc lỗi logic.

```javascript
// Atlas Trigger: on UPDATE of 'wallets' collection
exports = async function(changeEvent) {
  const { fullDocument, fullDocumentBeforeChange } = changeEvent;
  
  const oldBalance = (fullDocumentBeforeChange?.principalBalance || 0) + 
                     (fullDocumentBeforeChange?.bonusBalance || 0);
  const newBalance = (fullDocument.principalBalance || 0) + 
                     (fullDocument.bonusBalance || 0);
  
  if (oldBalance !== newBalance) {
    const auditLogs = context.services.get("mongodb-atlas")
      .db("bookstore").collection("wallet_audit_logs");
    
    await auditLogs.insertOne({
      walletId: fullDocument._id,
      userId: fullDocument.userId,
      oldPrincipal: fullDocumentBeforeChange?.principalBalance,
      newPrincipal: fullDocument.principalBalance,
      oldBonus: fullDocumentBeforeChange?.bonusBalance,
      newBonus: fullDocument.bonusBalance,
      balanceChange: newBalance - oldBalance,
      timestamp: new Date(),
      source: 'database_trigger'
    });
  }
};
```

> [!TIP]
> **Lợi ích:** Bất kỳ thay đổi số dư ví nào (dù từ application, admin sửa trực tiếp DB, hay do bug) đều được ghi nhật ký. Giúp kiểm toán, đối soát, và phát hiện gian lận.

---

#### Trigger 4: Cảnh báo tồn kho thấp

> **Loại:** Database Trigger (After Update on `books` collection)
> **Lý do:** Khi tồn kho giảm xuống dưới ngưỡng, admin cần được thông báo ngay để nhập hàng kịp thời.

```javascript
// Atlas Trigger: on UPDATE of 'books' collection
// Trigger Condition: stockQuantity changed
exports = async function(changeEvent) {
  const { fullDocument, updateDescription } = changeEvent;
  
  if (!updateDescription?.updatedFields?.stockQuantity) return;
  
  const LOW_STOCK_THRESHOLD = 5;
  if (fullDocument.stockQuantity <= LOW_STOCK_THRESHOLD && fullDocument.isActive) {
    const alerts = context.services.get("mongodb-atlas")
      .db("bookstore").collection("stock_alerts");
    
    await alerts.updateOne(
      { bookId: fullDocument._id, resolved: false },
      {
        $set: {
          bookId: fullDocument._id,
          title: fullDocument.title,
          currentStock: fullDocument.stockQuantity,
          threshold: LOW_STOCK_THRESHOLD,
          alertedAt: new Date(),
          resolved: false
        }
      },
      { upsert: true }
    );
  }
};
```

---

### 5.2 ❌ KHÔNG NÊN thêm Atlas Triggers

| Tính năng | Lý do KHÔNG nên |
|:--|:--|
| **Tạo đơn hàng** | Quá nhiều bước phụ thuộc nhau (giỏ hàng, ví, voucher, tồn kho). Transaction ở tầng application đã xử lý tốt. Trigger sẽ tạo ra double-write và delay không cần thiết. |
| **Hủy đơn hàng / Hoàn tiền** | Logic hoàn tiền phức tạp (tách bonus/principal), cần tính toán ở application. Transaction hiện tại đã xử lý đúng. |
| **Duyệt phiếu nhập kho** | Cần tính toán giá vốn MAC phức tạp. Transaction ở application đã bọc đúng. |
| **Xử lý trả hàng** | Liên quan đến nhiều collection (Order, Book, Wallet, User). Transaction hiện tại đã xử lý tốt. |
| **Tính toán giảm giá voucher** | Logic nghiệp vụ phức tạp với nhiều điều kiện (tier, thời hạn, min order). Nên giữ ở application để dễ debug và thay đổi. |

> [!NOTE]
> **Nguyên tắc chung:** Chỉ dùng Atlas Trigger cho logic **đơn giản, tự chứa** (self-contained) mà cần đảm bảo chạy **bất kể dữ liệu được thay đổi từ đâu**. Không dùng cho logic nghiệp vụ phức tạp đòi hỏi nhiều bước phụ thuộc.

---

## 6. Tổng kết & Mức độ ưu tiên

### ✅ Điểm tốt của source code hiện tại

- **6/6 tính năng quan trọng nhất** (Checkout, Hủy đơn, Nạp ví, Admin cập nhật đơn, Duyệt phiếu nhập, Xử lý trả hàng) đều đã sử dụng **Multi-Document Transaction** đúng cách
- Sử dụng pattern `session.withTransaction()` với auto-rollback thay vì manual `startTransaction/commitTransaction` → an toàn hơn
- Tất cả lệnh ghi bên trong transaction đều truyền `{ session }` → đảm bảo isolation

### ⚠️ Hành động cần thực hiện

```mermaid
gantt
  title Lộ trình khắc phục ACID
  dateFormat  YYYY-MM-DD
  section Ưu tiên cao
    Bọc transaction cho auth/register     :crit, a1, 2026-05-23, 1d
    Bọc transaction cho cart merge login  :crit, a2, 2026-05-23, 1d
  section Ưu tiên trung bình
    Fix race condition voucher nạp ví   :a3, 2026-05-24, 1d
    Thêm unique index ReturnRequest     :a4, 2026-05-24, 1d
    Fix địa chỉ mặc định               :a5, 2026-05-25, 1d
  section Atlas Triggers
    Trigger membershipTier              :a6, 2026-05-26, 1d
    Trigger finalPrice                  :a7, 2026-05-26, 1d
    Trigger Wallet Audit Log            :a8, 2026-05-27, 1d
    Trigger Stock Alert                 :a9, 2026-05-27, 1d
```

### 📊 Điểm ACID tổng thể: **7.5 / 10**

| Tiêu chí | Điểm | Ghi chú |
|:--|:--|:--|
| Atomicity các tính năng chính | 9/10 | 6/6 tính năng lõi đã có transaction |
| Atomicity các tính năng phụ | 5/10 | Auth, Cart merge, Address còn thiếu |
| Consistency (Schema validation) | 7/10 | Có unique indexes nhưng thiếu ở ReturnRequest |
| Isolation (Race condition) | 7/10 | Voucher validation ngoài transaction |
| Durability | 9/10 | MongoDB default writeConcern đã đủ tốt |

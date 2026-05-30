# Atlas Trigger Guideline

Tai lieu nay huong dan nen chuyen logic nao tu backend sang MongoDB Atlas Trigger trong project IE103 Bookstore, logic nao khong nen chuyen, va cach chuyen an toan.

Atlas Database Trigger phu hop cho logic event-driven sau khi database da co thay doi: cap nhat field phai sinh, aggregate thong ke, denormalized read model, audit/notification. Trigger khong nen thay transaction backend cho cac thao tac can dung ngay trong response checkout/thanh toan.

## Nguyen Tac Chinh

1. Trigger chay sau khi document thay doi.
   - Trigger khong phai validation dong bo truoc khi ghi.
   - Neu user can biet ket qua ngay trong response API, logic do nen nam o backend transaction.

2. Trigger co the bi tre hoac suspended.
   - Khong dung trigger cho logic bat buoc hoan tat truoc khi order thanh cong.
   - Phai co job/script doi soat lai du lieu neu trigger fail.

3. Trigger co the tao recursion.
   - Neu trigger update lai chinh collection dang watch, phai co guard.
   - Vi du dung field `triggerMeta.finalPriceSyncedAt` hoac match expression chi bat khi field input thay doi.

4. Trigger nen idempotent.
   - Chay lai trigger nhieu lan khong duoc cong trung tien/diem/so luong.
   - Nen dung `$set` theo ket qua tinh lai, hoac ledger/marker de tranh `$inc` trung.

5. Business invariant quan trong van nam trong backend transaction.
   - Tru ton kho.
   - Tru vi.
   - Tang voucher usedCount.
   - Enforce flash sale quantity limit.
   - Tao order va xoa cart.

## Bang Quyet Dinh Cho Project Nay

| Logic | Hien o dau | Nen chuyen sang Trigger? | Ly do |
|---|---|---:|---|
| Tinh `Book.finalPrice` tu `listPrice` va `discountPercent` | `Book.ts`, `admin/book.routes.ts`, seed | Co | Day la derived field, co the tinh lai sau insert/update book. |
| Cap nhat `Book.avgRating`, `Book.reviewCount` khi co review | `review.routes.ts` | Co | Derived aggregate, trigger giup dong bo neu review duoc tao/sua/xoa tu admin/import. |
| Dashboard KPI/doanh thu/ngay/trang thai don | `admin/dashboard.routes.ts` | Co, nen tao read model rieng | Aggregate doc nhieu collection, co the denormalize vao `DashboardStats`. |
| Cap nhat `membershipTier` theo `membershipPoints` | `admin/order.routes.ts`, `user.routes.ts` | Co dieu kien | Tier la derived field tu points. Trigger co the set tier khi points doi. |
| Cong/tru `membershipPoints` khi order giao thanh cong/returned | `admin/order.routes.ts`, `admin/return.routes.ts` | Can can than | Co the lam bang trigger neu co idempotency marker. Neu khong, giu backend transaction. |
| Tao `AdminLog` | `adminLogger.ts` | Khong thay the hoan toan | Trigger khong biet actor/note tu request neu backend khong ghi metadata. |
| Tru `stockQuantity`, tang `soldQuantity` khi checkout | `order.routes.ts` | Khong | Can atomic trong transaction, user phai biet ngay con hang hay khong. |
| Tang/giam `Voucher.usedCount` | `order.routes.ts`, `wallet.routes.ts` | Khong | Can enforce gioi han dung voucher ngay luc checkout/nap vi. |
| Tru/cong `Wallet` balance | `order.routes.ts`, `wallet.routes.ts`, return routes | Khong | Tien la invariant quan trong, phai transaction dong bo. |
| Duyet phieu nhap va tinh MAC costPrice | `admin/inventory.routes.ts` | Khong nen | Anh huong ton kho/gia von, can transaction va response ro rang. |
| Tao `statusHistory` cho order | `order.routes.ts`, `admin/order.routes.ts` | Khong nen | Can actor/note/transition rule tu request. |
| Doi soat wallet/order/book stock | Chua co | Co, scheduled trigger/job | Nen co trigger/job kiem tra lech du lieu, khong sua thay transaction chinh. |

## Trigger 1 - Book Final Price

### Nen chuyen vi sao

Hien `server/src/models/Book.ts` co comment `finalPrice is now calculated by MongoDB Atlas Trigger`, nhung backend van phu thuoc vao `finalPrice` khi:

- filter/sort sach theo gia trong `book.routes.ts`
- checkout tinh `lineTotal` trong `order.routes.ts`
- hien thi gia o frontend

Neu trigger khong ton tai hoac fail, book moi co the thieu `finalPrice`.

### Collection

- Database: database Atlas cua app, vi du `bookstore_prod`
- Collection: `books`
- Operation: Insert, Update, Replace
- Full Document: On
- Event Ordering: On

### Match Expression

Chi nen trigger khi cac field gia thay doi:

```json
{
  "$or": [
    { "operationType": "insert" },
    { "operationType": "replace" },
    { "updateDescription.updatedFields.listPrice": { "$exists": true } },
    { "updateDescription.updatedFields.discountPercent": { "$exists": true } }
  ]
}
```

### Function Mau

```js
exports = async function(changeEvent) {
  const doc = changeEvent.fullDocument;
  if (!doc) return;

  const listPrice = Number(doc.listPrice || 0);
  const discountPercent = Math.min(100, Math.max(0, Number(doc.discountPercent || 0)));
  const finalPrice = Math.round(listPrice * (1 - discountPercent / 100));

  if (doc.finalPrice === finalPrice) return;

  const books = context.services
    .get("mongodb-atlas")
    .db("bookstore_prod")
    .collection("books");

  await books.updateOne(
    { _id: doc._id },
    {
      $set: {
        finalPrice,
        "triggerMeta.finalPriceSyncedAt": new Date()
      }
    }
  );
};
```

### Backend can sua

- Khi tao/update book, backend van nen tinh `finalPrice` tam thoi de response dung ngay.
- Trigger dong vai tro dong bo lan cuoi, tranh lech khi import/admin sua truc tiep trong Atlas.
- Khong nen chi dua vao trigger neu UI can hien gia ngay sau request.

## Trigger 2 - Book Rating Aggregate

### Nen chuyen vi sao

Hien `review.routes.ts` tao review roi aggregate lai reviews de set:

- `Book.avgRating`
- `Book.reviewCount`

Logic nay la derived aggregate. Neu sau nay admin an/hien review, xoa review, import review, thi book rating co the lech neu cac route do khong goi lai aggregate.

### Collection

- Collection: `reviews`
- Operation: Insert, Update, Replace, Delete
- Full Document: On
- Document Preimage: On neu muon xu ly Delete de biet `bookId`
- Event Ordering: On

### Match Expression

```json
{
  "$or": [
    { "operationType": "insert" },
    { "operationType": "delete" },
    { "updateDescription.updatedFields.rating": { "$exists": true } },
    { "updateDescription.updatedFields.isApproved": { "$exists": true } }
  ]
}
```

### Function Mau

```js
exports = async function(changeEvent) {
  const db = context.services.get("mongodb-atlas").db("bookstore_prod");
  const reviews = db.collection("reviews");
  const books = db.collection("books");

  const bookId =
    changeEvent.fullDocument?.bookId ||
    changeEvent.fullDocumentBeforeChange?.bookId;

  if (!bookId) return;

  const stats = await reviews.aggregate([
    { $match: { bookId, isApproved: true } },
    {
      $group: {
        _id: "$bookId",
        avgRating: { $avg: "$rating" },
        reviewCount: { $sum: 1 }
      }
    }
  ]).toArray();

  const next = stats[0] || { avgRating: 0, reviewCount: 0 };

  await books.updateOne(
    { _id: bookId },
    {
      $set: {
        avgRating: Math.round((next.avgRating || 0) * 10) / 10,
        reviewCount: next.reviewCount || 0,
        "triggerMeta.ratingSyncedAt": new Date()
      }
    }
  );
};
```

### Backend can sua

- Da bo doan aggregate update book rating trong `server/src/routes/review.routes.ts`.
- De UX dung ngay, route co the tra review moi, frontend reload rating sau.
- Nen co script `rebuild-book-ratings` de tinh lai toan bo khi trigger fail.

## Trigger 3 - Membership Tier From Points

### Nen chuyen vi sao

`membershipTier` la field phai sinh tu `membershipPoints`. Hien backend co helper `getTierFromPoints` va nhieu route co the cap nhat user points/tier. Neu mot route chi update points ma quen update tier, du lieu se lech.

### Collection

- Collection: `users`
- Operation: Update, Replace
- Full Document: On
- Event Ordering: On

### Match Expression

```json
{
  "updateDescription.updatedFields.membershipPoints": {
    "$exists": true
  }
}
```

### Function Mau

```js
function tierFromPoints(points) {
  if (points >= 2000) return "kim_cuong";
  if (points >= 500) return "vang";
  if (points >= 100) return "bac";
  return "than_thiet";
}

exports = async function(changeEvent) {
  const user = changeEvent.fullDocument;
  if (!user) return;

  const tier = tierFromPoints(Number(user.membershipPoints || 0));
  if (user.membershipTier === tier) return;

  const users = context.services
    .get("mongodb-atlas")
    .db("bookstore_prod")
    .collection("users");

  await users.updateOne(
    { _id: user._id },
    {
      $set: {
        membershipTier: tier,
        "triggerMeta.membershipTierSyncedAt": new Date()
      }
    }
  );
};
```

### Backend can sua

- Da sua backend de chi update `membershipPoints` trong:
  - `server/src/routes/admin/order.routes.ts`
  - `server/src/routes/admin/return.routes.ts`
- Trigger set `membershipTier`.
- Van nen validate khong cho points am.

## Trigger 4 - Dashboard Read Model

### Nen chuyen vi sao

`admin/dashboard.routes.ts` moi request lai:

- count orders
- aggregate revenue
- count customers
- count active books
- aggregate order status chart
- aggregate daily revenue

Voi data lon, dashboard se cham. Co the tao collection `dashboard_stats` va update bang trigger khi orders/books/users thay doi.

### Collection moi goi y

`dashboard_stats`

```js
{
  _id: "global",
  totalOrders: 0,
  totalRevenue: 0,
  totalCustomers: 0,
  totalActiveBooks: 0,
  orderStatusCounts: {
    pending: 0,
    prepare_to_deliver: 0,
    delivering: 0,
    successful_delivery: 0,
    canceled: 0,
    returned: 0
  },
  updatedAt: ISODate()
}
```

`daily_revenue_stats`

```js
{
  _id: "2026-05-27",
  date: "2026-05-27",
  revenue: 0,
  ordersCount: 0,
  updatedAt: ISODate()
}
```

### Trigger order stats

- Collection: `orders`
- Operation: Insert, Update, Replace
- Full Document: On
- Document Preimage: On neu can biet status cu de tru count
- Event Ordering: On

### Function y tuong

```js
exports = async function(changeEvent) {
  const db = context.services.get("mongodb-atlas").db("bookstore_prod");
  const stats = db.collection("dashboard_stats");
  const daily = db.collection("daily_revenue_stats");

  const after = changeEvent.fullDocument;
  const before = changeEvent.fullDocumentBeforeChange;

  if (!after) return;

  const validRevenueStatus = (status) => !["canceled", "returned"].includes(status);

  // Cach an toan nhat: voi dashboard nho, rebuild mot phan bang aggregate
  // thay vi inc/dec phuc tap de tranh lech do retry trigger.
  const orderAgg = await db.collection("orders").aggregate([
    { $match: { status: { $nin: ["canceled", "returned"] } } },
    { $group: { _id: null, totalOrders: { $sum: 1 }, totalRevenue: { $sum: "$totalAmount" } } }
  ]).toArray();

  const statusAgg = await db.collection("orders").aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]).toArray();

  const orderStatusCounts = {};
  for (const row of statusAgg) orderStatusCounts[row._id] = row.count;

  await stats.updateOne(
    { _id: "global" },
    {
      $set: {
        totalOrders: orderAgg[0]?.totalOrders || 0,
        totalRevenue: orderAgg[0]?.totalRevenue || 0,
        orderStatusCounts,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
};
```

### Backend can sua

- `admin/dashboard.routes.ts` doc tu `dashboard_stats` va `daily_revenue_stats`.
- Neu stats chua co, fallback aggregate truc tiep.
- Them endpoint admin `POST /api/admin/dashboard/rebuild` neu can.

## Trigger 5 - Book Popularity / Recommendation Read Model

### Nen chuyen vi sao

`BookClickHistory` duoc tao moi moi lan user click sach. Recommendation hien lay 5 click gan nhat roi query book/category. Neu data click lon, co the tao aggregate read model:

- `book_popularity_daily`
- `user_category_interest`
- `guest_category_interest`

### Collection

- Watch: `bookclickhistories`
- Operation: Insert
- Full Document: On
- Event Ordering: Off neu traffic click lon.

### Function y tuong

```js
exports = async function(changeEvent) {
  const click = changeEvent.fullDocument;
  if (!click) return;

  const db = context.services.get("mongodb-atlas").db("bookstore_prod");
  const books = db.collection("books");
  const popularity = db.collection("book_popularity_daily");

  const book = await books.findOne({ _id: click.bookId }, { projection: { categoryId: 1 } });
  if (!book) return;

  const date = new Date().toISOString().slice(0, 10);

  await popularity.updateOne(
    { date, bookId: click.bookId },
    {
      $inc: { clicks: 1 },
      $set: {
        categoryId: book.categoryId,
        updatedAt: new Date()
      }
    },
    { upsert: true }
  );
};
```

### Backend can sua

- Recommendation co the doc them tu read model de lay sach dang hot.
- Khong can thay toan bo recommendation ngay.

## Trigger/Job 6 - Data Reconciliation

### Nen co vi sao

Du trigger hay backend transaction deu co the loi do deploy, bug, hoac script seed/reset chay nham. Nen co trigger/job doi soat.

Nen lam bang Scheduled Trigger hoac script admin, khong nhat thiet Database Trigger.

### Check nen co

- Rebuild `Book.avgRating`, `Book.reviewCount` tu `reviews`.
- Rebuild `Book.soldQuantity` tu `orders` successful/non-canceled.
- Rebuild `Voucher.usedCount` tu `orders` khong canceled.
- Kiem tra wallet balance co bang tong ledger `WalletTransaction` hay khong.
- Kiem tra order paid/refunded co transaction tuong ung.

## Logic Khong Nen Chuyen Sang Trigger

### Checkout

Khong chuyen cac buoc sau sang trigger:

- Tao order.
- Tru kho.
- Tang `soldQuantity`.
- Tru vi.
- Tang voucher `usedCount`.
- Xoa cart.
- Tang flash sale `soldCount`.

Ly do:

- Tat ca can nam trong mot transaction.
- API checkout phai tra thanh cong/thong bao loi ngay.
- Trigger chay sau ghi, neu trigger fail thi order co the thanh cong nhung kho/vi/voucher chua cap nhat.

### Wallet Balance

Khong nen dung trigger `WalletTransaction -> Wallet.balance` lam source of truth neu app can hien so du ngay sau nap/checkout.

Nen giu:

- Backend transaction cap nhat wallet balance va tao wallet transaction cung luc.

Co the dung trigger de:

- Tao audit.
- Cap nhat bang doi soat.
- Canh bao neu ledger va balance lech.

### Inventory MAC

Khong nen approve receipt roi de trigger cap nhat `Book.stockQuantity/costPrice`.

Nen giu:

- Approve receipt + update book stock/cost trong cung transaction backend.

Co the dung trigger de:

- Ghi audit receipt approved.
- Tao notification cho admin.

### Order Status History

Khong nen de trigger tu dong doan actor/note.

Nen giu:

- Backend service `transitionOrderStatus` nhan actor, note, oldStatus, newStatus.

Co the dung trigger de:

- Gui notification.
- Cap nhat read model dashboard.

## Thu Tu Trien Khai Khuyen Nghi

1. Lam trigger `book-final-price-sync`.
2. Lam trigger `review-book-rating-sync`.
3. Lam trigger `user-membership-tier-sync`.
4. Tao `dashboard_stats` va trigger order stats.
5. Tao scheduled reconciliation job.
6. Sau khi trigger on dinh moi xoa bot logic backend trung lap.

Khong lam:

- Khong chuyen checkout sang trigger.
- Khong chuyen tru vi/tru kho/tang voucher sang trigger.
- Khong de trigger xu ly logic can rollback cung order.

## Cach Tao Trigger Tren Atlas UI

1. Vao MongoDB Atlas project.
2. Chon `Triggers`.
3. Chon `Add Trigger`.
4. Chon `Database Trigger`.
5. Chon Cluster, Database, Collection.
6. Chon operation type: Insert/Update/Replace/Delete tuy trigger.
7. Bat `Full Document` neu function can document sau thay doi.
8. Chi bat `Document Preimage` khi that su can document truoc thay doi.
9. Them `Match Expression` de giam event thua.
10. Viet Function.
11. Test tren database dev truoc.
12. Export config bang App Services CLI neu muon version control.

## Checklist Khi Viet Trigger

- Trigger co idempotent khong?
- Trigger co the tao recursion khong?
- Neu trigger chay lai 2 lan, data co bi cong trung khong?
- Neu trigger fail, co script rebuild khong?
- Neu trigger bi tre, UI/API co chap nhan khong?
- Co match expression de tranh bat moi update khong?
- Co can Full Document khong?
- Co that su can Preimage khong?
- Co log loi vao collection rieng khong?
- Da test tren database dev chua?

## Mau Logging Loi Trigger

```js
async function logTriggerError(db, triggerName, changeEvent, error) {
  await db.collection("trigger_errors").insertOne({
    triggerName,
    documentKey: changeEvent.documentKey,
    operationType: changeEvent.operationType,
    errorMessage: error.message,
    stack: error.stack,
    createdAt: new Date()
  });
}
```

Dung trong function:

```js
exports = async function(changeEvent) {
  const db = context.services.get("mongodb-atlas").db("bookstore_prod");
  try {
    // trigger logic
  } catch (err) {
    await logTriggerError(db, "book-final-price-sync", changeEvent, err);
    throw err;
  }
};
```

## Ghi Chu Theo Tai Lieu MongoDB

- Database Trigger chay server-side khi co thay doi trong Atlas cluster.
- Trigger dua tren MongoDB change streams.
- Co the cau hinh theo collection/database/deployment.
- Co the dung match expression va project expression de gioi han event.
- Event ordering giup xu ly lan luot, nhung cham hon.
- Trigger co the suspended neu change stream gap van de; auto-resume co the bo qua event da miss.
- Preimage co overhead ve storage/compute, chi bat khi can.

Tai lieu tham khao:

- https://www.mongodb.com/docs/atlas/atlas-ui/triggers/database-triggers/
- https://www.mongodb.com/docs/manual/changeStreams/

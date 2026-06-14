# Phan tich he thong Bookstore theo source hien tai

> Pham vi ra soat: `client/src`, `server/src`, Docker, cac Mongoose schema va route dang co tai commit `c58caef`, ngay 11/06/2026.
>
> Ket luan ngan: he thong la **kien truc 3 tier o muc trien khai**, nhung backend **chua phai kien truc 3 lop noi bo nghiem ngat**. Source hien co 19 collection, 58 index do Mongoose khai bao (77 index vat ly neu tinh ca `_id`) va 8 noi dung dung cu phap aggregation, gom 6 lenh `aggregate()` va 2 update pipeline.

## 1. Mo ta bai toan

Bookstore la website thuong mai dien tu ban sach, phuc vu bon nhom tac nhan:

- Khach vang lai: xem/tim sach, nhan goi y, tao gio, dat hang va tra cuu don ma khong can tai khoan.
- Khach hang da dang nhap: co them so dia chi, vi noi bo, hang thanh vien, voucher theo tai khoan, lich su don va danh gia sach da mua.
- Admin: quan ly sach, danh muc, don hang, khach hang, khuyen mai, yeu cau tra hang, phieu nhap kho va nhat ky.
- Super admin: co them quyen tao/nang cap admin va duyet hoac tu choi phieu nhap kho.

Pham vi nghiep vu da co trong source:

1. Danh muc sach dang cay, danh sach sach, tim kiem text, bestseller, sach moi, Deal Hot va Flash Sale.
2. Goi y sach dua tren lich su click, danh muc da xem va so thich danh muc cua user.
3. Gio hang cho guest hoac user; gio guest duoc gop vao gio user khi dang ky/dang nhap.
4. Checkout voi COD, vi noi bo va mot luong VNPAY dang mo phong.
5. Voucher san pham, voucher van chuyen, voucher nap vi; gioi han toan cuc va theo tung user.
6. Quan ly ton kho, so luong da ban, gia von binh quan sau moi lan nhap.
7. Vong doi don hang, huy don, giao lai, hoan tien, tra hang va diem thanh vien.
8. Danh gia chi danh cho user da nhan hang thanh cong.
9. Dashboard doanh thu, lai gop, van hanh, so du vi va bieu do theo ngay.

Ngoai pham vi hoac chua hoan thien:

- Khong co tich hop cong van chuyen.
- VNPAY chua co payment URL, IPN/webhook, chu ky, doi soat va callback server.
- Atlas Trigger tinh `Book.finalPrice` va dong bo rating duoc source tham chieu nhung cau hinh trigger khong nam trong repository.
- Khong co email/SMS xac nhan don hoac hoan tien.

## 2. Kien truc he thong

### 2.1 So do trien khai

```mermaid
flowchart LR
    U[Browser]
    N[Next.js 16 / React 19<br/>Port 3000]
    E[Express API / Node.js<br/>Port 5001]
    M[Mongoose 8]
    A[(MongoDB Atlas)]
    T[Atlas Triggers<br/>ngoai repository]

    U --> N
    N -->|Axios NEXT_PUBLIC_API_URL| E
    N -->|Server fetch INTERNAL_API_URL| E
    E --> M --> A
    T --> A
```

Docker Compose chi khoi chay hai container `client` va `server`. MongoDB khong nam trong Compose; backend ket noi truc tiep Atlas bang `MONGODB_URI`.

### 2.2 Day la 3 tier, khong phai backend 3 layer nghiem ngat

| Tier | Thanh phan | Trach nhiem |
|---|---|---|
| Presentation | Next.js pages/components, Zustand, Axios, React | UI, state phien dang nhap, form validation co ban, goi API |
| Application | Express middleware va route handler | Xac thuc, phan quyen, nghiep vu, transaction, goi model |
| Data | Mongoose + MongoDB Atlas | Luu tru document, index, unique constraint, transaction |

Vi vay, goi toan he thong la **kien truc 3 tier** la dung. Tuy nhien ben trong backend, route handler dang dong thoi lam viec cua Controller, Service va Repository:

```text
routes/order.routes.ts
  -> doc request
  -> kiem tra nghiep vu
  -> tinh tien
  -> mo transaction
  -> truy van/cap nhat Mongoose
  -> tao HTTP response
```

Backend chua tach thanh:

```text
Controller -> Service/Use case -> Repository -> MongoDB
```

Dieu nay khong lam he thong sai, nhung lam route dai, kho unit test rieng nghiep vu va de trung logic. Vi du logic hoan ton kho/hoan voucher xuat hien ca trong route huy don cua user va route cap nhat trang thai cua admin.

### 2.3 Cac module backend

- Public/customer: `auth`, `categories`, `books`, `cart`, `orders`, `vouchers`, `reviews`, `wallet`, `user`.
- Admin: `books`, `categories`, `orders`, `customers`, `promotions`, `returns`, `inventory`, `logs`, `users`, `dashboard`.
- Cross-cutting: JWT auth, optional auth, RBAC, rate limit, Helmet, CORS, logging va MongoDB transaction.

Middleware Zod `middlewares/validate.ts` da ton tai nhung **khong duoc gan vao route nao**. Phan lon route dang validate thu cong, nen quy tac dau vao khong dong nhat.

### 2.4 Cach guest hoat dong

`client/src/lib/api.ts` sinh chuoi `sessionToken` trong `localStorage` va gui no qua header `x-session-token` trong moi request.

Token nay duoc su dung truc tiep tai:

- `carts.sessionToken`: nhan dien gio guest.
- `bookclickhistories.sessionToken`: nhan dien lich su click guest. Click cua user dang nhap chi luu `userId`; guest chi luu `sessionToken`.
- `orders.sessionToken`: ghi dau don guest.

Collection `guestsessions` **khong tham gia cac luong tren**. Source khong tao/cap nhat `GuestSession`; model nay chi bi doc boi API admin `/api/admin/customers/guests`. Do do:

- TTL cua `guestsessions.expiresAt` van dung ve ky thuat, nhung collection gan nhu khong co du lieu do app tao.
- Du lieu guest thuc te khong tu het han theo `GuestSession`.
- Khi login/register, gio hang va `BookClickHistory` guest duoc chuyen sang `userId` trong cung transaction.
- Guest tra cuu don bang `orderCode + recipientPhone`, khong dua tren `sessionToken`.

## 3. Thiet ke co so du lieu

### 3.1 Tong quan collection

| Collection | Noi dung va cach hoat dong | Embed/reference va ly do |
|---|---|---|
| `users` | Tai khoan, role, trang thai, diem/hang thanh vien, so thich, refresh token | `preferences` la mang chuoi ObjectId cua Category. Mat khau luu hash. |
| `addresses` | So dia chi cua user | Reference `userId`; tach rieng vi mot user co nhieu dia chi va CRUD doc lap. |
| `guestsessions` | Du kien luu ho so tam cua guest va ngay het han | Hien khong duoc luong guest su dung. TTL xoa theo `expiresAt`. |
| `carts` | Mot gio cho moi user hoac session token | Embed `items` vi gio duoc doc/ghi nhu mot aggregate, kich thuoc nho va can update atomic. `bookId` la reference de lay gia/ton hien tai. |
| `bookclickhistories` | Moi click gom sach, thoi diem va dung mot trong `userId/sessionToken`; click trung cung sach trong 10 phut bi bo qua; du lieu het han sau 180 ngay | Reference toi User/Book; tach rieng vi lich su tang theo thoi gian va duoc dung de xep hang recommendation. |
| `books` | Master data sach, gia, ton, luot ban, rating tong hop | Reference `categoryId`; khong embed category de tranh lap du lieu khi doi ten/cau truc. |
| `categories` | Cay danh muc bang `parentId`, `level`, `sortOrder` | Self-reference phu hop cay thay doi doc lap. `level` la du lieu dan xuat de sap xep nhanh. |
| `reviews` | Mot danh gia/user/sach, rating, noi dung, anh, verified purchase | Reference User va Book; tach rieng vi so review tang lon. Book embed `avgRating/reviewCount` nhu du lieu tong hop. |
| `dealhotitems` | Danh sach sach duoc ghim Deal Hot va thu tu hien thi | Reference Book; moi item co vong doi quan tri rieng. |
| `flashsales` | Su kien, khoang thoi gian va danh sach sach sale | Embed `items` de giu gia sale, quota, soldCount trong cung document va reserve atomic. |
| `orders` | Don hang, nguoi nhan, thanh toan, voucher, tong tien, trang thai | Embed `items` va `statusHistory`; reference user/voucher. Item la snapshot co chu dich de don cu khong doi khi Book doi ten/gia/gia von. |
| `returnrequests` | Mot yeu cau tra hang cho moi order | Reference Order/User/Admin; tach rieng vi co workflow pending/approved/rejected/completed. |
| `inventoryreceipts` | Phieu nhap, nguoi tao/duyet, cac dong hang, tong gia tri | Embed `items` vi cac dong la thanh phan bat bien cua phieu; reference Book/User. |
| `vouchers` | Dieu kien, loai, muc giam, thoi gian, quota toan cuc | Master document; `usedCount` la counter denormalized de reserve atomic. |
| `voucherusages` | Counter su dung voucher cua tung user | Reference User/Voucher; compound unique dam bao mot counter/user/voucher. |
| `wallets` | So du goc va thuong cua mot user | Reference User, quan he 1-1 bang unique index. `totalBalance` chi la virtual, khong luu DB. |
| `wallettransactions` | So cai giao dich vi | Reference Wallet; append-only theo y tuong, co `referenceId` de idempotency nap tien. |
| `depositpromotions` | Chuong trinh tu dong thuong theo muc nap | Document rieng vi co thoi gian hieu luc va co the thay doi doc lap. |
| `adminlogs` | Audit hanh dong admin, before/after va IP | Reference Admin; du lieu tu xoa sau 7 ngay bang TTL. |

### 3.2 Vi sao embed

Embed duoc dung khi du lieu:

- Thuoc tron ven ve document cha.
- Thuong duoc doc cung cha.
- Can cap nhat atomic trong mot document.
- Co kich thuoc du kien gioi han.

Bon truong hop quan trong:

1. `Cart.items`: cho phep `$push`, `$pull`, `$inc items.$.quantity` atomic.
2. `FlashSale.items`: cho phep reserve `soldCount` bang update pipeline duy nhat.
3. `Order.items`: la snapshot phap ly/nghiep vu tai thoi diem mua, khong phai ban sao cache cua Book.
4. `Order.statusHistory`: lich su gan chat voi mot don va luon hien thi cung don.

Rui ro cua embed hien tai:

- Khong co gioi han so item trong cart/order/flash sale o database.
- Khong co rule Mongoose ngan trung `bookId` ben trong `Cart.items` hay `FlashSale.items`.
- Document lon dan neu history khong bi gioi han, du trong bai toan nay kha nang vuot 16 MB la thap.

### 3.3 Vi sao reference

Reference duoc dung khi du lieu:

- Duoc chia se boi nhieu aggregate, nhu User, Book, Category, Voucher.
- Tang khong gioi han, nhu Review, ClickHistory, WalletTransaction.
- Co vong doi va quyen truy cap rieng, nhu Address, ReturnRequest, InventoryReceipt.

MongoDB khong co foreign key. `ref` cua Mongoose chi ho tro `populate()`, khong ngan xoa document cha. Vi vay source phai tu bao ve tham chieu. Category delete da kiem tra child/book, nhung nhieu quan he khac van co the tao orphan neu thao tac truc tiep trong Compass.

### 3.4 Du lieu dan xuat va snapshot

- `Book.finalPrice`: duoc ghi chu la do Atlas Trigger tinh tu `listPrice` va `discountPercent`.
- `Book.avgRating/reviewCount`: duoc ghi chu la do Atlas Trigger `review-book-rating-sync` dong bo.
- `Voucher.usedCount`, `FlashSale.items.soldCount`, `Book.soldQuantity`: counter de tranh phai aggregate moi request.
- `Order.items.*`, cac muc discount va `costPrice`: snapshot giup bao toan lich su va tinh lai loi nhuan.

Hai Atlas Trigger la phu thuoc van hanh quan trong nhung khong co Infrastructure as Code trong repo. Neu trigger bi tat, gia ban/rating se cu ma API khong nhan duoc loi.

## 4. Luong nghiep vu mua hang den khi nhan hang

### 4.1 Xem sach va tao gio

1. Trinh duyet sinh `sessionToken` neu chua co.
2. User xem sach; frontend goi `POST /books/:id/click`.
3. Backend xac minh Book active, bo qua click trung trong 10 phut va tao `BookClickHistory`: guest co `sessionToken`, user dang nhap co `userId`.
4. Khi them gio, backend xac minh ObjectId, sach dang active, quantity la so nguyen duong va khong vuot ton hien tai.
5. Cart duoc upsert theo user/session. Partial unique index ngan hai gio cung owner.
6. Item cu duoc `$inc`; item moi duoc `$push`; cac filter atomic han che race condition.

Ton kho o cart chi la kiem tra tam thoi, chua reserve. Ton chi duoc tru tai checkout.

### 4.2 Dang nhap/dang ky giua qua trinh mua

Trong transaction auth:

1. Guest cart duoc claim bang cach dat `sessionToken = null`.
2. User cart duoc upsert.
3. Item guest duoc gop vao item user theo `bookId`.
4. Guest cart duoc xoa.
5. Lich su click guest duoc chuyen sang `userId` va xoa `sessionToken`.

So luong sau merge khong duoc clamp theo ton kho. Checkout van kiem tra lai nen khong oversell, nhung user co the nhin thay quantity vuot ton sau login.

### 4.3 Checkout

Backend khong tin tong tien frontend. Toan bo gia duoc tinh lai:

1. Tim cart theo `userId` hoac `sessionToken`.
2. Lay Book hien tai, ap gia Flash Sale dang hieu luc.
3. Kiem tra sach active va ton kho.
4. Tao snapshot item va tinh `subtotal`.
5. Kiem tra voucher: loai, active, thoi gian, hang thanh vien, public/private, min order, quota toan cuc va quota user.
6. Tinh discount san pham, discount thanh vien, phi ship co dinh 30.000d, discount ship va `totalAmount`.
7. Mo MongoDB transaction:
   - Neu tra vi: doc so du moi nhat, tru bonus truoc, principal sau bang conditional update.
   - Tao Order.
   - Tru `Book.stockQuantity`, tang `soldQuantity` bang filter `stockQuantity >= quantity`.
   - Reserve quota Flash Sale bang update aggregation pipeline.
   - Tang `Voucher.usedCount` bang conditional update.
   - Tang `VoucherUsage.usedCount` bang upsert + compound unique.
   - Xoa item trong cart.
8. Bat ky buoc nao loi thi transaction rollback toan bo.

Trang thai sau checkout:

- COD: `status=pending`, `paymentStatus=pending`.
- Wallet: `status=prepare_to_deliver`, `paymentStatus=paid`.
- VNPAY: `status=pending`, `paymentStatus=pending`.

### 4.4 VNPAY hien tai

Frontend chi hien toast "dang chuyen huong", doi 1,5 giay, thong bao thanh cong mo phong va chuyen sang trang success. Backend khong tao giao dich cong thanh toan va khong cap nhat `paymentStatus`.

He qua:

- Don VNPAY co the duoc giao nhung van `paymentStatus=pending`.
- Khi admin danh dau giao thanh cong, code chi doi COD thanh `paid`.
- Huy/tra don VNPAY co the khong hoan tien do dieu kien hoan dua vao `paymentStatus === paid`.

Day la khoang trong nghiep vu nghiem trong, khong nen mo VNPAY that truoc khi co callback server da xac minh chu ky va idempotency.

### 4.5 Xu ly va giao hang

May trang thai duoc backend gioi han:

```text
pending
  -> prepare_to_deliver
  -> canceled

prepare_to_deliver
  -> delivering
  -> canceled

delivering
  -> successful_delivery
  -> unsuccessful_delivery
  -> canceled

unsuccessful_delivery
  -> delivering
  -> canceled
```

`successful_delivery`, `canceled`, `returned` la trang thai ket thuc trong route cap nhat don.

Khi giao thanh cong:

- COD duoc danh dau `paymentStatus=paid`.
- User nhan `floor(totalAmount / 10000)` diem, chi mot lan nho `pointsEarned`.
- Source **khong cap nhat `membershipTier` tu so diem moi**, du `getTierFromPoints()` da ton tai.

User da dang nhap theo doi trong tai khoan. Guest tra cuu bang ma don va so dien thoai, co rate limit 5 lan/15 phut.

### 4.6 Huy don

User/admin claim trang thai bang conditional `findOneAndUpdate`, sau do trong transaction:

- Hoan vi neu don da paid va khong phai COD.
- Neu da giao di, tru phi ship sau discount khoi so tien hoan.
- Phuc hoi stock/soldQuantity.
- Giam Flash Sale soldCount.
- Giam `VoucherUsage.usedCount` cua user.
- Ghi status history va thong tin refund.

Loi con lai: `Voucher.usedCount` toan cuc **khong duoc giam** khi huy, trong khi `VoucherUsage` cua user duoc giam. Quota toan cuc va quota user se lech.

Guest co backend cancel neu gui `orderCode + recipientPhone`, nhung man hinh tra cuu guest khong co nut huy.

### 4.7 Tra hang

1. Chi don `successful_delivery` trong 7 ngay tinh tu `order.updatedAt` duoc tao request.
2. Unique index `returnrequests.orderId` dam bao mot request/don.
3. Admin approve trong transaction:
   - Claim request `pending -> approved`.
   - Kiem tra order van `successful_delivery`.
   - Phuc hoi ton kho.
   - Hoan cac khoan vi da su dung; VNPAY chi gan so refund logic, chua goi cong.
   - Tru diem thanh vien.
   - Doi order thanh `returned` va ghi history.
4. Route co trang thai `completed`, nhung UI admin chi approve/reject; approve da thuc hien toan bo restock/refund ngay.

Loi frontend: form khoi tao `reasonType="damaged"` va co option `missing_item`, trong khi model chi cho:

```text
defective, wrong_item, damaged_shipping, changed_mind, other
```

Submit ma khong doi select co the gui `damaged` va bi Mongoose tu choi. `missing_item` cung bi tu choi.

## 5. CRUD trong source va mongosh/Compass

MongoDB Compass co tab Documents/Aggregations/Indexes va co embedded shell dung mongosh. Bang sau so sanh API Mongoose trong source voi lenh chay trong shell cua Compass.

| Muc dich | Mongoose trong source | Mongosh tuong duong |
|---|---|---|
| Tao mot document | `Book.create(data)` | `db.books.insertOne(data)` |
| Tao trong transaction | `Order.create([doc], { session })` | `session.getDatabase(dbName).orders.insertOne(doc)` |
| Tao nhieu | `Book.insertMany(formattedData)` | `db.books.insertMany(formattedData)` |
| Doc danh sach | `Book.find(filter).sort(...).skip(...).limit(...)` | `db.books.find(filter).sort(...).skip(...).limit(...)` |
| Doc mot | `Voucher.findOne({ code })` | `db.vouchers.findOne({ code })` |
| Doc theo `_id` | `Book.findById(id)` | `db.books.findOne({ _id: ObjectId(id) })` |
| Dem | `Order.countDocuments(filter)` | `db.orders.countDocuments(filter)` |
| Update mot | `Book.findByIdAndUpdate(id, update, { new: true })` | `db.books.findOneAndUpdate({ _id: ObjectId(id) }, update, { returnDocument: "after" })` |
| Conditional atomic update | `findOneAndUpdate({ stockQuantity: { $gte: q } }, { $inc: ... })` | Cung filter va update bang `db.books.findOneAndUpdate(...)` |
| Update phan tu array | `{ $inc: { "items.$.quantity": q } }` | Cu phap positional `$` giong Mongoose |
| Upsert | `{ new: true, upsert: true, setDefaultsOnInsert: true }` | `{ upsert: true, returnDocument: "after" }`; mongosh khong tu ap default Mongoose |
| Update nhieu | `Address.updateMany(filter, update)` | `db.addresses.updateMany(filter, update)` |
| Xoa mot | `Cart.deleteOne(filter)` | `db.carts.deleteOne(filter)` |
| Tim va xoa | `Address.findOneAndDelete(filter)` | `db.addresses.findOneAndDelete(filter)` |
| Soft delete | `Book.findByIdAndUpdate(id, { isActive: false })` | `db.books.updateOne({ _id: ObjectId(id) }, { $set: { isActive: false } })` |
| Populate reference | `.populate("categoryId")` | `$lookup` trong aggregation, hoac truy van collection thu hai |

### 5.1 Vi du read

Source:

```ts
const books = await Book.find({ categoryId, isActive: true })
  .sort({ soldQuantity: -1 })
  .skip(20)
  .limit(20)
  .populate('categoryId', 'name slug');
```

Mongosh:

```javascript
db.books.aggregate([
  { $match: { categoryId: ObjectId("..."), isActive: true } },
  { $sort: { soldQuantity: -1 } },
  { $skip: 20 },
  { $limit: 20 },
  {
    $lookup: {
      from: "categories",
      localField: "categoryId",
      foreignField: "_id",
      as: "category"
    }
  },
  { $set: { category: { $first: "$category" } } }
]);
```

### 5.2 Vi du atomic stock update

Source:

```ts
await Book.findOneAndUpdate(
  { _id: bookId, stockQuantity: { $gte: quantity } },
  { $inc: { stockQuantity: -quantity, soldQuantity: quantity } },
  { session, new: true }
);
```

Mongosh:

```javascript
db.books.findOneAndUpdate(
  { _id: ObjectId("..."), stockQuantity: { $gte: 2 } },
  { $inc: { stockQuantity: -2, soldQuantity: 2 } },
  { returnDocument: "after" }
);
```

Filter co dieu kien ton kho la phan quan trong. Cach `find()` truoc, sau do `update()` khong co dieu kien se tao race condition.

### 5.3 Vi du transaction trong mongosh

```javascript
const session = db.getMongo().startSession();
const sdb = session.getDatabase(db.getName());

try {
  session.startTransaction();
  sdb.books.updateOne(
    { _id: ObjectId("..."), stockQuantity: { $gte: 1 } },
    { $inc: { stockQuantity: -1, soldQuantity: 1 } }
  );
  sdb.orders.insertOne({ /* snapshot don hang */ });
  session.commitTransaction();
} catch (error) {
  session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```

### 5.4 Khac biet can nho

- Mongoose model `Order` map vao collection `orders`, `BookClickHistory` map vao `bookclickhistories`.
- Mongoose cast chuoi ObjectId; mongosh can `ObjectId("...")`.
- `.populate()` khong phai join o schema; no tao truy van them. Trong mongosh thuong dung `$lookup`.
- `new: true` cua Mongoose tuong duong `returnDocument: "after"`.
- Mongoose default/timestamp/middleware chi chay khi thao tac qua Mongoose phu hop; lenh Compass truc tiep khong tu tao cac gia tri do.
- Cac `findByIdAndUpdate/findOneAndUpdate` trong source hau het khong co `runValidators: true`. Dac biet route promotions gan `req.body` truc tiep, nen Mongoose update validator co the bi bo qua.

## 6. Toan ven du lieu

### 6.1 Danh gia frontend/backend

| Quy tac | Trang thai hien tai |
|---|---|
| Phone user duy nhat | Co unique index; regex Mongoose sai nhe do `[3|5|7|8|9]` cho phep ky tu `|`. Frontend chi `required`. |
| Mot cart/user hoac guest | Tot: partial unique index + upsert + retry duplicate key. |
| Khong oversell | Tot o checkout: conditional stock update trong transaction. |
| Khong vuot Flash Sale quota | Tot hon: update pipeline + transaction. Can ngan duplicate book trong mot FlashSale. |
| Vi khong am | Tot o checkout: conditional debit va transaction; model co `min: 0`. |
| Nap vi idempotent | Backend va partial unique index ho tro `referenceId`; frontend helper hien khong gui `referenceId`, nen moi click tao ID server moi. |
| Voucher quota toan cuc/user | Reserve atomic tot; huy don chi giam quota user, khong giam quota toan cuc. |
| Mot review/user/book | Tot: backend verified purchase + compound unique. Rating tong hop phu thuoc trigger ngoai repo. |
| Mot ReturnRequest/order | Tot: pre-check + unique index. Enum frontend/backend dang lech. |
| May trang thai Order | Tot o admin va cancel: whitelist transition + conditional claim + transaction. |
| Mot dia chi mac dinh/user | Transaction giam rui ro, nhung hai request dong thoi van co the tao hai default vi DB chua co partial unique index. |
| Diem va hang thanh vien | Diem duoc cong/tru; hang khong duoc tinh lai. |
| Gia sach | `finalPrice` phu thuoc Atlas Trigger; khong co fallback/pre-save va trigger khong nam trong repo. |
| VNPAY | Chua dat yeu cau toan ven thanh toan; chi mo phong frontend. |
| Foreign key | Mongoose `ref` khong ngan orphan. Chi mot so route co kiem tra ton tai. |
| Validation request | Phan tan va khong dong nhat; Zod middleware dang khong duoc dung. |
| Admin update Book | Whitelist dung ten field cu `publishedYear/language/weight/pageCount`, trong khi schema/form dung `publishingHouse/releaseDate/weightGrams/pages`; cac field nay khong duoc cap nhat. |
| Admin update Promotion | Gan `req.body` truc tiep, khong `runValidators`, de lot date nguoc, percent > 100, so am hoac field khong mong muon. |
| GuestSession | Khong hoat dong trong nghiep vu guest; TTL khong don Cart/ClickHistory/Order guest. |

Danh gia tong the: checkout, inventory approval va state transition da co transaction/conditional update kha tot. He thong **chua san sang cho thanh toan that** va van can sua cac bat dong bo enum, counter, membership tier, trigger va update validation.

### 6.2 Validator mongosh bo sung

Script:

[`database/mongosh/apply-integrity.mongosh.js`](../database/mongosh/apply-integrity.mongosh.js)

Chay voi URI da chi dinh database:

```bash
mongosh "$MONGODB_URI" --file database/mongosh/apply-integrity.mongosh.js
```

Script:

- Ap `$jsonSchema` va `$expr` cho ca 19 collection.
- Chan so am, enum sai, date range nguoc, tong tien Order sai cong thuc, dong phieu nhap sai thanh tien va duplicate item trong Cart/FlashSale.
- Tao lai toan bo index Mongoose dang khai bao theo cach idempotent.
- Them partial unique index de moi user chi co mot dia chi default.
- Them unique index de mot Book chi co mot Deal Hot item.
- Dung `validationLevel: "strict"` va `validationAction: "error"`.

Can backup va chay tren staging truoc. Validator khong tu sua du lieu cu; unique index se bao loi neu database da co duplicate.

### 6.3 Quy tac database khong the thay backend

Validator tren mot collection khong the bao dam:

- ObjectId reference thuc su ton tai trong collection khac.
- `Voucher.usedCount` bang tong don/giao dich su dung voucher.
- Membership tier luon khop diem.
- Chuyen trang thai tu gia tri nao sang gia tri nao.
- Thanh toan VNPAY da duoc cong xac nhan.
- Atlas Trigger dang bat va xu ly thanh cong.

Nhung quy tac nay can service transaction, reconciliation job, webhook idempotent va monitoring.

## 7. Index dang su dung

### 7.1 So luong va loai

- 19 index `_id` mac dinh.
- 58 index do schema Mongoose khai bao.
- Tong ky vong: 77 index vat ly.

| Loai | Vi du | Loi ich |
|---|---|---|
| Unique single-field | User phone, Book slug/isbn, Order orderCode | Vua tang lookup vua bao dam khong trung |
| Compound | `userId + createdAt`, `status + createdAt` | Loc theo tien to dau va sap xep theo truong sau |
| Partial unique | Cart user/session, wallet deposit reference | Unique chi tren document co owner/reference hop le; khong xung dot cac gia tri null |
| Sparse | User email | Chi index document co email; hien khong unique |
| Multikey | `flashsales.items.bookId` | Tra cuu field ben trong array |
| Text | Book title + author | Ho tro `$text` va `textScore` |
| TTL | GuestSession expiresAt, AdminLog createdAt | Tu dong xoa du lieu het han |
| Descending/range | soldQuantity, releaseDate, finalPrice | Sap xep bestseller/new arrival va loc gia |

### 7.2 Danh sach theo collection

| Collection | Index ngoai `_id` | Ly do |
|---|---|---|
| `users` | `email sparse`; `phone unique`; `role`; `membershipTier` | Login/unique phone, loc quyen/hang; email index hien it duoc source khai thac |
| `addresses` | `userId` | Lay so dia chi cua user |
| `guestsessions` | `expiresAt TTL`; `sessionToken unique` | Het han session va lookup token, du model dang khong duoc ghi |
| `carts` | `userId partial unique`; `sessionToken partial unique` | Mot cart/owner va upsert nhanh |
| `bookclickhistories` | `userId + clickedAt`; `sessionToken + clickedAt`; `userId + bookId + clickedAt`; `sessionToken + bookId + clickedAt`; `bookId`; `clickedAt TTL 180 ngay` | Lay click gan nhat, chong ghi click lap va gioi han retention |
| `books` | `slug unique`; `isbn unique`; `categoryId + isActive`; `isActive + isFeatured`; `soldQuantity`; `releaseDate`; `finalPrice`; text title/author | Detail, import, category listing, featured, sort/range/search |
| `categories` | `slug unique`; `parentId`; `level + sortOrder` | URL, duyet cay va sap xep |
| `reviews` | `bookId + createdAt`; `userId`; `bookId + userId unique` | List review moi, review cua user, ngan review trung |
| `dealhotitems` | `isActive + displayOrder` | Lay danh sach dang hien thi dung thu tu |
| `flashsales` | `startTime + endTime`; `isActive`; `items.bookId` | Tim event theo thoi gian/trang thai/sach |
| `orders` | `orderCode unique`; `userId + createdAt`; `sessionToken`; `orderCode + recipientPhone`; `status + createdAt`; `paymentMethod`; `createdAt` | Detail/track, lich su user, admin filter va dashboard |
| `returnrequests` | `orderId unique`; `status`; `userId` | Mot request/order, hang doi admin, lich su user |
| `inventoryreceipts` | `code unique`; `status`; `createdAt` | Ma phieu, hang doi duyet va list moi nhat |
| `vouchers` | `code unique`; `isActive + isPublic`; `validFrom + validTo`; `type` | Validate code va loc voucher |
| `voucherusages` | `userId + voucherId unique`; `voucherId` | Counter/user/voucher va thong ke voucher |
| `wallets` | `userId unique` | Quan he mot vi/user |
| `wallettransactions` | `walletId + createdAt`; `type`; `walletId + referenceId partial unique` | So cai theo thoi gian, loc loai, idempotency nap |
| `depositpromotions` | `isActive + validFrom + validTo` | Tim promotion dang hieu luc |
| `adminlogs` | `adminId + createdAt`; `actionType`; `targetType + targetId`; `createdAt TTL` | Audit theo admin/action/doi tuong va retention 7 ngay |

### 7.3 Danh gia index

Index phu hop tot:

- Hai partial unique index cua Cart dung chinh xac cho mo hinh polymorphic owner.
- `userId + createdAt` va `status + createdAt` tren Order khop filter + sort thuc te.
- Text index khop `$text` search.
- TTL phu hop log/session tam.
- `walletId + referenceId` partial unique la lop bao ve idempotency quan trong.

Index can xem lai:

- `orders.orderCode + recipientPhone` bi `orderCode unique` che phan lon cong dung; query track co the dung unique `orderCode` roi kiem tra phone. Day la index du thua.
- `orders.sessionToken` khong co query hien tai; guest track khong dung token.
- Cac index don tren field it gia tri nhu `role`, `membershipTier`, `paymentMethod`, `voucher.type` co do chon loc thap; chi nen giu neu explain/monitoring chung minh co loi.
- Dashboard doanh thu theo `createdAt + status` co the can index phu hop query thuc te; index hien tai co ca `createdAt` va `status + createdAt`, nen da co nen tang tot.
- Query voucher ket hop active/public/time/type chua co mot compound index bao phu day du.

Index bo sung trong script:

- `addresses(userId)` unique partial khi `isDefault=true`.
- `dealhotitems(bookId)` unique.

## 8. Aggregation pipeline

### 8.1 Sau lenh `Model.aggregate()`

| Vi tri | Muc dich/stage | Kiem tra |
|---|---|---|
| `admin/order.routes.ts:135` | `$match` don hom nay, `$group` sum `totalAmount` | Stage dung. Metric chi loai `canceled`, chua loai `returned`, va tinh ca don chua giao/chua paid. |
| `admin/dashboard.routes.ts:77` | `$match` don khong canceled/returned, `$group` doanh thu | Stage dung. Ten "doanh thu" dang dua tren don khong huy/tra, khong dua tren paid/successful. |
| `admin/dashboard.routes.ts:83` | `$match -> $project -> $group` tinh net merchandise revenue, COGS va lai gop | Stage va expression dung. Order cu thieu `costPrice` bi tinh 0, co the lam lai gop cao gia. |
| `admin/dashboard.routes.ts:126` | Optional `$match`, `$group` theo status | Dung. Spread pipeline sinh pipeline hop le khi khong co date filter. |
| `admin/dashboard.routes.ts:138` | `$group` tong principal/bonus cua tat ca Wallet | Dung; chu dich khong ap date filter. |
| `admin/dashboard.routes.ts:184` | `$match -> $group` theo `$dateToString` timezone VN -> `$sort` | Dung. Viec fill ngay khuyet duoc lam trong Node, khong phai pipeline. |

Source khong dung `$lookup`, `$unwind` hay `$facet`. Cac quan he UI chu yeu duoc nap bang Mongoose `populate()`.

### 8.2 Hai update aggregation pipeline

#### Reserve Flash Sale

`order.routes.ts:33` goi:

```text
updateOne(filter, [
  { $set: { items: { $map + $cond + $mergeObjects } } }
])
```

Danh gia:

- `$set` la stage hop le cho update pipeline.
- `$map`, `$cond`, `$and`, `$or`, `$ifNull`, `$add`, `$lte`, `$mergeObjects` la expression hop le.
- Logic chi tang khi `soldCount + quantity <= quantityLimit`.
- Kiem `modifiedCount === 1` giup phat hien sale het quota/het han.
- Neu mot FlashSale co hai item cung `bookId`, `$map` se tang ca hai. Validator bo sung ngan duplicate.

#### Tinh Moving Average Cost khi duyet nhap kho

`admin/inventory.routes.ts:129` goi:

```text
updateOne({ _id: bookId }, [
  {
    $set: {
      stockQuantity: oldStock + incomingStock,
      costPrice: (
        oldStock * oldCostPrice + incomingStock * incomingPrice
      ) / (oldStock + incomingStock)
    }
  }
])
```

Danh gia:

- `$set` la stage update hop le.
- `$let`, `$ifNull`, `$add`, `$multiply`, `$divide` duoc goi dung.
- Trong cung mot `$set`, bieu thuc doc gia tri document dau vao, nen `oldStock` van la ton truoc cap nhat; cong thuc dung.
- Backend bat `incomingStock > 0`, nen mau so khong bang 0.
- Toan bo nam trong transaction voi viec claim phieu `pending -> approved`, do do khong duyet trung nua chung.

### 8.3 Ket luan aggregation

Khong co stage nao sai cu phap. Cac van de nam o **dinh nghia metric** va **quy tac du lieu dau vao**, khong nam o thu tu stage:

- Revenue nen quy dinh ro tinh theo order khong huy, order paid hay order giao thanh cong.
- Returned order can duoc loai nhat quan o moi bao cao.
- Cost snapshot phai bat buoc cho order moi.
- FlashSale item phai duy nhat theo book.

## Thu tu uu tien khac phuc

1. Thay VNPAY mock bang payment intent + signed callback/IPN + idempotency.
2. Sua enum return frontend/backend va tach `approved` khoi thoi diem refund/restock neu nghiep vu can nhan hang tra ve truoc.
3. Cap nhat `membershipTier` cung transaction cong/tru diem.
4. Hoan ca `Voucher.usedCount` khi huy, hoac quy dinh ro voucher da dat la mat luot.
5. Dua Atlas Trigger vao quy trinh deploy/monitoring, hoac chuyen tinh `finalPrice` va rating ve backend transaction/job.
6. Gan Zod schema vao route; them `runValidators: true`, whitelist payload promotions va sua whitelist Book.
7. Ap validator/index mongosh sau khi audit du lieu cu.
8. Don `GuestSession` hoac thuc su tich hop no voi Cart/ClickHistory va chinh sach retention.

## Tai lieu MongoDB tham khao

- Schema validation voi query operator: https://www.mongodb.com/docs/manual/core/schema-validation/specify-query-expression-rules/
- JSON Schema validation: https://www.mongodb.com/docs/manual/core/schema-validation/specify-json-schema/
- Partial index: https://www.mongodb.com/docs/manual/core/index-partial/
- Update bang aggregation pipeline: https://www.mongodb.com/docs/manual/tutorial/update-documents-with-aggregation-pipeline/

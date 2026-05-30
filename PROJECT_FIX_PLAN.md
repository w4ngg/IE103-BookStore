# Project Fix Plan

Ke hoach nay tong hop cac van de da review trong source IE103 Bookstore va sap xep thanh cac dot sua co uu tien. Trong moi dot, uu tien cao nhat la tinh dung du lieu database, transaction, race condition va kha nang chay on dinh giua local/Docker/Atlas.

## Muc Tieu

- Backend va frontend dung thong nhat port `5001`.
- Ket noi MongoDB Atlas ro rang, khong fallback ngam sang `localhost:27017`.
- Cac luong ghi nhieu collection dam bao atomicity va consistency.
- Giam race condition o checkout, vi dien tu, voucher, flash sale, nhap kho va gio hang.
- Dua validation va test toi cac luong co rui ro cao.

## Phase 0 - Kiem Tra Nen Tang

Trang thai: can xac nhan sau moi lan pull/rebase.

- Chay `docker compose config` va dam bao:
  - `server.environment.PORT` la `5001`.
  - port mapping backend la `5001:5001`.
  - `NEXT_PUBLIC_API_URL` la `http://localhost:5001/api`.
  - `MONGODB_URI` den tu `server/.env` va la URI Atlas.
- Chay backend local va Docker de kiem tra `/api/health`.
- Cai day du dependency neu may local chua co `node_modules`.
- Chay:

```bash
cd server
npm install
npm run build
```

Tieu chi hoan thanh:

- TypeScript build pass.
- Backend log hien `Server running on http://localhost:5001`.
- Khong con log ket noi `localhost:27017` khi dung Atlas.

## Phase 1 - Cau Hinh Va Ket Noi Database

Uu tien: P0.

Van de:

- `MONGODB_URI` tung co fallback ngam sang local MongoDB.
- Docker/env de gay nham lan giua port `5000` va `5001`.
- URI Atlas dang co nguy co bi hard-code trong repo/env example.

Viec can lam:

- Giu logic fail-fast trong `server/src/config/db.ts` neu thieu `MONGODB_URI`.
- Khong hard-code credential Atlas trong source code.
- Doi `server/.env.example` thanh placeholder an toan, vi du:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
```

- Kiem tra `server/src/seed/index.ts` va `server/src/scripts/reset-books.ts` cung fail-fast khi thieu URI.
- Cap nhat README/DOCKER_GUIDE neu co huong dan cu.

Tieu chi hoan thanh:

- Xoa credential that khoi file example/docs.
- Neu thieu `MONGODB_URI`, app bao loi ro rang va dung start.
- Neu co `MONGODB_URI` Atlas hop le, app connect thanh cong.

## Phase 2 - Checkout, Vi Dien Tu Va Voucher

Uu tien: P0.

Muc tieu cua phase nay la sua cac loi lam sai du lieu tien, ton kho, voucher va flash sale khi co nhieu request checkout/nop vi chay dong thoi. Day la nhom loi nghiem trong nhat vi co the tao ra so du vi am, ban qua so luong flash sale, hoac dung voucher vuot gioi han.

### Loi 2.1 - Tru tien vi khong atomic

Dau hieu trong code:

- File: `server/src/routes/order.routes.ts`
- Doan pre-check so du nam ngoai transaction:
  - `const wallet = await Wallet.findOne({ userId: req.user._id });`
  - `if (!wallet || wallet.principalBalance + wallet.bonusBalance < totalAmount) ...`
- Doan tru tien trong transaction:
  - `Wallet.findOneAndUpdate({ userId: req.user._id }, { $inc: { bonusBalance: -walletBonusUsed, principalBalance: -walletPrincipalUsed } }, { session })`

Sai o dau:

- Code doc so du vi truoc transaction, sau do moi vao transaction de tru tien.
- Khi tru tien, query chi loc theo `userId`, khong co dieu kien "so du van con du".
- Neu 2 checkout chay cung luc, ca hai request co the cung doc thay so du du, roi ca hai cung tru tien thanh cong.

Vi du loi:

1. Vi co tong so du `100000`.
2. Request A checkout don `80000`, doc thay du tien.
3. Request B checkout don `80000`, cung doc thay du tien.
4. A tru tien thanh cong, vi con `20000`.
5. B van tru tiep thanh cong vi update khong check dieu kien so du.
6. Vi co the bi am hoac so du logic bi sai.

Huong sua:

- Khong chi pre-check roi tin ket qua do.
- Lenh update vi phai la atomic conditional update.
- Neu tru theo bonus truoc, principal sau, can tinh strategy va update voi dieu kien phu hop.
- Neu khong update duoc wallet thi throw error trong transaction de rollback order, kho va voucher.

Goi y toi thieu:

```ts
const updatedWallet = await Wallet.findOneAndUpdate(
  {
    userId: req.user._id,
    bonusBalance: { $gte: walletBonusUsed },
    principalBalance: { $gte: walletPrincipalUsed },
  },
  {
    $inc: {
      bonusBalance: -walletBonusUsed,
      principalBalance: -walletPrincipalUsed,
    },
  },
  { session, new: true }
);

if (!updatedWallet) {
  throw new Error('So du vi khong du hoac vua bi thay doi');
}
```

Luu y: cach tren chi dung neu `walletBonusUsed` va `walletPrincipalUsed` duoc tinh lai an toan trong transaction, hoac tinh theo snapshot moi nhat co session.

### Loi 2.2 - Voucher `maxUsesPerUser` bi race condition

Dau hieu trong code:

- File: `server/src/routes/order.routes.ts`
- Trong `checkVoucherEligibility`, code dem so lan user da dung voucher:
  - `const usageCount = await Order.countDocuments(...)`
  - Neu `usageCount >= voucher.maxUsesPerUser` thi reject.

Sai o dau:

- `countDocuments` chi la thao tac doc va nam ngoai transaction checkout.
- Khong co document nao duoc lock/reserve cho user-voucher.
- Neu 2 request checkout dung cung voucher chay dong thoi, ca hai co the cung doc `usageCount = 0`, ca hai cung pass, sau do ca hai cung tao order.

Vi du loi:

1. Voucher gioi han `maxUsesPerUser = 1`.
2. User bam checkout 2 tab cung luc.
3. Request A dem thay user chua tung dung voucher.
4. Request B cung dem thay user chua tung dung voucher.
5. Ca A va B deu tao order thanh cong.
6. User dung voucher 2 lan, sai rule.

Huong sua:

- Tao collection rieng, vi du `VoucherUsage`.
- Khi checkout, tao usage/reservation trong transaction.
- Dung unique index de database tu chan race condition.

Goi y schema:

```ts
voucherUsageSchema.index(
  { userId: 1, voucherId: 1, usageNo: 1 },
  { unique: true }
);
```

Hoac neu moi voucher chi cho dung 1 lan/user:

```ts
voucherUsageSchema.index(
  { userId: 1, voucherId: 1 },
  { unique: true }
);
```

Neu can `maxUsesPerUser > 1`, can thiet ke counter/reservation atomic theo user-voucher thay vi chi `countDocuments`.

### Loi 2.3 - Flash sale chi ap gia, khong chan ban vuot `quantityLimit`

Dau hieu trong code:

- File: `server/src/utils/flashSaleHelper.ts`
- `applyFlashSale` chi tim active sale va gan:
  - `book.finalPrice = saleItem.salePrice`
  - `book.isFlashSale = true`
  - `book.flashSaleId = saleItem.flashSaleId`
- File: `server/src/routes/order.routes.ts`
- Khi checkout, code chi tang soldCount:
  - `FlashSale.findOneAndUpdate({ _id: item.flashSaleId, "items.bookId": item.bookId }, { $inc: { "items.$.soldCount": item.quantity } }, { session })`

Sai o dau:

- `quantityLimit` co trong model `FlashSale`, nhung checkout khong dung no de validate.
- Lenh tang `soldCount` khong co dieu kien `soldCount + quantity <= quantityLimit`.
- He thong co the ban hang flash sale vuot so luong gioi han.

Vi du loi:

1. Flash sale sach A co `quantityLimit = 10`, `soldCount = 9`.
2. Hai user cung dat moi nguoi 1 cuon cung luc.
3. Ca hai order deu pass vi chi check `Book.stockQuantity`.
4. Ca hai cung `$inc soldCount`.
5. `soldCount = 11`, vuot limit.

Huong sua:

- Neu order item co `flashSaleId`, phai update flash sale bang dieu kien atomic.
- Neu update fail thi throw error de rollback order.

Goi y:

```ts
const updatedFlashSale = await FlashSale.findOneAndUpdate(
  {
    _id: item.flashSaleId,
    items: {
      $elemMatch: {
        bookId: item.bookId,
        $or: [
          { quantityLimit: null },
          { $expr: { $lte: [{ $add: ['$soldCount', item.quantity] }, '$quantityLimit'] } },
        ],
      },
    },
  },
  { $inc: { 'items.$.soldCount': item.quantity } },
  { session, new: true }
);
```

Luu y: MongoDB positional update voi `$expr` trong nested array can kiem tra ky. Neu query phuc tap, co the dung aggregation pipeline update hoac tach `FlashSaleItem` thanh collection rieng de update atomic de hon.

### Loi 2.4 - Tong luot voucher co check atomic mot phan, nhung validate van bi tach roi

Trang thai: da trien khai lan 1.

Dau hieu trong code:

- File: `server/src/routes/order.routes.ts`
- Truoc transaction, code check:
  - ngay hieu luc
  - tier
  - `usedCount >= totalQuantity`
  - `minOrderValue`
- Trong transaction, code co `findOneAndUpdate({ _id: vId, usedCount: { $lt: v.totalQuantity } }, { $inc: { usedCount: 1 } })`.

Dung o dau:

- Phan tang `usedCount` da co dieu kien atomic, tot hon nhieu so voi chi `$inc`.
- Neu voucher het luot dung giua chung, transaction se throw va rollback.

Con yeu o dau:

- `maxUsesPerUser` van khong atomic nhu Loi 2.2.
- Cac dieu kien nhu `validFrom`, `validTo`, `isActive`, `minMembershipTier` nen duoc check lai trong transaction, vi admin co the tat voucher hoac sua dieu kien trong luc user checkout.
- Neu order co 2 voucher, can dam bao ca hai cung rollback khi mot voucher fail.

Huong sua:

- Khi increment voucher trong transaction, query nen kem cac dieu kien con hieu luc:

```ts
{
  _id: vId,
  isActive: true,
  validFrom: { $lte: now },
  validTo: { $gte: now },
  usedCount: { $lt: totalQuantity }
}
```

- Voi voucher khong co `totalQuantity`, van nen check `isActive` va ngay hieu luc trong transaction.
- Checkout transaction hien da re-check:
  - `_id`
  - `type`
  - `discountType`
  - `discountValue`
  - `maxDiscountAmount`
  - `isActive`
  - `isPublic` neu la guest
  - `minOrderValue <= orderAmount`
  - `minMembershipTier` nam trong tier user duoc phep dung
  - `validFrom <= now <= validTo`
  - `usedCount < totalQuantity` neu voucher co gioi han tong luot
- Neu admin sua dieu kien/gia tri voucher giua luc user review checkout va luc transaction chay, checkout se fail va rollback thay vi tao order bang snapshot khong con hop le.

### Loi 2.5 - Nop vi co bug scope va race condition voucher khuyen mai

Trang thai: da trien khai lan 1.

Dau hieu trong code:

- File: `server/src/routes/wallet.routes.ts`
- Truoc do co loi `voucher` khai bao trong block `if (promoCode)` nhung lai dung trong transaction. Loi nay da duoc sua bang cach dua `let voucher` ra scope ngoai.
- Logic nạp ví vẫn cần review thêm vì:
  - validate voucher o ngoai transaction.
  - update `usedCount` trong transaction da co dieu kien mot phan.

Sai/rui ro con lai:

- Tuong tu checkout voucher, cac dieu kien voucher nen duoc check lai trong transaction.
- Nen co `referenceId` idempotent cho giao dich nap vi. Hien mock id la `VNP_${Date.now()}`, neu user retry/request lap, co the tao giao dich trung.

Huong sua:

- Khi co cong thanh toan that, dung transaction id cua provider lam unique `referenceId`.
- Them unique index cho `WalletTransaction.referenceId` neu reference la bat buoc duy nhat voi deposit.
- Re-check voucher trong transaction voi query atomic.
- Hien da ho tro `referenceId` optional trong body `/api/wallet/deposit`. Neu client/provider gui cung `referenceId` lan nua, API tra ve giao dich da xu ly va khong cong tien lan 2.
- `WalletTransaction` co partial unique index `{ walletId, referenceId }` cho `type: 'deposit'`.
- Promo voucher nap vi trong transaction hien re-check:
  - `_id`
  - `code`
  - `type: 'wallet_deposit'`
  - `discountType`
  - `discountValue`
  - `maxDiscountAmount`
  - `isActive`
  - `minOrderValue <= amount`
  - `minMembershipTier` phu hop user
  - `validFrom <= now <= validTo`
  - `usedCount < totalQuantity` neu voucher co gioi han tong luot
  - `VoucherUsage.usedCount < maxUsesPerUser` neu co gioi han moi user

### Ke Hoach Trien Khai Phase 2

Muc tieu khi trien khai: moi thay doi phai giu checkout la mot transaction that su atomic. Neu bat ky buoc nao fail, order khong duoc tao thanh cong, kho/vi/voucher/cart khong bi lech.

#### Task 2.0 - Chuan bi va baseline

File can doc lai truoc khi sua:

- `server/src/routes/order.routes.ts`
- `server/src/routes/wallet.routes.ts`
- `server/src/models/Wallet.ts`
- `server/src/models/WalletTransaction.ts`
- `server/src/models/Voucher.ts`
- `server/src/models/FlashSale.ts`
- `server/src/models/Order.ts`
- `server/src/utils/flashSaleHelper.ts`

Viec can lam:

- Chay `npm run build` trong `server`.
- Ghi lai cac test thu cong hien tai:
  - checkout COD thanh cong
  - checkout wallet thanh cong
  - checkout khi ton kho khong du
  - checkout khi vi khong du
  - ap product voucher
  - ap shipping voucher
  - mua hang flash sale

Tieu chi pass:

- Co baseline truoc khi sua de biet loi nao do thay doi moi gay ra.
- Neu build dang fail, fix build truoc khi sua transaction.

#### Task 2.1 - Sua tru tien wallet trong checkout

Trang thai: da trien khai lan 1.

File chinh:

- `server/src/routes/order.routes.ts`

Huong lam:

1. Di chuyen viec doc wallet cho payment wallet vao trong transaction hoac doc lai wallet trong transaction.
2. Tinh lai `walletBonusUsed` va `walletPrincipalUsed` dua tren wallet moi nhat.
3. Thay lenh update wallet hien tai bang conditional update:
   - filter co `userId`
   - filter co `bonusBalance >= walletBonusUsed`
   - filter co `principalBalance >= walletPrincipalUsed`
4. Neu `findOneAndUpdate` tra ve null thi throw loi `So du vi khong du`.
5. Tao `WalletTransaction` dua tren wallet da update/doc trong cung session.

Luu y:

- Khong duoc tru tien wallet truoc transaction.
- Khong duoc de wallet am.
- Khong duoc tao order neu update wallet fail.

Test can co:

- User co vi `100000`, 2 request song song moi request checkout `80000`.
- Ket qua dung:
  - chi 1 order thanh cong
  - 1 request fail vi khong du tien
  - wallet khong am
  - chi co wallet transaction cua order thanh cong

#### Task 2.2 - Sua flash sale quantity limit

Trang thai: da trien khai lan 1.

File chinh:

- `server/src/routes/order.routes.ts`
- `server/src/utils/flashSaleHelper.ts`
- `server/src/models/FlashSale.ts`

Huong da lam:

1. Giu `applyFlashSale` la noi gan gia flash sale va `flashSaleId`; khong ap gia flash sale cho item da `soldCount >= quantityLimit`.
2. Trong checkout transaction, neu order item co `flashSaleId`, goi `reserveFlashSaleQuantity`.
3. `reserveFlashSaleQuantity` dung MongoDB aggregation pipeline update tren document `FlashSale`.
4. Pipeline chi tang `items.soldCount` neu:
   - flash sale con active
   - `startTime <= now <= endTime`
   - item dung `bookId`
   - `quantityLimit` rong, hoac `soldCount + quantity <= quantityLimit`
5. Neu update khong modify document nao, throw loi `Flash sale da het so luong hoac da ket thuc`.
6. Loi nam trong transaction, nen order/kho/vi/voucher/cart rollback cung nhau.
7. Khi user huy don, `releaseFlashSaleQuantity` giam lai `soldCount` cho item flash sale cua order.

Ly do dung aggregation pipeline update:

- `FlashSale.items` dang la embedded array.
- Normal `$inc` voi positional `$` khong check duoc `soldCount + quantity <= quantityLimit`.
- Pipeline update tinh dieu kien va tang count trong cung mot write operation, nen request song song khong the cung vuot limit.

Test can co:

- Flash sale limit `10`, sold `9`.
- Hai request song song moi request mua `1`.
- Ket qua dung:
  - chi 1 order thanh cong voi gia flash sale
  - soldCount toi da `10`
  - request con lai fail voi loi flash sale het so luong
  - stock chi tru cho order thanh cong
  - huy order thanh cong thi `soldCount` duoc giam lai.

#### Task 2.3 - Sua voucher totalQuantity va maxUsesPerUser

Trang thai: da trien khai lan 1 cho checkout voucher.

File chinh:

- `server/src/routes/order.routes.ts`
- `server/src/routes/voucher.routes.ts`
- `server/src/models/Voucher.ts`
- `server/src/models/VoucherUsage.ts`

Huong lam cho `totalQuantity`:

1. Giu viec `$inc usedCount` trong transaction.
2. Bo sung dieu kien trong query:
   - `isActive: true`
   - `validFrom <= now`
   - `validTo >= now`
   - neu co totalQuantity thi `usedCount < totalQuantity`
3. Neu update fail thi throw loi va rollback order.

Huong lam cho `maxUsesPerUser`:

1. Khong dung moi `Order.countDocuments` de quyet dinh.
2. Da them collection `VoucherUsage`.
3. Moi document dai dien cho mot cap `{ userId, voucherId }`.
4. Unique index `{ userId: 1, voucherId: 1 }`.
5. Dung counter field `usedCount` de ho tro ca `maxUsesPerUser > 1`.
6. Trong transaction checkout, update counter bang filter `usedCount < maxUsesPerUser`.
7. Neu usage update fail thi throw loi va rollback order.
8. Khi user huy don, giam `VoucherUsage.usedCount` cho voucher cua order do de giu logic order `canceled` khong tinh vao gioi han moi user.

Luu y:

- `/api/vouchers/available` va `/api/vouchers/validate` da dung `VoucherUsage` de pre-check UX.
- Pre-check khong thay the transaction. Enforcement that su van nam trong checkout transaction.
- Note quan trong: voucher co field `maxUsesPerUser` chi ap dung cho user dang nhap. Guest khong duoc dung cac voucher nay, vi he thong can `userId` de enforce gioi han moi user trong collection `VoucherUsage`.

Test can co:

- Voucher `totalQuantity = 1`, 2 user checkout song song.
- Voucher `maxUsesPerUser = 1`, 1 user checkout song song 2 tab.
- Ket qua dung:
  - khong vuot totalQuantity
  - khong vuot maxUsesPerUser
  - order fail khong lam tang usedCount/usage.

#### Task 2.4 - Sua wallet deposit idempotency va promo voucher

Trang thai: da trien khai lan 1.

File chinh:

- `server/src/routes/wallet.routes.ts`
- `server/src/models/WalletTransaction.ts`
- `server/src/models/Voucher.ts`
- `server/src/models/VoucherUsage.ts`

Huong lam:

1. Ho tro `referenceId` optional voi deposit mock, va nen bien thanh bat buoc khi tich hop cong thanh toan that.
2. Them unique index hop ly cho deposit reference:
   - da them partial unique index `{ walletId: 1, referenceId: 1 }` cho type `deposit`.
3. Khi nap vi, neu request retry cung referenceId:
   - khong cong tien lan 2
   - tra ve giao dich da ton tai hoac wallet hien tai.
4. Re-check promo voucher trong transaction bang query atomic:
   - `_id`
   - `code`
   - `type: 'wallet_deposit'`
   - `discountType`, `discountValue`, `maxDiscountAmount`
   - `isActive: true`
   - ngay hieu luc
   - `minOrderValue <= amount`
   - `minMembershipTier` phu hop user
   - `usedCount < totalQuantity` neu co limit
   - `VoucherUsage.usedCount < maxUsesPerUser` neu co limit moi user

Test can co:

- Goi deposit cung `referenceId` 2 lan.
- Ket qua dung:
  - wallet chi cong tien 1 lan
  - `WalletTransaction` khong duplicate
  - voucher promo usedCount khong tang 2 lan.

#### Task 2.5 - Tao test/script concurrent

Nen lam truoc khi merge Phase 2.

Lua chon nhanh:

- Tao script tam trong `server/src/scripts/concurrency-checkout-test.ts`.
- Script tao user/wallet/book/voucher/flash sale test trong database dev.
- Script ban 2-10 request song song vao API checkout.
- Sau moi run, query DB de assert:
  - wallet khong am
  - stock khong am
  - soldQuantity dung
  - voucher usedCount dung
  - flashSale soldCount khong vuot limit
  - so order thanh cong dung ky vong.

Lua chon tot hon:

- Cai Jest/Vitest + Supertest.
- Dung database test rieng, khong dung Atlas prod.
- Dua cac case concurrent thanh automated test.

#### Thu Tu Lam De Xuat

1. Task 2.0: build va baseline.
2. Task 2.1: wallet checkout atomic.
3. Task 2.2: flash sale quantity limit.
4. Task 2.3: voucher usage atomic.
5. Task 2.4: wallet deposit idempotency.
6. Task 2.5: concurrent tests.
7. Chay lai full manual flow: cart -> checkout -> cancel -> wallet -> voucher -> flash sale.

#### Rui Ro Khi Sua

- Sua wallet trong transaction co the lam checkout wallet fail neu tinh `walletBonusUsed/principalUsed` sai.
- Flash sale dang embed item trong `FlashSale.items`, update atomic nested array co the kho test. Neu mat nhieu thoi gian, nen tach collection.
- VoucherUsage/counter la schema moi, can migration/index truoc khi deploy.
- Neu test tren Atlas chung cua team, can dung database dev rieng de khong pha data.

### Viec can lam

- Trong `server/src/routes/order.routes.ts`, khi thanh toan bang wallet:
  - Thay update vi bang atomic conditional update.
  - Khong cho `bonusBalance`/`principalBalance` am.
  - Neu khong update duoc thi throw loi trong transaction.
- Thiet ke cach tru vi ro rang:
  - Cach 1: tinh tru bonus/principal va update voi dieu kien phu hop.
  - Cach 2: dung transaction doc wallet trong session roi update co dieu kien version/updatedAt.
- Them enforcement flash sale:
  - Neu item co `quantityLimit`, update bang dieu kien:

```js
{
  _id: flashSaleId,
  "items.bookId": bookId,
  "items.soldCount": { $lte: quantityLimit - quantity }
}
```

- Them model/collection `VoucherUsage` neu can enforce `maxUsesPerUser` chuan hon:
  - unique index theo `{ userId, voucherId, orderId }` hoac model reservation theo user/voucher.
  - Hoac toi thieu atomic check/update trong transaction.
- Dam bao voucher `usedCount` rollback neu order rollback.

Tieu chi hoan thanh:

- Hai checkout dong thoi khong lam am vi.
- Flash sale khong ban vuot `quantityLimit`.
- Voucher tong luot va luot/user khong vuot gioi han.
- Co test cho cac case concurrent toi thieu bang integration test hoac script.

## Phase 3 - Inventory Va Gia Von MAC

Uu tien: P0/P1.

Trang thai: da trien khai lan 1.

Van de:

- Duyet phieu nhap doc `Book` khong gan session roi tinh `newStock/newCostPrice`, de lost update.
- Check `receipt.status === pending` o ngoai transaction, hai admin co the duyet trung.

Viec can lam:

- Trong `server/src/routes/admin/inventory.routes.ts`:
  - Da doi trang thai receipt bang atomic update `{ _id, status: 'pending' }`.
  - Neu update fail thi bao receipt da duoc xu ly hoac khong ton tai.
  - Da dua approve receipt va update book vao transaction.
  - Da dung aggregation update pipeline cho `stockQuantity` va `costPrice`.
- Reject receipt cung da dung atomic update `{ _id, status: 'pending' }` de tranh approve/reject race.
- Cong thuc MAC trong pipeline:

```text
newStock = oldStock + incomingStock
newCostPrice = ((oldStock * oldCostPrice) + (incomingStock * incomingPrice)) / newStock
```

- Pipeline update giup MongoDB tinh dua tren gia tri hien tai cua `Book` tai thoi diem write, thay vi doc gia tri cu ra app roi `$set` lai.
- Neu chua lam duoc pipeline, them optimistic concurrency:
  - Doc `stockQuantity`, `costPrice`, `updatedAt`.
  - Update voi dieu kien `updatedAt` cu.
  - Retry neu conflict.

Tieu chi hoan thanh:

- Mot phieu nhap chi duoc approve dung 1 lan.
- Nhieu phieu nhap/chot don dong thoi khong lam sai ton kho/gia von.
- Co test cho approve duplicate va approve song song.

## Phase 4 - Order State Machine, Hoan Tien Va Diem Thanh Vien

Uu tien: P1.

Trang thai: da trien khai lan 1 cho admin order status.

Van de:

- Admin co the cap nhat `successful_delivery` lap lai va cong diem thanh vien nhieu lan.
- Admin cancel order co khoi phuc kho nhung khong xu ly refund nhu route user cancel.
- Trang thai order da co enum/status history, nhung truoc do admin route chua enforce state machine tap trung va atomic.

Viec can lam:

- Tao helper/service cho order transition, vi du `transitionOrderStatus(order, nextStatus, actor)`.
- Da dinh nghia transition hop le trong backend va dong bo frontend admin:
  - `pending -> prepare_to_deliver`
  - `pending -> canceled`
  - `prepare_to_deliver -> delivering`
  - `prepare_to_deliver -> canceled`
  - `delivering -> successful_delivery | unsuccessful_delivery | canceled`
  - `unsuccessful_delivery -> delivering | canceled`
  - `successful_delivery -> returned`
- Chi cong diem khi `oldStatus !== successful_delivery` va `nextStatus === successful_delivery`.
- Chi rollback diem khi order da tung cong diem.
- Admin cancel da xu ly refund/restore stock/release voucher usage/release flash sale tuong tu user cancel.
- Ghi `statusHistory` dong nhat.
- Backend admin status route doc order trong transaction, chay side effect, roi update order voi dieu kien `{ _id, status: oldStatus }`; neu admin khac da doi trang thai giua chung thi rollback.
- Frontend admin list/detail chi hien cac next status hop le, khong con self-transition trong option/button.

Tieu chi hoan thanh:

- Khong the cong diem 2 lan cho cung mot don.
- Cancel qua admin va user cho ket qua ton kho/refund/paymentStatus dong nhat.
- Transition sai bi reject voi HTTP 400.

## Phase 5 - Gia Sach Va Derived Fields

Uu tien: P1.

Van de:

- `Book.finalPrice` phu thuoc MongoDB Atlas Trigger, de sai khi local/test/trigger chua cai.
- Admin update/book bulk import co the tao book khong co `finalPrice`.

Viec can lam:

- Chuyen tinh `finalPrice` ve app-level:
  - `pre('validate')` hoac `pre('save')` trong `server/src/models/Book.ts`.
  - `finalPrice = round(listPrice * (1 - discountPercent / 100))`.
- Voi bulk insert, tinh `finalPrice` truoc `insertMany`.
- Neu van dung Atlas Trigger, can ghi ro trong README va script tao trigger. Tuy nhien khuyen nghi app-level de de test.

Tieu chi hoan thanh:

- Book tao moi/update gia/discount luon co `finalPrice` dung.
- Filter/sort theo gia hoat dong khi chay local, Docker va Atlas.

## Phase 6 - Cart Va Guest Session

Uu tien: P1.

Trang thai: da trien khai backend lan 1.

Van de:

- `Cart` chi co index thuong theo `userId` va `sessionToken`, co the tao nhieu cart cho cung user/session.
- Cart add/update la read-modify-write tren array, de lost update khi mo nhieu tab.

Viec can lam:

- Them unique partial indexes:

```ts
cartSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } }
);

cartSchema.index(
  { sessionToken: 1 },
  { unique: true, partialFilterExpression: { sessionToken: { $type: 'string' } } }
);
```

- Sua `findOrCreateCart` dung upsert atomic.
- Sua add/update item bang atomic update neu co the.
- Khi merge guest cart vao user cart:
  - Chay trong transaction.
  - Tranh double-merge neu login song song.

Tieu chi hoan thanh:

- Moi user/session chi co mot cart.
- Add item dong thoi khong mat/cộng sai quantity.
- Login nhieu lan song song khong double quantity.

Da sua:

- `server/src/models/Cart.ts`
  - Doi index thuong thanh unique partial index theo `userId` va `sessionToken`.
  - Cac cart co `null` khong bi tinh vao unique index, nen guest/user rong khong cham nhau.
- `server/src/routes/cart.routes.ts`
  - `findOrCreateCart` dung `findOneAndUpdate(..., upsert: true)` de tranh 2 request cung tao 2 cart.
  - Add item dung `$inc` tren item da ton tai va `$push` co dieu kien `'items.bookId': { $ne: bookId }`.
  - Update quantity dung `$set` atomic, remove item dung `$pull` atomic.
  - Neu khong co login va khong co `x-session-token`, route ghi gio hang tra loi 400 thay vi tao cart `sessionToken: null`.
- `server/src/routes/auth.routes.ts`
  - Register/login merge guest cart trong transaction.
  - Claim guest cart bang `findOneAndUpdate({ sessionToken, userId: null, 'items.0': { $exists: true } }, { sessionToken: null })`.
  - Upsert user cart theo unique `userId`.
  - Merge item bang `$inc` neu sach da co, `$push` neu chua co; neu request song song chen cung item thi retry `$inc`.
  - Xoa guest cart da claim sau khi merge thanh cong; neu transaction fail thi rollback ca claim/merge/delete.

Luu y khi deploy:

- Neu database dang co duplicate cart theo cung `userId` hoac `sessionToken`, MongoDB se khong tao duoc unique index. Can chay script audit/merge duplicate cart truoc khi deploy len database that.
- Neu tren database da co index cu `userId_1`/`sessionToken_1` dang la index thuong, can drop index cu roi tao lai unique partial index. MongoDB khong tu doi option cua index da ton tai.
- Nen test dong thoi 2 tab/browser: add cung 1 sach nhieu lan, sau do reload cart va kiem tra quantity khong bi mat update.

## Phase 7 - Validation Va Security

Uu tien: P1/P2.

Van de:

- Co middleware `validate` bang Zod nhung chua gan vao route.
- Nhieu route nhan `any`, query/body khong validate.
- Tien/gia/discount co the nhan gia tri am hoac sai kieu.
- Token luu localStorage, chap nhan duoc cho demo nhung can ghi nhan rui ro XSS.

Viec can lam:

- Them Zod schema cho:
  - auth register/login
  - checkout
  - cart add/update
  - voucher create/update
  - book create/update
  - inventory receipt create/approve
  - order status transition
- Validate ObjectId params.
- Them `min`, `max`, enum cho schema Mongoose con thieu.
- Rate limit them cho checkout/auth/track order neu can.
- Chuan hoa error response.

Tieu chi hoan thanh:

- Input sai tra 400 thay vi 500.
- Khong the tao gia tien/so luong am.
- Build TypeScript giam dung `any` o route quan trong.

## Phase 8 - Index, Query Va Hieu Nang

Uu tien: P2.

Van de:

- Admin search dung regex khong neo, co the cham khi data lon.
- Pagination bang `skip` co the cham voi collection lon.
- Voucher/query phu hop hon voi compound index.

Viec can lam:

- Them index:
  - `Voucher`: `{ code: 1, type: 1, isActive: 1 }`
  - `Book`: xem lai compound index cho `{ isActive, categoryId, finalPrice }`, `{ isActive, soldQuantity }`.
  - `Order`: xem lai `{ userId, status, createdAt }`.
- Dung text search hoac normalized search field cho admin book search.
- Can nhac cursor pagination cho admin/order/book neu data lon.

Tieu chi hoan thanh:

- Cac query chinh co index dung.
- Khong co collection scan dang ke voi dataset test lon.

## Phase 9 - Test Plan

Uu tien: P1.

Viec can lam:

- Them test runner cho backend, vi du Jest/Vitest + Supertest.
- Test integration voi MongoDB test database.
- Test cac case:
  - register tao user + wallet atomic.
  - checkout tru kho/tru vi/tang usedCount voucher.
  - checkout fail rollback kho/vi/order.
  - concurrent checkout cung sach ton kho it.
  - concurrent wallet checkout khong am vi.
  - flash sale quantity limit.
  - approve inventory duplicate.
  - order successful delivery khong cong diem 2 lan.
  - review duplicate.

Tieu chi hoan thanh:

- Co it nhat test cho cac luong P0.
- `npm run build` va `npm test` pass truoc khi push.

## Thu Tu Lam De Xuat

1. Fix build TypeScript va env/port/Atlas URI.
2. Fix wallet checkout atomic va flash sale quantity.
3. Fix inventory approve/MAC.
4. Fix order transition/refund/points.
5. Fix `finalPrice` app-level.
6. Fix cart unique/upsert/merge.
7. Them validation Zod cho route quan trong.
8. Them test integration cho cac bug da fix.

## Ghi Chu Van Hanh

- Khi dung Atlas, khong can service Mongo trong Docker Compose.
- Neu chay transaction voi Mongo local, local Mongo phai la replica set.
- Sau khi doi port/env trong Docker, chay:

```bash
docker compose down
docker compose up --build --force-recreate
```

- Sau khi pull remote co commit moi, dung:

```bash
git fetch origin
git rebase origin/master
```

roi resolve conflict truoc khi push.

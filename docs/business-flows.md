# Các luồng nghiệp vụ của hệ thống Bookstore

> Tài liệu được đối chiếu với source trong `client/src` và `server/src` ngày 11/06/2026.
>
> Luồng nghiệp vụ chính được chọn để mô tả chi tiết là: **khách hàng tìm sách, thêm vào giỏ, đặt hàng, thanh toán và nhận hàng**.

## 1. Tác nhân của hệ thống

| Tác nhân | Vai trò |
|---|---|
| Khách vãng lai | Xem sách, tìm kiếm, nhận gợi ý, sử dụng giỏ hàng, đặt hàng và tra cứu đơn |
| Khách hàng | Có toàn bộ quyền của guest, đồng thời quản lý hồ sơ, địa chỉ, ví, voucher, đơn hàng, điểm thành viên và đánh giá |
| Admin | Quản lý sách, danh mục, khách hàng, khuyến mãi, đơn hàng, trả hàng, nhập kho và nhật ký |
| Super Admin | Có quyền của Admin và được duyệt phiếu nhập kho, quản lý tài khoản quản trị |
| Hệ thống | Kiểm tra dữ liệu, tính giá, quản lý transaction, tồn kho, voucher, trạng thái đơn và tổng hợp báo cáo |

## 2. Bản đồ nghiệp vụ tổng quát

```mermaid
flowchart LR
    Guest["Khách vãng lai"]
    Customer["Khách hàng"]
    Admin["Admin"]
    SuperAdmin["Super Admin"]

    subgraph Storefront["Website bán hàng"]
        Catalog["Xem và tìm kiếm sách"]
        Recommend["Gợi ý sách"]
        Cart["Quản lý giỏ hàng"]
        Checkout["Đặt hàng và thanh toán"]
        Tracking["Theo dõi đơn hàng"]
        Review["Đánh giá sách"]
        Profile["Hồ sơ và địa chỉ"]
        Wallet["Ví nội bộ"]
        Return["Yêu cầu trả hàng"]
    end

    subgraph BackOffice["Khu vực quản trị"]
        BookAdmin["Quản lý sách"]
        CategoryAdmin["Quản lý danh mục"]
        PromotionAdmin["Deal Hot, Flash Sale, Voucher"]
        OrderAdmin["Xử lý và giao đơn"]
        ReturnAdmin["Duyệt trả hàng"]
        InventoryAdmin["Nhập kho"]
        CustomerAdmin["Quản lý khách hàng"]
        Dashboard["Dashboard và nhật ký"]
        AdminAccount["Quản lý tài khoản admin"]
    end

    Guest --> Catalog
    Guest --> Recommend
    Guest --> Cart
    Guest --> Checkout
    Guest --> Tracking

    Customer --> Catalog
    Customer --> Recommend
    Customer --> Cart
    Customer --> Checkout
    Customer --> Tracking
    Customer --> Review
    Customer --> Profile
    Customer --> Wallet
    Customer --> Return

    Admin --> BookAdmin
    Admin --> CategoryAdmin
    Admin --> PromotionAdmin
    Admin --> OrderAdmin
    Admin --> ReturnAdmin
    Admin --> InventoryAdmin
    Admin --> CustomerAdmin
    Admin --> Dashboard

    SuperAdmin --> AdminAccount
    SuperAdmin --> InventoryAdmin
```

## 3. Danh sách các luồng nghiệp vụ

### 3.1 Đăng ký tài khoản

**Tác nhân:** Khách vãng lai.

**Tiền điều kiện:** Số điện thoại chưa được đăng ký.

**Luồng chính:**

1. Khách nhập số điện thoại, mật khẩu, họ tên và danh mục yêu thích.
2. Backend kiểm tra các trường bắt buộc và số điện thoại chưa tồn tại.
3. Danh mục yêu thích được kiểm tra tồn tại, đang hoạt động, không trùng và tối đa 5 danh mục.
4. Mật khẩu được băm bằng bcrypt.
5. Transaction tạo `User`, tạo `Wallet` và lưu refresh token.
6. Nếu khách đang có giỏ hàng, hệ thống gộp giỏ guest vào giỏ tài khoản.
7. Backend trả access token, refresh token và thông tin user.

**Ngoại lệ:**

- Số điện thoại đã tồn tại: trả HTTP 409.
- Sở thích không hợp lệ: trả HTTP 400.
- Một thao tác trong transaction lỗi: không tạo user hoặc wallet dở dang.

### 3.2 Đăng nhập và gộp giỏ guest

1. User nhập số điện thoại và mật khẩu.
2. Backend kiểm tra tài khoản tồn tại, đang hoạt động và mật khẩu đúng.
3. Hệ thống cấp access token và refresh token mới.
4. Trong transaction, giỏ guest được claim bằng `sessionToken`.
5. Các sản phẩm được gộp vào giỏ user theo `bookId`.
6. Giỏ guest được xóa sau khi gộp thành công.

Lịch sử click guest và giỏ hàng đều được chuyển sang `userId` khi đăng nhập hoặc đăng ký.

### 3.3 Xem danh mục và tìm kiếm sách

1. Customer mở trang chủ, danh mục hoặc thanh tìm kiếm.
2. Backend chỉ trả sách có `isActive=true`.
3. Thanh tìm kiếm dùng `$text` trên `title` và `author`.
4. Kết quả được sắp xếp theo `textScore`.
5. Các bộ lọc khác gồm danh mục, tác giả, nhà xuất bản, loại bìa, giá và rating.
6. Khi mở chi tiết, backend trả sách, breadcrumb danh mục, Flash Sale và sách tương tự.

### 3.4 Ghi nhận hành vi và gợi ý sách

1. Frontend gửi `POST /books/:id/click` khi user xem sách.
2. Backend kiểm tra sách đang hoạt động và bỏ qua click trùng cùng sách trong 10 phút.
3. Mỗi `BookClickHistory` chỉ thuộc một `userId` hoặc một `sessionToken`.
4. API đọc tối đa 20 sự kiện gần nhất và giữ 5 cuốn sách khác nhau gần nhất.
5. Click được chấm điểm giảm dần từ 5 đến 1; mỗi preference được cộng 2 điểm.
6. Điểm danh mục được áp dụng cho cả các danh mục con.
7. Sách vừa xem và sách bị ẩn không được đưa vào kết quả. Sách hết hàng vẫn có
   thể được gợi ý nhưng frontend vô hiệu hóa thao tác thêm vào giỏ.
8. Aggregation xếp hạng theo điểm quan tâm, lượng bán, rating và số review; `$setWindowFields` xen kẽ các nhóm để tăng độ đa dạng.
9. API trả một danh sách phẳng có phân trang và không trả `costPrice`.
10. Trang chủ hiển thị một carousel có nút trượt; nút `Xem tất cả` mở trang `/recommendations`.

### 3.5 Quản lý giỏ hàng

1. Backend xác định chủ giỏ bằng `userId` hoặc `sessionToken`.
2. Khi thêm sản phẩm, hệ thống kiểm tra:
   - `bookId` hợp lệ.
   - Sách tồn tại và đang hoạt động.
   - Số lượng là số nguyên dương.
   - Số lượng không vượt tồn kho tại thời điểm thêm.
3. Nếu sách đã có, hệ thống tăng `items.$.quantity`.
4. Nếu chưa có, hệ thống thêm một phần tử mới vào `items`.
5. Customer có thể cập nhật số lượng hoặc xóa sản phẩm.

Giỏ hàng không giữ chỗ tồn kho. Tồn kho được kiểm tra và trừ lại khi checkout.

### 3.6 Quản lý hồ sơ và địa chỉ

1. User cập nhật họ tên, email hoặc danh mục yêu thích.
2. User thêm, sửa hoặc xóa địa chỉ giao hàng.
3. Khi chọn một địa chỉ mặc định, transaction bỏ cờ mặc định ở các địa chỉ khác.
4. Checkout có thể dùng địa chỉ đã lưu hoặc địa chỉ mới.

### 3.7 Xem và sử dụng voucher

1. Backend lọc voucher đang hoạt động và còn thời hạn.
2. Hệ thống kiểm tra voucher public/private và hạng thành viên tối thiểu.
3. Kiểm tra `minOrderValue`.
4. Kiểm tra quota toàn cục trong `Voucher.usedCount`.
5. Kiểm tra quota từng user trong `VoucherUsage`.
6. Khi checkout hoặc nạp ví, quota được giữ bằng conditional update trong transaction.

Guest không được dùng voucher có giới hạn số lần trên từng user.

### 3.8 Nạp và sử dụng ví

1. Mỗi user có một `Wallet` gồm tiền gốc và tiền thưởng.
2. User nhập số tiền nạp và voucher/promotion nếu có.
3. Backend kiểm tra số tiền tối thiểu, promotion và quota.
4. Transaction tăng số dư, tăng quota voucher và tạo `WalletTransaction`.
5. `referenceId` hỗ trợ chống xử lý lặp cho giao dịch nạp.
6. Khi thanh toán đơn, tiền thưởng được trừ trước, tiền gốc được trừ sau.

Luồng nạp qua VNPAY hiện vẫn là mô phỏng, chưa có callback từ cổng thanh toán.

### 3.9 Checkout và tạo đơn

1. Customer nhập người nhận, số điện thoại, địa chỉ, ghi chú và phương thức thanh toán.
2. Backend đọc lại giỏ và thông tin Book mới nhất.
3. Hệ thống áp giá Flash Sale đang hiệu lực.
4. Kiểm tra sách active và tồn kho.
5. Backend tự tính lại toàn bộ giá và ưu đãi.
6. Transaction tạo đơn, trừ ví, trừ kho, reserve Flash Sale/voucher và xóa giỏ.
7. Nếu bất kỳ bước nào lỗi, transaction rollback toàn bộ.

### 3.10 Xử lý và giao hàng

1. Admin xem danh sách đơn theo trạng thái.
2. Admin chuyển đơn theo các trạng thái được backend cho phép.
3. Mỗi lần chuyển trạng thái được thêm vào `statusHistory`.
4. Khi giao COD thành công, `paymentStatus` chuyển thành `paid`.
5. User nhận điểm bằng `floor(totalAmount / 10000)`.
6. Customer theo dõi đơn trong tài khoản; guest tra cứu bằng mã đơn và số điện thoại.

### 3.11 Hủy đơn và hoàn tài nguyên

1. User hoặc admin yêu cầu hủy đơn ở trạng thái được phép.
2. Backend atomically claim đơn để chống hủy hai lần.
3. Transaction hoàn tiền nếu phù hợp.
4. Hệ thống phục hồi tồn kho và giảm `soldQuantity`.
5. Nếu có Flash Sale, `soldCount` được giảm.
6. `VoucherUsage.usedCount` của user được giảm.
7. Đơn chuyển sang `canceled` và ghi lịch sử.

Hiện tại `Voucher.usedCount` toàn cục chưa được giảm khi hủy.

### 3.12 Trả hàng

1. User gửi yêu cầu trong 7 ngày sau khi đơn giao thành công.
2. Mỗi đơn chỉ có tối đa một `ReturnRequest`.
3. Admin duyệt hoặc từ chối.
4. Khi duyệt, transaction phục hồi tồn kho, hoàn tiền và thu hồi điểm.
5. Order chuyển từ `successful_delivery` sang `returned`.

Frontend và backend hiện còn lệch một số giá trị `reasonType`.

### 3.13 Đánh giá sách

1. User mở danh sách đánh giá của sách.
2. Backend kiểm tra user đã nhận thành công sách đó.
3. User gửi rating từ 1 đến 5, nội dung và hình ảnh.
4. Compound unique index bảo đảm một user chỉ đánh giá một lần cho mỗi sách.
5. Review được đánh dấu `isVerifiedPurchase=true`.
6. `avgRating` và `reviewCount` của Book được đồng bộ bằng Atlas Trigger.

### 3.14 Quản lý sách

1. Admin tạo một sách mới hoặc import nhiều sách.
2. Backend kiểm tra ISBN không trùng và sinh slug nếu cần.
3. Sách mới có tồn kho và giá vốn bằng 0; tồn kho được bổ sung qua phiếu nhập.
4. Admin sửa các trường được whitelist.
5. Xóa sách là soft delete bằng `isActive=false`.

### 3.15 Quản lý danh mục

1. Admin tạo category gốc hoặc category con.
2. `level` được tính từ category cha.
3. Admin được sửa tên, slug, trạng thái, thứ tự và hình ảnh.
4. Không cho phép đổi `parentId` để tránh vòng lặp và phải tính lại toàn bộ cây.
5. Category chỉ được xóa khi không có category con active và không chứa sách active.

### 3.16 Quản lý khuyến mãi

Admin quản lý ba nhóm:

- Deal Hot: ghim sách và thiết lập thứ tự hiển thị.
- Flash Sale: thiết lập thời gian, giá sale, quota và `soldCount`.
- Voucher: thiết lập loại, mức giảm, hạn sử dụng, hạng thành viên và quota.

### 3.17 Nhập kho

1. Admin tạo phiếu nhập gồm các sách, số lượng và đơn giá.
2. Phiếu ở trạng thái `pending`.
3. Super Admin duyệt hoặc từ chối.
4. Khi duyệt, transaction claim phiếu để chống duyệt lặp.
5. Tồn kho được cộng và giá vốn bình quân được tính lại bằng update pipeline.
6. Nếu một dòng sách không hợp lệ, toàn bộ transaction rollback.

### 3.18 Dashboard và nhật ký quản trị

1. Admin chọn khoảng thời gian.
2. Backend tổng hợp đơn hàng, doanh thu, lãi gộp, khách hàng và sách.
3. Hệ thống thống kê trạng thái đơn, yêu cầu trả hàng và số dư ví.
4. Doanh thu được nhóm theo ngày theo múi giờ Việt Nam.
5. Các thao tác quản trị quan trọng được ghi vào `AdminLog`.
6. Log tự hết hạn sau 7 ngày bằng TTL index.

### 3.19 Luồng tạo sách mới và nhập hàng

Luồng này gồm hai nghiệp vụ tách biệt:

1. **Tạo hồ sơ sách:** Admin hoặc Super Admin tạo thông tin master của sách qua
   `POST /api/admin/books`. Backend sinh `slug` nếu chưa có, kiểm tra ISBN trùng,
   sau đó luôn gán `stockQuantity=0` và `costPrice=0`.
2. **Nhập hàng:** Admin hoặc Super Admin tìm sách đã tạo, nhập số lượng và đơn
   giá rồi gửi `POST /api/admin/inventory`. Phiếu được lưu với trạng thái
   `pending`; thao tác này chưa làm thay đổi tồn kho.
3. **Phê duyệt:** Chỉ Super Admin được gọi
   `PUT /api/admin/inventory/:id/approve`. Backend dùng transaction để chuyển
   phiếu từ `pending` sang `approved`, cộng tồn kho và tính lại giá vốn bình
   quân cho từng sách.
4. **Từ chối:** Nếu Super Admin gọi
   `PUT /api/admin/inventory/:id/reject`, phiếu chuyển sang `rejected` và tồn
   kho, giá vốn của sách không thay đổi.

```mermaid
flowchart TD
    Start([Bắt đầu])
    OpenBookForm["Admin/Super Admin mở<br/>/admin/books/new"]
    EnterBook["Nhập thông tin sách:<br/>title, category, listPrice, ISBN..."]
    FrontBookValid{"Frontend đủ các trường<br/>bắt buộc?"}
    CreateBookRequest["POST /api/admin/books"]
    BookAuthorized{"Đã đăng nhập và có quyền<br/>admin hoặc super_admin?"}
    BookDataValid{"ISBN tồn tại, không trùng<br/>và dữ liệu model hợp lệ?"}
    GenerateSlug["Sinh slug nếu client chưa gửi"]
    CreateBook["Tạo Book với<br/>stockQuantity = 0<br/>costPrice = 0"]
    LogBook["Ghi AdminLog: CREATE_BOOK"]
    BookReady["Hồ sơ sách đã tồn tại<br/>nhưng chưa có hàng"]

    OpenReceiptForm["Admin/Super Admin mở<br/>/admin/inventory/new"]
    FindBook["Tìm và chọn sách đã tạo"]
    EnterReceipt["Nhập quantity, unitPrice và note"]
    FrontReceiptValid{"Có ít nhất một sách,<br/>quantity > 0 và unitPrice >= 0?"}
    CreateReceiptRequest["POST /api/admin/inventory"]
    CalculateReceipt["Backend tính<br/>totalPrice và totalValue"]
    CreateReceipt["Tạo InventoryReceipt<br/>status = pending"]
    LogReceipt["Ghi AdminLog:<br/>CREATE_INVENTORY_RECEIPT"]
    WaitApproval["Phiếu chờ Super Admin xử lý"]

    Review{"Super Admin quyết định"}
    RejectRequest["PUT /api/admin/inventory/:id/reject"]
    RejectReceipt["Atomic update<br/>pending -> rejected"]
    LogRejection["Ghi AdminLog:<br/>REJECT_INVENTORY_RECEIPT"]
    NoStockChange["Không thay đổi tồn kho<br/>và giá vốn"]

    ApproveRequest["PUT /api/admin/inventory/:id/approve"]
    BeginTx["Bắt đầu MongoDB transaction"]
    ClaimReceipt{"Atomic claim thành công?<br/>pending -> approved"}
    UpdateBooks["Với từng dòng phiếu:<br/>cộng tồn kho và tính lại MAC"]
    AllBooksValid{"Mọi bookId đều tồn tại<br/>và được cập nhật?"}
    Commit["Commit transaction"]
    Rollback["Rollback toàn bộ transaction"]
    LogApproval["Ghi AdminLog:<br/>APPROVE_INVENTORY_RECEIPT"]
    Available["Sách có tồn kho mới<br/>và giá vốn mới"]

    Error["Thông báo lỗi,<br/>yêu cầu kiểm tra dữ liệu"]
    End([Kết thúc])

    Start --> OpenBookForm --> EnterBook --> FrontBookValid
    FrontBookValid -- Không --> Error
    FrontBookValid -- Có --> CreateBookRequest --> BookAuthorized
    BookAuthorized -- Không --> Error
    BookAuthorized -- Có --> BookDataValid
    BookDataValid -- Không --> Error
    BookDataValid -- Có --> GenerateSlug --> CreateBook --> LogBook --> BookReady

    BookReady --> OpenReceiptForm --> FindBook --> EnterReceipt --> FrontReceiptValid
    FrontReceiptValid -- Không --> Error
    FrontReceiptValid -- Có --> CreateReceiptRequest --> CalculateReceipt
    CalculateReceipt --> CreateReceipt --> LogReceipt --> WaitApproval --> Review

    Review -- Từ chối --> RejectRequest --> RejectReceipt --> LogRejection
    LogRejection --> NoStockChange --> End
    Review -- Duyệt --> ApproveRequest --> BeginTx --> ClaimReceipt
    ClaimReceipt -- Không --> Rollback --> Error
    ClaimReceipt -- Có --> UpdateBooks --> AllBooksValid
    AllBooksValid -- Không --> Rollback
    AllBooksValid -- Có --> Commit --> LogApproval --> Available --> End
    Error --> End
```

Giá vốn bình quân di động (Moving Average Cost - MAC) được tính trong update
pipeline của từng `Book`:

```text
newStock = oldStock + incomingQuantity

newCostPrice =
    (oldStock * oldCostPrice + incomingQuantity * unitPrice)
    / newStock
```

Với một sách vừa được tạo, `oldStock=0` và `oldCostPrice=0`, nên sau phiếu nhập
đầu tiên được duyệt, `newCostPrice` bằng đúng `unitPrice` của lần nhập đó. Nếu
một `bookId` trong phiếu không còn tồn tại hoặc phiếu đã được xử lý trước đó,
transaction duyệt thất bại và mọi thay đổi trong lần duyệt đều được rollback.
Việc tạo Book không nằm trong transaction duyệt phiếu, vì vậy khi phiếu bị từ
chối, hồ sơ sách vẫn tồn tại với tồn kho bằng `0`.

## 4. Luồng nghiệp vụ chính: từ chọn sách đến nhận hàng

### 4.1 Mục tiêu

Cho phép guest hoặc user:

1. Tìm và chọn sách.
2. Thêm sách vào giỏ.
3. Nhập thông tin giao hàng và ưu đãi.
4. Tạo đơn mà không làm âm tồn kho, âm ví hoặc vượt quota.
5. Theo dõi quá trình xử lý cho đến khi nhận hàng.

### 4.2 Tiền điều kiện

- Sách tồn tại, đang hoạt động và còn tồn kho.
- Guest có `sessionToken`; user có JWT hợp lệ.
- Nếu thanh toán bằng ví, user phải đăng nhập và có đủ tổng số dư.
- Voucher và Flash Sale phải còn hiệu lực.
- MongoDB deployment phải hỗ trợ transaction.

### 4.3 Dữ liệu tham gia

| Collection | Vai trò trong luồng |
|---|---|
| `books` | Giá hiện tại, tồn kho, số lượng đã bán |
| `bookclickhistories` | Ghi nhận hành vi xem sách |
| `carts` | Danh sách sản phẩm trước checkout |
| `flashsales` | Giá sale và quota từng sách |
| `vouchers` | Điều kiện và quota toàn cục |
| `voucherusages` | Quota voucher theo user |
| `wallets` | Số dư tiền gốc và tiền thưởng |
| `wallettransactions` | Lịch sử trừ/hoàn tiền |
| `orders` | Snapshot đơn hàng và lịch sử trạng thái |
| `users` | Hạng và điểm thành viên |

### 4.4 Luồng tổng quát

```mermaid
flowchart TD
    Start([Bắt đầu])
    Browse["Tìm kiếm hoặc xem sách"]
    Detail["Xem chi tiết và ghi nhận click"]
    AddCart["Thêm sách vào giỏ"]
    CartValid{"Sách active, quantity hợp lệ<br/>và chưa vượt tồn kho?"}
    LoginChoice{"Có đăng nhập giữa chừng?"}
    MergeCart["Gộp giỏ guest vào giỏ user"]
    Checkout["Nhập địa chỉ, voucher<br/>và phương thức thanh toán"]
    ServerValidate["Backend đọc lại Book,<br/>Flash Sale và Voucher"]
    CheckoutValid{"Dữ liệu, tồn kho,<br/>voucher và số dư hợp lệ?"}
    Transaction["MongoDB transaction:<br/>tạo Order, trừ ví, trừ kho,<br/>reserve quota, xóa giỏ"]
    TxSuccess{"Transaction thành công?"}
    InitialStatus{"Phương thức thanh toán"}
    Cod["COD: pending / payment pending"]
    Wallet["Wallet: prepare_to_deliver / paid"]
    Vnpay["VNPAY: pending / payment pending<br/>hiện đang mô phỏng"]
    Prepare["Admin chuẩn bị giao"]
    Deliver["Admin chuyển sang đang giao"]
    DeliveryResult{"Kết quả giao hàng"}
    Success["Giao thành công:<br/>COD paid, cộng điểm"]
    Failed["Giao thất bại"]
    Retry{"Giao lại?"}
    Cancel["Hủy đơn và phục hồi tài nguyên"]
    Rollback["Rollback toàn bộ thay đổi"]
    Error["Thông báo lỗi để customer xử lý lại"]
    End([Kết thúc])

    Start --> Browse --> Detail --> AddCart --> CartValid
    CartValid -- Không --> Error
    CartValid -- Có --> LoginChoice
    LoginChoice -- Có --> MergeCart --> Checkout
    LoginChoice -- Không --> Checkout
    Checkout --> ServerValidate --> CheckoutValid
    CheckoutValid -- Không --> Error
    CheckoutValid -- Có --> Transaction --> TxSuccess
    TxSuccess -- Không --> Rollback --> Error
    TxSuccess -- Có --> InitialStatus
    InitialStatus -- COD --> Cod --> Prepare
    InitialStatus -- Ví --> Wallet --> Deliver
    InitialStatus -- VNPAY --> Vnpay --> Prepare
    Prepare --> Deliver --> DeliveryResult
    DeliveryResult -- Thành công --> Success --> End
    DeliveryResult -- Thất bại --> Failed --> Retry
    Retry -- Có --> Deliver
    Retry -- Không --> Cancel --> End
    Error --> End
```

### 4.5 Sequence diagram end-to-end

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant FE as Next.js Frontend
    participant API as Express API
    participant DB as MongoDB
    actor A as Admin

    C->>FE: Tìm kiếm hoặc mở chi tiết sách
    FE->>API: GET /api/books/search hoặc /api/books/:slug
    API->>DB: Tìm Book active, Flash Sale và category
    DB-->>API: Dữ liệu sách
    API-->>FE: Kết quả hiển thị

    FE->>API: POST /api/books/:id/click
    API->>DB: Insert BookClickHistory

    C->>FE: Thêm sách vào giỏ
    FE->>API: POST /api/cart/items
    API->>DB: Kiểm tra Book và atomic update Cart
    DB-->>API: Cart sau cập nhật
    API-->>FE: Hiển thị giỏ hàng

    opt Customer đăng nhập hoặc đăng ký
        C->>FE: Gửi thông tin xác thực
        FE->>API: POST /api/auth/login hoặc register
        API->>DB: Transaction tạo/cập nhật user, gộp Cart và chuyển ClickHistory guest
        DB-->>API: Commit
        API-->>FE: JWT và thông tin user
    end

    C->>FE: Nhập địa chỉ, voucher, phương thức thanh toán
    FE->>API: POST /api/orders/checkout
    API->>DB: Đọc Cart, Book, FlashSale, Voucher, Wallet
    DB-->>API: Trạng thái mới nhất
    API->>API: Tính lại subtotal, discount, shipping và total

    alt Dữ liệu không hợp lệ
        API-->>FE: HTTP 400 và lý do
        FE-->>C: Yêu cầu chỉnh giỏ hoặc thanh toán
    else Dữ liệu hợp lệ
        API->>DB: Bắt đầu transaction
        opt Thanh toán bằng ví
            API->>DB: Conditional debit Wallet
            API->>DB: Insert WalletTransaction
        end
        API->>DB: Insert Order snapshot
        API->>DB: Conditional update Book stock
        API->>DB: Reserve FlashSale soldCount
        API->>DB: Reserve Voucher và VoucherUsage
        API->>DB: Clear Cart

        alt Một thao tác thất bại
            DB-->>API: Abort và rollback transaction
            API-->>FE: Đặt hàng thất bại
        else Tất cả thành công
            DB-->>API: Commit transaction
            API-->>FE: Mã đơn hàng và trạng thái ban đầu
            FE-->>C: Trang đặt hàng thành công
        end
    end

    A->>API: Chuyển đơn sang prepare_to_deliver
    API->>DB: Conditional status update và push history
    A->>API: Chuyển đơn sang delivering
    API->>DB: Conditional status update và push history

    alt Giao thành công
        A->>API: successful_delivery
        API->>DB: Transaction cập nhật Order
        API->>DB: COD thành paid và cộng điểm user
        DB-->>API: Commit
        API-->>FE: Trạng thái đã giao
        FE-->>C: Customer xác nhận đã nhận hàng
    else Giao thất bại
        A->>API: unsuccessful_delivery
        API->>DB: Ghi trạng thái thất bại
        opt Thử giao lại
            A->>API: delivering
            API->>DB: Tăng deliveryAttempt
        end
    end
```

### 4.6 Chi tiết bước checkout

#### Bước 1: xác định chủ giỏ

- User đã đăng nhập: tìm Cart theo `userId`.
- Guest: tìm Cart theo `sessionToken`.
- Nếu không có Cart hoặc Cart rỗng, checkout dừng.

#### Bước 2: kiểm tra sản phẩm

Với từng item:

1. Book phải tồn tại.
2. `isActive` phải bằng `true`.
3. `stockQuantity` phải đủ.
4. Nếu có Flash Sale đang chạy và còn quota, dùng `salePrice`.
5. Backend tạo snapshot gồm tên, ảnh, giá niêm yết, giá bán, giá vốn và số lượng.

#### Bước 3: tính tiền

```text
subtotal = tổng(finalPrice × quantity)

A = subtotal - productDiscount

membershipDiscount = A × phần trăm hạng thành viên

C = shippingFee - shippingDiscount

totalAmount = A - membershipDiscount + C
```

`shippingFee` hiện được cố định là 30.000 đồng.

Frontend có hiển thị phép tính, nhưng backend vẫn tính lại và là nguồn dữ liệu có thẩm quyền.

#### Bước 4: transaction

```mermaid
flowchart TD
    Begin["Bắt đầu transaction"]
    Debit{"Thanh toán bằng ví?"}
    DebitWallet["Conditional update Wallet<br/>trừ bonus trước, principal sau"]
    CreateTx["Tạo WalletTransaction"]
    CreateOrder["Tạo Order snapshot"]
    Stock["Conditional update Book:<br/>stockQuantity >= quantity"]
    Flash{"Có Flash Sale?"}
    ReserveFlash["Update pipeline tăng soldCount<br/>nếu chưa vượt quantityLimit"]
    Voucher{"Có Voucher?"}
    ReserveVoucher["Tăng Voucher.usedCount và<br/>VoucherUsage.usedCount"]
    ClearCart["Xóa items trong Cart"]
    Commit["Commit"]
    Fail["Có lỗi ở bất kỳ bước nào"]
    Abort["Abort và rollback"]

    Begin --> Debit
    Debit -- Có --> DebitWallet --> CreateTx --> CreateOrder
    Debit -- Không --> CreateOrder
    CreateOrder --> Stock --> Flash
    Flash -- Có --> ReserveFlash --> Voucher
    Flash -- Không --> Voucher
    Voucher -- Có --> ReserveVoucher --> ClearCart
    Voucher -- Không --> ClearCart
    ClearCart --> Commit

    DebitWallet -. lỗi .-> Fail
    CreateOrder -. lỗi .-> Fail
    Stock -. lỗi .-> Fail
    ReserveFlash -. lỗi .-> Fail
    ReserveVoucher -. lỗi .-> Fail
    ClearCart -. lỗi .-> Fail
    Fail --> Abort
```

Transaction giúp tránh các trạng thái dở dang như:

- Đã trừ tiền nhưng chưa có đơn.
- Đã tạo đơn nhưng chưa trừ tồn kho.
- Đã trừ tồn kho nhưng voucher chưa được reserve.
- Đơn thành công nhưng Cart chưa được xóa.

### 4.7 Máy trạng thái đơn hàng

```mermaid
stateDiagram-v2
    [*] --> pending: COD hoặc VNPAY checkout
    [*] --> prepare_to_deliver: Thanh toán bằng ví

    pending --> prepare_to_deliver: Admin xác nhận
    pending --> canceled: Hủy đơn

    prepare_to_deliver --> delivering: Bàn giao vận chuyển
    prepare_to_deliver --> canceled: Hủy đơn

    delivering --> successful_delivery: Giao thành công
    delivering --> unsuccessful_delivery: Giao thất bại
    delivering --> canceled: Hủy khi đang giao

    unsuccessful_delivery --> delivering: Giao lại
    unsuccessful_delivery --> canceled: Ngừng giao

    successful_delivery --> returned: Duyệt yêu cầu trả hàng

    successful_delivery --> [*]
    canceled --> [*]
    returned --> [*]
```

Backend không cho admin chuyển trực tiếp sang `returned`. Trạng thái này chỉ được thiết lập khi duyệt một `ReturnRequest`.

### 4.8 Hậu điều kiện khi giao thành công

- Order có `status=successful_delivery`.
- COD có `paymentStatus=paid`.
- `statusHistory` ghi thời điểm và admin thực hiện.
- Nếu là đơn của user, hệ thống cộng `floor(totalAmount / 10000)` điểm.
- `pointsEarned` được lưu trên Order để chống cộng điểm lặp.
- Customer có thể đánh giá các sách trong đơn.
- Customer có thể yêu cầu trả hàng trong 7 ngày.

### 4.9 Các nhánh ngoại lệ

| Tình huống | Xử lý |
|---|---|
| Sách bị ẩn sau khi đã thêm giỏ | Checkout từ chối |
| Tồn kho giảm sau khi thêm giỏ | Conditional update thất bại và transaction rollback |
| Hai user mua item Flash Sale cuối cùng | Chỉ transaction reserve quota thành công được commit |
| Số dư ví vừa bị thay đổi | Conditional debit thất bại |
| Voucher vừa hết quota | Conditional voucher update thất bại |
| Admin cập nhật trạng thái đồng thời | Conditional status update chỉ cho một request thành công |
| Giao thất bại | Chuyển `unsuccessful_delivery`, có thể giao lại hoặc hủy |
| Hủy đơn | Hoàn tiền phù hợp, phục hồi kho/Flash Sale và ghi lịch sử |
| Trả hàng | Tạo ReturnRequest, admin duyệt rồi chuyển Order thành `returned` |

## 5. Những điểm chưa hoàn thiện trong luồng chính

1. **VNPAY đang mô phỏng:** frontend tự thông báo thành công nhưng backend không nhận callback xác minh chữ ký và không đổi `paymentStatus`.
2. **Hạng thành viên chưa tự cập nhật:** giao thành công chỉ tăng `membershipPoints`, chưa tính lại `membershipTier`.
3. **Voucher toàn cục chưa hoàn khi hủy:** code giảm `VoucherUsage.usedCount` nhưng chưa giảm `Voucher.usedCount`.
4. **GuestSession chưa tham gia luồng guest:** Cart, ClickHistory và Order dùng trực tiếp chuỗi token từ localStorage.
5. **Lịch sử recommendation có retention:** click được chuyển từ guest sang user và tự hết hạn sau 180 ngày.
6. **Không có tích hợp đơn vị vận chuyển:** trạng thái giao hàng do admin cập nhật thủ công.
7. **Atlas Trigger nằm ngoài repository:** `Book.finalPrice`, `avgRating` và `reviewCount` phụ thuộc cấu hình Atlas bên ngoài source.
8. **Return reason chưa đồng bộ:** một số giá trị frontend không nằm trong enum backend.

## 6. Liên hệ với source

| Nghiệp vụ | Source chính |
|---|---|
| Đăng ký, đăng nhập và gộp giỏ | `server/src/routes/auth.routes.ts` |
| Tìm kiếm, chi tiết và gợi ý sách | `server/src/routes/book.routes.ts` |
| Giỏ hàng | `server/src/routes/cart.routes.ts` |
| Checkout, hủy, tra cứu và tạo return | `server/src/routes/order.routes.ts` |
| Ví | `server/src/routes/wallet.routes.ts` |
| Voucher | `server/src/routes/voucher.routes.ts` |
| Đánh giá | `server/src/routes/review.routes.ts` |
| Xử lý đơn admin | `server/src/routes/admin/order.routes.ts` |
| Duyệt trả hàng | `server/src/routes/admin/return.routes.ts` |
| Nhập kho | `server/src/routes/admin/inventory.routes.ts` |
| Dashboard | `server/src/routes/admin/dashboard.routes.ts` |

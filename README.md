# Tài liệu phân tích hệ thống

- [Phân tích đầy đủ bài toán, kiến trúc, cơ sở dữ liệu, CRUD, toàn vẹn, index và aggregation](docs/system-analysis.md)
- [Các luồng nghiệp vụ và luồng mua hàng chính](docs/business-flows.md)
- [Mongosh áp schema validation và integrity index](database/mongosh/apply-integrity.mongosh.js)
- [Thí nghiệm index bằng explain trong mongosh/MongoDB Compass](docs/index-explain-experiments.md)

---

## Bảo mật trước khi public hoặc deploy

1. Không commit `server/.env`, `client/.env.local`, private key hoặc file
   credential. Các file này đã được chặn trong `.gitignore` và `.dockerignore`.
2. Sau khi tạo `server/.env` từ `.env.example`, sinh JWT secret riêng:

   ```bash
   cd server
   npm run secrets:rotate
   ```

   Lệnh này cập nhật `JWT_SECRET` và `JWT_REFRESH_SECRET` bằng hai giá trị ngẫu
   nhiên khác nhau, không in secret ra terminal.
3. Mỗi môi trường phải dùng MongoDB user riêng với quyền tối thiểu và database
   riêng. Không chia sẻ URI của database production cho người clone repository.
4. Không tạo hoặc giữ tài khoản Admin/Super Admin bằng mật khẩu demo. Nếu
   credential từng xuất hiện trong source hoặc lịch sử Git, phải đổi mật khẩu
   trong database; xóa nội dung ở commit mới là chưa đủ. Có thể đổi an toàn,
   không hiện mật khẩu trên màn hình:

   ```bash
   cd server
   npm run account:set-password -- <so-dien-thoai>
   ```

   Script đồng thời thu hồi refresh token hiện tại của tài khoản.
5. Trên GitHub, bật `Settings > Code security > Secret scanning` và
   `Push protection`. Nếu secret thật từng được push, hãy thu hồi hoặc xoay
   secret trước khi cân nhắc viết lại lịch sử Git.

Backend sẽ từ chối khởi động nếu thiếu JWT secret, secret ngắn hơn 32 ký tự, hai
secret giống nhau hoặc đang dùng giá trị mặc định công khai cũ.

---

# 🐳 Hướng Dẫn Cài Đặt & Chạy Dự Án Bằng Docker

Tài liệu này hướng dẫn chi tiết cách thiết lập, khởi chạy và quản lý toàn bộ dự án **Bookstore** (bao gồm Front-end Next.js, Back-end Express và Database MongoDB) bằng Docker chỉ với một vài lệnh đơn giản. 

Hướng dẫn này được viết cực kỳ chi tiết, phù hợp cho **cả những người chưa từng sử dụng Docker bao giờ**.

---

## 📌 PHẦN 1: Hướng Dẫn Cài Đặt Docker Cho Người Mới Bắt Đầu

### 1. Trên hệ điều hành Windows
1. Truy cập trang chủ Docker: [Tải Docker Desktop cho Windows](https://www.docker.com/products/docker-desktop/) và nhấn nút **Download for Windows**.
2. Chạy file installer `.exe` vừa tải xuống.
3. **Lưu ý quan trọng khi cài đặt:** Đảm bảo chọn tích vào mục **"Use WSL 2 instead of Hyper-V"** (đây là công nghệ ảo hóa mới của Windows giúp Docker chạy siêu mượt và nhẹ).
4. Nhấn OK và chờ cài đặt hoàn tất, sau đó Windows sẽ yêu cầu bạn **Restart (Khởi động lại máy)**.
5. Sau khi restart, mở phần mềm **Docker Desktop** lên. Chờ khoảng 1-2 phút để Docker Engine khởi động thành công (khi thanh trạng thái ở góc dưới bên trái chuyển sang **màu xanh lá cây** là hoàn tất).

> [!NOTE]
> Nếu Docker Desktop báo lỗi thiếu **WSL 2 kernel**, hãy nhấn vào đường link nó cung cấp để tải gói cập nhật WSL 2 của Microsoft về cài đặt (chỉ mất 10 giây) rồi bật lại Docker.

### 2. Trên hệ điều hành macOS
1. Truy cập [Tải Docker Desktop cho Mac](https://www.docker.com/products/docker-desktop/).
2. Chọn phiên bản phù hợp với chip máy tính của bạn:
   * **Mac with Intel chip:** Dành cho máy Mac đời cũ.
   * **Mac with Apple Silicon:** Dành cho các máy dùng chip M1, M2, M3 mới.
3. Mở file `.dmg` vừa tải về và kéo biểu tượng Docker vào thư mục **Applications**.
4. Mở ứng dụng Docker trong Launchpad lên và đồng ý với các điều khoản điều kiện để chạy.

---

## 📌 PHẦN 2: Các Bước Khởi Chạy Dự Án

Khi máy của người nhận đã có sẵn Docker Desktop đang chạy, họ chỉ cần làm các bước sau:

### Bước 1: Tạo các file môi trường `.env`
Hệ thống Docker sẽ tự động đọc các file cấu hình này để thiết lập kết nối.
1. Vào thư mục `server/`: Tạo file `.env` bằng cách copy nội dung từ file `.env.example` sang.
2. Vào thư mục `client/`: Tạo file `.env.local` bằng cách copy nội dung từ file `.env.example` sang.

> [!TIP]
> **Về Cơ Sở Dữ Liệu:** Mỗi người triển khai nên tạo MongoDB Atlas database và
> database user riêng, sau đó điền URI vào `server/.env`. Không gửi file này,
> không dùng chung credential production và không đưa URI thật vào tài liệu.

---

### Bước 2: Khởi chạy dự án bằng lệnh duy nhất
Mở ứng dụng Command Prompt (CMD), PowerShell trên Windows hoặc Terminal trên Mac, di chuyển vào thư mục gốc của dự án (`bookstore/`) và gõ lệnh:

```bash
docker compose up --build
```

**Điều gì sẽ diễn ra tiếp theo?**
1. Docker tự động tải hệ điều hành Linux siêu nhẹ (Alpine) và phiên bản Node.js 20 về.
2. Tự động cài đặt toàn bộ thư viện cần thiết (`node_modules`) cho cả server và client bên trong môi trường ảo của Docker.
3. Khởi động đồng thời cả 2 dịch vụ:
   * **Backend Server** chạy tại cổng `5001` (kết nối trực tiếp tới MongoDB Atlas).
   * **Frontend Client** chạy tại cổng `3000`.

Khi màn hình CMD dừng chạy chữ và hiện thông báo sẵn sàng, bạn hãy mở trình duyệt lên và truy cập địa chỉ:
* **Ứng dụng Website:** [http://localhost:3000](http://localhost:3000)
* **API Backend:** [http://localhost:5001/api](http://localhost:5001/api)

> [!NOTE]
> Dữ liệu phụ thuộc vào MongoDB database được cấu hình trong `server/.env`.
> Không chạy seed trên production và không dùng tài khoản mẫu làm tài khoản
> quản trị thật.

---

## 📌 PHẦN 3: Các Lệnh Quản Lý Tiện Ích Khác

* **Dừng chạy hệ thống:** Nhấn tổ hợp phím `Ctrl + C` ở tab CMD đang chạy Docker, hoặc gõ:
  ```bash
  docker compose down
  ```
* **Xem logs hoạt động của server hoặc client:**
  ```bash
  docker compose logs -f server
  ```

---

## 💡 Tại Sao Nên Dùng Docker Setup Này?
1. **Tuyệt đối không xung đột phiên bản:** Bất kể máy bạn đang chạy Node v12 hay v22, hệ thống ảo của Docker luôn chạy đúng phiên bản **Node.js v20.x** được chỉ định, loại bỏ hoàn toàn lỗi crash do khác biệt phiên bản.
2. **Không lo đè cấu hình node_modules:** Dockerfile đã được thiết lập cơ chế **Anonymous Volumes** độc lập cho thư mục `node_modules`. Bạn hoàn toàn có thể chạy Docker ổn định ngay cả khi thư mục `node_modules` ở ngoài máy thật của bạn đang bị lỗi hoặc biên dịch sai hệ điều hành.
3. **Hot-Reload trực quan:** Do đã cấu hình cơ chế liên kết thư mục (Bind Mounts), bất kỳ dòng code nào bạn thay đổi ở VS Code máy thật của bạn sẽ lập tức cập nhật thời gian thực (Hot-reload) bên trong container Docker đang chạy!

# Github này dùng để thực nghiệm MongoDB trong hệ thống bán sách trực tuyến
- Project này đã ứng dụng được 2 tính năng đặc điểm của MongoDB là Index và Aggregation. Với Aggregation Pipeline tiêu biểu là 1 simple recommendation system
# Tài liệu phân tích hệ thống

- [Phân tích đầy đủ bài toán, kiến trúc, cơ sở dữ liệu, CRUD, toàn vẹn, index và aggregation](docs/system-analysis.md)
- [Các luồng nghiệp vụ và luồng mua hàng chính](docs/business-flows.md)
- [Mongosh áp schema validation và integrity index](database/mongosh/apply-integrity.mongosh.js)
- [Thí nghiệm index bằng explain trong mongosh/MongoDB Compass](docs/index-explain-experiments.md)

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
> **Về Cơ Sở Dữ Liệu:** Dự án được cấu hình mặc định sử dụng **MongoDB Atlas (Cloud Database)** của bạn. Khi bất kỳ ai chạy Docker, hệ thống sẽ kết nối trực tiếp đến Atlas qua link cấu hình trong file `server/.env`. Mọi dữ liệu sách, người dùng, giao dịch đều đồng bộ thời gian thực 100% giữa tất cả các máy chạy source code!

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
> Vì database chạy trên đám mây đã có sẵn toàn bộ dữ liệu sách thực tế, bạn **không cần chạy bất kỳ lệnh nạp dữ liệu mẫu (Seed Data) nào**. Toàn bộ dữ liệu hiển thị tức thì ngay khi khởi động!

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

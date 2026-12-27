# Karofi New Year Party 2027 – Landing page

Trang tĩnh (HTML/CSS/JS), chạy trên **GitHub Pages**. Lời chúc, hàng chờ duyệt và lượt tải khung avatar được lưu trên **Firebase** (Firestore + Authentication, gói miễn phí Spark là đủ).

> GitHub Pages chỉ phục vụ file tĩnh, không tự lưu được dữ liệu người dùng gửi lên, nên cần Firebase làm nơi lưu.

## Cấu trúc

```
index.html              Trang chính
assets/                 Ảnh (logo, nền, rubik, ảnh địa điểm, dresscode, hoạt động, khung avatar)
js/wishes.js            Tường lời chúc, bộ lọc từ ngữ, trang Quản trị, bộ đếm lượt tải
js/firebase-config.js   Cấu hình Firebase + tên đăng nhập quản trị (KHÔNG chứa mật khẩu)
firestore.rules         Luật phân quyền dữ liệu (dán vào Firebase Console)
```

## Cài đặt Firebase (làm 1 lần, ~10 phút)

1. Vào https://console.firebase.google.com → **Add project** (ví dụ `karofi-nyp2027`).
2. **Build → Authentication → Get started**, bật 2 nhà cung cấp:
   - **Anonymous** (để khách gửi lời chúc không cần đăng ký)
   - **Email/Password** (cho tài khoản quản trị)
3. **Authentication → Users → Add user**:
   - Email: `ptvh@karofi-nyp2027.web.app` (hoặc email khác, nhớ sửa lại trong `js/firebase-config.js`)
   - Mật khẩu: đặt mật khẩu quản trị tại đây. **Không ghi mật khẩu vào code hay README**, vì repo công khai.
   - Sao chép **User UID** của tài khoản vừa tạo.
4. **Build → Firestore Database → Create database** (chọn vùng `asia-southeast1`, chế độ production).
5. Trong Firestore, tạo collection `admins` → document có **ID = User UID** ở bước 3 → thêm 1 field bất kỳ, ví dụ `name: "PTVH"`.
6. **Firestore → Rules**: dán toàn bộ nội dung `firestore.rules` → **Publish**.
7. **Project settings → General → Your apps → Web (</>)** → đăng ký app → sao chép object `firebaseConfig` dán vào `js/firebase-config.js`.
8. **Authentication → Settings → Authorized domains**: thêm `<tên-github>.github.io` (và tên miền riêng nếu có).

Thêm quản trị viên khác: tạo thêm user ở bước 3, thêm UID vào `admins`, rồi thêm dòng `"TEN": "email"` trong `ADMIN_USERS`.

## Đưa lên GitHub Pages

1. Tạo repo mới, đẩy toàn bộ thư mục này lên nhánh `main`.
2. **Settings → Pages → Build and deployment → Deploy from a branch** → `main` / `(root)` → Save.
3. Sau 1–2 phút trang có tại `https://<tên-github>.github.io/<tên-repo>/`.

Chạy thử trên máy: `npx serve .` hoặc `python3 -m http.server` rồi mở `http://localhost:8000` (không mở trực tiếp file `index.html`, vì trình duyệt chặn module và canvas từ `file://`).

## Phân quyền (do `firestore.rules` quyết định)

| Ai | Được làm gì |
|---|---|
| Mọi người | Xem lời chúc đã duyệt, xem lượt tải khung |
| Khách (đăng nhập ẩn danh tự động) | Gửi lời chúc, xem và xóa lời chúc của chính mình (kể cả đang chờ duyệt), tăng lượt tải +1 |
| Quản trị viên (UID có trong `admins`) | Xem tất cả, Duyệt / Ẩn / Xóa mọi lời chúc |

Bộ lọc từ ngữ chạy trên trình duyệt: lời chúc dính từ cấm được lưu ở trạng thái `pending` và chỉ hiện sau khi quản trị viên duyệt. Danh sách từ nằm ở đầu `js/wishes.js` (`BAD_D` có dấu, `BAD_N` không dấu/viết tắt).

## Chỉnh nội dung nhanh

- Ảnh dresscode: `assets/dc-do.webp`, `dc-trang.webp`, `dc-xanh.webp` (16:9).
- Ảnh hoạt động: `assets/act-*.webp` (16:10), chữ ở mảng `acts` trong `index.html`.
- Số liên hệ: chân trang trong `index.html`.

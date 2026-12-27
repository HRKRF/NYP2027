// 1) Dán cấu hình Web app từ Firebase Console (Project settings > General > Your apps > SDK setup and configuration > Config).
//    Các giá trị này được phép công khai; quyền truy cập dữ liệu do firestore.rules quyết định.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// 2) Tên đăng nhập quản trị -> email của tài khoản tạo trong Firebase Authentication.
//    KHÔNG ghi mật khẩu ở đây. Mật khẩu chỉ đặt trong Firebase Console.
export const ADMIN_USERS = {
  "PTVH": "ptvh@karofi-nyp2027.web.app"
};

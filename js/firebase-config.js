// 1) Dán cấu hình Web app từ Firebase Console (Project settings > General > Your apps > SDK setup and configuration > Config).
//    Các giá trị này được phép công khai; quyền truy cập dữ liệu do firestore.rules quyết định.
export const firebaseConfig = {
  apiKey: "AIzaSyCgoo6Mzo408kGLsbI_rmaIA11e5da36x4",
  authDomain: "nyp2027-e6542.firebaseapp.com",
  projectId: "nyp2027-e6542",
  storageBucket: "nyp2027-e6542.firebasestorage.app",
  messagingSenderId: "555151002826",
  appId: "1:555151002826:web:4c3a1e69b9201070b07833"
};

// 2) Tên đăng nhập quản trị -> email của tài khoản tạo trong Firebase Authentication.
//    KHÔNG ghi mật khẩu ở đây. Mật khẩu chỉ đặt trong Firebase Console.
export const ADMIN_USERS = {
  "PTVH": "hoachdinhphattriennnl@gmail.com"
};

// Vietnamese text for auth errors. The API keeps its English messages (they are part of the tested
// contract); the sign-in screen translates them here.

export const USERNAME_HINT_VI = 'Từ 3 đến 20 ký tự: chữ thường không dấu, số, dấu gạch dưới hoặc dấu chấm.';

const RULES: [RegExp, string][] = [
  [/wrong username or password|invalid login credentials/i, 'Sai tên hoặc mật khẩu.'],
  [/enter your username and password/i, 'Nhập tên và mật khẩu đã nhé.'],
  [/too many|rate limit/i, 'Thử nhiều lần quá rồi. Đợi vài phút rồi thử lại nhé.'],
  [/not confirmed/i, 'Tài khoản này chưa xác nhận email. Mở hộp thư để xác nhận nhé.'],
  [/username is already taken|database error/i, 'Tên này có người dùng rồi. Chọn tên khác nhé.'],
  [/invalid username/i, `Tên chưa hợp lệ. ${USERNAME_HINT_VI}`],
  [/at least 6 characters|password should be/i, 'Mật khẩu cần ít nhất 6 ký tự.'],
  [/already registered|already been registered/i, 'Email này đã có tài khoản rồi.'],
  [/valid email|invalid email|email address .* invalid/i, 'Email chưa đúng định dạng.'],
  [/failed to fetch|network/i, 'Không kết nối được. Kiểm tra mạng rồi thử lại nhé.'],
  [/could not sign in/i, 'Chưa vào được. Thử lại nhé.'],
];

export function authMessageVi(message: string) {
  for (const [re, vi] of RULES) if (re.test(message)) return vi;
  return message;
}

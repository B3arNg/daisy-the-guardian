// Vietnamese text for auth errors and the account screens. The API keeps its English messages (they are part of the tested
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

// Account screens: the server routes answer with short codes that become sentences here. Unknown
// codes fall back to a generic retry line, never to raw server text.

export const PASSWORD_HINT_VI = 'Từ 8 ký tự trở lên.';

const CODES: Record<string, string> = {
  missing: 'Điền đủ các ô trước đã nhé.',
  unauthorized: 'Phiên đăng nhập đã hết. Vào nhà lại rồi thử nhé.',
  reauth_needed: 'Phiên đăng nhập đã cũ. Ra ngoài, vào lại rồi đổi mật khẩu nhé.',
  wrong_current_password: 'Mật khẩu hiện tại chưa đúng.',
  same_password: 'Mật khẩu mới phải khác mật khẩu cũ.',
  rate_limited: 'Thử nhiều lần quá rồi. Đợi vài phút rồi thử lại nhé.',
  invalid_username: `Tên chưa hợp lệ. ${USERNAME_HINT_VI}`,
  username_taken: 'Tên này có người dùng rồi. Chọn tên khác nhé.',
  created_not_signed_in: 'Thẻ làm xong rồi! Bạn vào nhà bằng tên và mật khẩu vừa chọn nhé.',
  invalid_email: 'Email chưa đúng định dạng.',
  has_email: 'Tài khoản này đã có email rồi.',
  failed: 'Chưa làm được. Thử lại sau một chút nhé.',
};

export function passwordIssueVi(reason: unknown) {
  return reason === 'too_long'
    ? 'Mật khẩu dài quá (tối đa khoảng 72 ký tự).'
    : `Mật khẩu chưa đủ mạnh. ${PASSWORD_HINT_VI}`;
}

export function accountCodeVi(code: unknown, reason?: unknown) {
  if (code === 'weak_password') return passwordIssueVi(reason);
  return typeof code === 'string' && CODES[code] ? CODES[code] : CODES.failed;
}

/** Result of the change_username database function. */
export type UsernameChangeResult =
  | { ok: true; username: string }
  | { ok: false; reason: 'invalid' | 'taken' | 'cooldown' | 'unauthenticated'; retry_after_seconds?: number };

export function usernameChangeMessageVi(result: Extract<UsernameChangeResult, { ok: false }>) {
  switch (result.reason) {
    case 'invalid': return `Tên chưa hợp lệ. ${USERNAME_HINT_VI}`;
    case 'taken': return 'Tên này có người dùng rồi. Chọn tên khác nhé.';
    case 'cooldown': {
      const minutes = Math.max(1, Math.ceil((result.retry_after_seconds ?? 60) / 60));
      return `Bạn vừa đổi tên xong. Đợi khoảng ${minutes} phút rồi đổi tiếp nhé.`;
    }
    default: return CODES.unauthorized;
  }
}

/** Narrows whatever the RPC returned; anything unexpected counts as a failure, not a rename. */
export function readUsernameChange(data: unknown): UsernameChangeResult | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.ok === true && typeof d.username === 'string') return { ok: true, username: d.username };
  if (d.ok === false && (d.reason === 'invalid' || d.reason === 'taken' || d.reason === 'cooldown' || d.reason === 'unauthenticated')) {
    return { ok: false, reason: d.reason, retry_after_seconds: typeof d.retry_after_seconds === 'number' ? d.retry_after_seconds : undefined };
  }
  return null;
}

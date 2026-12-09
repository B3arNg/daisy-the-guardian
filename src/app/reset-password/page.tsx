import type { Metadata } from 'next';
import ResetPassword from '../../components/ResetPassword';

export const metadata: Metadata = {
  title: 'Đặt mật khẩu mới',
  // The URL fragment carries a one-time token; keep the page out of indexes and stop referrers.
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return <ResetPassword />;
}

import type { ReminderDevice } from '../../hooks/useReminderDevice';

const label = {
  loading: 'Đang kiểm tra…',
  offline: 'Lời nhắc chỉ hiện khi phòng đang mở hoặc khi bạn mở lại phòng. Đăng nhập để nhận thông báo khi đã đóng tab.',
  unconfigured: 'Phòng này chưa bật gửi thông báo đến thiết bị.',
  unsupported: 'Máy này chưa hỗ trợ. Trên iPhone, thêm Daisy vào Màn hình chính rồi mở lại.',
  denied: 'Trình duyệt đang chặn thông báo. Bạn có thể đổi trong quyền của trang.',
  default: 'Chưa cấp quyền trên máy này.',
  granted: 'Đã cấp quyền. Gửi lời nhắc trên máy này đang tắt.',
  enabled: 'Đã bật. Daisy có thể nhắc khi bạn đóng thẻ.',
  unverified: 'Chưa xác nhận được đăng ký trên máy này.',
};
export default function ReminderDeviceControl({ device }: { device: ReminderDevice }) {
  return <section className="reminder-device" aria-label="Thông báo trên máy này">
    <h3>Thông báo trên máy này</h3>
    <p className="clock-scope" role="status">{label[device.state]}</p>
    {['default', 'granted', 'enabled'].includes(device.state) && 'brave' in navigator &&
      <p className="clock-scope">Trên Brave, chọn quyền 24 giờ hoặc lâu hơn để nhắc khi đóng thẻ.</p>}
    {device.error && <p className="paper-error" role="alert">{device.error}</p>}
    {device.state === 'enabled' || device.state === 'unverified' ?
      <button className="paper-choice" type="button" disabled={device.busy} onClick={device.disable}>Tắt thông báo</button> :
      (device.state === 'default' || device.state === 'granted') &&
      <button className="paper-choice" type="button" disabled={device.busy} onClick={device.enable}>
        {device.busy ? 'Đang bật…' : 'Bật thông báo'}</button>}
    {device.error && <button className="paper-choice" type="button" disabled={device.busy} onClick={device.retry}>Kiểm tra lại</button>}
  </section>;
}

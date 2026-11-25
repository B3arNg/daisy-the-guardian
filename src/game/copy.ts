// All user-facing Vietnamese text for the room. Keep lines short and in Daisy's voice:
// a small, slightly greedy hamster who takes guarding the house very seriously.
import { coreLabel, type CoreEmotion } from './emotionMeta';
import type { EmotionLog } from './stats';

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function greeting(name: string, now: Date) {
  const h = now.getHours();
  if (h >= 5 && h < 10) return pick([
    `Chào buổi sáng, ${name}! Mình vừa chạy xong hai vòng bánh xe.`,
    `${name} dậy rồi à? Mình thức từ lâu, để canh nhà đó.`,
  ]);
  if (h >= 10 && h < 13) return pick([
    `Trưa rồi đó ${name}. Ăn gì chưa? Mình ăn rồi, hai lần.`,
    `${name} về rồi! Mình đang tính ngủ trưa mà thôi, chơi đã.`,
  ]);
  if (h >= 13 && h < 17) return pick([
    `Chiều nay nắng chiếu vô tận cái gối của mình. Ghé bếp chơi không ${name}?`,
    `A, ${name}! Mình mới lau xong cái kệ hũ.`,
  ]);
  if (h >= 17 && h < 21) return pick([
    `Tối rồi. Hôm nay của ${name} thế nào?`,
    `${name} về rồi! Mình bật đèn sẵn cho bạn đó.`,
  ]);
  return pick([
    `Khuya rồi đó ${name}... mình díp cả mắt rồi nè.`,
    `Giờ này mà ${name} còn thức à? Mình cũng vậy. Suỵt.`,
  ]);
}

export function nudge(logs: readonly EmotionLog[], todayCount: number, streakDays: number) {
  if (!logs.length) return 'Kệ hũ còn trống trơn. Vào bếp làm món đầu tiên với mình nhé?';
  const last = logs[0];
  if (todayCount === 0) {
    if (['Sadness', 'Fear', 'Anger'].includes(last.core_emotion)) {
      return `Lần trước bạn thấy ${coreLabel(last.core_emotion).toLowerCase()}. Giờ đỡ hơn chưa? Kể mình nghe qua một món nhé.`;
    }
    return 'Hôm nay chưa có hũ nào trên kệ. Mình đói... à không, mình nhớ bạn.';
  }
  if (streakDays >= 3) return `${streakDays} ngày liền rồi đó! Kho phô mai của mình cao như núi.`;
  return todayCount === 1
    ? 'Hôm nay có một hũ rồi. Mình đếm đi đếm lại mấy lần.'
    : `Hôm nay ${todayCount} hũ rồi. Kệ sắp chật, mình phải kê thêm ghế.`;
}

export const PET_LINES = [
  'Hihi, nhột!',
  'Đừng nói ai, mình giấu phô mai dưới gối.',
  'Má mình phồng vì đang ngậm hạt, không phải mập đâu.',
  'Mình là hamster canh nhà. Nghiêm túc lắm đó.',
  'Xoa thêm chút nữa... đúng chỗ đó.',
  'Bạn có mùi bánh quy. Mình thích.',
];

export const SLEEP_LINES = ['Zzz... năm phút nữa thôi...', 'Mmm... phô mai... Zzz', 'Suỵt, mình đang mơ đẹp.'];

export const IDLE_LINES = [
  'Hamster chạy được mấy cây số mỗi đêm đó. Mình thì... tuỳ hôm.',
  'Cái lịch trên tường ghi hết tuần của bạn đấy.',
  'Mỗi món bạn làm, mình cất vào một hũ trên kệ.',
  'Cửa sổ nhà mình nhìn ra trời đẹp ghê.',
];

export const AFTER_TREAT: Record<CoreEmotion, string[]> = {
  Joy: ['Ngon quá! Vui lây với bạn luôn.', 'Bánh mì phô mai! Hôm nay đúng là ngày đẹp.'],
  Sadness: ['Cà phê đá hơi đắng... mình ngồi đây với bạn nha.', 'Buồn cũng được mà. Mình cất hũ này cẩn thận.'],
  Anger: ['Nóng ghê! Thở chậm cùng mình: một... hai... ba...', 'Giận thì cứ giận. Mình giữ hộ một nửa.'],
  Fear: ['Trà sữa này mình uống giùm bạn một nửa nỗi lo.', 'Có mình canh cửa rồi, đừng sợ.'],
  Surprise: ['Ôi, bánh dâu! Chuyện gì bất ngờ vậy?', 'Bất ngờ ghê! Mình suýt làm rơi cả bánh.'],
  Disgust: ['Kem que mát lạnh, xua bớt cái khó chịu đi.', 'Ghét thì tránh xa ra. Lại đây ăn kem với mình.'],
};

export const afterTreat = (core: CoreEmotion) => pick(AFTER_TREAT[core]);
export const pickLine = pick;

export const OBJECT_LABEL = {
  lamp: 'Đèn đứng',
  kitchen: 'Bếp nhỏ',
  shelf: 'Kệ hũ',
  calendar: 'Lịch tuần',
} as const;

export const OBJECT_HINT = {
  kitchen: 'Làm một món để ghi lại cảm xúc',
  shelf: 'Xem lại các hũ đã cất',
  calendar: 'Xem tuần và tháng của bạn',
} as const;

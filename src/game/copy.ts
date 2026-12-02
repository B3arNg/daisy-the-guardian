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
    `Chào ${name}! Tai mình dậy trước, hai mắt còn đang ngủ nướng.`,
  ]);
  if (h >= 10 && h < 13) return pick([
    `Trưa rồi đó ${name}. Ăn gì chưa? Mình ăn rồi, hai lần.`,
    `${name} về rồi! Mình đang tính ngủ trưa mà thôi, chơi đã.`,
    `${name} ơi, ngồi ăn trưa với mình nha. Mình chừa cho bạn miếng giòn nhất.`,
  ]);
  if (h >= 13 && h < 17) return pick([
    `Chiều nay nắng chiếu vô tận cái gối của mình. Ghé bếp chơi không ${name}?`,
    `A, ${name}! Mình mới lau xong cái kệ hũ.`,
    `Suỵt, ${name} nghe thử coi. Bánh xe lại kêu cót két đúng một chỗ!`,
  ]);
  if (h >= 17 && h < 21) return pick([
    `Tối rồi. Hôm nay của ${name} thế nào?`,
    `${name} về rồi! Mình bật đèn sẵn cho bạn đó.`,
    `A, tiếng chân của ${name}! Hai cái tai này vẫn còn thính lắm.`,
  ]);
  return pick([
    `Khuya rồi đó ${name}... mình díp cả mắt rồi nè.`,
    `Giờ này mà ${name} còn thức à? Mình cũng vậy. Suỵt.`,
    `${name} ngồi đây chút nha. Mình dịch cái gối qua cho.`,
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
  'Bên tai trái nữa nha. Ừm, bên đó mình tự gãi hơi khó.',
  'Khoan, mình vuốt râu lại đã. Rồi, xoa tiếp đi.',
  'Nhẹ tay nha, hai má mình đang chở hàng dễ vỡ.',
  'Ơ, hết rồi hả? Mình còn nguyên cái tai bên kia nè.',
];

export const SLEEP_LINES = [
  'Zzz... năm phút nữa thôi...', 'Mmm... phô mai... Zzz', 'Suỵt, mình đang mơ đẹp.',
  'Mình vẫn canh cửa mà... canh bằng tai...',
  'Hạt cuối là của mình... ơ, nó lăn đi đâu rồi...',
  'Cho mình mượn ngón tay kê má một xíu nha...',
];

export const IDLE_LINES = [
  'Hamster chạy được mấy cây số mỗi đêm đó. Mình thì... tuỳ hôm.',
  'Cái lịch trên tường ghi hết tuần của bạn đấy.',
  'Mỗi món bạn làm, mình cất vào một hũ trên kệ.',
  'Cửa sổ nhà mình nhìn ra trời đẹp ghê.',
  'Mình định giấu một hạt thật kỹ. Giờ thì kỹ quá rồi.',
  'Có tiếng sột soạt! À, bụng mình.',
  'Hồi nãy mình đua với cái bóng trên bánh xe. Hai đứa về cùng lúc.',
  'Ngồi im với mình chút nha. Nghe được cả tiếng chân bé xíu của mình đó.',
  'Mình thử đếm râu trong bóng cửa kính. Cứ nghiêng đầu là phải đếm lại.',
];

export const AFTER_TREAT: Record<CoreEmotion, string[]> = {
  Joy: [
    'Ngon quá! Vui lây với bạn luôn.', 'Bánh mì phô mai! Hôm nay đúng là ngày đẹp.',
    'Kể khúc vui đó lần nữa đi. Mình nhai xong rồi, nghe rõ cả hai tai nè!',
    'Mình cười tới mức vụn bánh rớt hết lên bụng rồi nè.',
  ],
  Sadness: [
    'Cà phê đá hơi đắng... mình ngồi đây với bạn nha.', 'Buồn cũng được mà. Mình cất hũ này cẩn thận.',
    'Bạn ngồi thêm chút nha. Cái gối này đủ chỗ cho hai đứa mình.',
    'Hôm nay bạn muốn yên một lát hả? Mình ngồi cạnh đây.',
  ],
  Anger: [
    'Nóng ghê! Thở chậm cùng mình: một... hai... ba...', 'Giận thì cứ giận. Mình giữ hộ một nửa.',
    'Mình nghe nè. Để mình đặt miếng bánh xuống đã.',
    'Bực thiệt ha. Bạn kể tới đâu, mình nghe tới đó.',
  ],
  Fear: [
    'Trà sữa này mình uống giùm bạn một nửa nỗi lo.', 'Có mình canh cửa rồi, đừng sợ.',
    'Bạn nghe tiếng lách tách không? Chân mình đó. Mình vẫn ở đây.',
    'Mình ngồi sát lại chút nha? Cái đuôi bé xíu này chừa được nhiều chỗ lắm.',
  ],
  Surprise: [
    'Ôi, bánh dâu! Chuyện gì bất ngờ vậy?', 'Bất ngờ ghê! Mình suýt làm rơi cả bánh.',
    'Ủa, rồi sao nữa? Mình quên nhai luôn rồi!',
    'Hai tai mình dựng lên cùng lúc luôn. Kể tiếp đi bạn!',
  ],
  Disgust: [
    'Kem que mát lạnh, xua bớt cái khó chịu đi.', 'Ghét thì tránh xa ra. Lại đây ăn kem với mình.',
    'Ừ, cái cảm giác muốn chun mũi lại đó. Mũi mình cũng đang chun đây.',
    'Chuyện đó làm bạn khó chịu ha. Qua đây ngồi cạnh mình chút nha.',
  ],
};

export const afterTreat = (core: CoreEmotion) => pick(AFTER_TREAT[core]);
export const pickLine = pick;

export const OBJECT_LABEL = {
  lamp: 'Đèn đứng',
  wheel: 'Bánh xe',
  bowl: 'Bát của Daisy',
  kitchen: 'Bếp nhỏ',
  shelf: 'Kệ hũ',
  calendar: 'Lịch tuần',
} as const;

export const OBJECT_HINT = {
  lamp: 'Kéo chụp đèn · Chạm bật/tắt',
  wheel: 'Vuốt vành để xoay · Phím ← → đổi chiều',
  bowl: 'Chạm nhẹ vào thành bát',
  kitchen: 'Làm một món để ghi lại cảm xúc',
  shelf: 'Xem lại các hũ đã cất',
  calendar: 'Xem tuần và tháng của bạn',
} as const;

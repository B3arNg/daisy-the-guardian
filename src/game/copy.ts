// Daisy talks in short Vietnamese lines. The food and feeling names live in emotionMeta.
import { coreLabel, type CoreEmotion } from './emotionMeta';
import type { EmotionLog } from './stats';

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function greeting(name: string, now: Date) {
  const h = now.getHours();
  if (h >= 5 && h < 10) return pick([
    `Chào ${name}! Mình dậy rồi. Hai cái tai dậy trước.`,
    `Sáng rồi, ${name} ơi. Mình nghe nắp hũ kêu là tỉnh ngay.`,
    `${name} ăn sáng chưa? Mình còn một hạt trong má.`,
  ]);
  if (h >= 10 && h < 13) return pick([
    `Ăn trưa chưa, ${name}? Mình ăn rồi. Hai lần.`,
    `${name} ngồi đây đi. Mình chừa miếng giòn nhất đó.`,
    `Mình vừa đặt đũa thì nghe tiếng ${name} về!`,
  ]);
  if (h >= 13 && h < 17) return pick([
    `${name} ơi, nắng bò lên gối mình rồi kìa.`,
    `A, ${name}! Mình vừa phủi vụn bánh trên kệ.`,
    `${name} nghe không? Bánh xe của mình cứ cót két đúng một chỗ.`,
  ]);
  if (h >= 17 && h < 21) return pick([
    `${name} về rồi! Mình nhận ra tiếng chân từ ngoài cửa.`,
    `Tối nay ${name} ngồi ăn với mình nha?`,
    `Mình mới nhường chỗ ấm nhất trên thảm cho ${name} đó.`,
  ]);
  return pick([
    `Khuya rồi, ${name} ơi. Mình chừa nửa cái gối nè.`,
    `Mình còn thức, ${name} à. Có mỗi đôi mắt là ngủ trước.`,
    `${name} ngồi sát lại đi. Mình nghe khẽ thôi cũng được.`,
  ]);
}

export function nudge(logs: readonly EmotionLog[], todayCount: number, streakDays: number) {
  if (!logs.length) return 'Mình dọn kệ xong rồi. Món đầu tiên bạn muốn làm là gì?';
  if (todayCount === 0) {
    if (['Sadness', 'Fear', 'Anger'].includes(logs[0].core_emotion)) {
      return `Hôm trước bạn thấy ${coreLabel(logs[0].core_emotion).toLowerCase()}. Hôm nay thế nào? Mình nghe nè.`;
    }
    return 'Mình vừa nghe tiếng chân bạn. Hai má tự dưng chừa chỗ.';
  }
  if (streakDays >= 3) return `${streakDays} ngày liền có món. Mình đếm bằng hạt, hết cả một má!`;
  return todayCount === 1
    ? 'Hôm nay có một hũ mới. Mình vặn nắp kỹ lắm rồi.'
    : `Hôm nay mình đếm được ${todayCount} hũ. Đếm lại một lần cho chắc nha?`;
}

export const PET_LINES = [
  'Nhột má mình rồi!', 'Đừng nói ai nha. Mình giấu phô mai dưới gối.',
  'Má mình căng thế vì hạt còn nguyên vỏ đó.', 'Mình canh nhà nghiêm lắm. Trừ lúc được gãi tai.',
  'Đúng chỗ đó! Tai trái của mình cũng đang chờ.', 'Tay bạn có mùi bánh quy. Mình biết mà.',
  'Khoan, mình vuốt râu lại đã. Rồi, xoa tiếp đi.',
  'Nhẹ tay nha, hai má mình đang chở hàng dễ vỡ.',
  'Ơ, hết rồi hả? Mình còn nguyên cái tai bên kia nè.',
  'Râu mình cong hết sang một bên rồi. Xoa bên kia nữa đi!',
];

export const SLEEP_LINES = [
  'Mình canh cửa bằng tai… mắt còn bận ngủ.', 'Mình nằm thêm một hạt… à, một lát.',
  'Suỵt, mình sắp bắt được hạt cuối trong mơ rồi.',
  'Cho mình mượn ngón tay kê má một xíu nha…',
  'Mình đang mơ thấy cửa hũ tự mở… đừng đánh thức nó.',
  'Mình nghe tiếng bạn rồi. Ngồi xuống đi, gối còn rộng.',
];

export const IDLE_LINES = [
  'Mình phủi kệ kỹ lắm. Chỗ có vụn bánh thì… mình liếm.',
  'Mình vừa đua với cái bóng trên bánh xe. Hai đứa về cùng lúc.',
  'Mình giấu hạt kỹ quá. Giờ phải chờ nó mọc cây thôi.',
  'Nghe sột soạt không? À, bụng mình.',
  'Mình đếm râu trong kính. Nghiêng đầu một cái là quên mất.',
  'Mình xếp hũ theo ngày. Xếp theo mùi thì đói lắm.',
  'Có hạt nào lăn dưới ghế không nhỉ? Mình nghe cộp một tiếng.',
  'Mình vừa ngồi xuống thì nắng chạy sang đầu kia tấm thảm.',
  'Tấm rèm khẽ động là mình biết có gió. Tai mình cũng báo y vậy.',
];

export const AFTER_TREAT: Record<CoreEmotion, string[]> = {
  Joy: [
    'Mình cười rơi cả vụn bánh rồi nè!', 'Miếng giòn nhất mình chừa cho bạn đó.',
    'Kể khúc vui đó lần nữa đi. Mình nhai xong rồi!',
    'Miếng bánh này mình nhai chậm lắm. Chuyện vui mà, tiếc chứ.',
  ],
  Sadness: [
    'Mình dịch gối qua rồi. Bạn ngồi cạnh mình nha.',
    'Hũ này mình cất nhẹ tay. Bạn muốn kể tiếp thì mình nghe.',
    'Cà phê hơi đắng. Mình ở đây với bạn một lát.',
    'Mình đẩy bát sang bên rồi. Bạn cứ ngồi thêm nha.',
  ],
  Anger: [
    'Mình đặt tách xuống rồi. Bạn cứ kể tiếp đi.',
    'Bực thiệt ha. Mình ngồi đây nghe bạn.',
    'Tai mình dựng cả lên rồi. Rồi chuyện gì xảy ra?',
    'Mình nghe nè. Phần bánh để sau cũng được.',
  ],
  Fear: [
    'Mình canh cửa cho. Bạn ngồi chỗ ấm này nhé.',
    'Mình ngồi sát lại một chút được không?',
    'Tiếng lách tách là chân mình đó. Mình vẫn ở đây.',
    'Mình ngồi ngay đây. Bạn cứ kể chậm thôi.',
  ],
  Surprise: [
    'Ủa, rồi sao nữa? Mình quên nhai luôn!',
    'Mình suýt đánh rơi miếng dâu. Kể tiếp đi bạn!',
    'Hai tai mình dựng lên cùng lúc rồi nè.',
    'Mình còn đang cầm nguyên miếng bánh! Thế rồi sao?',
  ],
  Disgust: [
    'Nghe bạn kể mà mũi mình cũng chun lại.',
    'Mình dịch ghế qua rồi. Lại đây ăn kem với mình nha.',
    'Mình nghe rõ rồi. Cái cảm giác đó khó chịu thiệt.',
    'Mình nhích bát qua cho bạn chút chỗ ngồi nè.',
  ],
};

export const afterTreat = (core: CoreEmotion) => pick(AFTER_TREAT[core]);
export const pickLine = pick;

export const OBJECT_LABEL = {
  leftCurtain: 'Rèm cửa bên trái', rightCurtain: 'Rèm cửa bên phải',
  lamp: 'Đèn đứng', wheel: 'Bánh xe', bowl: 'Bát của Daisy',
  trailingPlant: 'Cây dây leo trên tủ lạnh', uprightPlant: 'Chậu cây cạnh bếp',
  kitchen: 'Bếp nhỏ', shelf: 'Kệ hũ', calendar: 'Lịch tường',
} as const;

export const OBJECT_HINT = {
  leftCurtain: 'Kéo rèm hoặc chạm để đổi độ mở',
  rightCurtain: 'Kéo rèm hoặc chạm để đổi độ mở',
  lamp: 'Kéo chụp đèn · Chạm để bật hoặc tắt',
  wheel: 'Vuốt vành bánh · Nhấn ← hoặc → để xoay',
  bowl: 'Chạm vào thành bát',
  trailingPlant: 'Chạm hoặc vuốt những ngọn dây leo',
  uprightPlant: 'Chạm hoặc vuốt những chiếc lá',
  kitchen: 'Chọn cảm xúc và làm món',
  shelf: 'Mở kệ hũ đã cất',
  calendar: 'Xem những ngày đã ghé bếp',
} as const;

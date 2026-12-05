// Daisy talks in short Vietnamese lines. The food and feeling names live in emotionMeta.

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
  'Mình vừa cất hạt lên kệ. Cất dưới gối nằm hơi cộm.',
  'Có hạt nào lăn dưới ghế không nhỉ? Mình nghe cộp một tiếng.',
  'Mình vừa ngồi xuống thì nắng chạy sang đầu kia tấm thảm.',
  'Tấm rèm khẽ động là mình biết có gió. Tai mình cũng báo y vậy.',
];

export const pickLine = pick;

export const OBJECT_LABEL = {
  leftCurtain: 'Rèm cửa bên trái', rightCurtain: 'Rèm cửa bên phải',
  lamp: 'Đèn đứng', wheel: 'Bánh xe', bowl: 'Bát của Daisy',
  trailingPlant: 'Cây dây leo trên tủ lạnh', uprightPlant: 'Chậu cây cạnh bếp',
  diary: 'Diary', fridge: 'Tủ lạnh', shelf: 'Kệ hũ', calendar: 'Lịch ngày dâu',
  clock: 'Đồng hồ',
} as const;

export const OBJECT_HINT = {
  leftCurtain: 'Kéo rèm hoặc chạm để đổi độ mở',
  rightCurtain: 'Kéo rèm hoặc chạm để đổi độ mở',
  lamp: 'Kéo chụp đèn · Chạm để bật hoặc tắt',
  wheel: 'Vuốt vành bánh · Nhấn ← hoặc → để xoay',
  bowl: 'Chạm để cho Daisy ăn, vuốt để lay bát',
  trailingPlant: 'Chạm hoặc vuốt những ngọn dây leo',
  uprightPlant: 'Chạm hoặc vuốt những chiếc lá',
  diary: 'Viết và đọc lại nhật ký',
  clock: 'Xem giờ và đặt lời nhắc',
  fridge: 'Bốc một món để đi ăn',
  shelf: 'Chạm vào hũ hoặc dùng phím mũi tên để lay từng hũ',
  calendar: 'Đánh dấu hoặc bỏ dấu từng ngày',
} as const;

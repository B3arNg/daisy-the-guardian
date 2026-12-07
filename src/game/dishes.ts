export const DISHES = [
  'Bún bò Huế', 'Cơm tấm sườn nướng', 'Mì Quảng gà', 'Bánh xèo tôm thịt',
  'Phở bò tái', 'Bún chả Hà Nội', 'Bánh cuốn nóng', 'Cơm gà Hội An',
  'Bún riêu cua', 'Hủ tiếu Nam Vang', 'Bún nấm chay', 'Bánh canh chả cá',
] as const;

export function drawDish(previous: string | null, random = Math.random) {
  const choices = DISHES.filter(dish => dish !== previous);
  return choices[Math.floor(random() * choices.length)];
}

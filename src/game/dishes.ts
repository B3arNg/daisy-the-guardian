export const DISHES = [
  'Bún bò Huế', 'Cơm tấm sườn nướng', 'Mì Quảng gà', 'Bánh xèo tôm thịt',
  'Phở bò tái', 'Bún chả Hà Nội', 'Bánh cuốn nóng', 'Cơm gà Hội An',
  'Bún riêu cua', 'Hủ tiếu Nam Vang', 'Bún nấm chay', 'Bánh canh chả cá',
] as const;

export interface Meal { id: string; name: string }
export interface MealChoice { id: string; meal_name: string; chosen_at: string }
export const MEAL_NAME_LIMIT = 80;

export function drawMeal(meals: readonly Meal[], previousId: string | null, random = Math.random): Meal | null {
  if (meals.length < 2) return meals[0] ?? null;
  const choices = meals.filter(meal => meal.id !== previousId);
  return choices[Math.floor(random() * choices.length)];
}

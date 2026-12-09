import { DISHES, type Meal, type MealChoice } from '../game/dishes';
import type { RoomClient } from './local-room/room-client';

const pageSize = 100;

export async function readMeals(db: RoomClient, userId: string, signal: AbortSignal): Promise<Meal[]> {
  const init = await db.rpc('open_room_meal_list', { starter_names: [...DISHES] }).abortSignal(signal);
  if (init.error) throw init.error;
  const meals: Meal[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db.from('room_meals').select('id, name').eq('user_id', userId)
      .order('id').range(from, from + pageSize - 1).abortSignal(signal);
    if (error) throw error;
    meals.push(...data);
    if (data.length < pageSize) return meals.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }
}

export async function readChoices(db: RoomClient, userId: string, limit: number, signal: AbortSignal) {
  const choices: MealChoice[] = [];
  // Request one extra receipt to decide whether the earlier page is available.
  for (let from = 0; from <= limit; from += pageSize) {
    const to = Math.min(from + pageSize - 1, limit);
    const { data, error } = await db.from('room_meal_choices').select('id, meal_name, chosen_at')
      .eq('user_id', userId).order('chosen_at', { ascending: false }).order('id', { ascending: false })
      .range(from, to).abortSignal(signal);
    if (error) throw error;
    choices.push(...data);
    if (data.length <= to - from) break;
  }
  return { rows: choices.slice(0, limit), more: choices.length > limit };
}

export async function addMeal(db: RoomClient, userId: string, meal: Meal) {
  const { error } = await db.from('room_meals').upsert({ user_id: userId, ...meal },
    { onConflict: 'user_id,id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function editMeal(db: RoomClient, userId: string, meal: Meal) {
  const { error } = await db.from('room_meals').update({ name: meal.name }).eq('user_id', userId)
    .eq('id', meal.id).select('id').single();
  if (error) throw error;
}

export async function removeMeal(db: RoomClient, userId: string, id: string) {
  const { error } = await db.from('room_meals').delete().eq('user_id', userId).eq('id', id);
  if (error) throw error;
}

export async function confirmMeal(db: RoomClient, userId: string, choiceId: string, meal: Meal) {
  const { error } = await db.from('room_meal_choices').insert({
    user_id: userId, id: choiceId, meal_id: meal.id, meal_name: meal.name,
  });
  if (!error) return;
  // A lost response can be retried even after a second device renamed or removed the dish.
  // In that case the membership policy can run before the unique-key check.
  if (error.code === '23505' || error.code === '42501') {
    const receipt = await db.from('room_meal_choices').select('meal_id, meal_name')
      .eq('user_id', userId).eq('id', choiceId).maybeSingle();
    if (receipt.error) throw receipt.error;
    if (receipt.data?.meal_id === meal.id && receipt.data.meal_name === meal.name) return;
  }
  throw error;
}

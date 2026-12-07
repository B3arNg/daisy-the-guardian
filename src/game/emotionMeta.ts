// Type-only import keeps this module free of runtime imports, so node --test can load it directly.
import type { CoreEmotion } from '../data/emotions';

export type { CoreEmotion };

export interface EmotionMeta {
  /** Vietnamese label shown in the UI. The English key is what the database stores. */
  label: string;
  food: string;
  /** Food sprite used in panels (high resolution PNG). */
  foodImg: string;
  /** Main colour, used for jars, chips and calendar cells. */
  color: string;
  /** Darker shade for outlines on the canvas. */
  dark: string;
  /** Light tint for cards. */
  soft: string;
}

export const CORE_EMOTIONS: CoreEmotion[] = ['Joy', 'Sadness', 'Anger', 'Fear', 'Surprise', 'Disgust'];

export const EMOTION_META: Record<CoreEmotion, EmotionMeta> = {
  Joy: { label: 'Vui', food: 'Bánh mì phô mai', foodImg: '/pixel-assets/bear_toast.png', color: '#f2b53a', dark: '#b07a12', soft: '#fbe7b5' },
  Sadness: { label: 'Buồn', food: 'Cà phê đá', foodImg: '/pixel-assets/iced_coffee.png', color: '#6f9be0', dark: '#3d64a8', soft: '#d6e3f7' },
  Anger: { label: 'Giận', food: 'Espresso nóng', foodImg: '/pixel-assets/coffee_cup.png', color: '#e0614f', dark: '#a33a2c', soft: '#f6d2cb' },
  Fear: { label: 'Sợ', food: 'Trà sữa trân châu', foodImg: '/pixel-assets/boba_bottle.png', color: '#a07ad6', dark: '#6a4aa0', soft: '#e6dbf5' },
  Surprise: { label: 'Bất ngờ', food: 'Bánh dâu', foodImg: '/pixel-assets/strawberry_cake.png', color: '#ef8a4f', dark: '#b05a24', soft: '#fadcc7' },
  Disgust: { label: 'Khó chịu', food: 'Kem que', foodImg: '/pixel-assets/bear_popsicle.png', color: '#5fb582', dark: '#357a52', soft: '#d3eedd' },
};

/** Vietnamese labels for the secondary and tertiary emotion words (keyed by the stored English word). */
export const WORD_VI: Record<string, string> = {
  // Joy
  Cheerful: 'Vui vẻ', Playful: 'Tinh nghịch', Amused: 'Thích thú',
  Content: 'Hài lòng', Satisfied: 'Thỏa mãn', Pleased: 'Dễ chịu',
  Proud: 'Tự hào', Triumphant: 'Đắc thắng', Successful: 'Thành công',
  Optimistic: 'Lạc quan', Eager: 'Háo hức', Hopeful: 'Hy vọng',
  Enthusiastic: 'Hăng hái', Excited: 'Phấn khích', Zealous: 'Nhiệt huyết',
  // Sadness
  Lonely: 'Cô đơn', Isolated: 'Lạc lõng', Abandoned: 'Bị bỏ rơi',
  Vulnerable: 'Mong manh', Fragile: 'Yếu lòng', Helpless: 'Bơ vơ',
  Despair: 'Tuyệt vọng', Grief: 'Đau buồn', Powerless: 'Bất lực',
  Guilty: 'Có lỗi', Remorseful: 'Hối hận', Ashamed: 'Xấu hổ',
  Depressed: 'Chán nản', Empty: 'Trống rỗng', Inferior: 'Thua kém',
  // Anger
  LetDown: 'Thất vọng', Betrayed: 'Bị phản bội', Resentful: 'Oán giận',
  Humiliated: 'Bẽ mặt', Disrespected: 'Bị coi thường', Ridiculed: 'Bị chế giễu',
  Bitter: 'Cay đắng', Indignant: 'Bất bình', Violated: 'Bị xúc phạm',
  Mad: 'Tức điên', Furious: 'Giận dữ', Jealous: 'Ghen tị',
  Aggressive: 'Gay gắt', Provoked: 'Bị chọc tức', Hostile: 'Thù địch',
  // Fear
  Scared: 'Sợ hãi', Frightened: 'Hoảng sợ',
  Anxious: 'Lo âu', Overwhelmed: 'Quá tải', Worried: 'Lo lắng',
  Insecure: 'Bất an', Inadequate: 'Chưa đủ tốt',
  Weak: 'Yếu đuối', Worthless: 'Vô giá trị', Insignificant: 'Nhỏ bé',
  Rejected: 'Bị từ chối', Excluded: 'Bị gạt ra', Persecuted: 'Bị chèn ép',
  // Surprise
  Startled: 'Giật mình', Shocked: 'Sốc', Dismayed: 'Hoang mang',
  Confused: 'Bối rối', Disillusioned: 'Vỡ mộng', Perplexed: 'Khó hiểu',
  Amazed: 'Kinh ngạc', Astonished: 'Sững sờ', Awe: 'Thán phục',
  Energetic: 'Tràn năng lượng',
  // Disgust
  Disapproving: 'Không đồng tình', Judgmental: 'Phán xét', Embarrassed: 'Ngượng',
  Disappointed: 'Hụt hẫng', Appalled: 'Ghê sợ', Revolted: 'Ghê tởm',
  Awful: 'Tệ hại', Nauseated: 'Buồn nôn', Detestable: 'Đáng ghét',
  Repelled: 'Muốn tránh xa', Horrified: 'Khiếp sợ', Hesitant: 'Ngần ngại',
};

export const isCoreEmotion = (value: string): value is CoreEmotion => Object.hasOwn(EMOTION_META, value);

export const coreLabel = (value: string) => (isCoreEmotion(value) ? EMOTION_META[value].label : value);
export const wordLabel = (value: string) => Object.hasOwn(WORD_VI, value) ? WORD_VI[value] : value;
export const metaFor = (value: string): EmotionMeta => (isCoreEmotion(value) ? EMOTION_META[value] : EMOTION_META.Joy);

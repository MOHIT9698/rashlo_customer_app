// Illustrated category tiles bundled with the app (artwork: Noto Color Emoji, SIL OFL 1.1).
// Keyed by category id from Rashancategories.ts; a category without an entry falls back to its emoji.
import { ImageSourcePropType } from 'react-native';

export const categoryImages: Record<string, ImageSourcePropType> = {
  'atta': require('@/assets/images/categories/atta.png'),
  'rice': require('@/assets/images/categories/rice.png'),
  'dal': require('@/assets/images/categories/dal.png'),
  'oil': require('@/assets/images/categories/oil.png'),
  'spices': require('@/assets/images/categories/spices.png'),
  'salt': require('@/assets/images/categories/salt.png'),
  'sugar': require('@/assets/images/categories/sugar.png'),
  'fruits-vegetables': require('@/assets/images/categories/fruits-vegetables.png'),
  'tea-coffee': require('@/assets/images/categories/tea-coffee.png'),
  'milk-dairy': require('@/assets/images/categories/milk-dairy.png'),
  'bread': require('@/assets/images/categories/bread.png'),
  'breakfast': require('@/assets/images/categories/breakfast.png'),
  'biscuits-cookies': require('@/assets/images/categories/biscuits-cookies.png'),
  'snacks': require('@/assets/images/categories/snacks.png'),
  'dry-fruits': require('@/assets/images/categories/dry-fruits.png'),
  'sauces-spreads': require('@/assets/images/categories/sauces-spreads.png'),
  'pickles-papad': require('@/assets/images/categories/pickles-papad.png'),
  'beverages': require('@/assets/images/categories/beverages.png'),
  'instant-food': require('@/assets/images/categories/instant-food.png'),
  'frozen': require('@/assets/images/categories/frozen.png'),
  'chocolates-sweets': require('@/assets/images/categories/chocolates-sweets.png'),
  'household': require('@/assets/images/categories/household.png'),
  'personal-care': require('@/assets/images/categories/personal-care.png'),
  'pooja': require('@/assets/images/categories/pooja.png'),
  'home-utility': require('@/assets/images/categories/home-utility.png'),
  'baby-care': require('@/assets/images/categories/baby-care.png'),
  'health-wellness': require('@/assets/images/categories/health-wellness.png'),
  'pet-care': require('@/assets/images/categories/pet-care.png'),
};

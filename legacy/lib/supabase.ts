import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

export const supabase = createClient(url, key, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

export const imageUrl = (listNo: number) =>
  `${url}/storage/v1/object/public/product-images/${listNo}.jpg`;

export type Product = {
  id: number;
  list_no: number;
  brand: string;
  name: string;
  category: string | null;
  image_url: string | null;
  ref_price: number | null;
  list_price: number | null;
  open_price: number | null;
};

export type Ingredient = { ingredient: string; amount: number; unit: string; needs_review: boolean };

export type Overlap = {
  ingredient: string;
  unit: string;
  total: number;
  daily_upper: number | null;
  product_count: number;
  over_limit: boolean;
};

export const PRODUCT_FIELDS = 'id,list_no,brand,name,category,image_url,ref_price,list_price,open_price';

export const COUPON = 10000;

/** 시중가(원가) · 오픈 예정가(할인가) · 할인율 · 쿠폰 적용 시 최대 할인가 */
export function priceInfo(p: Product) {
  const list = p.list_price ?? p.ref_price ?? null;
  const sale = p.open_price ?? list;
  const pct = list && sale && list > sale ? Math.round((1 - sale / list) * 100) : 0;
  const best = sale != null ? Math.max(sale - COUPON, 0) : null;
  return { list, sale, pct, best };
}

/** 화면에 보여 줄 가격: 오픈 예정가가 있으면 그것, 없으면 참고가 */
export const priceOf = (p: Product) => p.open_price ?? p.ref_price ?? null;
export const won = (n: number | null | undefined) => (n == null ? '가격 준비 중' : `${n.toLocaleString('ko-KR')}원`);

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from './supabase';

export type CartItem = { product: Product; qty: number };

type CartState = {
  items: CartItem[];
  add: (p: Product) => void;
  remove: (id: number) => void;
  setQty: (id: number, qty: number) => void;
  clear: () => void;
  /** 겹침 카드에서 '괜찮아요'를 눌렀는지 (주문하기 활성 조건) */
  overlapAck: boolean;
  setOverlapAck: (v: boolean) => void;
};

const Ctx = createContext<CartState | null>(null);
const KEY = 'kyk_cart';

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [overlapAck, setOverlapAck] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((s) => s && setItems(JSON.parse(s)));
  }, []);
  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const value = useMemo<CartState>(
    () => ({
      items,
      overlapAck,
      setOverlapAck,
      add: (p) => {
        setOverlapAck(false); // 담은 게 바뀌면 겹침 다시 확인
        setItems((xs) => (xs.some((x) => x.product.id === p.id) ? xs : [...xs, { product: p, qty: 1 }]));
      },
      remove: (id) => {
        setOverlapAck(false);
        setItems((xs) => xs.filter((x) => x.product.id !== id));
      },
      setQty: (id, qty) => setItems((xs) => xs.map((x) => (x.product.id === id ? { ...x, qty: Math.max(1, qty) } : x))),
      clear: () => setItems([]),
    }),
    [items, overlapAck],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error('CartProvider 밖에서 useCart 사용');
  return v;
}

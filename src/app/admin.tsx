import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Btn } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { C, T } from '@/lib/theme';

type Conv = { id: number; status: string; cart_snapshot: { id: number; name: string; brand: string }[]; overlap_result: { ingredient: string }[]; created_at: string };

// 약사(엄마) 콘솔: 대기 중인 대화에 답변 + 추천 조합 보내기. profiles.role = 'pharmacist' 만 접근(RLS)
export default function Admin() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [sel, setSel] = useState<Conv | null>(null);
  const [reply, setReply] = useState('');
  const [keep, setKeep] = useState<number[]>([]);
  const [discount, setDiscount] = useState('2500');

  const load = useCallback(() => {
    supabase.from('conversations').select('*').in('status', ['waiting', 'answered']).order('id', { ascending: false }).then(({ data }) => setConvs((data as Conv[]) ?? []));
  }, []);
  useEffect(load, [load]);

  const submit = async () => {
    if (!sel) return;
    const names = sel.cart_snapshot.filter((x) => keep.includes(x.id)).map((x) => x.name);
    const rows = [{ conversation_id: sel.id, sender: 'pharmacist', type: 'text', body: { text: reply } }];
    if (keep.length) rows.push({ conversation_id: sel.id, sender: 'pharmacist', type: 'recommendation', body: { product_ids: keep, names, discount: Number(discount) || 0 } as never });
    await supabase.from('messages').insert(rows);
    await supabase.from('conversations').update({ status: 'answered' }).eq('id', sel.id);
    if (keep.length) await supabase.from('recommendations').upsert({ conversation_id: sel.id, product_ids: keep, discount: Number(discount) || 0, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
    setSel(null); setReply(''); setKeep([]); load();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      {!sel && convs.map((c) => (
        <Pressable key={c.id} style={s.card} onPress={() => { setSel(c); setKeep(c.cart_snapshot.map((x) => x.id)); }}>
          <Text style={T.h2}>#{c.id} · {c.status === 'waiting' ? '답변 대기' : '답변함'}</Text>
          <Text style={T.small}>{c.cart_snapshot.map((x) => x.name).join(', ')}</Text>
          <Text style={[T.small, { color: C.red }]}>겹침: {c.overlap_result.map((o) => o.ingredient).join('·') || '없음'}</Text>
        </Pressable>
      ))}
      {!convs.length && !sel && <Text style={T.small}>답변할 대화가 없어요.</Text>}
      {sel && (
        <View style={{ gap: 12 }}>
          <Text style={T.h2}>#{sel.id} 답변하기</Text>
          <Text style={T.small}>남길 제품을 고르세요 (빠진 제품은 손님 장바구니에서 빠져요)</Text>
          {sel.cart_snapshot.map((x) => {
            const on = keep.includes(x.id);
            return (
              <Pressable key={x.id} style={[s.card, on && { borderColor: C.green }]} onPress={() => setKeep(on ? keep.filter((k) => k !== x.id) : [...keep, x.id])}>
                <Text style={T.body}>{on ? '✓ ' : '✕ '}{x.brand} {x.name}</Text>
              </Pressable>
            );
          })}
          <TextInput value={reply} onChangeText={setReply} multiline placeholder="답변 (예: 혈압약과 같이 드셔도 괜찮아요...)" style={[s.input, { minHeight: 100 }]} />
          <TextInput value={discount} onChangeText={setDiscount} keyboardType="number-pad" placeholder="10분 할인 금액" style={s.input} />
          <Btn label="손님에게 보내기" disabled={!reply.trim()} onPress={submit} />
          <Btn label="목록으로" kind="ghost" onPress={() => setSel(null)} />
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, gap: 4 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 14, fontSize: 16, textAlignVertical: 'top' },
});

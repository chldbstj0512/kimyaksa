import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { Btn } from '@/components/ui';
import { useSession } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { supabase, won, type Overlap } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

type Msg = { id: number; sender: 'user' | 'agent' | 'pharmacist'; type: 'text' | 'steps' | 'question' | 'recommendation'; body: any; created_at: string };

const QUESTIONS = [
  { key: 'meds', q: '1. 지금 드시는 약이 있나요?', options: ['없어요', '있어요'] },
  { key: 'for_whom', q: '2. 누가 드시나요?', options: ['본인', '가족 (부모님 등)'] },
];

export default function Chat() {
  const { session, ready } = useSession();
  const cart = useCart();
  const [convId, setConvId] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (ready && !session) router.replace({ pathname: '/login', params: { next: '/chat' } });
  }, [ready, session]);

  const send = useCallback(
    async (rows: Omit<Msg, 'id' | 'created_at'>[]) => {
      if (!convId) return;
      await supabase.from('messages').insert(rows.map((r) => ({ ...r, conversation_id: convId })));
    },
    [convId],
  );

  // 대화방 열기: 진행 중인 대화가 있으면 이어서, 없으면 장바구니로 새로 시작
  useEffect(() => {
    if (!session) return;
    (async () => {
      const uid = session.user.id;
      const { data: open } = await supabase.from('conversations').select('id').eq('user_id', uid).neq('status', 'closed').order('id', { ascending: false }).limit(1);
      if (open?.length) return setConvId(open[0].id);
      const ids = cart.items.map((x) => x.product.id);
      const { data: ov } = ids.length > 1 ? await supabase.rpc('check_overlap', { p_ids: ids }) : { data: [] };
      const overlaps = (ov as Overlap[]) ?? [];
      const snapshot = cart.items.map((x) => ({ id: x.product.id, name: x.product.name, brand: x.product.brand, qty: x.qty }));
      const { data: conv } = await supabase.from('conversations').insert({ user_id: uid, cart_snapshot: snapshot, overlap_result: overlaps }).select('id').single();
      if (!conv) return;
      const names = snapshot.map((x) => `「${x.name}」`).join('와 ');
      const ing = overlaps.map((o) => o.ingredient).join('·') || '겹치는 성분';
      await supabase.from('messages').insert([
        { conversation_id: conv.id, sender: 'user', type: 'text', body: { text: '주문한 영양제, 같이 먹어도 괜찮은지 약사님께 물어볼게요' } },
        { conversation_id: conv.id, sender: 'agent', type: 'steps', body: { title: '3단계 완료', items: [[`장바구니 ${snapshot.length}개 성분 불러오기`, true], ['식약처 신고 성분 기준 겹침 계산', true], [`${ing} 중복 발견`, true]] } },
        { conversation_id: conv.id, sender: 'agent', type: 'text', body: { text: `${names}에 ${ing}이(가) 같이 들어 있어요. 약사님께 보내기 전에 두 가지만 알려 주세요.` } },
        { conversation_id: conv.id, sender: 'agent', type: 'question', body: QUESTIONS[0] },
      ]);
      track('chat_start', { conversation_id: conv.id });
      setConvId(conv.id);
    })();
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // 메시지 불러오기 + 실시간 (약사 답변)
  useEffect(() => {
    if (!convId) return;
    const load = () => supabase.from('messages').select('*').eq('conversation_id', convId).order('id').then(({ data }) => setMsgs((data as Msg[]) ?? []));
    load();
    const ch = supabase
      .channel(`conv-${convId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${convId}` }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [convId]);

  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs.length]);

  const answered = (key: string) => msgs.some((m) => m.sender === 'user' && m.body?.answerTo === key);

  const answer = async (key: string, option: string) => {
    if (answered(key)) return;
    const idx = QUESTIONS.findIndex((q) => q.key === key);
    const rows: Omit<Msg, 'id' | 'created_at'>[] = [{ sender: 'user', type: 'text', body: { text: option, answerTo: key } }];
    const nextQ = QUESTIONS[idx + 1];
    if (nextQ) rows.push({ sender: 'agent', type: 'question', body: nextQ });
    else {
      const meds = msgs.find((m) => m.body?.answerTo === 'meds')?.body.text ?? '';
      await supabase.from('health_profiles').upsert({ user_id: session!.user.id, meds, for_whom: option, consent: true });
      rows.push({ sender: 'agent', type: 'steps', body: { title: '약사님께 전달 완료', items: [['문진 2개 항목 정리', true], ['약사 답변 대기 · 평균 1시간 이내', false]] } });
      track('chat_sent_to_pharmacist', { conversation_id: convId });
    }
    await send(rows);
  };

  const applyRecommendation = (body: any) => {
    const keep = new Set<number>(body.product_ids ?? []);
    cart.items.filter((x) => !keep.has(x.product.id)).forEach((x) => cart.remove(x.product.id));
    setTimeout(() => cart.setOverlapAck(true), 0);
    track('recommendation_accept', { conversation_id: convId });
    router.push('/order');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 18 }}>
        {msgs.map((m) => {
          if (m.sender === 'user')
            return (
              <View key={m.id} style={s.userRow}>
                <View style={s.userBubble}><Text style={T.body}>{m.body.text}</Text></View>
              </View>
            );
          const pharm = m.sender === 'pharmacist';
          return (
            <View key={m.id} style={s.agentRow}>
              <View style={[s.avatar, { backgroundColor: pharm ? C.greenDark : C.green }]}><Text style={s.avatarText}>김</Text></View>
              <View style={{ flex: 1, gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Text style={[T.small, { fontWeight: '700', color: C.ink }]}>김약사</Text>
                  {pharm && <Text style={s.badge}>약사</Text>}
                </View>
                {m.type === 'steps' && (
                  <View style={s.steps}>
                    <Text style={[T.small, { fontWeight: '700' }]}>{m.body.title}</Text>
                    {m.body.items.map(([t, done]: [string, boolean]) => (
                      <View key={t} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <View style={[s.check, done ? { backgroundColor: C.green } : { borderWidth: 1.5, borderColor: C.green, borderStyle: 'dashed' }]}>
                          {done && <Text style={{ color: C.white, fontSize: 10, fontWeight: '700' }}>✓</Text>}
                        </View>
                        <Text style={[T.small, !done && { color: C.greenDark }]}>{t}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {m.type === 'text' && <Text style={T.body}>{m.body.text}</Text>}
                {m.type === 'question' && (
                  <View style={{ gap: 10 }}>
                    <Text style={[T.body, { fontWeight: '700' }]}>{m.body.q}</Text>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      {m.body.options.map((o: string) => {
                        const chosen = msgs.find((x) => x.body?.answerTo === m.body.key)?.body.text === o;
                        return (
                          <Pressable key={o} onPress={() => answer(m.body.key, o)} style={[s.chip, chosen && { backgroundColor: C.ink, borderColor: C.ink }]}>
                            <Text style={{ fontSize: 14, fontWeight: '600', color: chosen ? C.white : '#333' }}>{o}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
                {m.type === 'recommendation' && (
                  <View style={{ gap: 10 }}>
                    <View style={s.reco}>
                      <Text style={[T.caption, { color: C.greenDark, fontWeight: '700' }]}>추천 조합 · {m.body.names?.length ?? 0}개</Text>
                      {(m.body.names ?? []).map((n: string) => <Text key={n} style={T.body}>{n}</Text>)}
                      {!!m.body.price && <Text style={[T.h2]}>{won(m.body.price)}</Text>}
                      {!!m.body.discount && <Text style={{ color: C.red, fontSize: 13, fontWeight: '700' }}>10분 안에 주문하면 {won(m.body.discount)} 할인</Text>}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Btn label="이대로 주문할게요" style={{ flex: 1 }} onPress={() => applyRecommendation(m.body)} />
                      <Btn label="더 물어볼래요" kind="ghost" style={{ flex: 1 }} onPress={() => setText('')} />
                    </View>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={s.inputBar}>
        <TextInput value={text} onChangeText={setText} placeholder="약사님께 더 물어보기" placeholderTextColor={C.muted} style={s.input} accessibilityLabel="메시지" />
        <Btn label="보내기" style={{ minHeight: 44 }} disabled={!text.trim()} onPress={async () => { await send([{ sender: 'user', type: 'text', body: { text } }]); setText(''); }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  userRow: { alignItems: 'flex-end' },
  userBubble: { backgroundColor: '#f2f4f3', borderRadius: 20, paddingVertical: 11, paddingHorizontal: 16, maxWidth: '85%' },
  agentRow: { flexDirection: 'row', gap: 10 },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.white, fontSize: 13, fontWeight: '700' },
  badge: { backgroundColor: C.greenLight, color: C.greenDark, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  steps: { backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#e7ebe9', borderRadius: 12, padding: 14, gap: 10 },
  check: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#d9dedb', backgroundColor: C.white },
  reco: { borderWidth: 1, borderColor: '#e7ebe9', borderRadius: 14, padding: 16, gap: 4 },
  inputBar: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: C.line, alignItems: 'center' },
  input: { flex: 1, backgroundColor: C.bg, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: C.ink },
});

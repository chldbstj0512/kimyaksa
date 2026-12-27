import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { ensureSession, useSession } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { supabase, won } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

type Card = { id: number; brand: string; name: string; open_price: number | null };
type Msg = { id: number; sender: 'user' | 'agent' | 'pharmacist'; type: 'text' | 'steps' | 'question'; body: any; created_at?: string };

const QUESTIONS = [
  { key: 'meds', q: '1. 지금 드시는 약이 있나요?', options: ['없어요', '있어요'] },
  { key: 'for_whom', q: '2. 누가 드시나요?', options: ['본인', '가족 (부모님 등)'] },
];
const SUGGEST = ['내 장바구니에 겹치는 성분 있어?', '눈 건강에 좋은 영양제 추천해줘', '비타민D는 하루에 얼마나 먹어야 해?', '멀티비타민이랑 오메가3 같이 먹어도 돼?'];
const LIMIT_MSG = '오늘 질문 3번을 모두 쓰셨어요. 내일 다시 물어보실 수 있어요.';
const API = Platform.OS === 'web' ? '/api/chat' : 'https://kimyaksa.vercel.app/api/chat';

export function ChatScreen({ fromCart = false, bottomInset = 0 }: { fromCart?: boolean; bottomInset?: number }) {
  const { session, ready } = useSession();
  const cart = useCart();
  const [convId, setConvId] = useState<number | null>(null);
  const [status, setStatus] = useState<string>('ai');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const started = useRef(false);

  useEffect(() => {
    if (ready && !session) ensureSession().catch(() => setError('연결하지 못했어요. 새로고침 후 다시 시도해 주세요.'));
  }, [ready, session]);

  // 진행 중인 대화가 있으면 이어서 연다
  useEffect(() => {
    if (!session) return;
    supabase.from('conversations').select('id,status').eq('user_id', session.user.id).neq('status', 'closed').order('id', { ascending: false }).limit(1)
      .then(({ data }) => {
        if (data?.length) {
          setConvId(data[0].id);
          setStatus(data[0].status);
        }
      });
  }, [session]);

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
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
  }, [msgs.length, thinking]);

  const openConv = useCallback(async () => {
    if (convId) return convId;
    const snapshot = cart.items.map((x) => ({ id: x.product.id, name: x.product.name, brand: x.product.brand, qty: x.qty }));
    const { data } = await supabase.from('conversations').insert({ user_id: session!.user.id, cart_snapshot: snapshot, overlap_result: [], status: 'ai' }).select('id').single();
    if (data) {
      setConvId(data.id);
      track('chat_start', { conversation_id: data.id, fromCart });
    }
    return data?.id ?? null;
  }, [convId, cart.items, session, fromCart]);

  const insert = async (cid: number, rows: Omit<Msg, 'id'>[]) => {
    const { data } = await supabase.from('messages').insert(rows.map((r) => ({ ...r, conversation_id: cid }))).select('*');
    if (data) setMsgs((m) => [...m.filter((x) => !data.some((d) => d.id === x.id)), ...(data as Msg[])]);
  };

  const ask = useCallback(
    async (q: string) => {
      if (!session || !q.trim() || thinking) return;
      setError('');
      setText('');
      const withPharmacist = status === 'waiting' || status === 'answered';
      if (!withPharmacist && remaining === 0) {
        setError(LIMIT_MSG);
        return;
      }
      const cid = await openConv();
      if (!cid) {
        setText(q);
        setError('대화를 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
        track('ai_error', { reason: 'conversation' });
        return;
      }
      await insert(cid, [{ sender: 'user', type: 'text', body: { text: q } }]);
      if (withPharmacist) return; // 약사 상담 중에는 약사가 답한다
      setThinking(true);
      track('ai_ask', { conversation_id: cid });
      try {
        const history = [...msgs, { sender: 'user', type: 'text', body: { text: q } } as Msg]
          .filter((m) => m.type === 'text')
          .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.body.text as string }));
        const res = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ messages: history, context: { cart: cart.items.map((x) => ({ id: x.product.id, name: x.product.name })) } }),
        });
        const out = await res.json();
        if (typeof out.remaining === 'number') setRemaining(out.remaining);
        if (res.status === 429) {
          setError(out.error === 'busy' ? '오늘은 질문이 많아 잠시 쉬어가요. 내일 다시 찾아 주세요.' : LIMIT_MSG);
          track('ai_limit', { reason: out.error });
          return;
        }
        if (!res.ok || !out.text) throw new Error(out.error ?? 'fail');
        await insert(cid, [{ sender: 'agent', type: 'text', body: { text: out.text, products: out.products ?? [] } }]);
        track('ai_answer', { conversation_id: cid, remaining: out.remaining });
      } catch (e) {
        track('ai_error', { reason: String((e as Error)?.message ?? e).slice(0, 80) });
        setError('답변을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      } finally {
        setThinking(false);
      }
    },
    [session, thinking, openConv, status, msgs, cart.items, remaining],
  );

  // 장바구니의 '겹치는 영양제 제외하기'로 들어오면 바로 물어본다
  useEffect(() => {
    if (!fromCart || !session || started.current || cart.items.length < 2) return;
    started.current = true;
    ask('장바구니에서 겹치는 성분을 확인하고, 뭘 빼면 좋을지 알려줘');
  }, [fromCart, session, cart.items.length, ask]);

  const answered = (key: string) => msgs.some((m) => m.sender === 'user' && m.body?.answerTo === key);



  const answer = async (key: string, option: string) => {
    if (!convId || answered(key)) return;
    const idx = QUESTIONS.findIndex((q) => q.key === key);
    const rows: Omit<Msg, 'id'>[] = [{ sender: 'user', type: 'text', body: { text: option, answerTo: key } }];
    const nextQ = QUESTIONS[idx + 1];
    if (nextQ) rows.push({ sender: 'agent', type: 'question', body: nextQ });
    else {
      const meds = msgs.find((m) => m.body?.answerTo === 'meds')?.body.text ?? '';
      await supabase.from('health_profiles').upsert({ user_id: session!.user.id, meds, for_whom: option, consent: true });
      await supabase.from('conversations').update({ status: 'waiting' }).eq('id', convId);
      setStatus('waiting');
      rows.push({ sender: 'agent', type: 'steps', body: { title: '약사님께 전달 완료', items: [['대화 내용과 문진 2개 정리', true], ['약사 답변 대기 · 평균 1시간 이내', false]] } });
      track('chat_sent_to_pharmacist', { conversation_id: convId });
    }
    await insert(convId, rows);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 18, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {!msgs.length && !thinking && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 16, paddingVertical: 24 }}>
            <View style={[s.avatar, { width: 48, height: 48, borderRadius: 24 }]}><Text style={[s.avatarText, { fontSize: 20 }]}>김</Text></View>
            <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink, lineHeight: 33 }}>영양제, 무엇이든{'\n'}물어보세요</Text>
            <Text style={T.small}>식약처 신고 성분 DB를 보고 답해요. 약을 드시거나 질환이 있다면 의사·약사와 꼭 상의하세요. 하루 3번까지 물어볼 수 있어요.</Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              {SUGGEST.map((q) => (
                <Pressable key={q} onPress={() => ask(q)} style={s.suggest} accessibilityRole="button">
                  <Text style={{ fontSize: 15, color: C.ink }}>{q}</Text>
                  <Ionicons name="arrow-up" size={16} color={C.muted} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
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
              <View style={[s.avatar, pharm && { backgroundColor: C.greenDark }]}><Text style={s.avatarText}>김</Text></View>
              <View style={{ flex: 1, gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Text style={[T.small, { fontWeight: '700', color: C.ink }]}>{pharm ? '김약사' : '김약사 AI'}</Text>
                  <Text style={[s.badge, !pharm && { backgroundColor: C.bg, color: C.muted }]}>{pharm ? '약사' : 'AI'}</Text>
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
                {m.type === 'text' && (m.body.products as Card[] | undefined)?.map((p) => (
                  <Pressable key={p.id} onPress={() => router.push(`/product/${p.id}`)} style={s.card} accessibilityRole="button">
                    <View style={{ flex: 1 }}>
                      <Text style={T.caption}>{p.brand}</Text>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }} numberOfLines={1}>{p.name}</Text>
                    </View>
                    {!!p.open_price && <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{won(p.open_price)}</Text>}
                    <Ionicons name="chevron-forward" size={16} color={C.muted} />
                  </Pressable>
                ))}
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
              </View>
            </View>
          );
        })}
        {thinking && (
          <View style={s.agentRow}>
            <View style={s.avatar}><Text style={s.avatarText}>김</Text></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color={C.green} />
              <Text style={T.small}>성분 DB를 확인하고 있어요…</Text>
            </View>
          </View>
        )}
        {!!error && <Text style={{ color: C.red, fontSize: 13 }}>{error}</Text>}
        {msgs.length > 0 && !thinking && (
          <Text style={[T.caption, { textAlign: 'center' }]}>AI 답변은 참고용이에요. 약을 드시거나 질환이 있다면 의사·약사와 상의하세요.</Text>
        )}
      </ScrollView>
      <View style={[s.inputWrap, { paddingBottom: 12 + bottomInset }]}>
        {remaining !== null && <Text style={[T.caption, { textAlign: 'center' }]}>오늘 남은 질문 {remaining}번</Text>}
        <View style={s.inputBar}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => ask(text)}
            placeholder="영양제에 대해 물어보세요"
            placeholderTextColor={C.muted}
            style={s.input}
            accessibilityLabel="메시지"
            returnKeyType="send"
          />
          <Pressable onPress={() => ask(text)} disabled={!text.trim() || thinking} style={[s.send, (!text.trim() || thinking) && { backgroundColor: '#cfd6d2' }]} accessibilityLabel="보내기">
            <Ionicons name="arrow-up" size={20} color={C.white} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  userRow: { alignItems: 'flex-end' },
  userBubble: { backgroundColor: '#f2f4f3', borderRadius: 20, paddingVertical: 11, paddingHorizontal: 16, maxWidth: '85%' },
  agentRow: { flexDirection: 'row', gap: 10 },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green },
  avatarText: { color: C.white, fontSize: 13, fontWeight: '700' },
  badge: { backgroundColor: C.greenLight, color: C.greenDark, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  steps: { backgroundColor: '#f8faf9', borderWidth: 1, borderColor: '#e7ebe9', borderRadius: 12, padding: 14, gap: 10 },
  check: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#d9dedb', backgroundColor: C.white },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#e7ebe9', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  suggest: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e7ebe9', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  inputWrap: { paddingHorizontal: 12, paddingTop: 8, gap: 8, backgroundColor: C.white },
  handoff: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.greenLight, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  inputBar: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.bg, borderRadius: 26, paddingLeft: 16, paddingRight: 6, paddingVertical: 6 },
  input: { flex: 1, paddingVertical: 8, fontSize: 15, color: C.ink },
  send: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
});

// 김약사 AI 상담: Vercel Function + AI Gateway (OIDC 인증, 키 없음)
import { generateText, isStepCount, tool } from 'ai';
import { z } from 'zod';

const SB = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;
const H = { apikey: KEY, 'Content-Type': 'application/json' };
const FIELDS = 'id,brand,name,category,ref_price,open_price';

const get = async (path) => (await fetch(`${SB}/rest/v1/${path}`, { headers: H })).json();
const rpc = async (fn, body) => (await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) })).json();

const INSTRUCTIONS = `너는 '김약사'의 AI 상담 도우미야. 김약사는 영양제 성분을 분석하고 겹침을 확인해 주는 정보 서비스야. 약사가 답하는 서비스가 아니니 약사인 척하지 마.
규칙:
- 한국어 존댓말, 짧고 쉽게 (3~6문장). 마크다운 표·제목은 쓰지 말고 필요하면 "• " 목록만.
- 제품·성분·함량은 반드시 도구로 조회한 김약사 DB 내용만 말해. 모르면 모른다고 해.
- 기능성은 식약처 인정 표현 범위로만 ("~에 필요", "~에 도움을 줄 수 있음"). 질병 치료·예방, 효과 보장, "미백" 같은 과장 표현 금지.
- 진단하지 말고, 섭취량은 제품 표시 1일 섭취량 기준으로만 안내해.
- 복용 중인 약, 질환, 임신·수유, 어린이, 수술 예정이 언급되면 직접 판단하지 말고 의사·약사와 상담하라고 권해.
- 제품을 추천할 땐 search_products 결과에서 고르고, 이름을 정확히 적어. 가격은 오픈 예정가(open_price)로만 말해.
- 장바구니 겹침 질문이면 check_overlap 으로 확인하고, 겹치는 성분과 상한 초과 여부를 알려 줘.`;

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  const msgs = (body.messages ?? []).slice(-12)
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
  if (!msgs.length || msgs.at(-1).role !== 'user') return Response.json({ error: 'no message' }, { status: 400 });
  const cart = (body.context?.cart ?? []).slice(0, 10);

  const seen = new Map();
  const remember = (rows) => { if (Array.isArray(rows)) rows.forEach((p) => p?.id && seen.set(p.id, p)); return rows; };

  const tools = {
    search_products: tool({
      description: '김약사 DB에서 제품을 이름·브랜드·카테고리 키워드로 찾는다 (최대 8개)',
      inputSchema: z.object({ keyword: z.string().describe('예: 루테인, 센트룸, 오메가3, 멀티비타민') }),
      execute: async ({ keyword }) => {
        const q = encodeURIComponent(`*${keyword.replace(/[*,()]/g, ' ').trim()}*`);
        return remember(await get(`products?select=${FIELDS}&or=(name.ilike.${q},brand.ilike.${q},category.ilike.${q})&limit=8`));
      },
    }),
    search_by_ingredient: tool({
      description: '특정 성분이 들어 있는 제품을 찾는다 (최대 8개)',
      inputSchema: z.object({ ingredient: z.string().describe('성분명. 예: 루테인, 비타민D, 프로바이오틱스, EPA+DHA') }),
      execute: async ({ ingredient }) => {
        const rows = await get(`product_ingredients?select=amount,unit,products(${FIELDS})&ingredient=ilike.*${encodeURIComponent(ingredient)}*&limit=8`);
        return Array.isArray(rows) ? rows.map((r) => remember([{ ...r.products, amount: r.amount, unit: r.unit }])[0]) : rows;
      },
    }),
    get_ingredients: tool({
      description: '제품 id 의 성분·1일 함량·하루 기준치·상한을 가져온다',
      inputSchema: z.object({ product_id: z.number() }),
      execute: async ({ product_id }) => rpc('product_ingredient_ref', { p_id: product_id }),
    }),
    check_overlap: tool({
      description: '여러 제품 id 사이에 겹치는 성분과 합계·상한 초과 여부를 확인한다',
      inputSchema: z.object({ product_ids: z.array(z.number()).min(2) }),
      execute: async ({ product_ids }) => rpc('check_overlap', { p_ids: product_ids }),
    }),
  };

  const context = cart.length
    ? `\n\n[고객 장바구니] ${cart.map((c) => `${c.name}(id ${c.id})`).join(', ')}`
    : '\n\n[고객 장바구니] 비어 있음';
  const viewing = body.context?.product ? `\n[보고 있던 제품] ${body.context.product.name}(id ${body.context.product.id})` : '';

  try {
    const result = await generateText({
      model: 'anthropic/claude-haiku-5.5',
      instructions: INSTRUCTIONS + context + viewing,
      messages: msgs,
      tools,
      stopWhen: isStepCount(5),
      maxOutputTokens: 700,
    });
    const text = result.text.trim();
    // 답변에 이름이 나온 제품만 카드로 붙인다
    const products = [...seen.values()].filter((p) => p.name && text.includes(p.name)).slice(0, 4)
      .map((p) => ({ id: p.id, brand: p.brand, name: p.name, open_price: p.open_price }));
    return Response.json({ text, products });
  } catch (e) {
    console.error('chat error', e?.message ?? e);
    return Response.json({ error: 'ai_failed', detail: String(e?.message ?? e).slice(0, 300) }, { status: 502 });
  }
}

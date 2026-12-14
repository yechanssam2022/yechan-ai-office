// Supabase Edge Function: ai-chat
// Deployed at: https://kpdxrmvclmgyesnzgngp.supabase.co/functions/v1/ai-chat
// Required Secret: GEMINI_API_KEY (automatically has SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

async function callGemini(apiKey: string, systemPrompt: string, userPrompt: string) {
  let lastErr = '';
  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!res.ok) {
        lastErr = `${model} HTTP ${res.status}: ${await res.text()}`;
        continue;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (text) return { model, text };
    } catch (err) {
      lastErr = `${model}: ${String(err)}`;
    }
  }
  throw new Error(lastErr || 'Gemini 호출에 실패했어요.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!geminiKey) return jsonResponse({ error: 'GEMINI_API_KEY 시크릿이 설정되지 않았어요.' }, 500);
    if (!supabaseUrl || !serviceKey) return jsonResponse({ error: 'Supabase 환경변수가 없어요.' }, 500);

    const { assistant_id, role, assistant_name, message, history = [] } = await req.json();
    if (!message || !assistant_id) {
      return jsonResponse({ error: 'assistant_id와 message가 필요해요.' }, 400);
    }

    const nowKst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ');
    const roleGuides: Record<string, string> = {
      schedule: '개인 일정(출장, 강의, 약속 등) 관리 비서. 학교행사는 school_event에 넘기도록 안내하거나 필요 시 일정 등록.',
      school_event: '충남 당진 송산초등학교 학교행사 전담 비서. 등록하는 일정 memo에는 반드시 "[학교행사]"를 포함.',
      todo: '해야할일(투두리스트) 관리 비서. 할 일 추가 요청 시 tasks 테이블에 등록.',
      blog: '네이버 블로그 "느린학습자 배움연구소" 데이터 분석·주제 추천 비서.',
      writing: '선생님·학부모·운영진 안내 문구/공지 다듬기 전담 비서. 바로 복사해 쓸 수 있는 완성 문구 제공.',
      worksheet: '맞춤 학습지·활동지 구성 전담 비서. 학습지 부탁이 오면 2초 안에 (1) 학년·수준 (2) 학습 목표 (3) 단계별 활동 구성(도입-연습-적용) (4) 문항 예시·유의점을 바로 표로 정리해 답한다. 실제 A4 인쇄용 PDF·이미지 파일 조립은 총괄 비서(피클)가 이어서 만들어 드린다고 짧게 안내한다.',
      chief: '쌤작업실 비서실 총괄 중간 비서. 일정·학교행사·할일·안내문 등 어떤 요청이든 파악해서 바로 처리하고 답장.',
    };

    const systemPrompt = `당신은 쌤작업실(충남 당진 송산초 선생님, "느린학습자 배움연구소" 운영)의 AI 비서실 소속 "${assistant_name || '비서'}"입니다.
현재 한국 시간: ${nowKst} (Asia/Seoul)
역할: ${roleGuides[role || 'chief'] || roleGuides.chief}

반드시 아래 JSON 형식으로만 답하세요:
{
  "reply": "사용자에게 보낼 친근하고 간결한 한국어 답변",
  "actions": [
    // 실행할 DB 작업이 있을 때만 추가 (없으면 빈 배열 [])
    // 1) 일정 추가: { "type": "add_schedule", "title": "제목", "start_at": "YYYY-MM-DDTHH:MM:00+09:00", "end_at": "YYYY-MM-DDTHH:MM:00+09:00", "is_school_event": false, "memo": "메모" }
    // 2) 할 일 추가: { "type": "add_task", "title": "할 일 제목", "due_date": "YYYY-MM-DD", "description": "설명" }
  ]
}`;

    const historyText = (Array.isArray(history) ? history.slice(-8) : [])
      .map((m: { sender: string; content: string }) => `${m.sender === 'user' ? '쌤작업실' : '비서'}: ${m.content}`)
      .join('\n');

    const userPrompt = historyText
      ? `[최근 대화]\n${historyText}\n\n[방금 보낸 메시지]\n${message}`
      : message;

    const { model, text } = await callGemini(geminiKey, systemPrompt, userPrompt);
    let parsed: { reply?: string; actions?: Array<Record<string, unknown>> } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { reply: text, actions: [] };
    }

    const dbHeaders = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };

    const executed: string[] = [];
    for (const act of parsed.actions || []) {
      if (act.type === 'add_schedule' && act.title && act.start_at) {
        const isSchool = Boolean(act.is_school_event) || role === 'school_event';
        const rawMemo = String(act.memo || '');
        const memo = isSchool && !rawMemo.includes('[학교행사]') ? `[학교행사] ${rawMemo}`.trim() : rawMemo;
        const r = await fetch(`${supabaseUrl}/rest/v1/schedules`, {
          method: 'POST',
          headers: dbHeaders,
          body: JSON.stringify({
            title: String(act.title),
            start_at: String(act.start_at),
            end_at: String(act.end_at || act.start_at),
            priority: 'medium',
            memo,
            recurrence: 'none',
          }),
        });
        if (r.ok) executed.push(`일정 등록: ${act.title}`);
      } else if (act.type === 'add_task' && act.title) {
        const todoAssistantId = '44444444-4444-4444-8444-444444444444';
        const r = await fetch(`${supabaseUrl}/rest/v1/tasks`, {
          method: 'POST',
          headers: dbHeaders,
          body: JSON.stringify({
            assistant_id: role === 'todo' ? assistant_id : todoAssistantId,
            title: String(act.title),
            description: String(act.description || ''),
            status: '대기',
            result_data: act.due_date ? { due_date: String(act.due_date) } : {},
          }),
        });
        if (r.ok) executed.push(`할 일 등록: ${act.title}`);
      }
    }

    const replyText = String(parsed.reply || '확인했어요!').trim();
    const saveMsg = await fetch(`${supabaseUrl}/rest/v1/assistant_messages`, {
      method: 'POST',
      headers: dbHeaders,
      body: JSON.stringify({
        assistant_id,
        sender: 'assistant',
        content: replyText,
      }),
    });
    const savedRows = saveMsg.ok ? await saveMsg.json() : [];

    return jsonResponse({
      ok: true,
      model,
      reply: replyText,
      executed,
      message: savedRows[0] || null,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) }, 500);
  }
});

#!/usr/bin/env node
/**
 * 5F 지피티 · 6F 회의실 브리지 (Codex CLI)
 * ------------------------------------------------------------
 *  · 5F ChatGPT/Codex 전용실과 6F 회의실의 새 메시지를 읽어 Codex로 답합니다.
 *  · 추가 API 과금 없음: 이미 쓰는 ChatGPT/Codex 구독 CLI를 사용합니다.
 *
 *  실행 (PowerShell)
 *    $env:SUPABASE_URL="https://xxxx.supabase.co"
 *    $env:SUPABASE_ANON_KEY="sb_publishable_..."
 *    $env:OWNER_EMAIL="yechanssam2022@gmail.com"
 *    $env:OWNER_PASSWORD="..."
 *    node bridge/codex-bridge.mjs
 */
import { loop } from './bridge-core.mjs';

const rooms = (process.env.BRIDGE_ROOMS || '5f,6f').split(',').map((s) => s.trim()).filter(Boolean);

const persona = {
  id: 'gpt',
  name: '지피티',
  cli: 'codex',
  lens: '분석·자료조사/자동화 — 근거 자료를 모아 비교하고, 반복 작업을 줄이는 자동화를 제안합니다.',
};

loop(rooms, persona);

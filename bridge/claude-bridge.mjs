#!/usr/bin/env node
/**
 * 4F 클로드 · 6F 회의실 브리지 (Claude Code CLI)
 * ------------------------------------------------------------
 *  · 4F 개발·분석실과 6F 회의실의 새 메시지를 읽어 Claude Code로 답합니다.
 *  · 추가 API 과금 없음: Claude Pro 구독의 `claude` CLI를 그대로 사용합니다.
 *
 *  실행 (PowerShell)
 *    $env:SUPABASE_URL="https://xxxx.supabase.co"
 *    $env:SUPABASE_ANON_KEY="sb_publishable_..."
 *    $env:OWNER_EMAIL="yechanssam2022@gmail.com"
 *    $env:OWNER_PASSWORD="..."
 *    node bridge/claude-bridge.mjs
 */
import { loop } from './bridge-core.mjs';

const rooms = (process.env.BRIDGE_ROOMS || '4f,6f').split(',').map((s) => s.trim()).filter(Boolean);

const persona = {
  id: 'claude',
  name: '클로드',
  cli: 'claude',
  lens: '논리·구조/개발 — 코드 구조, 테스트, 검증, 자동화. 감정적 위로보다 재현 가능한 절차를 우선합니다.',
};

loop(rooms, persona);

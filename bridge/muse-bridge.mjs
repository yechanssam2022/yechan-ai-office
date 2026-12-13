#!/usr/bin/env node
/**
 * 3F 느림표 · 6F 회의실 브리지 (인스타·스레드 전담)
 * ------------------------------------------------------------
 *  · 3F 느림표 집무실과 6F 회의실의 새 메시지를 읽어 느림표의 관점으로 답합니다.
 *  · 깃허브 `rooms/3f-muse/` 및 `meetings/` 폴더와 연동됩니다.
 *  · 정기 회의(07:00) 및 수시 호출 시 인스타·스레드 관점의 제안을 남깁니다.
 *
 *  실행 (PowerShell)
 *    $env:SUPABASE_URL="https://xxxx.supabase.co"
 *    $env:SUPABASE_ANON_KEY="sb_publishable_..."
 *    $env:OWNER_EMAIL="yechanssam2022@gmail.com"
 *    $env:OWNER_PASSWORD="..."
 *    node bridge/muse-bridge.mjs
 */
import { loop } from './bridge-core.mjs';

const rooms = (process.env.BRIDGE_ROOMS || '3f,6f').split(',').map((s) => s.trim()).filter(Boolean);

const persona = {
  id: 'muse',
  name: '느림표',
  cli: 'claude', // 기본 CLI 엔진으로 동작하거나 사용자 지정 CLI 연동
  lens: '인스타·스레드/SNS성장 — @setstudioo 피드·릴스 기획, 3초 훅, 학부모 공감 카피, 소통 전략. 외부 발행은 반드시 대표(예찬쌤) 사전 승인을 거칩니다.',
};

loop(rooms, persona);

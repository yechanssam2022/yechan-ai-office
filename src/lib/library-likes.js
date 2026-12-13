/**
 * 8F 스카이라운지 자료 '좋아요 ❤️'
 * ------------------------------------------------------------
 *  · 이 기기(localStorage)에 먼저 저장하고, 화면이 열릴 때 바로 반영합니다.
 *  · 자료 id 별 좋아요 수를 세어 3D 서가의 금빛 별 배지로 보여 줍니다.
 */

const LIKE_KEY = 'yechan-ai-office:library-likes';

function readAll() {
  try {
    const raw = localStorage.getItem(LIKE_KEY);
    const value = raw ? JSON.parse(raw) : {};
    return value && typeof value === 'object' ? value : {};
  } catch (err) {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(LIKE_KEY, JSON.stringify(map));
  } catch (err) {
    // 저장 공간이 없으면 이번 화면에서만 유지
  }
}

export function getLikeMap() {
  return readAll();
}

export function getLikes(id) {
  if (!id) return 0;
  const map = readAll();
  return Number(map[String(id)] || 0);
}

export function isLiked(id) {
  if (!id) return false;
  const map = readAll();
  return !!map['mine:' + String(id)];
}

/** 좋아요 추가/취소 (같은 기기에서 한 번 더 누르면 취소) */
export function toggleLike(id) {
  if (!id) return { ok: false, count: 0, liked: false };
  const key = String(id);
  const map = readAll();
  const likedKey = 'mine:' + key;
  const liked = !map[likedKey];
  const count = Math.max(0, Number(map[key] || 0) + (liked ? 1 : -1));
  map[key] = count;
  map[likedKey] = liked;
  writeAll(map);
  return { ok: true, count, liked };
}

export function likeMapForItems(items = []) {
  const map = readAll();
  const out = {};
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item || !item.id) return;
    const count = Number(map[String(item.id)] || 0);
    if (count > 0) out[String(item.id)] = count;
  });
  return out;
}

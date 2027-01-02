/**
 * 알림 설정 모달
 *  - iPhone(사파리) 홈 화면 추가 + 웹 푸시 권한 안내
 *  - 기기 구독 등록(push_subscriptions), 테스트 알림
 *  - 앱을 열어 둔 동안의 일정 알림 안내
 */
import { APP_CONFIG } from '../config.js';
import { uuid } from '../lib/store.js';
import { escapeHtml, openModal, toast, confirmModal } from '../lib/ui.js';

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function permissionLabel() {
  if (!('Notification' in window)) return '이 브라우저는 알림을 지원하지 않아요';
  if (Notification.permission === 'granted') return '허용됨';
  if (Notification.permission === 'denied') return '차단됨 (설정에서 변경 필요)';
  return '아직 허용하지 않음';
}

export function openNotificationModal(app) {
  const supported = 'Notification' in window;
  const hasSW = 'serviceWorker' in navigator;
  const hasPush = 'PushManager' in window;
  const vapid = String(APP_CONFIG.vapidPublicKey || '').trim();
  const subscriptions = app.state.push_subscriptions || [];

  const modal = openModal({
    title: '알림 설정',
    subtitle: '일정과 보고서를 놓치지 않도록 알려 드릴게요.',
    wide: true,
    content:
      '<div class="notify-status">' +
        '<div><span>알림 권한</span><strong>' + escapeHtml(permissionLabel()) + '</strong></div>' +
        '<div><span>홈 화면 앱</span><strong>' + (isStandalone() ? '설치됨' : '브라우저 탭') + '</strong></div>' +
        '<div><span>푸시 구독</span><strong>' + (hasPush ? (vapid ? '등록 가능' : '서버 키 필요') : '지원 안 함') + '</strong></div>' +
        '<div><span>이 기기</span><strong id="push-device-status">확인 중…</strong></div>' +
      '</div>' +
      '<div class="notice-card">' +
        '<strong>📱 아이폰에서 알림 받기 (iOS 16.4 이상)</strong>' +
        '<ol class="steps">' +
          '<li>사파리에서 이 페이지를 연 뒤 <b>공유 버튼</b>을 눌러요.</li>' +
          '<li><b>홈 화면에 추가</b>를 선택해 설치해요.</li>' +
          '<li>홈 화면의 비서실 아이콘으로 다시 열고, 이 화면에서 <b>알림 허용</b>을 눌러요.</li>' +
        '</ol>' +
        '<p>일반 사파리 탭에서는 웹 푸시를 받을 수 없어요. 홈 화면에 추가한 앱에서만 동작해요.</p>' +
      '</div>' +
      '<div class="notify-actions">' +
        '<button type="button" class="btn primary" id="request-permission"' + (supported && Notification.permission === 'granted' ? ' disabled' : '') + '>알림 허용하기</button>' +
        '<button type="button" class="btn ghost" id="test-notification">테스트 알림</button>' +
        (vapid && hasPush ? '<button type="button" class="btn accent" id="subscribe-push">이 기기 푸시 구독 등록</button>' : '') +
      '</div>' +
      (vapid ? '' :
        '<div class="note-card"><strong>웹 푸시 발송에는 서버 키(VAPID)가 필요해요</strong>' +
        '<p>이 앱은 지금 <b>앱을 열어 둔 동안의 알림</b>만 보낼 수 있어요. 앱을 완전히 닫은 상태에서도 울리는 푸시는 발송 서버가 필요하고, 그 역할은 피클의 예약 작업이 맡아요. <code>src/config.js</code>의 <code>vapidPublicKey</code>가 채워지면 구독 등록 버튼이 나타나요.</p></div>') +
      '<div class="note-card">' +
        '<strong>🔔 앱을 열어 둔 동안의 일정 알림</strong>' +
        '<p>일정의 알림 시간이 되면 이 브라우저에서 바로 알려 드려요. 알림을 놓쳐도 비서실 안에서 다시 확인할 수 있어요.</p>' +
      '</div>' +
      (subscriptions.length
        ? '<div class="card"><div class="card-head"><div><h3>등록된 기기</h3><p>푸시 구독을 등록한 기기 목록이에요.</p></div></div>' +
          subscriptions.map((sub) => '<div class="device-row" data-device="' + escapeHtml(sub.id) + '">' +
            '<div><strong>' + escapeHtml(sub.device_label || '내 기기') + '</strong>' +
            '<span class="meta-line">' + escapeHtml(String(sub.endpoint || '').slice(0, 42)) + '…</span></div>' +
            '<button type="button" class="btn ghost tiny danger-text" data-remove-device="' + escapeHtml(sub.id) + '">삭제</button>' +
          '</div>').join('') + '</div>'
        : ''),
    footer: '<span class="meta-line">알림은 기기 설정에서 언제든 끌 수 있어요.</span><div class="foot-right"><button type="button" class="btn ghost" data-close>닫기</button></div>',
  });

  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);

  // 이 기기가 이미 푸시 구독을 등록했는지 보여 줍니다.
  async function refreshDeviceStatus() {
    const el = modal.body.querySelector('#push-device-status');
    if (!el) return;
    if (!hasSW || !hasPush) { el.textContent = '지원 안 함'; return; }
    if (!vapid) { el.textContent = '서버 키 필요'; return; }
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      el.textContent = subscription ? '등록됨 ✓' : '아직 등록 안 됨';
    } catch (err) {
      el.textContent = '확인할 수 없어요';
    }
  }
  refreshDeviceStatus();

  const requestBtn = modal.body.querySelector('#request-permission');
  requestBtn.addEventListener('click', async () => {
    if (!supported) {
      toast('이 브라우저는 알림을 지원하지 않아요.', 'error');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      toast(result === 'granted' ? '알림을 허용했어요.' : '알림이 허용되지 않았어요.', result === 'granted' ? 'success' : 'error');
      modal.close();
      openNotificationModal(app);
    } catch (err) {
      toast('권한을 요청하지 못했어요: ' + err.message, 'error');
    }
  });

  modal.body.querySelector('#test-notification').addEventListener('click', async () => {
    if (!supported || Notification.permission !== 'granted') {
      toast('먼저 알림을 허용해 주세요.', 'error');
      return;
    }
    try {
      if (hasSW) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification('AI 비서실 테스트 알림', {
          body: '이렇게 일정과 보고서를 알려 드릴게요.',
          icon: './icons/icon-192.png',
          badge: './icons/icon-192.png',
          tag: 'office-test',
        });
      } else {
        new Notification('AI 비서실 테스트 알림', { body: '이렇게 일정과 보고서를 알려 드릴게요.' });
      }
      toast('테스트 알림을 보냈어요.', 'success');
    } catch (err) {
      toast('알림을 보내지 못했어요: ' + err.message, 'error');
    }
  });

  const subscribeBtn = modal.body.querySelector('#subscribe-push');
  if (subscribeBtn) {
    subscribeBtn.addEventListener('click', async () => {
      if (!hasSW || !hasPush) {
        toast('이 브라우저는 푸시 구독을 지원하지 않아요.', 'error');
        return;
      }
      if (Notification.permission !== 'granted') {
        toast('먼저 알림을 허용해 주세요.', 'error');
        return;
      }
      subscribeBtn.disabled = true;
      try {
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        const subscription = existing || await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapid),
        });
        const json = subscription.toJSON();
        const keys = json.keys || {};
        await app.store.save('push_subscriptions', {
          id: uuid(),
          endpoint: subscription.endpoint,
          p256dh: keys.p256dh || '',
          auth: keys.auth || '',
          device_label: /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : 'PC 브라우저',
          created_at: new Date().toISOString(),
        });
        toast('이 기기를 푸시 구독으로 등록했어요.', 'success');
        modal.close();
        openNotificationModal(app);
      } catch (err) {
        toast('구독 등록에 실패했어요: ' + err.message, 'error');
      } finally {
        subscribeBtn.disabled = false;
      }
    });
  }

  modal.body.querySelectorAll('[data-remove-device]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const yes = await confirmModal({ title: '기기 구독 삭제', message: '이 기기의 푸시 구독을 삭제할까요?', confirmText: '삭제', danger: true });
      if (!yes) return;
      try {
        await app.store.remove('push_subscriptions', btn.getAttribute('data-remove-device'));
        modal.close();
        toast('기기 구독을 삭제했어요.', 'success');
      } catch (err) {
        toast('삭제하지 못했어요: ' + err.message, 'error');
      }
    });
  });
}

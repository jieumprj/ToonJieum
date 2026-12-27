'use strict';
// Production builds use Wails bindings. Only the non-Windows UI test host
// provides a loopback token instead.
const desktop = window.go?.main?.Desktop;
async function desktopRequest(path, data, signal) {
  signal?.throwIfAborted();
  const key = crypto.randomUUID();
  const cancel = () => desktop.Cancel(key).catch(() => {});
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const result = await desktop.Request(key, path, JSON.stringify(data));
    signal?.throwIfAborted();
    return result;
  } catch (e) {
    signal?.throwIfAborted();
    throw e instanceof Error ? e : Error(String(e));
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
}

async function desktopExport(blob, filename) {
  const contents = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('저장할 파일을 준비하지 못했어요.'));
    reader.readAsDataURL(blob);
  });
  try {
    if (await desktop.Export(filename, contents)) toast('파일을 저장했어요.');
  } catch (e) {
    throw Error(String(e));
  }
}

async function copyText(value) {
  if (desktop) return window.runtime.ClipboardSetText(value);
  return navigator.clipboard.writeText(value);
}

function displayLogin({ url, code }) {
  if (!controller || controller.signal.aborted) return;
  const device = !!code;
  const box = $('loginChallenge');
  progress('ChatGPT 인증을 기다리고 있어요');
  box.hidden = false;
  box.innerHTML =
    '<p>' +
    (device
      ? '휴대폰이나 PC에서 아래 주소를 열고 로그인한 뒤 일회용 코드를 입력하세요.'
      : '주소를 복사해 이 PC의 브라우저 주소창에 붙여 넣고 로그인하세요.') +
    '</p><strong id="verificationSite"></strong><button class="outlined small" id="copyAuth">주소 복사</button>' +
    (device ? '<output id="deviceCode"></output>' : '') +
    '<p>인증이 끝나면 자동으로 연결돼요. 주소나 코드를 다른 사람에게 보내지 마세요.</p>';
  $('verificationSite').textContent = device ? url : new URL(url).origin;
  if (device) $('deviceCode').textContent = code;
  $('copyAuth').onclick = async () => {
    try {
      await copyText(url);
      $('copyAuth').textContent = '복사했어요';
    } catch {
      $('verificationSite').textContent = url;
    }
  };
}

function connectDesktop() {
  window.runtime.EventsOn('toonjieum:login', displayLogin);
  let closing = false;
  window.runtime.EventsOn('toonjieum:closing', async () => {
    if (closing) return;
    closing = true;
    try {
      if (controller) {
        if (!confirm('진행 중인 작업을 중단하고 툰지음을 닫을까요?')) return;
        controller.abort();
      }
      // Drain any pending autosave before letting the native window close.
      document.body.inert = true;
      if (db && pendingSave) await save(true);
      if (pendingSave && !confirm('저장에 실패했어요. 저장하지 않고 닫을까요?')) return;
      await desktop.FinishClose();
    } finally {
      document.body.inert = false;
      closing = false;
    }
  });
  desktop.Ready();
}

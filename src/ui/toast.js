import { h, iconEl } from '../utils/dom.js';
import { icons } from './icons.js';

let region = null;

export function initToast(el) {
  region = el;
}

/**
 * 画面下部に短時間の通知を表示する。
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 */
export function showToast(message, type = 'info', duration = type === 'error' ? 6000 : 3000) {
  if (!region || !message) return;
  const toast = h(
    'div',
    { class: `toast toast--${type}`, role: type === 'error' ? 'alert' : 'status' },
    iconEl(type === 'error' ? icons.alert : icons.check, 'toast__icon'),
    h('span', { class: 'toast__msg' }, message),
  );
  const dismiss = () => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 200);
  };
  const closeBtn = h(
    'button',
    { type: 'button', class: 'toast__close', 'aria-label': '通知を閉じる', onClick: dismiss },
    iconEl(icons.close),
  );
  toast.append(closeBtn);
  region.append(toast);
  setTimeout(dismiss, duration);
}

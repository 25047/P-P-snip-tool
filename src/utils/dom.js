/**
 * 小さな DOM 生成ヘルパー。
 * ユーザー入力（タイトル・コード）は必ず子要素（テキストノード）として渡し、HTML として解釈させない。
 * `html` プロパティは icons.js の静的 SVG など、信頼できるマークアップ専用。
 */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** 静的 SVG 文字列をラップした要素を返す */
export function iconEl(svg, extraClass = '') {
  const span = document.createElement('span');
  span.className = extraClass ? `icon-wrap ${extraClass}` : 'icon-wrap';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
}

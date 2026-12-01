import { STYLES } from './styles';

let tileElementsPromise: Promise<void> | undefined;

/** Home Assistant's tile building blocks are lazy loaded: load them through a built-in tile card. */
export function loadTileElements(): Promise<void> {
  if (customElements.get('ha-tile-icon') && customElements.get('ha-tile-info')) return Promise.resolve();
  tileElementsPromise ??= (async () => {
    try {
      const helpers = await (window as any).loadCardHelpers?.();
      helpers?.createCardElement?.({ type: 'tile', entity: 'sun.sun' });
      await Promise.race([
        Promise.all([customElements.whenDefined('ha-tile-icon'), customElements.whenDefined('ha-tile-info')]),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    } catch (_err) {
      // The card keeps working with its fallback styles.
    }
  })();
  return tileElementsPromise;
}


export function setProp(el: any, prop: string, value: any) {
  if (el && el[prop] !== value) el[prop] = value;
}

export function setAttr(el: Element | undefined, name: string, value: string | null) {
  if (!el) return;
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
  }
}

const writtenStyles = new WeakMap<HTMLElement, Record<string, string>>();

export function setStyle(el: HTMLElement | undefined, name: string, value: string) {
  if (!el) return;
  // Remember what was written instead of reading the style back, which is slower.
  const written = writtenStyles.get(el) || {};
  if (written[name] === value) return;
  written[name] = value;
  writtenStyles.set(el, written);
  if (value) el.style.setProperty(name, value);
  else el.style.removeProperty(name);
}

let sheet: CSSStyleSheet | undefined;

/** One stylesheet shared by every card instead of a copy in each one; a <style> tag where not supported. */
export function sharedStyles(root: ShadowRoot): string {
  try {
    sheet ??= (() => {
      const s = new CSSStyleSheet();
      s.replaceSync(STYLES);
      return s;
    })();
    if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return '';
  } catch (_err) {
    return `<style>${STYLES}</style>`;
  }
}

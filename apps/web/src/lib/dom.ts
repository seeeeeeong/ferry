type Child = Node | string;

type Props<K extends keyof HTMLElementTagNameMap> = Partial<
  Omit<HTMLElementTagNameMap[K], 'style'>
>;

export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  children: readonly Child[] = [],
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
};

export const section = (
  title: string,
  children: readonly Child[],
): HTMLElement =>
  el('section', { className: 'group' }, [
    el('h2', { className: 'group-title', textContent: title }),
    el('div', { className: 'card' }, children),
  ]);

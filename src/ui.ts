// 全局 UI 通知（toast / 成就弹窗）
type Listener = (payload: { kind: 'toast' | 'ach'; icon?: string; text: string }) => void;
const listeners = new Set<Listener>();

export function onUi(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function toast(text: string, icon?: string) {
  listeners.forEach((f) => f({ kind: 'toast', text, icon }));
}
export function achievement(text: string, icon: string) {
  listeners.forEach((f) => f({ kind: 'ach', text, icon }));
}

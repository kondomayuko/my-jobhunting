import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import { Icon, KindIcon, PetArt } from './Pixels';
import type { Kind } from './model';
import type { Pet } from './pets';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}>
      <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="閉じる"><Icon name="close" /></button></div>
      {children}
    </dialog>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

// ---- 下から出るお知らせ ----
type Toast = { id: number; text: string; sub?: string; kind?: Kind; pet?: { id: Pet; stage: 0 | 1 | 2 }; undo?: () => void };
let toast: Toast | null = null, t = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const hide = () => { toast = null; emit(); };
export function notify(text: string, o: Omit<Toast, 'id' | 'text'> = {}) {
  toast = { id: Date.now() + Math.random(), text, ...o };
  clearTimeout(t);
  t = window.setTimeout(hide, o.undo ? 7000 : 4000);
  emit();
}
export function Toaster() {
  const x = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => toast);
  return (
    <div className="toaster" role="status">
      {x && <div className="toast" key={x.id}>
        {x.kind && <span className="pop"><KindIcon tone={x.kind} size={40} /></span>}
        {x.pet && <span className="pop"><PetArt pet={x.pet.id} stage={x.pet.stage} px={5} /></span>}
        <div><strong>{x.text}</strong>{x.sub && <p>{x.sub}</p>}</div>
        {x.undo && <button type="button" className="text-btn" onClick={() => { x.undo!(); hide(); }}>元に戻す</button>}
      </div>}
    </div>
  );
}

export async function copy(text: string, done: string) {
  try { await navigator.clipboard.writeText(text); notify(done); }
  catch { notify('コピーできませんでした', { sub: '文章を長押しか選択して、手でコピーしてください' }); }
}

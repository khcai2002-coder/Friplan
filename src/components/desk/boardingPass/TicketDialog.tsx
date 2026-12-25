import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useT } from '../../../i18n';

export function TicketDialog({ title, children, cancel, confirm, danger, disabled, toast, onClose, onConfirm }: {
  title: string; children: ReactNode; cancel?: string; confirm?: string; danger?: boolean;
  disabled?: boolean; toast?: string | null; onClose: () => void; onConfirm?: () => void;
}) {
  const { t } = useT();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby={id} className="tk-ui tk-dialog"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onKeyDown={event => event.stopPropagation()}
    onClick={event => {
      event.stopPropagation();
      if (event.target !== event.currentTarget) return;
      const r = event.currentTarget.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose();
    }}>
    <h2 id={id}>{title}</h2>
    <div className="tk-body">{children}</div>
    <div className="tk-btns">
      <button type="button" className="tk-btn" onClick={onClose}>{cancel ?? t('common.cancel')}</button>
      {confirm && <button type="button" className={'tk-btn ' + (danger ? 'tk-red' : 'tk-primary')}
        disabled={disabled} onClick={() => { onClose(); onConfirm?.(); }}>{confirm}</button>}
    </div>
    {toast && <div role="status" className="tk-toast">{toast}</div>}
  </dialog>;
}

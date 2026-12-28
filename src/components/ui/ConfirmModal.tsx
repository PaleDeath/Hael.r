import { useEffect, useId, useRef } from 'react';
import Rosette from '../Rosette';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
}

/** A native dialog, so focus stays inside it and Escape closes it. */
export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  loading = false,
}: ConfirmModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    const el = dialog.current;
    if (isOpen && el && !el.open) {
      el.showModal();
      cancel.current?.focus({ preventScroll: true });
    }
    if (!isOpen && el?.open) el.close();
  }, [isOpen]);

  return (
    <dialog ref={dialog} className="pg-dialog" onClose={onClose} onCancel={e => { if (loading) e.preventDefault(); }}
      aria-labelledby={id} aria-describedby={id + '-message'} aria-busy={loading}>
      <div className="pg-dialog-mark"><Rosette petals={8} compact /></div>
      <h2 id={id} className="pg-h2">
        {title}
      </h2>
      <p className="pg-note" id={id + '-message'}>{message}</p>
      <div className="pg-actions">
        <button type="button" className="hp-button" onClick={onConfirm} disabled={loading}>
          {loading ? 'One moment' : confirmText}
        </button>
        <button ref={cancel} type="button" className="hp-link" onClick={onClose} disabled={loading}>
          {cancelText}
        </button>
      </div>
    </dialog>
  );
}

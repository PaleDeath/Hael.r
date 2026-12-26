import { useEffect, useRef } from 'react';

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
  useEffect(() => {
    const el = dialog.current;
    if (isOpen && !el?.open) el?.showModal();
    if (!isOpen && el?.open) el.close();
  }, [isOpen]);

  return (
    <dialog ref={dialog} className="pg-dialog" onClose={onClose} aria-labelledby="confirm-title">
      <h2 id="confirm-title" className="pg-h2">
        {title}
      </h2>
      <p className="pg-note">{message}</p>
      <div className="pg-actions">
        <button type="button" className="hp-button" onClick={onConfirm} disabled={loading}>
          {loading ? 'One moment' : confirmText}
        </button>
        <button type="button" className="hp-link" onClick={onClose} disabled={loading}>
          {cancelText}
        </button>
      </div>
    </dialog>
  );
}

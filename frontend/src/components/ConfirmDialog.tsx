import { useEffect, useId, useRef } from "react";

export type ConfirmDialogOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "warning" | "normal";
};

type Props = ConfirmDialogOptions & {
  onConfirm: () => void;
  onCancel: () => void;
};

/** Browser-native focus handling with our own design, not window.confirm(). */
export default function ConfirmDialog({
  title, message, confirmLabel, cancelLabel = "Cancel",
  tone = "normal", onConfirm, onCancel,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement
      ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const confirmColor = tone === "danger"
    ? "bg-red-700 text-white"
    : tone === "warning" ? "bg-[#E8B94A] text-brand-dark" : "bg-brand-green text-white";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md max-h-[calc(100svh_-_2rem)] overflow-y-auto border-2 border-brand-dark bg-brand-cream p-0 text-brand-dark shadow-[6px_6px_0_#1A1A1A] backdrop:bg-black/55"
      onCancel={e => { e.preventDefault(); onCancel(); }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div className="p-5 space-y-4">
        <div className={"font-mono text-xs uppercase font-bold " +
          (tone === "danger" ? "text-red-700" : "text-brand-green")}>
          {tone === "danger" ? "Confirm deletion" : "Confirm change"}
        </div>
        <h2 id={titleId} className="font-heading text-2xl uppercase">{title}</h2>
        <p id={messageId} className="text-sm leading-relaxed">{message}</p>
        <div className="flex flex-wrap justify-end gap-3 pt-3 border-t-2 border-brand-dark">
          <button ref={cancelRef} type="button"
            className="border-2 border-brand-dark bg-brand-paper px-4 py-2 font-bold uppercase"
            onClick={onCancel}>{cancelLabel}</button>
          <button type="button"
            className={"border-2 border-brand-dark px-4 py-2 font-bold uppercase " + confirmColor}
            onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  );
}

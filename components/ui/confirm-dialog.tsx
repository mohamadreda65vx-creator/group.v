"use client";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "secondary" : "primary"}
            onClick={onConfirm}
            className={
              tone === "danger"
                ? "border-rose-400/25 bg-rose-500/10 text-rose-200 hover:bg-rose-500/15"
                : undefined
            }
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children ?? (
        <Notice tone="info">
          This action only changes local demo state. Nothing is sent to an
          external service.
        </Notice>
      )}
    </Modal>
  );
}

import { Dialog } from './dialog';
import { Button } from './button';
import { useI18n } from '@/features/i18n/I18nContext';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  isLoading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onClose={onClose} title={title} description={description} className="max-w-md">
      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose} disabled={isLoading}>
          {cancelLabel ?? t.common.cancel}
        </Button>
        <Button variant="destructive" isLoading={isLoading} onClick={onConfirm}>
          {confirmLabel ?? t.common.confirmDeleteAction}
        </Button>
      </div>
    </Dialog>
  );
}

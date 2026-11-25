import type { LucideIcon } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ActionButton } from '@/components/profile/ActionButton';
import type { ActionTone } from '@/components/profile/ActionButton';

type ConfirmButtonProps = {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ActionTone;
  icon?: LucideIcon;
  className?: string;
  onConfirm: () => void;
};

export const ConfirmButton = ({
  label,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Not now',
  tone = 'neutral',
  icon,
  className,
  onConfirm,
}: ConfirmButtonProps) => {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <ActionButton tone={tone} icon={icon} className={className}>
          {label}
        </ActionButton>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

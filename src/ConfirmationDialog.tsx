import { useRef } from "react";
import type { ReactElement } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function ConfirmationDialog({
  trigger, title, description, actionLabel, onConfirm, onConfirmClose,
}: {
  trigger: ReactElement | null;
  title: string;
  description: string;
  actionLabel: string;
  onConfirm: () => void;
  onConfirmClose: () => void;
}) {
  const confirmed = useRef(false);

  return (
    <AlertDialog>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          if (!confirmed.current) return;
          event.preventDefault();
          confirmed.current = false;
          onConfirmClose();
        }}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" className="min-h-11" onClick={() => {
            confirmed.current = true;
            onConfirm();
          }}>{actionLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

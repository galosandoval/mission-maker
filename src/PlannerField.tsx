import type { ComponentProps } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function PlannerField({
  id, label, error, ...props
}: ComponentProps<typeof Input> & { id: string; label: string; error?: string }) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <Field className="min-w-0 gap-1.5" data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} {...props} aria-invalid={error ? true : undefined} aria-describedby={errorId}
        className="bg-background text-foreground" />
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

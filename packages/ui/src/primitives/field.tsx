import * as React from "react";
import { cn } from "../utils/cn";
import { Label } from "../components/label";

// =============================================================================
// FieldWrapper - Container for form fields
// =============================================================================

export interface FieldWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export function FieldWrapper({ children, className }: FieldWrapperProps) {
  return <div className={cn("space-y-2", className)}>{children}</div>;
}

// =============================================================================
// FieldLabel - Label for form fields
// =============================================================================

export interface FieldLabelProps {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  className?: string;
}

export function FieldLabel({
  htmlFor,
  children,
  required,
  className,
}: FieldLabelProps) {
  return (
    <Label htmlFor={htmlFor} className={cn("block", className)}>
      {children}
      {required && <span className="ml-1 text-destructive">*</span>}
    </Label>
  );
}

// =============================================================================
// FieldDescription - Help text for form fields
// =============================================================================

export interface FieldDescriptionProps {
  children: React.ReactNode;
  className?: string;
}

export function FieldDescription({
  children,
  className,
}: FieldDescriptionProps) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)}>{children}</p>
  );
}

// =============================================================================
// FieldError - Error message for form fields
// =============================================================================

export interface FieldErrorProps {
  children?: React.ReactNode;
  className?: string;
}

export function FieldError({ children, className }: FieldErrorProps) {
  if (!children) return null;

  return (
    <p className={cn("text-sm font-medium text-destructive", className)}>
      {children}
    </p>
  );
}

// =============================================================================
// Field - Complete field component with label, input slot, and error
// =============================================================================

export interface FieldProps {
  name: string;
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  name,
  label,
  description,
  error,
  required,
  children,
  className,
}: FieldProps) {
  return (
    <FieldWrapper className={className}>
      {label && (
        <FieldLabel htmlFor={name} required={required}>
          {label}
        </FieldLabel>
      )}
      {children}
      {description && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </FieldWrapper>
  );
}

"use client";

import type { ReactNode } from "react";

type ConfirmSubmitButtonProps = {
  children: ReactNode;
  className?: string;
  confirmMessage: string;
  disabled?: boolean;
  formAction?: (formData: FormData) => Promise<void>;
  name?: string;
  value?: string;
};

export function ConfirmSubmitButton({
  children,
  className = "button button-secondary",
  confirmMessage,
  disabled,
  formAction,
  name,
  value
}: ConfirmSubmitButtonProps) {
  return (
    <button
      className={className}
      disabled={disabled}
      formAction={formAction}
      name={name}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
      type="submit"
      value={value}
    >
      {children}
    </button>
  );
}

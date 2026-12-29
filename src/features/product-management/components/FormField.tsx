import React from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

function isNativeControl(
  child: React.ReactNode,
): child is React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>> {
  return (
    React.isValidElement(child) &&
    typeof child.type === 'string' &&
    ['input', 'select', 'textarea'].includes(child.type)
  );
}

/** Label, control and messages of one field; links the messages to a native control for screen readers. */
export function FormField({
  label,
  theme,
  children,
  id,
  required = false,
  helperText,
  error,
  feedback,
}: {
  label: string;
  theme: 'light' | 'dark';
  children: React.ReactNode;
  id?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  feedback?: { state: 'saving' | 'saved' | 'failed'; message: string };
}) {
  const workspace = getWorkspaceStyles(theme);
  const generatedId = React.useId();
  const hasNativeControl = React.Children.toArray(children).some(isNativeControl);
  const hasFeedback = Boolean(required || helperText || error || feedback);
  const controlId = id || (hasNativeControl && hasFeedback ? generatedId : undefined);
  const helperId = helperText && controlId ? `${controlId}-help` : undefined;
  const errorId = error && controlId ? `${controlId}-error` : undefined;
  const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined;
  const controlChildren = React.Children.map(children, child => {
    if (!controlId || !isNativeControl(child)) return child;
    return React.cloneElement(child, {
      id: controlId,
      required: required || child.props.required,
      'aria-invalid': error ? true : child.props['aria-invalid'],
      'aria-describedby': [child.props['aria-describedby'], describedBy].filter(Boolean).join(' ') || undefined,
    });
  });
  const labelContent = (
    <div className={`mb-2 break-words text-[13px] font-medium leading-5 ${workspace.textLabel}`}>
      {label}
      {required && (
        <span aria-hidden="true" className="tr-field-required ml-1">
          *
        </span>
      )}
    </div>
  );
  const feedbackContent = (
    <>
      {helperText && (
        <p id={helperId} className="tr-field-message tr-field-message--helper">
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="tr-field-message tr-field-message--error">
          {error}
        </p>
      )}
      {feedback && (
        <p
          role={feedback.state === 'failed' ? 'alert' : 'status'}
          aria-live={feedback.state === 'failed' ? 'assertive' : 'polite'}
          className={`tr-field-message tr-field-message--${feedback.state}`}
        >
          {feedback.message}
        </p>
      )}
    </>
  );
  return controlId ? (
    <div className="tr-form-field block">
      <label htmlFor={controlId} className="block">
        {labelContent}
      </label>
      {controlChildren}
      {feedbackContent}
    </div>
  ) : hasFeedback ? (
    <div className="tr-form-field block">
      <label className="block">
        {labelContent}
        {controlChildren}
      </label>
      {feedbackContent}
    </div>
  ) : (
    <label className="tr-form-field block">
      {labelContent}
      {controlChildren}
      {feedbackContent}
    </label>
  );
}

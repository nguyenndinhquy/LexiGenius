import React from 'react';

export const AuthLayout = ({ title, subtitle, children, footer }) => (
  <div className="mx-auto max-w-sm py-16">
    <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
    {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
    <div className="mt-8">{children}</div>
    {footer && <div className="mt-6 text-muted">{footer}</div>}
  </div>
);

export const Field = ({ id, label, hint, ...props }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-xs text-muted">
      {label}
    </label>
    <input
      id={id}
      name={id}
      className="input"
      aria-describedby={hint ? `${id}-hint` : undefined}
      {...props}
    />
    {hint && (
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
        {hint}
      </p>
    )}
  </div>
);

export const FormMessage = ({ error, success }) => (
  <>
    {error && (
      <p role="alert" className="text-danger">
        {error}
      </p>
    )}
    {success && (
      <p role="status" className="text-success">
        {success}
      </p>
    )}
  </>
);

import { useEffect, useId, useRef } from 'react';
import { STATUS } from '../format.js';

/** Label, control, hint and error, wired together for screen readers. */
export function Field({ label, hint, error, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...props}
      >
        {children}
      </Tag>
      {(error || hint) && (
        <p id={noteId} className={error ? 'field-error' : 'hint'}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <p className="error-note" role="alert">
      {error.message}
    </p>
  );
}

export const Badge = ({ status, children }) => (
  <span className={`badge badge-${status}`}>{children ?? STATUS[status]}</span>
);

/** Handles the loading, failed and empty states of a list page. */
export function Loaded({ state, empty, children }) {
  if (state.error && !state.data) {
    return (
      <div className="empty">
        <p role="alert">{state.error.message}</p>
        <button className="button quiet" onClick={state.reload}>
          Try again
        </button>
      </div>
    );
  }
  if (!state.data) return <p className="loading">Loading…</p>;
  if (empty && state.data.items?.length === 0) return <div className="empty">{empty}</div>;
  return children(state.data);
}

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="button quiet" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className="button quiet" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}

export function Tabs({ label, value, options, onChange }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

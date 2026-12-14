import { useState } from 'react';
import { api } from '../api.js';
import { ErrorNote, Field } from '../components/ui.jsx';
import { useAction } from '../hooks.js';
import { useSession } from '../session.jsx';

export default function Account() {
  const { user } = useSession();
  const { busy, error, fields, run } = useAction();
  const [saved, setSaved] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.target;
    setSaved(false);
    if (await run(() => api.post('/auth/password', Object.fromEntries(new FormData(form))))) {
      form.reset();
      setSaved(true);
    }
  };

  return (
    <div className="panel narrow">
      <h1>Your account</h1>
      <dl className="facts">
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Mobile</dt>
        <dd>{user.phone}</dd>
      </dl>
      <form onSubmit={submit}>
        <h2>Change password</h2>
        <Field
          label="Current password"
          name="current"
          type="password"
          autoComplete="current-password"
          required
          error={fields.current}
        />
        <Field
          label="New password"
          name="next"
          type="password"
          autoComplete="new-password"
          hint="This signs you out on every other device"
          required
          error={fields.next}
        />
        <ErrorNote error={error} />
        {saved && (
          <p className="success-note" role="status">
            Password changed
          </p>
        )}
        <button className="button" disabled={busy}>
          Change password
        </button>
      </form>
    </div>
  );
}

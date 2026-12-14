import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote, Field } from '../components/ui.jsx';
import { useAction } from '../hooks.js';
import { useSession } from '../session.jsx';

export default function Login() {
  const { setSession } = useSession();
  const { busy, error, run } = useAction();

  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    run(async () => setSession(await api.post('/auth/login', body)));
  };

  return (
    <form className="panel narrow" onSubmit={submit}>
      <h1>Sign in</h1>
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <ErrorNote error={error} />
      <button className="button" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p>
        New here? <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}

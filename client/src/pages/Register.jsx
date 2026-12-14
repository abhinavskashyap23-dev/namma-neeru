import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote, Field, Tabs } from '../components/ui.jsx';
import { litres } from '../format.js';
import { useAction, useFetch } from '../hooks.js';
import { useSession } from '../session.jsx';

export function AccountFields({ fields }) {
  return (
    <>
      <Field label="Full name" name="name" autoComplete="name" required error={fields.name} />
      <div className="pair">
        <Field label="Email" name="email" type="email" autoComplete="username" required error={fields.email} />
        <Field
          label="Mobile number"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          hint="10 digits, without +91"
          required
          error={fields.phone}
        />
      </div>
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters, with a letter and a number"
        required
        error={fields.password}
      />
    </>
  );
}

export default function Register() {
  const { setSession } = useSession();
  const [role, setRole] = useState('citizen');
  const { busy, error, fields, run } = useAction();
  const prices = useFetch('/prices');

  const submit = (e) => {
    e.preventDefault();
    const { name, email, phone, password, ...business } = Object.fromEntries(new FormData(e.target));
    const body = { role, name, email, phone, password };
    if (role === 'operator') body.business = business;
    run(async () => setSession(await api.post('/auth/register', body)));
  };
  const b = (key) => fields[`business.${key}`] ?? fields[key];

  return (
    <form className="panel" onSubmit={submit}>
      <h1>Create an account</h1>
      <Tabs
        label="Account type"
        value={role}
        options={[
          ['citizen', 'I need water'],
          ['operator', 'I run a tanker'],
        ]}
        onChange={setRole}
      />
      <AccountFields fields={fields} />
      {role === 'operator' && (
        <fieldset>
          <legend>Your tanker</legend>
          <div className="pair">
            <Field label="Business name" name="businessName" required error={b('businessName')} />
            <Field
              label="Vehicle number"
              name="vehicleNumber"
              placeholder="KA01AB1234"
              required
              error={b('vehicleNumber')}
            />
            <Field label="Capacity" name="capacity" as="select" required error={b('capacity')}>
              {prices.data?.capacities.map((c) => (
                <option key={c} value={c}>
                  {litres(c)}
                </option>
              ))}
            </Field>
            <Field label="Where it fills up" name="baseLocality" as="select" required error={b('baseLocality')}>
              {prices.data?.localities.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Field>
            <Field
              label="Water source"
              name="waterSource"
              placeholder="Licensed borewell, treatment plant…"
              required
              error={b('waterSource')}
            />
            <Field label="Permit number" name="permitNumber" required error={b('permitNumber')} />
          </div>
          <p className="hint">An official checks these details before you can take jobs.</p>
        </fieldset>
      )}
      <ErrorNote error={error} />
      <button className="button" disabled={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </button>
      <p>
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </form>
  );
}

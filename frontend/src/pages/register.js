import { useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../utils/AuthContext';
import Link from 'next/link';

export default function Register() {
  const { register, login } = useAuth();
  const router = useRouter();
  const [form, setForm]     = useState({ email: '', username: '', password: '', fullName: '' });
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  function set(key) { return e => setForm(f => ({ ...f, [key]: e.target.value })); }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      await login(form.email, form.password);
      router.push('/');
    } catch (err) {
      const errors = err.response?.data?.errors;
      setError(errors ? errors.map(e => e.message).join('. ') : (err.response?.data?.message || 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '2rem' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.35rem', letterSpacing: '-0.02em' }}>
            Join InkSpace
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: '0.9rem' }}>Create your account and start reading</p>
        </div>

        <div className="card">
          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            {[
              { key: 'fullName',  label: 'Full name',  type: 'text',     placeholder: 'Your name' },
              { key: 'username',  label: 'Username',   type: 'text',     placeholder: 'yourhandle' },
              { key: 'email',     label: 'Email',      type: 'email',    placeholder: 'you@example.com' },
              { key: 'password',  label: 'Password',   type: 'password', placeholder: '8+ chars, upper + number' },
            ].map(({ key, label, type, placeholder }) => (
              <div key={key} style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem', color: 'var(--text-2)' }}>
                  {label}
                </label>
                <input
                  type={type}
                  value={form[key]}
                  onChange={set(key)}
                  placeholder={placeholder}
                  required
                />
              </div>
            ))}

            <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.65rem', marginTop: '0.5rem' }}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        </div>

        <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.875rem', color: 'var(--text-2)' }}>
          Already have an account?{' '}
          <Link href="/login" style={{ fontWeight: 600, color: 'var(--text)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}

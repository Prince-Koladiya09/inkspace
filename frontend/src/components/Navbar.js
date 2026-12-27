import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../utils/AuthContext';
import { useTheme } from '../utils/ThemeContext';
import { useState } from 'react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    router.push('/');
  }

  return (
    <nav style={{
      borderBottom: '1px solid var(--border)',
      background: 'var(--bg)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '56px',
      }}>
        {/* Logo */}
        <Link href="/" style={{ fontWeight: 700, fontSize: '1.15rem', letterSpacing: '-0.02em', textDecoration: 'none' }}>
          InkSpace
        </Link>

        {/* Search */}
        <form
          onSubmit={(e) => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`); }}
          style={{ display: 'flex', flex: 1, maxWidth: '320px', margin: '0 1.5rem' }}
        >
          <input
            name="q"
            placeholder="Search articles..."
            defaultValue={router.query.q || ''}
            style={{ fontSize: '0.85rem', padding: '0.45rem 0.85rem' }}
          />
        </form>

        {/* Right side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {/* Theme toggle */}
          <button
            onClick={toggle}
            className="btn btn-ghost"
            style={{ padding: '0.4rem 0.65rem', fontSize: '1rem' }}
            title="Toggle theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user ? (
            <>
              {['admin', 'editor', 'contributor'].includes(user.role) && (
                <Link href="/write" className="btn btn-primary">Write</Link>
              )}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  style={{
                    width: '34px', height: '34px',
                    borderRadius: '50%',
                    background: 'var(--bg-3)',
                    border: '1px solid var(--border)',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    color: 'var(--text)',
                  }}
                >
                  {(user.full_name || user.username || 'U')[0].toUpperCase()}
                </button>
                {menuOpen && (
                  <div style={{
                    position: 'absolute', right: 0, top: '40px',
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-lg)',
                    minWidth: '160px',
                    overflow: 'hidden',
                    zIndex: 200,
                  }}>
                    {[
                      { label: 'My Posts', href: '/my-posts' },
                      ...(user.role === 'admin' ? [{label: 'Administration', href:'/admin'}] : []),
                      { label:'Library & updates', href:'/library' },
                      { label: 'Settings', href: '/settings' },
                      { label: 'Profile', href: `/u/${user.username}` },
                    ].map(({ label, href }) => (
                      <Link
                        key={href} href={href}
                        onClick={() => setMenuOpen(false)}
                        style={{ display: 'block', padding: '0.65rem 1rem', fontSize: '0.875rem', color: 'var(--text)' }}
                      >
                        {label}
                      </Link>
                    ))}
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />
                    <button
                      onClick={handleLogout}
                      style={{
                        display: 'block', width: '100%', textAlign: 'left',
                        padding: '0.65rem 1rem', fontSize: '0.875rem',
                        background: 'none', borderRadius: 0,
                        color: 'var(--danger)',
                      }}
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost">Login</Link>
              <Link href="/register" className="btn btn-primary">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

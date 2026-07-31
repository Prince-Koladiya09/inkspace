import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', textAlign: 'center', padding: '2rem' }}>
      <h1 style={{ fontSize: '5rem', fontWeight: 900, color: 'var(--bg-3)', marginBottom: '0', letterSpacing: '-0.05em' }}>404</h1>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '0.5rem' }}>Page not found</h2>
      <p style={{ color: 'var(--text-2)', marginBottom: '2rem', fontSize: '0.9rem' }}>The page you are looking for does not exist.</p>
      <Link href="/" className="btn btn-primary">← Back to home</Link>
    </div>
  );
}

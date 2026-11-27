import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { postsApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';

export default function WritePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { edit } = router.query;

  const [form, setForm] = useState({
    title: '', body: '', excerpt: '', tags: '', status: 'draft',
  });
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');
  const [saved, setSaved]       = useState('');

  // Load existing post if editing
  useEffect(() => {
    if (edit) {
      postsApi.my({}).then(({ data }) => {
        const post = data.data.posts.find(p => p._id === edit);
        if (post) {
          setForm({
            title:         post.title || '',
            body:          post.body  || '',
            excerpt:       post.excerpt || '',
            tags:          post.tags?.join(', ') || '',
            status:        post.status || 'draft',
          });
        }
      }).catch(console.error);
    }
  }, [edit]);

  // Auth guard
  if (!loading && !user) {
    if (typeof window !== 'undefined') router.push('/login');
    return null;
  }

  if (!loading && !['admin', 'editor', 'contributor'].includes(user?.role)) {
    return (
      <div className="container-narrow" style={{ paddingTop: '3rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-2)' }}>You do not have permission to write articles.</p>
      </div>
    );
  }



  async function handleSave(status) {
    if (!form.title.trim()) { setError('Title is required.'); return; }
    if (form.body.trim().length < 50) { setError('Body must be at least 50 characters.'); return; }
    setError('');
    setSaving(true);
    try {
      const payload = {
        title:         form.title,
        body:          form.body,
        excerpt:       form.excerpt,
        tags:          form.tags.split(',').map(t => t.trim()).filter(Boolean),
        status,
      };

      if (edit) {
        await postsApi.update(edit, payload);
        setSaved('Saved!');
      } else {
        const { data } = await postsApi.create(payload);
        setSaved(status === 'published' ? 'Published!' : 'Draft saved!');
        if (status === 'published') {
          setTimeout(() => router.push(`/post/${data.data.post.slug}`), 800);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container-narrow" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{edit ? 'Edit Article' : 'New Article'}</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => handleSave('draft')} disabled={saving} className="btn btn-ghost">
            {saving ? 'Saving...' : 'Save draft'}
          </button>
          <button onClick={() => handleSave('published')} disabled={saving} className="btn btn-primary">
            {saving ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {saved && <div className="alert alert-success">{saved}</div>}


      {/* Title */}
      <input
        value={form.title}
        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        placeholder="Article title..."
        style={{
          fontSize: '1.6rem', fontWeight: 700, border: 'none',
          padding: '0', marginBottom: '1rem', letterSpacing: '-0.02em',
          background: 'transparent',
        }}
      />

      {/* Excerpt */}
      <input
        value={form.excerpt}
        onChange={e => setForm(f => ({ ...f, excerpt: e.target.value }))}
        placeholder="Short description (shown in previews)..."
        style={{ marginBottom: '1rem', fontSize: '0.9rem' }}
      />

      {/* Tags */}
      <input
        value={form.tags}
        onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
        placeholder="Tags: nodejs, microservices, javascript (comma separated)"
        style={{ marginBottom: '1.5rem', fontSize: '0.875rem' }}
      />

      {/* Body */}
      <textarea
        value={form.body}
        onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
        placeholder="Write your article here..."
        rows={20}
        style={{
          fontFamily: 'Georgia, serif',
          fontSize: '1.05rem',
          lineHeight: 1.8,
          resize: 'vertical',
          minHeight: '400px',
        }}
      />

      <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-3)' }}>
        {form.body.trim().split(/\s+/).filter(Boolean).length} words
        · ~{Math.max(1, Math.ceil(form.body.trim().split(/\s+/).length / 200))} min read
      </p>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { postsApi, mediaApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';

export default function WritePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { edit } = router.query;

  const [form, setForm] = useState({
    title: '', body: '', excerpt: '', tags: '', status: 'draft', coverImageUrl: '',
  });
  const [schedule, setSchedule] = useState('');
  const [saving, setSaving]     = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError]       = useState('');
  const [saved, setSaved]       = useState('');

  // Load existing post if editing
  useEffect(() => {
    if (edit) {
      postsApi.editable(edit).then(({ data }) => {
        const post = data.data.post;
        if (post) {
          if (post.scheduledAt) {
            const date = new Date(post.scheduledAt);
            setSchedule(new Date(date - date.getTimezoneOffset()*60000).toISOString().slice(0,16));
          }
          setForm({
            title:         post.title || '',
            body:          post.body  || '',
            excerpt:       post.excerpt || '',
            tags:          post.tags?.join(', ') || '',
            status:        post.status || 'draft',
            coverImageUrl: post.coverImageUrl || '',
          });
        }
      }).catch(() => setError('Could not open article'));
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

  async function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await mediaApi.upload(file);
      setForm(f => ({ ...f, coverImageUrl: data.data.url }));
    } catch (err) {
      setError('Image upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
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
        scheduledAt: status === 'draft' && schedule ? new Date(schedule).toISOString() : null,
        coverImageUrl: form.coverImageUrl || undefined,
      };

      if (edit) {
        await postsApi.update(edit, payload);
        setSaved('Saved!');
      } else {
        const { data } = await postsApi.create(payload);
        setSaved(status === 'published' ? 'Published!' : 'Draft saved!');
        if (status === 'draft') await router.replace('/write?edit=' + data.data.post._id);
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

      {/* Cover image */}
      <div style={{ marginBottom: '1.5rem' }}>
        {form.coverImageUrl ? (
          <div style={{ position: 'relative', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: '0.75rem' }}>
            <img src={form.coverImageUrl} alt="Cover" style={{ width: '100%', height: '200px', objectFit: 'cover' }} />
            <button
              onClick={() => setForm(f => ({ ...f, coverImageUrl: '' }))}
              style={{
                position: 'absolute', top: '0.5rem', right: '0.5rem',
                background: 'rgba(0,0,0,0.6)', color: '#fff',
                padding: '0.3rem 0.6rem', borderRadius: 'var(--radius)', fontSize: '0.8rem',
              }}
            >
              Remove
            </button>
          </div>
        ) : (
          <label style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: '100px', border: '2px dashed var(--border)', borderRadius: 'var(--radius-lg)',
            cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-3)',
            marginBottom: '0.75rem',
          }}>
            {uploading ? 'Uploading...' : '+ Add cover image'}
            <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
          </label>
        )}
      </div>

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

      <label>Publish saved draft automatically (local time)
        <input type="datetime-local" value={schedule} onChange={e => setSchedule(e.target.value)} />
      </label>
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

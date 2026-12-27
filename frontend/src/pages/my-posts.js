import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { postsApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';
import Link from 'next/link';

const STATUS_COLORS = {
  published: { bg: '#f0fdf4', text: '#166534', border: '#bbf7d0' },
  draft:     { bg: '#fffbeb', text: '#92400e', border: '#fde68a' },
  archived:  { bg: '#f9fafb', text: '#6b7280', border: '#e5e7eb' },
};

export default function MyPosts() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [posts, setPosts]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('all');
  const [page,setPage] = useState(1);
  const [pages,setPages] = useState(1);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const params = filter !== 'all' ? { status: filter } : {};
    postsApi.my({...params,page})
      .then(({ data }) => { setPages(data.data.pagination.totalPages); setPosts(data.data.posts); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user, filter, page]);

  async function handleDelete(id) {
    if (!confirm('Delete this post permanently?')) return;
    setDeleting(id);
    try {
      await postsApi.delete(id);
      setPosts(p => p.filter(post => post._id !== id));
    } catch (e) { console.error(e); }
    finally { setDeleting(null); }
  }

  async function handlePublish(id) {
    try {
      await postsApi.publish(id);
      setPosts(p => p.map(post => post._id === id ? { ...post, status: 'published' } : post));
    } catch (e) { console.error(e); }
  }

  if (authLoading) return null;

  return (
    <div className="container" style={{ paddingTop: '2rem', maxWidth: '860px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 700 }}>My Articles</h1>
        <Link href="/write" className="btn btn-primary">+ New Article</Link>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0' }}>
        {['all', 'published', 'draft', 'archived'].map(s => (
          <button
            key={s}
            onClick={() => {setPage(1);setFilter(s);}}
            style={{
              background: 'none', borderRadius: 0,
              padding: '0.5rem 1rem',
              fontSize: '0.875rem',
              fontWeight: filter === s ? 700 : 400,
              color: filter === s ? 'var(--text)' : 'var(--text-3)',
              borderBottom: filter === s ? '2px solid var(--text)' : '2px solid transparent',
              marginBottom: '-1px',
            }}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div>
          {[1,2,3].map(i => (
            <div key={i} className="card" style={{ marginBottom: '0.75rem' }}>
              <div className="skeleton" style={{ height: '18px', width: '60%', marginBottom: '0.6rem' }} />
              <div className="skeleton" style={{ height: '13px', width: '40%' }} />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-2)' }}>
          <p style={{ marginBottom: '1rem' }}>
            {filter === 'all' ? 'You have not written anything yet.' : `No ${filter} articles.`}
          </p>
          <Link href="/write" className="btn btn-primary">Write your first article</Link>
        </div>
      ) : (
        <div>
          {posts.map(post => {
            const colors = STATUS_COLORS[post.status] || STATUS_COLORS.draft;
            const date = new Date(post.updatedAt || post.createdAt).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric'
            });

            return (
              <div key={post._id} className="card" style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                    <Link href={post.status === 'published' ? `/post/${post.slug}` : `/write?edit=${post._id}`}>
                      <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text)' }}>{post.title}</span>
                    </Link>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: 600, padding: '0.15rem 0.5rem',
                      borderRadius: '999px', background: colors.bg, color: colors.text, border: `1px solid ${colors.border}`,
                    }}>
                      {post.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', display: 'flex', gap: '0.75rem' }}>
                    <span>Updated {date}</span>
                    {post.viewCount > 0 && <span>{post.viewCount} views</span>}
                    {post.commentCount > 0 && <span>{post.commentCount} comments</span>}
                    <span>{post.readingTimeMinutes || 1} min read</span>
                  </div>
                  <small>{post.metrics?.read || 0} signed-in readers | {post.metrics?.like || 0} likes | {post.metrics?.bookmark || 0} saves</small>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                  {post.status === 'draft' && (
                    <button onClick={() => handlePublish(post._id)} className="btn btn-ghost" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      Publish
                    </button>
                  )}
                  {post.status === 'published' && (
                    <Link href={`/post/${post.slug}`} className="btn btn-ghost" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      View
                    </Link>
                  )}
                  <Link href={`/write?edit=${post._id}`} className="btn btn-ghost" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                    Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(post._id)}
                    disabled={deleting === post._id}
                    style={{ background: 'none', color: 'var(--danger)', fontSize: '0.8rem', padding: '0.35rem 0.75rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}
                  >
                    {deleting === post._id ? '...' : 'Delete'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <nav style={{display:'flex', justifyContent:'space-between',marginTop:20}}>
        <button className="btn btn-ghost" disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
        <button className="btn btn-ghost" disabled={page>=pages} onClick={()=>setPage(page+1)}>Next</button>
      </nav>
    </div>
  );
}

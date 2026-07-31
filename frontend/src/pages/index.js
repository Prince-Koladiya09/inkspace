import { useState, useEffect } from 'react';
import { postsApi, tagsApi } from '../utils/api';
import PostCard from '../components/PostCard';
import Link from 'next/link';

export default function Home() {
  const [posts, setPosts]       = useState([]);
  const [tags, setTags]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [postsRes, tagsRes] = await Promise.all([
          postsApi.list({ page, limit: 10 }),
          tagsApi.list(),
        ]);
        setPosts(postsRes.data.data.posts);
        setTotalPages(postsRes.data.data.pagination.totalPages);
        setTags(tagsRes.data.data.tags.slice(0, 15));
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    }
    load();
  }, [page]);

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: '3rem', alignItems: 'start' }}>

        {/* Posts feed */}
        <div>
          <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Latest Articles</h1>
          </div>

          {loading ? (
            <div>
              {[1,2,3,4].map(i => (
                <div key={i} style={{ borderBottom: '1px solid var(--border)', padding: '1.75rem 0' }}>
                  <div className="skeleton" style={{ height: '14px', width: '120px', marginBottom: '0.75rem' }} />
                  <div className="skeleton" style={{ height: '22px', width: '80%', marginBottom: '0.5rem' }} />
                  <div className="skeleton" style={{ height: '14px', width: '60%', marginBottom: '0.75rem' }} />
                  <div className="skeleton" style={{ height: '12px', width: '40%' }} />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div style={{ padding: '3rem 0', textAlign: 'center', color: 'var(--text-3)' }}>
              <p style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>No articles yet.</p>
              <Link href="/write" className="btn btn-primary">Write the first one</Link>
            </div>
          ) : (
            <>
              {posts.map(post => <PostCard key={post._id} post={post} />)}

              {/* Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', padding: '2rem 0' }}>
                  <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1} className="btn btn-ghost">
                    ← Prev
                  </button>
                  <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.875rem', color: 'var(--text-2)', padding: '0 0.5rem' }}>
                    {page} / {totalPages}
                  </span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages} className="btn btn-ghost">
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar */}
        <aside style={{ position: 'sticky', top: '72px' }}>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-2)' }}>
              Popular Tags
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {tags.map(({ tag, count }) => (
                <Link key={tag} href={`/tag/${tag}`} className="tag">
                  {tag} <span style={{ color: 'var(--text-3)' }}>({count})</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="card" style={{ background: 'var(--bg-2)' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>Write for InkSpace</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-2)', marginBottom: '1rem', lineHeight: 1.6 }}>
              Share your knowledge with the community.
            </p>
            <Link href="/write" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              Start writing
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

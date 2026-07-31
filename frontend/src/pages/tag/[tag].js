import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { tagsApi } from '../../utils/api';
import PostCard from '../../components/PostCard';
import Link from 'next/link';

export default function TagPage() {
  const router = useRouter();
  const { tag } = router.query;
  const [posts, setPosts]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage]     = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]   = useState(0);

  useEffect(() => {
    if (!tag) return;
    setLoading(true);
    tagsApi.postsByTag(tag, { page, limit: 10 })
      .then(({ data }) => {
        setPosts(data.data.posts);
        setTotal(data.data.pagination.total);
        setTotalPages(data.data.pagination.totalPages);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [tag, page]);

  return (
    <div className="container" style={{ paddingTop: '2rem', maxWidth: '760px' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <Link href="/" style={{ fontSize: '0.85rem', color: 'var(--text-3)', display: 'inline-block', marginBottom: '1rem' }}>
          ← All articles
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span className="tag" style={{ fontSize: '1rem', padding: '0.4rem 1rem' }}>#{tag}</span>
          {!loading && <span style={{ color: 'var(--text-3)', fontSize: '0.875rem' }}>{total} article{total !== 1 ? 's' : ''}</span>}
        </div>
      </div>

      {loading ? (
        <div>
          {[1,2,3].map(i => (
            <div key={i} style={{ borderBottom: '1px solid var(--border)', padding: '1.75rem 0' }}>
              <div className="skeleton" style={{ height: '20px', width: '75%', marginBottom: '0.75rem' }} />
              <div className="skeleton" style={{ height: '14px', width: '55%' }} />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-2)' }}>
          <p>No articles tagged with #{tag} yet.</p>
        </div>
      ) : (
        <>
          {posts.map(post => <PostCard key={post._id} post={post} />)}
          {totalPages > 1 && (
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', padding: '2rem 0' }}>
              <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1} className="btn btn-ghost">← Prev</button>
              <span style={{ display:'flex', alignItems:'center', fontSize:'0.875rem', color:'var(--text-2)', padding:'0 0.5rem' }}>{page} / {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages,p+1))} disabled={page===totalPages} className="btn btn-ghost">Next →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

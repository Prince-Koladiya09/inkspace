import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { searchApi } from '../utils/api';
import Link from 'next/link';

export default function SearchPage() {
  const router = useRouter();
  const { q, tags } = router.query;
  const [results, setResults]   = useState([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(false);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    if (!q && !tags) return;
    setLoading(true);
    setPage(1);
    searchApi.search({ q, tags, page: 1, limit: 10 })
      .then(({ data }) => {
        setResults(data.data.hits);
        setTotal(data.data.total);
        setTotalPages(data.data.totalPages);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [q, tags]);

  useEffect(() => {
    if (!q && !tags) return;
    if (page === 1) return;
    setLoading(true);
    searchApi.search({ q, tags, page, limit: 10 })
      .then(({ data }) => {
        setResults(data.data.hits);
        setTotalPages(data.data.totalPages);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="container" style={{ paddingTop: '2rem', maxWidth: '760px' }}>
      {/* Search bar */}
      <form
        onSubmit={e => {
          e.preventDefault();
          const val = e.target.q.value.trim();
          if (val) router.push(`/search?q=${encodeURIComponent(val)}`);
        }}
        style={{ marginBottom: '2rem' }}
      >
        <input
          name="q"
          defaultValue={q || ''}
          placeholder="Search articles..."
          style={{ fontSize: '1rem', padding: '0.75rem 1rem' }}
          autoFocus
        />
      </form>

      {/* Results header */}
      {(q || tags) && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            {loading ? 'Searching...' : `${total} result${total !== 1 ? 's' : ''} for`}
            {q && !loading && <span style={{ color: 'var(--text-2)', fontWeight: 400 }}> "{q}"</span>}
          </h1>
        </div>
      )}

      {loading && (
        <div>
          {[1,2,3].map(i => (
            <div key={i} style={{ borderBottom: '1px solid var(--border)', padding: '1.5rem 0' }}>
              <div className="skeleton" style={{ height: '20px', width: '70%', marginBottom: '0.75rem' }} />
              <div className="skeleton" style={{ height: '14px', width: '90%', marginBottom: '0.5rem' }} />
              <div className="skeleton" style={{ height: '14px', width: '50%' }} />
            </div>
          ))}
        </div>
      )}

      {!loading && results.length === 0 && (q || tags) && (
        <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-2)' }}>
          <p style={{ fontSize: '1.05rem', marginBottom: '0.5rem' }}>No results found.</p>
          <p style={{ fontSize: '0.875rem' }}>Try different keywords or browse by tag.</p>
        </div>
      )}

      {!loading && results.map(hit => {
        const date = hit.publishedAt
          ? new Date(hit.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : '';

        return (
          <article key={hit.postId} style={{ borderBottom: '1px solid var(--border)', padding: '1.5rem 0' }}>
            {/* Tags */}
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.6rem', flexWrap: 'wrap' }}>
              {hit.tags?.slice(0, 3).map(tag => (
                <Link key={tag} href={`/tag/${tag}`} className="tag">{tag}</Link>
              ))}
            </div>

            {/* Title with highlight */}
            <Link href={`/post/${hit.slug}`}>
              <h2
                style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.4rem', lineHeight: 1.35, color: 'var(--text)' }}
                dangerouslySetInnerHTML={{
                  __html: hit.highlight?.title?.[0] || hit.title
                }}
              />
            </Link>

            {/* Excerpt with highlight */}
            {(hit.highlight?.excerpt?.[0] || hit.excerpt) && (
              <p
                style={{ fontSize: '0.875rem', color: 'var(--text-2)', lineHeight: 1.6, marginBottom: '0.6rem' }}
                dangerouslySetInnerHTML={{
                  __html: hit.highlight?.excerpt?.[0] || hit.excerpt
                }}
              />
            )}

            {/* Meta */}
            <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', display: 'flex', gap: '0.75rem' }}>
              <span>@{hit.authorUsername}</span>
              {date && <span>{date}</span>}
              {hit.score && <span style={{ color: 'var(--text-3)' }}>Score: {hit.score?.toFixed(2)}</span>}
            </div>
          </article>
        );
      })}

      {/* Pagination */}
      {totalPages > 1 && !loading && (
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', padding: '2rem 0' }}>
          <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1} className="btn btn-ghost">← Prev</button>
          <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.875rem', color: 'var(--text-2)', padding: '0 0.5rem' }}>
            {page} / {totalPages}
          </span>
          <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages} className="btn btn-ghost">Next →</button>
        </div>
      )}

      {/* Highlight style */}
      <style>{`mark { background: rgba(255,220,0,0.35); color: inherit; border-radius: 2px; padding: 0 2px; }`}</style>
    </div>
  );
}

import Link from 'next/link';

export default function PostCard({ post }) {
  const date = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  return (
    <article style={{
      borderBottom: '1px solid var(--border)',
      padding: '1.75rem 0',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.5rem', alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          {/* Author + date */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <div style={{
              width: '22px', height: '22px', borderRadius: '50%',
              background: 'var(--bg-3)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-2)',
            }}>
              {(post.authorName || post.authorUsername || 'U')[0].toUpperCase()}
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>
              {post.authorName || post.authorUsername}
            </span>
            {date && (
              <>
                <span style={{ color: 'var(--border)' }}>·</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>{date}</span>
              </>
            )}
          </div>

          {/* Title */}
          <Link href={`/post/${post.slug}`}>
            <h2 style={{
              fontSize: '1.15rem',
              fontWeight: 700,
              lineHeight: 1.35,
              marginBottom: '0.4rem',
              color: 'var(--text)',
              letterSpacing: '-0.01em',
            }}>
              {post.title}
            </h2>
          </Link>

          {/* Excerpt */}
          {post.excerpt && (
            <p style={{
              fontSize: '0.9rem',
              color: 'var(--text-2)',
              lineHeight: 1.6,
              marginBottom: '0.75rem',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}>
              {post.excerpt}
            </p>
          )}

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {post.tags?.slice(0, 3).map(tag => (
              <Link key={tag} href={`/tag/${tag}`} className="tag">{tag}</Link>
            ))}
            <span style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginLeft: 'auto' }}>
              {post.readingTimeMinutes || 1} min read
            </span>
            {post.viewCount > 0 && (
              <span style={{ color: 'var(--text-3)', fontSize: '0.78rem' }}>
                · {post.viewCount} views
              </span>
            )}
          </div>
        </div>

        {/* Cover image */}
        {post.coverImageUrl && (
          <div style={{
            width: '100px', height: '70px', flexShrink: 0,
            borderRadius: 'var(--radius)', overflow: 'hidden',
            background: 'var(--bg-2)',
          }}>
            <img src={post.coverImageUrl} alt={post.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}
      </div>
    </article>
  );
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { authApi, postsApi } from '../../utils/api';
import PostCard from '../../components/PostCard';

export default function ProfilePage() {
  const router = useRouter();
  const { username } = router.query;
  const [profile, setProfile] = useState(null);
  const [posts, setPosts]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    Promise.all([
      authApi.me().catch(() => null),
      fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/users/${username}/profile`)
        .then(r => r.json()),
      fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/api/posts?author=${username}&limit=20`)
        .then(r => r.json()),
    ])
    .then(([, profileRes, postsRes]) => {
      if (!profileRes.success) { setError('User not found.'); return; }
      setProfile(profileRes.data.user);
      setPosts(postsRes.data?.posts || []);
    })
    .catch(() => setError('Failed to load profile.'))
    .finally(() => setLoading(false));
  }, [username]);

  if (loading) return (
    <div className="container" style={{ paddingTop: '3rem', maxWidth: '760px' }}>
      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', marginBottom: '2rem' }}>
        <div className="skeleton" style={{ width: '72px', height: '72px', borderRadius: '50%' }} />
        <div>
          <div className="skeleton" style={{ height: '20px', width: '140px', marginBottom: '0.5rem' }} />
          <div className="skeleton" style={{ height: '14px', width: '200px' }} />
        </div>
      </div>
    </div>
  );

  if (error) return (
    <div className="container" style={{ paddingTop: '3rem', textAlign: 'center', color: 'var(--text-2)' }}>
      <p>{error}</p>
    </div>
  );

  if (!profile) return null;

  const joinDate = new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="container" style={{ paddingTop: '2.5rem', maxWidth: '760px' }}>
      {/* Profile header */}
      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', marginBottom: '2.5rem', paddingBottom: '2.5rem', borderBottom: '1px solid var(--border)' }}>
        <div style={{
          width: '72px', height: '72px', borderRadius: '50%', flexShrink: 0,
          background: 'var(--bg-3)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1.75rem', fontWeight: 700, color: 'var(--text)',
        }}>
          {(profile.full_name || profile.username || 'U')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '0.15rem', letterSpacing: '-0.01em' }}>
            {profile.full_name || profile.username}
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-3)', marginBottom: '0.6rem' }}>
            @{profile.username} · {profile.role} · Joined {joinDate}
          </p>
          {profile.bio && (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-2)', lineHeight: 1.6 }}>{profile.bio}</p>
          )}
          <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--text-3)' }}>
            {posts.length} article{posts.length !== 1 ? 's' : ''} published
          </div>
        </div>
      </div>

      {/* Posts */}
      <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-2)' }}>
        Articles by {profile.full_name || profile.username}
      </h2>

      {posts.length === 0 ? (
        <p style={{ color: 'var(--text-3)', fontSize: '0.9rem' }}>No published articles yet.</p>
      ) : (
        posts.map(post => <PostCard key={post._id} post={post} />)
      )}
    </div>
  );
}

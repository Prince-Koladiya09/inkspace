import Markdown from 'react-markdown';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { postsApi, mediaApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';

import {Heading} from '../components/Journal';
import {ImagePlus,Clock3,Send,History,Settings2} from 'lucide-react';

export default function WritePage() {
  const [preview,setPreview]=useState(false);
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

  const [revisions, setRevisions] = useState([]);
  const [loaded, setLoaded] = useState('');
  const [dirty, setDirty] = useState(false);
  const key = user && router.isReady ? 'draft:' + user.id + ':' + (edit || 'new') : '';

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    async function load() {
      const post = edit ? (await postsApi.editable(edit)).data.data.post : {};
      if (cancelled) return;
      const backup = JSON.parse(localStorage.getItem(key) || 'null');
      setRevisions(post.revisions || []);
      setForm(backup?.form || {
        title: post.title || '', body: post.body || '', excerpt: post.excerpt || '',
        tags: post.tags?.join(', ') || '', status: post.status || 'draft',
        coverImageUrl: post.coverImageUrl || ''
      });
      const date = post.scheduledAt && new Date(post.scheduledAt);
      setSchedule(backup?.schedule ?? (date ?
        new Date(date - date.getTimezoneOffset()*60000).toISOString().slice(0,16) : ''));
      setDirty(false);
      setSaved(backup ? 'Recovered a local draft. Review before saving.' : '');
      setLoaded(key);
    }
    load().catch(() => setError('Could not open article'));
    return () => { cancelled = true; };
  }, [key, edit]);

  useEffect(() => {
    if (!dirty || !key || key !== loaded || saving) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify({ form, schedule }));
        setSaved('Draft saved on this device');
      } catch { setError('Local storage unavailable. Save manually.'); }
    }, 600);
    return () => clearTimeout(timer);
  }, [form, schedule, key, loaded, dirty, saving]);

  function change(update) {
    setDirty(true);
    setForm(update);
  }

  useEffect(()=>{
    if(!loading&&!user)router.replace('/login?next=/write');
  },[user,loading,router]);
  if (!user) {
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
      change(f => ({ ...f, coverImageUrl: data.data.url }));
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
        coverImageUrl: form.coverImageUrl || null,
      };

      if (edit) {
        await postsApi.update(edit, payload);
        setSaved('Saved!');
      } else {
        const { data } = await postsApi.create(payload);
        setSaved(status === 'published' ? 'Published!' : 'Draft saved!');
        if (status === 'draft') await router.replace('/write?edit=' + data.data.post._id);
        if (status === 'published') {
          await router.push(`/post/${data.data.post.slug}`);
        }
      }
      setDirty(false);
      localStorage.removeItem(key);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  }

  const locked=saving||uploading||!key||loaded!==key;
  const words=form.body.trim().split(/\s+/).filter(Boolean).length;
  return <main className="wrap editor">
    <Heading label="Writer’s desk" title={edit?'Edit article':'New article'}>
      <div className="row">
        <button onClick={()=>handleSave('draft')} disabled={locked} className="btn btn-ghost">Save draft</button>
        <button onClick={()=>handleSave('published')} disabled={locked} className="btn btn-primary"><Send/>{saving?'Saving…':'Publish'}</button>
      </div>
    </Heading>
    {error&&<p className="alert alert-error" role="alert">{error}</p>}
    {saved&&<p className="alert" role="status">{saved}</p>}
    <fieldset disabled={locked} className="columns">
      <section className="panel manuscript">
        <div className="row tools">
          <button aria-pressed={!preview} onClick={()=>setPreview(false)}>Write</button>
          <button aria-pressed={preview} onClick={()=>setPreview(true)}>Preview</button>
          <small>{words} words · {Math.max(1,Math.ceil(words/200))} min read</small>
        </div>
        {preview?<article className="article-body"><h1>{form.title||'Untitled'}</h1><Markdown skipHtml>{form.body||'No text yet.'}</Markdown></article>:
          <><input aria-label="Article title" value={form.title} placeholder="Article title" onChange={e=>change({...form,title:e.target.value})}/>
            <textarea aria-label="Article body" rows={15} value={form.body} onChange={e=>change({...form,body:e.target.value})} placeholder="Start writing in Markdown…"/></>}
      </section>
      <aside className="stack">
        <div className="panel block stack">
          <h3 className="row"><Settings2/>Article details</h3>
          {form.coverImageUrl?<div className="stack">
            <img className="reader-cover" src={form.coverImageUrl} alt="Cover"/>
            <button className="danger" onClick={()=>change({...form,coverImageUrl:''})}>Remove cover</button>
          </div>:<label className="upload"><ImagePlus/>{uploading?'Uploading…':'Add cover image'}
            <input aria-label="Add cover image" type="file" accept="image/*" onChange={handleImageUpload}/></label>}
          <label>Excerpt<textarea value={form.excerpt} onChange={e=>change({...form,excerpt:e.target.value})} rows={3} placeholder="A short summary"/></label>
          <label>Tags<input value={form.tags} onChange={e=>change({...form,tags:e.target.value})} placeholder="Separate with commas"/></label>
          <label>Schedule draft<input type="datetime-local" value={schedule} onChange={e=>{setDirty(true);setSchedule(e.target.value);}}/></label>
          <small>Save a draft with a date to publish automatically in your local time.</small>
        </div>
        {!!revisions.length&&<details className="panel block">
          <summary>Previous versions</summary>
          {revisions.map(rev=><button className="revision" key={rev._id} onClick={()=>{setPreview(false);change({...form,body:rev.body});}}>
            <History/>Restore text from {new Date(rev.savedAt).toLocaleString()}
          </button>)}
        </details>}
      </aside>
    </fieldset>
  </main>;
}

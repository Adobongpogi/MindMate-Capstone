import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Edit,
  ExternalLink,
  FileText,
  Filter,
  Link as LinkIcon,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  Video,
  Wind,
} from 'lucide-react';
import {
  createSageResource,
  createSageTip,
  createVideo,
  deleteSageResource,
  deleteSageTip,
  deleteVideo,
  importExistingAppContent,
  subscribeSageDailyTips,
  subscribeSageResources,
  subscribeVideos,
  updateSageResource,
  updateSageTip,
  updateVideo,
} from './firestoreVideos';
import { ConfirmModal } from './uiActions';

const CONTENT_TYPES = ['All', 'Self-Help Videos', 'Daily Tips', 'Breathing Exercises', 'Mental Health Resources', 'Motivational Messages', 'External Support Links'];
const STATUS_OPTIONS = ['Active', 'Inactive'];

function fmtDate(value) {
  try {
    const date = typeof value?.toDate === 'function' ? value.toDate() : value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch (_) {
    return '-';
  }
}

function typeIcon(type) {
  if (type === 'Self-Help Videos') return Video;
  if (type === 'Daily Tips') return BookOpen;
  if (type === 'Breathing Exercises') return Wind;
  if (type === 'Motivational Messages') return FileText;
  return LinkIcon;
}

export default function VideoLibraryPage() {
  const [videos, setVideos] = useState([]);
  const [tips, setTips] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [cardFilter, setCardFilter] = useState('total');
  const [sortBy, setSortBy] = useState('newest');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const showFeedback = (message) => {
    setFeedback(message);
    setTimeout(() => setFeedback(null), 3500);
  };

  const selectCardFilter = (key) => {
    setCardFilter(key);
    setTypeFilter('All');
    setStatusFilter('All');
  };

  useEffect(() => {
    const unsubs = [
      subscribeVideos((data) => {
        setVideos(data || []);
        setLoading(false);
      }, () => setLoading(false)),
      subscribeSageDailyTips((data) => setTips(data || [])),
      subscribeSageResources((data) => setResources(data || [])),
    ];
    return () => unsubs.forEach((unsub) => unsub?.());
  }, []);

  const content = useMemo(() => {
    const videoItems = videos.map((item) => ({ ...item, contentType: 'Self-Help Videos', collectionType: 'video' }));
    const tipItems = tips.map((item) => ({ ...item, description: item.text, contentType: 'Daily Tips', collectionType: 'tip' }));
    const resourceItems = resources.map((item) => ({
      ...item,
      contentType: item.resourceType || 'Mental Health Resources',
      collectionType: 'resource',
    }));
    return [...videoItems, ...tipItems, ...resourceItems];
  }, [videos, tips, resources]);

  const selectedCard = useMemo(() => {
    const labels = {
      total: 'Total Content',
      videos: 'Active Videos',
      tips: 'Active Daily Tips',
      resources: 'Active Resources',
    };
    return labels[cardFilter] || labels.total;
  }, [cardFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return content
      .filter((item) => {
        const matchesSearch =
          !q ||
          [item.title, item.description, item.text, item.category, item.url, item.youtubeLink]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(q));
        const matchesType = typeFilter === 'All' || item.contentType === typeFilter;
        const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
        const matchesCard =
          cardFilter === 'total' ||
          (cardFilter === 'videos' && item.collectionType === 'video' && item.status === 'Active') ||
          (cardFilter === 'tips' && item.collectionType === 'tip' && item.status === 'Active') ||
          (cardFilter === 'resources' && item.collectionType === 'resource' && item.status === 'Active');
        return matchesSearch && matchesType && matchesStatus && matchesCard;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
        const ta = a.createdAt?.toMillis?.() || new Date(a.createdAt || 0).getTime() || 0;
        const tb = b.createdAt?.toMillis?.() || new Date(b.createdAt || 0).getTime() || 0;
        return sortBy === 'oldest' ? ta - tb : tb - ta;
      });
  }, [content, search, typeFilter, statusFilter, cardFilter, sortBy]);

  const stats = [
    { key: 'total', title: 'Total Content', value: content.length, sub: 'All Sage content', icon: BookOpen, color: 'bg-green-50 text-green-700' },
    { key: 'videos', title: 'Active Videos', value: videos.filter((v) => v.status === 'Active').length, sub: 'Self-help videos', icon: Video, color: 'bg-blue-50 text-blue-700' },
    { key: 'tips', title: 'Active Daily Tips', value: tips.filter((t) => t.status === 'Active').length, sub: 'Firestore tips', icon: FileText, color: 'bg-purple-50 text-purple-700' },
    { key: 'resources', title: 'Active Resources', value: resources.filter((r) => r.status === 'Active').length, sub: 'Links and hotlines', icon: LinkIcon, color: 'bg-amber-50 text-amber-700' },
  ];

  const openCreate = (kind) => {
    setSelected(null);
    setForm({
      status: 'Active',
      contentType: kind,
      category: kind === 'Daily Tips' ? 'Daily Tips' : kind === 'Self-Help Videos' ? 'General Wellness' : 'Resources',
      resourceType: kind === 'Breathing Exercises' || kind === 'Motivational Messages' || kind === 'External Support Links' ? kind : 'Mental Health Resources',
    });
    setModal(kind === 'Self-Help Videos' ? 'video' : kind === 'Daily Tips' ? 'tip' : 'resource');
  };

  const openEdit = (item) => {
    setSelected(item);
    setForm(item);
    setModal(item.collectionType);
  };

  const saveContent = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (modal === 'video') {
        selected ? await updateVideo(selected.id, form) : await createVideo(form);
      } else if (modal === 'tip') {
        selected ? await updateSageTip(selected.id, form) : await createSageTip(form);
      } else if (modal === 'resource') {
        selected ? await updateSageResource(selected.id, form) : await createSageResource(form);
      }
      showFeedback('Sage content saved.');
      setModal(null);
      setSelected(null);
      setForm({});
    } catch (err) {
      console.error('save Sage content failed:', err);
      showFeedback('Unable to save Sage content.');
    } finally {
      setSaving(false);
    }
  };

  const deleteContent = (item) => {
    setConfirmAction({
      title: 'Delete Sage content?',
      message: `Delete "${item.title}" from Sage Content Library? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
      run: async () => {
        if (item.collectionType === 'video') await deleteVideo(item.id);
        else if (item.collectionType === 'tip') await deleteSageTip(item.id);
        else await deleteSageResource(item.id);
        showFeedback('Sage content deleted.');
      },
    });
  };

  const toggleContent = async (item) => {
    const status = item.status === 'Active' ? 'Inactive' : 'Active';
    if (item.collectionType === 'video') await updateVideo(item.id, { status });
    else if (item.collectionType === 'tip') await updateSageTip(item.id, { status });
    else await updateSageResource(item.id, { status });
  };

  const importFallbackContent = async () => {
    setImporting(true);
    try {
      const result = await importExistingAppContent();
      showFeedback(`Imported ${result.imported} content item${result.imported === 1 ? '' : 's'}. Skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}.`);
    } catch (err) {
      console.error('import Sage fallback content failed:', err);
      showFeedback('Unable to import existing app content.');
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center text-sm font-semibold text-slate-500">Loading Sage content...</div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {feedback && <div className="rounded-2xl bg-green-600 px-4 py-3 text-sm font-semibold text-white">{feedback}</div>}

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-green-50 p-3 text-green-700"><BookOpen className="h-6 w-6" /></div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">Sage Content Library</h1>
            <p className="mt-1 text-xs font-semibold text-slate-400">Manage chatbot videos, daily tips, exercises, support links, and wellness resources.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={importFallbackContent}
            disabled={importing}
            className="flex items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-xs font-bold text-green-700 hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UploadCloud className="h-3.5 w-3.5" /> {importing ? 'Importing...' : 'Import Existing App Content'}
          </button>
          <button onClick={() => openCreate('Self-Help Videos')} className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-green-700"><Plus className="h-3.5 w-3.5" /> Add Content</button>
          <button onClick={() => window.print()} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">Export</button>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ key, title, value, sub, icon: Icon, color }) => (
          <button
            key={title}
            type="button"
            onClick={() => selectCardFilter(key)}
            aria-pressed={cardFilter === key}
            className={`group rounded-2xl border p-5 text-left shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-green-300 hover:shadow-lg active:translate-y-0 active:scale-[0.99] ${
              cardFilter === key
                ? 'border-green-400 bg-green-50/80 shadow-lg shadow-green-100'
                : 'border-slate-100 bg-white'
            }`}
          >
            <div className={`mb-3 inline-flex rounded-2xl p-3 transition group-hover:scale-105 ${cardFilter === key ? 'bg-white text-green-700' : color}`}><Icon className="h-5 w-5" /></div>
            <p className="text-2xl font-extrabold text-slate-800">{value}</p>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${cardFilter === key ? 'text-green-700' : 'text-slate-400'}`}>{title}</p>
            <p className="mt-1 text-xs text-slate-400">{sub}</p>
          </button>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-soft">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Sage content..." className="w-full rounded-xl border border-slate-100 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-semibold outline-none focus:border-green-300 focus:bg-white" />
          </div>
          <Select value={typeFilter} onChange={(value) => { setTypeFilter(value); setCardFilter('total'); }} options={CONTENT_TYPES} />
          <Select value={statusFilter} onChange={(value) => { setStatusFilter(value); setCardFilter('total'); }} options={['All', ...STATUS_OPTIONS]} />
          <Select value={sortBy} onChange={setSortBy} options={['newest', 'oldest', 'title']} />
          <button onClick={() => { setSearch(''); setTypeFilter('All'); setStatusFilter('All'); setCardFilter('total'); }} className="flex items-center justify-center rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-green-700"><Filter className="h-4 w-4" /></button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_17rem]">
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
          <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-800">Showing: {selectedCard}</h2>
              <p className="text-xs font-semibold text-slate-400">{filtered.length} content item{filtered.length === 1 ? '' : 's'} found</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-4">Content</th>
                  <th className="px-5 py-4">Type</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Date Added</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-12 text-center font-semibold text-slate-400">No Sage content found.</td></tr>
                ) : filtered.map((item) => {
                  const Icon = typeIcon(item.contentType);
                  return (
                    <tr key={`${item.collectionType}-${item.id}`} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {item.thumbnail ? <img src={item.thumbnail} alt="" className="h-14 w-24 rounded-xl object-cover" /> : <div className="flex h-14 w-24 items-center justify-center rounded-xl bg-slate-50 text-green-600"><Icon className="h-6 w-6" /></div>}
                          <div className="min-w-0">
                            <p className="font-extrabold text-slate-800">{item.title}</p>
                            <p className="mt-1 line-clamp-2 max-w-md text-slate-500">{item.description || item.text || item.url || item.youtubeLink}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4"><span className="rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-700">{item.contentType}</span></td>
                      <td className="px-5 py-4 font-semibold text-slate-600">{item.category}</td>
                      <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${item.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{item.status}</span></td>
                      <td className="px-5 py-4 text-slate-500">{fmtDate(item.createdAt)}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {(item.url || item.youtubeLink) && <a href={item.url || item.youtubeLink} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-100 p-2 text-slate-500 hover:text-green-700"><ExternalLink className="h-4 w-4" /></a>}
                          <button onClick={() => openEdit(item)} className="rounded-lg border border-slate-100 p-2 text-slate-500 hover:text-blue-700"><Edit className="h-4 w-4" /></button>
                          <button onClick={() => toggleContent(item)} className={`h-8 w-12 rounded-full p-1 transition ${item.status === 'Active' ? 'bg-green-500' : 'bg-slate-300'}`}><span className={`block h-6 w-6 rounded-full bg-white transition ${item.status === 'Active' ? 'translate-x-4' : ''}`} /></button>
                          <button onClick={() => deleteContent(item)} className="rounded-lg border border-red-100 p-2 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h3 className="font-extrabold text-slate-800">Content Types</h3>
            <div className="mt-4 space-y-2 text-xs font-semibold text-slate-600">
              {CONTENT_TYPES.filter(t => t !== 'All').map((type) => <button key={type} onClick={() => { setTypeFilter(type); setCardFilter('total'); }} className="flex w-full items-center justify-between rounded-xl px-2 py-2 hover:bg-slate-50"><span>{type}</span><span>{content.filter(c => c.contentType === type).length}</span></button>)}
            </div>
          </div>
          <div className="rounded-2xl border border-green-100 bg-green-50 p-5 text-xs text-green-900">
            <h3 className="font-extrabold">About Sage Content</h3>
            <p className="mt-2 leading-relaxed">Active content appears in the student Sage Assistant. Use this library for videos, daily tips, support links, breathing exercises, and motivational messages.</p>
          </div>
        </aside>
      </section>

      {modal && (
        <Modal title={selected ? 'Edit Sage Content' : 'Add Sage Content'} onClose={() => setModal(null)}>
          <form onSubmit={saveContent} className="space-y-3">
            <Select label="Content Type" value={form.contentType || (modal === 'video' ? 'Self-Help Videos' : modal === 'tip' ? 'Daily Tips' : 'Mental Health Resources')} onChange={(value) => {
              if (value === 'Self-Help Videos') setModal('video');
              else if (value === 'Daily Tips') setModal('tip');
              else setModal('resource');
              setForm({ ...form, contentType: value, resourceType: value });
            }} options={CONTENT_TYPES.filter(t => t !== 'All')} />
            <Input label="Title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} required />
            {modal === 'tip' ? (
              <TextArea label="Tip Message" value={form.text || form.message} onChange={(value) => setForm({ ...form, text: value })} required />
            ) : (
              <TextArea label="Description" value={form.description} onChange={(value) => setForm({ ...form, description: value })} />
            )}
            {modal === 'video' && <Input label="YouTube URL" value={form.youtubeLink || form.url} onChange={(value) => setForm({ ...form, youtubeLink: value, url: value })} required />}
            {modal === 'video' && <Input label="Thumbnail URL" value={form.thumbnail} onChange={(value) => setForm({ ...form, thumbnail: value })} />}
            {modal === 'resource' && <Input label="Resource URL" value={form.url} onChange={(value) => setForm({ ...form, url: value })} />}
            {modal === 'resource' && <Input label="Phone / Hotline" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />}
            <Input label="Category" value={form.category} onChange={(value) => setForm({ ...form, category: value })} />
            <Select label="Active Status" value={form.status || 'Active'} onChange={(value) => setForm({ ...form, status: value })} options={STATUS_OPTIONS} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-green-600 px-5 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save Content'}</button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        danger={confirmAction?.danger}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          setSaving(true);
          try { await confirmAction?.run?.(); setConfirmAction(null); }
          finally { setSaving(false); }
        }}
        loading={saving}
      />
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="block text-xs font-bold text-slate-500">
      {label && <span className="mb-1 block uppercase tracking-wider">{label}</span>}
      <select value={value || options[0]} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-green-300 focus:bg-white">
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function Input({ label, value, onChange, required = false }) {
  return (
    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
      <span className="mb-1 block">{label}</span>
      <input required={required} value={value || ''} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-green-300 focus:bg-white" />
    </label>
  );
}

function TextArea({ label, value, onChange, required = false }) {
  return (
    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
      <span className="mb-1 block">{label}</span>
      <textarea required={required} rows={4} value={value || ''} onChange={(e) => onChange(e.target.value)} className="w-full resize-none rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-green-300 focus:bg-white" />
    </label>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-100 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h3 className="font-extrabold text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">Close</button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

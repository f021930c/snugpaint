import { useEffect, useState } from 'react';
import { ArrowLeft, FolderSync, Lock, LogOut, Trash2, Upload } from 'lucide-react';
import type { Catalog } from '../types';

interface AdminPageProps {
  onBack: () => void;
  onCatalogChanged: () => void;
}

export function AdminPage({ onBack, onCatalogChanged }: AdminPageProps) {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [bookTitle, setBookTitle] = useState('My Uploads');
  const [bookColor, setBookColor] = useState('#FF7A59');
  const [pageTitle, setPageTitle] = useState('');
  const [firstPageIsCover, setFirstPageIsCover] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStatusAndCatalog = async () => {
    try {
      const [sRes, cRes] = await Promise.all([fetch('/api/admin/status'), fetch('/api/catalog', { cache: 'no-cache' })]);
      const sData = await sRes.json();
      setAuthed(Boolean(sData.authenticated));
      if (cRes.ok) setCatalog(await cRes.json());
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadStatusAndCatalog();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAuthed(true);
      setPassword('');
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.detail || 'Invalid password');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthed(false);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    setStatusMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('book_title', bookTitle);
      fd.append('book_color', bookColor);
      fd.append('page_title', pageTitle);
      fd.append('first_page_is_cover', String(firstPageIsCover));
      if (referenceFile) fd.append('reference', referenceFile);

      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Upload failed');
      } else {
        setStatusMsg(`Added ${data.added} page(s) to "${bookTitle}"! Devices will auto-sync when online.`);
        setFile(null);
        setReferenceFile(null);
        setPageTitle('');
        await loadStatusAndCatalog();
        onCatalogChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleScanInbox = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/admin/scan-inbox', { method: 'POST' });
      const data = await res.json();
      setStatusMsg(`Inbox scan complete: ${data.ingested || 0} new page(s) imported from data/inbox/.`);
      await loadStatusAndCatalog();
      onCatalogChanged();
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (pageId: string) => {
    const res = await fetch(`/api/admin/pages/${encodeURIComponent(pageId)}`, { method: 'DELETE' });
    if (res.ok) {
      setStatusMsg('Page withdrawn from catalog (existing saved drawings on kids’ devices remain safe).');
      await loadStatusAndCatalog();
      onCatalogChanged();
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 select-text">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-black">Admin — Colouring Library</h1>
        </div>
        {authed && (
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        )}
      </header>

      <main className="mx-auto max-w-3xl p-4 sm:p-6 space-y-6">
        {checking ? (
          <p className="text-sm text-slate-500">Checking session…</p>
        ) : !authed ? (
          <form onSubmit={handleLogin} className="mx-auto max-w-sm rounded-3xl bg-white p-6 shadow ring-1 ring-slate-200 space-y-4">
            <div className="flex items-center gap-2 text-slate-800">
              <Lock className="h-5 w-5 text-orange-500" />
              <h2 className="text-lg font-black">Admin Sign In</h2>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
              required
            />
            {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-extrabold text-white hover:bg-orange-600"
            >
              Unlock Admin
            </button>
          </form>
        ) : (
          <>
            {statusMsg && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-800">
                {statusMsg}
              </div>
            )}
            {error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                {error}
              </div>
            )}

            {/* Upload Form */}
            <form onSubmit={handleUpload} className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black flex items-center gap-2">
                  <Upload className="h-5 w-5 text-orange-500" /> Upload PNG / JPG / WebP / PDF
                </h2>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleScanInbox}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100"
                >
                  <FolderSync className="h-4 w-4" /> Scan data/inbox/
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-slate-600">
                  Book / Category Name
                  <input
                    type="text"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    required
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Page Title (optional for PDFs)
                  <input
                    type="text"
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="e.g. Happy Dinosaur"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <label className="block text-xs font-bold text-slate-600">
                  Drawing Image or Multi-Page PDF *
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full text-xs text-slate-700"
                    required
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Optional Coloured &ldquo;Peek&rdquo; Reference
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={(e) => setReferenceFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full text-xs text-slate-700"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={firstPageIsCover}
                    onChange={(e) => setFirstPageIsCover(e.target.checked)}
                  />
                  For PDFs: treat Page 1 as Book Cover
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  Book Accent
                  <input type="color" value={bookColor} onChange={(e) => setBookColor(e.target.value)} />
                </label>
              </div>

              <button
                type="submit"
                disabled={busy || !file}
                className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow hover:bg-orange-600 disabled:opacity-50"
              >
                {busy ? 'Processing & Hashing…' : 'Upload & Publish'}
              </button>
            </form>

            {/* Current Catalog */}
            <div className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
              <h2 className="text-base font-black mb-3">
                Published Pages ({catalog?.pages.filter((p) => !p.withdrawn).length || 0})
              </h2>
              <div className="divide-y divide-slate-100">
                {catalog?.pages
                  .filter((p) => !p.withdrawn)
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={p.thumbUrl} alt={p.title} className="h-12 w-10 rounded-lg border object-contain bg-white" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{p.title}</p>
                          <p className="text-xs text-slate-500">{p.bookId} · v{p.version}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleWithdraw(p.id)}
                        className="rounded-xl bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                        title="Withdraw page"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ExternalLink, Newspaper, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { relTime, useApi } from '../lib/hooks';
import { Card, cx, DataBadge, Empty, ErrorBox, PageHeader, Spinner, Tabs } from '../components/ui';

export default function Updates() {
  const { user } = useAuth();
  const [kind, setKind] = useState<'all' | 'announcement' | 'news' | 'rulebook-change'>('all');
  const { data, error, loading, reload } = useApi<any>(`/rules/updates${kind === 'all' ? '' : `?kind=${kind}`}`, [kind]);
  const status = useApi<any>('/rules/sync/status');
  const [syncing, setSyncing] = useState(false);
  const runSync = async () => { setSyncing(true); try { await api('/rules/sync/run', { body: {} }); reload(); status.reload(); } catch (e) { alert((e as Error).message); } finally { setSyncing(false); } };

  return (
    <div>
      <PageHeader icon={<Newspaper className="h-7 w-7" />} title="Live Archery Updates" subtitle="Official announcements, news and rulebook-page changes — fetched from official sources, never invented."
        actions={<>{user?.role === 'admin' && <button className="btn-ghost btn-sm" disabled={syncing} onClick={runSync}><RefreshCw className={cx('h-3.5 w-3.5', syncing && 'animate-spin')} />Sync now</button>}<Link to="/calendar" className="btn-ghost btn-sm">Competition calendar →</Link></>} />

      <Card className="mb-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-white">Source status</h2><span className="text-xs text-ink-500">Scheduled sync: {status.data?.schedule ?? '—'} {status.data && !status.data.enabled && '(disabled)'}</span></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(status.data?.sources ?? []).map((s: any) => (
            <a key={s.source} href={s.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-xs hover:border-white/15">
              <div className="flex items-center gap-1.5 font-semibold text-white">{s.status === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> : <AlertTriangle className="h-3.5 w-3.5 text-orange-300" />}{s.label}</div>
              <div className="mt-1 text-ink-400">{s.status === 'ok' ? `Verified ${relTime(s.lastSuccessAt)}` : `Last attempt ${relTime(s.lastAttemptAt)} failed: ${s.error}`}</div>
              {s.status !== 'ok' && s.lastSuccessAt && <div className="text-ink-500">Last success {relTime(s.lastSuccessAt)}</div>}
            </a>
          ))}
          {status.data?.sources?.length === 0 && <p className="text-sm text-ink-400">Official sources have not been checked yet. The first sync runs shortly after the server starts.</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-ink-500"><DataBadge type="synced" /> periodically synchronised · <DataBadge type="educational" /> manually maintained lessons & rule summaries</div>
      </Card>

      <Tabs value={kind} onChange={setKind} tabs={[{ value: 'all', label: 'All' }, { value: 'announcement', label: 'Rules & announcements' }, { value: 'news', label: 'News' }, { value: 'rulebook-change', label: 'Rulebook page changes' }]} />
      {loading ? <Spinner /> : error ? <ErrorBox error={error} onRetry={reload} /> : data.updates.length === 0 ? <Empty icon={<Newspaper className="h-8 w-8" />} title="Nothing here yet" body="Updates appear after the next successful synchronisation with official sources." /> : (
        <div className="grid gap-2">
          {data.updates.map((u: any) => (
            <a key={u._id} href={u.url} target="_blank" rel="noopener noreferrer" className="card flex items-start gap-3 p-4 hover:border-gold-400/30">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2"><span className={cx('chip', u.kind === 'rulebook-change' ? 'bg-orange-400/15 text-orange-300' : u.kind === 'announcement' ? 'bg-gold-400/15 text-gold-300' : 'bg-white/10 text-ink-300')}>{u.kind.replace('-', ' ')}</span><DataBadge type={u.dataType} /></div>
                <div className="font-medium text-white">{u.title}</div>
                {u.summary && <div className="mt-0.5 text-sm text-ink-400">{u.summary}</div>}
                <div className="mt-1 text-[11px] text-ink-500">Source: {u.source.startsWith('worldarchery') || u.source.startsWith('wa') ? 'World Archery' : 'Indian archery portal'} · detected {relTime(u.detectedAt)}</div>
              </div>
              <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-ink-500" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

import clsx from 'clsx'
import { Columns3, LayoutGrid, List, RefreshCw, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompetitorProfile, CompetitorSwitcher, CompetitorTable, EditCompetitorsDialog } from '../../components/research/CompetitorPanel'
import { BoardView, CardsView, ListView, TableView } from '../../components/research/ResearchViews'
import ViewSwitcher from '../../components/ui/ViewSwitcher'
import PageHeader from '../../components/ui/PageHeader'
import SampleNote from '../../components/ui/SampleNote'
import { DEMO } from '../../config/demo'
import { channelById } from '../../config/platforms'
import { COLLECTED_ON, competitorPosts } from '../../data/competitors'
import { samplePosts } from '../../data/competitorSamples'
import { researchItems, researchTabs } from '../../data/research'
import { companyById } from '../../config/companies'
import { useCompanyStore } from '../../store/companyStore'
import { useCompetitors } from '../../store/competitorStore'
import usePageState from '../../hooks/usePageState'

const VIEW_KEY = 'gbed-personal-research-view'

const views = [
  { id: 'cards', label: 'Cards', icon: LayoutGrid, component: CardsView },
  { id: 'list', label: 'List', icon: List, component: ListView },
  { id: 'table', label: 'Table', icon: Table2, component: TableView },
  { id: 'board', label: 'Board', icon: Columns3, component: BoardView },
]

// AI Feeder Researcher: competitor posts, and where we can position ourselves.
export default function Researcher() {
  const [tab, setTab] = usePageState('researcher.tab', 'competitors', (v) => v === 'competitors' || Boolean(researchItems[v]))
  const [running, setRunning] = useState(false)
  const [updated, setUpdated] = useState(COLLECTED_ON)
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem(VIEW_KEY)
    return views.some((v) => v.id === saved) ? saved : 'cards'
  })
  const [competitor, setCompetitor] = usePageState('researcher.competitor', 'all')
  const [platform, setPlatform] = usePageState('researcher.platform', 'all', (v) => v === 'all' || Boolean(channelById[v]))
  const [editing, setEditing] = useState(false)
  const competitors = useCompetitors()
  const companyName = companyById[useCompanyStore((st) => st.company)].name
  const navigate = useNavigate()

  // Competitor posts for the companies on the list, labelled "Company · Channel"
  const allPosts = useMemo(() => {
    const byId = Object.fromEntries(competitors.map((c) => [c.id, c]))
    const byName = Object.fromEntries(competitors.map((c) => [c.name, c]))
    // Sample posts on the other platforms, matched to the watched list by name
    const samples = samplePosts.filter((p) => byName[p.name]).map((p) => ({ ...p, competitor: byName[p.name].id }))
    return [...competitorPosts.filter((p) => byId[p.competitor]), ...samples]
      .map((p) => ({ ...p, source: `${byId[p.competitor].name} · ${channelById[p.channel]?.name}` }))
  }, [competitors])
  const picked = competitors.find((c) => c.id === competitor)
  const onPlatform = platform === 'all' ? allPosts : allPosts.filter((p) => p.channel === platform)
  const shownPosts = picked ? onPlatform.filter((p) => p.competitor === picked.id) : onPlatform
  const platformName = platform === 'all' ? null : channelById[platform].name
  const items = tab === 'competitors' ? shownPosts : researchItems[tab]
  const countFor = (id) => (id === 'competitors' ? allPosts.length : researchItems[id].length)
  const current = researchTabs.find((t) => t.id === tab)
  const View = views.find((v) => v.id === view).component

  // Remember the chosen view for next time
  const changeView = (id) => {
    localStorage.setItem(VIEW_KEY, id)
    setView(id)
  }

  const useInPost = (item) => navigate('/ai/poster', { state: { topic: item.title } })

  // Placeholder until the research service is connected
  const run = () => {
    setRunning(true)
    setTimeout(() => {
      setRunning(false)
      setUpdated('Just now')
    }, 1200)
  }

  return (
    <>
      <PageHeader
        title="AI Center ·"
        strong="Researcher"
        subtitle={`Watches the competitors of ${companyName} and suggests how to position ourselves.`}
        action={
          <button
            type="button"
            onClick={run}
            disabled={running || !DEMO}
            title={DEMO ? undefined : 'Works once the research service is connected'}
            className="flex items-center gap-2 rounded-ui bg-brand px-4 py-2.5 text-sm font-bold text-on-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            <RefreshCw size={15} className={clsx(running && 'animate-spin')} />
            {running ? 'Researching…' : 'Run research'}
          </button>
        }
      />

      <div className="space-y-5 p-4 md:p-6">
        {!DEMO ? (
          <SampleNote>
            Nothing collected yet. Competitor posts and positioning ideas show here once the research service is connected. To see examples, turn on demo data in Settings.
          </SampleNote>
        ) : <SampleNote>
          YouTube posts are real public videos from each company’s official channel, collected on {COLLECTED_ON}; view counts are from that day.
          LinkedIn, Instagram, Facebook and X posts are made-up samples (marked “Sample”) until the research service is connected; their “Open profile” links go to the company’s real profile where we found one.
          Reach means views on YouTube and likes + comments + shares elsewhere. Positioning ideas are samples.
        </SampleNote>}

        {DEMO && <p className="text-right text-xs text-muted">Last updated: <span className="font-semibold text-text">{updated}</span></p>}

        <div className="flex flex-wrap gap-1 rounded-ui border border-line bg-card p-1">
          {researchTabs.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={clsx(
                'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition',
                tab === t.id ? 'bg-hover text-text' : 'text-muted hover:text-text',
              )}
            >
              <span className={clsx('flex h-5 w-5 items-center justify-center rounded-full text-[11px]', tab === t.id ? 'bg-brand text-on-brand' : 'bg-hover')}>
                {i + 1}
              </span>
              {t.label}
              <span className="text-xs font-normal text-muted">{countFor(t.id)}</span>
            </button>
          ))}
        </div>

        {tab === 'competitors' && (
          <>
            <CompetitorSwitcher
              list={competitors}
              posts={allPosts}
              platform={platform}
              onPlatform={setPlatform}
              selected={picked ? picked.id : 'all'}
              onSelect={setCompetitor}
              onEdit={() => setEditing(true)}
            />
            {competitors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
                <p className="font-bold">No competitors chosen for {companyName} yet</p>
                <p className="mt-1 text-sm text-muted">Pick up to 10 companies to watch from the top-50 list, or add your own.</p>
                <button type="button" onClick={() => setEditing(true)} className="mt-4 rounded-ui bg-brand px-4 py-2 text-sm font-bold text-on-brand hover:bg-brand-hover">
                  Choose competitors
                </button>
              </div>
            ) : picked ? (
              <CompetitorProfile c={picked} rank={competitors.indexOf(picked) + 1} posts={shownPosts} />
            ) : (
              <CompetitorTable list={competitors} posts={onPlatform} onSelect={setCompetitor} />
            )}
          </>
        )}

        {!(tab === 'competitors' && competitors.length === 0) && (
          <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">{tab === 'competitors'
              ? `${picked ? `Recent posts by ${picked.name}` : 'Recent posts by all competitors'}${platformName ? ` on ${platformName}` : ''}.`
              : current.hint}</p>
          <ViewSwitcher views={views} value={view} onChange={changeView} orderKey="gbed-personal-research-view-order" showLabels="sm" />
        </div>

        {items.length ? (
          <div key={`${tab}-${view}`} className="anim-fade">
            <View items={items} onUse={tab === 'competitors' ? null : useInPost} />
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
            {platformName
              ? `No ${platformName} posts for ${picked ? picked.name : 'these competitors'} yet. They’ll appear once the research service is connected.`
              : 'No public posts found yet. They’ll appear once the research service is connected.'}
          </p>
        )}
          </>
        )}
      </div>

      {editing && <EditCompetitorsDialog companyName={companyName} onClose={() => setEditing(false)} />}
    </>
  )
}

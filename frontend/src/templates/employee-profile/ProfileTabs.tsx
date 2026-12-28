import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '../hr-dashboard/Icon'
import { liveStatus, profileTabs, workSummary, type Section } from './profileContent'

function nextTabIndex(key: string, current: number, count: number) {
  switch (key) {
    case 'ArrowRight': return (current + 1) % count
    case 'ArrowLeft': return (current - 1 + count) % count
    case 'Home': return 0
    case 'End': return count - 1
    default: return undefined
  }
}

function TabList({ selected, onSelect }: Readonly<{ selected: number; onSelect: (index: number) => void }>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function handleKeyDown(event: KeyboardEvent) {
    const next = nextTabIndex(event.key, selected, profileTabs.length)
    if (next === undefined) return
    event.preventDefault()
    onSelect(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className="epf-tabs" role="tablist" aria-label="Profile categories">
      {profileTabs.map((tab, index) => (
        <button
          key={tab.id} ref={element => { buttons.current[index] = element }}
          type="button" role="tab" id={`epf-tab-${tab.id}`} aria-controls="epf-panel"
          aria-selected={index === selected} tabIndex={index === selected ? 0 : -1}
          onClick={() => onSelect(index)} onKeyDown={handleKeyDown}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

function SectionCard({ title, icon, fields }: Section) {
  return (
    <section className="chr-panel epf-card">
      <header>
        <h2><Icon name={icon} size={20} />{title}</h2>
        <button type="button" disabled className="epf-edit" aria-label={`Edit ${title}`}>
          <Icon name="square-pen" size={14} />Edit
        </button>
      </header>
      <dl className="epf-fields">
        {fields.map(({ label, value, wide }) => (
          <div key={label} className={wide ? 'epf-wide' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  )
}

function SummaryCard({ title, items }: Readonly<{ title: string; items: typeof liveStatus }>) {
  return (
    <section className="chr-panel epf-card">
      <header><h2>{title}</h2></header>
      <dl className="epf-summary">
        {items.map(({ label, value, active }) => (
          <div key={label} data-active={active}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  )
}

function ProfileHeader({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <section className="chr-panel epf-profile" aria-label="Employee summary">
      <div className="epf-cover" />
      <div className="epf-identity">
        <div className="epf-avatar">
          <Icon name="user-round" size={52} />
          <button type="button" disabled aria-label="Change photo"><Icon name="camera" size={15} /></button>
        </div>
        <div className="epf-name">
          <h2>Employee Name <span className="epf-badge">Active</span></h2>
          <p><Icon name="briefcase" size={15} />Job Title · Department</p>
          <p><Icon name="map-pin" size={15} />Office Location</p>
        </div>
        <div className="epf-actions">
          <button type="button" disabled className="chr-action epf-primary"><Icon name="square-pen" size={16} />Edit Profile</button>
          <button type="button" disabled className="chr-action"><Icon name="trending-up" size={16} />Promote</button>
          <button type="button" disabled className="chr-action"><Icon name="arrow-right-left" size={16} />Transfer</button>
          <button type="button" disabled aria-label="More actions"><Icon name="ellipsis" /></button>
        </div>
      </div>
      {children}
    </section>
  )
}

export function ProfileTabs() {
  const [selected, setSelected] = useState(0)
  const tab = profileTabs[selected]
  return (
    <>
      <ProfileHeader><TabList selected={selected} onSelect={setSelected} /></ProfileHeader>
      <div className="epf-columns">
        <div className="epf-stack" role="tabpanel" id="epf-panel" aria-labelledby={`epf-tab-${tab.id}`} tabIndex={0}>
          {tab.sections.map(section => <SectionCard key={section.title} {...section} />)}
        </div>
        <aside className="epf-stack" aria-label="Employee status">
          <SummaryCard title="Live Status" items={liveStatus} />
          <SummaryCard title="Work Summary" items={workSummary} />
        </aside>
      </div>
    </>
  )
}

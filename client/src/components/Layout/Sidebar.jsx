import { SECTION_GROUPS } from './sections';

export default function Sidebar({ section, onChange }) {
  return (
    <nav className="app-sidebar" aria-label="Sections">
      {SECTION_GROUPS.map(({ title, sections }) => (
        <div key={title} className="sidebar-group">
          <div className="eyebrow sidebar-group-title">{title}</div>
          {sections.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              className="sidebar-link"
              aria-current={section === id ? 'page' : undefined}
              onClick={() => onChange(id)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

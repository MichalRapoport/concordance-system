import {
  BarChart3,
  Crosshair,
  DatabaseBackup,
  Download,
  FilePlus,
  Layers,
  ListOrdered,
  Quote,
  Search,
} from 'lucide-react';

// Every section of the app, grouped by what you do there.
export const SECTION_GROUPS = [
  {
    title: 'Texts',
    sections: [
      { id: 'search', icon: Search, label: 'Search' },
      { id: 'load', icon: FilePlus, label: 'Add text' },
    ],
  },
  {
    title: 'Explore',
    sections: [
      { id: 'wordindex', icon: ListOrdered, label: 'Word index' },
      { id: 'position', icon: Crosshair, label: 'By position' },
      { id: 'phrases', icon: Quote, label: 'Phrases' },
    ],
  },
  {
    title: 'Groups',
    sections: [
      { id: 'wordgroups', icon: Layers, label: 'Word groups' },
      { id: 'subindex', icon: Download, label: 'Sub-index' },
    ],
  },
  {
    title: 'Data',
    sections: [
      { id: 'statistics', icon: BarChart3, label: 'Statistics' },
      { id: 'backup', icon: DatabaseBackup, label: 'Backup' },
    ],
  },
];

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

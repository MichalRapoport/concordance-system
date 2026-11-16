import { SECTION_GROUPS } from './Sidebar';

// "Group / Section" breadcrumb and the section's title, above every section.
export default function PageHeader({ section }) {
  const group = SECTION_GROUPS.find(({ sections }) => sections.some(({ id }) => id === section));
  const current = group?.sections.find(({ id }) => id === section);
  if (!current) return null;

  return (
    <header className="page-header reveal">
      <div className="page-crumb">
        {group.title} / <strong>{current.label}</strong>
      </div>
      <h1 className="page-title display">{current.title}</h1>
    </header>
  );
}

import { SECTIONS } from './sections';

// "Group / Section" breadcrumb and the section's title, above every section.
export default function PageHeader({ section }) {
  const current = SECTIONS.find(({ id }) => id === section);
  if (!current) return null;

  return (
    <header className="page-header reveal">
      <div className="page-crumb">
        {current.group} / <strong>{current.label}</strong>
      </div>
      <h1 className="page-title display">{current.title}</h1>
    </header>
  );
}

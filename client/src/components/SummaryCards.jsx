import { useDocumentList } from '../hooks/useDocumentList';

// At-a-glance counts for the whole library, above the search. A failed load
// shows a dash, so it is never mistaken for an empty library.
export default function SummaryCards({ facets, reloadKey }) {
  const { documents, error } = useDocumentList(reloadKey);

  const cards = [
    { label: 'Texts', value: error ? null : documents.length },
    { label: 'Artists', value: facets.author.length },
    { label: 'Albums', value: facets.album.length },
    { label: 'Genres', value: facets.genres.length },
  ];

  return (
    <div className="summary-cards reveal" style={{ '--i': 1 }}>
      {cards.map(({ label, value }) => (
        <div key={label} className="summary-card" title={value == null ? error : undefined}>
          <div className="eyebrow">{label}</div>
          <div className="summary-card-value">{value == null ? '—' : value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}

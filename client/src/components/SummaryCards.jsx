import { useDocumentList } from '../hooks/useDocumentList';

// At-a-glance counts for the whole library, above the search.
export default function SummaryCards({ facets, reloadKey }) {
  const { documents } = useDocumentList(reloadKey);

  const cards = [
    { label: 'Texts', value: documents.length },
    { label: 'Artists', value: facets.author.length },
    { label: 'Albums', value: facets.album.length },
    { label: 'Genres', value: facets.genres.length },
  ];

  return (
    <div className="summary-cards reveal" style={{ '--i': 1 }}>
      {cards.map(({ label, value }) => (
        <div key={label} className="summary-card">
          <div className="eyebrow">{label}</div>
          <div className="summary-card-value">{value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}

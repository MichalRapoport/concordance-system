// At-a-glance counts for the whole library, above the search. The text count
// is unknown until the facets load (or if they fail), and then shows a dash,
// so it is never mistaken for an empty library.
export default function SummaryCards({ facets }) {
  const cards = [
    { label: 'Texts', value: facets.documentCount },
    { label: 'Artists', value: facets.author.length },
    { label: 'Albums', value: facets.album.length },
    { label: 'Genres', value: facets.genres.length },
  ];

  return (
    <div className="summary-cards reveal">
      {cards.map(({ label, value }) => (
        <div key={label} className="sheet summary-card">
          <div className="eyebrow">{label}</div>
          <div className="stat-value" style={{ marginTop: 6 }}>
            {value == null ? '—' : value.toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  );
}

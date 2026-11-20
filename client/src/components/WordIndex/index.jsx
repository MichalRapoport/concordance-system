import { useState } from 'react';
import { Group, Select, Text } from '@mantine/core';
import LexiconTable from './LexiconTable';
import OccurrenceIndex from './OccurrenceIndex';

export default function WordIndex({ reloadKey }) {
  const [selectedWord, setSelectedWord] = useState(null);

  return (
    <div className="fill-column">
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        {selectedWord ? (
          <span>Word index</span>
        ) : (
          <span>Browse vocabulary · click a word to see its full positional index</span>
        )}
      </div>

      {selectedWord ? (
        <OccurrenceIndex
          key={selectedWord}
          word={selectedWord}
          docId={undefined}
          onBack={() => setSelectedWord(null)}
        />
      ) : (
        <LexiconTable
          reloadKey={reloadKey}
          onSelectWord={setSelectedWord}
        />
      )}
    </div>
  );
}

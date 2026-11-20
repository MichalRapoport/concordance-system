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

// Every section of the app, grouped by what you do there. `label` is the
// sidebar link, `title` the heading above the section. The sidebar, the page
// header and App all read the ids from here.
export const SECTION_GROUPS = [
  {
    title: 'Texts',
    sections: [
      { id: 'search', icon: Search, label: 'Search', title: 'Search the index' },
      { id: 'load', icon: FilePlus, label: 'Add text', title: 'Add a text' },
    ],
  },
  {
    title: 'Explore',
    sections: [
      { id: 'wordindex', icon: ListOrdered, label: 'Word index', title: 'Word list & index' },
      { id: 'position', icon: Crosshair, label: 'By position', title: 'Find a word by position' },
      { id: 'phrases', icon: Quote, label: 'Phrases', title: 'Phrase search' },
    ],
  },
  {
    title: 'Groups',
    sections: [
      { id: 'wordgroups', icon: Layers, label: 'Word groups', title: 'Word groups' },
      { id: 'subindex', icon: Download, label: 'Sub-index', title: 'Export a group sub-index' },
    ],
  },
  {
    title: 'Data',
    sections: [
      { id: 'statistics', icon: BarChart3, label: 'Statistics', title: 'Statistics' },
      { id: 'backup', icon: DatabaseBackup, label: 'Backup', title: 'Backup & restore' },
    ],
  },
];

// The same sections as one flat list, each knowing its group's title.
export const SECTIONS = SECTION_GROUPS.flatMap(({ title, sections }) =>
  sections.map((section) => ({ ...section, group: title }))
);

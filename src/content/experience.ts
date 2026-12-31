/** Past work, the newest first; what he did there is from the résumé. */
export const experience: readonly {
  name: string
  role: string
  dates: string
  what: string
  did: readonly { name?: string; text: string }[]
}[] = [
  {
    name: 'Doubler Studio',
    role: 'Front-End Developer',
    dates: 'Dec 2023 – Dec 2026',
    what: 'Portals, onboarding flows and a page builder for a major Indonesian bank.',
    did: [
      { name: 'Gebyar Hadiah BCA', text: 'A prize draw run live at an event streamed on YouTube.' },
      { name: 'Rumahsaya BCA', text: 'Upload and approval flows for a home-loan property portal.' },
      {
        name: 'BCA account opening',
        text: 'Main developer of the five-step portal for companies.',
      },
      { name: 'myBCA Generator', text: 'Users, workspaces and content blocks for a page builder.' },
      { name: 'myBCA website', text: 'Its home page sections, then its upkeep until May 2026.' },
      {
        name: 'Smaller sites',
        text: 'An app comparison, a home-loan guide and the studio’s own site.',
      },
    ],
  },
  {
    name: 'PT Arkamaya',
    role: 'Web Developer Intern',
    dates: 'Oct 2019 – Jan 2020',
    what: 'A pharmacy product-tracking web app.',
    did: [
      { text: 'Built it for the pharmacy’s staff, to keep track of their products.' },
      { text: 'Wrote it in CodeIgniter (PHP), JavaScript, HTML and CSS.' },
    ],
  },
]

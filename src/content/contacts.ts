export type Contact = {
  label: string
  href: string
  /** path data in a 24×24 box, for the even-odd rule */
  icon?: string
}

/** Contact links, in display order; mailto opens in place, the rest in a new tab. */
export const contacts: readonly Contact[] = [
  {
    label: 'Email',
    href: 'mailto:rezaa@pastelrain.com',
    icon: 'M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm.9 2.1v11.8h16.2V6.1ZM3.9 6.1h1.9L12 11l6.2-4.9h1.9v1.6L12 13.2 3.9 7.7Z',
  },
  {
    label: 'GitHub',
    href: 'https://github.com/rezaa-cmV6YWE',
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/rezaageng/',
  },
  {
    label: 'X/Twitter',
    href: 'https://x.com/rezaa_cmV6YWE',
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/rezaa.cmv6ywe/',
  },
]

/** The résumé, served from `public/` at a stable URL; downloaded under `filename`. */
export const resume = {
  href: '/resume.pdf',
  filename: 'Reza-Ageng-Trihandoko-Resume.pdf',
  /** a download arrow over a tray, in a 24×24 box */
  icon: 'M11 3h2v9.17l3.59-3.58L18 10l-6 6-6-6 1.41-1.41L11 12.17V3Zm-6 15h14v2H5v-2Z',
}

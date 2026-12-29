function Arrow({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-[1em] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

/** a link that opens elsewhere */
export const OutArrow = () => <Arrow d="M5 11 11 5M6 5h5v5" />
export const BackArrow = () => <Arrow d="M13.5 8h-10M7.5 3.5 3 8l4.5 4.5" />

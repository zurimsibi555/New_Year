/**
 * Accessible bottom CTA pill button for entering the next page of the experience.
 */
export default function GetStartedButton({ onClick, label = 'Get Started' }) {
  return (
    <button
      type="button"
      className="get-started-btn"
      onClick={onClick}
      aria-label={label}
    >
      <span className="get-started-btn__glow" aria-hidden="true" />
      <span className="get-started-btn__heart" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </span>
      <span className="get-started-btn__label">{label}</span>
      <span className="get-started-btn__arrow" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      </span>
    </button>
  );
}

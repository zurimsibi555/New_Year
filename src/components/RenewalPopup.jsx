import { useEffect, useRef } from 'react';

function BlossomIcon({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      width="44"
      height="44"
      fill="none"
      aria-hidden="true"
    >
      {[0, 72, 144, 216, 288].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 32 32)`}>
          <path
            d="M32 30 C22 24, 21 9, 29.5 7.5 Q32 11.5 34.5 7.5 C43 9, 42 24, 32 30 Z"
            fill="url(#blossomPetalGrad)"
            stroke="rgba(163, 19, 43, 0.22)"
            strokeWidth="0.9"
          />
        </g>
      ))}
      <circle cx="32" cy="32" r="6.5" fill="#fbbf24" />
      <circle cx="32" cy="32" r="3.2" fill="#f59e0b" />
      <defs>
        <linearGradient id="blossomPetalGrad" x1="32" y1="7" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff1f3" />
          <stop offset="55%" stopColor="#ff8ca5" />
          <stop offset="100%" stopColor="#d92643" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * Accessible celebratory popup opened when "Get Started" is clicked.
 * Displays the 2027 Friendship Subscription renewal message and lets
 * the user replay the flower blast or return to the Heart Tree.
 */
export default function RenewalPopup({ open, onClose }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="renewal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="renewal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="renewal-modal-title"
        aria-describedby="renewal-modal-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="renewal-close-btn"
          onClick={onClose}
          aria-label="Close popup"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="renewal-emblem" aria-hidden="true">
          <BlossomIcon className="renewal-emblem__flower" />
        </div>

        <h2 id="renewal-modal-title" className="renewal-title">
          Wish You a Happy New Year 2027! ✨
        </h2>

        <p id="renewal-modal-desc" className="renewal-wish">
          I hope this new year brings you endless happiness, good health,
          peace, and success in everything you dream of. May every day be
          filled with smiles, warmth, and beautiful memories. Thank you for
          always being such a wonderful human creature! 🤗😊
        </p>

        <div className="renewal-divider" aria-hidden="true" />

        <p className="renewal-sub-note">
          <span className="renewal-sub-title">Congratulations!</span>
          <br />
          Your friendship subscription is renewed for <strong>2027</strong> 😊
        </p>
      </section>
    </div>
  );
}

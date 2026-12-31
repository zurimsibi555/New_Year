import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import musicUrl from '../assets/music2.mp3';

const TARGET_VOLUME = 0.65;
const START_VOLUME = 0.15;
const FADE_IN_MS = 850;
const RESUME_FADE_MS = 550;

/**
 * Ambient background music controller:
 * - Sets native `autoPlay` and immediately tries to play on mount & `canplay`
 * - Uses instant fade-in from 0.15 -> 0.65 so audio is audible immediately
 * - When browsers block unmuted autoplay (Chrome/Safari/mobile policy),
 *   listens for the very first valid user gesture (`pointerdown`, `click`,
 *   `touchend`, `keydown`) or synchronous `unlockAndPlay()` from "Get Started"
 * - Syncs icon state directly with real `<audio>` `play`/`pause` events
 */
const BackgroundMusic = forwardRef(function BackgroundMusic(_, ref) {
  const audioRef = useRef(null);
  const fadeRafRef = useRef(0);
  const userPausedRef = useRef(false);
  const wasPlayingBeforeHideRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);

  const cancelFade = useCallback(() => {
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = 0;
    }
  }, []);

  const fadeVolumeTo = useCallback(
    (audio, target, durationMs, onDone) => {
      cancelFade();
      const startVol = audio.volume;
      const startTime = performance.now();

      const step = (now) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        try {
          audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
        } catch {
          // On iOS Safari `audio.volume` is read-only; stop fading silently
          fadeRafRef.current = 0;
          if (onDone) onDone();
          return;
        }

        if (progress < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = 0;
          if (onDone) onDone();
        }
      };

      fadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const tryPlay = useCallback(
    (fadeMs = FADE_IN_MS) => {
      const audio = audioRef.current;
      if (!audio || userPausedRef.current) return Promise.resolve(false);

      audio.muted = false;
      if (audio.paused) {
        try {
          audio.volume = START_VOLUME;
        } catch {
          // Ignore read-only volume on iOS
        }
      }

      const playPromise = audio.play();
      if (!playPromise || typeof playPromise.then !== 'function') {
        setIsPlaying(true);
        setNeedsGesture(false);
        fadeVolumeTo(audio, TARGET_VOLUME, fadeMs);
        return Promise.resolve(true);
      }

      return playPromise
        .then(() => {
          setIsPlaying(true);
          setNeedsGesture(false);
          fadeVolumeTo(audio, TARGET_VOLUME, fadeMs);
          return true;
        })
        .catch(() => {
          setIsPlaying(false);
          setNeedsGesture(true);
          return false;
        });
    },
    [fadeVolumeTo]
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.loop = true;
    audio.preload = 'auto';
    audio.muted = false;

    let active = true;

    const removeGestureListeners = () => {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('click', handleFirstGesture, true);
      window.removeEventListener('touchend', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };

    const handlePlaying = () => {
      if (!active) return;
      setIsPlaying(true);
      setNeedsGesture(false);
      removeGestureListeners();
    };

    const handlePause = () => {
      if (!active) return;
      setIsPlaying(false);
    };

    const handleCanPlay = () => {
      if (!active || userPausedRef.current || !audio.paused) return;
      tryPlay(FADE_IN_MS);
    };

    const handleFirstGesture = (e) => {
      if (!active || userPausedRef.current) {
        removeGestureListeners();
        return;
      }
      // Let the floating music button manage its own toggle directly
      if (
        e.target &&
        typeof e.target.closest === 'function' &&
        e.target.closest('.music-toggle-btn')
      ) {
        return;
      }
      if (!audio.paused) {
        removeGestureListeners();
        return;
      }
      tryPlay(FADE_IN_MS).then((started) => {
        if (started) removeGestureListeners();
      });
    };

    const handleVisibilityChange = () => {
      if (!audioRef.current) return;
      if (document.hidden) {
        wasPlayingBeforeHideRef.current = !audioRef.current.paused;
        if (!audioRef.current.paused) {
          cancelFade();
          audioRef.current.pause();
        }
      } else if (wasPlayingBeforeHideRef.current && !userPausedRef.current) {
        wasPlayingBeforeHideRef.current = false;
        tryPlay(RESUME_FADE_MS);
      }
    };

    // Attach activation listeners up front so no early tap/click is missed
    window.addEventListener('pointerdown', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('click', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchend', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', handleFirstGesture, { capture: true });

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('canplay', handleCanPlay);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Trigger autoplay immediately on mount
    if (audio.paused) {
      tryPlay(FADE_IN_MS);
    } else {
      handlePlaying();
      fadeVolumeTo(audio, TARGET_VOLUME, FADE_IN_MS);
    }

    return () => {
      active = false;
      cancelFade();
      removeGestureListeners();
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('canplay', handleCanPlay);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      audio.pause();
    };
  }, [cancelFade, fadeVolumeTo, tryPlay]);

  // Allow parent click handlers (e.g. Get Started) to unlock audio synchronously on iOS Safari
  useImperativeHandle(
    ref,
    () => ({
      unlockAndPlay() {
        if (userPausedRef.current) return;
        const audio = audioRef.current;
        if (audio && audio.paused) {
          tryPlay(FADE_IN_MS);
        }
      },
    }),
    [tryPlay]
  );

  const handleToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      userPausedRef.current = false;
      tryPlay(RESUME_FADE_MS);
    } else {
      userPausedRef.current = true;
      setIsPlaying(false);
      setNeedsGesture(false);
      fadeVolumeTo(audio, 0, 220, () => {
        if (userPausedRef.current && audioRef.current) {
          audioRef.current.pause();
        }
      });
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        src={musicUrl}
        autoPlay
        loop
        preload="auto"
        playsInline
      />
      <button
        type="button"
        className={`music-toggle-btn ${isPlaying ? 'music-toggle-btn--playing' : ''} ${
          needsGesture ? 'music-toggle-btn--prompt' : ''
        }`}
        onClick={handleToggle}
        aria-label={isPlaying ? 'Mute background music' : 'Play background music'}
        aria-pressed={isPlaying}
        title={isPlaying ? 'Mute music' : 'Play music'}
      >
        {isPlaying ? (
          <span className="music-bars" aria-hidden="true">
            <span className="music-bars__bar" />
            <span className="music-bars__bar" />
            <span className="music-bars__bar" />
          </span>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H2v6h4l5 4V5Z" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        )}
      </button>
    </>
  );
});

export default BackgroundMusic;

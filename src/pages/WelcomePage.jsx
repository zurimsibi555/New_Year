import { useCallback, useRef, useState } from 'react';
import HeartTreeScene from '../components/HeartTreeScene.jsx';
import GetStartedButton from '../components/GetStartedButton.jsx';
import FlowerBlastOverlay from '../components/FlowerBlastOverlay.jsx';
import RenewalPopup from '../components/RenewalPopup.jsx';
import BackgroundMusic from '../components/BackgroundMusic.jsx';

/**
 * First landing page:
 * Full-screen wind-swaying Heart Tree visual with grass, garden bench,
 * ambient background music, and a bottom "Get Started" CTA button that
 * launches a flower blast and opens the 2027 Friendship Subscription popup.
 */
export default function WelcomePage() {
  const [popupOpen, setPopupOpen] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const musicRef = useRef(null);

  const handleGetStarted = useCallback(() => {
    musicRef.current?.unlockAndPlay();
    setBurstKey((prev) => prev + 1);
    setPopupOpen(true);
  }, []);

  const handleClosePopup = useCallback(() => {
    setPopupOpen(false);
  }, []);

  return (
    <main className="welcome-page">
      <div className="welcome-scene-layer">
        <HeartTreeScene />
      </div>

      {/* Floating ambient background music toggle */}
      <BackgroundMusic ref={musicRef} />

      {/* Bottom centered CTA */}
      <footer className="welcome-footer">
        <div
          className={`welcome-cta-wrap ${popupOpen ? 'welcome-cta-wrap--hidden' : ''}`}
        >
          <GetStartedButton label="Get Started" onClick={handleGetStarted} />
        </div>
      </footer>

      {/* Full-screen celebratory flower blast canvas */}
      <FlowerBlastOverlay active={popupOpen} burstKey={burstKey} />

      {/* 2027 Friendship Subscription renewal popup */}
      <RenewalPopup open={popupOpen} onClose={handleClosePopup} />
    </main>
  );
}

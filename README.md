# New Year — Heart Tree Landing Page

Interactive first frontend page inspired by the hand-drawn heart tree sketch:
- Right-anchored tree trunk with flared roots, cut stub branch, and sweeping left ink boughs
- Hierarchical wind-sway animation (`requestAnimationFrame` on crisp DPR HTML5 Canvas)
- Glossy **red hearts** instead of leaves, plus gently drifting heart petals in the breeze
- Layered swaying green meadow grass, tiny wildflowers, and fallen hearts
- Grounded wooden & wrought-iron **garden long chair (bench)** resting under the canopy
- Pointer/touch breeze interaction (move across the canopy to send a gentle gust)
- Accessible bottom **Get Started** button ready to connect to Page 2

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Project Structure

```text
src/
├── components/
│   ├── GetStartedButton.jsx   # Accessible bottom CTA pill button
│   └── HeartTreeScene.jsx     # Responsive DPR canvas loop & pointer breeze
├── pages/
│   └── WelcomePage.jsx        # Landing page (plug Page 2 into `started` state)
├── utils/
│   ├── treeData.js            # Deterministic sketch-faithful tree & meadow generator
│   └── sceneRenderer.js       # Sky, trunk, tapered branches, hearts, grass, bench
├── App.jsx
├── index.css
└── main.jsx
```

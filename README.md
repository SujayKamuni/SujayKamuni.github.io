# Sujay Kamuni · Portfolio

A static portfolio site: plain HTML, CSS, and JavaScript, with no build step.

## Run it locally

```bash
python -m http.server 5500
```

Then open http://localhost:5500. Opening `index.html` directly from disk also works, but a local server matches how it behaves when hosted.

## Before publishing

1. **Formspree.** Open `assets/js/contact.js` and paste your form ID into `FORMSPREE_ID` (the part after `https://formspree.io/f/`). Until then, the contact form falls back to opening the visitor's email app.
2. **Résumé.** `assets/resume/Sujay_Kamuni_Resume.pdf` is the public copy of `Sujay_Kamuni_Resume_Portfolio.pdf`. Replace it when the résumé changes.

## Deploy

Any static host works. On GitHub Pages: push this folder to a repository, then go to Settings → Pages and deploy from the main branch root.

## Structure

```
index.html                  Homepage
projects/                   One page per flagship project
  kamuni-home.html          Dashboard screenshots, MCP examples and FunctionGemma benchmark results
  vr-f1.html                Live AI-driver demo
  optilam.html              Live GA nesting demo, real nested sheets, software screenshots
  wildlife-ai.html          Ground truth vs. prediction viewer
  kisanai.html              Port of the language detector
  vrats.html                Footage and training modes
assets/css/style.css        The whole design system (tokens, light and dark)
assets/js/site.js           Theme, nav, reveal, card previews, token reader
assets/js/drone.js          Drone companion and landing on the contact pad
assets/js/game.js           "Fly the drone" mini game (footer link)
assets/js/robot.js          "Ask my robot" BM25 assistant
assets/js/data/knowledge.js The robot's knowledge base. Edit this to change its answers.
assets/js/contact.js        Sensor-style contact form
assets/js/demos/            Canvas demos for project pages
assets/js/demos/ga-core.js  Browser re-implementation of OptiLAM's GA and fitness function
assets/js/data/optilam-ga.js     Real layer masks, convergence logs and batch report (from C:\OptiLAM\Bracket_GA_Run)
assets/js/data/optilam-sheets.js Real nested sheet outlines for all 12 sheets
assets/img/optilam/         Screenshots exported from the OptiLAM software and its report
assets/media/               Compressed demo clips (H.264, muted)
assets/img/                 Posters and YOLO validation images
```

## Theme rules

All colours come from the tokens at the top of `style.css`. Canvas demos read the same tokens through `SK.tokens()`, so light and dark mode stay consistent everywhere. When adding anything new, use the existing tokens and components (`.card`, `.demo`, `.readout`, `.chip`, `.step`) rather than new colours.

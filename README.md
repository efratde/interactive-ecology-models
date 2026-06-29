# Interactive Simulations of Classical Ecology Models

A set of **interactive, browser-based simulations of foundational community-ecology models**, built as teaching tools for an undergraduate/graduate **Community Ecology** course (Prof. Merav Seifan, Ben-Gurion University). Each one lets a student manipulate parameters and watch the dynamics unfold in real time — turning textbook equations into something you can *play with*.

Built in React / TypeScript (and one HTML build). No data — these are pure simulations, so they run entirely in the browser.

## The models

| Model | What it teaches | File |
|------|------------------|------|
| **Tilman resource competition** | Resource-ratio theory: R\*, zero-net-growth isoclines (ZNGI), consumption vectors, competitive exclusion vs. coexistence | `models/tilman-resource-competition.jsx` |
| **Lotka–Volterra competition** | Intra- vs. interspecific competition, competition coefficients, the four outcomes of two-species competition | `models/lotka-volterra-competition.tsx` |
| **Predator–prey dynamics** | Coupled population cycles, the effect of predation pressure, an "investigate it yourself" framing | `models/predator-prey.tsx` |
| **Dynamical-systems simulation** | Numerical integration of population-dynamics models (symplectic / Euler integrators), basic vs. extended formulations | `models/dynamical-systems-sim.tsx` |

## Why these exist

Classical ecology models (Lotka–Volterra, Tilman's R\*) are usually taught as static equations and phase diagrams. These simulations let students **build intuition by experiment** — change a competition coefficient or a resource-supply point and immediately see whether species coexist, exclude one another, or cycle. They were developed to support active-learning teaching of community ecology.

## My role

Designed and built each simulation end-to-end — the model dynamics, the numerical integration, and the interactive UI/visualization — and tuned them as classroom teaching tools.

## Run / deploy

Each file is a self-contained component. They can be run locally in any React sandbox, or **deployed as live demos** (e.g., Vercel / GitHub Pages) so the simulations are clickable from a browser — the ideal way to showcase them.

```
interactive-ecology-models/
└── models/
    ├── tilman-resource-competition.jsx
    ├── lotka-volterra-competition.tsx
    ├── predator-prey.tsx
    └── dynamical-systems-sim.tsx
```

---

*Part of the research-software portfolio of Dr. Efrat Dener — plant ecologist & quantitative/computational researcher.*

<!-- TO FINALIZE (Efrat): confirm the exact model in dynamical-systems-sim.tsx so it can be named precisely; pick ONE Tilman build to feature (a polished HTML version also exists). Optional: wrap in a small Vite app and deploy for live demos. -->

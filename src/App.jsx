import React, { useState } from 'react'
import Tilman from '../models/tilman-resource-competition.jsx'
import LotkaVolterra from '../models/lotka-volterra-competition.tsx'
import PredatorPrey from '../models/predator-prey.tsx'
import Dynamical from '../models/dynamical-systems-sim.tsx'

const SIMS = [
  ['Dynamical systems', Dynamical],
  ['Predator–prey', PredatorPrey],
  ['Tilman resource competition', Tilman],
  ['Lotka–Volterra competition', LotkaVolterra],
]

export default function App() {
  const [i, setI] = useState(0)
  const Sim = SIMS[i][1]
  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <header
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #ddd',
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <strong style={{ marginRight: 8 }}>Interactive Ecology Models</strong>
        {SIMS.map((s, idx) => (
          <button
            key={idx}
            onClick={() => setI(idx)}
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              border: '1px solid #ccc',
              background: i === idx ? '#2c3e50' : '#fff',
              color: i === idx ? '#fff' : '#333',
              cursor: 'pointer',
            }}
          >
            {s[0]}
          </button>
        ))}
        <span style={{ marginLeft: 'auto', color: '#888', fontSize: 13 }}>
          Dr. Efrat Dener
        </span>
      </header>
      <main key={i}>
        <Sim />
      </main>
    </div>
  )
}

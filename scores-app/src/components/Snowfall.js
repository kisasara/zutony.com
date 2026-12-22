import React from 'react';
import styled, { keyframes } from 'styled-components';

const FLAKES = [
  { left: '4%', size: 4, dur: 14, delay: -2, opacity: 0.45 },
  { left: '11%', size: 3, dur: 18, delay: -9, opacity: 0.35 },
  { left: '19%', size: 5, dur: 16, delay: -5, opacity: 0.4 },
  { left: '27%', size: 3, dur: 21, delay: -12, opacity: 0.3 },
  { left: '35%', size: 4, dur: 15, delay: -7, opacity: 0.4 },
  { left: '43%', size: 3, dur: 19, delay: -3, opacity: 0.35 },
  { left: '51%', size: 5, dur: 17, delay: -11, opacity: 0.45 },
  { left: '59%', size: 3, dur: 22, delay: -6, opacity: 0.3 },
  { left: '67%', size: 4, dur: 14, delay: -14, opacity: 0.4 },
  { left: '75%', size: 3, dur: 20, delay: -4, opacity: 0.35 },
  { left: '83%', size: 5, dur: 16, delay: -8, opacity: 0.4 },
  { left: '91%', size: 3, dur: 18, delay: -1, opacity: 0.35 },
  { left: '96%', size: 4, dur: 15, delay: -10, opacity: 0.4 },
];

function Snowfall() {
  return (
    <Layer aria-hidden='true'>
      {FLAKES.map((f, idx) => (
        <Flake
          key={idx}
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </Layer>
  );
}

const fall = keyframes`
  0% {
    transform: translate3d(0, -10px, 0);
  }
  50% {
    transform: translate3d(14px, 50vh, 0);
  }
  100% {
    transform: translate3d(-10px, 105vh, 0);
  }
`;

const Layer = styled.div`
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const Flake = styled.span`
  position: absolute;
  top: -10px;
  border-radius: 50%;
  background: var(--snow-color, rgba(255, 255, 255, 0.75));
  animation: ${fall} linear infinite;
`;

export default Snowfall;

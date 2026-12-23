import React from 'react';
import styled, { keyframes } from 'styled-components';

const FLAKES = [
  { left: '4%', size: 4, dur: 14, delay: -2, opacity: 0.45 },
  { left: '12%', size: 3, dur: 18, delay: -9, opacity: 0.35 },
  { left: '20%', size: 5, dur: 16, delay: -5, opacity: 0.42 },
  { left: '29%', size: 3, dur: 21, delay: -12, opacity: 0.32 },
  { left: '38%', size: 4, dur: 15, delay: -7, opacity: 0.42 },
  { left: '47%', size: 3, dur: 19, delay: -3, opacity: 0.35 },
  { left: '56%', size: 5, dur: 17, delay: -11, opacity: 0.45 },
  { left: '65%', size: 3, dur: 22, delay: -6, opacity: 0.32 },
  { left: '74%', size: 4, dur: 14, delay: -14, opacity: 0.42 },
  { left: '83%', size: 5, dur: 16, delay: -8, opacity: 0.42 },
  { left: '92%', size: 3, dur: 18, delay: -1, opacity: 0.35 },
  { left: '97%', size: 4, dur: 15, delay: -10, opacity: 0.4 },
];

const BULB_COLORS = [
  { fill: '#ef4444', glow: 'rgba(239, 68, 68, 0.85)' },
  { fill: '#facc15', glow: 'rgba(250, 204, 21, 0.85)' },
  { fill: '#22c55e', glow: 'rgba(34, 197, 94, 0.85)' },
  { fill: '#38bdf8', glow: 'rgba(56, 189, 248, 0.85)' },
];

const LIGHT_COUNT = 22;

function ChristmasLights() {
  const bulbs = Array.from({ length: LIGHT_COUNT }, (_, i) => {
    const color = BULB_COLORS[i % BULB_COLORS.length];
    const sag = i % 2 === 0 ? 11 : 17;
    return { i, color, sag, delay: (i % 4) * 0.55 };
  });

  return (
    <LightsBar aria-hidden='true'>
      <CordSvg viewBox='0 0 1200 28' preserveAspectRatio='none'>
        <path
          d='M0,4 Q30,16 60,6 T120,6 T180,6 T240,6 T300,6 T360,6 T420,6 T480,6 T540,6 T600,6 T660,6 T720,6 T780,6 T840,6 T900,6 T960,6 T1020,6 T1080,6 T1140,6 T1200,6'
          fill='none'
          stroke='#243b31'
          strokeWidth='2.2'
        />
      </CordSvg>
      <BulbRow>
        {bulbs.map((b) => (
          <BulbWrap key={b.i} style={{ marginTop: b.sag }}>
            <Socket />
            <Bulb
              $fill={b.color.fill}
              $glow={b.color.glow}
              style={{ animationDelay: `${b.delay}s` }}
            />
          </BulbWrap>
        ))}
      </BulbRow>
    </LightsBar>
  );
}

function IciclesBanner() {
  return (
    <IciclesBar aria-hidden='true'>
      <svg
        width='100%'
        height='24'
        viewBox='0 0 600 24'
        preserveAspectRatio='none'
      >
        <defs>
          <linearGradient id='iceGrad' x1='0' y1='0' x2='0' y2='1'>
            <stop offset='0%' stopColor='#ffffff' stopOpacity='0.96' />
            <stop offset='60%' stopColor='#bae6fd' stopOpacity='0.82' />
            <stop offset='100%' stopColor='#7dd3fc' stopOpacity='0.55' />
          </linearGradient>
        </defs>
        <path
          d='M0,0 L600,0 L600,6 L588,18 L576,6 L562,21 L548,7 L536,14 L524,6 L508,23 L492,7 L480,15 L466,6 L450,20 L436,7 L424,13 L410,6 L394,22 L378,7 L366,16 L354,6 L338,19 L324,7 L312,13 L298,6 L282,23 L266,7 L254,15 L242,6 L226,20 L212,7 L198,14 L186,6 L170,22 L154,7 L142,16 L130,6 L114,20 L100,7 L86,14 L74,6 L58,23 L42,7 L30,15 L18,6 L6,18 L0,8 Z'
          fill='url(#iceGrad)'
        />
        <path
          d='M0,0 L600,0 L600,3 L0,3 Z'
          fill='#e0f2fe'
          opacity='0.85'
        />
      </svg>
    </IciclesBar>
  );
}

function SnowmanSvg() {
  return (
    <svg width='78' height='92' viewBox='0 0 84 98' aria-hidden='true'>
      {/* Snow mound */}
      <ellipse cx='42' cy='92' rx='36' ry='7' fill='#e0f2fe' opacity='0.95' />
      {/* Twig arms */}
      <path
        d='M24 58 L8 46 M13 50 L10 42 M60 58 L76 46 M71 50 L74 42'
        stroke='#78350f'
        strokeWidth='2.4'
        strokeLinecap='round'
      />
      {/* Bottom & middle body */}
      <circle cx='42' cy='73' r='19' fill='#ffffff' stroke='#bae6fd' strokeWidth='1.6' />
      <circle cx='42' cy='48' r='14' fill='#ffffff' stroke='#bae6fd' strokeWidth='1.6' />
      {/* Scarf */}
      <rect x='29' y='36' width='26' height='5.5' rx='2.7' fill='#c81e32' />
      <path d='M48 40 L53 53 L47 54 L44 41 Z' fill='#c81e32' />
      <line x1='33' y1='38.8' x2='51' y2='38.8' stroke='#fde047' strokeWidth='1.1' strokeDasharray='3 3' />
      {/* Head */}
      <circle cx='42' cy='27' r='10.5' fill='#ffffff' stroke='#bae6fd' strokeWidth='1.6' />
      {/* Top hat */}
      <rect x='30' y='16' width='24' height='3.2' rx='1.5' fill='#1e293b' />
      <rect x='34' y='5' width='16' height='12' rx='2' fill='#1e293b' />
      <rect x='34' y='13.5' width='16' height='2.6' fill='#c81e32' />
      {/* Face */}
      <circle cx='38.5' cy='25' r='1.4' fill='#0f172a' />
      <circle cx='45.5' cy='25' r='1.4' fill='#0f172a' />
      <polygon points='42,27 51,29 42,30.5' fill='#f97316' />
      {/* Coal buttons */}
      <circle cx='42' cy='47' r='1.7' fill='#1e293b' />
      <circle cx='42' cy='53' r='1.7' fill='#1e293b' />
      <circle cx='42' cy='67' r='1.8' fill='#1e293b' />
      <circle cx='42' cy='75' r='1.8' fill='#1e293b' />
    </svg>
  );
}

function PenguinsSvg() {
  return (
    <svg width='112' height='84' viewBox='0 0 120 90' aria-hidden='true'>
      {/* Ice floe */}
      <ellipse cx='60' cy='83' rx='52' ry='7' fill='#dbeafe' opacity='0.95' />
      <ellipse cx='60' cy='81' rx='44' ry='4.5' fill='#f0f9ff' />

      {/* Larger penguin (left) with Santa hat */}
      <g transform='translate(14, 14)'>
        {/* Feet */}
        <ellipse cx='16' cy='65' rx='5.5' ry='2.6' fill='#f97316' />
        <ellipse cx='28' cy='65' rx='5.5' ry='2.6' fill='#f97316' />
        {/* Wings */}
        <ellipse cx='6' cy='44' rx='4.5' ry='12' transform='rotate(16 6 44)' fill='#1e293b' />
        <ellipse cx='38' cy='44' rx='4.5' ry='12' transform='rotate(-16 38 44)' fill='#1e293b' />
        {/* Body */}
        <ellipse cx='22' cy='43' rx='15' ry='21' fill='#1e293b' />
        <ellipse cx='22' cy='46' rx='10.5' ry='15.5' fill='#ffffff' />
        {/* Scarf */}
        <rect x='11' y='28' width='22' height='4.5' rx='2' fill='#15803d' />
        <path d='M27 31 L31 41 L26 42 L23 32 Z' fill='#15803d' />
        {/* Eyes & beak */}
        <circle cx='17' cy='21' r='2.1' fill='#ffffff' />
        <circle cx='27' cy='21' r='2.1' fill='#ffffff' />
        <circle cx='17.5' cy='21' r='1.1' fill='#0f172a' />
        <circle cx='26.5' cy='21' r='1.1' fill='#0f172a' />
        <polygon points='19.5,24 24.5,24 22,28' fill='#f59e0b' />
        {/* Santa hat */}
        <path d='M11 14 Q22 -2 34 14 Z' fill='#c81e32' />
        <rect x='10' y='12.5' width='24' height='3.5' rx='1.8' fill='#ffffff' />
        <circle cx='34' cy='9' r='3' fill='#ffffff' />
      </g>

      {/* Smaller baby penguin (right) with earmuffs/scarf */}
      <g transform='translate(66, 28)'>
        <ellipse cx='13' cy='51' rx='4.5' ry='2.2' fill='#f97316' />
        <ellipse cx='23' cy='51' rx='4.5' ry='2.2' fill='#f97316' />
        <ellipse cx='5' cy='34' rx='3.8' ry='9.5' transform='rotate(18 5 34)' fill='#334155' />
        <ellipse cx='31' cy='34' rx='3.8' ry='9.5' transform='rotate(-18 31 34)' fill='#334155' />
        <ellipse cx='18' cy='33' rx='12.5' ry='17' fill='#334155' />
        <ellipse cx='18' cy='36' rx='8.5' ry='12.5' fill='#ffffff' />
        <rect x='9' y='21.5' width='18' height='3.8' rx='1.8' fill='#c81e32' />
        <circle cx='14' cy='16' r='1.8' fill='#ffffff' />
        <circle cx='22' cy='16' r='1.8' fill='#ffffff' />
        <circle cx='14.4' cy='16' r='0.95' fill='#0f172a' />
        <circle cx='21.6' cy='16' r='0.95' fill='#0f172a' />
        <polygon points='16,18.5 20,18.5 18,21.5' fill='#f59e0b' />
      </g>
    </svg>
  );
}

function ChristmasDecor({ isDark }) {
  return (
    <>
      <SnowLayer aria-hidden='true'>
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
      </SnowLayer>

      {isDark ? (
        <ChristmasLights />
      ) : (
        <>
          <IciclesBanner />
          <CornerLeft aria-hidden='true'>
            <SnowmanSvg />
          </CornerLeft>
          <CornerRight aria-hidden='true'>
            <PenguinsSvg />
          </CornerRight>
        </>
      )}
    </>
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

const twinkle = keyframes`
  0%, 100% {
    opacity: 0.7;
    transform: scale(0.95);
  }
  50% {
    opacity: 1;
    transform: scale(1.08);
  }
`;

const SnowLayer = styled.div`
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

const LightsBar = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 32px;
  pointer-events: none;
  z-index: 25;
  overflow: hidden;
`;

const CordSvg = styled.svg`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 24px;
`;

const BulbRow = styled.div`
  position: relative;
  display: flex;
  justify-content: space-around;
  align-items: flex-start;
  width: 100%;
  padding: 0 10px;
`;

const BulbWrap = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Socket = styled.span`
  width: 5px;
  height: 4px;
  background: #334155;
  border-radius: 1px 1px 0 0;
`;

const Bulb = styled.span`
  width: 8px;
  height: 12px;
  border-radius: 45% 45% 50% 50%;
  background: ${(props) => props.$fill};
  box-shadow: 0 0 8px 2px ${(props) => props.$glow},
    0 2px 14px 3px ${(props) => props.$glow};
  animation: ${twinkle} 2.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const IciclesBar = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 24px;
  pointer-events: none;
  z-index: 25;
  filter: drop-shadow(0 2px 3px rgba(56, 130, 184, 0.18));
`;

const CornerLeft = styled.div`
  position: fixed;
  left: 12px;
  bottom: 4px;
  pointer-events: none;
  z-index: 2;
  opacity: 0.92;
  filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.12));

  @media (max-width: 1024px) {
    display: none;
  }
`;

const CornerRight = styled.div`
  position: fixed;
  right: 12px;
  bottom: 4px;
  pointer-events: none;
  z-index: 2;
  opacity: 0.92;
  filter: drop-shadow(0 2px 4px rgba(15, 23, 42, 0.12));

  @media (max-width: 1024px) {
    display: none;
  }
`;

export default ChristmasDecor;

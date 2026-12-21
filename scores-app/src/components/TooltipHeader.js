import React, { useState, useRef, useEffect } from 'react';
import styled from 'styled-components';

function TooltipHeader({ title, info, inline = false }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [open]);

  return (
    <Wrap $inline={inline} ref={wrapRef}>
      {title ? <Title>{title}</Title> : null}
      {info ? (
        <TipWrap $open={open}>
          <InfoBtn
            type='button'
            onClick={() => setOpen((v) => !v)}
            aria-label='More information'
          >
            <svg
              width='15'
              height='15'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              aria-hidden='true'
            >
              <circle cx='12' cy='12' r='10' />
              <line x1='12' y1='16' x2='12' y2='12' />
              <line x1='12' y1='8' x2='12.01' y2='8' />
            </svg>
          </InfoBtn>
          <TipBox $open={open}>{info}</TipBox>
        </TipWrap>
      ) : null}
    </Wrap>
  );
}

const Wrap = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: ${(props) => (props.$inline ? '0' : '0 auto')};
`;

const Title = styled.h2`
  font-size: 15.5px;
  font-weight: 600;
  color: var(--text);
  margin: 0;
`;

const InfoBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 0;
  padding: 4px;
  color: var(--muted);
  cursor: pointer;
`;

const TipBox = styled.span`
  display: ${(props) => (props.$open ? 'block' : 'none')};
  position: absolute;
  left: 0;
  top: calc(100% + 6px);
  width: min(280px, calc(100vw - 36px));
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.4;
  background: #1e293b;
  color: #f8fafc;
  border: 1px solid #475569;
  z-index: 40;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
  white-space: normal;
  text-align: left;

  @media (min-width: 769px) {
    left: 50%;
    transform: translateX(-50%);
  }
`;

const TipWrap = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;

  @media (hover: hover) {
    &:hover ${TipBox} {
      display: block;
    }
  }
`;

export default TooltipHeader;

import React from 'react';
import styled from 'styled-components';

function TooltipHeader({ title, info, inline = false }) {
  return (
    <Wrap $inline={inline}>
      {title ? <Title>{title}</Title> : null}
      {info ? (
        <TipWrap>
          <svg
            width='14'
            height='14'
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
          <TipBox>{info}</TipBox>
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

const TipBox = styled.span`
  display: none;
  position: absolute;
  left: 50%;
  top: calc(100% + 6px);
  transform: translateX(-50%);
  width: 280px;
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
`;

const TipWrap = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;
  color: var(--muted);
  cursor: help;

  &:hover ${TipBox} {
    display: block;
  }
`;

export default TooltipHeader;

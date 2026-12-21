import React from 'react';
import { Range, getTrackBackground } from 'react-range';
import styled from 'styled-components';

function SliderRange(props) {
  const values = props.weekRange;
  const setValues = props.setWeekRange;

  const STEP = 1;
  const MIN = 1;
  const MAX = Math.max(2, props.max);
  const RTL = false;

  return (
    <Wrap>
      <Display className='num'>
        Wk {values[0]}–{values[1]}
      </Display>
      <TrackWrap>
        <Range
          values={values}
          step={STEP}
          min={MIN}
          max={MAX}
          rtl={RTL}
          onChange={(vals) => setValues(vals)}
          renderTrack={({ props: trackProps, children }) => (
            <div
              onMouseDown={trackProps.onMouseDown}
              onTouchStart={trackProps.onTouchStart}
              style={{
                ...trackProps.style,
                height: '24px',
                display: 'flex',
                width: '100%',
              }}
            >
              <div
                ref={trackProps.ref}
                style={{
                  height: '5px',
                  width: '100%',
                  borderRadius: '3px',
                  background: getTrackBackground({
                    values,
                    colors: ['var(--border)', 'var(--accent)', 'var(--border)'],
                    min: MIN,
                    max: MAX,
                    rtl: RTL,
                  }),
                  alignSelf: 'center',
                }}
              >
                {children}
              </div>
            </div>
          )}
          renderThumb={({ props: thumbProps }) => (
            <div
              {...thumbProps}
              style={{
                ...thumbProps.style,
                height: '14px',
                width: '14px',
                borderRadius: '50%',
                backgroundColor: '#ffffff',
                border: '2px solid var(--accent)',
                boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
                outline: 'none',
              }}
            />
          )}
        />
      </TrackWrap>
    </Wrap>
  );
}

const Wrap = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 10px;
`;

const Display = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
`;

const TrackWrap = styled.div`
  width: 165px;
`;

export default SliderRange;

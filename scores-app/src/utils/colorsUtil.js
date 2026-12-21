/**
 * Returns a mid-vibrancy HSL color string (81% saturation, 67% lightness)
 * ranging from crimson (10) -> gold (62) -> emerald (115) for readable
 * high-contrast black ink across both dark and light mode tables.
 */
export const getHSLColor = (val, start, end, inverse) => {
  if (val == null || Number.isNaN(val)) {
    return null;
  }

  const hueA = 10;
  const hueB = 115;

  if (start === end) {
    return `hsl(58, 81%, 67%)`;
  }

  val = Math.min(val, end);
  val = Math.max(val, start);

  let mappedVal = hueA + ((hueB - hueA) / (end - start)) * (val - start);

  if (inverse) {
    mappedVal = hueA + hueB - mappedVal;
  }

  return `hsl(${Math.round(mappedVal)}, 81%, 67%)`;
};

export const WIN_BG = 'hsl(122, 74%, 64%)';
export const LOSS_BG = 'hsl(358, 82%, 72%)';
export const TIE_BG = 'hsl(50, 90%, 68%)';
export const NEUT_BG = 'var(--dt-neut-bg)';

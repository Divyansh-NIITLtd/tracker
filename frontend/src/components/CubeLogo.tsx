import React from 'react';

interface CubeLogoProps {
  className?: string;
  size?: number;
}

const CubeLogo: React.FC<CubeLogoProps> = ({ className = '', size = 32 }) => {
  // Center point
  const cx = 100;
  const cy = 95;

  // Vectors for isometric moduleion
  // Left-up, Right-up, Down
  const L = { x: -24, y: -14 };
  const R = { x: 24, y: -14 };
  const D = { x: 0, y: 26 };

  // Helper to construct polygon points string
  const getPoints = (
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    p3: { x: number; y: number },
    p4: { x: number; y: number }
  ) => `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`;

  // Facet Colors based on the user's image:
  // Green, Red, Yellow, Orange, Blue, Purple
  const colors = {
    green: '#009640',
    yellow: '#ffd500',
    orange: '#f26b21',
    red: '#e51937',
    blue: '#0069b4',
    purple: '#743f95',
    darkNavy: '#0f172a',
  };
  //test

  // Top Face Facet Colors (3x3 grid)
  const topColors = [
    [colors.green, colors.purple, colors.orange],
    [colors.orange, colors.yellow, colors.green],
    [colors.blue, colors.red, colors.yellow],
  ];

  // Left Face Facet Colors (3x3 grid)
  const leftColors = [
    [colors.yellow, colors.purple, colors.red],
    [colors.red, colors.yellow, colors.green],
    [colors.blue, colors.yellow, colors.yellow],
  ];

  // Right Face Facet Colors (3x3 grid)
  const rightColors = [
    [colors.orange, colors.green, colors.red],
    [colors.yellow, colors.orange, colors.green],
    [colors.blue, colors.orange, colors.yellow],
  ];

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Glow Effect */}
      <defs>
        <filter id="cube-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <g filter="url(#cube-glow)">
        {/* TOP FACE */}
        {topColors.map((row, i) =>
          row.map((color, j) => {
            const p1 = { x: cx + i * L.x + j * R.x, y: cy + i * L.y + j * R.y };
            const p2 = { x: cx + (i + 1) * L.x + j * R.x, y: cy + (i + 1) * L.y + j * R.y };
            const p3 = { x: cx + (i + 1) * L.x + (j + 1) * R.x, y: cy + (i + 1) * L.y + (j + 1) * R.y };
            const p4 = { x: cx + i * L.x + (j + 1) * R.x, y: cy + i * L.y + (j + 1) * R.y };

            // Center of the rhombus to place optional mini icon/dot
            const center = {
              x: (p1.x + p2.x + p3.x + p4.x) / 4,
              y: (p1.y + p2.y + p3.y + p4.y) / 4,
            };

            return (
              <g key={`top-${i}-${j}`}>
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill={color}
                  stroke={colors.darkNavy}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {/* Subtle highlight */}
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill="white"
                  fillOpacity="0.08"
                />
                {/* Mini decoration icon details */}
                {((i === 0 && j === 0) || (i === 1 && j === 1) || (i === 2 && j === 2)) && (
                  <circle cx={center.x} cy={center.y} r="2" fill="white" fillOpacity="0.8" />
                )}
              </g>
            );
          })
        )}

        {/* LEFT FACE */}
        {leftColors.map((row, i) =>
          row.map((color, k) => {
            const p1 = { x: cx + i * L.x + k * D.x, y: cy + i * L.y + k * D.y };
            const p2 = { x: cx + (i + 1) * L.x + k * D.x, y: cy + (i + 1) * L.y + k * D.y };
            const p3 = { x: cx + (i + 1) * L.x + (k + 1) * D.x, y: cy + (i + 1) * L.y + (k + 1) * D.y };
            const p4 = { x: cx + i * L.x + (k + 1) * D.x, y: cy + i * L.y + (k + 1) * D.y };

            const center = {
              x: (p1.x + p2.x + p3.x + p4.x) / 4,
              y: (p1.y + p2.y + p3.y + p4.y) / 4,
            };

            return (
              <g key={`left-${i}-${k}`}>
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill={color}
                  stroke={colors.darkNavy}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {/* Shadow overlay */}
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill="black"
                  fillOpacity="0.12"
                />
                {((i === 0 && k === 1) || (i === 1 && k === 2)) && (
                  <circle cx={center.x} cy={center.y} r="1.8" fill="white" fillOpacity="0.8" />
                )}
              </g>
            );
          })
        )}

        {/* RIGHT FACE */}
        {rightColors.map((row, j) =>
          row.map((color, k) => {
            const p1 = { x: cx + j * R.x + k * D.x, y: cy + j * R.y + k * D.y };
            const p2 = { x: cx + (j + 1) * R.x + k * D.x, y: cy + (j + 1) * R.y + k * D.y };
            const p3 = { x: cx + (j + 1) * R.x + (k + 1) * D.x, y: cy + (j + 1) * R.y + (k + 1) * D.y };
            const p4 = { x: cx + j * R.x + (k + 1) * D.x, y: cy + j * R.y + (k + 1) * D.y };

            const center = {
              x: (p1.x + p2.x + p3.x + p4.x) / 4,
              y: (p1.y + p2.y + p3.y + p4.y) / 4,
            };

            return (
              <g key={`right-${j}-${k}`}>
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill={color}
                  stroke={colors.darkNavy}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {/* Highlight/shadow overlay */}
                <polygon
                  points={getPoints(p1, p2, p3, p4)}
                  fill="white"
                  fillOpacity="0.04"
                />
                {((j === 1 && k === 0) || (j === 2 && k === 1)) && (
                  <circle cx={center.x} cy={center.y} r="1.8" fill="white" fillOpacity="0.8" />
                )}
              </g>
            );
          })
        )}
      </g>
    </svg>
  );
};

export default CubeLogo;

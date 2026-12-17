import React from 'react';

export type SnapBotReaction = 'idle' | 'thinking' | 'happy' | 'alert' | 'helpful' | 'celebrate' | 'error';

interface SnapBotAvatarProps {
  reaction?: SnapBotReaction;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  floating?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 28,
  md: 36,
  lg: 44,
  xl: 64,
};

export const SnapBotAvatar: React.FC<SnapBotAvatarProps> = ({
  reaction = 'idle',
  size = 'md',
  floating = false,
  className = '',
}) => {
  const px = SIZE_MAP[size];
  const isThinking = reaction === 'thinking';
  const isHappy = reaction === 'happy' || reaction === 'celebrate';
  const isAlert = reaction === 'alert';
  const isError = reaction === 'error';

  const eyeColor = isAlert
    ? '#fbbf24'
    : isError
    ? '#fb7185'
    : isHappy
    ? '#6ee7b7'
    : '#bebbfa';

  const antennaColor = isAlert
    ? '#f59e0b'
    : isError
    ? '#f43f5e'
    : isHappy
    ? '#34d399'
    : '#9993f5';

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${
        floating ? 'snapbot-float' : ''
      } ${className}`}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={px}
        height={px}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="snapbotHeadGrad" x1="8" y1="14" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#eaeafe" />
          </linearGradient>
          <linearGradient id="snapbotVisorGrad" x1="14" y1="22" x2="50" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0b142b" />
            <stop offset="100%" stopColor="#132042" />
          </linearGradient>
          <linearGradient id="snapbotAccentGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6e63eb" />
            <stop offset="100%" stopColor="#4338ca" />
          </linearGradient>
        </defs>

        {/* Antenna stem & glowing beacon */}
        <line x1="32" y1="8" x2="32" y2="16" stroke="#6e63eb" strokeWidth="2.8" strokeLinecap="round" />
        <circle
          cx="32"
          cy="7"
          r={isThinking || reaction === 'celebrate' ? 4.4 : 3.6}
          fill={antennaColor}
          className="transition-all duration-200"
        />
        <circle cx="32" cy="7" r="6.5" fill={antennaColor} opacity={isThinking ? 0.32 : 0.16} />

        {/* Ear / Sensor pods */}
        <rect x="4.5" y="27" width="6" height="14" rx="3" fill="url(#snapbotAccentGrad)" />
        <rect x="53.5" y="27" width="6" height="14" rx="3" fill="url(#snapbotAccentGrad)" />

        {/* Head shell */}
        <rect
          x="10"
          y="15"
          width="44"
          height="38"
          rx="14"
          fill="url(#snapbotHeadGrad)"
          stroke="#6e63eb"
          strokeWidth="2.2"
        />

        {/* Chin / Collar accent */}
        <rect x="22" y="53" width="20" height="4.5" rx="2.25" fill="#5548d9" opacity="0.85" />

        {/* Dark Navy Visor */}
        <rect
          x="15.5"
          y="21.5"
          width="33"
          height="23"
          rx="9"
          fill="url(#snapbotVisorGrad)"
          stroke="#312e81"
          strokeWidth="1.2"
        />

        {/* Visor subtle top reflection */}
        <path
          d="M21 24.5H43"
          stroke="#ffffff"
          strokeOpacity="0.14"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Expressive Digital Eyes */}
        {isThinking ? (
          <g>
            <circle cx="24" cy="31.5" r="2.2" fill="#bebbfa" className="snapbot-typing-dot" />
            <circle
              cx="32"
              cy="31.5"
              r="2.2"
              fill="#9993f5"
              className="snapbot-typing-dot"
              style={{ animationDelay: '0.18s' }}
            />
            <circle
              cx="40"
              cy="31.5"
              r="2.2"
              fill="#bebbfa"
              className="snapbot-typing-dot"
              style={{ animationDelay: '0.36s' }}
            />
          </g>
        ) : isHappy ? (
          <g>
            <path
              d="M21.5 32.5C22.5 29.8 25.8 29.8 26.8 32.5"
              stroke={eyeColor}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M37.2 32.5C38.2 29.8 41.5 29.8 42.5 32.5"
              stroke={eyeColor}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        ) : isError ? (
          <g>
            <path d="M22 29.5L26.5 33.5M26.5 29.5L22 33.5" stroke={eyeColor} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M37.5 29.5L42 33.5M42 29.5L37.5 33.5" stroke={eyeColor} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        ) : (
          <g className="snapbot-eyes-blink">
            <rect x="21.5" y="28.2" width="5.2" height="6.8" rx="2.6" fill={eyeColor} />
            <rect x="37.3" y="28.2" width="5.2" height="6.8" rx="2.6" fill={eyeColor} />
            <circle cx="25" cy="30" r="1" fill="#ffffff" opacity="0.85" />
            <circle cx="40.8" cy="30" r="1" fill="#ffffff" opacity="0.85" />
          </g>
        )}

        {/* Friendly Mouth Expression */}
        {isHappy ? (
          <path
            d="M26.5 37.5C28.5 40.3 35.5 40.3 37.5 37.5"
            stroke={eyeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : isAlert ? (
          <line x1="27.5" y1="38.5" x2="36.5" y2="38.5" stroke={eyeColor} strokeWidth="2.2" strokeLinecap="round" />
        ) : isError ? (
          <path
            d="M27.5 39.8C29.5 37.5 34.5 37.5 36.5 39.8"
            stroke={eyeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M27.5 37.8C29.5 39.7 34.5 39.7 36.5 37.8"
            stroke={eyeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
};

import React from 'react';

interface PersonalSealProps {
  name: string;
}

export const PersonalSeal: React.FC<PersonalSealProps> = ({ name }) => {
  const cleanName = name.trim();
  const chars = Array.from(cleanName.replace(/\s+/g, ''));

  if (!chars.length) return null;

  return (
    <svg
      viewBox="0 0 100 100"
      width="46"
      height="46"
      role="img"
      aria-label={`${cleanName} 개인 인장`}
      className="block shrink-0 mx-auto"
    >
      <title>{cleanName} 개인 인장</title>

      <circle
        cx="50" cy="50" r="44"
        fill="none" stroke="#B91C1C"
        strokeWidth="3"
      />
      <circle
        cx="50" cy="50" r="39"
        fill="none" stroke="#B91C1C"
        strokeWidth="1"
      />

      <g
        fill="#B91C1C"
        fontFamily="'Batang', 'AppleMyungjo', serif"
        fontWeight="700"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {chars.length === 3 ? (
          <>
            <text x="66" y="50" fontSize="29">{chars[0]}</text>
            <text x="34" y="33" fontSize="27">{chars[1]}</text>
            <text x="34" y="66" fontSize="27">{chars[2]}</text>
          </>
        ) : chars.length === 2 ? (
          <>
            <text x="50" y="33" fontSize="29">{chars[0]}</text>
            <text x="50" y="66" fontSize="29">{chars[1]}</text>
          </>
        ) : chars.length === 4 ? (
          chars.map((char, index) => (
            <text
              key={index}
              x={index < 2 ? 65 : 35}
              y={index % 2 === 0 ? 33 : 66}
              fontSize="25"
            >
              {char}
            </text>
          ))
        ) : (
          <text
            x="50" y="50"
            fontSize={Math.min(30, 68 / chars.length)}
          >
            {chars.join('')}
          </text>
        )}
      </g>
    </svg>
  );
};

/** Logotipo de Huellitas: huella estilizada con corazón. */
export function Logo({ size = 76 }: { size?: number }) {
  return (
    <svg className="logo-svg" width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="Huellitas">
      <rect width="512" height="512" rx="150" fill="#9CAF88" />
      <g fill="#FBF5E6">
        <ellipse cx="256" cy="318" rx="92" ry="78" />
        <ellipse cx="142" cy="226" rx="40" ry="50" transform="rotate(-20 142 226)" />
        <ellipse cx="214" cy="158" rx="40" ry="52" transform="rotate(-6 214 158)" />
        <ellipse cx="298" cy="158" rx="40" ry="52" transform="rotate(6 298 158)" />
        <ellipse cx="370" cy="226" rx="40" ry="50" transform="rotate(20 370 226)" />
      </g>
      <path d="M256 362c-26-21-46-34-46-55a25 25 0 0 1 46-13 25 25 0 0 1 46 13c0 21-20 34-46 55z" fill="#D98E6A" />
    </svg>
  );
}

/** Icono de la moneda del juego. */
export function Paw({ size = 22, color = '#4A3B32' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="100 100 312 300" aria-hidden fill={color}>
      <ellipse cx="256" cy="318" rx="92" ry="78" />
      <ellipse cx="142" cy="226" rx="40" ry="50" transform="rotate(-20 142 226)" />
      <ellipse cx="214" cy="158" rx="40" ry="52" transform="rotate(-6 214 158)" />
      <ellipse cx="298" cy="158" rx="40" ry="52" transform="rotate(6 298 158)" />
      <ellipse cx="370" cy="226" rx="40" ry="50" transform="rotate(20 370 226)" />
    </svg>
  );
}

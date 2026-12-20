export const VAULT_BG_GIFS = [
  '/signin-bg.gif',
  '/signin-bg-2.gif',
  '/signin-bg-3.gif',
  '/signin-bg-4.gif',
  '/signin-bg-5.gif',
  '/signin-bg-6.gif',
  '/signin-bg-7.gif',
  '/signin-bg-8.gif',
];

export interface VaultBackgroundProps {
  activeIndex: number;
}

/**
 * Restrained matte carbon backdrop with subtle desaturated ambient imagery.
 */
export function VaultBackground({ activeIndex }: VaultBackgroundProps) {
  return (
    <>
      {VAULT_BG_GIFS.map((src, idx) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 h-full w-full object-cover scale-105 grayscale-[45%] contrast-[0.92] transition-opacity duration-1000 ${
            idx === activeIndex ? 'opacity-25' : 'opacity-0'
          }`}
        />
      ))}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 65% at 50% 42%, oklch(0.16 0.008 245 / 0.52), oklch(0.11 0.005 245 / 0.92))',
        }}
      />
    </>
  );
}

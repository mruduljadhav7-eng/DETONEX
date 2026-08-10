import detonexMark from '@assets/detonex-logo-mark.svg';
import valyrisMark from '@assets/valyris-logo-mark.svg';

interface LogoMarkProps {
  variant: 'detonex' | 'valyris';
  size?: number;
  className?: string;
}

/** Icon-only brand mark (no text baked into the SVG — wordmarks are set in real text elsewhere). */
export function LogoMark({ variant, size = 48, className = '' }: LogoMarkProps) {
  const src = variant === 'detonex' ? detonexMark : valyrisMark;
  const alt = variant === 'detonex' ? 'DETONEX logo mark' : 'Valyris Systems logo mark';
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 ${className}`}
      data-testid={`img-logo-mark-${variant}`}
    />
  );
}

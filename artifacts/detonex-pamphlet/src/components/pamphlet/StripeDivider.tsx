interface StripeDividerProps {
  className?: string;
  height?: number;
}

/**
 * Diagonal navy/gold hazard-stripe accent bar — the pamphlet's recurring
 * "shock front" motif, tying the brand palette to the product's domain.
 */
export function StripeDivider({ className = '', height = 6 }: StripeDividerProps) {
  return (
    <div
      className={`w-full ${className}`}
      style={{
        height,
        backgroundImage:
          'repeating-linear-gradient(135deg, #C9973A 0px, #C9973A 10px, #0B1E3D 10px, #0B1E3D 20px)',
      }}
      aria-hidden="true"
      data-testid="divider-stripe"
    />
  );
}

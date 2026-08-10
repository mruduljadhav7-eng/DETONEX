import { type ReactNode } from 'react';

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="h-2 w-2 rotate-45 bg-accent shrink-0" aria-hidden="true" />
      <h2 className="text-[11.5px] font-black tracking-[0.14em] text-primary uppercase whitespace-nowrap">
        {children}
      </h2>
      <span className="h-px flex-1 bg-border" aria-hidden="true" />
    </div>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div data-testid={`stat-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
      <div className="text-[22px] font-black text-accent leading-none">{value}</div>
      <div className="text-[9px] font-semibold text-white/70 uppercase tracking-wide mt-1">
        {label}
      </div>
    </div>
  );
}

export function PlatformChip({ children }: { children: ReactNode }) {
  return (
    <span className="text-[9.5px] font-bold uppercase tracking-wide text-white bg-white/10 border border-white/25 rounded-sm px-2 py-1 whitespace-nowrap">
      {children}
    </span>
  );
}

export function PageFooter({ page }: { page: 1 | 2 }) {
  return (
    <div className="px-10 pb-5 pt-2.5 absolute bottom-0 left-0 right-0">
      <div
        className="h-[3px] w-full"
        style={{
          backgroundImage:
            'repeating-linear-gradient(135deg, #C9973A 0px, #C9973A 8px, #0B1E3D 8px, #0B1E3D 16px)',
        }}
        aria-hidden="true"
      />
      <div className="flex items-center justify-between mt-2 text-[10px] text-muted-foreground">
        <span className="font-bold text-primary tracking-wide">
          DETONEX <span className="font-medium text-muted-foreground">by Valyris Systems</span>
        </span>
        <span data-testid={`text-page-number-${page}`}>Page {page} of 2</span>
      </div>
    </div>
  );
}

/** Fixed-height "bezel" frame for screenshots/charts — guarantees predictable page layout
 *  regardless of the source image's native resolution, and never crops real content.
 *
 *  `fitWidth` makes the frame hug the image's own aspect ratio at the given height
 *  (centered) instead of stretching to the full column width — use this when the
 *  image is noticeably squarer/taller than the column, so `contain` doesn't leave
 *  dead space inside the border on both sides. */
export function MediaFrame({
  src,
  alt,
  height,
  testId,
  fit = 'contain',
  fitWidth = false,
}: {
  src: string;
  alt: string;
  height: number;
  testId: string;
  fit?: 'contain' | 'cover';
  fitWidth?: boolean;
}) {
  return (
    <div
      className={`border-2 border-primary bg-muted/40 flex items-center justify-center overflow-hidden ${fitWidth ? 'w-fit mx-auto' : ''}`}
      style={{ height }}
    >
      <img
        src={src}
        alt={alt}
        className={fitWidth ? 'h-full w-auto' : 'w-full h-full'}
        style={fitWidth ? undefined : { objectFit: fit, objectPosition: fit === 'cover' ? 'top' : 'center' }}
        data-testid={testId}
      />
    </div>
  );
}

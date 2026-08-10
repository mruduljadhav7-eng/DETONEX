interface FeatureCardProps {
  title: string;
  description: string;
}

function slugify(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/** Feature bullet card with a rotated gold "diamond" marker, echoing the logo marks' crystal facets. */
export function FeatureCard({ title, description }: FeatureCardProps) {
  return (
    <div
      className="border border-border p-2"
      data-testid={`card-feature-${slugify(title)}`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="mt-[3px] h-2.5 w-2.5 rotate-45 bg-accent shrink-0"
          aria-hidden="true"
        />
        <div>
          <h4 className="text-[12.5px] font-bold text-primary leading-tight">
            {title}
          </h4>
          <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

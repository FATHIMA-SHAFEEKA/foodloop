
import {
  EmptyState,
} from "../../components/feedback/EmptyState";

interface FeaturePlaceholderProps {
  title: string;
  description: string;
}

export function FeaturePlaceholder({
  title,
  description,
}: FeaturePlaceholderProps) {
  return (
    <section className="page-container py-8">
      <h1 className="text-heading-1 text-content">
        {title}
      </h1>

      <p className="mb-6 mt-2 text-body text-content-secondary">
        {description}
      </p>

      <EmptyState
        title="Feature under development"
        description="This page will be connected to its corresponding application functionality in an upcoming milestone."
      />
    </section>
  );
}

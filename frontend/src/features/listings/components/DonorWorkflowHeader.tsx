import type { ReactNode } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

interface DonorWorkflowHeaderProps {
  title: string;
  description?: string;
  back?: { to: string; label: string };
  action?: ReactNode;
}

export function DonorWorkflowHeader({ title, description, back, action }: DonorWorkflowHeaderProps) {
  return (
    <header className="donor-workflow-header">
      {back && (
        <Link to={back.to} className="donor-workflow-back">
          <ArrowLeft size={18} aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="donor-workflow-title">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action && <div className="donor-workflow-header-action">{action}</div>}
      </div>
    </header>
  );
}

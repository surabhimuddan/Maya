import { Link } from "react-router";
import { EmptyState } from "../components/ui";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Not found");
  return (
    <EmptyState title="Page not found" action={<Link className="btn-primary" to="/">Go to dashboard</Link>}>
      The page you were looking for does not exist.
    </EmptyState>
  );
}

import { BookOpen } from "lucide-react";
import { Link } from "react-router";

export function Logo({ className = "" }: { className?: string }) {
  return <Link to="/welcome" className={`signature inline-flex items-center gap-2 ${className}`}><BookOpen aria-hidden="true" size={25}/>Illusion</Link>;
}

import { Navigate, useLocation } from 'react-router';

/** Replaces an alias or an index route without dropping deep-link state. */
export function ReplacePath({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

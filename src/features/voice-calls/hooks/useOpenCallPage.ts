import { useLocation, useNavigate } from 'react-router-dom';

/** Opens the full call page and remembers where minimizing it should lead back to. */
export function useOpenCallPage() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (callId: string) => navigate(`/calls/${callId}`, { state: { returnTo: pathname + search } });
}

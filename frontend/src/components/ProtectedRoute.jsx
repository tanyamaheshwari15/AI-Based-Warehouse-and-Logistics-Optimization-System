import { Navigate } from "react-router-dom";
import useSession from "../useSession.js";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isLoading } = useSession();
  if (isLoading) {
    return <main className="container py-5"><div className="text-center" role="status">Validating your session…</div></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const destination = user.role === "Admin" ? "/admin" :
      user.role === "Warehouse Manager" ? "/warehouse" : "/customer";
    return <Navigate to={destination} replace />;
  }
  return children;
}

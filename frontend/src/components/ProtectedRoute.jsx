import { Navigate } from "react-router-dom";
import useSession from "../useSession.js";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user } = useSession();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const destination = user.role === "Admin" ? "/admin" :
      user.role === "Warehouse Manager" ? "/warehouse" : "/customer";
    return <Navigate to={destination} replace />;
  }
  return children;
}

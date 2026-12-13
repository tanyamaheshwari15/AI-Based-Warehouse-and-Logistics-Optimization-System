import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { SessionProvider } from "./SessionContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Layout from "./components/Layout.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import RoleWorkspace from "./pages/RoleWorkspace.jsx";
import useSession from "./useSession.js";
import "./App.css";

function RoleDashboardRedirect() {
  const { user } = useSession();
  const destination = user?.role === "Admin" ? "/admin" :
    user?.role === "Warehouse Manager" ? "/warehouse" : "/customer";
  return <Navigate to={destination} replace />;
}

function RolePageRedirect({ destinations }) {
  const { user } = useSession();
  return <Navigate to={destinations[user?.role] || "/dashboard"} replace />;
}

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute> }>
              
            <Route path="/dashboard" element={<RoleDashboardRedirect />} />
            <Route path="/warehouses" element={<RolePageRedirect destinations={{ Admin: "/admin/warehouses", "Warehouse Manager": "/warehouse", Customer: "/customer" }} />} />
            <Route path="/inventory" element={<RolePageRedirect destinations={{ Admin: "/admin/inventory", "Warehouse Manager": "/warehouse/verification", Customer: "/customer/catalog" }} />} />
            <Route path="/orders" element={<RolePageRedirect destinations={{ Admin: "/admin/orders", "Warehouse Manager": "/warehouse/orders", Customer: "/customer/orders" }} />} />
            <Route path="/optimization" element={<RolePageRedirect destinations={{ Admin: "/admin/optimization", "Warehouse Manager": "/warehouse/allocation", Customer: "/customer" }} />} />
            <Route path="/ai-insights" element={<RolePageRedirect destinations={{ Admin: "/admin/insights", "Warehouse Manager": "/warehouse/anomalies", Customer: "/customer" }} />} />

            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/warehouses" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/inventory" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/orders" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/roads" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/users" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/audit" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/admin/issues" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />

            <Route path="/warehouse" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/verification" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/reliability" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/forecast" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/anomalies" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/issues" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/simulation" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/allocation" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/routes" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/orders" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/warehouse/audit" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />

            <Route path="/customer" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/catalog" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/availability" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/place-order" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/orders" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/tracking" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/notifications" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
            <Route path="/customer/support" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />

            <Route path="/admin/*" element={
              <ProtectedRoute allowedRoles={["Admin"]}><RoleWorkspace role="Admin" /></ProtectedRoute>
            } />
            <Route path="/warehouse/*" element={
              <ProtectedRoute allowedRoles={["Warehouse Manager"]}><RoleWorkspace role="Warehouse Manager" /></ProtectedRoute>
            } />
            <Route path="/customer/*" element={
              <ProtectedRoute allowedRoles={["Customer"]}><RoleWorkspace role="Customer" /></ProtectedRoute>
            } />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}

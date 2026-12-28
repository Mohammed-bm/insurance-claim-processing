import { Route, Routes } from "react-router-dom";
import { Layout, ProtectedRoute } from "./components/Layout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import History from "./pages/History";
import ClaimDetails from "./pages/ClaimDetails";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/claims" element={<History />} />
          <Route
            path="/claims/:claimId"
            element={<ClaimDetails />}
          />
        </Route>
      </Route>

      <Route path="*" element={<p>Page not found</p>} />
    </Routes>
  );
}

import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router";
import './App.css';
import ValuationPage from "./pages/valuation.js";
import AdminLogin from "./pages/admin/Login.js";
import AdminDashboard from "./pages/admin/Dashboard.js";
import PrivateRoute from "./components/PrivateRoute.js";
import 'leaflet/dist/leaflet.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<ValuationPage />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin/dashboard"
          element={
            <PrivateRoute>
              <AdminDashboard />
            </PrivateRoute>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;

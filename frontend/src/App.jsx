import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { TelemetryProvider } from './contexts/TelemetryContext';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AnimalsPage from './pages/AnimalsPage';
import AnimalDetailPage from './pages/AnimalDetailPage';
import EnclosuresPage from './pages/EnclosuresPage';
import VeterinaryPage from './pages/VeterinaryPage';
import FeedingPage from './pages/FeedingPage';
import StaffPage from './pages/StaffPage';
import AssetsPage from './pages/AssetsPage';
import InventoryPage from './pages/InventoryPage';
import IncidentsPage from './pages/IncidentsPage';
import ReportsPage from './pages/ReportsPage';
import DigitalTwinPage from './pages/DigitalTwinPage';
import CVFeedPage from './pages/CVFeedPage';
import AWIMSAnalyticsPage from './pages/AWIMSAnalyticsPage';

export default function App() {
  return (
    <AuthProvider>
      <TelemetryProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          
          {/* Protected Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              {/* Accessible by all authenticated roles */}
              <Route path="/" element={<DashboardPage />} />
              <Route path="/animals" element={<AnimalsPage />} />
              <Route path="/animals/:id" element={<AnimalDetailPage />} />
              <Route path="/enclosures" element={<EnclosuresPage />} />
              <Route path="/incidents" element={<IncidentsPage />} />
              <Route path="/digital-twin" element={<DigitalTwinPage />} />
              <Route path="/digital-twin/cv/:animal_id" element={<CVFeedPage />} />

              {/* Vets and Admins */}
              <Route element={<ProtectedRoute roles={['ADMIN', 'VETERINARIAN']} />}>
                <Route path="/veterinary" element={<VeterinaryPage />} />
                <Route path="/analytics" element={<AWIMSAnalyticsPage />} />
              </Route>

              {/* Keepers and Admins */}
              <Route element={<ProtectedRoute roles={['ADMIN', 'ZOOKEEPER']} />}>
                <Route path="/feeding" element={<FeedingPage />} />
              </Route>

              {/* Admin only */}
              <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                <Route path="/staff" element={<StaffPage />} />
                <Route path="/assets" element={<AssetsPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/reports" element={<ReportsPage />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </TelemetryProvider>
    </AuthProvider>
  );
}

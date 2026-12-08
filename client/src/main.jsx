import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import './styles/base.css';
import './styles/app.css';
import { AppProvider } from './lib/app.jsx';
import Header from './components/Header.jsx';
import { Guard } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import EventPage from './pages/EventPage.jsx';
import Tickets from './pages/Tickets.jsx';
import Teams from './pages/Teams.jsx';
import Profile from './pages/Profile.jsx';
import Organizer from './pages/Organizer.jsx';
import Admin from './pages/Admin.jsx';
import ForOrganizers from './pages/ForOrganizers.jsx';
import { Login, Signup } from './pages/Auth.jsx';
import { AllEvents, About, NotFound, Footer } from './pages/Misc.jsx';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { scrollTo({ top: 0 }); }, [pathname]);
  return null;
}

function App() {
  return (
    <>
      <ScrollTop />
      <Header />
      <main id="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<AllEvents />} />
          <Route path="/events/:id" element={<EventPage />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/tickets" element={<Guard><Tickets /></Guard>} />
          <Route path="/profile" element={<Guard><Profile /></Guard>} />
          <Route path="/organizer" element={<Guard roles={['organizer', 'admin']}><Organizer /></Guard>} />
          <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
          <Route path="/for-organizers" element={<ForOrganizers />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider><App /></AppProvider>
    </BrowserRouter>
  </StrictMode>,
);

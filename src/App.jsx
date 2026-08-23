import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import ScrollToTop from './components/layout/ScrollToTop';
import BackgroundMusic from './components/common/BackgroundMusic';
import Home from './pages/Home';
import Videos from './pages/Videos';
import AboutContact from './pages/AboutContact';
import AlbumStory from './pages/AlbumStory';
import Login from './pages/Login';
import Dashboard from './pages/Admin/Dashboard';

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <div className="w-full min-h-screen bg-[#050505] font-sans text-gray-100 selection:bg-white selection:text-black relative">
        {/* Global Visible Architectural Grid System */}
        <div className="fixed inset-0 pointer-events-none z-0 bg-grid-system" />
        
        {/* Studio Spotlight Vignette */}
        <div 
          className="fixed inset-0 pointer-events-none z-0" 
          style={{
            background: 'radial-gradient(ellipse at 50% 50%, rgba(255, 255, 255, 0.08) 0%, rgba(5, 5, 5, 0.6) 60%, #050505 95%)'
          }}
        />

        <Navbar />
        <main className="relative z-10">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/portfolio" element={<Home />} />
            <Route path="/portfolio/:albumId" element={<AlbumStory />} />
            <Route path="/films" element={<Videos />} />
            <Route path="/videos" element={<Videos />} />
            <Route path="/about" element={<AboutContact />} />
            <Route path="/contact" element={<AboutContact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/upload" element={<Dashboard />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        
        {/* Global Persistent Ambient Background Music Controller */}
        <BackgroundMusic />
      </div>
    </Router>
  );
}

import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  MapPin, Navigation, Clock, Sparkles, Building2, 
  Coffee, Dumbbell, Shield, Compass, Search, ExternalLink 
} from 'lucide-react';
import api from '../services/api';

export default function CampusMapPage() {
  const [locations, setLocations] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState(null);

  const categories = [
    { id: 'all', label: 'All Places' },
    { id: 'academic', label: 'Academic & SOICT' },
    { id: 'library', label: 'Library' },
    { id: 'hostel', label: 'Hostels' },
    { id: 'sports', label: 'Indoor Stadium' },
    { id: 'meditation', label: 'Dhyan Kendra' },
    { id: 'food', label: 'Food Courts' },
  ];

  const fetchLocations = async () => {
    try {
      const res = await api.get(`/campus/?category=${category}&search=${search}`);
      setLocations(res.data);
      if (!selectedLocation && res.data.length > 0) {
        setSelectedLocation(res.data[0]);
      }
    } catch (e) {
      const fallback = [
        {
          id: 1,
          name: 'School of ICT (Academic Block)',
          category: 'academic',
          description: 'Houses Computer Science, Electronics & Communication, AI & Data Science departments, high-performance computing labs, and seminar halls.',
          image: 'https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 42, y: 38 },
          facilities: ['High Performance Labs', 'Seminar Halls', 'Smart Classrooms', 'Wi-Fi 6', 'Faculty Chambers'],
          timings: '8:00 AM - 6:00 PM',
          popular_for: 'CSE & ECE Labs, Hackathons, Technical Workshops',
          building_code: 'SOICT-01',
        },
        {
          id: 2,
          name: 'Central Bodhisattva Dr. B.R. Ambedkar Library',
          category: 'library',
          description: 'Iconic multi-story architectural centerpiece with over 200,000+ volumes, automated RFID kiosk, digital journal databases, and 24/7 air-conditioned reading halls.',
          image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 52, y: 48 },
          facilities: ['Air Conditioned', 'RFID Kiosks', 'Digital Research Lab', 'Café', 'Silent Reading Pods'],
          timings: '8:00 AM - 10:00 PM (Exam extended)',
          popular_for: 'Silent Study, Research Papers, Book Lending',
          building_code: 'LIB-CENTRAL',
        },
        {
          id: 3,
          name: 'Mahatma Jyotiba Phule Dhyan Kendra',
          category: 'meditation',
          description: 'World-renowned architectural marvel and meditation dome capable of seating over 2,000 people in silent contemplation and mindfulness.',
          image: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 32, y: 55 },
          facilities: ['Silent Meditation Zone', 'Gardens', 'Reflecting Pools', 'Acoustic Dome'],
          timings: '6:00 AM - 8:00 PM',
          popular_for: 'Meditation, Peaceful Walks, Photography',
          building_code: 'DHYAN-KENDRA',
        },
        {
          id: 4,
          name: 'Indoor Stadium & Gymnasium',
          category: 'sports',
          description: 'Olympic-standard indoor sports facility with wooden badminton courts, table tennis arena, basketball court, and modern fitness gym.',
          image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 68, y: 32 },
          facilities: ['Badminton Courts', 'Modern Gym', 'Basketball Arena', 'Locker Rooms', 'Medical Aid'],
          timings: '6:00 AM - 9:00 PM',
          popular_for: 'Badminton Tournaments, Weight Training, Sports Meets',
          building_code: 'SPORTS-COMPLEX',
        },
        {
          id: 5,
          name: 'Central Cafeteria & Food Court',
          category: 'food',
          description: 'Vibrant student hub featuring multi-cuisine dining options, coffee counters, ice cream parlors, and outdoor shaded seating.',
          image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 48, y: 62 },
          facilities: ['Multi-cuisine', 'Outdoor Seating', 'Juice Bar', 'Evening Snacks'],
          timings: '8:00 AM - 11:30 PM',
          popular_for: 'Student Hangouts, Late Evening Tea, Club Meetings',
          building_code: 'FOOD-COURT',
        },
        {
          id: 6,
          name: 'Sant Kabir Hostel (Boys)',
          category: 'hostel',
          description: 'Spacious residential block with single & double occupancy rooms, high-speed Wi-Fi, badminton quadrangle, common room, and dining mess.',
          image: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&auto=format&fit=crop&q=80',
          coordinates: { x: 25, y: 28 },
          facilities: ['Mess Dining', 'Wi-Fi', 'Sports Quad', 'Common TV Room', '24/7 Security'],
          timings: '24 Hours',
          popular_for: 'Senior Boys Residence',
          building_code: 'HOSTEL-SKB',
        },
      ];
      setLocations(fallback);
      if (!selectedLocation) setSelectedLocation(fallback[0]);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, [category, search]);

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Compass className="w-6 h-6 text-indigo-600" />
                  <span>Interactive Campus Navigator</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Explore Gautam Buddha University's 511-acre campus: Academic Blocks, Central Library, Meditation Dome, and Hostels.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find departments, hostels..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${category === cat.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Interactive Campus Map Canvas & Detail View */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              
              {/* Map Canvas (Left 7 Cols) */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-slate-100 shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-indigo-600" /> 511-Acre GBU Campus Masterplan
                  </span>
                  <span className="text-[11px] text-slate-400">Click any pin to inspect location</span>
                </div>

                {/* Simulated Campus Layout Visual */}
                <div className="relative w-full aspect-[4/3] bg-gradient-to-br from-emerald-50/50 via-slate-100 to-indigo-50/40 rounded-2xl border border-slate-200/80 overflow-hidden shadow-inner select-none">
                  {/* Decorative Campus Roads and Water Bodies */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
                    <path d="M 0,200 Q 250,150 500,220 T 1000,180" fill="none" stroke="#94a3b8" strokeWidth="12" strokeDasharray="6 4" />
                    <circle cx="52%" cy="48%" r="45" fill="#bae6fd" opacity="0.5" />
                    <circle cx="32%" cy="55%" r="65" fill="#bbf7d0" opacity="0.3" />
                  </svg>

                  {/* Campus Pins */}
                  {locations.map((loc) => {
                    const isSelected = selectedLocation?.id === loc.id;
                    const coords = loc.coordinates || { x: 50, y: 50 };
                    return (
                      <button
                        key={loc.id}
                        onClick={() => setSelectedLocation(loc)}
                        style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 group transition-transform ${isSelected ? 'scale-125 z-20' : 'hover:scale-110 z-10'}`}
                      >
                        <div className={`p-2 rounded-2xl shadow-lg border flex items-center gap-1.5 ${isSelected ? 'bg-indigo-600 text-white border-indigo-700 ring-4 ring-indigo-200' : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-400'}`}>
                          <MapPin className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-indigo-600'}`} />
                          <span className="text-[10px] font-bold whitespace-nowrap hidden sm:inline">
                            {loc.name.split(' ')[0]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Location Inspector Card (Right 5 Cols) */}
              <div className="lg:col-span-5">
                {selectedLocation ? (
                  <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-4">
                    <div className="relative h-44 rounded-2xl overflow-hidden shadow-sm">
                      <img
                        src={selectedLocation.image}
                        alt={selectedLocation.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-sm text-white text-[10px] font-mono font-bold">
                        {selectedLocation.building_code}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-slate-900 leading-tight">
                        {selectedLocation.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-indigo-600 font-semibold mt-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Timings: {selectedLocation.timings}</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {selectedLocation.description}
                    </p>

                    {/* Facilities Tags */}
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Facilities Available:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedLocation.facilities || []).map((fac, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700">
                            ✓ {fac}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Popular for: <strong className="text-slate-700">{selectedLocation.popular_for}</strong></span>
                      <button
                        onClick={() => alert(`Directions to ${selectedLocation.name} generated via Campus E-Cart.`)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold transition-colors"
                      >
                        Get Route
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl p-10 text-center text-slate-400 text-xs">
                    Select a campus pin to inspect location details.
                  </div>
                )}
              </div>

            </div>

          </div>

        </div>
      </main>

      <MobileNav />
    </div>
  );
}

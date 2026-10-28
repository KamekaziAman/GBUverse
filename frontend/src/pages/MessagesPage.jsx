import React, { useState } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  MessageSquare, Send, CheckCircle2, Search, Smile, 
  Paperclip, Phone, Video, MoreVertical, Image, ArrowLeft 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function MessagesPage() {
  const { user, profile } = useAuth();
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'chat'

  const contacts = [
    {
      id: 1,
      name: 'Riya Sharma',
      username: 'riya.sharma',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      department: 'CSE • 3rd Year',
      lastMessage: 'Let’s meet at the Central Library around 5 PM for the algorithms revision!',
      time: '12m ago',
      unread: 1,
      online: true,
    },
    {
      id: 2,
      name: 'Amit Singh',
      username: 'amit.singh',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      department: 'ECE • 2nd Year',
      lastMessage: 'Is the cycle still available? Can I take a test ride near Sant Kabir?',
      time: '1h ago',
      unread: 0,
      online: true,
    },
    {
      id: 3,
      name: 'Dr. R.K. Sharma (Dean SOICT)',
      username: 'dr.rksharma',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
      department: 'Faculty Coordinator',
      lastMessage: 'Please submit the IEEE GBU student branch event report before Monday.',
      time: 'Yesterday',
      unread: 0,
      online: false,
    },
    {
      id: 4,
      name: 'GBU Coding Club (GCC Core Team)',
      username: 'gcc.core',
      avatar: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=150&auto=format&fit=crop&q=80',
      department: 'Group Chat (18 members)',
      lastMessage: 'Kritika: Hackathon server endpoints are live for testing!',
      time: '2h ago',
      unread: 0,
      online: true,
    }
  ];

  const [activeContact, setActiveContact] = useState(contacts[0]);
  const [messages, setMessages] = useState([
    { id: 1, sender: 'riya.sharma', text: 'Hey Jane! Did you check the new MSE syllabus update from SOICT?', time: '11:42 AM' },
    { id: 2, sender: 'me', text: 'Yes, just saw the notice! Algorithms dynamic programming and Turing machines are definitely included.', time: '11:45 AM' },
    { id: 3, sender: 'riya.sharma', text: 'Let’s meet at the Central Library around 5 PM for the algorithms revision!', time: '11:46 AM' },
  ]);
  const [inputMessage, setInputMessage] = useState('');

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const newMsg = {
      id: Date.now(),
      sender: 'me',
      text: inputMessage.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages([...messages, newMsg]);
    setInputMessage('');

    // Simulated reply
    setTimeout(() => {
      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: activeContact.username,
          text: `Sounds good! See you there. 🚀`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          {/* Messenger Layout */}
          <div className="col-span-1 md:col-span-8 lg:col-span-9 bg-white rounded-3xl border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden flex flex-col md:flex-row h-[calc(100vh-160px)] md:h-[750px]">
            
            {/* Contacts Sidebar (Left) */}
            <div className={`w-full md:w-80 border-r border-slate-100 flex-col bg-slate-50/50 ${mobileView === 'chat' ? 'hidden md:flex' : 'flex'}`}>
              <div className="p-4 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-indigo-600" />
                  <span>Campus Messages</span>
                </h2>
                <div className="relative mt-2.5">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search peers & groups..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100/60">
                {contacts.map((c) => {
                  const isActive = activeContact.id === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveContact(c);
                        setMobileView('chat');
                      }}
                      className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${isActive ? 'bg-indigo-50/60' : 'hover:bg-slate-100/50'}`}
                    >
                      <div className="relative shrink-0">
                        <img src={c.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                        {c.online && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white"></span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{c.name}</h4>
                          <span className="text-[10px] text-slate-400">{c.time}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{c.department}</p>
                        <p className="text-xs text-slate-500 truncate mt-1">{c.lastMessage}</p>
                      </div>

                      {c.unread > 0 && (
                        <span className="w-4 h-4 bg-indigo-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 self-center">
                          {c.unread}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chat Conversation View (Right) */}
            <div className={`flex-1 flex-col bg-white ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
              
              {/* Chat Header */}
              <div className="p-3 sm:p-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileView('list')}
                    className="md:hidden p-1.5 -ml-1 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
                    title="Back to contacts list"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="relative">
                    <img src={activeContact.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                    {activeContact.online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white"></span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1">
                      {activeContact.name}
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white" />
                    </h3>
                    <p className="text-[11px] text-slate-400">{activeContact.department} • Active now</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-slate-400">
                  <button className="p-2 hover:bg-slate-50 hover:text-slate-700 rounded-xl transition-colors">
                    <Phone className="w-4 h-4" />
                  </button>
                  <button className="p-2 hover:bg-slate-50 hover:text-slate-700 rounded-xl transition-colors">
                    <Video className="w-4 h-4" />
                  </button>
                  <button className="p-2 hover:bg-slate-50 hover:text-slate-700 rounded-xl transition-colors">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages Scroll Area */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-50/30">
                <div className="text-center">
                  <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-full text-[10px] font-semibold">
                    End-to-End Encrypted University Channel
                  </span>
                </div>

                {messages.map((m) => {
                  const isMe = m.sender === 'me';
                  return (
                    <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${isMe ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-slate-800 border border-slate-100 rounded-tl-none'}`}>
                        <p>{m.text}</p>
                        <span className={`text-[9px] block mt-1 text-right ${isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
                          {m.time}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Message Input Box */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 flex items-center gap-2">
                <button type="button" className="p-2 text-slate-400 hover:text-slate-600 rounded-xl">
                  <Smile className="w-5 h-5" />
                </button>
                <button type="button" className="p-2 text-slate-400 hover:text-slate-600 rounded-xl">
                  <Paperclip className="w-5 h-5" />
                </button>

                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder={`Message ${activeContact.name.split(' ')[0]}...`}
                  className="flex-1 px-4 py-2.5 text-xs bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all"
                />

                <button
                  type="submit"
                  className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-sm transition-transform active:scale-95"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

            </div>

          </div>

        </div>
      </main>

      <MobileNav />
    </div>
  );
}

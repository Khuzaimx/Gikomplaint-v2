import { useState, useEffect } from 'react';
import { SlimNavbar } from './components/SlimNavbar';
import { TimelineFeed } from './components/TimelineFeed';
import { AnalyticsConsole } from './components/AnalyticsConsole';
import { AdminConsole } from './components/AdminConsole';

interface User {
  first_name: string;
  last_name: string;
  email: string;
  role: string;
}

interface Complaint {
  id: number;
  title: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  upvotes: number;
  hasUpvoted: boolean;
  reach: number;
  disruption: number;
  gpi: number;
  authorName: string;
  authorEmail: string;
  createdAt: string;
  images?: string[];
  assignedTo?: string;
  resolutionNotes?: string;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'my-complaints' | 'analytics' | 'admin-console'>('my-complaints');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [searchVal, setSearchVal] = useState('');

  // 1. Toast notifications using CDN Toastify
  const showToast = (message: string, type: 'cyan' | 'emerald' | 'amber' | 'rose' = 'cyan') => {
    let borderGlow = 'rgba(255,255,255,0.08)'; // Slate border by default
    if (type === 'emerald') borderGlow = 'rgba(16, 185, 129, 0.3)';
    if (type === 'amber') borderGlow = 'rgba(249, 115, 22, 0.3)';
    if (type === 'rose') borderGlow = 'rgba(239, 68, 68, 0.3)';

    if ((window as any).Toastify) {
      (window as any).Toastify({
        text: message,
        duration: 3000,
        gravity: 'top',
        position: 'right',
        stopOnFocus: true,
        style: {
          background: '#111217',
          border: `1px solid ${borderGlow}`,
          boxShadow: '0 4px 15px rgba(0, 0, 0, 0.3)',
        },
      }).showToast();
    } else {
      console.log(`[Toast - ${type}]: ${message}`);
    }
  };

  // 2. Parse URL Session callback and load from Local Storage on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const callbackToken = urlParams.get('token');
    const callbackUser = urlParams.get('user');

    if (callbackToken && callbackUser) {
      try {
        const decodedUser = JSON.parse(decodeURIComponent(callbackUser)) as User;
        localStorage.setItem('giko_token', callbackToken);
        localStorage.setItem('giko_user', JSON.stringify(decodedUser));
        setToken(callbackToken);
        setUser(decodedUser);
        showToast(`Access Granted. Welcome back, ${decodedUser.first_name}.`, 'emerald');
      } catch (e) {
        console.error('Failed to parse URL session information', e);
        showToast('SSO authentication callback failed.', 'rose');
      }
      // Clean query parameters from URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else {
      // Load standard local session if exists
      const savedToken = localStorage.getItem('giko_token');
      const savedUserStr = localStorage.getItem('giko_user');
      if (savedToken && savedUserStr) {
        try {
          setToken(savedToken);
          setUser(JSON.parse(savedUserStr) as User);
        } catch (e) {
          clearSession();
        }
      }
    }
  }, []);

  const storeSession = (sessionToken: string, sessionUser: User) => {
    localStorage.setItem('giko_token', sessionToken);
    localStorage.setItem('giko_user', JSON.stringify(sessionUser));
    setToken(sessionToken);
    setUser(sessionUser);
  };

  const clearSession = () => {
    localStorage.removeItem('giko_token');
    localStorage.removeItem('giko_user');
    setToken(null);
    setUser(null);
    showToast('Session terminated.', 'amber');
  };

  const fetchComplaints = async (customToken?: string) => {
    const activeToken = customToken || token;
    if (!activeToken) return;
    try {
      const res = await fetch('/api/complaints', {
        headers: {
          'Authorization': `Bearer ${activeToken}`
        }
      });
      if (!res.ok) throw new Error('Failed to load timeline');
      const data = await res.json();
      setComplaints(Array.isArray(data) ? data : []);
    } catch (err: any) {
      showToast(err.message || 'Error syncing timeline feed.', 'rose');
    }
  };

  useEffect(() => {
    if (token) {
      fetchComplaints();
    }
  }, [token]);

  const handleSandboxLogin = async (role: 'student' | 'staff' | 'admin') => {
    try {
      const res = await fetch(`/auth/sandbox?role=${role}`);
      if (!res.ok) throw new Error('Failed to establish sandbox connection');
      const data = await res.json();
      storeSession(data.token, data.user);
      showToast(`${role.toUpperCase()} sandbox session initiated.`, 'cyan');
      fetchComplaints(data.token);
    } catch (err: any) {
      showToast(err.message || 'Sandbox authentication failed.', 'rose');
    }
  };

  const handleUpdateComplaint = async (id: number, updatedFields: Partial<Complaint>) => {
    // 1. Optimistic UI update for immediate response
    setComplaints((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updatedFields } : c))
    );

    if (!token) return;

    try {
      // 2. Perform backend API sync
      if (updatedFields.hasUpvoted !== undefined) {
        const res = await fetch(`/api/complaints/${id}/upvote`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (!res.ok) throw new Error('Failed to toggle upvote');
        const data = await res.json();
        // Sync actual DB-returned upvotes count
        setComplaints((prev) =>
          prev.map((c) => (c.id === id ? { ...c, upvotes: data.upvotes, hasUpvoted: data.hasUpvoted } : c))
        );
      } else if (updatedFields.status === 'assigned') {
        const res = await fetch(`/api/complaints/${id}/claim`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (!res.ok) throw new Error('Failed to claim ticket');
        const data = await res.json();
        setComplaints((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status: 'assigned', assignedTo: data.assignedTo } : c))
        );
      } else if (updatedFields.status === 'pending' && updatedFields.category !== undefined) {
        const res = await fetch(`/api/complaints/${id}/reassign`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ category: updatedFields.category })
        });
        if (!res.ok) throw new Error('Failed to reassign ticket');
        fetchComplaints();
      } else if (updatedFields.status === 'resolved') {
        const res = await fetch(`/api/complaints/${id}/resolve`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ resolutionNotes: updatedFields.resolutionNotes })
        });
        if (!res.ok) throw new Error('Failed to submit resolution steps');
        fetchComplaints();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to synchronize with server.', 'rose');
      fetchComplaints();
    }
  };

  const handleCreateComplaint = async (
    title: string,
    category: string,
    severity: string,
    description: string,
    images?: string[]
  ) => {
    if (!token || !user) return;
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          category,
          severity,
          description,
          reach: 3,
          disruption: 3,
          images: images || []
        })
      });
      if (!res.ok) throw new Error('Failed to broadcast outage');
      showToast('Outage incident broadcasted.', 'emerald');
      fetchComplaints();
    } catch (err: any) {
      showToast(err.message || 'Error broadcasting outage.', 'rose');
    }
  };



  // View routing switcher
  if (!token || !user) {
    return (
      <section id="login-view" className="view-section active">
        <div className="login-wrapper">
          <div className="login-brand">
            <div className="brand-badge">PORTAL V2</div>
            <h1>GIKOMPLAINT</h1>
            <p className="brand-tagline">
              GIKI Campus Outage Timeline &amp; Priority Evaluation Console
            </p>
          </div>

          <div className="glass-card login-card">
            <h2>Connect to Timeline</h2>
            <p className="card-subtitle">Verify and connect instantly using your campus Outlook account.</p>

            <div className="outlook-benefit-list">
              <div className="benefit-item">
                <span className="benefit-icon">▪</span>
                <div className="benefit-text">
                  <strong>Social Outage Timeline</strong>
                  <span>A clean scrolling feed of logged campus incidents.</span>
                </div>
              </div>
              <div className="benefit-item">
                <span className="benefit-icon">▪</span>
                <div className="benefit-text">
                  <strong>Priority Scorer Console</strong>
                  <span>Evaluate reach and disruption levels to prioritize dispatcher dispatching.</span>
                </div>
              </div>
              <div className="benefit-item">
                <span className="benefit-icon">▪</span>
                <div className="benefit-text">
                  <strong>Outlook Secure SSO</strong>
                  <span>onboarding restricted strictly to active campus profiles.</span>
                </div>
              </div>
            </div>

            {/* Outlook Sign In Button */}
            <a href="/auth/microsoft/login" className="btn btn-outlook" id="btn-login-outlook">
              <svg className="outlook-icon" viewBox="0 0 23 23" style={{ width: '14px', height: '14px' }} xmlns="http://www.w3.org/2000/svg">
                <path d="M11.4 0H0v11.4h11.4V0z" fill="#F25022" />
                <path d="M23 0H11.6v11.4H23V0z" fill="#7FBA00" />
                <path d="M11.4 11.6H0V23h11.4V11.6z" fill="#00A4EF" />
                <path d="M23 11.6H11.6V23H23V11.6z" fill="#FFB900" />
              </svg>
              Sign in with Campus Outlook
            </a>

            <div className="divider">
              <span>LOCAL BYPASS FOR DEMONSTRATION</span>
            </div>

             <div className="sandbox-buttons-grid" style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
               <button className="btn btn-sandbox student-btn" onClick={() => handleSandboxLogin('student')}>
                 Launch Student Sandbox
               </button>
               <button className="btn btn-sandbox staff-btn" onClick={() => handleSandboxLogin('staff')}>
                 Launch Staff Dispatcher Sandbox
               </button>
               <button className="btn btn-sandbox admin-btn" onClick={() => handleSandboxLogin('admin')}>
                 Launch Global Admin Sandbox
               </button>
             </div>
             <p className="sandbox-help">Explore the timeline with different user privileges directly.</p>
          </div>

          <div className="login-footer">
            <span>GIKI Open Source Community &copy; 2026.</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="portal-view" className="view-section active">
      {/* LEFT ICONIC MINIMALIST NAVBAR */}
      <SlimNavbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={clearSession}
      />

      {/* MAIN TIMELINE CONTENT AREA */}
      <main className="timeline-container">
        {/* TIMELINE CENTRAL COLUMN */}
        <div className="timeline-feed-column">
          <header className="timeline-header">
            <h2>Campus Outages</h2>
          </header>

          {/* TAB ROUTING */}
          {activeTab === 'my-complaints' && (
            <TimelineFeed
              complaints={complaints}
              onUpdateComplaint={handleUpdateComplaint}
              onCreateComplaint={handleCreateComplaint}
              showToast={showToast}
              user={user}
              isOwnOnly={true}
              searchVal={searchVal}
              setSearchVal={setSearchVal}
            />
          )}

           {activeTab === 'analytics' && <AnalyticsConsole complaints={complaints} />}

           {activeTab === 'admin-console' && (
             <AdminConsole
               complaints={complaints}
               onUpdateComplaint={handleUpdateComplaint}
               showToast={showToast}
               user={user}
             />
           )}
        </div>
      </main>
    </section>
  );
}

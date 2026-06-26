import React, { useState, useEffect } from 'react';

interface User {
  id?: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string;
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

interface AdminConsoleProps {
  complaints: Complaint[];
  onUpdateComplaint: (id: number, updatedFields: Partial<Complaint>) => void;
  showToast: (message: string, type?: 'cyan' | 'emerald' | 'amber' | 'rose') => void;
  user: User;
}

const DEPARTMENTS = [
  { id: 1, name: 'IT Helpdesk & Networks', categories: ['it_services'] },
  { id: 2, name: 'Plumbing & Water Management', categories: ['plumbing'] },
  { id: 3, name: 'Electricity & Power Maintenance', categories: ['electricity'] },
  { id: 4, name: 'Mess & Dining Operations', categories: ['mess'] },
  { id: 5, name: 'Hostel Facility Maintenance', categories: ['hostel'] },
  { id: 6, name: 'Campus Safety & Security', categories: ['security'] },
  { id: 7, name: 'Other Infrastructure & Support', categories: ['academic', 'other'] },
];

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  complaints,
  onUpdateComplaint,
  showToast,
  user,
}) => {
  // Staff are assigned a default department, admins can access everything
  const defaultDeptId = user.role === 'staff' ? 2 : 1; // Plumbing for staff demo
  const [selectedDeptId, setSelectedDeptId] = useState<number>(defaultDeptId);
  const [activeIncidentId, setActiveIncidentId] = useState<number | null>(null);
  const [resNotes, setResNotes] = useState('');

  // 1. New Mode Toggle, Roster Directory, and Chat DM States
  const [activeMode, setActiveMode] = useState<'inbox' | 'roster'>('inbox');
  const [rosterMembers, setRosterMembers] = useState<User[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newMessageText, setNewMessageText] = useState('');
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [isLoadingChat, setIsLoadingChat] = useState(false);

  // Onboarding Operators Forms State
  const [onboardEmail, setOnboardEmail] = useState('');
  const [onboardFirstName, setOnboardFirstName] = useState('');
  const [onboardLastName, setOnboardLastName] = useState('');
  const [onboardPhone, setOnboardPhone] = useState('');
  const [onboardRole, setOnboardRole] = useState<'staff' | 'admin'>('staff');

  const currentDept = DEPARTMENTS.find((d) => d.id === selectedDeptId) || DEPARTMENTS[0];

  // Filter complaints assigned to this department by category mapping
  const deptComplaints = complaints.filter((c) =>
    currentDept.categories.includes(c.category)
  );

  const activeIncident = complaints.find((c) => c.id === activeIncidentId);

  // 2. REST API Fetch and Mutation Pipelines for Team Roster & Chats
  const fetchRosterMembers = async (deptId: number) => {
    setIsLoadingRoster(true);
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${deptId}/members`, {
        headers: { 'Authorization': `Bearer ${savedToken}` }
      });
      if (!res.ok) throw new Error('Failed to load roster directory');
      const data = await res.json();
      setRosterMembers(data);
      if (data.length > 0) {
        setSelectedMemberId(data[0].id || null);
      } else {
        setSelectedMemberId(null);
      }
    } catch (err: any) {
      showToast(err.message || 'Error syncing roster list.', 'rose');
    } finally {
      setIsLoadingRoster(false);
    }
  };

  const fetchChatHistory = async (deptId: number, memberId: number) => {
    setIsLoadingChat(true);
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${deptId}/chats?userId=${memberId}`, {
        headers: { 'Authorization': `Bearer ${savedToken}` }
      });
      if (!res.ok) throw new Error('Failed to load intercom logs');
      const data = await res.json();
      setChatMessages(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingChat(false);
    }
  };

  const handleOnboardMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardEmail || !onboardFirstName || !onboardLastName || !onboardPhone) {
      showToast('All fields are required.', 'rose');
      return;
    }
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${selectedDeptId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${savedToken}`
        },
        body: JSON.stringify({
          email: onboardEmail,
          firstName: onboardFirstName,
          lastName: onboardLastName,
          phone: onboardPhone,
          role: onboardRole
        })
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to onboard operator');
      }
      showToast('Operator onboarded successfully.', 'emerald');
      setOnboardEmail('');
      setOnboardFirstName('');
      setOnboardLastName('');
      setOnboardPhone('');
      fetchRosterMembers(selectedDeptId);
    } catch (err: any) {
      showToast(err.message || 'Failed to onboard operator.', 'rose');
    }
  };

  const handleRemoveMember = async (memberId: number) => {
    if (!window.confirm('Are you sure you want to remove this member from the department?')) return;
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${selectedDeptId}/members/${memberId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${savedToken}` }
      });
      if (!res.ok) throw new Error('Failed to remove member');
      showToast('Operator unlinked successfully.', 'amber');
      fetchRosterMembers(selectedDeptId);
    } catch (err: any) {
      showToast(err.message || 'Failed to remove operator.', 'rose');
    }
  };

  const handleUpdateMemberRole = async (memberId: number, nextRole: string) => {
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${selectedDeptId}/members/${memberId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${savedToken}`
        },
        body: JSON.stringify({ role: nextRole })
      });
      if (!res.ok) throw new Error('Failed to update operator permission');
      showToast('Operator permission updated successfully.', 'emerald');
      fetchRosterMembers(selectedDeptId);
    } catch (err: any) {
      showToast(err.message || 'Failed to update access.', 'rose');
    }
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !selectedMemberId) return;
    try {
      const savedToken = localStorage.getItem('giko_token');
      const res = await fetch(`/api/departments/${selectedDeptId}/chats`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${savedToken}`
        },
        body: JSON.stringify({
          receiverId: selectedMemberId,
          messageText: newMessageText
        })
      });
      if (!res.ok) throw new Error('Failed to send message');
      const sentMsg = await res.json();
      setChatMessages((prev) => [...prev, sentMsg]);
      setNewMessageText('');
    } catch (err: any) {
      showToast('Error sending direct message.', 'rose');
    }
  };

  // Sync roster members and chats dynamically based on selected sectors
  useEffect(() => {
    if (activeMode === 'roster') {
      fetchRosterMembers(selectedDeptId);
    }
  }, [selectedDeptId, activeMode]);

  useEffect(() => {
    if (activeMode === 'roster' && selectedMemberId) {
      fetchChatHistory(selectedDeptId, selectedMemberId);
    } else {
      setChatMessages([]);
    }
  }, [selectedMemberId, selectedDeptId, activeMode]);

  const handleClaim = (complaintId: number) => {
    onUpdateComplaint(complaintId, {
      status: 'assigned',
      assignedTo: `${user.first_name} ${user.last_name}`,
    });
    showToast('Incident successfully claimed for operations.', 'emerald');
  };

  const handleReassignDept = (complaintId: number, targetDeptId: number) => {
    const targetDept = DEPARTMENTS.find((d) => d.id === targetDeptId);
    if (!targetDept) return;

    const nextCategory = targetDept.categories[0];
    onUpdateComplaint(complaintId, {
      category: nextCategory,
      assignedTo: undefined,
      status: 'pending',
    });

    if (activeIncidentId === complaintId) {
      setActiveIncidentId(null);
    }
    showToast(`Incident re-routed to ${targetDept.name}.`, 'amber');
  };

  const handleResolve = (e: React.FormEvent, complaintId: number) => {
    e.preventDefault();
    if (resNotes.trim() === '') {
      showToast('Resolution details are required.', 'rose');
      return;
    }

    onUpdateComplaint(complaintId, {
      status: 'resolved',
      resolutionNotes: resNotes,
    });

    setResNotes('');
    showToast('Incident marked as successfully RESOLVED.', 'emerald');
  };

  return (
    <div className="admin-console-layout">
      {/* Upper Control Bar */}
      <div className="admin-bar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="dept-selector-block">
          <label>Operational Sector Queue</label>
          <select
            value={selectedDeptId}
            onChange={(e) => {
              setSelectedDeptId(parseInt(e.target.value));
              setActiveIncidentId(null);
              setSelectedMemberId(null);
            }}
            disabled={user.role === 'staff'} // Staff are locked to their sector
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} {user.role === 'staff' && dept.id === defaultDeptId ? '(Assigned)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Console Workspace Toggles */}
        <div className="admin-mode-selector" style={{ display: 'flex', gap: '4px', border: '1px solid #2f3336', borderRadius: '6px', padding: '2px', background: '#0a0b10' }}>
          <button
            className={`btn-mode-toggle ${activeMode === 'inbox' ? 'active' : ''}`}
            onClick={() => setActiveMode('inbox')}
            style={{
              padding: '6px 12px',
              background: activeMode === 'inbox' ? '#1c1e24' : 'transparent',
              border: 'none',
              color: '#fff',
              fontSize: '12px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            ▩ Inbox Queue
          </button>
          <button
            className={`btn-mode-toggle ${activeMode === 'roster' ? 'active' : ''}`}
            onClick={() => setActiveMode('roster')}
            style={{
              padding: '6px 12px',
              background: activeMode === 'roster' ? '#1c1e24' : 'transparent',
              border: 'none',
              color: '#fff',
              fontSize: '12px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            👤 Team Roster
          </button>
        </div>

        <div className="admin-metrics-mini">
          <div className="mini-metric-item">
            <span className="lbl">Active Pipeline</span>
            <strong>
              {deptComplaints.filter((c) => c.status !== 'resolved' && c.status !== 'closed').length}
            </strong>
          </div>
          <div className="mini-metric-item">
            <span className="lbl">Resolved Base</span>
            <strong>
              {deptComplaints.filter((c) => c.status === 'resolved').length}
            </strong>
          </div>
        </div>
      </div>

      {/* RENDER INBOX QUEUE WORKSPACE */}
      {activeMode === 'inbox' && (
        <div className="admin-workspace-grid">
          {/* Left Side: Incidents Queue */}
          <div className="admin-inbox-column">
            <h3>Routed Incidents ({deptComplaints.length})</h3>
            
            {deptComplaints.length === 0 ? (
              <div className="empty-inbox-state">
                <span>▩</span>
                <p>Queue is completely clear.</p>
                <span>No outstanding incidents in this department.</span>
              </div>
            ) : (
              <div className="admin-queue-list">
                {deptComplaints.map((c) => {
                  let statusClass = 'status-badge-pending';
                  if (c.status === 'assigned') statusClass = 'status-badge-assigned';
                  if (c.status === 'resolved') statusClass = 'status-badge-resolved';

                  return (
                    <div
                      key={c.id}
                      className={`queue-item-card ${activeIncidentId === c.id ? 'active' : ''}`}
                      onClick={() => {
                        setActiveIncidentId(c.id);
                        setResNotes('');
                      }}
                    >
                      <div className="queue-item-header">
                        <span className={`status-pill ${statusClass}`}>{c.status}</span>
                        <span className="queue-item-gpi">GPI {c.gpi}</span>
                      </div>
                      <h4>{c.title}</h4>
                      <div className="queue-item-footer">
                        <span>Reported by: {c.authorName}</span>
                        <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Side: Incident Inspector Details */}
          <div className="admin-inspector-column">
            {activeIncident ? (
              <div className="inspector-panel-container">
                <div className="inspector-panel-header">
                  <h2>Outage Incident Inspector</h2>
                  <span className="incident-id">LOG ID #{activeIncident.id}</span>
                </div>

                <div className="inspector-details-card">
                  <h3>{activeIncident.title}</h3>
                  
                  <div className="inspector-meta-row">
                    <span className="meta-lbl">Category: <strong>{activeIncident.category.replace('_', ' ')}</strong></span>
                    <span className="meta-lbl">Urgency: <strong>{activeIncident.severity}</strong></span>
                    <span className="meta-lbl">GPI Score: <strong>{activeIncident.gpi} / 100</strong></span>
                  </div>

                  <div 
                    className="inspector-desc-box"
                    dangerouslySetInnerHTML={{ __html: activeIncident.description }}
                  />

                  {activeIncident.images && activeIncident.images.length > 0 && (
                    <div className="inspector-media-box">
                      {activeIncident.images.map((img, idx) => (
                        <img key={idx} src={img} alt="Attached incident screenshot" />
                      ))}
                    </div>
                  )}
                </div>

                {/* Assignment Claims Drawer */}
                <div className="inspector-action-section">
                  <h3>Operational Assignment</h3>
                  {activeIncident.status === 'resolved' ? (
                    <div className="inspector-resolved-success">
                      <h4>✔ Outage Resolved</h4>
                      <p>Official resolution details submitted by staff dispatcher:</p>
                      <div className="resolved-notes-content">
                        {activeIncident.resolutionNotes}
                      </div>
                    </div>
                  ) : (
                    <div className="assignment-control-card">
                      {activeIncident.assignedTo ? (
                        <div className="assigned-status-banner">
                          <span>👤 Active Dispatcher: <strong>{activeIncident.assignedTo}</strong></span>
                          <span className="assigned-status-helper">Status: {activeIncident.status}</span>
                        </div>
                      ) : (
                        <div className="unassigned-banner">
                          <span>⚠ Incident Unassigned</span>
                          <button
                            type="button"
                            className="btn btn-claim"
                            onClick={() => handleClaim(activeIncident.id)}
                          >
                            Claim Incident (Assign to Me)
                          </button>
                        </div>
                      )}

                      {/* Resolution Form (Displays once assigned) */}
                      {activeIncident.assignedTo && (
                        <form 
                          className="resolution-form" 
                          onSubmit={(e) => handleResolve(e, activeIncident.id)}
                        >
                          <div className="form-group">
                            <label>Incident Resolution Steps</label>
                            <textarea
                              value={resNotes}
                              onChange={(e) => setResNotes(e.target.value)}
                              required
                              placeholder="Describe action taken, hardware replacement, timelines, or maintenance reports..."
                              rows={3}
                            />
                          </div>
                          <button type="submit" className="btn btn-resolve">
                            Submit Official Resolution
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>

                {/* Department Re-routing Engine */}
                {activeIncident.status !== 'resolved' && (
                  <div className="inspector-action-section border-top">
                    <h3>Incident Re-routing Engine</h3>
                    <p className="reassign-desc">
                      If this incident belongs in a different sector, re-route it to automatically assign a new dispatcher.
                    </p>
                    <div className="reassign-selector-row">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleReassignDept(activeIncident.id, parseInt(e.target.value));
                          }
                        }}
                      >
                        <option value="" disabled>-- Select Destination Department --</option>
                        {DEPARTMENTS.filter((d) => d.id !== selectedDeptId).map((dept) => (
                          <option key={dept.id} value={dept.id}>
                            {dept.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="empty-inspector-state">
                <span>🔍</span>
                <h3>No Incident Selected</h3>
                <p>Select a logged outage from the routing queue to inspect details, dispatch staff, or submit resolutions.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RENDER TEAM ROSTER MANAGEMENT WORKSPACE */}
      {activeMode === 'roster' && (
        <div className="admin-workspace-grid">
          {/* Left Column: Team Directory List */}
          <div className="admin-inbox-column">
            <h3>Roster Directory ({rosterMembers.length})</h3>
            
            {/* Inline Onboarding Form (Restricted to Admins) */}
            {user.role === 'admin' && (
              <form className="quick-composer-form" onSubmit={handleOnboardMember} style={{ borderBottom: '1px solid #2f3336', paddingBottom: '14px', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: '#85888e', fontWeight: 600, letterSpacing: '0.5px' }}>ONBOARD DEPARTMENT OPERATOR</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    placeholder="First Name"
                    value={onboardFirstName}
                    onChange={(e) => setOnboardFirstName(e.target.value)}
                    style={{ flex: 1, padding: '5px 8px', background: '#000', border: '1px solid #2f3336', color: '#fff', borderRadius: '4px', fontSize: '11px' }}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Last Name"
                    value={onboardLastName}
                    onChange={(e) => setOnboardLastName(e.target.value)}
                    style={{ flex: 1, padding: '5px 8px', background: '#000', border: '1px solid #2f3336', color: '#fff', borderRadius: '4px', fontSize: '11px' }}
                    required
                  />
                </div>
                <input
                  type="email"
                  placeholder="Operator Email Address"
                  value={onboardEmail}
                  onChange={(e) => setOnboardEmail(e.target.value)}
                  style={{ padding: '5px 8px', background: '#000', border: '1px solid #2f3336', color: '#fff', borderRadius: '4px', fontSize: '11px' }}
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone Number (e.g. 923001234567)"
                  value={onboardPhone}
                  onChange={(e) => setOnboardPhone(e.target.value)}
                  style={{ padding: '5px 8px', background: '#000', border: '1px solid #2f3336', color: '#fff', borderRadius: '4px', fontSize: '11px' }}
                  required
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <select
                    value={onboardRole}
                    onChange={(e) => setOnboardRole(e.target.value as 'staff' | 'admin')}
                    style={{ padding: '4px 6px', background: '#000', border: '1px solid #2f3336', color: '#fff', borderRadius: '4px', fontSize: '11px' }}
                  >
                    <option value="staff">Staff Operator</option>
                    <option value="admin">Department Admin</option>
                  </select>
                  <button type="submit" className="btn btn-resolve" style={{ padding: '5px 12px', fontSize: '11px', marginTop: 0 }}>
                    + Onboard Member
                  </button>
                </div>
              </form>
            )}

            {isLoadingRoster ? (
              <div className="empty-inbox-state"><span>🔄</span><p>Syncing directory...</p></div>
            ) : rosterMembers.length === 0 ? (
              <div className="empty-inbox-state">
                <span>👤</span>
                <p>No active operators in this department.</p>
              </div>
            ) : (
              <div className="admin-queue-list">
                {rosterMembers.map((m) => (
                  <div
                    key={m.id}
                    className={`queue-item-card ${selectedMemberId === m.id ? 'active' : ''}`}
                    onClick={() => setSelectedMemberId(m.id || null)}
                  >
                    <div className="queue-item-header">
                      <span className={`status-pill ${m.role === 'admin' ? 'status-badge-resolved' : 'status-badge-assigned'}`}>{m.role.toUpperCase()}</span>
                      <span className="queue-item-gpi" style={{ color: '#00f0ff' }}>ACTIVE</span>
                    </div>
                    <h4>{m.first_name} {m.last_name}</h4>
                    <div className="queue-item-footer">
                      <span>{m.email}</span>
                      <span>{m.phone || 'No Phone contact'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Member Inspector & Chat Intercom Messaging */}
          <div className="admin-inspector-column">
            {(() => {
              const selectedMember = rosterMembers.find((m) => m.id === selectedMemberId);
              if (!selectedMember) {
                return (
                  <div className="empty-inspector-state">
                    <span>🔍</span>
                    <h3>No Operator Selected</h3>
                    <p>Select a staff operator from the roster directory list to edit clearances, call phone routes, or chat.</p>
                  </div>
                );
              }

              return (
                <div className="inspector-panel-container" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <div className="inspector-panel-header">
                    <h2>Operator Profile Details</h2>
                    <span className="incident-id">ACCOUNT LOG ID #{selectedMember.id}</span>
                  </div>

                  {/* Profile Contact Inspector Card */}
                  <div className="inspector-details-card" style={{ marginBottom: '14px' }}>
                    <h3>{selectedMember.first_name} {selectedMember.last_name}</h3>
                    <div className="inspector-meta-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginTop: '12px' }}>
                      <span className="meta-lbl">Sector Email: <strong style={{ color: '#fff' }}>{selectedMember.email}</strong></span>
                      <span className="meta-lbl">Permissions: <strong style={{ color: '#00f0ff' }}>{selectedMember.role.toUpperCase()}</strong></span>
                      <span className="meta-lbl">Contact Phone: <strong style={{ color: '#fff' }}>{selectedMember.phone || 'Not registered'}</strong></span>
                      <span className="meta-lbl">Campus Status: <strong style={{ color: '#10b981' }}>ONLINE / ACTIVE</strong></span>
                    </div>

                    {/* WhatsApp Callback triggers & Native calls */}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                      {selectedMember.phone && (
                        <>
                          <a
                            href={`https://wa.me/${selectedMember.phone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-claim"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              textDecoration: 'none',
                              background: '#25D366',
                              color: '#000',
                              fontWeight: 600,
                              borderRadius: '4px',
                              padding: '6px 14px',
                              fontSize: '11px',
                            }}
                          >
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                              <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984a9.96 9.96 0 0 0 1.335 4.963L2 22l5.233-1.372a9.948 9.948 0 0 0 4.773 1.214h.005c5.504 0 9.989-4.479 9.99-9.986.002-2.67-1.037-5.18-2.929-7.073A9.92 9.92 0 0 0 12.012 2zm5.835 14.135c-.322.909-1.572 1.764-2.15 1.838-.564.072-1.28.106-2.064-.144a10.02 10.02 0 0 1-4.303-2.616 10.15 10.15 0 0 1-2.658-4.24c-.328-.846-.226-1.503.076-1.921.226-.312.564-.707.791-.971.226-.264.3-.434.453-.735.15-.301.075-.565-.038-.791-.113-.226-.957-2.316-1.312-3.173-.347-.837-.7-.723-.957-.736-.248-.013-.532-.015-.817-.015s-.747.106-1.137.527c-.394.421-1.502 1.467-1.502 3.578s1.537 4.148 1.75 4.433c.214.285 3.024 4.618 7.327 6.479 1.023.443 1.822.708 2.441.905.1.031.782.355 1.288.28.563-.085 1.734-.708 1.98-1.391.248-.684.248-1.272.173-1.391-.072-.119-.271-.191-.567-.341zm0 0"/>
                            </svg>
                            Direct WhatsApp Call
                          </a>
                          <a
                            href={`tel:${selectedMember.phone}`}
                            className="btn btn-resolve"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              textDecoration: 'none',
                              background: 'transparent',
                              border: '1px solid #2f3336',
                              color: '#fff',
                              marginTop: 0,
                              borderRadius: '4px',
                              padding: '6px 14px',
                              fontSize: '11px',
                            }}
                          >
                            📞 Call Phone
                          </a>
                        </>
                      )}

                      {/* Remove Operator Button (Restricted to Admins) */}
                      {user.role === 'admin' && selectedMember.id !== user.id && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleRemoveMember(selectedMember.id!)}
                          style={{
                            marginLeft: 'auto',
                            background: '#2b090b',
                            border: '1px solid #6b1d20',
                            color: '#ff6b6d',
                            fontSize: '11px',
                            padding: '6px 14px',
                            borderRadius: '4px',
                          }}
                        >
                          Remove from Dept
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Access Clearance Roles Selector (Restricted to Admins) */}
                  {user.role === 'admin' && selectedMember.id !== user.id && (
                    <div className="inspector-action-section border-top" style={{ marginBottom: '14px' }}>
                      <h3>Modify Operator System clearance</h3>
                      <p className="reassign-desc">Altering this profile permission grants or revokes Roster management logs clearance immediately.</p>
                      <div className="reassign-selector-row">
                        <select
                          value={selectedMember.role}
                          onChange={(e) => handleUpdateMemberRole(selectedMember.id!, e.target.value)}
                        >
                          <option value="staff">Staff Operator (Roster Read-Only)</option>
                          <option value="admin">Department Admin (Full Add / Remove / Permissions clearance)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Direct Message chat box Intercom */}
                  <div className="inspector-action-section border-top" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                    <h3>Private Direct Messaging Board</h3>
                    <p className="reassign-desc" style={{ marginBottom: '10px' }}>Exchanged communication history is stored securely inside department chat logs.</p>
                    
                    {isLoadingChat ? (
                      <div className="empty-inbox-state" style={{ flex: 1 }}><span>🔄</span><p>Syncing chats...</p></div>
                    ) : (
                      <div
                        className="chat-messages-container"
                        style={{
                          flex: 1,
                          overflowY: 'auto',
                          background: '#020203',
                          border: '1px solid #1c1e24',
                          borderRadius: '6px',
                          padding: '12px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          marginBottom: '10px',
                          minHeight: '150px',
                        }}
                      >
                        {chatMessages.length === 0 ? (
                          <div style={{ margin: 'auto', textAlign: 'center' }}>
                            <span style={{ fontSize: '20px', display: 'block', marginBottom: '6px' }}>💬</span>
                            <p style={{ color: '#85888e', fontSize: '11px', margin: 0 }}>No messages logged yet. Begin the chat history below.</p>
                          </div>
                        ) : (
                          chatMessages.map((msg) => {
                            const isOwn = msg.sender_id === user.id;
                            return (
                              <div
                                key={msg.id}
                                style={{
                                  alignSelf: isOwn ? 'flex-end' : 'flex-start',
                                  maxWidth: '75%',
                                  background: isOwn ? '#16181d' : '#0a0b10',
                                  border: `1px solid ${isOwn ? '#2f3336' : '#1c1e24'}`,
                                  borderRadius: '8px',
                                  padding: '8px 12px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                }}
                              >
                                <span style={{ fontSize: '9px', color: isOwn ? '#00f0ff' : '#85888e', fontWeight: 600, marginBottom: '2px' }}>
                                  {isOwn ? 'You' : msg.sender_name}
                                </span>
                                <p style={{ margin: 0, fontSize: '11px', color: '#fff', wordBreak: 'break-word', lineHeight: '1.4' }}>
                                  {msg.message_text}
                                </p>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    <form onSubmit={handleSendDirectMessage} style={{ display: 'flex', gap: '6px', marginTop: 'auto' }}>
                      <input
                        type="text"
                        placeholder="Type direct message to operator..."
                        value={newMessageText}
                        onChange={(e) => setNewMessageText(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          background: '#000',
                          border: '1px solid #2f3336',
                          color: '#fff',
                          borderRadius: '4px',
                          fontSize: '11px',
                        }}
                        required
                      />
                      <button type="submit" className="btn btn-resolve" style={{ padding: '8px 14px', fontSize: '11px', marginTop: 0, borderRadius: '4px' }}>
                        Send Msg
                      </button>
                    </form>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

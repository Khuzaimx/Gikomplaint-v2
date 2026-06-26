-- Clean the database tables
TRUNCATE TABLE users, complaints, complaint_upvotes, complaint_comments, complaint_assignments CASCADE;

-- 1. Insert GIKI student and administrator users with contact phone numbers
INSERT INTO users (id, email, password_hash, first_name, last_name, role, phone) VALUES
(1, 'u2022091@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Zainab', 'Ali', 'student', '923001234561'),
(2, 'u2021045@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Ahmad', 'Kamal', 'student', '923001234562'),
(3, 'u2021110@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Usman', 'Khan', 'student', '923001234563'),
(4, 'u2023202@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Sarah', 'Jamil', 'student', '923001234564'),
-- Core Sandbox Profiles
(101, 'student_demo@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Demo', 'Student', 'student', '923001234565'),
(102, 'zafar_plumber@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Zafar', 'Iqbal (Plumbing)', 'staff', '923001234566'),
(103, 'admin_manager@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Dr. Suleman', 'Khan (Manager)', 'admin', '923001234567'),
-- Extra Department Staff Operators to fill up directories
(104, 'faisal_it@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Faisal', 'Amin (IT Operator)', 'staff', '923001234568'),
(105, 'javed_elec@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Javed', 'Akhter (Electricity)', 'staff', '923001234569'),
(106, 'tariq_security@giki.edu.pk', '$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G', 'Tariq', 'Mehmood (Security)', 'staff', '923001234570');

-- 2. Insert GIKI active complaints with their crowdsourced metrics
INSERT INTO complaints (id, user_id, title, description, category, status, severity, upvotes, reach, disruption, gpi, images, assigned_to, resolution_notes, created_at, updated_at) VALUES
(1, 1, 'Hostel 12 ground floor washroom water outage', 
 'There is absolutely no water pressure in the communal washrooms on the ground floor of Hostel 12 since 8 AM today. It is impossible to use the washrooms or shower. Needs urgent plumber dispatch.',
 'plumbing', 'assigned', 'critical', 89, 4, 5, 95, ARRAY['/leak_outage.png'], 'Zafar Iqbal (Plumbing)', NULL,
 CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'),

(2, 2, 'Mess 2 dinner served uncooked and unhygienic', 
 'The chicken served during tonight''s dinner was completely raw on the inside. Several students complained to the mess manager, but no corrective action was taken. This is a severe health hazard.',
 'mess', 'pending', 'high', 42, 3, 4, 78, '{}'::TEXT[], NULL, NULL,
 CURRENT_TIMESTAMP - INTERVAL '1 hours', CURRENT_TIMESTAMP - INTERVAL '1 hours'),

(3, 3, 'Campus Wi-Fi extremely slow in library wing', 
 'The primary Wi-Fi hotspot in the new library wing is dropping connections constantly. Speeds are hovering around 0.5 Mbps, making it impossible to download academic research papers.',
 'it_services', 'resolved', 'medium', 18, 2, 3, 54, ARRAY['/router_outage.png'], 'Faisal Amin (IT Operator)', 
 'Primary AP in library wing has been replaced with a high-capacity dual-band enterprise access point. Speeds verified at 150 Mbps on campus gateway network. Drops fully resolved.',
 CURRENT_TIMESTAMP - INTERVAL '2 days', CURRENT_TIMESTAMP - INTERVAL '1 day'),

(4, 4, 'Hostel 8 corridor tube lights fused', 
 'Three tube lights in the central corridor of Hostel 8 (first floor) are flickering constantly or completely fused. Minor electrical maintenance issue.',
 'electricity', 'closed', 'low', 5, 1, 2, 14, '{}'::TEXT[], 'Javed Akhter (Electricity)', 
 'Three fused fluorescent lights replaced with energy-efficient LED panels. Corridor illumination restored.',
 CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '4 days');

-- 3. Pre-seed upvote records to represent crowdsourcing engagements
INSERT INTO complaint_upvotes (complaint_id, user_id) VALUES
(1, 1), (1, 2), (1, 3), (1, 101),
(2, 2), (2, 3), (2, 101),
(3, 3), (3, 101),
(4, 4);

-- 4. Map Staff Operators to their respective Departments
INSERT INTO department_staff (department_id, user_id) 
SELECT id, 102 FROM departments WHERE name = 'Plumbing & Water Management';

INSERT INTO department_staff (department_id, user_id) 
SELECT id, 104 FROM departments WHERE name = 'IT Helpdesk & Networks';

INSERT INTO department_staff (department_id, user_id) 
SELECT id, 105 FROM departments WHERE name = 'Electricity & Power Maintenance';

INSERT INTO department_staff (department_id, user_id) 
SELECT id, 106 FROM departments WHERE name = 'Campus Safety & Security';

-- Also map our Global Admin to IT department as their local dashboard anchor
INSERT INTO department_staff (department_id, user_id) 
SELECT id, 103 FROM departments WHERE name = 'IT Helpdesk & Networks';

-- 5. Pre-seed direct chat intercom communications between Admin and Plumbing Staff
INSERT INTO department_chats (department_id, sender_id, receiver_id, message_text, created_at) VALUES
(2, 103, 102, 'Hello Zafar, please check the leak issue reported in Hostel 12washroom as soon as possible.', CURRENT_TIMESTAMP - INTERVAL '2 hours'),
(2, 102, 103, 'Yes sir, I have claimed the ticket and I am heading to Hostel 12 with the replacement copper pipes now.', CURRENT_TIMESTAMP - INTERVAL '1 hour 45 minutes'),
(2, 103, 102, 'Great. Keep me updated on the resolution steps in the inspector panel when finished.', CURRENT_TIMESTAMP - INTERVAL '1 hour 30 minutes');

-- 6. Synchronize sequences to prevent PK conflict errors during insertions
SELECT setval(pg_get_serial_sequence('users', 'id'), coalesce(max(id), 1)) FROM users;
SELECT setval(pg_get_serial_sequence('complaints', 'id'), coalesce(max(id), 1)) FROM complaints;

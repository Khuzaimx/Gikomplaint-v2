-- Add contact phone column to users table
ALTER TABLE users ADD COLUMN phone VARCHAR(50) DEFAULT NULL;

-- Create department chats table for administrative direct messaging
CREATE TABLE department_chats (
    id SERIAL PRIMARY KEY,
    department_id INT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index chats to optimize direct messaging retrieval
CREATE INDEX idx_department_chats_dept ON department_chats(department_id);
CREATE INDEX idx_department_chats_users ON department_chats(sender_id, receiver_id);

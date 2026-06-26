-- Drop department chats table
DROP TABLE IF EXISTS department_chats;

-- Drop contact phone column from users table
ALTER TABLE users DROP COLUMN IF EXISTS phone;

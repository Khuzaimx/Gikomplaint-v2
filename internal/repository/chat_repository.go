package repository

import (
	"context"
	"database/sql"
	"fmt"

	"github.com/giki-open-source/gikomplaint-v2/internal/domain"
)

type ChatRepository struct {
	db *sql.DB
}

func NewChatRepository(db *sql.DB) *ChatRepository {
	return &ChatRepository{db: db}
}

// GetChatHistory fetches the chronologically ordered direct messages between two department users.
func (r *ChatRepository) GetChatHistory(ctx context.Context, deptID int, userA int, userB int) ([]*domain.ChatMessage, error) {
	query := `SELECT c.id, c.department_id, c.sender_id, c.receiver_id, c.message_text, c.created_at,
	                 s.first_name || ' ' || s.last_name as sender_name,
	                 r.first_name || ' ' || r.last_name as receiver_name
	          FROM department_chats c
	          JOIN users s ON c.sender_id = s.id
	          JOIN users r ON c.receiver_id = r.id
	          WHERE c.department_id = $1 
	            AND ((c.sender_id = $2 AND c.receiver_id = $3) OR (c.sender_id = $3 AND c.receiver_id = $2))
	          ORDER BY c.created_at ASC`

	rows, err := r.db.QueryContext(ctx, query, deptID, userA, userB)
	if err != nil {
		return nil, fmt.Errorf("failed to query chat history: %w", err)
	}
	defer rows.Close()

	history := make([]*domain.ChatMessage, 0)
	for rows.Next() {
		var m domain.ChatMessage
		err := rows.Scan(
			&m.ID, &m.DepartmentID, &m.SenderID, &m.ReceiverID, &m.MessageText, &m.CreatedAt,
			&m.SenderName, &m.ReceiverName,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan chat message: %w", err)
		}
		history = append(history, &m)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return history, nil
}

// SendMessage logs a new private intercom message into the database.
func (r *ChatRepository) SendMessage(ctx context.Context, m *domain.ChatMessage) error {
	query := `INSERT INTO department_chats (department_id, sender_id, receiver_id, message_text)
	          VALUES ($1, $2, $3, $4)
	          RETURNING id, created_at`

	err := r.db.QueryRowContext(ctx, query,
		m.DepartmentID,
		m.SenderID,
		m.ReceiverID,
		m.MessageText,
	).Scan(&m.ID, &m.CreatedAt)

	if err != nil {
		return fmt.Errorf("failed to insert chat message: %w", err)
	}

	return nil
}

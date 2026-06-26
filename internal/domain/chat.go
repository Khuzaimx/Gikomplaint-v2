package domain

import "time"

// ChatMessage represents a direct messaging intercom message logged in a department.
type ChatMessage struct {
	ID           int       `json:"id"`
	DepartmentID int       `json:"department_id"`
	SenderID     int       `json:"sender_id"`
	ReceiverID   int       `json:"receiver_id"`
	MessageText  string    `json:"message_text"`
	CreatedAt    time.Time `json:"created_at"`

	// Preloaded joined properties for display
	SenderName   string    `json:"sender_name,omitempty"`
	ReceiverName string    `json:"receiver_name,omitempty"`
}

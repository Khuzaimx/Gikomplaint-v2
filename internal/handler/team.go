package handler

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/giki-open-source/gikomplaint-v2/internal/domain"
	"github.com/giki-open-source/gikomplaint-v2/internal/repository"
)

type TeamHandler struct {
	userRepo *repository.UserRepository
	chatRepo *repository.ChatRepository
}

func NewTeamHandler(userRepo *repository.UserRepository, chatRepo *repository.ChatRepository) *TeamHandler {
	return &TeamHandler{
		userRepo: userRepo,
		chatRepo: chatRepo,
	}
}

type AddMemberRequest struct {
	Email     string `json:"email"`
	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
	Phone     string `json:"phone"`
	Role      string `json:"role"`
}

type UpdateRoleRequest struct {
	Role string `json:"role"`
}

type SendMessageRequest struct {
	ReceiverID  int    `json:"receiverId"`
	MessageText string `json:"messageText"`
}

// ListDepartmentMembers handles GET /api/departments/{id}/members
func (h *TeamHandler) ListDepartmentMembers(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	deptID, err := strconv.Atoi(idStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid department identifier format")
		return
	}

	members, err := h.userRepo.ListDepartmentMembers(r.Context(), deptID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to retrieve department roster: "+err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(members)
}

// AddDepartmentMember handles POST /api/departments/{id}/members (admin lock)
func (h *TeamHandler) AddDepartmentMember(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	deptID, err := strconv.Atoi(idStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid department identifier format")
		return
	}

	var req AddMemberRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid request JSON payload")
		return
	}

	if req.Email == "" || req.FirstName == "" || req.LastName == "" || req.Phone == "" || req.Role == "" {
		respondWithError(w, http.StatusBadRequest, "Missing required onboarding parameters (email, name, phone, role)")
		return
	}

	user, err := h.userRepo.AddDepartmentMember(r.Context(), deptID, req.Email, req.FirstName, req.LastName, req.Phone, req.Role)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to register new team member: "+err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(user)
}

// RemoveDepartmentMember handles DELETE /api/departments/{id}/members/{userId} (admin lock)
func (h *TeamHandler) RemoveDepartmentMember(w http.ResponseWriter, r *http.Request) {
	deptIdStr := chi.URLParam(r, "id")
	deptID, err := strconv.Atoi(deptIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid department identifier format")
		return
	}

	userIdStr := chi.URLParam(r, "userId")
	userID, err := strconv.Atoi(userIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid user identifier format")
		return
	}

	err = h.userRepo.RemoveDepartmentMember(r.Context(), deptID, userID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to unlink operator from roster: "+err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
	})
}

// UpdateMemberRole handles PUT /api/departments/{id}/members/{userId} (admin lock)
func (h *TeamHandler) UpdateMemberRole(w http.ResponseWriter, r *http.Request) {
	userIdStr := chi.URLParam(r, "userId")
	userID, err := strconv.Atoi(userIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid user identifier format")
		return
	}

	var req UpdateRoleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid permission update JSON payload")
		return
	}

	if req.Role != "staff" && req.Role != "admin" {
		respondWithError(w, http.StatusBadRequest, "Invalid role value (must be staff or admin)")
		return
	}

	err = h.userRepo.UpdateDepartmentMemberRole(r.Context(), userID, req.Role)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to modify operator permission role: "+err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"status": "success",
	})
}

// GetChatHistory handles GET /api/departments/{id}/chats
func (h *TeamHandler) GetChatHistory(w http.ResponseWriter, r *http.Request) {
	currentUser := GetUserFromContext(r.Context())
	if currentUser == nil {
		respondWithError(w, http.StatusUnauthorized, "Unauthorized session context")
		return
	}

	deptIdStr := chi.URLParam(r, "id")
	deptID, err := strconv.Atoi(deptIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid department identifier format")
		return
	}

	targetUserIdStr := r.URL.Query().Get("userId")
	targetUserID, err := strconv.Atoi(targetUserIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid target user identifier query param")
		return
	}

	history, err := h.chatRepo.GetChatHistory(r.Context(), deptID, currentUser.ID, targetUserID)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to load chat history: "+err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(history)
}

// SendMessage handles POST /api/departments/{id}/chats
func (h *TeamHandler) SendMessage(w http.ResponseWriter, r *http.Request) {
	currentUser := GetUserFromContext(r.Context())
	if currentUser == nil {
		respondWithError(w, http.StatusUnauthorized, "Unauthorized session context")
		return
	}

	deptIdStr := chi.URLParam(r, "id")
	deptID, err := strconv.Atoi(deptIdStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid department identifier format")
		return
	}

	var req SendMessageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid message JSON payload")
		return
	}

	if req.MessageText == "" || req.ReceiverID == 0 {
		respondWithError(w, http.StatusBadRequest, "Missing receiver ID or message content")
		return
	}

	msg := &domain.ChatMessage{
		DepartmentID: deptID,
		SenderID:     currentUser.ID,
		ReceiverID:   req.ReceiverID,
		MessageText:  req.MessageText,
	}

	err = h.chatRepo.SendMessage(r.Context(), msg)
	if err != nil {
		respondWithError(w, http.StatusInternalServerError, "Failed to send direct message: "+err.Error())
		return
	}

	// Attach sender name dynamically for the instant API response
	msg.SenderName = currentUser.Name

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(msg)
}

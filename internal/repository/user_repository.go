package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/giki-open-source/gikomplaint-v2/internal/domain"
)

type UserRepository struct {
	db *sql.DB
}

func NewUserRepository(db *sql.DB) *UserRepository {
	return &UserRepository{db: db}
}

// GetByEmail retrieves a user by their email address, including phone contacts.
func (r *UserRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	query := `SELECT id, email, password_hash, first_name, last_name, role, phone, microsoft_id, created_at, updated_at 
	          FROM users WHERE email = $1`

	var user domain.User
	err := r.db.QueryRowContext(ctx, query, email).Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.FirstName,
		&user.LastName,
		&user.Role,
		&user.Phone,
		&user.MicrosoftID,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil // User not found
		}
		return nil, fmt.Errorf("error querying user by email: %w", err)
	}

	return &user, nil
}

// GetByMicrosoftID retrieves a user by their unique Microsoft identity.
func (r *UserRepository) GetByMicrosoftID(ctx context.Context, msID string) (*domain.User, error) {
	query := `SELECT id, email, password_hash, first_name, last_name, role, phone, microsoft_id, created_at, updated_at 
	          FROM users WHERE microsoft_id = $1`

	var user domain.User
	err := r.db.QueryRowContext(ctx, query, msID).Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.FirstName,
		&user.LastName,
		&user.Role,
		&user.Phone,
		&user.MicrosoftID,
		&user.CreatedAt,
		&user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil // User not found
		}
		return nil, fmt.Errorf("error querying user by microsoft_id: %w", err)
	}

	return &user, nil
}

// Create inserts a new user record.
func (r *UserRepository) Create(ctx context.Context, user *domain.User) error {
	query := `INSERT INTO users (email, password_hash, first_name, last_name, role, phone, microsoft_id) 
	          VALUES ($1, $2, $3, $4, $5, $6, $7) 
	          RETURNING id, created_at, updated_at`

	err := r.db.QueryRowContext(ctx, query,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.Role,
		user.Phone,
		user.MicrosoftID,
	).Scan(&user.ID, &user.CreatedAt, &user.UpdatedAt)

	if err != nil {
		return fmt.Errorf("error creating user: %w", err)
	}

	return nil
}

// Update updates an existing user record.
func (r *UserRepository) Update(ctx context.Context, user *domain.User) error {
	query := `UPDATE users 
	          SET email = $1, password_hash = $2, first_name = $3, last_name = $4, role = $5, phone = $6, microsoft_id = $7, updated_at = CURRENT_TIMESTAMP 
	          WHERE id = $8`

	_, err := r.db.ExecContext(ctx, query,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.Role,
		user.Phone,
		user.MicrosoftID,
		user.ID,
	)

	if err != nil {
		return fmt.Errorf("error updating user: %w", err)
	}

	return nil
}

// ListDepartmentMembers lists all staff and admins enrolled in a department roster.
func (r *UserRepository) ListDepartmentMembers(ctx context.Context, deptID int) ([]*domain.User, error) {
	query := `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.phone, u.created_at, u.updated_at
	          FROM users u
	          JOIN department_staff ds ON u.id = ds.user_id
	          WHERE ds.department_id = $1
	          ORDER BY u.role DESC, u.first_name ASC`

	rows, err := r.db.QueryContext(ctx, query, deptID)
	if err != nil {
		return nil, fmt.Errorf("failed to query department roster: %w", err)
	}
	defer rows.Close()

	members := make([]*domain.User, 0)
	for rows.Next() {
		var u domain.User
		err := rows.Scan(
			&u.ID, &u.Email, &u.FirstName, &u.LastName, &u.Role, &u.Phone, &u.CreatedAt, &u.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan roster member: %w", err)
		}
		members = append(members, &u)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return members, nil
}

// AddDepartmentMember registers or finds a user, then links them directly to a department queue.
func (r *UserRepository) AddDepartmentMember(ctx context.Context, deptID int, email, firstName, lastName, phone, role string) (*domain.User, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to begin onboarding transaction: %w", err)
	}
	defer tx.Rollback()

	// Check if the user already exists in the main database
	var user domain.User
	queryCheck := `SELECT id, email, first_name, last_name, role, phone, created_at, updated_at FROM users WHERE email = $1`
	err = tx.QueryRowContext(ctx, queryCheck, email).Scan(
		&user.ID, &user.Email, &user.FirstName, &user.LastName, &user.Role, &user.Phone, &user.CreatedAt, &user.UpdatedAt,
	)

	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			// Register a brand new operator account
			user = domain.User{
				Email:     email,
				FirstName: firstName,
				LastName:  lastName,
				Role:      role,
				Phone:     &phone,
			}
			// Use realistic pre-seeded password hash to bypass non-null constraints
			dummyHash := "$2a$10$rNDqDqf11kM73oD3Ksp4.uF72k1UvOQG5nJmE7n.qK6hZJp8G1h9G"
			queryInsert := `INSERT INTO users (email, password_hash, first_name, last_name, role, phone)
			                VALUES ($1, $2, $3, $4, $5, $6)
			                RETURNING id, created_at, updated_at`
			err = tx.QueryRowContext(ctx, queryInsert,
				user.Email, dummyHash, user.FirstName, user.LastName, user.Role, user.Phone,
			).Scan(&user.ID, &user.CreatedAt, &user.UpdatedAt)

			if err != nil {
				return nil, fmt.Errorf("failed to create roster user: %w", err)
			}
		} else {
			return nil, fmt.Errorf("failed to check existing user: %w", err)
		}
	} else {
		// User already exists: update contact phone and role if necessary
		user.Phone = &phone
		user.Role = role
		queryUpdate := `UPDATE users SET phone = $1, role = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`
		_, err = tx.ExecContext(ctx, queryUpdate, user.Phone, user.Role, user.ID)
		if err != nil {
			return nil, fmt.Errorf("failed to sync user details: %w", err)
		}
	}

	// Link user to department staff directory
	queryLink := `INSERT INTO department_staff (department_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`
	_, err = tx.ExecContext(ctx, queryLink, deptID, user.ID)
	if err != nil {
		return nil, fmt.Errorf("failed to link user to department roster: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("failed to commit onboarding transaction: %w", err)
	}

	return &user, nil
}

// RemoveDepartmentMember unlinks a staff operator from a department directory.
func (r *UserRepository) RemoveDepartmentMember(ctx context.Context, deptID int, userID int) error {
	query := `DELETE FROM department_staff WHERE department_id = $1 AND user_id = $2`
	_, err := r.db.ExecContext(ctx, query, deptID, userID)
	if err != nil {
		return fmt.Errorf("failed to remove roster member: %w", err)
	}
	return nil
}

// UpdateDepartmentMemberRole modifies the access privileges directly.
func (r *UserRepository) UpdateDepartmentMemberRole(ctx context.Context, userID int, nextRole string) error {
	query := `UPDATE users SET role = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`
	_, err := r.db.ExecContext(ctx, query, nextRole, userID)
	if err != nil {
		return fmt.Errorf("failed to modify member permission: %w", err)
	}
	return nil
}

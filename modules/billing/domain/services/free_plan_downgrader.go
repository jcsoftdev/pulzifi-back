package services

import (
	"context"
	"errors"

	"github.com/google/uuid"
)

var ErrPlanNoLongerCancelable = errors.New("billing: the active plan changed and can no longer be canceled without stripe")

type FreePlanDowngrader interface {
	DowngradeToFree(ctx context.Context, orgID uuid.UUID) error
}

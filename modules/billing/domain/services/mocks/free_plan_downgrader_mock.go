package mocks

import (
	"context"

	"github.com/google/uuid"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/services"
)

var _ services.FreePlanDowngrader = (*MockFreePlanDowngrader)(nil)

type MockFreePlanDowngrader struct {
	Err       error
	Calls     int
	LastOrgID uuid.UUID
}

func (m *MockFreePlanDowngrader) DowngradeToFree(_ context.Context, orgID uuid.UUID) error {
	m.Calls++
	m.LastOrgID = orgID
	return m.Err
}

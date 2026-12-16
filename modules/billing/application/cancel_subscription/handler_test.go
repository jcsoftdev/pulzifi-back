package cancelsubscription

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/entities"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/services"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/services/mocks"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/infrastructure/persistence/inmem"
)

type cancelFixture struct {
	orgID         uuid.UUID
	handler       *Handler
	downgrader    *mocks.MockFreePlanDowngrader
	stripeCancels int
}

func newCancelFixture(t *testing.T, sub *entities.Subscription) *cancelFixture {
	t.Helper()
	f := &cancelFixture{orgID: uuid.New(), downgrader: &mocks.MockFreePlanDowngrader{}}
	gateway := &mocks.MockStripeGateway{
		CancelSubscriptionFn: func(_ context.Context, subID string) (services.StripeSubscription, error) {
			f.stripeCancels++
			return services.StripeSubscription{ID: subID, CancelAtPeriodEnd: true}, nil
		},
	}
	repo := inmem.NewSubscriptionRepo()
	if sub != nil {
		sub.OrgID = f.orgID
		if err := repo.Save(context.Background(), sub); err != nil {
			t.Fatalf("seed subscription: %v", err)
		}
	}
	f.handler = NewHandler(gateway, repo).WithFreePlanDowngrader(f.downgrader)
	return f
}

func TestCancel_StripeSubscriptionIsScheduledForPeriodEnd(t *testing.T) {
	f := newCancelFixture(t, &entities.Subscription{PlanCode: "starter", StripeSubscriptionID: "sub_1"})

	resp, err := f.handler.Cancel(context.Background(), f.orgID)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.stripeCancels != 1 || !resp.CancelAtPeriodEnd || resp.CanceledNow {
		t.Errorf("expected a period-end Stripe cancel, got stripeCancels=%d resp=%+v", f.stripeCancels, resp)
	}
	if f.downgrader.Calls != 0 {
		t.Errorf("a Stripe subscription must not be downgraded locally")
	}
}

func TestCancel_PlanAssignedWithoutStripeMovesToFreeNow(t *testing.T) {
	f := newCancelFixture(t, &entities.Subscription{PlanCode: "starter"})

	resp, err := f.handler.Cancel(context.Background(), f.orgID)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !resp.CanceledNow {
		t.Errorf("expected CanceledNow, got %+v", resp)
	}
	if f.downgrader.Calls != 1 || f.downgrader.LastOrgID != f.orgID {
		t.Errorf("expected one downgrade for org %s, got calls=%d org=%s", f.orgID, f.downgrader.Calls, f.downgrader.LastOrgID)
	}
	if f.stripeCancels != 0 {
		t.Errorf("Stripe must not be called without a subscription")
	}
}

func TestCancel_NothingToCancel(t *testing.T) {
	cases := map[string]*entities.Subscription{
		"no subscription": nil,
		"trial":           {PlanCode: entities.PlanCodeTrial},
		"free":            {PlanCode: entities.PlanCodeFree},
		"enterprise":      {PlanCode: entities.PlanCodeEnterprise},
		"stripe customer": {PlanCode: "pro", StripeCustomerID: "cus_1"},
	}
	for name, sub := range cases {
		t.Run(name, func(t *testing.T) {
			f := newCancelFixture(t, sub)

			_, err := f.handler.Cancel(context.Background(), f.orgID)
			if !errors.Is(err, ErrNoActiveSubscription) {
				t.Fatalf("expected ErrNoActiveSubscription, got %v", err)
			}
			if f.downgrader.Calls != 0 || f.stripeCancels != 0 {
				t.Errorf("expected no side effects, got downgrades=%d stripeCancels=%d", f.downgrader.Calls, f.stripeCancels)
			}
		})
	}
}

func TestCancel_WithoutDowngraderAssignedPlanIsNotCancelable(t *testing.T) {
	f := newCancelFixture(t, &entities.Subscription{PlanCode: "starter"})
	f.handler.downgrader = nil

	if _, err := f.handler.Cancel(context.Background(), f.orgID); !errors.Is(err, ErrNoActiveSubscription) {
		t.Fatalf("expected ErrNoActiveSubscription, got %v", err)
	}
}

func TestCancel_PlanChangedDuringDowngradeIsNotCancelable(t *testing.T) {
	f := newCancelFixture(t, &entities.Subscription{PlanCode: "starter"})
	f.downgrader.Err = services.ErrPlanNoLongerCancelable

	if _, err := f.handler.Cancel(context.Background(), f.orgID); !errors.Is(err, ErrNoActiveSubscription) {
		t.Fatalf("expected ErrNoActiveSubscription, got %v", err)
	}
}

func TestCancel_DowngradeFailureIsReturned(t *testing.T) {
	f := newCancelFixture(t, &entities.Subscription{PlanCode: "pro"})
	f.downgrader.Err = errors.New("db down")

	_, err := f.handler.Cancel(context.Background(), f.orgID)
	if err == nil || errors.Is(err, ErrNoActiveSubscription) {
		t.Fatalf("expected the downgrade error, got %v", err)
	}
}

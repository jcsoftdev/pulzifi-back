package entities

import "testing"

func TestSubscription_CanCancelWithoutStripe(t *testing.T) {
	cases := []struct {
		name string
		sub  Subscription
		want bool
	}{
		{"assigned starter plan", Subscription{PlanCode: "starter"}, true},
		{"assigned pro plan", Subscription{PlanCode: "pro"}, true},
		{"stripe subscription", Subscription{PlanCode: "starter", StripeSubscriptionID: "sub_1"}, false},
		{"stripe customer may still be billed", Subscription{PlanCode: "pro", StripeCustomerID: "cus_1"}, false},
		{"trial", Subscription{PlanCode: PlanCodeTrial}, false},
		{"free", Subscription{PlanCode: PlanCodeFree}, false},
		{"enterprise contract", Subscription{PlanCode: PlanCodeEnterprise}, false},
		{"no plan code", Subscription{}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := tc.sub.CanCancelWithoutStripe(); got != tc.want {
				t.Errorf("CanCancelWithoutStripe() = %v, want %v", got, tc.want)
			}
		})
	}
}

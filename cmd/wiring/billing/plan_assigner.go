// Package billingwiring provides the cross-module adapter that implements
// modules/billing/domain/services.PlanAssigner. It runs raw SQL against the
// public schema so the billing module never imports usage or organization
// infrastructure packages directly.
package billingwiring

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/entities"
	"github.com/jcsoftdev/pulzifi-back/modules/billing/domain/services"
)

// ErrOrphanCustomer is the wiring-side alias of services.ErrOrphanCustomer.
// Both values compare equal under errors.Is so the HTTP layer can ack 200
// without importing the wiring package directly.
var ErrOrphanCustomer = services.ErrOrphanCustomer

// ErrPlanNotFound re-exports the domain sentinel so callers that import this
// package for wiring can still use errors.Is checks.  The canonical definition
// lives in modules/billing/domain/services to keep the application layer clean.
var ErrPlanNotFound = services.ErrPlanNotFound

// RowScanner is the minimal interface over *sql.Row used by the adapter.
// It exists so tests can inject fakes without a real database.
type RowScanner interface {
	Scan(dest ...any) error
}

// Tx is the minimal interface over *sql.Tx needed by PlanAssigner.
type Tx interface {
	QueryRowContext(ctx context.Context, query string, args ...any) RowScanner
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
	Commit() error
	Rollback() error
}

// TxDB is the minimal interface over *sql.DB that PlanAssigner needs.
// The concrete implementation (sqlTxDB) wraps *sql.DB; tests inject fakes.
type TxDB interface {
	BeginTx(ctx context.Context, opts *sql.TxOptions) (Tx, error)
}

// ── Compile-time interface check ──────────────────────────────────────────────

var _ services.PlanAssigner = (*PlanAssigner)(nil)
var _ services.FreePlanDowngrader = (*PlanAssigner)(nil)

var ErrFreePlanMissing = errors.New("billing plan assigner: free plan is not seeded")

// ── PlanAssigner ──────────────────────────────────────────────────────────────

// PlanAssigner implements services.PlanAssigner.
// It uses raw SQL on the public schema — no SET search_path needed.
type PlanAssigner struct {
	db TxDB
}

// NewPlanAssigner constructs a PlanAssigner backed by a real *sql.DB.
// This is what cmd/server/modules.go calls.
func NewPlanAssigner(db *sql.DB) *PlanAssigner {
	return &PlanAssigner{db: &sqlTxDB{db: db}}
}

// NewPlanAssignerWithDB constructs a PlanAssigner with an injected TxDB.
// Used by tests to inject fakes.
func NewPlanAssignerWithDB(db TxDB) *PlanAssigner {
	return &PlanAssigner{db: db}
}

// Assign resolves the plan from the Stripe price ID and upserts the
// organization_plans row for the organisation.
//
// If in.OrgID == uuid.Nil the adapter first resolves the org by looking up
// in.StripeCustomerID in public.organizations.stripe_customer_id.
// If no org is found, ErrOrphanCustomer is returned.
//
// The upsert semantics align with the usage module's plan-assignment path:
// deactivate any existing active row, then insert a fresh one with the new
// Stripe data.  This keeps the table-level approach consistent until the two
// code paths are consolidated.
func (a *PlanAssigner) Assign(ctx context.Context, in services.AssignInput) error {
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("billing plan assigner: begin tx: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	// 1. Resolve org ID if not provided
	orgID := in.OrgID
	if orgID == uuid.Nil {
		orgID, err = a.resolveOrgByCustomer(ctx, tx, in.StripeCustomerID)
		if err != nil {
			return err
		}
	}

	// 2. Resolve plan ID from stripe price ID.
	//    When StripePriceID is empty (subscription.deleted → downgrade), look up
	//    the starter plan by code so we can safely reset the org.
	planID, err := a.resolvePlanID(ctx, tx, in.StripePriceID)
	if err != nil {
		return err
	}

	// 3. Deactivate existing active plan row (mirrors usage module's approach).
	_, err = tx.ExecContext(ctx, `
		UPDATE public.organization_plans
		SET    status     = 'inactive',
		       ended_at   = NOW(),
		       updated_at = NOW()
		WHERE  organization_id = $1
		  AND  status          = 'active'
		  AND  deleted_at      IS NULL
	`, orgID)
	if err != nil {
		return fmt.Errorf("billing plan assigner: deactivate old plan: %w", err)
	}

	// 4. Insert new active plan row with Stripe billing fields.
	periodEnd := periodEndPtr(in.CurrentPeriodEnd)
	if err = a.insertActivePlan(ctx, tx, orgID, planID, in, periodEnd); err != nil {
		return err
	}

	// 5. Sync tenant usage_tracking for the active billing period so the
	//    in-app quota chip and refill date reflect Stripe's view of the
	//    subscription (period_end = Stripe's current_period_end). Failure
	//    here must NOT roll back the public.organization_plans write — the
	//    user has paid and the next quota query auto-creates a period from
	//    the active plan when none is found.
	if err = a.syncUsageWithSavepoint(ctx, tx, orgID, planID, periodEnd); err != nil {
		return err
	}

	err = tx.Commit()
	if err != nil {
		return fmt.Errorf("billing plan assigner: commit: %w", err)
	}
	return nil
}

// periodEndPtr returns a pointer to t, or nil when t is the zero value.
func periodEndPtr(t time.Time) *time.Time {
	if t.IsZero() {
		return nil
	}
	return &t
}

// insertActivePlan inserts the new active organization_plans row with the
// Stripe billing fields, applying defaults for empty billing/payment status.
func (a *PlanAssigner) insertActivePlan(ctx context.Context, tx Tx, orgID, planID uuid.UUID, in services.AssignInput, periodEnd *time.Time) error {
	billingStatus := string(in.BillingStatus)
	if billingStatus == "" {
		billingStatus = string(entities.BillingActive)
	}
	paymentStatus := in.PaymentStatus
	if paymentStatus == "" {
		paymentStatus = "ok"
	}

	_, err := tx.ExecContext(ctx, `
		INSERT INTO public.organization_plans
		       (organization_id, plan_id, status, started_at,
		        stripe_subscription_id, stripe_price_id, billing_status,
		        current_period_end, payment_status,
		        created_at, updated_at)
		VALUES ($1, $2, 'active', NOW(),
		        $3, $4, $5,
		        $6, $7,
		        NOW(), NOW())
	`, orgID, planID,
		in.StripeSubscriptionID, in.StripePriceID, billingStatus,
		periodEnd, paymentStatus,
	)
	if err != nil {
		return fmt.Errorf("billing plan assigner: insert plan: %w", err)
	}
	return nil
}

// syncUsageWithSavepoint runs syncTenantUsagePeriod inside a SAVEPOINT so a
// tenant schema mismatch (e.g. a missing column on legacy tenant DDL) does NOT
// abort the outer transaction. Without the savepoint a single failed statement
// marks the whole tx as aborted and the subsequent Commit() returns "current
// transaction is aborted" even though the org_plans INSERT succeeded.
func (a *PlanAssigner) syncUsageWithSavepoint(ctx context.Context, tx Tx, orgID, planID uuid.UUID, periodEnd *time.Time) error {
	return runBestEffortInSavepoint(ctx, tx, orgID, "sync tenant usage period", func() error {
		return a.syncTenantUsagePeriod(ctx, tx, orgID, planID, periodEnd)
	})
}

func runBestEffortInSavepoint(ctx context.Context, tx Tx, orgID uuid.UUID, stepName string, step func() error) error {
	if _, err := tx.ExecContext(ctx, "SAVEPOINT sync_usage"); err != nil {
		return fmt.Errorf("billing plan assigner: savepoint: %w", err)
	}
	if stepErr := step(); stepErr != nil {
		fmt.Printf("billing plan assigner: %s (org=%s): %v\n", stepName, orgID, stepErr)
		if _, rbErr := tx.ExecContext(ctx, "ROLLBACK TO SAVEPOINT sync_usage"); rbErr != nil {
			return fmt.Errorf("billing plan assigner: rollback savepoint: %w", rbErr)
		}
		return nil
	}
	if _, relErr := tx.ExecContext(ctx, "RELEASE SAVEPOINT sync_usage"); relErr != nil {
		return fmt.Errorf("billing plan assigner: release savepoint: %w", relErr)
	}
	return nil
}

// syncTenantUsagePeriod realigns the tenant's active usage_tracking row to
// the freshly-assigned plan AND to Stripe's current_period_end. When no row
// covers today, a fresh one is inserted. Schema name is validated before
// being interpolated into the SQL identifier.
func (a *PlanAssigner) syncTenantUsagePeriod(ctx context.Context, tx Tx, orgID, planID uuid.UUID, periodEnd *time.Time) error {
	if periodEnd == nil || periodEnd.IsZero() {
		// Without a Stripe period_end we cannot align cycles — let
		// get_quotas auto-create a calendar-month period on next read.
		return nil
	}

	schema, err := a.lookupTenantSchema(ctx, tx, orgID)
	if err != nil {
		return err
	}

	limits, err := a.lookupPlanLimits(ctx, tx, planID)
	if err != nil {
		return err
	}

	// Period start = one billing cycle before the Stripe period_end.
	// Use 1 calendar month so the displayed window matches what Stripe
	// charges. For yearly subs, swap to -1 year via plan interval lookup
	// later; for now monthly is the only paid cycle.
	periodStart := periodEnd.AddDate(0, -1, 0)

	return a.upsertUsageTracking(ctx, tx, schema, periodStart, *periodEnd, limits)
}

// planLimits holds the per-plan quota values written into usage_tracking.
type planLimits struct {
	checksAllowed     int
	storagePeriodDays int
	aiInsightsAllowed int64
}

// lookupTenantSchema resolves and validates the tenant schema name for an org.
func (a *PlanAssigner) lookupTenantSchema(ctx context.Context, tx Tx, orgID uuid.UUID) (string, error) {
	var schema string
	row := tx.QueryRowContext(ctx, `SELECT schema_name FROM public.organizations WHERE id = $1`, orgID)
	if err := row.Scan(&schema); err != nil {
		return "", fmt.Errorf("lookup schema_name: %w", err)
	}
	if schema == "" {
		return "", errors.New("empty schema_name")
	}
	for _, c := range schema {
		if c != '_' && (c < 'a' || c > 'z') && (c < 'A' || c > 'Z') && (c < '0' || c > '9') {
			return "", fmt.Errorf("unsafe schema_name %q", schema)
		}
	}
	return schema, nil
}

// lookupPlanLimits reads the quota limits for a plan, mapping a NULL
// ai_insights_allowed_monthly (Enterprise) to an INT max sentinel so the SQL
// comparison "used < allowed" keeps working uniformly without branching on
// nullable columns at the application layer.
func (a *PlanAssigner) lookupPlanLimits(ctx context.Context, tx Tx, planID uuid.UUID) (planLimits, error) {
	var limits planLimits
	var aiAllowed sql.NullInt64
	row := tx.QueryRowContext(ctx, `
		SELECT COALESCE(checks_allowed_monthly, 2147483647),
		       COALESCE(storage_period_days, 7),
		       ai_insights_allowed_monthly
		  FROM public.plans
		 WHERE id = $1
	`, planID)
	if err := row.Scan(&limits.checksAllowed, &limits.storagePeriodDays, &aiAllowed); err != nil {
		return planLimits{}, fmt.Errorf("lookup plan limits: %w", err)
	}

	const unlimitedSentinel = int64(2147483647)
	limits.aiInsightsAllowed = unlimitedSentinel
	if aiAllowed.Valid {
		limits.aiInsightsAllowed = aiAllowed.Int64
	}
	return limits, nil
}

// upsertUsageTracking inserts (or updates on conflict) the tenant
// usage_tracking row for the period, falling back to a plain UPDATE on the
// current row when the table lacks a unique constraint on period_start.
func (a *PlanAssigner) upsertUsageTracking(ctx context.Context, tx Tx, schema string, periodStart, periodEnd time.Time, limits planLimits) error {
	upsertSQL := fmt.Sprintf(`
		INSERT INTO %q.usage_tracking
		      (period_start, period_end, checks_allowed, checks_used,
		       ai_insights_allowed, ai_insights_used,
		       last_refill_at, next_refill_at,
		       storage_period_days, created_at, updated_at)
		VALUES ($1, $2, $3, 0, $5, 0, $1, $2, $4, NOW(), NOW())
		ON CONFLICT (period_start) DO UPDATE
		SET    period_end          = EXCLUDED.period_end,
		       checks_allowed      = EXCLUDED.checks_allowed,
		       ai_insights_allowed = EXCLUDED.ai_insights_allowed,
		       next_refill_at      = EXCLUDED.next_refill_at,
		       storage_period_days = EXCLUDED.storage_period_days,
		       updated_at          = NOW()
	`, schema)

	if _, err := tx.ExecContext(ctx, upsertSQL, periodStart, periodEnd, limits.checksAllowed, limits.storagePeriodDays, limits.aiInsightsAllowed); err != nil {
		// Fallback: the table may not have a unique constraint on
		// period_start; try a plain UPDATE on the current row instead.
		updateSQL := fmt.Sprintf(`
			UPDATE %q.usage_tracking
			SET    period_start        = $1,
			       period_end          = $2,
			       checks_allowed      = $3,
			       ai_insights_allowed = $5,
			       next_refill_at      = $2,
			       storage_period_days = $4,
			       updated_at          = NOW()
			WHERE  period_start <= CURRENT_DATE
			  AND  period_end   >= CURRENT_DATE
		`, schema)
		if _, err2 := tx.ExecContext(ctx, updateSQL, periodStart, periodEnd, limits.checksAllowed, limits.storagePeriodDays, limits.aiInsightsAllowed); err2 != nil {
			return fmt.Errorf("upsert usage_tracking: %w (fallback: %v)", err, err2)
		}
	}
	return nil
}

// Deactivate marks the org's active plan inactive WITHOUT inserting a
// replacement — the org ends up with no active plan (expired). Used on
// customer.subscription.deleted (full cancel). OrgID is resolved from the
// Stripe customer id.
func (a *PlanAssigner) Deactivate(ctx context.Context, customerID string) error {
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("billing plan assigner: begin tx: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	orgID, err := a.resolveOrgByCustomer(ctx, tx, customerID)
	if err != nil {
		return err
	}

	_, err = tx.ExecContext(ctx, `
		UPDATE public.organization_plans
		SET    status     = 'inactive',
		       ended_at   = NOW(),
		       updated_at = NOW()
		WHERE  organization_id = $1
		  AND  status          = 'active'
		  AND  deleted_at      IS NULL
	`, orgID)
	if err != nil {
		return fmt.Errorf("billing plan assigner: deactivate plan: %w", err)
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("billing plan assigner: commit: %w", err)
	}
	return nil
}

func (a *PlanAssigner) DowngradeToFree(ctx context.Context, orgID uuid.UUID) error {
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("billing plan assigner: begin tx: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	var freePlanID uuid.UUID
	freePlanID, err = a.resolveFreePlanID(ctx, tx)
	if err != nil {
		return err
	}

	if err = deactivatePlanAssignedWithoutStripe(ctx, tx, orgID, freePlanID); err != nil {
		return err
	}

	_, err = tx.ExecContext(ctx, `
		INSERT INTO public.organization_plans
		       (organization_id, plan_id, status, started_at, created_at, updated_at)
		VALUES ($1, $2, 'active', NOW(), NOW(), NOW())
	`, orgID, freePlanID)
	if err != nil {
		return fmt.Errorf("billing plan assigner: insert free plan: %w", err)
	}

	err = runBestEffortInSavepoint(ctx, tx, orgID, "apply free plan limits", func() error {
		return a.applyPlanLimitsToCurrentPeriod(ctx, tx, orgID, freePlanID)
	})
	if err != nil {
		return err
	}

	if err = tx.Commit(); err != nil {
		return fmt.Errorf("billing plan assigner: commit: %w", err)
	}
	return nil
}

func (a *PlanAssigner) resolveFreePlanID(ctx context.Context, tx Tx) (uuid.UUID, error) {
	var planIDStr string
	row := tx.QueryRowContext(ctx, `
		SELECT id::text
		  FROM public.plans
		 WHERE code = 'free'
		   AND is_active = TRUE
		 LIMIT 1
	`)
	if err := row.Scan(&planIDStr); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return uuid.Nil, ErrFreePlanMissing
		}
		return uuid.Nil, fmt.Errorf("billing plan assigner: resolve free plan: %w", err)
	}
	id, err := uuid.Parse(planIDStr)
	if err != nil {
		return uuid.Nil, fmt.Errorf("billing plan assigner: parse free plan UUID: %w", err)
	}
	return id, nil
}

func deactivatePlanAssignedWithoutStripe(ctx context.Context, tx Tx, orgID, freePlanID uuid.UUID) error {
	res, err := tx.ExecContext(ctx, `
		UPDATE public.organization_plans op
		SET    status     = 'inactive',
		       ended_at   = NOW(),
		       updated_at = NOW()
		WHERE  op.organization_id = $1
		  AND  op.status          = 'active'
		  AND  op.deleted_at      IS NULL
		  AND  op.plan_id        <> $2
		  AND  COALESCE(op.stripe_subscription_id, '') = ''
		  AND  NOT EXISTS (
		         SELECT 1
		           FROM public.organizations o
		          WHERE o.id = op.organization_id
		            AND COALESCE(o.stripe_customer_id, '') <> ''
		       )
	`, orgID, freePlanID)
	if err != nil {
		return fmt.Errorf("billing plan assigner: deactivate plan: %w", err)
	}
	deactivated, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("billing plan assigner: deactivate plan rows: %w", err)
	}
	if deactivated == 0 {
		return services.ErrPlanNoLongerCancelable
	}
	return nil
}

func (a *PlanAssigner) applyPlanLimitsToCurrentPeriod(ctx context.Context, tx Tx, orgID, planID uuid.UUID) error {
	schema, err := a.lookupTenantSchema(ctx, tx, orgID)
	if err != nil {
		return err
	}
	limits, err := a.lookupPlanLimits(ctx, tx, planID)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, fmt.Sprintf(`
		UPDATE %q.usage_tracking
		SET    checks_allowed      = $1,
		       ai_insights_allowed = $2,
		       storage_period_days = $3,
		       updated_at          = NOW()
		WHERE  period_start <= CURRENT_DATE
		  AND  period_end   >= CURRENT_DATE
	`, schema), limits.checksAllowed, limits.aiInsightsAllowed, limits.storagePeriodDays)
	if err != nil {
		return fmt.Errorf("apply plan limits to current period: %w", err)
	}
	return nil
}

// resolveOrgByCustomer looks up the organization ID from the Stripe customer ID.
func (a *PlanAssigner) resolveOrgByCustomer(ctx context.Context, tx Tx, customerID string) (uuid.UUID, error) {
	var orgIDStr string
	row := tx.QueryRowContext(ctx, `
		SELECT id::text
		  FROM public.organizations
		 WHERE stripe_customer_id = $1
		   AND deleted_at IS NULL
		 LIMIT 1
	`, customerID)
	if err := row.Scan(&orgIDStr); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return uuid.Nil, ErrOrphanCustomer
		}
		return uuid.Nil, fmt.Errorf("billing plan assigner: resolve org by customer: %w", err)
	}
	id, err := uuid.Parse(orgIDStr)
	if err != nil {
		return uuid.Nil, fmt.Errorf("billing plan assigner: parse org UUID: %w", err)
	}
	return id, nil
}

// resolvePlanID maps a Stripe price ID to an internal plan UUID.
// When priceID is empty (downgrade / subscription.deleted), it falls back to
// the plan with code = 'starter'.
func (a *PlanAssigner) resolvePlanID(ctx context.Context, tx Tx, priceID string) (uuid.UUID, error) {
	var planIDStr string
	var row RowScanner

	if priceID == "" {
		// Downgrade path — use starter plan
		row = tx.QueryRowContext(ctx, `
			SELECT id::text
			  FROM public.plans
			 WHERE code = 'starter'
			   AND is_active = TRUE
			 LIMIT 1
		`)
	} else {
		row = tx.QueryRowContext(ctx, `
			SELECT id::text
			  FROM public.plans
			 WHERE (stripe_price_id_monthly = $1 OR stripe_price_id_yearly = $1)
			   AND is_active = TRUE
			 LIMIT 1
		`, priceID)
	}

	if err := row.Scan(&planIDStr); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return uuid.Nil, ErrPlanNotFound
		}
		return uuid.Nil, fmt.Errorf("billing plan assigner: resolve plan: %w", err)
	}
	id, err := uuid.Parse(planIDStr)
	if err != nil {
		return uuid.Nil, fmt.Errorf("billing plan assigner: parse plan UUID: %w", err)
	}
	return id, nil
}

// ── sqlTxDB ───────────────────────────────────────────────────────────────────

// sqlTxDB wraps *sql.DB to implement TxDB, adapting *sql.Tx to our Tx interface.
type sqlTxDB struct{ db *sql.DB }

func (s *sqlTxDB) BeginTx(ctx context.Context, opts *sql.TxOptions) (Tx, error) {
	tx, err := s.db.BeginTx(ctx, opts)
	if err != nil {
		return nil, err
	}
	return &sqlTx{tx: tx}, nil
}

// sqlTx wraps *sql.Tx and implements our Tx interface by wrapping QueryRowContext
// to return our RowScanner interface instead of *sql.Row.
type sqlTx struct{ tx *sql.Tx }

func (t *sqlTx) QueryRowContext(ctx context.Context, query string, args ...any) RowScanner {
	return t.tx.QueryRowContext(ctx, query, args...)
}

func (t *sqlTx) ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error) {
	return t.tx.ExecContext(ctx, query, args...)
}

func (t *sqlTx) Commit() error   { return t.tx.Commit() }
func (t *sqlTx) Rollback() error { return t.tx.Rollback() }

package http

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	changepassword "github.com/jcsoftdev/pulzifi-back/modules/auth/application/change_password"
	checksubdomain "github.com/jcsoftdev/pulzifi-back/modules/auth/application/check_subdomain"
	deletecurrentuser "github.com/jcsoftdev/pulzifi-back/modules/auth/application/delete_current_user"
	forgotpassword "github.com/jcsoftdev/pulzifi-back/modules/auth/application/forgot_password"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/application/getcurrentuser"
	getuserdetail "github.com/jcsoftdev/pulzifi-back/modules/auth/application/get_user_detail"
	listusers "github.com/jcsoftdev/pulzifi-back/modules/auth/application/list_users"
	removemembership "github.com/jcsoftdev/pulzifi-back/modules/auth/application/remove_membership"
	setmembershiprole "github.com/jcsoftdev/pulzifi-back/modules/auth/application/set_membership_role"
	setuserstatus "github.com/jcsoftdev/pulzifi-back/modules/auth/application/set_user_status"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/application/login"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/application/logout"
	provisionorganization "github.com/jcsoftdev/pulzifi-back/modules/auth/application/provision_organization"
	promotesuperadmin "github.com/jcsoftdev/pulzifi-back/modules/auth/application/promote_super_admin"
	refreshapp "github.com/jcsoftdev/pulzifi-back/modules/auth/application/refreshtoken"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/application/register"
	resetpassword "github.com/jcsoftdev/pulzifi-back/modules/auth/application/reset_password"
	saveonboardingprofile "github.com/jcsoftdev/pulzifi-back/modules/auth/application/save_onboarding_profile"
	updatecurrentuser "github.com/jcsoftdev/pulzifi-back/modules/auth/application/update_current_user"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/domain/entities"
	autherrors "github.com/jcsoftdev/pulzifi-back/modules/auth/domain/errors"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/domain/repositories"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/domain/services"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/cookies"
	authmw "github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/middleware"
	oauthproviders "github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/oauth"
	authpersistence "github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/persistence"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/redirects"
	"github.com/jcsoftdev/pulzifi-back/shared/contextkeys"
	"github.com/jcsoftdev/pulzifi-back/shared/config"
	"github.com/jcsoftdev/pulzifi-back/shared/eventbus"
	"github.com/jcsoftdev/pulzifi-back/shared/logger"
	"github.com/jcsoftdev/pulzifi-back/shared/router"
	"go.uber.org/zap"
	"golang.org/x/oauth2"
)

const oauthDestinationCookie = "oauth_destination"

type Module struct {
	registerHandler              *register.Handler
	checkSubdomainHandler        *checksubdomain.Handler
	loginHandler                 *login.Handler
	logoutHandler                *logout.Handler
	refreshHandler               *refreshapp.Handler
	getCurrentUserHandler        *getcurrentuser.Handler
	forgotPasswordHandler        *forgotpassword.Handler
	resetPasswordHandler         *resetpassword.Handler
	updateCurrentUserHandler     *updatecurrentuser.Handler
	changePasswordHandler        *changepassword.Handler
	deleteCurrentUserHandler     *deletecurrentuser.Handler
	provisionOrgHandler          *provisionorganization.Handler
	saveOnboardingProfileHandler *saveonboardingprofile.Handler
	listUsersHandler             *listusers.Handler
	promoteSuperAdminHandler     *promotesuperadmin.Handler
	getUserDetailHandler         *getuserdetail.Handler
	setUserStatusHandler         *setuserstatus.Handler
	setMembershipRoleHandler     *setmembershiprole.Handler
	removeMembershipHandler      *removemembership.Handler
	authMiddleware               *authmw.AuthMiddleware
	tokenService                 services.TokenService
	userRepo                     repositories.UserRepository
	roleRepo                     repositories.RoleRepository
	authService                  services.AuthService
	notifier                     services.RegistrationNotifier
	membershipChecker            services.OrganizationMembershipChecker
	oauthProviders               map[string]oauthproviders.Provider
	refreshTokenRepo             repositories.RefreshTokenRepository
	eventBus                     eventbus.MessageBus
	cookieDomain                 string
	cookieSecure                 bool
	frontendURL                  string
	db                           *sql.DB
}

type ModuleDeps struct {
	UserRepo            repositories.UserRepository
	RefreshTokenRepo    repositories.RefreshTokenRepository
	RoleRepo            repositories.RoleRepository
	PermRepo            repositories.PermissionRepository
	OrgDirectory        services.OrganizationDirectory
	TrialProvisioner    services.TrialProvisioner
	MembershipChecker   services.OrganizationMembershipChecker // optional; nil → onboarding handler not wired
	OnboardingWriter    services.OrganizationOnboardingWriter  // optional; nil → profile route returns 503
	OnboardingOrgFinder services.OrganizationOrgFinder         // optional; required when OnboardingWriter is set
	TrialDays           int
	AuthService         services.AuthService
	TokenService        services.TokenService
	CookieDomain        string
	CookieSecure        bool
	FrontendURL         string
	Notifier            services.RegistrationNotifier
	EventBus            eventbus.MessageBus
	DB                  *sql.DB
	OrgContextLookup    services.OrgContextLookup // optional; nil → org omitted from /me
	OrgCascade          services.OrgCascade       // optional; nil → no org cascade on DELETE /auth/me
	UserCleanup         services.UserCleanup      // optional; nil → no membership prune on DELETE /auth/me
}

func NewModule(deps ModuleDeps) router.ModuleRegisterer {
	cfg := config.Load()
	oauthProviderMap := make(map[string]oauthproviders.Provider)
	if cfg.GoogleClientID != "" && cfg.GoogleClientSecret != "" {
		oauthProviderMap["google"] = oauthproviders.NewGoogleProvider(
			cfg.GoogleClientID, cfg.GoogleClientSecret,
			cfg.OAuthRedirectBaseURL+"/api/v1/auth/oauth/google/callback",
		)
	}
	if cfg.GitHubClientID != "" && cfg.GitHubClientSecret != "" {
		oauthProviderMap["github"] = oauthproviders.NewGitHubProvider(
			cfg.GitHubClientID, cfg.GitHubClientSecret,
			cfg.OAuthRedirectBaseURL+"/api/v1/auth/oauth/github/callback",
		)
	}

	getCurrentUserHandler := getcurrentuser.NewHandler(deps.UserRepo, deps.OrgContextLookup)

	var passwordResetRepo repositories.PasswordResetRepository
	var listUsersHandler *listusers.Handler
	var promoteSuperAdminHandler *promotesuperadmin.Handler
	var getUserDetailHandler *getuserdetail.Handler
	var setUserStatusHandler *setuserstatus.Handler
	var setMembershipRoleHandler *setmembershiprole.Handler
	var removeMembershipHandler *removemembership.Handler
	if deps.DB != nil {
		passwordResetRepo = authpersistence.NewPasswordResetPostgresRepository(deps.DB)
		adminUserReader := authpersistence.NewAdminUserPostgresRepository(deps.DB)
		listUsersHandler = listusers.NewHandler(adminUserReader)
		getUserDetailHandler = getuserdetail.NewHandler(adminUserReader)
		setUserStatusHandler = setuserstatus.NewHandler(adminUserReader)
		setMembershipRoleHandler = setmembershiprole.NewHandler(adminUserReader)
		removeMembershipHandler = removemembership.NewHandler(adminUserReader)
	}
	if deps.RoleRepo != nil {
		promoteSuperAdminHandler = promotesuperadmin.NewHandler(deps.UserRepo, deps.RoleRepo)
	}

	var provisionOrgHandler *provisionorganization.Handler
	if deps.TrialProvisioner != nil && deps.MembershipChecker != nil {
		provisionOrgHandler = provisionorganization.NewHandler(deps.TrialProvisioner, deps.MembershipChecker)
		if deps.OnboardingWriter != nil && deps.OnboardingOrgFinder != nil {
			provisionOrgHandler = provisionOrgHandler.WithOnboardingProfile(deps.OnboardingWriter, deps.OnboardingOrgFinder)
		}
	}

	var saveOnboardingHandler *saveonboardingprofile.Handler
	if deps.OnboardingWriter != nil && deps.OnboardingOrgFinder != nil {
		saveOnboardingHandler = saveonboardingprofile.NewHandler(deps.OnboardingOrgFinder, deps.OnboardingWriter)
	}

	return &Module{
		registerHandler:              register.NewHandler(deps.UserRepo, deps.TrialProvisioner, deps.OrgDirectory, deps.TrialDays),
		checkSubdomainHandler:        checksubdomain.NewHandler(deps.OrgDirectory),
		loginHandler:                 login.NewHandler(deps.AuthService, deps.UserRepo, deps.RefreshTokenRepo, deps.TokenService),
		logoutHandler:                logout.NewHandler(deps.RefreshTokenRepo),
		refreshHandler:               refreshapp.NewHandler(deps.RefreshTokenRepo, deps.UserRepo, deps.TokenService),
		getCurrentUserHandler:        getCurrentUserHandler,
		forgotPasswordHandler:        forgotpassword.NewHandler(deps.UserRepo, passwordResetRepo, deps.Notifier).WithTTL(cfg.ResetTokenTTL),
		resetPasswordHandler:         resetpassword.NewHandler(passwordResetRepo, deps.AuthService),
		updateCurrentUserHandler:     updatecurrentuser.NewHandler(deps.UserRepo, getCurrentUserHandler),
		changePasswordHandler:        changepassword.NewHandler(deps.UserRepo, deps.AuthService),
		deleteCurrentUserHandler: buildDeleteCurrentUserHandler(deps),
		provisionOrgHandler:          provisionOrgHandler,
		saveOnboardingProfileHandler: saveOnboardingHandler,
		listUsersHandler:             listUsersHandler,
		promoteSuperAdminHandler:     promoteSuperAdminHandler,
		getUserDetailHandler:         getUserDetailHandler,
		setUserStatusHandler:         setUserStatusHandler,
		setMembershipRoleHandler:     setMembershipRoleHandler,
		removeMembershipHandler:      removeMembershipHandler,
		authMiddleware:               authmw.NewAuthMiddleware(deps.TokenService),

		tokenService:             deps.TokenService,
		userRepo:                 deps.UserRepo,
		roleRepo:                 deps.RoleRepo,
		authService:              deps.AuthService,
		notifier:                 deps.Notifier,
		membershipChecker:        deps.MembershipChecker,
		oauthProviders:           oauthProviderMap,
		refreshTokenRepo:         deps.RefreshTokenRepo,
		eventBus:                 deps.EventBus,
		cookieDomain:             deps.CookieDomain,
		cookieSecure:             deps.CookieSecure,
		frontendURL:              deps.FrontendURL,
		db:                       deps.DB,
	}
}

// buildDeleteCurrentUserHandler constructs the delete_current_user handler with
// optional org cascade and membership prune ports wired in (PR3, DAO-13).
func buildDeleteCurrentUserHandler(deps ModuleDeps) *deletecurrentuser.Handler {
	h := deletecurrentuser.NewHandler(deps.UserRepo, deps.EventBus)
	if deps.OrgCascade != nil {
		h = h.WithOrgCascade(deps.OrgCascade)
	}
	if deps.UserCleanup != nil {
		h = h.WithUserCleanup(deps.UserCleanup)
	}
	return h
}

func (m *Module) AuthMiddleware() *authmw.AuthMiddleware {
	return m.authMiddleware
}

func (m *Module) LoginHandler() *login.Handler        { return m.loginHandler }
func (m *Module) LogoutHandler() *logout.Handler      { return m.logoutHandler }
func (m *Module) RefreshHandler() *refreshapp.Handler { return m.refreshHandler }
func (m *Module) TokenService() services.TokenService { return m.tokenService }
func (m *Module) CookieDomain() string                { return m.cookieDomain }
func (m *Module) CookieSecure() bool                  { return m.cookieSecure }

func (m *Module) ModuleName() string {
	return "Auth"
}

func (m *Module) RegisterHTTPRoutes(r chi.Router) {
	r.Route("/auth", func(r chi.Router) {
		r.Post("/register", m.handleRegister)
		r.Post("/check-subdomain", m.handleCheckSubdomain)
		r.Post("/login", m.handleLogin)
		r.Post("/logout", m.handleLogout)
		r.Post("/refresh", m.handleRefresh)
		r.Post("/forgot-password", m.handleForgotPassword)
		r.Post("/reset-password", m.handleResetPassword)

		// OAuth routes
		r.Get("/oauth/{provider}", m.handleOAuthRedirect)
		r.Get("/oauth/{provider}/callback", m.handleOAuthCallback)

		r.Group(func(r chi.Router) {
			r.Use(m.authMiddleware.Authenticate)
			r.Get("/me", m.handleGetCurrentUser)
			r.Put("/me", m.handleUpdateCurrentUser)
			r.Put("/me/password", m.handleChangePassword)
			r.Delete("/me", m.handleDeleteCurrentUser)
			r.Post("/onboarding", m.handleOnboarding)
			r.Post("/onboarding/profile", m.handleSaveOnboardingProfile)
		})

		// SUPER_ADMIN-only admin routes
		r.Group(func(r chi.Router) {
			r.Use(m.authMiddleware.Authenticate)
			r.Use(m.requireSuperAdmin())
			r.Get("/admin/users", m.handleListUsers)
			r.Get("/admin/users/{id}", m.handleGetUserDetail)
			r.Patch("/admin/users/{id}/status", m.handleSetUserStatus)
			r.Post("/admin/users/{id}/promote", m.handlePromoteSuperAdmin)
			r.Patch("/admin/users/{id}/memberships/{orgId}", m.handleSetMembershipRole)
			r.Delete("/admin/users/{id}/memberships/{orgId}", m.handleRemoveMembership)
		})
	})
}

// handleRegister creates a new user registration request
// @Summary Register
// @Description Submit a new user registration request (requires admin approval)
// @Tags auth
// @Accept json
// @Produce json
// @Param request body register.Request true "Registration Request"
// @Success 201 {object} map[string]interface{}
// @Failure 400 {object} map[string]string
// @Router /auth/register [post]
func (m *Module) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req register.Request
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		logger.Error("Failed to decode request", zap.Error(err))
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	response, err := m.registerHandler.Handle(context.Background(), &req)
	if err != nil {
		logger.Error("Failed to register user", zap.Error(err))
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	go func() {
		if sendErr := m.notifier.SendRegistrationSubmitted(context.Background(), response.Email, response.FirstName, req.OrganizationName, req.SelectedPlan); sendErr != nil {
			logger.Error("Failed to send registration confirmation email", zap.Error(sendErr))
		}
	}()

	writeJSON(w, http.StatusCreated, response)
}

func (m *Module) handleCheckSubdomain(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Subdomain string `json:"subdomain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	if req.Subdomain == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "subdomain is required"})
		return
	}

	response, err := m.checkSubdomainHandler.Handle(r.Context(), req.Subdomain)
	if err != nil {
		logger.Error("Failed to check subdomain", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to check subdomain"})
		return
	}

	writeJSON(w, http.StatusOK, response)
}

// handleLogin authenticates a user and returns JWT tokens
// @Summary Login
// @Description Authenticate with email and password. Returns access_token for use with the Authorize button above.
// @Tags auth
// @Accept json
// @Produce json
// @Param request body login.Request true "Login credentials"
// @Success 200 {object} login.Response
// @Failure 401 {object} map[string]string
// @Router /auth/login [post]
func (m *Module) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req login.Request
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	response, err := m.loginHandler.Handle(r.Context(), &req)
	if err != nil {
		logger.Error("Login failed", zap.Error(err))
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	accessExpires := time.Now().Add(m.tokenService.GetTokenExpiration())
	cookies.SetAccessTokenCookie(w, r, response.AccessToken, accessExpires, m.cookieDomain, m.cookieSecure)

	refreshExpires := time.Now().Add(m.tokenService.GetRefreshTokenExpiration())
	cookies.SetRefreshTokenCookie(w, r, response.RefreshToken, refreshExpires, m.cookieDomain, m.cookieSecure)

	logger.Info("Login successful, JWT cookies set",
		zap.String("host", r.Host),
		zap.Bool("secure", m.cookieSecure),
	)

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"access_token":  response.AccessToken,
		"refresh_token": response.RefreshToken,
		"expires_in":    response.ExpiresIn,
		"tenant":        response.Tenant,
	})
}

// handleLogout revokes the refresh token and clears authentication cookies
// @Summary Logout
// @Description Revoke the refresh token and clear authentication cookies
// @Tags auth
// @Produce json
// @Success 200 {object} map[string]string
// @Router /auth/logout [post]
func (m *Module) handleLogout(w http.ResponseWriter, r *http.Request) {
	refreshTokenStr, _ := cookies.GetTokenFromCookie(r, cookies.RefreshTokenCookie)
	m.logoutHandler.Handle(r.Context(), refreshTokenStr)
	cookies.ClearAuthCookies(w, r, m.cookieDomain, m.cookieSecure)
	writeJSON(w, http.StatusOK, map[string]interface{}{"message": "logged out successfully"})
}

func (m *Module) handleRefresh(w http.ResponseWriter, r *http.Request) {
	refreshTokenStr, err := cookies.GetTokenFromCookie(r, cookies.RefreshTokenCookie)
	if err != nil || refreshTokenStr == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "missing refresh token"})
		return
	}

	req := &refreshapp.Request{RefreshToken: refreshTokenStr}
	response, err := m.refreshHandler.Handle(r.Context(), req)
	if err != nil {
		logger.Warn("Token refresh failed", zap.Error(err))
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid or expired refresh token"})
		return
	}

	accessExpires := time.Now().Add(m.tokenService.GetTokenExpiration())
	cookies.SetAccessTokenCookie(w, r, response.AccessToken, accessExpires, m.cookieDomain, m.cookieSecure)

	refreshExpires := time.Now().Add(m.tokenService.GetRefreshTokenExpiration())
	cookies.SetRefreshTokenCookie(w, r, response.RefreshToken, refreshExpires, m.cookieDomain, m.cookieSecure)

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"expires_in": response.ExpiresIn,
		"tenant":     response.Tenant,
	})
}

// handleGetCurrentUser returns the authenticated user's profile
// @Summary Get current user
// @Description Get the profile of the currently authenticated user
// @Tags auth
// @Produce json
// @Security BearerAuth
// @Success 200 {object} map[string]interface{}
// @Failure 401 {object} map[string]string
// @Router /auth/me [get]
func (m *Module) handleGetCurrentUser(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		logger.Error("User ID not found in context")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		logger.Error("Invalid user ID", zap.Error(err))
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	roles, _ := r.Context().Value(authmw.UserRolesKey).([]string)

	response, err := m.getCurrentUserHandler.Handle(r.Context(), userID, roles)
	if err != nil {
		logger.Error("Failed to get current user", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to get user"})
		return
	}

	if response == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "user not found"})
		return
	}

	writeJSON(w, http.StatusOK, response)
}

func (m *Module) handleDeleteCurrentUser(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	if err := m.deleteCurrentUserHandler.Handle(r.Context(), &deletecurrentuser.Request{UserID: userID}); err != nil {
		if errors.Is(err, services.ErrBillingActive) {
			writeJSON(w, http.StatusConflict, map[string]string{
				"code":    "billing_active",
				"message": "account has an active paid subscription that could not be cancelled",
			})
			return
		}
		logger.Error("Failed to delete user", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to delete account"})
		return
	}

	cookies.ClearAuthCookies(w, r, m.cookieDomain, m.cookieSecure)
	writeJSON(w, http.StatusOK, map[string]string{"message": "account deleted successfully"})
}

func (m *Module) handleForgotPassword(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Email == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email is required"})
		return
	}

	resp, _ := m.forgotPasswordHandler.Handle(r.Context(), &forgotpassword.Request{
		Email:       body.Email,
		FrontendURL: m.frontendURL,
	})
	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleResetPassword(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token       string `json:"token"`
		NewPassword string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	if body.Token == "" || body.NewPassword == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "token and new_password are required"})
		return
	}

	resp, err := m.resetPasswordHandler.Handle(r.Context(), &resetpassword.Request{
		Token:       body.Token,
		NewPassword: body.NewPassword,
	})
	if err != nil {
		if err.Error() == "password must be at least 8 characters" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		if err.Error() == "service unavailable" {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": err.Error()})
			return
		}
		if err.Error() == "invalid or expired token" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		logger.Error("Failed to reset password", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to reset password"})
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleOAuthRedirect(w http.ResponseWriter, r *http.Request) {
	providerName := chi.URLParam(r, "provider")
	provider, ok := m.oauthProviders[providerName]
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("unsupported OAuth provider: %s", providerName)})
		return
	}

	// Generate state parameter for CSRF protection
	stateBytes := make([]byte, 16)
	if _, err := rand.Read(stateBytes); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to generate state"})
		return
	}
	state := hex.EncodeToString(stateBytes)

	// Store state in a short-lived cookie. Scope to m.cookieDomain so the
	// cookie is readable on the callback host even when the OAuth flow
	// starts on the root domain and Google redirects to a different
	// subdomain (e.g. start on lvh.me, callback on pulzifi.lvh.me).
	stateCookie := &http.Cookie{
		Name:     "oauth_state",
		Value:    state,
		Path:     "/",
		MaxAge:   600, // 10 minutes
		HttpOnly: true,
		Secure:   m.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	}
	if m.cookieDomain != "" {
		stateCookie.Domain = m.cookieDomain
	}
	http.SetCookie(w, stateCookie)
	m.rememberOAuthDestination(w, r.URL.Query().Get("redirectTo"))

	http.Redirect(w, r, provider.AuthCodeURL(state), http.StatusTemporaryRedirect)
}

func (m *Module) rememberOAuthDestination(w http.ResponseWriter, redirectTo string) {
	destination := &http.Cookie{
		Name:     oauthDestinationCookie,
		Value:    url.QueryEscape(redirects.LocalPathOr(redirectTo, "/")),
		Path:     "/",
		MaxAge:   600,
		HttpOnly: true,
		Secure:   m.cookieSecure,
		SameSite: http.SameSiteLaxMode,
		Domain:   m.cookieDomain,
	}
	http.SetCookie(w, destination)
}

func (m *Module) takeOAuthDestination(w http.ResponseWriter, r *http.Request) string {
	http.SetCookie(w, &http.Cookie{
		Name:     oauthDestinationCookie,
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   m.cookieSecure,
		SameSite: http.SameSiteLaxMode,
		Domain:   m.cookieDomain,
	})

	cookie, err := r.Cookie(oauthDestinationCookie)
	if err != nil {
		return "/"
	}
	path, err := url.QueryUnescape(cookie.Value)
	if err != nil {
		return "/"
	}
	return redirects.LocalPathOr(path, "/")
}

func (m *Module) handleOAuthCallback(w http.ResponseWriter, r *http.Request) {
	providerName := chi.URLParam(r, "provider")
	provider, ok := m.oauthProviders[providerName]
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("unsupported OAuth provider: %s", providerName)})
		return
	}

	// Validate state parameter
	stateCookie, err := r.Cookie("oauth_state")
	if err != nil || stateCookie.Value == "" || stateCookie.Value != r.URL.Query().Get("state") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid state parameter"})
		return
	}

	// Clear state cookie (must match the Domain it was set with)
	clearCookie := &http.Cookie{
		Name:     "oauth_state",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
	}
	if m.cookieDomain != "" {
		clearCookie.Domain = m.cookieDomain
	}
	http.SetCookie(w, clearCookie)

	code := r.URL.Query().Get("code")
	if code == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "missing authorization code"})
		return
	}

	// Exchange code for user info
	oauthUser, token, err := provider.Exchange(r.Context(), code)
	if err != nil {
		logger.Error("OAuth exchange failed", zap.String("provider", providerName), zap.Error(err))
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to authenticate with provider"})
		return
	}

	if m.db == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}

	userID, ok := m.resolveOAuthUser(w, r, providerName, oauthUser, token)
	if !ok {
		return
	}

	if !m.issueOAuthSession(w, r, userID, oauthUser.Email) {
		return
	}

	m.redirectAfterOAuth(w, r, userID, m.takeOAuthDestination(w, r))
}

// resolveOAuthUser finds or creates the user for an OAuth callback and ensures
// the provider link row exists. On failure it writes the HTTP error and returns
// ok=false.
func (m *Module) resolveOAuthUser(w http.ResponseWriter, r *http.Request, providerName string, oauthUser *oauthproviders.OAuthUser, token *oauth2.Token) (uuid.UUID, bool) {
	// Check if OAuth link exists
	var existingUserID uuid.UUID
	err := m.db.QueryRowContext(r.Context(),
		`SELECT user_id FROM public.user_oauth_providers WHERE provider = $1 AND provider_user_id = $2`,
		providerName, oauthUser.ProviderID,
	).Scan(&existingUserID)

	if err == nil {
		// Existing OAuth link — log in
		return existingUserID, true
	}

	var userID uuid.UUID
	// Check if user exists by email
	existingUser, _ := m.userRepo.GetByEmail(r.Context(), oauthUser.Email)
	if existingUser != nil {
		userID = existingUser.ID
	} else {
		// Create new user (auto-approved for OAuth)
		randomPassword := make([]byte, 32)
		rand.Read(randomPassword)
		hashedPw, _ := m.authService.HashPassword(hex.EncodeToString(randomPassword))

		newUserID := uuid.New()
		avatarPtr := &oauthUser.AvatarURL
		if oauthUser.AvatarURL == "" {
			avatarPtr = nil
		}

		_, err = m.db.ExecContext(r.Context(),
			`INSERT INTO public.users (id, email, password_hash, first_name, last_name, avatar_url, status, email_verified, created_at, updated_at)
			 VALUES ($1, $2, $3, $4, $5, $6, 'approved', true, NOW(), NOW())`,
			newUserID, oauthUser.Email, hashedPw, oauthUser.FirstName, oauthUser.LastName, avatarPtr,
		)
		if err != nil {
			logger.Error("Failed to create OAuth user", zap.Error(err))
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to create account"})
			return uuid.Nil, false
		}
		userID = newUserID
	}

	// Create OAuth provider link
	accessToken := ""
	refreshToken := ""
	if token != nil {
		accessToken = token.AccessToken
		refreshToken = token.RefreshToken
	}
	_, err = m.db.ExecContext(r.Context(),
		`INSERT INTO public.user_oauth_providers (user_id, provider, provider_user_id, email, access_token, refresh_token)
		 VALUES ($1, $2, $3, $4, $5, $6)
		 ON CONFLICT (provider, provider_user_id) DO UPDATE SET access_token = $5, refresh_token = $6, updated_at = NOW()`,
		userID, providerName, oauthUser.ProviderID, oauthUser.Email, accessToken, refreshToken,
	)
	if err != nil {
		logger.Error("Failed to save OAuth provider link", zap.Error(err))
		// Non-fatal — user can still log in
	}

	return userID, true
}

// issueOAuthSession generates and persists JWT tokens for the OAuth user and
// sets the access/refresh cookies. On failure it writes the HTTP error and
// returns false.
func (m *Module) issueOAuthSession(w http.ResponseWriter, r *http.Request, userID uuid.UUID, email string) bool {
	// Generate JWT tokens
	accessTokenStr, err := m.tokenService.GenerateAccessToken(r.Context(), userID, email)
	if err != nil {
		logger.Error("Failed to generate access token for OAuth user", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to generate token"})
		return false
	}

	refreshTokenStr, err := m.tokenService.GenerateRefreshToken(r.Context(), userID)
	if err != nil {
		logger.Error("Failed to generate refresh token for OAuth user", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to generate token"})
		return false
	}

	// Persist refresh token so the rotation flow (POST /auth/refresh) can find it.
	refreshExpiry := time.Now().Add(m.tokenService.GetRefreshTokenExpiration())
	newRefreshToken := entities.NewRefreshToken(userID, refreshTokenStr, refreshExpiry)
	if err := m.refreshTokenRepo.Create(r.Context(), newRefreshToken); err != nil {
		logger.Error("Failed to store refresh token for OAuth user", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to create session"})
		return false
	}

	// Set cookies
	accessExpires := time.Now().Add(m.tokenService.GetTokenExpiration())
	cookies.SetAccessTokenCookie(w, r, accessTokenStr, accessExpires, m.cookieDomain, m.cookieSecure)
	refreshExpires := time.Now().Add(m.tokenService.GetRefreshTokenExpiration())
	cookies.SetRefreshTokenCookie(w, r, refreshTokenStr, refreshExpires, m.cookieDomain, m.cookieSecure)

	return true
}

// redirectAfterOAuth chooses the post-login redirect: new users go to
// /onboarding, returning users go straight to their tenant subdomain.
func (m *Module) redirectAfterOAuth(w http.ResponseWriter, r *http.Request, userID uuid.UUID, destination string) {
	hasMembership, membershipErr := m.membershipChecker.HasAnyMembership(r.Context(), userID)
	if membershipErr != nil {
		// Non-fatal: log and fall back to the plain frontend URL so auth still
		// succeeds even if the membership check is temporarily unavailable.
		logger.Warn("OAuth callback: membership check failed, falling back to frontendURL",
			zap.String("user_id", userID.String()),
			zap.Error(membershipErr),
		)
		redirectURL := m.frontendURL
		if redirectURL == "" {
			redirectURL = "/"
		}
		http.Redirect(w, r, redirectURL, http.StatusTemporaryRedirect)
		return
	}

	if !hasMembership {
		// Brand-new OAuth user with no org — send to onboarding page.
		onboardingURL := m.frontendURL + "/onboarding"
		logger.Info("OAuth callback: redirecting to onboarding (no membership)",
			zap.String("user_id", userID.String()),
			zap.String("redirect_url", onboardingURL),
		)
		http.Redirect(w, r, onboardingURL, http.StatusTemporaryRedirect)
		return
	}

	// Existing user: look up their first org subdomain and redirect to it.
	subdomain, orgErr := m.userRepo.GetUserFirstOrganization(r.Context(), userID)
	if orgErr != nil || subdomain == nil {
		// Graceful fallback: org lookup failed or returned nil unexpectedly.
		if orgErr != nil {
			logger.Warn("OAuth callback: org lookup failed, falling back to frontendURL",
				zap.String("user_id", userID.String()),
				zap.Error(orgErr),
			)
		}
		redirectURL := m.frontendURL
		if redirectURL == "" {
			redirectURL = "/"
		}
		logger.Info("OAuth callback: redirecting to fallback (no subdomain found)",
			zap.String("user_id", userID.String()),
			zap.String("redirect_url", redirectURL),
			zap.Bool("subdomain_nil", subdomain == nil),
		)
		http.Redirect(w, r, redirectURL, http.StatusTemporaryRedirect)
		return
	}

	// Build a tenant-subdomain URL: {scheme}://{subdomain}.{cookieDomainBase}:{port}/
	if tenantURL, ok := buildTenantRedirectURL(m.frontendURL, m.cookieDomain, *subdomain); ok {
		tenantURL = strings.TrimSuffix(tenantURL, "/") + destination
		logger.Info("OAuth callback: redirecting to tenant subdomain",
			zap.String("user_id", userID.String()),
			zap.String("subdomain", *subdomain),
			zap.String("redirect_url", tenantURL),
		)
		http.Redirect(w, r, tenantURL, http.StatusTemporaryRedirect)
		return
	}

	// cookieDomain is empty (localhost / IP case) — can't construct a subdomain
	// URL, so fall back to the plain frontend URL and let the frontend layout
	// handle the tenant redirect.
	redirectURL := m.frontendURL
	if redirectURL == "" {
		redirectURL = "/"
	}
	logger.Warn("OAuth callback: buildTenantRedirectURL returned false, falling back",
		zap.String("user_id", userID.String()),
		zap.String("subdomain", *subdomain),
		zap.String("cookie_domain", m.cookieDomain),
		zap.String("frontend_url", m.frontendURL),
		zap.String("redirect_url", redirectURL),
	)
	http.Redirect(w, r, redirectURL, http.StatusTemporaryRedirect)
}

// buildTenantRedirectURL constructs a tenant subdomain URL from the frontend
// base URL, the cookie domain, and the org subdomain.
//
// Example:
//
//	frontendURL  = "http://lvh.me:3001"
//	cookieDomain = ".lvh.me"
//	subdomain    = "acme"
//	→ "http://acme.lvh.me:3001/"
//
// Returns ("", false) when the cookie domain is empty (localhost/IP case where
// subdomain routing is unavailable) or when frontendURL cannot be parsed.
func buildTenantRedirectURL(frontendURL, cookieDomain, subdomain string) (string, bool) {
	if cookieDomain == "" {
		return "", false
	}

	parsed, err := url.Parse(frontendURL)
	if err != nil || parsed.Scheme == "" {
		return "", false
	}

	// Strip the leading dot from the cookie domain (e.g. ".lvh.me" → "lvh.me").
	baseDomain := strings.TrimPrefix(cookieDomain, ".")
	if baseDomain == "" {
		return "", false
	}

	host := subdomain + "." + baseDomain
	// Preserve the port if the original frontendURL had one.
	if port := parsed.Port(); port != "" {
		host = host + ":" + port
	}

	tenantURL := parsed.Scheme + "://" + host + "/"
	return tenantURL, true
}

func (m *Module) handleUpdateCurrentUser(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	var body struct {
		FirstName string `json:"first_name"`
		LastName  string `json:"last_name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	roles, _ := r.Context().Value(authmw.UserRolesKey).([]string)

	response, err := m.updateCurrentUserHandler.Handle(r.Context(), &updatecurrentuser.Request{
		UserID:    userID,
		FirstName: body.FirstName,
		LastName:  body.LastName,
		Roles:     roles,
	})
	if err != nil {
		if err.Error() == "user not found" {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
			return
		}
		logger.Error("Failed to update user profile", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update profile"})
		return
	}
	writeJSON(w, http.StatusOK, response)
}

func (m *Module) handleChangePassword(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	var body struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := m.changePasswordHandler.Handle(r.Context(), &changepassword.Request{
		UserID:          userID,
		CurrentPassword: body.CurrentPassword,
		NewPassword:     body.NewPassword,
	})
	if err != nil {
		if err.Error() == "password must be at least 8 characters" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		if err.Error() == "user not found" {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
			return
		}
		if err.Error() == "current password is incorrect" {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": err.Error()})
			return
		}
		logger.Error("Failed to change password", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update password"})
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleOnboarding(w http.ResponseWriter, r *http.Request) {
	if m.provisionOrgHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "onboarding not configured"})
		return
	}

	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	var body struct {
		OrgName   string `json:"org_name"`
		Subdomain string `json:"subdomain"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	req := provisionorganization.Request{
		UserID:    userID,
		OrgName:   body.OrgName,
		Subdomain: body.Subdomain,
	}

	if err := req.Validate(); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	resp, err := m.provisionOrgHandler.Handle(r.Context(), req)
	if err != nil {
		var userErr autherrors.UserError
		if errors.As(err, &userErr) && userErr.Code == autherrors.ErrAlreadyProvisioned.Code {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "already_provisioned"})
			return
		}
		logger.Error("Failed to provision organization", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to provision organization"})
		return
	}

	// Re-issue tokens so the JWT picks up the ADMIN role + permissions that
	// were just assigned by TrialProvisioner. Without this the old JWT (issued
	// during the OAuth callback) carries empty Roles/Permissions, and the
	// first request to any RequirePermission-protected route returns 403.
	userEmail, _ := r.Context().Value(authmw.UserEmailKey).(string)
	if newAccessToken, tokErr := m.tokenService.GenerateAccessToken(r.Context(), userID, userEmail); tokErr == nil {
		accessExpires := time.Now().Add(m.tokenService.GetTokenExpiration())
		cookies.SetAccessTokenCookie(w, r, newAccessToken, accessExpires, m.cookieDomain, m.cookieSecure)

		if newRefreshTokenStr, refreshErr := m.tokenService.GenerateRefreshToken(r.Context(), userID); refreshErr == nil {
			refreshExpiry := time.Now().Add(m.tokenService.GetRefreshTokenExpiration())
			newRefreshToken := entities.NewRefreshToken(userID, newRefreshTokenStr, refreshExpiry)
			if storeErr := m.refreshTokenRepo.Create(r.Context(), newRefreshToken); storeErr != nil {
				logger.Warn("Failed to store refresh token after onboarding (non-fatal)", zap.Error(storeErr))
			}
			cookies.SetRefreshTokenCookie(w, r, newRefreshTokenStr, refreshExpiry, m.cookieDomain, m.cookieSecure)
		} else {
			logger.Warn("Failed to regenerate refresh token after onboarding (non-fatal)", zap.Error(refreshErr))
		}
	} else {
		logger.Warn("Failed to regenerate access token after onboarding (non-fatal)", zap.Error(tokErr))
	}

	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleSaveOnboardingProfile(w http.ResponseWriter, r *http.Request) {
	if m.saveOnboardingProfileHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "onboarding profile not configured"})
		return
	}

	userIDStr, ok := r.Context().Value(authmw.UserIDKey).(string)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	var body struct {
		CompanySize          string   `json:"company_size"`
		BusinessType         string   `json:"business_type"`
		CompetitorChallenges []string `json:"competitor_challenges"`
		WebsiteURL           string   `json:"website_url"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	req := saveonboardingprofile.Request{
		UserID:               userID,
		CompanySize:          body.CompanySize,
		BusinessType:         body.BusinessType,
		CompetitorChallenges: body.CompetitorChallenges,
		WebsiteURL:           body.WebsiteURL,
	}

	resp, err := m.saveOnboardingProfileHandler.Handle(r.Context(), req)
	if err != nil {
		logger.Error("Failed to save onboarding profile", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to save onboarding profile"})
		return
	}

	writeJSON(w, http.StatusOK, resp)
}

// requireSuperAdmin is a Chi middleware that allows only requests whose JWT
// carries the SUPER_ADMIN role. It mirrors the same pattern used in the
// billing module (shared/contextkeys.UserRolesKey).
func (m *Module) requireSuperAdmin() func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			roles, _ := r.Context().Value(contextkeys.UserRolesKey).([]string)
			for _, role := range roles {
				if role == "SUPER_ADMIN" {
					next.ServeHTTP(w, r)
					return
				}
			}
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "super admin required"})
		})
	}
}

// handleListUsers handles GET /api/v1/auth/admin/users
func (m *Module) handleListUsers(w http.ResponseWriter, r *http.Request) {
	if m.listUsersHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}

	q := r.URL.Query()
	search := q.Get("search")

	page := 1
	if v := q.Get("page"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			page = n
		}
	}

	pageSize := 5
	if v := q.Get("pageSize"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			pageSize = n
		}
	}

	resp, err := m.listUsersHandler.Handle(r.Context(), listusers.Request{
		Search:   search,
		Page:     page,
		PageSize: pageSize,
		OrgID:    q.Get("orgId"),
		Status:   q.Get("status"),
	})
	if err != nil {
		logger.Error("Failed to list admin users", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list users"})
		return
	}

	writeJSON(w, http.StatusOK, resp)
}

// handlePromoteSuperAdmin handles POST /api/v1/auth/admin/users/{id}/promote
func (m *Module) handlePromoteSuperAdmin(w http.ResponseWriter, r *http.Request) {
	if m.promoteSuperAdminHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}

	idStr := chi.URLParam(r, "id")
	targetID, err := uuid.Parse(idStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}

	resp, err := m.promoteSuperAdminHandler.Handle(r.Context(), targetID)
	if err != nil {
		if errors.Is(err, promotesuperadmin.ErrUserNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "user not found"})
			return
		}
		if errors.Is(err, promotesuperadmin.ErrAlreadySuperAdmin) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "user is already a super admin"})
			return
		}
		logger.Error("Failed to promote user to super admin", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to promote user"})
		return
	}

	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleGetUserDetail(w http.ResponseWriter, r *http.Request) {
	if m.getUserDetailHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}
	resp, err := m.getUserDetailHandler.Handle(r.Context(), id)
	if err != nil {
		if errors.Is(err, getuserdetail.ErrUserNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "user not found"})
			return
		}
		logger.Error("Failed to get user detail", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to get user"})
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (m *Module) handleSetUserStatus(w http.ResponseWriter, r *http.Request) {
	if m.setUserStatusHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}
	var body struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	actorIDStr, _ := r.Context().Value(authmw.UserIDKey).(string)
	actorID, _ := uuid.Parse(actorIDStr)
	err = m.setUserStatusHandler.Handle(r.Context(), setuserstatus.Request{TargetID: id, ActorID: actorID, Status: body.Status})
	switch {
	case errors.Is(err, setuserstatus.ErrInvalidStatus):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid status"})
	case errors.Is(err, setuserstatus.ErrCannotSuspendSelf):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "cannot suspend yourself"})
	case err != nil:
		logger.Error("Failed to set user status", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to set status"})
	default:
		writeJSON(w, http.StatusOK, map[string]string{"status": body.Status})
	}
}

func (m *Module) handleSetMembershipRole(w http.ResponseWriter, r *http.Request) {
	if m.setMembershipRoleHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}
	userID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}
	orgID, err := uuid.Parse(chi.URLParam(r, "orgId"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid org id"})
		return
	}
	var body struct {
		Role string `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}
	err = m.setMembershipRoleHandler.Handle(r.Context(), setmembershiprole.Request{UserID: userID, OrgID: orgID, Role: body.Role})
	switch {
	case errors.Is(err, setmembershiprole.ErrInvalidRole):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid role"})
	case errors.Is(err, setmembershiprole.ErrCannotModifyOwner):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "cannot modify the organization owner"})
	case err != nil:
		logger.Error("Failed to set membership role", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to set role"})
	default:
		writeJSON(w, http.StatusOK, map[string]string{"role": body.Role})
	}
}

func (m *Module) handleRemoveMembership(w http.ResponseWriter, r *http.Request) {
	if m.removeMembershipHandler == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service unavailable"})
		return
	}
	userID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid user id"})
		return
	}
	orgID, err := uuid.Parse(chi.URLParam(r, "orgId"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid org id"})
		return
	}
	err = m.removeMembershipHandler.Handle(r.Context(), removemembership.Request{UserID: userID, OrgID: orgID})
	switch {
	case errors.Is(err, removemembership.ErrCannotRemoveOwner):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "cannot remove the organization owner"})
	case err != nil:
		logger.Error("Failed to remove membership", zap.Error(err))
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to remove membership"})
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

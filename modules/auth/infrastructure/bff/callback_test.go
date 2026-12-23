package bff

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/jcsoftdev/pulzifi-back/modules/auth/application/logout"
	authrepomocks "github.com/jcsoftdev/pulzifi-back/modules/auth/domain/repositories/mocks"
	"github.com/jcsoftdev/pulzifi-back/modules/auth/infrastructure/cookies"
	"github.com/jcsoftdev/pulzifi-back/shared/noncestore"
	"go.uber.org/zap"
)

func TestHandleLogoutGet_RedirectsOnlyWithinTheApp(t *testing.T) {
	h := NewHandler(HandlerDeps{
		LogoutHandler: logout.NewHandler(&authrepomocks.MockRefreshTokenRepository{}),
		Logger:        zap.NewNop(),
	})

	for _, redirectTo := range []string{"/login", "", "https://evil.com"} {
		query := url.Values{"redirectTo": {redirectTo}}
		rec := httptest.NewRecorder()

		h.handleLogoutGet(rec, httptest.NewRequest(http.MethodGet, "/logout?"+query.Encode(), nil))

		if got := rec.Header().Get("Location"); got != "/login" {
			t.Errorf("redirectTo=%q: Location = %q, want /login", redirectTo, got)
		}
	}
}

func TestHandleCallback_RedirectsOnlyWithinTheApp(t *testing.T) {
	h := NewHandler(HandlerDeps{NonceStore: noncestore.New(), Logger: zap.NewNop()})

	tests := map[string]string{
		"/workspaces/w/pages/p/changes?checkId=c": "/workspaces/w/pages/p/changes?checkId=c",
		"https://evil.com":                        "/",
		"//evil.com":                              "/",
	}
	for redirectTo, want := range tests {
		query := url.Values{"nonce": {"already-used"}, "redirectTo": {redirectTo}}
		req := httptest.NewRequest(http.MethodGet, "/callback?"+query.Encode(), nil)
		req.AddCookie(&http.Cookie{Name: cookies.RefreshTokenCookie, Value: "session"})
		rec := httptest.NewRecorder()

		h.handleCallback(rec, req)

		if got := rec.Header().Get("Location"); got != want {
			t.Errorf("redirectTo=%q: Location = %q, want %q", redirectTo, got, want)
		}
	}
}

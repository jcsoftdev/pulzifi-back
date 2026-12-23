package http

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestOAuthDestination_SurvivesTheProviderRoundTrip(t *testing.T) {
	m := &Module{cookieDomain: ".pulzifi.com"}

	tests := map[string]string{
		"/workspaces/w/pages/p/changes?checkId=c": "/workspaces/w/pages/p/changes?checkId=c",
		"//evil.com": "/",
		"":           "/",
	}
	for redirectTo, want := range tests {
		started := httptest.NewRecorder()
		m.rememberOAuthDestination(started, redirectTo)

		callback := httptest.NewRequest(http.MethodGet, "/callback", nil)
		for _, c := range started.Result().Cookies() {
			callback.AddCookie(c)
		}
		if got := m.takeOAuthDestination(httptest.NewRecorder(), callback); got != want {
			t.Errorf("redirectTo=%q: destination = %q, want %q", redirectTo, got, want)
		}
	}

	forged := httptest.NewRequest(http.MethodGet, "/callback", nil)
	forged.AddCookie(&http.Cookie{Name: oauthDestinationCookie, Value: "%2F%2Fevil.com"})
	if got := m.takeOAuthDestination(httptest.NewRecorder(), forged); got != "/" {
		t.Errorf("forged cookie: destination = %q, want /", got)
	}
}

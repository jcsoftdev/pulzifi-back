package redirects

import "testing"

func TestLocalPathOr(t *testing.T) {
	const fallback = "/"
	tests := map[string]string{
		"/workspaces/1/pages/2/changes?checkId=3": "/workspaces/1/pages/2/changes?checkId=3",
		"":                     fallback,
		"workspaces":           fallback,
		"https://evil.com":     fallback,
		"//evil.com":           fallback,
		"/\\evil.com":          fallback,
		"/\t/evil.com":         fallback,
		"/\r\nSet-Cookie: a=b": fallback,
		"javascript:alert(1)":  fallback,
		"/api/auth/logout?redirectTo=https://evil.com": fallback,
		"/x/%2e%2e/api/auth/logout":                    fallback,
		"/apiary":                                      "/apiary",
	}
	for raw, want := range tests {
		if got := LocalPathOr(raw, fallback); got != want {
			t.Errorf("LocalPathOr(%q) = %q, want %q", raw, got, want)
		}
	}
}

package redirects

import (
	"net/url"
	"path"
	"strings"
	"unicode"
)

func LocalPathOr(raw, fallback string) string {
	if isLocalPath(raw) {
		return raw
	}
	return fallback
}

func isLocalPath(raw string) bool {
	if !strings.HasPrefix(raw, "/") || strings.HasPrefix(raw, "//") {
		return false
	}
	if strings.Contains(raw, "\\") || strings.ContainsFunc(raw, unicode.IsControl) {
		return false
	}
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "" && u.Host == "" && !isAPIEndpoint(u.Path)
}

func isAPIEndpoint(decodedPath string) bool {
	return strings.HasPrefix(path.Clean(decodedPath)+"/", "/api/")
}

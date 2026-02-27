package api

import (
	"net/http"
	"strings"
)

// internalAuth returns a chi-compatible middleware that validates the
// Authorization: Bearer <token> header against the configured internal token.
func internalAuth(token string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			auth := r.Header.Get("Authorization")
			if auth == "" {
				respondError(w, http.StatusUnauthorized, "missing authorization header")
				return
			}

			parts := strings.SplitN(auth, " ", 2)
			if len(parts) != 2 || !strings.EqualFold(parts[0], "bearer") || parts[1] != token {
				respondError(w, http.StatusUnauthorized, "invalid authorization token")
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

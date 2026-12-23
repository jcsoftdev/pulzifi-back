package twilioprovider

import (
	"strings"
	"testing"
	"unicode/utf8"

	"github.com/jcsoftdev/pulzifi-back/modules/integration/domain/entities"
)

func TestSMSText(t *testing.T) {
	changes := []entities.Change{{Before: "$29", After: "$39"}}
	tests := []struct {
		name    string
		payload entities.NotificationPayload
		want    string
	}{
		{"plain alert", entities.NotificationPayload{Title: "Quota", Body: "90% used"}, "Quota: 90% used"},
		{
			"itemized change stays short and links to the check",
			entities.NotificationPayload{Title: "Change on Home", Body: "long list", Changes: changes, ChangeCount: 4, DashboardURL: "https://a.pulzifi.com/c"},
			"Change on Home: changes found: 4. https://a.pulzifi.com/c",
		},
		{
			"summary wins over the count",
			entities.NotificationPayload{Title: "Change on Home", DiffSummary: "Price rose.", Changes: changes, ChangeCount: 1, PageURL: "https://example.com"},
			"Change on Home: Price rose. https://example.com",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := smsText(&tt.payload); got != tt.want {
				t.Errorf("smsText() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestTruncate_KeepsValidUTF8(t *testing.T) {
	if got := truncate(strings.Repeat("価", 10), 10); !utf8.ValidString(got) {
		t.Errorf("truncate() = %q, want valid UTF-8", got)
	}
}

package slackprovider

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/jcsoftdev/pulzifi-back/modules/integration/domain/entities"
)

func TestBuildBlocks_MonitoredPageTextCannotMentionChannel(t *testing.T) {
	blocks := buildBlocks(&entities.NotificationPayload{Body: "Added: <!channel>"})

	section := blocks[1]["text"].(map[string]any)
	if text := section["text"].(string); strings.Contains(text, "<!channel>") {
		raw, _ := json.Marshal(blocks)
		t.Errorf("control sequence reached Slack unescaped: %s", raw)
	}
}

package services

import (
	"encoding/json"
	"fmt"
	"strings"

	"github.com/jcsoftdev/pulzifi-back/modules/integration/domain/entities"
)

const (
	maxDescribedChanges = 3
	changeTypeVisual    = "visual"
)

func parseChanges(raw map[string]any) (changes []entities.Change, total int) {
	data, err := json.Marshal(raw["changes"])
	if err != nil {
		return nil, 0
	}
	if err := json.Unmarshal(data, &changes); err != nil {
		return nil, 0
	}
	count, _ := raw["change_count"].(float64)
	return changes, max(int(count), len(changes))
}

func describeDetectedChange(p *entities.NotificationPayload) string {
	switch {
	case p.DiffSummary != "" && len(p.Changes) > 0:
		return p.DiffSummary + "; " + describeChanges(p.Changes, p.ChangeCount)
	case p.DiffSummary != "":
		return p.DiffSummary
	case len(p.Changes) > 0:
		return describeChanges(p.Changes, p.ChangeCount)
	case p.ChangeType == changeTypeVisual:
		return "The page looks different from the previous check, but no text changes were found."
	default:
		return fmt.Sprintf("A change was detected on %s", p.PageURL)
	}
}

func describeChanges(changes []entities.Change, total int) string {
	described := changes[:min(len(changes), maxDescribedChanges)]
	parts := make([]string, 0, len(described)+1)
	for _, c := range described {
		parts = append(parts, describeChange(c))
	}
	if rest := total - len(described); rest > 0 {
		parts = append(parts, fmt.Sprintf("and %d more", rest))
	}
	return strings.Join(parts, "; ")
}

func describeChange(c entities.Change) string {
	switch c.Kind() {
	case entities.ChangeAdded:
		return fmt.Sprintf("Added: “%s”", c.After)
	case entities.ChangeRemoved:
		return fmt.Sprintf("Removed: “%s”", c.Before)
	default:
		return fmt.Sprintf("“%s” → “%s”", c.Before, c.After)
	}
}

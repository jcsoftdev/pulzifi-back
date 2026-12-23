package application

import (
	"strings"

	sharedHTML "github.com/jcsoftdev/pulzifi-back/shared/html"
)

const (
	maxAlertHighlights = 5
	changeTypeContent  = "content"
	changeTypeVisual   = "visual"
)

type changeDetails struct {
	aiSummary         string
	highlights        []sharedHTML.ChangeHighlight
	screenshotsDiffer bool
}

func newChangeDetails(aiSummary string, diff *sharedHTML.ContentDiff, diffImage []byte) changeDetails {
	return changeDetails{
		aiSummary:         aiSummary,
		highlights:        sharedHTML.HighlightChanges(diff),
		screenshotsDiffer: len(diffImage) > 0,
	}
}

func (d changeDetails) labeledWithSection(name string) changeDetails {
	for i := range d.highlights {
		d.highlights[i].Section = name
	}
	return d
}

func (d changeDetails) topHighlights() []sharedHTML.ChangeHighlight {
	return d.highlights[:min(len(d.highlights), maxAlertHighlights)]
}

func (d changeDetails) changeType(detected string) string {
	if d.screenshotsDiffer && len(d.highlights) == 0 {
		return changeTypeVisual
	}
	if detected == "" {
		return changeTypeContent
	}
	return detected
}

func mergeChangeDetails(sections []changeDetails) changeDetails {
	var merged changeDetails
	var summaries []string
	for _, d := range sections {
		if d.aiSummary != "" {
			summaries = append(summaries, d.aiSummary)
		}
		merged.highlights = append(merged.highlights, d.highlights...)
		merged.screenshotsDiffer = merged.screenshotsDiffer || d.screenshotsDiffer
	}
	merged.aiSummary = strings.Join(summaries, "; ")
	return merged
}

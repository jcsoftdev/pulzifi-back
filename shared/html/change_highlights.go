package html

import (
	"net/url"
	"path"
	"strings"
)

type ChangeHighlight struct {
	Op      DiffOp `json:"op"`
	Section string `json:"section,omitempty"`
	Before  string `json:"before,omitempty"`
	After   string `json:"after,omitempty"`
}

const (
	maxHighlightRunes     = 160
	highlightContextRunes = 40
	ellipsis              = "…"
)

func HighlightChanges(diff *ContentDiff) []ChangeHighlight {
	if diff == nil {
		return nil
	}

	var highlights []ChangeHighlight
	alreadyListed := make(map[ChangeHighlight]bool)
	for _, d := range diff.Diffs {
		h, visibleToReader := highlightBlock(d)
		if !visibleToReader || alreadyListed[h] {
			continue
		}
		alreadyListed[h] = true
		highlights = append(highlights, h)
	}
	return highlights
}

func highlightBlock(d BlockDiff) (ChangeHighlight, bool) {
	current := describeBlock(d.Block)

	switch d.Op {
	case DiffAdded:
		return ChangeHighlight{Op: d.Op, After: clipHighlight(current)}, current != ""
	case DiffRemoved:
		return ChangeHighlight{Op: d.Op, Before: clipHighlight(current)}, current != ""
	case DiffChanged:
		if d.OldBlock == nil {
			return ChangeHighlight{}, false
		}
		previous := describeBlock(*d.OldBlock)
		if previous == current && d.OldBlock.Href != d.Block.Href {
			previous += " (" + d.OldBlock.Href + ")"
			current += " (" + d.Block.Href + ")"
		}
		before, after := excerptAroundDifference(previous, current)
		return ChangeHighlight{Op: d.Op, Before: before, After: after}, previous != current
	default:
		return ChangeHighlight{}, false
	}
}

func describeBlock(b ContentBlock) string {
	if b.Type == BlockImage {
		return describeImage(b)
	}
	if b.Text != "" {
		return b.Text
	}
	return b.Href
}

func describeImage(b ContentBlock) string {
	if b.Alt != "" {
		return "Image: " + b.Alt
	}
	if name := imageFileName(b.Src); name != "" {
		return "Image: " + name
	}
	return "Image"
}

func imageFileName(src string) string {
	u, err := url.Parse(src)
	if err != nil || u.Scheme == "data" || u.Path == "" {
		return ""
	}
	return path.Base(u.Path)
}

func excerptAroundDifference(previous, current string) (before, after string) {
	p, c := []rune(previous), []rune(current)
	if len(p) <= maxHighlightRunes && len(c) <= maxHighlightRunes {
		return previous, current
	}

	shared := commonPrefixLen(p, c)
	start := shared - highlightContextRunes
	if start <= 0 {
		return clipHighlight(previous), clipHighlight(current)
	}
	start = nextWordStart(p, start, shared)
	return ellipsis + clipHighlight(string(p[start:])), ellipsis + clipHighlight(string(c[start:]))
}

func commonPrefixLen(a, b []rune) int {
	n := 0
	for n < len(a) && n < len(b) && a[n] == b[n] {
		n++
	}
	return n
}

func nextWordStart(text []rune, from, limit int) int {
	for i := from; i < limit; i++ {
		if text[i] == ' ' {
			return i + 1
		}
	}
	return from
}

func clipHighlight(s string) string {
	r := []rune(s)
	if len(r) <= maxHighlightRunes {
		return s
	}
	return strings.TrimSpace(string(r[:maxHighlightRunes])) + ellipsis
}

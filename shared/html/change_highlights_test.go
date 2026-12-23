package html

import (
	"reflect"
	"strings"
	"testing"
)

func TestHighlightChanges(t *testing.T) {
	changed := func(from, to ContentBlock) BlockDiff {
		return BlockDiff{Op: DiffChanged, OldBlock: &from, Block: to}
	}

	tests := []struct {
		name  string
		diffs []BlockDiff
		want  []ChangeHighlight
	}{
		{
			name: "changed, added and removed text",
			diffs: []BlockDiff{
				changed(ContentBlock{Type: BlockParagraph, Text: "$29"}, ContentBlock{Type: BlockParagraph, Text: "$39"}),
				{Op: DiffAdded, Block: ContentBlock{Type: BlockHeading, Text: "New plan"}},
				{Op: DiffRemoved, Block: ContentBlock{Type: BlockListItem, Text: "Free trial"}},
			},
			want: []ChangeHighlight{
				{Op: DiffChanged, Before: "$29", After: "$39"},
				{Op: DiffAdded, After: "New plan"},
				{Op: DiffRemoved, Before: "Free trial"},
			},
		},
		{
			name: "link with a new destination shows both destinations",
			diffs: []BlockDiff{
				changed(ContentBlock{Type: BlockLink, Text: "Buy", Href: "/a"}, ContentBlock{Type: BlockLink, Text: "Buy", Href: "/b"}),
			},
			want: []ChangeHighlight{{Op: DiffChanged, Before: "Buy (/a)", After: "Buy (/b)"}},
		},
		{
			name: "image re-served with another cache key is not reported",
			diffs: []BlockDiff{
				changed(ContentBlock{Type: BlockImage, Src: "/hero.png?v=1"}, ContentBlock{Type: BlockImage, Src: "/hero.png?v=2"}),
			},
		},
		{
			name: "repeated blocks are reported once",
			diffs: []BlockDiff{
				{Op: DiffAdded, Block: ContentBlock{Type: BlockLink, Text: "Careers", Href: "/careers"}},
				{Op: DiffAdded, Block: ContentBlock{Type: BlockLink, Text: "Careers", Href: "/careers"}},
			},
			want: []ChangeHighlight{{Op: DiffAdded, After: "Careers"}},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := HighlightChanges(&ContentDiff{Diffs: tt.diffs})
			if !reflect.DeepEqual(got, tt.want) {
				t.Errorf("HighlightChanges() = %+v, want %+v", got, tt.want)
			}
		})
	}

	if got := HighlightChanges(nil); got != nil {
		t.Errorf("HighlightChanges(nil) = %+v, want nil", got)
	}
}

func TestHighlightChanges_LongTextKeepsTheDifferenceVisible(t *testing.T) {
	shared := strings.Repeat("compañía líder ", 40)
	prev := ContentBlock{Type: BlockParagraph, Text: shared + "desde 2010"}
	curr := ContentBlock{Type: BlockParagraph, Text: shared + "desde 2026"}

	got := HighlightChanges(DiffContentBlocks([]ContentBlock{prev}, []ContentBlock{curr}))
	if len(got) != 1 {
		t.Fatalf("got %d highlights, want 1", len(got))
	}
	if !strings.HasSuffix(got[0].Before, "2010") || !strings.HasSuffix(got[0].After, "2026") {
		t.Errorf("difference was clipped away: before=%q after=%q", got[0].Before, got[0].After)
	}
	longest := maxHighlightRunes + 2*len([]rune(ellipsis))
	if n := len([]rune(got[0].Before)); n > longest {
		t.Errorf("before has %d runes, want at most %d", n, longest)
	}
}

package application_test

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"

	snapp "github.com/jcsoftdev/pulzifi-back/modules/snapshot/application"
	snapEntities "github.com/jcsoftdev/pulzifi-back/modules/snapshot/domain/entities"
	snapServices "github.com/jcsoftdev/pulzifi-back/modules/snapshot/domain/services"
	"github.com/jcsoftdev/pulzifi-back/modules/snapshot/domain/services/mocks"
	"github.com/jcsoftdev/pulzifi-back/shared/eventbus"
	sharedHTML "github.com/jcsoftdev/pulzifi-back/shared/html"
)

type capturingBus struct{ published chan []byte }

func (b *capturingBus) Publish(_, _ string, payload []byte) error {
	b.published <- payload
	return nil
}
func (b *capturingBus) Subscribe(string, eventbus.EventHandler) error { return nil }
func (b *capturingBus) Close()                                        {}

type sectionsReader struct {
	fakeMonitoringReader
	section *snapEntities.MonitoredSection
}

func (r sectionsReader) GetConfigByPageID(context.Context, string, uuid.UUID) (*snapEntities.MonitoringConfig, error) {
	return &snapEntities.MonitoringConfig{SelectorType: "sections"}, nil
}

func (r sectionsReader) ListSectionsByPageID(context.Context, string, uuid.UUID) ([]*snapEntities.MonitoredSection, error) {
	return []*snapEntities.MonitoredSection{r.section}, nil
}

type sectionsCheckRepo struct{ *fakeCheckRepo }

func (r sectionsCheckRepo) GetByID(ctx context.Context, id uuid.UUID) (*snapEntities.Check, error) {
	stored, err := r.fakeCheckRepo.GetByID(ctx, id)
	if stored == nil {
		return nil, err
	}
	detached := *stored
	return &detached, err
}

func (r sectionsCheckRepo) GetPreviousSuccessfulBySection(context.Context, uuid.UUID, *uuid.UUID, uuid.UUID) (*snapEntities.Check, error) {
	return r.prev, nil
}

func TestChangeDetectedEvent_SaysWhatChanged(t *testing.T) {
	const (
		prevHTML = "<html><body><p>Price is 100 dollars</p></body></html>"
		newHTML  = "<html><body><p>Price is 200 dollars</p><p>New plan</p></body></html>"
		prevURL  = "prev.html"
	)
	screenshot := base64.StdEncoding.EncodeToString([]byte("screenshot"))
	section := &snapEntities.MonitoredSection{ID: uuid.New(), Name: "Plans"}

	tests := []struct {
		name        string
		reader      snapServices.MonitoringReader
		extracted   *snapServices.ExtractorResult
		wantSection string
	}{
		{
			name:      "full page",
			reader:    fakeMonitoringReader{},
			extracted: &snapServices.ExtractorResult{HTML: newHTML, ScreenshotBase64: screenshot},
		},
		{
			name:   "monitored sections",
			reader: sectionsReader{section: section},
			extracted: &snapServices.ExtractorResult{Sections: []snapServices.SectionExtractResult{
				{ID: section.ID.String(), HTML: newHTML, ScreenshotBase64: screenshot, SelectorMatched: true},
			}},
			wantSection: "Plans",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			storage := newFakeObjectStorage()
			storage.seed(prevURL, []byte(prevHTML))

			check := &snapEntities.Check{ID: uuid.New(), PageID: uuid.New(), Status: "pending", CheckedAt: time.Now()}
			repo := sectionsCheckRepo{newFakeCheckRepo()}
			repo.put(check)
			repo.prev = &snapEntities.Check{
				ID:               uuid.New(),
				Status:           "success",
				HTMLSnapshotURL:  prevURL,
				ContentBlockHash: sharedHTML.HashContentBlocks(sharedHTML.ExtractContentBlocks(prevHTML)),
			}

			bus := &capturingBus{published: make(chan []byte, 1)}
			worker := snapp.NewSnapshotWorker(snapp.SnapshotWorkerDeps{
				ObjectStorage:    storage,
				ExtractorClient:  &mocks.MockExtractorClient{ExtractResult: tt.extracted},
				MonitoringReader: tt.reader,
				CheckRepoFactory: func(string) snapServices.CheckRepository { return repo },
				AlertCreator:     &mocks.MockAlertCreator{},
			})
			worker.SetMessageBus(bus)

			if err := worker.ExecuteCheck(context.Background(), check.ID, "https://example.com", "tenant"); err != nil {
				t.Fatalf("ExecuteCheck returned error: %v", err)
			}

			var ev eventbus.DomainEvent
			select {
			case raw := <-bus.published:
				if err := json.Unmarshal(raw, &ev); err != nil {
					t.Fatalf("decode event: %v", err)
				}
			case <-time.After(2 * time.Second):
				t.Fatal("timed out waiting for change.detected")
			}

			var data struct {
				CheckID     string                       `json:"check_id"`
				ChangeType  string                       `json:"change_type"`
				ChangeCount int                          `json:"change_count"`
				Changes     []sharedHTML.ChangeHighlight `json:"changes"`
			}
			if err := json.Unmarshal(ev.Data, &data); err != nil {
				t.Fatalf("decode event data: %v", err)
			}
			want := []sharedHTML.ChangeHighlight{
				{Op: sharedHTML.DiffChanged, Section: tt.wantSection, Before: "Price is 100 dollars", After: "Price is 200 dollars"},
				{Op: sharedHTML.DiffAdded, Section: tt.wantSection, After: "New plan"},
			}
			if !reflect.DeepEqual(data.Changes, want) {
				t.Errorf("changes = %+v, want %+v", data.Changes, want)
			}
			if data.ChangeCount != len(want) || data.ChangeType != "content" || data.CheckID != check.ID.String() {
				t.Errorf("unexpected event data: %+v", data)
			}
		})
	}
}

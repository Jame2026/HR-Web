import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const header = read('src/features/notifications-announcements/announcements/components/AnnouncementHeader.tsx');
const filters = read('src/features/notifications-announcements/announcements/components/FilterBar.tsx');
const table = read('src/features/notifications-announcements/announcements/components/AnnouncementTableView.tsx');
const page = read('src/features/notifications-announcements/announcements/page.tsx');
const filterState = read('src/features/notifications-announcements/announcements/hooks/useAnnouncementFilters.ts');

test('announcement header follows the clean reference hierarchy', () => {
  assert.match(header, /Company Announcements/);
  assert.match(header, /Manage your announcements in one place\./);
  assert.match(header, /New Announcement/);
  assert.match(header, /bg-violet-600/);
  assert.match(header, /ri-add-line/);
  assert.doesNotMatch(header, /MetricCards|Corporate Communications|Published<\/span>/);
});

test('search and collapsible filters retain all announcement controls', () => {
  assert.match(filters, /placeholder=\{\$ui\("Search announcements\.\.\."\)\}/);
  assert.match(filters, /aria-expanded=\{filtersOpen\}/);
  assert.match(filters, /AnnouncementExportMenu/);
  for (const control of ['setMainTab', 'setFilterCat', 'setFilterPriority', 'setFilterAudience', 'setViewMode']) {
    assert.match(filters, new RegExp(control));
  }
});

test('table view is the default and uses real announcement fields', () => {
  assert.match(filterState, /useState<ViewMode>\("table"\)/);
  for (const column of ['Announcement', 'Audience', 'Published', 'Category', 'Priority', 'Actions']) {
    assert.match(table, new RegExp(`\\$ui\\("${column}"\\)`));
  }
  assert.match(table, /formatPublishedDate/);
  assert.match(table, /DropdownMenu/);
  assert.match(table, /ri-more-fill/);
  assert.doesNotMatch(table, /Attachments|Start Date|End Date/);
});

test('existing announcement workflows remain connected', () => {
  assert.match(page, /<AnnouncementComposerModal/);
  assert.match(page, /<AnnouncementDrawer/);
  assert.match(page, /<MobileAnnouncementsView/);
  assert.match(page, /onOpenEditModal=\{openEditModal\}/);
  assert.match(page, /onDeleteAnnouncement=\{mutations\.deleteAnnouncement\}/);
  assert.doesNotMatch(page, /<MetricCards/);
  assert.match(page, /overflow-hidden rounded-lg border border-border\/70 bg-card/);
});

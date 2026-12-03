import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { getEventPoster, getEventPosterUrl } from "./event-poster.ts";

const sourceUrl = "https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=abc&thumb=Y";

function createFixture(t: test.TestContext, manifest: unknown) {
  const publicDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "event-poster-"));
  t.after(() => fs.rmSync(publicDirectory, { recursive: true, force: true }));
  const directory = path.join(publicDirectory, "event-posters");
  fs.mkdirSync(directory);
  fs.writeFileSync(path.join(directory, "manifest.json"), JSON.stringify(manifest));
  fs.writeFileSync(path.join(directory, "seoul-event-1-0123456789.jpg"), "jpeg bytes");
  return publicDirectory;
}

const stored = { sourceUrl, file: "seoul-event-1-0123456789.jpg", width: 540, height: 758 };

test("a stored poster is served from this site with its size", (t) => {
  const publicDirectory = createFixture(t, { "seoul-event-1": stored });

  assert.deepEqual(getEventPoster({ id: "seoul-event-1", imageUrl: sourceUrl }, publicDirectory), {
    ...stored,
    path: "/event-posters/seoul-event-1-0123456789.jpg",
  });
  assert.equal(
    getEventPosterUrl({ id: "seoul-event-1", imageUrl: sourceUrl }, publicDirectory),
    "https://seoulcities.net/event-posters/seoul-event-1-0123456789.jpg",
  );
  assert.equal(getEventPosterUrl({ id: "seoul-event-9", imageUrl: sourceUrl }, publicDirectory), null);
});

test("no poster when the event's image changed, the file is gone, or the manifest is missing or invalid", (t) => {
  const publicDirectory = createFixture(t, {
    "seoul-event-1": stored,
    "seoul-event-2": { ...stored, file: "seoul-event-2-0123456789.jpg" },
    "seoul-event-3": { ...stored, file: "../outside.jpg" },
  });

  assert.equal(getEventPoster({ id: "seoul-event-1", imageUrl: `${sourceUrl}&v=2` }, publicDirectory), null);
  assert.equal(getEventPoster({ id: "seoul-event-2", imageUrl: sourceUrl }, publicDirectory), null);
  assert.equal(getEventPoster({ id: "seoul-event-3", imageUrl: sourceUrl }, publicDirectory), null);
  assert.equal(getEventPoster({ id: "seoul-event-9", imageUrl: sourceUrl }, publicDirectory), null);
  assert.equal(getEventPoster({ id: "seoul-event-1", imageUrl: sourceUrl }, path.join(publicDirectory, "missing")), null);

  fs.writeFileSync(path.join(publicDirectory, "event-posters", "manifest.json"), "{not json");
  assert.equal(getEventPoster({ id: "seoul-event-1", imageUrl: sourceUrl }, publicDirectory), null);
});

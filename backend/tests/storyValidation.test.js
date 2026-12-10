import test from "node:test";
import assert from "node:assert/strict";
import { MAX_STORY_FILE_BYTES, validateStoryUpload } from "../utils/storyValidation.js";

test("story validation accepts supported image and video MIME types", () => {
  for (const mimetype of ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"]) {
    assert.equal(validateStoryUpload({ mimetype, size: 1024 }), "");
  }
});

test("story validation rejects unsupported media and oversized uploads", () => {
  assert.match(validateStoryUpload({ mimetype: "image/gif", size: 1024 }), /support JPEG/);
  assert.match(validateStoryUpload({ mimetype: "image/jpeg", size: MAX_STORY_FILE_BYTES + 1 }), /50 MB/);
});

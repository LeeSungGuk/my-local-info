/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

// 브라우저와 네이버 로봇은 마크업과 별개로 /favicon.ico를 요청한다. public에 있어야 out/favicon.ico가 되어 200을 낸다.
const FAVICON_ICO = path.join(__dirname, "..", "public", "favicon.ico");
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readIcoImages(buffer) {
  assert.equal(buffer.readUInt16LE(0), 0, "reserved field");
  assert.equal(buffer.readUInt16LE(2), 1, "type 1 means icon");
  const count = buffer.readUInt16LE(4);
  return Array.from({ length: count }, (_, index) => {
    const entry = 6 + index * 16;
    const size = buffer.readUInt32LE(entry + 8);
    const offset = buffer.readUInt32LE(entry + 12);
    return {
      width: buffer.readUInt8(entry) || 256,
      height: buffer.readUInt8(entry + 1) || 256,
      data: buffer.subarray(offset, offset + size),
      size,
    };
  });
}

test("favicon.ico is a real icon with square images of 16px or more", () => {
  const buffer = fs.readFileSync(FAVICON_ICO);
  const images = readIcoImages(buffer);

  assert.ok(images.length > 0);
  for (const image of images) {
    assert.equal(image.data.length, image.size, "image data fits in the file");
    assert.equal(image.width, image.height);
    assert.ok(image.width >= 16);
    assert.deepEqual(image.data.subarray(0, 8), PNG_SIGNATURE);
    assert.equal(image.data.readUInt32BE(16), image.width, "PNG width matches the entry");
    assert.equal(image.data.readUInt32BE(20), image.height, "PNG height matches the entry");
  }
  assert.ok(images.some((image) => image.width === 16));
  assert.ok(images.some((image) => image.width === 32));
});

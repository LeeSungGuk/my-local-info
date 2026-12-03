import assert from "node:assert/strict";
import test from "node:test";
import { absolutePageUrl, SITE_URL } from "./site-config.ts";

test("site url uses the production domain", () => {
  assert.equal(SITE_URL, "https://seoulcities.net");
});

test("absolute page urls end with a slash to match trailingSlash routing", () => {
  assert.equal(absolutePageUrl("/"), "https://seoulcities.net/");
  assert.equal(absolutePageUrl("/blog"), "https://seoulcities.net/blog/");
  assert.equal(absolutePageUrl("/blog/some-post/"), "https://seoulcities.net/blog/some-post/");
});

import fs from "node:fs";
import path from "node:path";
import { SITE_URL } from "./site-config.ts";

// scripts/fetch-event-posters.js가 빌드 전에 포스터를 받아 이 폴더에 두고 목록 파일을 쓴다. 폴더는 git에 넣지 않는다.
export const EVENT_POSTER_DIRECTORY = "event-posters";
export const EVENT_POSTER_MANIFEST = "manifest.json";

export interface StoredEventPoster {
  sourceUrl: string;
  file: string;
  width: number;
  height: number;
}

export type EventPosterManifest = Record<string, StoredEventPoster>;

export interface EventPosterImage extends StoredEventPoster {
  path: string;
}

const POSTER_FILE = /^[A-Za-z0-9_-]+\.(?:jpg|png|webp|gif)$/;

function isStoredEventPoster(value: unknown): value is StoredEventPoster {
  const poster = value as StoredEventPoster;
  return (
    typeof poster?.sourceUrl === "string" &&
    typeof poster.file === "string" &&
    POSTER_FILE.test(poster.file) &&
    Number.isInteger(poster.width) &&
    Number.isInteger(poster.height)
  );
}

export function readEventPosterManifest(publicDirectory: string): EventPosterManifest {
  try {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(publicDirectory, EVENT_POSTER_DIRECTORY, EVENT_POSTER_MANIFEST), "utf8"),
    );
    return Object.fromEntries(Object.entries(parsed ?? {}).filter(([, poster]) => isStoredEventPoster(poster))) as EventPosterManifest;
  } catch {
    return {};
  }
}

// 받아 둔 포스터가 지금 행사 데이터의 원본 주소와 같고 파일이 실제로 있을 때만 쓴다.
export function getEventPoster(
  event: { id: string; imageUrl: string },
  publicDirectory = path.join(process.cwd(), "public"),
): EventPosterImage | null {
  const poster = readEventPosterManifest(publicDirectory)[event.id];

  if (!poster || poster.sourceUrl !== event.imageUrl) {
    return null;
  }

  const filePath = path.join(publicDirectory, EVENT_POSTER_DIRECTORY, poster.file);
  try {
    if (!fs.lstatSync(filePath).isFile()) {
      return null;
    }
  } catch {
    return null;
  }

  return { ...poster, path: `/${EVENT_POSTER_DIRECTORY}/${poster.file}` };
}

export function getEventPosterUrl(
  event: { id: string; imageUrl: string },
  publicDirectory = path.join(process.cwd(), "public"),
): string | null {
  const poster = getEventPoster(event, publicDirectory);
  return poster ? `${SITE_URL}${poster.path}` : null;
}

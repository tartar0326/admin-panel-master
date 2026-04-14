/**
 * 구버전 description_data( rendered_chunks, rendered_content 객체+chunks 등 )를
 * { language, content, rendered_content: { url, width, height, alt }[] } 형태로 정규화합니다.
 *
 * 실행: yarn normalize:description-data
 * 필요: DATABASE_URL (.env.local)
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

import postgres from "postgres";
import { extractRenderedChunksFromDescriptionData } from "../src/utils/description-rendered-chunks";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("❌ DATABASE_URL이 필요합니다.");
  process.exit(1);
}

function normalizeRow(
  data: Record<string, unknown>,
  languageColumn: string
): Record<string, unknown> | null {
  const chunks = extractRenderedChunksFromDescriptionData(data);
  const hasRenderedChunksKey = "rendered_chunks" in data && data.rendered_chunks !== undefined;
  const rc = data.rendered_content;
  const isArrayRc = Array.isArray(rc);
  const isLegacyObject =
    rc &&
    typeof rc === "object" &&
    !Array.isArray(rc) &&
    ("chunks" in (rc as object) || "url" in (rc as object));

  if (!hasRenderedChunksKey && !isLegacyObject && isArrayRc) {
    if (typeof data.language === "string" && data.language.length >= 2) {
      return null;
    }
    const langUpper = (languageColumn || "ko").trim().slice(0, 2).toUpperCase();
    return { ...data, language: langUpper };
  }

  const langFromJson = typeof data.language === "string" ? data.language : null;
  const langUpper = (langFromJson || languageColumn || "ko").trim().slice(0, 2).toUpperCase();

  let rendered_content: Array<{ url: string; width: number; height: number; alt: string }>;
  if (chunks.length > 0) {
    rendered_content = chunks.map((c, i) => {
      const idx = String(i + 1).padStart(3, "0");
      return {
        url: c.url,
        width: c.width,
        height: c.height,
        alt: `detail_${idx}`,
      };
    });
  } else {
    rendered_content = [];
  }

  const { rendered_chunks: _, ...withoutChunks } = data as Record<string, unknown> & {
    rendered_chunks?: unknown;
  };
  const { rendered_content: __, ...rest } = withoutChunks;

  return {
    ...rest,
    language: langUpper,
    ...(rendered_content.length > 0 ? { rendered_content } : {}),
  };
}

async function main() {
  const client = postgres(connectionString as string, { max: 1 });

  const list = await client`
    SELECT id, language, description_data
    FROM product_descriptions
    WHERE description_data IS NOT NULL
  `;

  let updated = 0;
  for (const row of list) {
    let data = row.description_data as Record<string, unknown> | string;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data) as Record<string, unknown>;
      } catch {
        continue;
      }
    }
    if (!data || typeof data !== "object") continue;

    const next = normalizeRow(data as Record<string, unknown>, String(row.language ?? "ko"));
    if (!next) continue;

    if (JSON.stringify(next) === JSON.stringify(data)) continue;

    const id = String(row.id);
    await client`
      UPDATE product_descriptions
      SET description_data = ${JSON.stringify(next)}::jsonb,
          updated_at = now()
      WHERE id = ${id}
    `;
    updated++;
    console.log(`OK ${id} (${row.language})`);
  }

  console.log(`\n완료: ${updated} / ${list.length} 행 갱신`);
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

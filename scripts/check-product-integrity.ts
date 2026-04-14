import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

import postgres from "postgres";

const INTEGRITY_SQL = `
select p.display_name, p.id as product_id, pv.id as variant_id, po.id as option_id, pov.id as value_id
from products p
         left join product_variants pv on pv.product_id = p.id
         left join product_variant_options pvo on pvo.variant_id = pv.id
         left join product_option_values pov on pov.id = pvo.value_id
         left join product_options po on po.id = pov.option_id and po.product_id = p.id
where pv.id is null
   or po.id is null
   or pov.id is null
`;

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });

  const rows = await sql.unsafe(INTEGRITY_SQL);
  const count = Array.isArray(rows) ? rows.length : 0;

  console.log(`[상품 정합성 검사] 이슈 건수: ${count}건`);
  if (count > 0) {
    console.log("");
    console.log("display_name | product_id | variant_id | option_id | value_id");
    console.log("-".repeat(70));
    const sample = rows.slice(0, 20);
    for (const r of sample) {
      const row = r as unknown as {
        display_name: string;
        product_id: string;
        variant_id: string | null;
        option_id: string | null;
        value_id: string | null;
      };
      console.log(
        [
          row.display_name ?? "",
          row.product_id ?? "",
          row.variant_id ?? "null",
          row.option_id ?? "null",
          row.value_id ?? "null",
        ].join(" | ")
      );
    }
    if (count > 20) {
      console.log(`... 외 ${count - 20}건`);
    }
  }

  await sql.end();
}

main();

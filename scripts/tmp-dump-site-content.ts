import { config } from "dotenv";
config({ path: ".env" });
config({ path: ".env.local", override: true });

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const rows = await prisma.siteContent.findMany({ orderBy: { key: "asc" } });
  for (const row of rows) {
    console.log("KEY:", row.key);
    console.log(row.value);
    console.log("---");
  }
  await prisma.$disconnect();
}
main();

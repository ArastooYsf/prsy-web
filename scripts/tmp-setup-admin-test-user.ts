import { config } from "dotenv";
config({ path: ".env" });
config({ path: ".env.local", override: true });

async function main() {
  const bcrypt = await import("bcryptjs");
  const { prisma } = await import("../src/lib/prisma");
  const email = "content-test-admin@test.local";
  const hash = await bcrypt.hash("AdminTest123!", 12);
  await prisma.user.upsert({
    where: { email },
    update: { password: hash, role: "ADMIN", emailVerified: new Date() },
    create: { email, password: hash, role: "ADMIN", name: "Content Test Admin", emailVerified: new Date() },
  });
  console.log("upserted admin:", email);
  await prisma.$disconnect();
}
main();

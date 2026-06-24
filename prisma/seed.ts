import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@fleet.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin123";

// São Paulo metropolitan area: a depot near Av. Paulista and a "restricted
// zone" polygon a few km north, both with plausible real-world coordinates.
const DEPOT_GEOFENCE = {
  name: "Depósito - Av. Paulista",
  geoJson: {
    type: "Polygon" as const,
    coordinates: [
      [
        [-46.6565, -23.5635],
        [-46.6515, -23.5635],
        [-46.6515, -23.5595],
        [-46.6565, -23.5595],
        [-46.6565, -23.5635],
      ],
    ],
  },
  alertOnEnter: true,
  alertOnExit: true,
};

const RESTRICTED_GEOFENCE = {
  name: "Zona Restrita - Centro Histórico",
  geoJson: {
    type: "Polygon" as const,
    coordinates: [
      [
        [-46.6350, -23.5470],
        [-46.6280, -23.5470],
        [-46.6280, -23.5420],
        [-46.6350, -23.5420],
        [-46.6350, -23.5470],
      ],
    ],
  },
  alertOnEnter: true,
  alertOnExit: true,
};

const VEHICLES = [
  { plate: "ABC1D23", model: "Fiat Strada", driverName: "Carlos Souza" },
  { plate: "DEF4G56", model: "VW Saveiro", driverName: "Mariana Lima" },
  { plate: "GHI7J89", model: "Renault Master", driverName: "João Pereira" },
  { plate: "JKL1M23", model: "Mercedes Sprinter", driverName: "Fernanda Alves" },
  { plate: "MNO4P56", model: "Hyundai HR", driverName: "Ricardo Santos" },
];

async function main() {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {},
    create: {
      name: "Administrador",
      email: ADMIN_EMAIL,
      passwordHash,
      role: "ADMIN",
    },
  });
  console.log(`[seed] admin user ready: ${ADMIN_EMAIL}`);

  for (const vehicle of VEHICLES) {
    await prisma.vehicle.upsert({
      where: { plate: vehicle.plate },
      update: {},
      create: { ...vehicle, status: "ACTIVE" },
    });
  }
  console.log(`[seed] ${VEHICLES.length} vehicles ready`);

  for (const geofence of [DEPOT_GEOFENCE, RESTRICTED_GEOFENCE]) {
    const existing = await prisma.geofence.findFirst({ where: { name: geofence.name } });
    if (!existing) {
      await prisma.geofence.create({ data: geofence });
    }
  }
  console.log("[seed] 2 geofences ready");
}

main()
  .catch((err) => {
    console.error("[seed] failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

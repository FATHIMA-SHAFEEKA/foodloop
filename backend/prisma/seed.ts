import {
  prisma,
  connectDatabase,
  disconnectDatabase,
} from "../src/database/prisma.js";

import { databaseConfig } from "../src/config/database.js";

const categories = [
  {
    name: "Cooked meals",
    slug: "cooked-meals",
  },
  {
    name: "Bakery items",
    slug: "bakery-items",
  },
  {
    name: "Fruits and vegetables",
    slug: "fruits-and-vegetables",
  },
  {
    name: "Packaged food",
    slug: "packaged-food",
  },
  {
    name: "Other",
    slug: "other",
  },
];

async function main(): Promise<void> {
  if (
    process.env.NODE_ENV !== "development" ||
    databaseConfig.database !== "foodloop_dev"
  ) {
    throw new Error(
      "Development seed may only run against foodloop_dev.",
    );
  }

  try {
    await connectDatabase();

    console.log("Starting FoodLoop development seed.");

    await prisma.$transaction(
      categories.map((category) =>
        prisma.category.upsert({
          where: {
            slug: category.slug,
          },
          update: {
            name: category.name,
          },
          create: {
            name: category.name,
            slug: category.slug,
            isActive: true,
          },
        }),
      ),
    );

    const seededCategories =
      await prisma.category.findMany({
        where: {
          slug: {
            in: categories.map(
              (category) => category.slug,
            ),
          },
        },
        select: {
          name: true,
          slug: true,
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
      });

    console.table(seededCategories);

    console.log(
      `Seed completed: ${seededCategories.length} categories.`,
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Database seed failed.", error);

  process.exitCode = 1;
});
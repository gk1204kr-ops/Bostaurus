import "dotenv/config";
import { defineConfig } from "prisma/config";

// Generation does not require a URL. Forward migrations explicitly use DIRECT_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  ...(process.env.DIRECT_URL?.trim() ? { datasource: { url: process.env.DIRECT_URL } } : {}),
});

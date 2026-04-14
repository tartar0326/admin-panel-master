import { Country, Currency, Language } from "@drizzle/dto/common";
import { customType, pgEnum, pgSchema } from "drizzle-orm/pg-core";

export const snowflake = customType<{ data: string; driverData: bigint }>({
  dataType() {
    return "bigint"; // The underlying database type
  },
  toDriver(value: string): bigint {
    try {
      return BigInt(value); // Store the string directly in the database as bigint
    } catch {
      throw new Error("Invalid snowflake ID format");
    }
  },
  fromDriver(value: bigint): string {
    return value.toString(); // Retrieve the string from the database
  },
});

export const authSchema = pgSchema("auth");
export const privateSchema = pgSchema("private");
export const appRole = pgEnum("app_role", ["customer", "seller", "admin", "manager"]);
export const country = pgEnum("country", Country);
export const currency = pgEnum("currency", Currency);
export const language = pgEnum("language", Language);
export const embeddingType = pgEnum("embedding_type", ["text", "image"]);

export type AppRole = (typeof appRole.enumValues)[number];
export type EmbeddingType = (typeof embeddingType.enumValues)[number];

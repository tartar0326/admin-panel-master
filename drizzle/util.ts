import { ColumnBaseConfig, ColumnDataType, sql, SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

type ColumnDataTypeToTSType<T extends ColumnDataType> = T extends 'string'
  ? string
  : T extends 'number'
    ? number
    : T extends 'boolean'
      ? boolean
      : never;

export function coalesce<TDataType extends ColumnDataType>(
  ...columns: (
    | PgColumn<ColumnBaseConfig<TDataType, string>>
    | SQL<ColumnDataTypeToTSType<TDataType>>
    | ColumnDataTypeToTSType<TDataType>
  )[]
): SQL<ColumnDataTypeToTSType<TDataType>> {
  const sqlArgs = sql.join(
    columns.map((a) => sql`${a}`),
    sql.raw(','),
  );
  return sql`coalesce(${sqlArgs})`;
}

export function array_agg<T>(
  element: T,
): ColumnDataTypeToTSType<'string'> extends infer U ? SQL<U[]> : never {
  return sql`array_agg(${element})`;
}

// anything that has a $inferSelect type – tables, views with selection, etc.
type Selectable = { $inferSelect: any };

// Overload 1: schema object (table/view/subquery with $inferSelect)
export function row_to_json<TSchema extends Selectable>(
  row: TSchema,
): SQL<TSchema['$inferSelect'] | null>;

// Overload 2: raw SQL fragment with explicit shape
export function row_to_json<TShape>(row: SQL<TShape>): SQL<TShape | null>;

// Impl
export function row_to_json(row: Selectable | SQL<unknown>): SQL<unknown> {
  return sql`row_to_json(${row})`;
}

export const takeUniqueOrThrow = <T extends any[]>(values: T): T[number] => {
  if (values.length > 1) throw new Error('Found non unique value');
  if (values.length === 0) throw new Error('Value not found');
   
  return values[0]!;
};

export const takeUnique = <T extends any[]>(values: T): T[number] | null => {
  if (values.length > 1)
    throw new Error('Found non unique value when expecting zero or one');
  return (values.length === 1 ? values[0] : null) as T[number] | null;
};

export const throwOnNull = <T>(value: T | null): T => {
  if (value === null) {
    throw new Error('Value not found');
  }
  return value;
};

import * as v from 'valibot';

const libsSchema = v.picklist(['minimal', 'all']);
const optimizationSchema = v.picklist(['debug', 'release']);
const nullableSchema = v.picklist(['disable', 'enable', 'warnings', 'annotations']);

export const optionsSchema = v.strictObject({
	libs: v.optional(libsSchema, 'minimal'),
	optimization: v.optional(optimizationSchema, 'debug'),
	allowUnsafe: v.optional(v.boolean(), false),
	checkOverflow: v.optional(v.boolean(), false),
	nullable: v.optional(nullableSchema, 'disable'),
	warningsAsErrors: v.optional(v.boolean(), false)
});

export type DotnetLibs = v.InferOutput<typeof libsSchema>;
export type DotnetOptimization = v.InferOutput<typeof optimizationSchema>;
export type DotnetNullable = v.InferOutput<typeof nullableSchema>;
export type DotnetOptions = v.InferOutput<typeof optionsSchema>;

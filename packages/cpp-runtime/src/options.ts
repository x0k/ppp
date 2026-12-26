import * as v from 'valibot';

const standardSchema = v.picklist(['c++17', 'c++20', 'c++23']);
const optimizationSchema = v.picklist(['O0', 'O1', 'O2', 'O3', 'Os', 'Oz']);

export const optionsSchema = v.strictObject({
	standard: v.optional(standardSchema, 'c++20'),
	optimization: v.optional(optimizationSchema, 'O0')
});

export type CppStandard = v.InferOutput<typeof standardSchema>;
export type CppOptimization = v.InferOutput<typeof optimizationSchema>;
export type CppOptions = v.InferOutput<typeof optionsSchema>;

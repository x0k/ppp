import * as v from 'valibot';

const optimizationSchema = v.picklist(['none', 'O', 'OO']);

export const optionsSchema = v.strictObject({
	optimization: v.optional(optimizationSchema, 'none'),
	devMode: v.optional(v.boolean(), false)
});

export type PythonOptimization = v.InferOutput<typeof optimizationSchema>;
export type PythonOptions = v.InferOutput<typeof optionsSchema>;

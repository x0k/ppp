import * as v from 'valibot';

const optimizationSchema = v.picklist(['Debug', 'ReleaseSafe', 'ReleaseFast', 'ReleaseSmall']);

export const optionsSchema = v.strictObject({
	optimization: v.optional(optimizationSchema, 'Debug'),
	strip: v.optional(v.boolean(), false)
});

export type ZigOptimization = v.InferOutput<typeof optimizationSchema>;
export type ZigOptions = v.InferOutput<typeof optionsSchema>;

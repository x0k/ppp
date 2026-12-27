import * as v from 'valibot';

const sourceTypeSchema = v.picklist(['module', 'script']);

export const optionsSchema = v.strictObject({
	sourceType: v.optional(sourceTypeSchema, 'module')
});

export type JsSourceType = v.InferOutput<typeof sourceTypeSchema>;
export type JsOptions = v.InferOutput<typeof optionsSchema>;

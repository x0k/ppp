import * as v from 'valibot';

const encodingSchema = v.picklist(['UTF-8', 'ASCII-8BIT']);

export const optionsSchema = v.strictObject({
	encoding: v.optional(encodingSchema, 'UTF-8'),
	warnings: v.optional(v.boolean(), false)
});

export type RubyEncoding = v.InferOutput<typeof encodingSchema>;
export type RubyOptions = v.InferOutput<typeof optionsSchema>;

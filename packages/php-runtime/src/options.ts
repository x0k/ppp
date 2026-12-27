import * as v from 'valibot';

const memoryLimitSchema = v.picklist(['128M', '256M', '512M', '1G', '-1']);

export const optionsSchema = v.strictObject({
	memoryLimit: v.optional(memoryLimitSchema, '256M'),
	displayErrors: v.optional(v.boolean(), true),
	reportErrors: v.optional(v.boolean(), true)
});

export type PhpMemoryLimit = v.InferOutput<typeof memoryLimitSchema>;
export type PhpOptions = v.InferOutput<typeof optionsSchema>;

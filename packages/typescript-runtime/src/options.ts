import * as v from 'valibot';

const targetSchema = v.picklist([
	'ES2015',
	'ES2016',
	'ES2017',
	'ES2018',
	'ES2019',
	'ES2020',
	'ES2021',
	'ES2022',
	'ES2023',
	'ES2024',
	'ES2025',
	'ES2026',
	'ESNext'
]);

export const optionsSchema = v.strictObject({
	target: v.optional(targetSchema, 'ES2022'),
	experimentalDecorators: v.optional(v.boolean(), false),
	emitDecoratorMetadata: v.optional(v.boolean(), false)
});

export type TsTarget = v.InferOutput<typeof targetSchema>;
export type TsOptions = v.InferOutput<typeof optionsSchema>;

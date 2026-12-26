import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `const std = @import("std");

const PaymentSystemType = enum { paypal, webmoney, cat_bank };

fn payment(tp: PaymentSystemType, base: i64, amount: i64) i64 {
    return switch (tp) {
        .paypal => base + amount,
        .webmoney => base + 2 * amount,
        .cat_bank => base * amount,
    };
}
`;

test('runs the default Zig program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Zig');
	expect(errors).toEqual([]);
});

test('runs Zig payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'zig', 'Zig', solutionCode);
	expect(errors).toEqual([]);
});

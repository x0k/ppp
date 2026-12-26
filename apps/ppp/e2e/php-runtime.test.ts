import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `<?php

enum PaymentSystemType: string {
    case PAYPAL = 'paypal';
    case WEBMONEY = 'webmoney';
    case CAT_BANK = 'cat-bank';
}

function payment(PaymentSystemType $type, int $base, int $amount): int {
    return match ($type) {
        PaymentSystemType::PAYPAL => $base + $amount,
        PaymentSystemType::WEBMONEY => $base + 2 * $amount,
        PaymentSystemType::CAT_BANK => $base * $amount,
    };
}
`;

test('runs the default PHP program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'PHP');
	expect(errors).toEqual([]);
});

test('runs PHP payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'php', 'PHP', solutionCode);
	expect(errors).toEqual([]);
});

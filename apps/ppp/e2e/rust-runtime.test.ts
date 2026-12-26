import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `enum PaymentSystemType {
    PayPal,
    WebMoney,
    CatBank,
}

fn payment(tp: PaymentSystemType, base: isize, amount: isize) -> isize {
    match tp {
        PaymentSystemType::PayPal => base + amount,
        PaymentSystemType::WebMoney => base + 2 * amount,
        PaymentSystemType::CatBank => base * amount,
    }
}
`;

test('runs the default Rust program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Rust');
	expect(errors).toEqual([]);
});

test('runs Rust payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'rust', 'Rust', solutionCode);
	expect(errors).toEqual([]);
});

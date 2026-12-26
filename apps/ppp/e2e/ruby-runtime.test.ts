import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `module PaymentSystemType
  PAYPAL = "paypal"
  WEBMONEY = "webmoney"
  CAT_BANK = "cat-bank"
end

def payment(type, base, amount)
  case type
  when PaymentSystemType::PAYPAL
    base + amount
  when PaymentSystemType::WEBMONEY
    base + 2 * amount
  when PaymentSystemType::CAT_BANK
    base * amount
  else
    raise "Unknown payment type"
  end
end
`;

test('runs the default Ruby program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Ruby');
	expect(errors).toEqual([]);
});

test('runs Ruby payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'ruby', 'Ruby', solutionCode);
	expect(errors).toEqual([]);
});

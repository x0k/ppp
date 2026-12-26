import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `from enum import Enum

class PaymentSystemType(Enum):
  PAYPAL = "paypal"
  WEBMONEY = "webmoney"
  CAT_BANK = "cat-bank"

def payment(
  type: PaymentSystemType,
  base: int,
  amount: int
) -> int:
  value = type.value if isinstance(type, PaymentSystemType) else type
  if value == PaymentSystemType.PAYPAL.value:
    return base + amount
  elif value == PaymentSystemType.WEBMONEY.value:
    return base + 2 * amount
  elif value == PaymentSystemType.CAT_BANK.value:
    return base * amount
  raise ValueError("Unknown payment type")
`;

test('runs the default Python program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Python');
	expect(errors).toEqual([]);
});

test('runs Python payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'python', 'Python', solutionCode);
	expect(errors).toEqual([]);
});

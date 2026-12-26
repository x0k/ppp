import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `enum SystemType {
  PAY_PAL,
  WEB_MONEY,
  CAT_BANK
}

class Solution {
  public static int payment(SystemType type, int base, int amount) {
    switch (type) {
    case PAY_PAL:
      return base + amount;
    case WEB_MONEY:
      return base + 2 * amount;
    case CAT_BANK:
      return base * amount;
    default:
      throw new RuntimeException("Unknown payment type");
    }
  }
}
`;

test('runs the default Java program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'Java');
	expect(errors).toEqual([]);
});

test('runs Java payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'java', 'Java', solutionCode);
	expect(errors).toEqual([]);
});

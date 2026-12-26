import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `#include <cstdlib>

enum class SystemType {
  PayPal,
  WebMoney,
  CatBank
};

class Solution {
public:
  static int payment(SystemType type, int base, int amount) {
    switch (type) {
    case SystemType::PayPal:
      return base + amount;
    case SystemType::WebMoney:
      return base + 2 * amount;
    case SystemType::CatBank:
      return base * amount;
    }
    return 0;
  }
};
`;

test('runs the default C++ program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'C++');
	expect(errors).toEqual([]);
});

test('runs C++ payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'cpp', 'C++', solutionCode);
	expect(errors).toEqual([]);
});

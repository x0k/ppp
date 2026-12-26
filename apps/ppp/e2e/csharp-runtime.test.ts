import { expect, test } from '@playwright/test';

import { runEditorProgram, runPaymentSystemSolution } from './helpers';

const solutionCode = `public enum SystemType
{
  PayPal,
  WebMoney,
  CatBank
}

public class Solution
{
  public static int Payment(SystemType type, int baseAmount, int amount)
  {
    return type switch
    {
      SystemType.PayPal => baseAmount + amount,
      SystemType.WebMoney => baseAmount + 2 * amount,
      SystemType.CatBank => baseAmount * amount,
      _ => throw new System.Exception("Unknown payment type")
    };
  }
}
`;

test('runs the default C# program in the editor', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runEditorProgram(page, 'CSharp');
	expect(errors).toEqual([]);
});

test('runs C# payment system tests in the browser', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = await runPaymentSystemSolution(page, 'csharp', 'CSharp', solutionCode);
	expect(errors).toEqual([]);
});

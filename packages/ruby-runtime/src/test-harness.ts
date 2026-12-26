export const RUBY_TEST_HARNESS_CODE = `require "json"

unless respond_to?(:_ppp_execute, true)
  def _ppp_execute(function_name, arguments_json)
    arguments = JSON.parse(arguments_json)
    unless arguments.is_a?(Array)
      raise ArgumentError, "Expected JSON arguments to be an array"
    end
    unless respond_to?(function_name, true)
      raise NoMethodError, "Function not found: " + function_name.to_s
    end
    JSON.generate(__send__(function_name, *arguments))
  end
end
`;

export function createRubyTestHarnessCall(functionName: string, args: unknown[]): string {
	return `_ppp_execute(${JSON.stringify(functionName)}, ${JSON.stringify(JSON.stringify(args))})`;
}

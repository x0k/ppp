export const TEST_HARNESS_TYPE_FULL_NAME = 'test.Test';
export const TEST_HARNESS_METHOD_NAME = 'Execute';

export const TEST_HARNESS_CODE = `#nullable enable
using System;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using System.Text.Json;

namespace test
{
  public class Test
  {
    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
      PropertyNameCaseInsensitive = true
    };

    [RequiresUnreferencedCode("Calls System.Reflection and System.Text.Json APIs")]
    public static string Execute(string jsonArguments)
    {
      using var document = JsonDocument.Parse(jsonArguments);
      var root = document.RootElement;
      var typeFullName = root.GetProperty("typeFullName").GetString();
      var methodName = root.GetProperty("methodName").GetString();
      var arguments = root.GetProperty("args");
      if (string.IsNullOrEmpty(typeFullName))
      {
        throw new ArgumentException("Missing typeFullName");
      }
      if (string.IsNullOrEmpty(methodName))
      {
        throw new ArgumentException("Missing methodName");
      }
      if (arguments.ValueKind != JsonValueKind.Array)
      {
        throw new ArgumentException("Expected args to be an array");
      }
      var type = typeof(Test).Assembly.GetType(typeFullName);
      if (type == null)
      {
        throw new TypeLoadException("Type not found: " + typeFullName);
      }
      MethodInfo? method = null;
      var argumentCount = arguments.GetArrayLength();
      foreach (var candidate in type.GetMethods(BindingFlags.Public | BindingFlags.Static))
      {
        if (candidate.Name != methodName || candidate.GetParameters().Length != argumentCount)
        {
          continue;
        }
        if (method != null)
        {
          throw new AmbiguousMatchException(
            "Ambiguous method: " + typeFullName + "." + methodName
          );
        }
        method = candidate;
      }
      if (method == null)
      {
        throw new MissingMethodException(typeFullName, methodName);
      }
      var parameters = method.GetParameters();
      var values = new object?[parameters.Length];
      for (var i = 0; i < parameters.Length; i++)
      {
        values[i] = ConvertArgument(arguments[i], parameters[i].ParameterType);
      }
      object? result;
      try
      {
        result = method.Invoke(null, values);
      }
      catch (TargetInvocationException error) when (error.InnerException != null)
      {
        throw error.InnerException;
      }
      return JsonSerializer.Serialize(
        result,
        result?.GetType() ?? typeof(object),
        SerializerOptions
      );
    }

    private static object? ConvertArgument(JsonElement element, Type type)
    {
      var nullableType = Nullable.GetUnderlyingType(type);
      var targetType = nullableType ?? type;
      if (element.ValueKind == JsonValueKind.Null)
      {
        if (nullableType != null || !type.IsValueType)
        {
          return null;
        }
        throw new JsonException("Cannot convert null to " + type);
      }
      if (targetType.IsEnum)
      {
        if (element.ValueKind == JsonValueKind.String)
        {
          var value = element.GetString();
          if (!string.IsNullOrEmpty(value))
          {
            var normalized = NormalizeName(value);
            foreach (var name in Enum.GetNames(targetType))
            {
              if (string.Equals(NormalizeName(name), normalized, StringComparison.OrdinalIgnoreCase))
              {
                return Enum.Parse(targetType, name);
              }
            }
            if (Enum.TryParse(targetType, value, true, out var parsed))
            {
              return parsed;
            }
          }
          throw new JsonException("Unknown " + targetType.Name + " value: " + value);
        }
        return Enum.ToObject(targetType, element.GetInt32());
      }
      return JsonSerializer.Deserialize(element.GetRawText(), type, SerializerOptions);
    }

    private static string NormalizeName(string value)
    {
      var chars = new char[value.Length];
      var length = 0;
      foreach (var character in value)
      {
        if (char.IsLetterOrDigit(character))
        {
          chars[length++] = character;
        }
      }
      return new string(chars, 0, length);
    }
  }
}
`;

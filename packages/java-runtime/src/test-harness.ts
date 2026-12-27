export const JAVA_TEST_HARNESS_CLASS_NAME = 'PppTestHarness';

export const JAVA_TEST_HARNESS_CODE = `import java.lang.reflect.Array;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ${JAVA_TEST_HARNESS_CLASS_NAME} {
  private static native void saveResult(String result);

  public static void main(String[] args) throws Exception {
    if (args.length < 3) {
      throw new IllegalArgumentException(
        "Expected class name, method name, and JSON arguments"
      );
    }
    saveResult(execute(args[0], args[1], args[2]));
  }

  private static String execute(
    String className,
    String methodName,
    String argumentsJson
  ) throws Exception {
    Object parsed = new JsonParser(argumentsJson).parse();
    if (!(parsed instanceof List<?>)) {
      throw new IllegalArgumentException("Expected JSON arguments to be an array");
    }
    List<?> arguments = (List<?>) parsed;
    Class<?> type = Class.forName(className);
    Method method = findMethod(type, methodName, arguments.size());
    Class<?>[] parameterTypes = method.getParameterTypes();
    Object[] convertedArguments = new Object[parameterTypes.length];
    for (int i = 0; i < parameterTypes.length; i++) {
      convertedArguments[i] = convertArgument(
        arguments.get(i),
        parameterTypes[i]
      );
    }
    Object result;
    try {
      result = method.invoke(null, convertedArguments);
    } catch (InvocationTargetException error) {
      Throwable cause = error.getCause();
      if (cause instanceof Exception) {
        throw (Exception) cause;
      }
      if (cause instanceof Error) {
        throw (Error) cause;
      }
      throw error;
    }
    return toJson(result);
  }

  private static Method findMethod(
    Class<?> type,
    String methodName,
    int argumentCount
  ) {
    Method found = null;
    for (Method candidate : type.getMethods()) {
      if (!Modifier.isStatic(candidate.getModifiers())) {
        continue;
      }
      if (!candidate.getName().equals(methodName)) {
        continue;
      }
      if (candidate.getParameterTypes().length != argumentCount) {
        continue;
      }
      if (found != null) {
        throw new IllegalArgumentException(
          "Ambiguous method: " + type.getName() + "." + methodName
        );
      }
      found = candidate;
    }
    if (found == null) {
      throw new IllegalArgumentException(
        "Method not found: " + type.getName() + "." + methodName
      );
    }
    return found;
  }

  private static Object convertArgument(Object value, Class<?> type) {
    if (value == null) {
      if (type.isPrimitive()) {
        throw new IllegalArgumentException("Cannot convert null to " + type.getName());
      }
      return null;
    }
    if (type == String.class || type == CharSequence.class) {
      return value instanceof String ? value : String.valueOf(value);
    }
    if (type == boolean.class || type == Boolean.class) {
      if (value instanceof Boolean) {
        return value;
      }
      throw unexpectedValue(value, type);
    }
    if (type == char.class || type == Character.class) {
      if (value instanceof String && ((String) value).length() == 1) {
        return Character.valueOf(((String) value).charAt(0));
      }
      if (value instanceof Number) {
        return Character.valueOf((char) ((Number) value).intValue());
      }
      throw unexpectedValue(value, type);
    }
    if (type == byte.class || type == Byte.class) {
      return Byte.valueOf(asNumber(value, type).byteValue());
    }
    if (type == short.class || type == Short.class) {
      return Short.valueOf(asNumber(value, type).shortValue());
    }
    if (type == int.class || type == Integer.class) {
      return Integer.valueOf(asNumber(value, type).intValue());
    }
    if (type == long.class || type == Long.class) {
      return Long.valueOf(asNumber(value, type).longValue());
    }
    if (type == float.class || type == Float.class) {
      return Float.valueOf(asNumber(value, type).floatValue());
    }
    if (type == double.class || type == Double.class) {
      return Double.valueOf(asNumber(value, type).doubleValue());
    }
    if (type.isEnum()) {
      return convertEnum(value, type);
    }
    if (type.isArray()) {
      if (!(value instanceof List<?>)) {
        throw unexpectedValue(value, type);
      }
      List<?> list = (List<?>) value;
      Class<?> componentType = type.getComponentType();
      Object array = Array.newInstance(componentType, list.size());
      for (int i = 0; i < list.size(); i++) {
        Array.set(array, i, convertArgument(list.get(i), componentType));
      }
      return array;
    }
    if (type.isInstance(value)) {
      return value;
    }
    throw unexpectedValue(value, type);
  }

  private static Number asNumber(Object value, Class<?> type) {
    if (value instanceof Number) {
      return (Number) value;
    }
    throw unexpectedValue(value, type);
  }

  private static Object convertEnum(Object value, Class<?> type) {
    Object[] constants = type.getEnumConstants();
    if (value instanceof String) {
      String normalized = normalizeName((String) value);
      for (int i = 0; i < constants.length; i++) {
        String name = ((Enum<?>) constants[i]).name();
        if (normalizeName(name).equalsIgnoreCase(normalized)) {
          return constants[i];
        }
      }
      throw new IllegalArgumentException(
        "Unknown " + type.getName() + " value: " + value
      );
    }
    if (value instanceof Number) {
      int ordinal = ((Number) value).intValue();
      if (ordinal >= 0 && ordinal < constants.length) {
        return constants[ordinal];
      }
      throw new IllegalArgumentException(
        "Invalid " + type.getName() + " ordinal: " + ordinal
      );
    }
    throw unexpectedValue(value, type);
  }

  private static String normalizeName(String value) {
    StringBuilder builder = new StringBuilder();
    for (int i = 0; i < value.length(); i++) {
      char character = value.charAt(i);
      if (Character.isLetterOrDigit(character)) {
        builder.append(Character.toLowerCase(character));
      }
    }
    return builder.toString();
  }

  private static IllegalArgumentException unexpectedValue(
    Object value,
    Class<?> type
  ) {
    return new IllegalArgumentException(
      "Cannot convert " +
      value.getClass().getName() +
      " to " +
      type.getName()
    );
  }

  private static String toJson(Object value) {
    StringBuilder builder = new StringBuilder();
    appendJson(builder, value);
    return builder.toString();
  }

  private static void appendJson(StringBuilder builder, Object value) {
    if (value == null) {
      builder.append("null");
      return;
    }
    if (value instanceof Boolean || value instanceof Number) {
      builder.append(value.toString());
      return;
    }
    if (value instanceof Character) {
      appendJsonString(builder, value.toString());
      return;
    }
    if (value instanceof CharSequence || value instanceof Enum<?>) {
      appendJsonString(builder, value.toString());
      return;
    }
    if (value.getClass().isArray()) {
      builder.append('[');
      int length = Array.getLength(value);
      for (int i = 0; i < length; i++) {
        if (i > 0) {
          builder.append(',');
        }
        appendJson(builder, Array.get(value, i));
      }
      builder.append(']');
      return;
    }
    if (value instanceof Iterable<?>) {
      builder.append('[');
      boolean first = true;
      for (Object item : (Iterable<?>) value) {
        if (!first) {
          builder.append(',');
        }
        first = false;
        appendJson(builder, item);
      }
      builder.append(']');
      return;
    }
    if (value instanceof Map<?, ?>) {
      builder.append('{');
      boolean first = true;
      for (Map.Entry<?, ?> entry : ((Map<?, ?>) value).entrySet()) {
        if (!first) {
          builder.append(',');
        }
        first = false;
        appendJsonString(builder, String.valueOf(entry.getKey()));
        builder.append(':');
        appendJson(builder, entry.getValue());
      }
      builder.append('}');
      return;
    }
    throw new IllegalArgumentException(
      "Unsupported result type: " + value.getClass().getName()
    );
  }

  private static void appendJsonString(StringBuilder builder, String value) {
    builder.append('"');
    for (int i = 0; i < value.length(); i++) {
      char character = value.charAt(i);
      switch (character) {
        case '"':
          builder.append("\\\\\\"");
          break;
        case '\\\\':
          builder.append("\\\\\\\\");
          break;
        case '\\b':
          builder.append("\\\\b");
          break;
        case '\\f':
          builder.append("\\\\f");
          break;
        case '\\n':
          builder.append("\\\\n");
          break;
        case '\\r':
          builder.append("\\\\r");
          break;
        case '\\t':
          builder.append("\\\\t");
          break;
        default:
          if (character < 32) {
            builder.append("\\\\u");
            String hex = Integer.toHexString(character);
            for (int j = hex.length(); j < 4; j++) {
              builder.append('0');
            }
            builder.append(hex);
          } else {
            builder.append(character);
          }
      }
    }
    builder.append('"');
  }

  private static final class JsonParser {
    private final String text;
    private int position;

    JsonParser(String text) {
      this.text = text;
    }

    Object parse() {
      Object value = parseValue();
      skipWhitespace();
      if (position != text.length()) {
        throw error("Unexpected trailing content");
      }
      return value;
    }

    private Object parseValue() {
      skipWhitespace();
      if (position >= text.length()) {
        throw error("Unexpected end of JSON");
      }
      char character = text.charAt(position);
      if (character == 'n') {
        expect("null");
        return null;
      }
      if (character == 't') {
        expect("true");
        return Boolean.TRUE;
      }
      if (character == 'f') {
        expect("false");
        return Boolean.FALSE;
      }
      if (character == '"') {
        return parseString();
      }
      if (character == '[') {
        return parseArray();
      }
      if (character == '{') {
        return parseObject();
      }
      if (character == '-' || (character >= '0' && character <= '9')) {
        return parseNumber();
      }
      throw error("Unexpected character '" + character + "'");
    }

    private List<Object> parseArray() {
      position++;
      List<Object> values = new ArrayList<Object>();
      skipWhitespace();
      if (consume(']')) {
        return values;
      }
      while (true) {
        values.add(parseValue());
        skipWhitespace();
        if (consume(']')) {
          return values;
        }
        if (!consume(',')) {
          throw error("Expected ',' or ']' in array");
        }
      }
    }

    private Map<String, Object> parseObject() {
      position++;
      Map<String, Object> values = new LinkedHashMap<String, Object>();
      skipWhitespace();
      if (consume('}')) {
        return values;
      }
      while (true) {
        skipWhitespace();
        if (position >= text.length() || text.charAt(position) != '"') {
          throw error("Expected string key");
        }
        String key = parseString();
        skipWhitespace();
        if (!consume(':')) {
          throw error("Expected ':' after object key");
        }
        values.put(key, parseValue());
        skipWhitespace();
        if (consume('}')) {
          return values;
        }
        if (!consume(',')) {
          throw error("Expected ',' or '}' in object");
        }
      }
    }

    private String parseString() {
      position++;
      StringBuilder builder = new StringBuilder();
      while (position < text.length()) {
        char character = text.charAt(position++);
        if (character == '"') {
          return builder.toString();
        }
        if (character != '\\\\') {
          builder.append(character);
          continue;
        }
        if (position >= text.length()) {
          throw error("Unterminated escape");
        }
        char escaped = text.charAt(position++);
        switch (escaped) {
          case '"':
            builder.append('"');
            break;
          case '\\\\':
            builder.append('\\\\');
            break;
          case '/':
            builder.append('/');
            break;
          case 'b':
            builder.append('\\b');
            break;
          case 'f':
            builder.append('\\f');
            break;
          case 'n':
            builder.append('\\n');
            break;
          case 'r':
            builder.append('\\r');
            break;
          case 't':
            builder.append('\\t');
            break;
          case 'u':
            if (position + 4 > text.length()) {
              throw error("Incomplete unicode escape");
            }
            int code = 0;
            for (int i = 0; i < 4; i++) {
              int digit = Character.digit(text.charAt(position++), 16);
              if (digit < 0) {
                throw error("Invalid unicode escape");
              }
              code = (code << 4) | digit;
            }
            builder.append((char) code);
            break;
          default:
            throw error("Invalid escape \\\\" + escaped);
        }
      }
      throw error("Unterminated string");
    }

    private Object parseNumber() {
      int start = position;
      consume('-');
      if (!consume('0')) {
        if (position >= text.length() || text.charAt(position) < '1' || text.charAt(position) > '9') {
          throw error("Invalid number");
        }
        while (position < text.length() && isDigit(text.charAt(position))) {
          position++;
        }
      }
      boolean isInteger = true;
      if (consume('.')) {
        isInteger = false;
        int digitsStart = position;
        while (position < text.length() && isDigit(text.charAt(position))) {
          position++;
        }
        if (position == digitsStart) {
          throw error("Invalid number fraction");
        }
      }
      if (consume('e') || consume('E')) {
        isInteger = false;
        if (!consume('+')) {
          consume('-');
        }
        int digitsStart = position;
        while (position < text.length() && isDigit(text.charAt(position))) {
          position++;
        }
        if (position == digitsStart) {
          throw error("Invalid number exponent");
        }
      }
      String raw = text.substring(start, position);
      if (isInteger) {
        try {
          return Long.valueOf(Long.parseLong(raw));
        } catch (NumberFormatException ignored) {
          // Fall back to floating-point for out-of-range integers.
        }
      }
      return Double.valueOf(Double.parseDouble(raw));
    }

    private void expect(String literal) {
      if (!text.startsWith(literal, position)) {
        throw error("Expected '" + literal + "'");
      }
      position += literal.length();
    }

    private boolean consume(char expected) {
      if (position < text.length() && text.charAt(position) == expected) {
        position++;
        return true;
      }
      return false;
    }

    private void skipWhitespace() {
      while (position < text.length()) {
        char character = text.charAt(position);
        if (character == ' ' || character == '\\n' || character == '\\r' || character == '\\t') {
          position++;
        } else {
          return;
        }
      }
    }

    private IllegalArgumentException error(String message) {
      return new IllegalArgumentException(
        "Invalid JSON at position " + position + ": " + message
      );
    }

    private static boolean isDigit(char character) {
      return character >= '0' && character <= '9';
    }
  }
}
`;

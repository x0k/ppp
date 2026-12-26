export const CPP_TEST_HARNESS_CODE = String.raw`
#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <limits>
#include <map>
#include <string>
#include <type_traits>
#include <utility>
#include <vector>

namespace ppp_test_harness {

[[noreturn]] inline void fail(const char* message) {
  std::cerr << "Test harness error: " << message << '\n';
  std::exit(1);
}

inline void append_utf8(std::string& output, unsigned int code_point) {
  if (code_point <= 0x7f) {
    output += static_cast<char>(code_point);
  } else if (code_point <= 0x7ff) {
    output += static_cast<char>(0xc0 | (code_point >> 6));
    output += static_cast<char>(0x80 | (code_point & 0x3f));
  } else if (code_point <= 0xffff) {
    output += static_cast<char>(0xe0 | (code_point >> 12));
    output += static_cast<char>(0x80 | ((code_point >> 6) & 0x3f));
    output += static_cast<char>(0x80 | (code_point & 0x3f));
  } else {
    output += static_cast<char>(0xf0 | (code_point >> 18));
    output += static_cast<char>(0x80 | ((code_point >> 12) & 0x3f));
    output += static_cast<char>(0x80 | ((code_point >> 6) & 0x3f));
    output += static_cast<char>(0x80 | (code_point & 0x3f));
  }
}

struct Value {
  enum class Kind {
    Null,
    Boolean,
    Number,
    String,
    Array,
    Object
  };

  Kind kind = Kind::Null;
  bool boolean = false;
  std::string scalar;
  std::vector<Value> array;
  std::vector<std::pair<std::string, Value>> object;
};

class Parser {
 public:
  explicit Parser(const std::string& input) : input_(input) {}

  Value parse() {
    Value value = parse_value();
    skip_whitespace();
    if (position_ != input_.size()) {
      fail("Unexpected trailing JSON content");
    }
    return value;
  }

 private:
  const std::string& input_;
  std::size_t position_ = 0;

  void skip_whitespace() {
    while (position_ < input_.size()) {
      unsigned char character = static_cast<unsigned char>(input_[position_]);
      if (character != ' ' && character != '\n' && character != '\r' && character != '\t') {
        break;
      }
      ++position_;
    }
  }

  bool peek(char character) const {
    return position_ < input_.size() && input_[position_] == character;
  }

  void expect(char character) {
    if (!peek(character)) {
      fail("Unexpected JSON syntax");
    }
    ++position_;
  }

  bool consume_literal(const char* literal) {
    std::size_t length = std::strlen(literal);
    if (input_.compare(position_, length, literal) != 0) {
      return false;
    }
    position_ += length;
    return true;
  }

  static int hex_digit(char character) {
    if (character >= '0' && character <= '9') return character - '0';
    if (character >= 'a' && character <= 'f') return character - 'a' + 10;
    if (character >= 'A' && character <= 'F') return character - 'A' + 10;
    return -1;
  }

  unsigned int parse_hex4() {
    if (position_ + 4 > input_.size()) {
      fail("Incomplete JSON unicode escape");
    }
    unsigned int value = 0;
    for (int index = 0; index < 4; ++index) {
      int digit = hex_digit(input_[position_++]);
      if (digit < 0) {
        fail("Invalid JSON unicode escape");
      }
      value = (value << 4) | static_cast<unsigned int>(digit);
    }
    return value;
  }

  void parse_unicode_escape(std::string& output) {
    unsigned int code_point = parse_hex4();
    if (code_point >= 0xd800 && code_point <= 0xdbff) {
      if (
        position_ + 1 < input_.size()
        && input_[position_] == '\\'
        && input_[position_ + 1] == 'u'
      ) {
        position_ += 2;
        unsigned int low = parse_hex4();
        if (low >= 0xdc00 && low <= 0xdfff) {
          code_point = 0x10000 + ((code_point - 0xd800) << 10) + (low - 0xdc00);
        } else {
          append_utf8(output, 0xfffd);
          append_utf8(output, low);
          return;
        }
      } else {
        append_utf8(output, 0xfffd);
        return;
      }
    } else if (code_point >= 0xdc00 && code_point <= 0xdfff) {
      code_point = 0xfffd;
    }
    append_utf8(output, code_point);
  }

  std::string parse_string() {
    expect('"');
    std::string result;
    while (position_ < input_.size()) {
      unsigned char character = static_cast<unsigned char>(input_[position_++]);
      if (character == '"') {
        return result;
      }
      if (character == '\\') {
        if (position_ >= input_.size()) {
          fail("Unterminated JSON escape");
        }
        char escape = input_[position_++];
        switch (escape) {
          case '"':
            result += '"';
            break;
          case '\\':
            result += '\\';
            break;
          case '/':
            result += '/';
            break;
          case 'b':
            result += '\b';
            break;
          case 'f':
            result += '\f';
            break;
          case 'n':
            result += '\n';
            break;
          case 'r':
            result += '\r';
            break;
          case 't':
            result += '\t';
            break;
          case 'u':
            parse_unicode_escape(result);
            break;
          default:
            fail("Invalid JSON escape");
        }
      } else {
        if (character < 0x20) {
          fail("Unescaped control character in JSON string");
        }
        result += static_cast<char>(character);
      }
    }
    fail("Unterminated JSON string");
  }

  Value parse_number() {
    std::size_t start = position_;
    if (peek('-')) {
      ++position_;
    }
    if (peek('0')) {
      ++position_;
    } else if (position_ < input_.size() && input_[position_] >= '1' && input_[position_] <= '9') {
      while (position_ < input_.size() && input_[position_] >= '0' && input_[position_] <= '9') {
        ++position_;
      }
    } else {
      fail("Invalid JSON number");
    }
    if (peek('.')) {
      ++position_;
      if (position_ >= input_.size() || input_[position_] < '0' || input_[position_] > '9') {
        fail("Invalid JSON number");
      }
      while (position_ < input_.size() && input_[position_] >= '0' && input_[position_] <= '9') {
        ++position_;
      }
    }
    if (peek('e') || peek('E')) {
      ++position_;
      if (peek('+') || peek('-')) {
        ++position_;
      }
      if (position_ >= input_.size() || input_[position_] < '0' || input_[position_] > '9') {
        fail("Invalid JSON number");
      }
      while (position_ < input_.size() && input_[position_] >= '0' && input_[position_] <= '9') {
        ++position_;
      }
    }
    Value value;
    value.kind = Value::Kind::Number;
    value.scalar = input_.substr(start, position_ - start);
    return value;
  }

  Value parse_array() {
    expect('[');
    Value value;
    value.kind = Value::Kind::Array;
    skip_whitespace();
    if (peek(']')) {
      ++position_;
      return value;
    }
    for (;;) {
      skip_whitespace();
      value.array.push_back(parse_value());
      skip_whitespace();
      if (peek(',')) {
        ++position_;
        continue;
      }
      expect(']');
      return value;
    }
  }

  Value parse_object() {
    expect('{');
    Value value;
    value.kind = Value::Kind::Object;
    skip_whitespace();
    if (peek('}')) {
      ++position_;
      return value;
    }
    for (;;) {
      skip_whitespace();
      if (!peek('"')) {
        fail("Expected JSON object key");
      }
      std::string key = parse_string();
      skip_whitespace();
      expect(':');
      skip_whitespace();
      value.object.emplace_back(std::move(key), parse_value());
      skip_whitespace();
      if (peek(',')) {
        ++position_;
        continue;
      }
      expect('}');
      return value;
    }
  }

  Value parse_value() {
    skip_whitespace();
    if (position_ >= input_.size()) {
      fail("Unexpected end of JSON input");
    }
    char character = input_[position_];
    if (character == '"') {
      Value value;
      value.kind = Value::Kind::String;
      value.scalar = parse_string();
      return value;
    }
    if (character == '[') {
      return parse_array();
    }
    if (character == '{') {
      return parse_object();
    }
    if (character == '-' || (character >= '0' && character <= '9')) {
      return parse_number();
    }
    if (consume_literal("true")) {
      Value value;
      value.kind = Value::Kind::Boolean;
      value.boolean = true;
      return value;
    }
    if (consume_literal("false")) {
      Value value;
      value.kind = Value::Kind::Boolean;
      value.boolean = false;
      return value;
    }
    if (consume_literal("null")) {
      return Value{};
    }
    fail("Invalid JSON value");
  }
};

inline const Value& require_kind(const Value& value, Value::Kind kind, const char* message) {
  if (value.kind != kind) {
    fail(message);
  }
  return value;
}

inline long long parse_integer(const Value& value) {
  require_kind(value, Value::Kind::Number, "Expected number argument");
  const char* start = value.scalar.c_str();
  char* end = nullptr;
  errno = 0;
  long long result = std::strtoll(start, &end, 10);
  if (errno == ERANGE || end == start || *end != '\0') {
    fail("Invalid integer argument");
  }
  return result;
}

inline unsigned long long parse_unsigned_integer(const Value& value) {
  require_kind(value, Value::Kind::Number, "Expected number argument");
  const char* start = value.scalar.c_str();
  if (start[0] == '-') {
    fail("Expected non-negative integer argument");
  }
  char* end = nullptr;
  errno = 0;
  unsigned long long result = std::strtoull(start, &end, 10);
  if (errno == ERANGE || end == start || *end != '\0') {
    fail("Invalid integer argument");
  }
  return result;
}

inline double parse_floating(const Value& value) {
  require_kind(value, Value::Kind::Number, "Expected number argument");
  const char* start = value.scalar.c_str();
  char* end = nullptr;
  errno = 0;
  double result = std::strtod(start, &end);
  if (errno == ERANGE || end == start || *end != '\0' || !std::isfinite(result)) {
    fail("Invalid number argument");
  }
  return result;
}

template <typename T>
struct vector_traits {
  static constexpr bool value = false;
};

template <typename T, typename Allocator>
struct vector_traits<std::vector<T, Allocator>> {
  static constexpr bool value = true;
  using element_type = T;
};

template <typename T>
struct map_traits {
  static constexpr bool value = false;
};

template <typename T, typename Compare, typename Allocator>
struct map_traits<std::map<std::string, T, Compare, Allocator>> {
  static constexpr bool value = true;
  using mapped_type = T;
};

template <typename T>
T convert(const Value& value) {
  if constexpr (std::is_same<T, bool>::value) {
    return require_kind(value, Value::Kind::Boolean, "Expected boolean argument").boolean;
  } else if constexpr (std::is_same<T, std::string>::value) {
    return require_kind(value, Value::Kind::String, "Expected string argument").scalar;
  } else if constexpr (std::is_same<T, const char*>::value || std::is_same<T, char*>::value) {
    const std::string& string =
      require_kind(value, Value::Kind::String, "Expected string argument").scalar;
    if constexpr (std::is_same<T, const char*>::value) {
      return string.c_str();
    } else {
      return const_cast<char*>(string.c_str());
    }
  } else if constexpr (std::is_enum<T>::value) {
    return static_cast<T>(convert<typename std::underlying_type<T>::type>(value));
  } else if constexpr (std::is_integral<T>::value) {
    if constexpr (std::is_signed<T>::value) {
      long long parsed = parse_integer(value);
      if (
        parsed < static_cast<long long>(std::numeric_limits<T>::min())
        || parsed > static_cast<long long>(std::numeric_limits<T>::max())
      ) {
        fail("Integer argument out of range");
      }
      return static_cast<T>(parsed);
    } else {
      unsigned long long parsed = parse_unsigned_integer(value);
      if (parsed > static_cast<unsigned long long>(std::numeric_limits<T>::max())) {
        fail("Integer argument out of range");
      }
      return static_cast<T>(parsed);
    }
  } else if constexpr (std::is_floating_point<T>::value) {
    return static_cast<T>(parse_floating(value));
  } else if constexpr (vector_traits<T>::value) {
    const Value& array = require_kind(value, Value::Kind::Array, "Expected array argument");
    T result;
    result.reserve(array.array.size());
    for (const Value& item : array.array) {
      result.push_back(convert<typename vector_traits<T>::element_type>(item));
    }
    return result;
  } else if constexpr (map_traits<T>::value) {
    const Value& object = require_kind(value, Value::Kind::Object, "Expected object argument");
    T result;
    for (const auto& entry : object.object) {
      result.emplace(entry.first, convert<typename map_traits<T>::mapped_type>(entry.second));
    }
    return result;
  } else {
    static_assert(std::is_same<T, T>::value, "Unsupported test argument type");
  }
}

inline std::string encode_string(const std::string& value) {
  std::string result = "\"";
  for (unsigned char character : value) {
    switch (character) {
      case '"':
        result += "\\\"";
        break;
      case '\\':
        result += "\\\\";
        break;
      case '\b':
        result += "\\b";
        break;
      case '\f':
        result += "\\f";
        break;
      case '\n':
        result += "\\n";
        break;
      case '\r':
        result += "\\r";
        break;
      case '\t':
        result += "\\t";
        break;
      default:
        if (character < 0x20) {
          char buffer[7];
          std::snprintf(buffer, sizeof(buffer), "\\u%04x", static_cast<unsigned int>(character));
          result += buffer;
        } else {
          result += static_cast<char>(character);
        }
        break;
    }
  }
  result += '"';
  return result;
}

template <typename T>
std::string encode(const T& value) {
  using Type = typename std::decay<T>::type;
  if constexpr (std::is_same<Type, bool>::value) {
    return value ? "true" : "false";
  } else if constexpr (std::is_same<Type, std::string>::value) {
    return encode_string(value);
  } else if constexpr (std::is_same<Type, const char*>::value || std::is_same<Type, char*>::value) {
    return value == nullptr ? "null" : encode_string(std::string(value));
  } else if constexpr (std::is_enum<Type>::value) {
    return encode(static_cast<typename std::underlying_type<Type>::type>(value));
  } else if constexpr (std::is_integral<Type>::value) {
    return std::to_string(value);
  } else if constexpr (std::is_floating_point<Type>::value) {
    if (!std::isfinite(value)) {
      fail("Non-finite numeric result");
    }
    char buffer[64];
    std::snprintf(buffer, sizeof(buffer), "%.17g", static_cast<double>(value));
    return buffer;
  } else if constexpr (vector_traits<Type>::value) {
    std::string result = "[";
    for (std::size_t index = 0; index < value.size(); ++index) {
      if (index > 0) {
        result += ",";
      }
      result += encode(value[index]);
    }
    result += "]";
    return result;
  } else if constexpr (map_traits<Type>::value) {
    std::string result = "{";
    bool first = true;
    for (const auto& entry : value) {
      if (!first) {
        result += ",";
      }
      first = false;
      result += encode_string(entry.first);
      result += ":";
      result += encode(entry.second);
    }
    result += "}";
    return result;
  } else {
    static_assert(std::is_same<Type, Type>::value, "Unsupported test result type");
  }
}

template <typename R, typename... Args, std::size_t... Indexes>
std::string invoke(R (*function)(Args...), const Value& arguments, std::index_sequence<Indexes...>) {
  if constexpr (std::is_void<R>::value) {
    function(convert<typename std::decay<Args>::type>(arguments.array[Indexes])...);
    return "null";
  } else {
    R result = function(convert<typename std::decay<Args>::type>(arguments.array[Indexes])...);
    return encode(result);
  }
}

template <typename R, typename... Args>
std::string execute(R (*function)(Args...), const std::string& arguments_json) {
  Parser parser(arguments_json);
  Value arguments = parser.parse();
  if (arguments.kind != Value::Kind::Array) {
    fail("Expected JSON arguments to be an array");
  }
  if (arguments.array.size() != sizeof...(Args)) {
    fail("Unexpected number of arguments");
  }
  return invoke(function, arguments, std::index_sequence_for<Args...>{});
}

}  // namespace ppp_test_harness
`;

function cppRawStringLiteral(value: string): string {
	let index = 0;
	for (;;) {
		const delimiter = `ppp${index}`;
		if (!value.includes(`)${delimiter}"`)) {
			return `R"${delimiter}(${value})${delimiter}"`;
		}
		index++;
	}
}

export function createCppTestHarnessCode(
	functionName: string,
	args: unknown[],
	outputPath = 'case_output'
): string {
	const argumentsJson = cppRawStringLiteral(JSON.stringify(args));
	return `${CPP_TEST_HARNESS_CODE}

int main() {
  std::string output_content = ppp_test_harness::execute(
    &${functionName},
    ${argumentsJson}
  );
  std::ofstream file("${outputPath}");
  file << output_content;
  return 0;
}
`;
}

using System;
using System.Collections.Generic;
using System.Diagnostics.CodeAnalysis;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using System.Threading.Tasks;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;

public partial class Logger
{
  [JSImport("logger.debug", "main.js")]
  public static partial void Debug(string message);

  [JSImport("logger.info", "main.js")]
  public static partial void Info(string message);

  [JSImport("logger.warn", "main.js")]
  public static partial void Warn(string message);

  [JSImport("logger.error", "main.js")]
  public static partial void Error(string message);

  public static void PrintDiagnostic(Diagnostic diagnostic)
  {
    switch (diagnostic.Severity)
    {
      case DiagnosticSeverity.Hidden:
        Debug(diagnostic.ToString());
        break;
      case DiagnosticSeverity.Info:
        Info(diagnostic.ToString());
        break;
      case DiagnosticSeverity.Warning:
        Warn(diagnostic.ToString());
        break;
      case DiagnosticSeverity.Error:
        Error(diagnostic.ToString());
        break;
    }
  }
}

public partial class Loader
{
  [JSImport("loader.load", "main.js")]
  public static partial Task<int> Load(string name);
  [JSImport("loader.getResult", "main.js")]
  public static partial byte[] GetResult();
}

public partial class Stdin
{
  [JSImport("stdin.read", "main.js")]
  public static partial byte[] Read();
}

// Console.In default throws PlatformNotSupportedException in the browser wasm
// runtime, so bridge it to the editor terminal through the JSImport above.
public sealed class StdinReader : TextReader
{
  private readonly Decoder decoder = Encoding.UTF8.GetDecoder();
  private char[] chars = new char[256];
  private int charIndex;
  private int charCount;
  private bool eof;
  private bool pendingLineEnd;
  private bool skipNextEmptyChunk;

  public void PrepareForNewRun()
  {
    if (pendingLineEnd)
    {
      skipNextEmptyChunk = true;
    }
    pendingLineEnd = false;
    eof = false;
    decoder.Reset();
    charIndex = 0;
    charCount = 0;
  }

  public override int Peek()
  {
    return EnsureChars() ? chars[charIndex] : -1;
  }

  public override int Read()
  {
    if (!EnsureChars())
    {
      return -1;
    }
    var c = chars[charIndex++];
    pendingLineEnd = c == '\n' && charIndex >= charCount;
    return c;
  }

  public override int Read(char[] buffer, int index, int count)
  {
    ArgumentNullException.ThrowIfNull(buffer);
    ArgumentOutOfRangeException.ThrowIfNegative(index);
    ArgumentOutOfRangeException.ThrowIfNegative(count);
    if (buffer.Length - index < count)
    {
      throw new ArgumentException("Invalid buffer range", nameof(count));
    }
    if (count == 0)
    {
      return 0;
    }
    if (!EnsureChars())
    {
      return 0;
    }
    var length = Math.Min(count, charCount - charIndex);
    Array.Copy(chars, charIndex, buffer, index, length);
    charIndex += length;
    pendingLineEnd = length > 0 &&
      buffer[index + length - 1] == '\n' &&
      charIndex >= charCount;
    return length;
  }

  private bool EnsureChars()
  {
    while (charIndex >= charCount)
    {
      if (eof)
      {
        return false;
      }
      Fill();
    }
    return true;
  }

  private void Fill()
  {
    charIndex = 0;
    pendingLineEnd = false;
    var chunk = Stdin.Read();
    if (chunk == null || chunk.Length == 0)
    {
      if (skipNextEmptyChunk)
      {
        skipNextEmptyChunk = false;
        charCount = 0;
        return;
      }
      chars = new char[4];
      charCount = decoder.GetChars(Array.Empty<byte>(), 0, 0, chars, 0, true);
      eof = true;
      return;
    }
    if (chars.Length < chunk.Length + 1)
    {
      chars = new char[chunk.Length + 1];
    }
    charCount = decoder.GetChars(chunk, 0, chunk.Length, chars, 0, false);
  }
}

public partial class Compiler
{

  private static List<MetadataReference> references;
  private static Assembly assembly;

  private static object executionResult;
  private static readonly StdinReader stdin = new();

  // Main method is required but can be empty
  public static void Main() { }

  [JSExport]
  internal static async Task<int> Init(string[] urls)
  {
    references = await LoadMetadataReferences(urls);
    return 0;
  }

  [JSExport]
  [RequiresUnreferencedCode("Calls System.AppDomain.Load(Byte[])")]
  internal static int Compile(
      string[] filenames,
      string[] code,
      string optimization,
      bool allowUnsafe,
      bool checkOverflow,
      string nullable,
      bool warningsAsErrors)
  {
    if (references == null)
    {
      Logger.Error("Compiler is not initialized");
      return -1;
    }
    if (filenames.Length != code.Length)
    {
      Logger.Error("Filenames and sources counts do not match");
      return -1;
    }
    OptimizationLevel optimizationLevel = optimization switch
    {
      "debug" => OptimizationLevel.Debug,
      "release" => OptimizationLevel.Release,
      _ => throw new ArgumentOutOfRangeException(nameof(optimization), optimization, "Unknown optimization level"),
    };
    NullableContextOptions nullableContextOptions = nullable switch
    {
      "disable" => NullableContextOptions.Disable,
      "enable" => NullableContextOptions.Enable,
      "warnings" => NullableContextOptions.Warnings,
      "annotations" => NullableContextOptions.Annotations,
      _ => throw new ArgumentOutOfRangeException(nameof(nullable), nullable, "Unknown nullable context"),
    };
    SyntaxTree[] trees = new SyntaxTree[code.Length];
    for (int i = 0; i < code.Length; i++)
    {
      SyntaxTree tree = CSharpSyntaxTree.ParseText(code[i], path: filenames[i]);
      var hasDiagnosticError = false;
      foreach (var diagnostic in tree.GetDiagnostics())
      {
        Logger.PrintDiagnostic(diagnostic);
        if (diagnostic.Severity == DiagnosticSeverity.Error)
        {
          hasDiagnosticError = true;
        }
      }
      if (hasDiagnosticError)
      {
        return -1;
      }
      trees[i] = tree;
    }
    CSharpCompilationOptions compilationOptions = new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary).
        WithAssemblyIdentityComparer(DesktopAssemblyIdentityComparer.Default).
        WithOptimizationLevel(optimizationLevel).
        WithAllowUnsafe(allowUnsafe).
        WithOverflowChecks(checkOverflow).
        WithNullableContextOptions(nullableContextOptions);
    if (warningsAsErrors)
    {
      compilationOptions = compilationOptions.WithGeneralDiagnosticOption(ReportDiagnostic.Error);
    }
    var compilation = CSharpCompilation.Create("assembly.compiler", trees, references, compilationOptions);

    using MemoryStream stream = new();
    var result = compilation.Emit(stream, options: new EmitOptions());

    foreach (var diagnostic in result.Diagnostics)
    {
      Logger.PrintDiagnostic(diagnostic);
    }

    if (!result.Success)
    {
      return -1;
    }

    assembly = AppDomain.CurrentDomain.Load(stream.ToArray());
    return 0;
  }

  [JSExport]
  [RequiresUnreferencedCode("Calls System.Reflection.Assembly.GetExportedTypes()")]
  internal static int Run(string typeFullName, string methodName, string[] arguments)
  {
    if (assembly == null)
    {
      Logger.Error("There are no compiled assemblies");
      return -1;
    }
    var type = assembly.GetExportedTypes().ToList().Find(x => x.FullName == typeFullName);
    if (type == null)
    {
      Logger.Error($"Type not found: {typeFullName}");
      return -1;
    }
    var method = type.GetMethod(methodName);
    if (method == null)
    {
      Logger.Error($"Method not found: {methodName}");
      return -1;
    }
    stdin.PrepareForNewRun();
#pragma warning disable CA1416 // Console.SetIn works with a custom TextReader in browser wasm.
    Console.SetIn(stdin);
#pragma warning restore CA1416
    executionResult = method.Invoke(null, arguments);
    return 0;
  }

  [JSExport]
  internal static string GetResultAsString()
  {
    if (executionResult is string result)
    {
      return result;
    }
    return null;
  }

  [JSExport]
  internal static void DisposeAssembly()
  {
    assembly = null;
    executionResult = null;
  }

  internal static async Task<List<MetadataReference>> LoadMetadataReferences(string[] urls)
  {
    List<MetadataReference> references = [];
    foreach (var url in urls)
    {
      var status = await Loader.Load(url);
      if (status == 0)
      {
        var bytes = Loader.GetResult();
        var reference = MetadataReference.CreateFromImage(bytes);
        references.Add(reference);
        Logger.Info($"Loaded {url} ({bytes.Length:N0} bytes)");
      }
      else
      {
        Logger.Error($"Failed to load {url}");
      }
    }

    return references;
  }
}

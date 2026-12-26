import { createDotnetHost } from 'dotnet-runtime';

import humanizerDllUrl from 'dotnet-runtime/lib/Humanizer.dll?url';
import microsoftBclAsyncInterfacesDllUrl from 'dotnet-runtime/lib/Microsoft.Bcl.AsyncInterfaces.dll?url';
import microsoftCSharpDllUrl from 'dotnet-runtime/lib/Microsoft.CSharp.dll?url';
import microsoftExtensionsCachingAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Caching.Abstractions.dll?url';
import microsoftExtensionsConfigurationAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Configuration.Abstractions.dll?url';
import microsoftExtensionsDependencyInjectionAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.DependencyInjection.Abstractions.dll?url';
import microsoftExtensionsDiagnosticsAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Diagnostics.Abstractions.dll?url';
import microsoftExtensionsFileProvidersAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.FileProviders.Abstractions.dll?url';
import microsoftExtensionsHostingAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Hosting.Abstractions.dll?url';
import microsoftExtensionsLoggingAbstractionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Logging.Abstractions.dll?url';
import microsoftExtensionsOptionsDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Options.dll?url';
import microsoftExtensionsPrimitivesDllUrl from 'dotnet-runtime/lib/Microsoft.Extensions.Primitives.dll?url';
import systemAppContextDllUrl from 'dotnet-runtime/lib/System.AppContext.dll?url';
import systemBuffersDllUrl from 'dotnet-runtime/lib/System.Buffers.dll?url';
import systemCollectionsConcurrentDllUrl from 'dotnet-runtime/lib/System.Collections.Concurrent.dll?url';
import systemCollectionsImmutableDllUrl from 'dotnet-runtime/lib/System.Collections.Immutable.dll?url';
import systemCollectionsNonGenericDllUrl from 'dotnet-runtime/lib/System.Collections.NonGeneric.dll?url';
import systemCollectionsSpecializedDllUrl from 'dotnet-runtime/lib/System.Collections.Specialized.dll?url';
import systemCollectionsDllUrl from 'dotnet-runtime/lib/System.Collections.dll?url';
import systemConsoleDllUrl from 'dotnet-runtime/lib/System.Console.dll?url';
import systemCoreDllUrl from 'dotnet-runtime/lib/System.Core.dll?url';
import systemDiagnosticsDebugDllUrl from 'dotnet-runtime/lib/System.Diagnostics.Debug.dll?url';
import systemGlobalizationCalendarsDllUrl from 'dotnet-runtime/lib/System.Globalization.Calendars.dll?url';
import systemGlobalizationExtensionsDllUrl from 'dotnet-runtime/lib/System.Globalization.Extensions.dll?url';
import systemGlobalizationDllUrl from 'dotnet-runtime/lib/System.Globalization.dll?url';
import systemIoFileSystemDllUrl from 'dotnet-runtime/lib/System.IO.FileSystem.dll?url';
import systemIoUnmanagedMemoryStreamDllUrl from 'dotnet-runtime/lib/System.IO.UnmanagedMemoryStream.dll?url';
import systemIoDllUrl from 'dotnet-runtime/lib/System.IO.dll?url';
import systemLinqAsyncEnumerableDllUrl from 'dotnet-runtime/lib/System.Linq.AsyncEnumerable.dll?url';
import systemLinqExpressionsDllUrl from 'dotnet-runtime/lib/System.Linq.Expressions.dll?url';
import systemLinqParallelDllUrl from 'dotnet-runtime/lib/System.Linq.Parallel.dll?url';
import systemLinqQueryableDllUrl from 'dotnet-runtime/lib/System.Linq.Queryable.dll?url';
import systemLinqDllUrl from 'dotnet-runtime/lib/System.Linq.dll?url';
import systemMemoryDllUrl from 'dotnet-runtime/lib/System.Memory.dll?url';
import systemNetHttpJsonDllUrl from 'dotnet-runtime/lib/System.Net.Http.Json.dll?url';
import systemNetHttpDllUrl from 'dotnet-runtime/lib/System.Net.Http.dll?url';
import systemNetHttpListenerDllUrl from 'dotnet-runtime/lib/System.Net.HttpListener.dll?url';
import systemNetNameResolutionDllUrl from 'dotnet-runtime/lib/System.Net.NameResolution.dll?url';
import systemNetNetworkInformationDllUrl from 'dotnet-runtime/lib/System.Net.NetworkInformation.dll?url';
import systemNetPrimitivesDllUrl from 'dotnet-runtime/lib/System.Net.Primitives.dll?url';
import systemNetRequestsDllUrl from 'dotnet-runtime/lib/System.Net.Requests.dll?url';
import systemNetServerSentEventsDllUrl from 'dotnet-runtime/lib/System.Net.ServerSentEvents.dll?url';
import systemNetSocketsDllUrl from 'dotnet-runtime/lib/System.Net.Sockets.dll?url';
import systemNetWebClientDllUrl from 'dotnet-runtime/lib/System.Net.WebClient.dll?url';
import systemNetWebHeaderCollectionDllUrl from 'dotnet-runtime/lib/System.Net.WebHeaderCollection.dll?url';
import systemNetDllUrl from 'dotnet-runtime/lib/System.Net.dll?url';
import systemNumericsVectorsDllUrl from 'dotnet-runtime/lib/System.Numerics.Vectors.dll?url';
import systemNumericsDllUrl from 'dotnet-runtime/lib/System.Numerics.dll?url';
import systemObjectModelDllUrl from 'dotnet-runtime/lib/System.ObjectModel.dll?url';
import systemPrivateCoreLibDllUrl from 'dotnet-runtime/lib/System.Private.CoreLib.dll?url';
import systemPrivateUriDllUrl from 'dotnet-runtime/lib/System.Private.Uri.dll?url';
import systemReflectionDllUrl from 'dotnet-runtime/lib/System.Reflection.dll?url';
import systemResourcesReaderDllUrl from 'dotnet-runtime/lib/System.Resources.Reader.dll?url';
import systemResourcesResourceManagerDllUrl from 'dotnet-runtime/lib/System.Resources.ResourceManager.dll?url';
import systemResourcesWriterDllUrl from 'dotnet-runtime/lib/System.Resources.Writer.dll?url';
import systemRuntimeExtensionsDllUrl from 'dotnet-runtime/lib/System.Runtime.Extensions.dll?url';
import systemRuntimeHandlesDllUrl from 'dotnet-runtime/lib/System.Runtime.Handles.dll?url';
import systemRuntimeInteropServicesRuntimeInformationDllUrl from 'dotnet-runtime/lib/System.Runtime.InteropServices.RuntimeInformation.dll?url';
import systemRuntimeInteropServicesDllUrl from 'dotnet-runtime/lib/System.Runtime.InteropServices.dll?url';
import systemRuntimeSerializationJsonDllUrl from 'dotnet-runtime/lib/System.Runtime.Serialization.Json.dll?url';
import systemRuntimeDllUrl from 'dotnet-runtime/lib/System.Runtime.dll?url';
import systemSecurityPrincipalDllUrl from 'dotnet-runtime/lib/System.Security.Principal.dll?url';
import systemSecuritySecureStringDllUrl from 'dotnet-runtime/lib/System.Security.SecureString.dll?url';
import systemSecurityDllUrl from 'dotnet-runtime/lib/System.Security.dll?url';
import systemTextEncodingExtensionsDllUrl from 'dotnet-runtime/lib/System.Text.Encoding.Extensions.dll?url';
import systemTextEncodingDllUrl from 'dotnet-runtime/lib/System.Text.Encoding.dll?url';
import systemTextEncodingsWebDllUrl from 'dotnet-runtime/lib/System.Text.Encodings.Web.dll?url';
import systemTextJsonDllUrl from 'dotnet-runtime/lib/System.Text.Json.dll?url';
import systemTextRegularExpressionsDllUrl from 'dotnet-runtime/lib/System.Text.RegularExpressions.dll?url';
import systemThreadingAccessControlDllUrl from 'dotnet-runtime/lib/System.Threading.AccessControl.dll?url';
import systemThreadingTasksExtensionsDllUrl from 'dotnet-runtime/lib/System.Threading.Tasks.Extensions.dll?url';
import systemThreadingTasksParallelDllUrl from 'dotnet-runtime/lib/System.Threading.Tasks.Parallel.dll?url';
import systemThreadingTasksDllUrl from 'dotnet-runtime/lib/System.Threading.Tasks.dll?url';
import systemThreadingThreadDllUrl from 'dotnet-runtime/lib/System.Threading.Thread.dll?url';
import systemThreadingThreadPoolDllUrl from 'dotnet-runtime/lib/System.Threading.ThreadPool.dll?url';
import systemThreadingTimerDllUrl from 'dotnet-runtime/lib/System.Threading.Timer.dll?url';
import systemThreadingDllUrl from 'dotnet-runtime/lib/System.Threading.dll?url';
import systemTransactionsDllUrl from 'dotnet-runtime/lib/System.Transactions.dll?url';
import systemValueTupleDllUrl from 'dotnet-runtime/lib/System.ValueTuple.dll?url';
import systemWebHttpUtilityDllUrl from 'dotnet-runtime/lib/System.Web.HttpUtility.dll?url';
import systemDllUrl from 'dotnet-runtime/lib/System.dll?url';
import webAssemblyDllUrl from 'dotnet-runtime/lib/WebAssembly.dll?url';
import mscorlibDllUrl from 'dotnet-runtime/lib/mscorlib.dll?url';
import netstandardDllUrl from 'dotnet-runtime/lib/netstandard.dll?url';

const dotnetUrl = new URL(
	`${import.meta.env.BASE_URL.replace(/\/$/, '')}/assets/dotnet/dotnet.js`,
	globalThis.location.origin
).toString();

const MINIMAL_LIBS = [
	humanizerDllUrl,
	microsoftBclAsyncInterfacesDllUrl,
	microsoftCSharpDllUrl,
	// microsoftCodeAnalysisCSharpWorkspacesDllUrl,
	// microsoftCodeAnalysisCSharpDllUrl,
	// microsoftCodeAnalysisVisualBasicWorkspacesDllUrl,
	// microsoftCodeAnalysisVisualBasicDllUrl,
	// microsoftCodeAnalysisWorkspacesDllUrl,
	// microsoftCodeAnalysisDllUrl,
	// microsoftJsInteropWebAssemblyDllUrl,
	// microsoftJsInteropDllUrl,
	// microsoftVisualBasicCoreDllUrl,
	// microsoftVisualBasicDllUrl,
	// microsoftWin32PrimitivesDllUrl,
	// microsoftWin32RegistryDllUrl,
	systemAppContextDllUrl,
	systemBuffersDllUrl,
	systemCollectionsConcurrentDllUrl,
	systemCollectionsImmutableDllUrl,
	systemCollectionsNonGenericDllUrl,
	systemCollectionsSpecializedDllUrl,
	systemCollectionsDllUrl,
	// systemComponentModelAnnotationsDllUrl,
	// systemComponentModelDataAnnotationsDllUrl,
	// systemComponentModelEventBasedAsyncDllUrl,
	// systemComponentModelPrimitivesDllUrl,
	// systemComponentModelTypeConverterDllUrl,
	// systemComponentModelDllUrl,
	// systemCompositionAttributedModelDllUrl,
	// systemCompositionConventionDllUrl,
	// systemCompositionHostingDllUrl,
	// systemCompositionRuntimeDllUrl,
	// systemCompositionTypedPartsDllUrl,
	// systemConfigurationDllUrl,
	systemConsoleDllUrl,
	systemCoreDllUrl,
	// systemDataCommonDllUrl,
	// systemDataDataSetExtensionsDllUrl,
	// systemDataDllUrl,
	// systemDiagnosticsContractsDllUrl,
	systemDiagnosticsDebugDllUrl,
	// systemDiagnosticsDiagnosticSourceDllUrl,
	// systemDiagnosticsFileVersionInfoDllUrl,
	// systemDiagnosticsProcessDllUrl,
	// systemDiagnosticsStackTraceDllUrl,
	// systemDiagnosticsTextWriterTraceListenerDllUrl,
	// systemDiagnosticsToolsDllUrl,
	// systemDiagnosticsTraceSourceDllUrl,
	// systemDiagnosticsTracingDllUrl,
	// systemDrawingPrimitivesDllUrl,
	// systemDrawingDllUrl,
	// systemDynamicRuntimeDllUrl,
	// systemFormatsAsn1DllUrl,
	// systemFormatsTarDllUrl,
	systemGlobalizationCalendarsDllUrl,
	systemGlobalizationExtensionsDllUrl,
	systemGlobalizationDllUrl,
	// systemIoCompressionBrotliDllUrl,
	// systemIoCompressionFileSystemDllUrl,
	// systemIoCompressionZipFileDllUrl,
	// systemIoCompressionDllUrl,
	// systemIoFileSystemAccessControlDllUrl,
	// systemIoFileSystemDriveInfoDllUrl,
	// systemIoFileSystemPrimitivesDllUrl,
	// systemIoFileSystemWatcherDllUrl,
	systemIoFileSystemDllUrl,
	// systemIoIsolatedStorageDllUrl,
	// systemIoMemoryMappedFilesDllUrl,
	// systemIoPipelinesDllUrl,
	// systemIoPipesAccessControlDllUrl,
	// systemIoPipesDllUrl,
	systemIoUnmanagedMemoryStreamDllUrl,
	systemIoDllUrl,
	systemLinqExpressionsDllUrl,
	systemLinqParallelDllUrl,
	systemLinqQueryableDllUrl,
	systemLinqDllUrl,
	systemMemoryDllUrl,
	systemNetHttpJsonDllUrl,
	systemNetHttpDllUrl,
	systemNetHttpListenerDllUrl,
	// systemNetMailDllUrl,
	systemNetNameResolutionDllUrl,
	systemNetNetworkInformationDllUrl,
	// systemNetPingDllUrl,
	systemNetPrimitivesDllUrl,
	// systemNetQuicDllUrl,
	systemNetRequestsDllUrl,
	// systemNetSecurityDllUrl,
	// systemNetServicePointDllUrl,
	systemNetSocketsDllUrl,
	systemNetWebClientDllUrl,
	systemNetWebHeaderCollectionDllUrl,
	// systemNetWebProxyDllUrl,
	// systemNetWebSocketsClientDllUrl,
	// systemNetWebSocketsDllUrl,
	systemNetDllUrl,
	systemNumericsVectorsDllUrl,
	systemNumericsDllUrl,
	systemObjectModelDllUrl,
	systemPrivateCoreLibDllUrl,
	// systemPrivateDataContractSerializationDllUrl,
	systemPrivateUriDllUrl,
	// systemPrivateXmlLinqDllUrl,
	// systemPrivateXmlDllUrl,
	// systemReflectionDispatchProxyDllUrl,
	// systemReflectionEmitIlGenerationDllUrl,
	// systemReflectionEmitLightweightDllUrl,
	// systemReflectionEmitDllUrl,
	// systemReflectionExtensionsDllUrl,
	// systemReflectionMetadataDllUrl,
	// systemReflectionPrimitivesDllUrl,
	// systemReflectionTypeExtensionsDllUrl,
	systemReflectionDllUrl,
	systemResourcesReaderDllUrl,
	systemResourcesResourceManagerDllUrl,
	systemResourcesWriterDllUrl,
	// systemRuntimeCompilerServicesUnsafeDllUrl,
	// systemRuntimeCompilerServicesVisualCDllUrl,
	systemRuntimeExtensionsDllUrl,
	systemRuntimeHandlesDllUrl,
	// systemRuntimeInteropServicesJavaScriptDllUrl,
	systemRuntimeInteropServicesRuntimeInformationDllUrl,
	systemRuntimeInteropServicesDllUrl,
	// systemRuntimeIntrinsicsDllUrl,
	// systemRuntimeLoaderDllUrl,
	// systemRuntimeNumericsDllUrl,
	// systemRuntimeSerializationFormattersDllUrl,
	systemRuntimeSerializationJsonDllUrl,
	// systemRuntimeSerializationPrimitivesDllUrl,
	// systemRuntimeSerializationXmlDllUrl,
	// systemRuntimeSerializationDllUrl,
	systemRuntimeDllUrl,
	// systemSecurityAccessControlDllUrl,
	// systemSecurityClaimsDllUrl,
	// systemSecurityCryptographyAlgorithmsDllUrl,
	// systemSecurityCryptographyCngDllUrl,
	// systemSecurityCryptographyCspDllUrl,
	// systemSecurityCryptographyEncodingDllUrl,
	// systemSecurityCryptographyOpenSslDllUrl,
	// systemSecurityCryptographyPrimitivesDllUrl,
	// systemSecurityCryptographyX509CertificatesDllUrl,
	// systemSecurityCryptographyDllUrl,
	// systemSecurityPrincipalWindowsDllUrl,
	systemSecurityPrincipalDllUrl,
	systemSecuritySecureStringDllUrl,
	systemSecurityDllUrl,
	// systemServiceModelWebDllUrl,
	// systemServiceProcessDllUrl,
	// systemTextEncodingCodePagesDllUrl,
	systemTextEncodingExtensionsDllUrl,
	systemTextEncodingDllUrl,
	systemTextEncodingsWebDllUrl,
	systemTextJsonDllUrl,
	systemTextRegularExpressionsDllUrl,
	// systemThreadingChannelsDllUrl,
	// systemThreadingOverlappedDllUrl,
	// systemThreadingTasksDataflowDllUrl,
	systemThreadingTasksExtensionsDllUrl,
	systemThreadingTasksParallelDllUrl,
	systemThreadingTasksDllUrl,
	systemThreadingThreadDllUrl,
	systemThreadingThreadPoolDllUrl,
	systemThreadingTimerDllUrl,
	systemThreadingDllUrl,
	// systemTransactionsLocalDllUrl,
	systemTransactionsDllUrl,
	systemValueTupleDllUrl,
	systemWebHttpUtilityDllUrl,
	// systemWebDllUrl,
	// systemWindowsDllUrl,
	// systemXmlLinqDllUrl,
	// systemXmlReaderWriterDllUrl,
	// systemXmlSerializationDllUrl,
	// systemXmlXDocumentDllUrl,
	// systemXmlXPathXDocumentDllUrl,
	// systemXmlXPathDllUrl,
	// systemXmlXmlDocumentDllUrl,
	// systemXmlXmlSerializerDllUrl,
	// systemXmlDllUrl,
	systemDllUrl,
	webAssemblyDllUrl,
	// windowsBaseDllUrl,
	// compilerDllUrl,
	mscorlibDllUrl,
	netstandardDllUrl
];

const EXTRA_LIBS = [
	microsoftExtensionsCachingAbstractionsDllUrl,
	microsoftExtensionsConfigurationAbstractionsDllUrl,
	microsoftExtensionsDependencyInjectionAbstractionsDllUrl,
	microsoftExtensionsDiagnosticsAbstractionsDllUrl,
	microsoftExtensionsFileProvidersAbstractionsDllUrl,
	microsoftExtensionsHostingAbstractionsDllUrl,
	microsoftExtensionsLoggingAbstractionsDllUrl,
	microsoftExtensionsOptionsDllUrl,
	microsoftExtensionsPrimitivesDllUrl,
	systemLinqAsyncEnumerableDllUrl,
	systemNetServerSentEventsDllUrl,
	systemThreadingAccessControlDllUrl
];

const ALL_LIBS = [...MINIMAL_LIBS, ...EXTRA_LIBS];

export const LIBS = ALL_LIBS;

export const dotnetHost = createDotnetHost({
	dotnetUrl,
	libs: {
		minimal: MINIMAL_LIBS,
		all: ALL_LIBS
	}
});

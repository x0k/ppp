import { createJavaHost } from 'java-runtime';
import libZipUrl from 'java-runtime/doppio.zip?url';

export const javaHost = createJavaHost({ libZipUrl });

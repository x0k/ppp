import { createContext } from 'libs/context';
import { startTestCompilerActor } from 'libs/testing/actor';
import { optionsSchema } from 'dotnet-runtime/options';

import { dotnetHost } from './host';

startTestCompilerActor(createContext(), optionsSchema, (ctx, host, universalFactory, options) =>
	universalFactory(ctx, dotnetHost.createTestConfig(host, options))
);
